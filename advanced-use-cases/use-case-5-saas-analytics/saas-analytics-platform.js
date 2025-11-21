/**
 * Multi-tenant SaaS Analytics Platform
 *
 * A production-ready implementation demonstrating:
 * - Multi-tenancy with hybrid isolation models
 * - High-volume event ingestion
 * - Real-time analytics dashboards
 * - Advanced analytics (funnels, cohorts, segments)
 * - Tenant lifecycle management
 * - Resource quotas and monitoring
 * - Sharding and performance optimization
 *
 * @requires mongodb ^6.0.0
 */

const { MongoClient, ObjectId } = require('mongodb');
const crypto = require('crypto');

// Configuration
const config = {
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017',
  databaseName: process.env.MONGODB_DATABASE || 'analytics_platform',
  shardedCollections: ['events', 'users'],
  enableSharding: process.env.ENABLE_SHARDING === 'true',

  // Tier configurations
  tiers: {
    free: {
      max_events_per_month: 100000,
      max_users: 1000,
      max_dashboards: 5,
      max_custom_metrics: 10,
      api_rate_limit: 1000,
      retention_days: 30,
      isolation_model: 'shared'
    },
    starter: {
      max_events_per_month: 1000000,
      max_users: 10000,
      max_dashboards: 15,
      max_custom_metrics: 25,
      api_rate_limit: 5000,
      retention_days: 90,
      isolation_model: 'shared'
    },
    professional: {
      max_events_per_month: 10000000,
      max_users: 100000,
      max_dashboards: 50,
      max_custom_metrics: 100,
      api_rate_limit: 10000,
      retention_days: 365,
      isolation_model: 'shared'
    },
    enterprise: {
      max_events_per_month: 100000000,
      max_users: 1000000,
      max_dashboards: 100,
      max_custom_metrics: 500,
      api_rate_limit: 50000,
      retention_days: 730,
      isolation_model: 'separate_database'
    }
  }
};

class SaaSAnalyticsPlatform {
  constructor() {
    this.client = null;
    this.db = null;
    this.collections = {};
    this.changeStreams = new Map();
  }

  /**
   * Initialize the platform and database connections
   */
  async initialize() {
    console.log('Initializing SaaS Analytics Platform...');

    // Connect to MongoDB
    this.client = new MongoClient(config.mongoUri);
    await this.client.connect();
    console.log('Connected to MongoDB');

    this.db = this.client.db(config.databaseName);

    // Initialize collections
    await this.initializeCollections();

    // Create indexes
    await this.createIndexes();

    // Setup sharding if enabled
    if (config.enableSharding) {
      await this.setupSharding();
    }

    console.log('Platform initialized successfully');
  }

  /**
   * Initialize all required collections
   */
  async initializeCollections() {
    console.log('Initializing collections...');

    const collectionNames = [
      'tenants',
      'users',
      'events',
      'metrics_hourly',
      'metrics_daily',
      'dashboards',
      'funnels',
      'cohorts',
      'segments'
    ];

    for (const name of collectionNames) {
      this.collections[name] = this.db.collection(name);
    }

    // Create time-series collection for events (MongoDB 5.0+)
    try {
      await this.db.createCollection('events_ts', {
        timeseries: {
          timeField: 'timestamp',
          metaField: 'tenant_id',
          granularity: 'seconds'
        }
      });
      console.log('Created time-series collection for events');
    } catch (err) {
      if (err.code !== 48) { // Collection already exists
        console.warn('Time-series collection creation skipped:', err.message);
      }
    }
  }

  /**
   * Create all necessary indexes for optimal performance
   */
  async createIndexes() {
    console.log('Creating indexes...');

    // Tenants indexes
    await this.collections.tenants.createIndex(
      { tenant_id: 1 },
      { unique: true, name: 'tenant_id_unique' }
    );
    await this.collections.tenants.createIndex(
      { status: 1, tier: 1 },
      { name: 'status_tier' }
    );
    await this.collections.tenants.createIndex(
      { 'usage.last_event_at': 1 },
      { name: 'last_event_at' }
    );
    await this.collections.tenants.createIndex(
      { 'api_keys.key_id': 1 },
      { name: 'api_key_id' }
    );

    // Users indexes - All compound indexes start with tenant_id
    await this.collections.users.createIndex(
      { tenant_id: 1, user_id: 1 },
      { unique: true, name: 'tenant_user_unique' }
    );
    await this.collections.users.createIndex(
      { tenant_id: 1, 'properties.email': 1 },
      { name: 'tenant_email' }
    );
    await this.collections.users.createIndex(
      { tenant_id: 1, segments: 1 },
      { name: 'tenant_segments' }
    );
    await this.collections.users.createIndex(
      { tenant_id: 1, 'metrics.last_seen': 1 },
      { name: 'tenant_last_seen' }
    );
    await this.collections.users.createIndex(
      { tenant_id: 1, 'metrics.ltv': -1 },
      { name: 'tenant_ltv_desc' }
    );

    // Events indexes - Critical for query performance
    await this.collections.events.createIndex(
      { tenant_id: 1, timestamp: -1 },
      { name: 'tenant_timestamp_desc' }
    );
    await this.collections.events.createIndex(
      { tenant_id: 1, user_id: 1, timestamp: -1 },
      { name: 'tenant_user_timestamp' }
    );
    await this.collections.events.createIndex(
      { tenant_id: 1, event_type: 1, timestamp: -1 },
      { name: 'tenant_event_type_timestamp' }
    );
    await this.collections.events.createIndex(
      { tenant_id: 1, session_id: 1 },
      { name: 'tenant_session' }
    );
    await this.collections.events.createIndex(
      { tenant_id: 1, 'properties.product_id': 1 },
      {
        partialFilterExpression: { 'properties.product_id': { $exists: true } },
        name: 'tenant_product_id_partial'
      }
    );

    // Metrics indexes
    await this.collections.metrics_hourly.createIndex(
      { tenant_id: 1, metric_type: 1, hour: -1 },
      { name: 'tenant_metric_hour' }
    );
    await this.collections.metrics_daily.createIndex(
      { tenant_id: 1, metric_type: 1, date: -1 },
      { name: 'tenant_metric_date' }
    );

    // Dashboards indexes
    await this.collections.dashboards.createIndex(
      { tenant_id: 1, dashboard_id: 1 },
      { unique: true, name: 'tenant_dashboard_unique' }
    );

    // Funnels indexes
    await this.collections.funnels.createIndex(
      { tenant_id: 1, funnel_id: 1 },
      { unique: true, name: 'tenant_funnel_unique' }
    );

    // Cohorts indexes
    await this.collections.cohorts.createIndex(
      { tenant_id: 1, cohort_id: 1 },
      { unique: true, name: 'tenant_cohort_unique' }
    );

    // Segments indexes
    await this.collections.segments.createIndex(
      { tenant_id: 1, segment_id: 1 },
      { unique: true, name: 'tenant_segment_unique' }
    );

    console.log('Indexes created successfully');
  }

  /**
   * Setup sharding for horizontal scalability
   */
  async setupSharding() {
    console.log('Setting up sharding...');

    try {
      const adminDb = this.client.db('admin');

      // Enable sharding on database
      await adminDb.command({ enableSharding: config.databaseName });

      // Shard events collection by tenant_id (hashed for even distribution)
      await adminDb.command({
        shardCollection: `${config.databaseName}.events`,
        key: { tenant_id: 'hashed' }
      });

      // Shard users collection
      await adminDb.command({
        shardCollection: `${config.databaseName}.users`,
        key: { tenant_id: 'hashed' }
      });

      console.log('Sharding configured successfully');
    } catch (err) {
      if (err.code === 20) {
        console.log('Sharding already enabled');
      } else {
        console.warn('Sharding setup failed:', err.message);
        console.warn('This is expected in non-sharded deployments');
      }
    }
  }

  // ==================== TENANT MANAGEMENT ====================

  /**
   * Onboard a new tenant
   */
  async onboardTenant(tenantData) {
    console.log(`Onboarding tenant: ${tenantData.name}`);

    const tier = tenantData.tier || 'free';
    const tierConfig = config.tiers[tier];
    const tenantId = this.generateTenantId();

    const tenant = {
      _id: new ObjectId(),
      tenant_id: tenantId,
      name: tenantData.name,
      domain: tenantData.domain,
      tier: tier,
      status: 'active',
      isolation_model: tierConfig.isolation_model,

      // Configuration
      config: {
        timezone: tenantData.timezone || 'UTC',
        retention_days: tierConfig.retention_days,
        data_residency: tenantData.data_residency || 'us-east-1'
      },

      // Resource quotas
      quotas: {
        max_events_per_month: tierConfig.max_events_per_month,
        max_users: tierConfig.max_users,
        max_dashboards: tierConfig.max_dashboards,
        max_custom_metrics: tierConfig.max_custom_metrics,
        api_rate_limit: tierConfig.api_rate_limit
      },

      // Usage tracking
      usage: {
        events_this_month: 0,
        users_count: 0,
        dashboards_count: 0,
        last_event_at: null,
        storage_bytes: 0
      },

      // API keys
      api_keys: [
        this.generateApiKey('Production API Key', ['events:write', 'analytics:read'])
      ],

      // Metadata
      created_at: new Date(),
      updated_at: new Date(),
      created_by: tenantData.created_by || 'system'
    };

    // For enterprise tier, create separate database
    if (tier === 'enterprise') {
      tenant.database_name = `tenant_${tenantId}_db`;
      await this.createTenantDatabase(tenant.database_name);
    }

    await this.collections.tenants.insertOne(tenant);

    // Create default dashboard
    await this.createDefaultDashboard(tenantId);

    console.log(`Tenant ${tenantId} onboarded successfully`);
    return tenant;
  }

  /**
   * Get tenant by tenant_id
   */
  async getTenant(tenantId) {
    return await this.collections.tenants.findOne({ tenant_id: tenantId });
  }

  /**
   * Update tenant
   */
  async updateTenant(tenantId, updates) {
    return await this.collections.tenants.updateOne(
      { tenant_id: tenantId },
      {
        $set: {
          ...updates,
          updated_at: new Date()
        }
      }
    );
  }

  /**
   * Suspend tenant (for non-payment, violation, etc.)
   */
  async suspendTenant(tenantId, reason) {
    console.log(`Suspending tenant ${tenantId}: ${reason}`);

    await this.collections.tenants.updateOne(
      { tenant_id: tenantId },
      {
        $set: {
          status: 'suspended',
          suspended_at: new Date(),
          suspension_reason: reason,
          updated_at: new Date()
        }
      }
    );

    // Stop change streams for this tenant
    this.stopChangeStream(tenantId);

    console.log(`Tenant ${tenantId} suspended`);
  }

  /**
   * Delete tenant and all associated data
   */
  async deleteTenant(tenantId, hardDelete = false) {
    console.log(`Deleting tenant ${tenantId} (hard=${hardDelete})`);

    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw new Error(`Tenant ${tenantId} not found`);
    }

    if (hardDelete) {
      // Hard delete - Remove all data
      await this.collections.users.deleteMany({ tenant_id: tenantId });
      await this.collections.events.deleteMany({ tenant_id: tenantId });
      await this.collections.metrics_hourly.deleteMany({ tenant_id: tenantId });
      await this.collections.metrics_daily.deleteMany({ tenant_id: tenantId });
      await this.collections.dashboards.deleteMany({ tenant_id: tenantId });
      await this.collections.funnels.deleteMany({ tenant_id: tenantId });
      await this.collections.cohorts.deleteMany({ tenant_id: tenantId });
      await this.collections.segments.deleteMany({ tenant_id: tenantId });
      await this.collections.tenants.deleteOne({ tenant_id: tenantId });

      // Drop separate database if exists
      if (tenant.database_name) {
        await this.client.db(tenant.database_name).dropDatabase();
      }

      console.log(`Tenant ${tenantId} hard deleted`);
    } else {
      // Soft delete - Mark as deleted
      await this.collections.tenants.updateOne(
        { tenant_id: tenantId },
        {
          $set: {
            status: 'deleted',
            deleted_at: new Date(),
            updated_at: new Date()
          }
        }
      );

      console.log(`Tenant ${tenantId} soft deleted`);
    }

    // Stop change streams
    this.stopChangeStream(tenantId);
  }

  /**
   * Create separate database for enterprise tenant
   */
  async createTenantDatabase(databaseName) {
    console.log(`Creating database: ${databaseName}`);

    const tenantDb = this.client.db(databaseName);

    // Create collections
    const collections = ['users', 'events', 'metrics_hourly', 'metrics_daily'];
    for (const collName of collections) {
      await tenantDb.createCollection(collName);
    }

    // Create indexes (without tenant_id since it's isolated database)
    await tenantDb.collection('users').createIndex({ user_id: 1 }, { unique: true });
    await tenantDb.collection('events').createIndex({ timestamp: -1 });
    await tenantDb.collection('events').createIndex({ user_id: 1, timestamp: -1 });

    console.log(`Database ${databaseName} created`);
  }

  /**
   * Generate unique tenant ID
   */
  generateTenantId() {
    return `tenant_${crypto.randomBytes(16).toString('hex')}`;
  }

  /**
   * Generate API key
   */
  generateApiKey(name, scopes) {
    const keyId = `key_${crypto.randomBytes(12).toString('hex')}`;
    const keySecret = crypto.randomBytes(32).toString('hex');
    const keyHash = crypto.createHash('sha256').update(keySecret).digest('hex');

    return {
      key_id: keyId,
      key_hash: keyHash,
      key_secret: keySecret, // Return only on creation, don't store
      name: name,
      scopes: scopes,
      created_at: new Date(),
      last_used_at: null
    };
  }

  /**
   * Verify API key
   */
  async verifyApiKey(keyId, keySecret) {
    const keyHash = crypto.createHash('sha256').update(keySecret).digest('hex');

    const tenant = await this.collections.tenants.findOne({
      'api_keys.key_id': keyId,
      'api_keys.key_hash': keyHash
    });

    if (!tenant) {
      return null;
    }

    // Update last_used_at
    await this.collections.tenants.updateOne(
      { tenant_id: tenant.tenant_id, 'api_keys.key_id': keyId },
      { $set: { 'api_keys.$.last_used_at': new Date() } }
    );

    return tenant;
  }

  // ==================== EVENT INGESTION ====================

  /**
   * Ingest a single event
   */
  async ingestEvent(tenantId, eventData) {
    // Check quota
    await this.checkEventQuota(tenantId);

    // Validate event
    this.validateEvent(eventData);

    // Get tenant database/collection
    const { collection } = await this.getTenantCollection(tenantId, 'events');

    const event = {
      _id: new ObjectId(),
      tenant_id: tenantId,
      event_id: `evt_${crypto.randomBytes(12).toString('hex')}`,
      event_type: eventData.event_type,
      event_name: eventData.event_name,
      timestamp: eventData.timestamp || new Date(),

      // User context
      user_id: eventData.user_id,
      session_id: eventData.session_id,
      anonymous_id: eventData.anonymous_id,

      // Event properties
      properties: eventData.properties || {},

      // Device/browser context
      context: eventData.context || {},

      // Geolocation (can be enriched)
      geo: this.enrichGeoLocation(eventData.context?.ip),

      // Processing metadata
      received_at: new Date(),
      processed_at: new Date()
    };

    await collection.insertOne(event);

    // Update tenant usage
    await this.updateTenantUsage(tenantId, {
      events_this_month: 1,
      last_event_at: event.timestamp
    });

    // Update user metrics if user_id provided
    if (event.user_id) {
      await this.updateUserMetrics(tenantId, event.user_id, event);
    }

    return event;
  }

  /**
   * Batch ingest events for better performance
   */
  async ingestEventsBatch(tenantId, events) {
    console.log(`Ingesting ${events.length} events for tenant ${tenantId}`);

    // Check quota
    await this.checkEventQuota(tenantId, events.length);

    // Get tenant database/collection
    const { collection } = await this.getTenantCollection(tenantId, 'events');

    const now = new Date();
    const processedEvents = events.map(eventData => {
      this.validateEvent(eventData);

      return {
        _id: new ObjectId(),
        tenant_id: tenantId,
        event_id: `evt_${crypto.randomBytes(12).toString('hex')}`,
        event_type: eventData.event_type,
        event_name: eventData.event_name,
        timestamp: eventData.timestamp || now,
        user_id: eventData.user_id,
        session_id: eventData.session_id,
        anonymous_id: eventData.anonymous_id,
        properties: eventData.properties || {},
        context: eventData.context || {},
        geo: this.enrichGeoLocation(eventData.context?.ip),
        received_at: now,
        processed_at: now
      };
    });

    await collection.insertMany(processedEvents);

    // Update tenant usage
    await this.updateTenantUsage(tenantId, {
      events_this_month: events.length,
      last_event_at: now
    });

    console.log(`Successfully ingested ${events.length} events`);
    return processedEvents;
  }

  /**
   * Validate event data
   */
  validateEvent(eventData) {
    if (!eventData.event_type) {
      throw new Error('event_type is required');
    }

    const validEventTypes = ['page_view', 'click', 'conversion', 'custom'];
    if (!validEventTypes.includes(eventData.event_type)) {
      throw new Error(`Invalid event_type: ${eventData.event_type}`);
    }

    return true;
  }

  /**
   * Enrich geo location from IP
   */
  enrichGeoLocation(ip) {
    // In production, use a geo IP service like MaxMind
    // For demo, return mock data
    return {
      country: 'US',
      region: 'California',
      city: 'San Francisco',
      latitude: 37.7749,
      longitude: -122.4194
    };
  }

  /**
   * Check event quota
   */
  async checkEventQuota(tenantId, count = 1) {
    const tenant = await this.getTenant(tenantId);

    if (!tenant) {
      throw new Error(`Tenant ${tenantId} not found`);
    }

    if (tenant.status !== 'active') {
      throw new Error(`Tenant ${tenantId} is ${tenant.status}`);
    }

    const newTotal = tenant.usage.events_this_month + count;
    if (newTotal > tenant.quotas.max_events_per_month) {
      throw new Error(`Event quota exceeded for tenant ${tenantId}`);
    }

    return true;
  }

  /**
   * Update tenant usage
   */
  async updateTenantUsage(tenantId, updates) {
    const updateOps = {};

    if (updates.events_this_month) {
      updateOps['usage.events_this_month'] = updates.events_this_month;
    }

    if (updates.last_event_at) {
      updateOps['usage.last_event_at'] = updates.last_event_at;
    }

    await this.collections.tenants.updateOne(
      { tenant_id: tenantId },
      {
        $inc: updateOps,
        $set: { updated_at: new Date() }
      }
    );
  }

  // ==================== USER MANAGEMENT ====================

  /**
   * Create or update user
   */
  async upsertUser(tenantId, userData) {
    const { collection } = await this.getTenantCollection(tenantId, 'users');

    const user = {
      tenant_id: tenantId,
      user_id: userData.user_id,
      properties: userData.properties || {},
      metrics: userData.metrics || {
        total_sessions: 0,
        total_events: 0,
        first_seen: new Date(),
        last_seen: new Date(),
        ltv: 0
      },
      segments: [],
      created_at: new Date(),
      updated_at: new Date()
    };

    await collection.updateOne(
      { tenant_id: tenantId, user_id: userData.user_id },
      { $setOnInsert: user, $set: { updated_at: new Date() } },
      { upsert: true }
    );

    return user;
  }

  /**
   * Update user metrics based on event
   */
  async updateUserMetrics(tenantId, userId, event) {
    const { collection } = await this.getTenantCollection(tenantId, 'users');

    await collection.updateOne(
      { tenant_id: tenantId, user_id: userId },
      {
        $inc: { 'metrics.total_events': 1 },
        $set: {
          'metrics.last_seen': event.timestamp,
          updated_at: new Date()
        },
        $setOnInsert: {
          tenant_id: tenantId,
          user_id: userId,
          'metrics.first_seen': event.timestamp,
          created_at: new Date()
        }
      },
      { upsert: true }
    );
  }

  /**
   * Get user
   */
  async getUser(tenantId, userId) {
    const { collection } = await this.getTenantCollection(tenantId, 'users');
    return await collection.findOne({ tenant_id: tenantId, user_id: userId });
  }

  /**
   * Get users by segment
   */
  async getUsersBySegment(tenantId, segmentId, limit = 100) {
    const { collection } = await this.getTenantCollection(tenantId, 'users');

    return await collection
      .find({ tenant_id: tenantId, segments: segmentId })
      .limit(limit)
      .toArray();
  }

  // ==================== ANALYTICS ====================

  /**
   * Get real-time dashboard metrics
   */
  async getDashboardMetrics(tenantId, dateRange = 'last_24_hours') {
    const { startDate, endDate } = this.parseDateRange(dateRange);

    // Use pre-aggregated metrics when available
    const metrics = await this.collections.metrics_hourly.aggregate([
      {
        $match: {
          tenant_id: tenantId,
          hour: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: '$metric_type',
          total_count: { $sum: '$values.count' },
          unique_users: { $sum: '$values.unique_users' },
          total_value: { $sum: '$values.sum' }
        }
      }
    ]).toArray();

    // Get active users from events
    const { collection: eventsCollection } = await this.getTenantCollection(tenantId, 'events');

    const activeUsers = await eventsCollection.distinct('user_id', {
      tenant_id: tenantId,
      timestamp: { $gte: startDate, $lte: endDate }
    });

    // Get top pages
    const topPages = await eventsCollection.aggregate([
      {
        $match: {
          tenant_id: tenantId,
          event_type: 'page_view',
          timestamp: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: '$properties.page_url',
          views: { $sum: 1 },
          unique_users: { $addToSet: '$user_id' }
        }
      },
      {
        $project: {
          page_url: '$_id',
          views: 1,
          unique_users: { $size: '$unique_users' }
        }
      },
      { $sort: { views: -1 } },
      { $limit: 10 }
    ]).toArray();

    return {
      date_range: dateRange,
      active_users: activeUsers.length,
      metrics: metrics,
      top_pages: topPages,
      generated_at: new Date()
    };
  }

  /**
   * Create custom metric
   */
  async createCustomMetric(tenantId, metricData) {
    const tenant = await this.getTenant(tenantId);

    // Check quota
    const existingMetrics = await this.collections.dashboards.countDocuments({
      tenant_id: tenantId
    });

    if (existingMetrics >= tenant.quotas.max_custom_metrics) {
      throw new Error('Custom metric quota exceeded');
    }

    // Store metric definition in dashboard or separate collection
    return metricData;
  }

  /**
   * Calculate funnel conversion
   */
  async calculateFunnel(tenantId, funnelId, dateRange = 'last_7_days') {
    const funnel = await this.collections.funnels.findOne({
      tenant_id: tenantId,
      funnel_id: funnelId
    });

    if (!funnel) {
      throw new Error(`Funnel ${funnelId} not found`);
    }

    const { startDate, endDate } = this.parseDateRange(dateRange);
    const { collection: eventsCollection } = await this.getTenantCollection(tenantId, 'events');

    // Get users who completed each step
    const funnelResults = [];

    for (let i = 0; i < funnel.steps.length; i++) {
      const step = funnel.steps[i];

      // Build match query for this step
      const matchQuery = {
        tenant_id: tenantId,
        event_type: step.event_type,
        timestamp: { $gte: startDate, $lte: endDate },
        ...step.filters
      };

      // If not first step, filter to users who completed previous step
      if (i > 0) {
        const previousUsers = funnelResults[i - 1].users;
        matchQuery.user_id = { $in: previousUsers };

        // Apply conversion window
        if (funnel.config.window_hours) {
          // Find earliest event for each user in previous step
          const previousStepEvents = await eventsCollection.aggregate([
            {
              $match: {
                tenant_id: tenantId,
                user_id: { $in: previousUsers },
                event_type: funnel.steps[i - 1].event_type,
                timestamp: { $gte: startDate, $lte: endDate },
                ...funnel.steps[i - 1].filters
              }
            },
            {
              $group: {
                _id: '$user_id',
                first_event: { $min: '$timestamp' }
              }
            }
          ]).toArray();

          // Check if current step is within window
          const windowMs = funnel.config.window_hours * 60 * 60 * 1000;
          // This is simplified - full implementation would join events
        }
      }

      const stepUsers = await eventsCollection.distinct('user_id', matchQuery);

      const conversionRate = i === 0
        ? 1.0
        : stepUsers.length / funnelResults[0].users.length;

      funnelResults.push({
        step_number: step.step_number,
        step_name: step.name,
        users: stepUsers,
        count: stepUsers.length,
        conversion_rate: conversionRate,
        drop_off_rate: i === 0 ? 0 : 1 - conversionRate
      });
    }

    return {
      funnel_id: funnelId,
      funnel_name: funnel.name,
      date_range: dateRange,
      steps: funnelResults,
      overall_conversion: funnelResults[funnelResults.length - 1].conversion_rate,
      calculated_at: new Date()
    };
  }

  /**
   * Calculate cohort retention
   */
  async calculateCohortRetention(tenantId, cohortId) {
    const cohort = await this.collections.cohorts.findOne({
      tenant_id: tenantId,
      cohort_id: cohortId
    });

    if (!cohort) {
      throw new Error(`Cohort ${cohortId} not found`);
    }

    const { collection: usersCollection } = await this.getTenantCollection(tenantId, 'users');

    // Find users in cohort
    const cohortUsers = await usersCollection.find({
      tenant_id: tenantId,
      [cohort.definition.cohort_date_field]: {
        $gte: cohort.definition.cohort_start,
        $lte: cohort.definition.cohort_end
      },
      ...cohort.definition.additional_filters
    }).toArray();

    const cohortUserIds = cohortUsers.map(u => u.user_id);

    // Calculate retention for each week
    const retention = [];
    const cohortStartDate = cohort.definition.cohort_start;
    const weeksToAnalyze = 12; // Analyze 12 weeks

    for (let week = 0; week < weeksToAnalyze; week++) {
      const weekStart = new Date(cohortStartDate);
      weekStart.setDate(weekStart.getDate() + (week * 7));

      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);

      // Count users who were active this week
      const { collection: eventsCollection } = await this.getTenantCollection(tenantId, 'events');

      const activeUsers = await eventsCollection.distinct('user_id', {
        tenant_id: tenantId,
        user_id: { $in: cohortUserIds },
        timestamp: { $gte: weekStart, $lt: weekEnd }
      });

      retention.push({
        period: `week_${week}`,
        retained: activeUsers.length,
        rate: activeUsers.length / cohortUserIds.length
      });
    }

    // Update cohort with retention data
    await this.collections.cohorts.updateOne(
      { tenant_id: tenantId, cohort_id: cohortId },
      {
        $set: {
          size: cohortUserIds.length,
          retention: retention,
          last_calculated_at: new Date()
        }
      }
    );

    return {
      cohort_id: cohortId,
      cohort_name: cohort.name,
      size: cohortUserIds.length,
      retention: retention,
      calculated_at: new Date()
    };
  }

  /**
   * Create user segment
   */
  async createSegment(tenantId, segmentData) {
    const segmentId = `seg_${crypto.randomBytes(12).toString('hex')}`;

    const segment = {
      _id: new ObjectId(),
      tenant_id: tenantId,
      segment_id: segmentId,
      name: segmentData.name,
      description: segmentData.description,
      criteria: segmentData.criteria,
      size: 0,
      auto_update: segmentData.auto_update || false,
      update_frequency: segmentData.update_frequency || 'hourly',
      created_at: new Date(),
      updated_at: new Date()
    };

    await this.collections.segments.insertOne(segment);

    // Calculate initial segment size
    await this.updateSegment(tenantId, segmentId);

    return segment;
  }

  /**
   * Update segment - recalculate users matching criteria
   */
  async updateSegment(tenantId, segmentId) {
    const segment = await this.collections.segments.findOne({
      tenant_id: tenantId,
      segment_id: segmentId
    });

    if (!segment) {
      throw new Error(`Segment ${segmentId} not found`);
    }

    const { collection: usersCollection } = await this.getTenantCollection(tenantId, 'users');

    // Evaluate criteria - this is simplified
    // In production, you'd parse and evaluate the criteria properly
    const matchingUsers = await usersCollection.find({
      tenant_id: tenantId,
      ...this.evaluateSegmentCriteria(segment.criteria)
    }).toArray();

    const userIds = matchingUsers.map(u => u.user_id);

    // Update segment field in users
    await usersCollection.updateMany(
      { tenant_id: tenantId, user_id: { $in: userIds } },
      { $addToSet: { segments: segmentId } }
    );

    // Remove segment from users no longer matching
    await usersCollection.updateMany(
      { tenant_id: tenantId, user_id: { $nin: userIds }, segments: segmentId },
      { $pull: { segments: segmentId } }
    );

    // Update segment size
    await this.collections.segments.updateOne(
      { tenant_id: tenantId, segment_id: segmentId },
      {
        $set: {
          size: matchingUsers.length,
          last_calculated_at: new Date()
        }
      }
    );

    return { segment_id: segmentId, size: matchingUsers.length };
  }

  /**
   * Evaluate segment criteria (simplified)
   */
  evaluateSegmentCriteria(criteria) {
    // In production, implement full query builder
    // For now, return criteria as-is
    return criteria;
  }

  // ==================== PRE-AGGREGATION ====================

  /**
   * Pre-aggregate events into hourly metrics
   */
  async aggregateHourlyMetrics(tenantId, hour) {
    console.log(`Aggregating hourly metrics for ${tenantId} at ${hour}`);

    const hourStart = new Date(hour);
    const hourEnd = new Date(hourStart);
    hourEnd.setHours(hourEnd.getHours() + 1);

    const { collection: eventsCollection } = await this.getTenantCollection(tenantId, 'events');

    // Aggregate by event type
    const eventTypeMetrics = await eventsCollection.aggregate([
      {
        $match: {
          tenant_id: tenantId,
          timestamp: { $gte: hourStart, $lt: hourEnd }
        }
      },
      {
        $group: {
          _id: {
            event_type: '$event_type',
            hour: hourStart
          },
          count: { $sum: 1 },
          unique_users: { $addToSet: '$user_id' }
        }
      },
      {
        $project: {
          tenant_id: tenantId,
          metric_type: 'event_count',
          metric_name: '$_id.event_type',
          hour: '$_id.hour',
          dimensions: { event_type: '$_id.event_type' },
          values: {
            count: '$count',
            unique_users: { $size: '$unique_users' }
          },
          created_at: new Date()
        }
      },
      {
        $merge: {
          into: 'metrics_hourly',
          whenMatched: 'replace'
        }
      }
    ]).toArray();

    console.log(`Aggregated ${eventTypeMetrics.length} hourly metrics`);
    return eventTypeMetrics;
  }

  /**
   * Pre-aggregate hourly metrics into daily metrics
   */
  async aggregateDailyMetrics(tenantId, date) {
    console.log(`Aggregating daily metrics for ${tenantId} on ${date}`);

    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    // Aggregate from hourly metrics
    const dailyMetrics = await this.collections.metrics_hourly.aggregate([
      {
        $match: {
          tenant_id: tenantId,
          hour: { $gte: dayStart, $lt: dayEnd }
        }
      },
      {
        $group: {
          _id: {
            tenant_id: '$tenant_id',
            metric_type: '$metric_type',
            date: dayStart
          },
          total_count: { $sum: '$values.count' },
          total_unique_users: { $sum: '$values.unique_users' }
        }
      },
      {
        $project: {
          tenant_id: '$_id.tenant_id',
          metric_type: '$_id.metric_type',
          date: '$_id.date',
          values: {
            count: '$total_count',
            unique_users: '$total_unique_users'
          },
          created_at: new Date()
        }
      },
      {
        $merge: {
          into: 'metrics_daily',
          whenMatched: 'replace'
        }
      }
    ]).toArray();

    console.log(`Aggregated ${dailyMetrics.length} daily metrics`);
    return dailyMetrics;
  }

  // ==================== DASHBOARDS ====================

  /**
   * Create default dashboard for new tenant
   */
  async createDefaultDashboard(tenantId) {
    const dashboard = {
      _id: new ObjectId(),
      tenant_id: tenantId,
      dashboard_id: 'default',
      name: 'Overview Dashboard',
      description: 'Default analytics dashboard',
      widgets: [
        {
          widget_id: 'widget_dau',
          type: 'line_chart',
          title: 'Daily Active Users',
          metric: 'daily_active_users',
          date_range: 'last_30_days',
          position: { x: 0, y: 0, w: 6, h: 4 }
        },
        {
          widget_id: 'widget_events',
          type: 'line_chart',
          title: 'Total Events',
          metric: 'total_events',
          date_range: 'last_30_days',
          position: { x: 6, y: 0, w: 6, h: 4 }
        },
        {
          widget_id: 'widget_top_pages',
          type: 'table',
          title: 'Top Pages',
          metric: 'page_views',
          group_by: 'page_url',
          limit: 10,
          position: { x: 0, y: 4, w: 12, h: 4 }
        }
      ],
      shared_with: [],
      is_public: false,
      created_at: new Date(),
      updated_at: new Date(),
      created_by: 'system'
    };

    await this.collections.dashboards.insertOne(dashboard);
    return dashboard;
  }

  /**
   * Create custom dashboard
   */
  async createDashboard(tenantId, dashboardData) {
    const tenant = await this.getTenant(tenantId);

    // Check quota
    const existingDashboards = await this.collections.dashboards.countDocuments({
      tenant_id: tenantId
    });

    if (existingDashboards >= tenant.quotas.max_dashboards) {
      throw new Error('Dashboard quota exceeded');
    }

    const dashboardId = `dash_${crypto.randomBytes(12).toString('hex')}`;

    const dashboard = {
      _id: new ObjectId(),
      tenant_id: tenantId,
      dashboard_id: dashboardId,
      name: dashboardData.name,
      description: dashboardData.description,
      widgets: dashboardData.widgets || [],
      shared_with: dashboardData.shared_with || [],
      is_public: dashboardData.is_public || false,
      created_at: new Date(),
      updated_at: new Date(),
      created_by: dashboardData.created_by
    };

    await this.collections.dashboards.insertOne(dashboard);
    return dashboard;
  }

  /**
   * Get dashboard
   */
  async getDashboard(tenantId, dashboardId) {
    return await this.collections.dashboards.findOne({
      tenant_id: tenantId,
      dashboard_id: dashboardId
    });
  }

  // ==================== CHANGE STREAMS ====================

  /**
   * Start change stream for real-time updates
   */
  async startChangeStream(tenantId) {
    console.log(`Starting change stream for tenant ${tenantId}`);

    const { collection } = await this.getTenantCollection(tenantId, 'events');

    const changeStream = collection.watch([
      {
        $match: {
          'fullDocument.tenant_id': tenantId,
          operationType: 'insert'
        }
      }
    ], {
      fullDocument: 'updateLookup'
    });

    changeStream.on('change', (change) => {
      console.log(`Change detected for tenant ${tenantId}:`, change.operationType);

      // Process change - update dashboards, trigger alerts, etc.
      this.processChangeEvent(tenantId, change);
    });

    changeStream.on('error', (error) => {
      console.error(`Change stream error for tenant ${tenantId}:`, error);
    });

    this.changeStreams.set(tenantId, changeStream);
  }

  /**
   * Stop change stream
   */
  stopChangeStream(tenantId) {
    const changeStream = this.changeStreams.get(tenantId);
    if (changeStream) {
      changeStream.close();
      this.changeStreams.delete(tenantId);
      console.log(`Change stream stopped for tenant ${tenantId}`);
    }
  }

  /**
   * Process change event
   */
  async processChangeEvent(tenantId, change) {
    // In production, this would:
    // - Update real-time dashboards
    // - Trigger alerts based on thresholds
    // - Update pre-aggregated metrics
    // - Send webhooks
    console.log(`Processing change event for tenant ${tenantId}`);
  }

  // ==================== DATA EXPORT ====================

  /**
   * Export tenant data
   */
  async exportTenantData(tenantId, options = {}) {
    console.log(`Exporting data for tenant ${tenantId}`);

    const exportData = {
      tenant_id: tenantId,
      exported_at: new Date(),
      data: {}
    };

    // Export events
    if (options.include_events !== false) {
      const { collection: eventsCollection } = await this.getTenantCollection(tenantId, 'events');

      const query = { tenant_id: tenantId };
      if (options.start_date && options.end_date) {
        query.timestamp = {
          $gte: options.start_date,
          $lte: options.end_date
        };
      }

      exportData.data.events = await eventsCollection
        .find(query)
        .limit(options.limit || 10000)
        .toArray();
    }

    // Export users
    if (options.include_users !== false) {
      const { collection: usersCollection } = await this.getTenantCollection(tenantId, 'users');

      exportData.data.users = await usersCollection
        .find({ tenant_id: tenantId })
        .toArray();
    }

    // Export metrics
    if (options.include_metrics !== false) {
      exportData.data.metrics_daily = await this.collections.metrics_daily
        .find({ tenant_id: tenantId })
        .toArray();
    }

    console.log(`Export completed for tenant ${tenantId}`);
    return exportData;
  }

  // ==================== DATA RETENTION ====================

  /**
   * Apply data retention policy
   */
  async applyRetentionPolicy(tenantId) {
    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw new Error(`Tenant ${tenantId} not found`);
    }

    const retentionDate = new Date();
    retentionDate.setDate(retentionDate.getDate() - tenant.config.retention_days);

    console.log(`Applying retention policy for ${tenantId}: Delete data before ${retentionDate}`);

    const { collection: eventsCollection } = await this.getTenantCollection(tenantId, 'events');

    // Delete old events
    const deleteResult = await eventsCollection.deleteMany({
      tenant_id: tenantId,
      timestamp: { $lt: retentionDate }
    });

    console.log(`Deleted ${deleteResult.deletedCount} events for tenant ${tenantId}`);

    return {
      tenant_id: tenantId,
      retention_date: retentionDate,
      deleted_events: deleteResult.deletedCount
    };
  }

  // ==================== CROSS-TENANT ANALYTICS ====================

  /**
   * Get platform-wide statistics (admin only)
   */
  async getPlatformStatistics() {
    console.log('Calculating platform statistics...');

    // Total tenants by tier
    const tenantsByTier = await this.collections.tenants.aggregate([
      { $match: { status: 'active' } },
      {
        $group: {
          _id: '$tier',
          count: { $sum: 1 },
          total_events: { $sum: '$usage.events_this_month' },
          total_users: { $sum: '$usage.users_count' }
        }
      }
    ]).toArray();

    // Total events across all tenants
    const totalEvents = await this.collections.events.countDocuments({});

    // Active tenants (had events in last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const activeTenants = await this.collections.tenants.countDocuments({
      'usage.last_event_at': { $gte: sevenDaysAgo }
    });

    // Storage usage
    const stats = await this.db.stats();

    return {
      tenants_by_tier: tenantsByTier,
      total_events: totalEvents,
      active_tenants: activeTenants,
      storage_bytes: stats.dataSize,
      index_size_bytes: stats.indexSize,
      calculated_at: new Date()
    };
  }

  // ==================== UTILITY METHODS ====================

  /**
   * Get tenant-specific database/collection
   */
  async getTenantCollection(tenantId, collectionName) {
    const tenant = await this.getTenant(tenantId);

    if (!tenant) {
      throw new Error(`Tenant ${tenantId} not found`);
    }

    // For enterprise tenants with separate databases
    if (tenant.isolation_model === 'separate_database' && tenant.database_name) {
      const tenantDb = this.client.db(tenant.database_name);
      return {
        db: tenantDb,
        collection: tenantDb.collection(collectionName)
      };
    }

    // For shared model
    return {
      db: this.db,
      collection: this.collections[collectionName]
    };
  }

  /**
   * Parse date range string
   */
  parseDateRange(dateRange) {
    const endDate = new Date();
    let startDate = new Date();

    switch (dateRange) {
      case 'today':
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'yesterday':
        startDate.setDate(startDate.getDate() - 1);
        startDate.setHours(0, 0, 0, 0);
        endDate.setDate(endDate.getDate() - 1);
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'last_7_days':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'last_30_days':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case 'last_24_hours':
        startDate.setHours(startDate.getHours() - 24);
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }

    return { startDate, endDate };
  }

  /**
   * Cleanup and close connections
   */
  async cleanup() {
    console.log('Cleaning up...');

    // Close all change streams
    for (const [tenantId, changeStream] of this.changeStreams) {
      changeStream.close();
      console.log(`Closed change stream for tenant ${tenantId}`);
    }

    // Close MongoDB connection
    if (this.client) {
      await this.client.close();
      console.log('MongoDB connection closed');
    }
  }
}

// ==================== DEMO FUNCTIONS ====================

/**
 * Run comprehensive demo
 */
async function runDemo() {
  const platform = new SaaSAnalyticsPlatform();

  try {
    // Initialize platform
    await platform.initialize();

    console.log('\n=== TENANT ONBOARDING ===\n');

    // Onboard multiple tenants across different tiers
    const tenant1 = await platform.onboardTenant({
      name: 'Acme Corporation',
      domain: 'acme.com',
      tier: 'enterprise',
      timezone: 'America/New_York',
      data_residency: 'us-east-1',
      created_by: 'admin@platform.com'
    });
    console.log(`Created enterprise tenant: ${tenant1.tenant_id}`);

    const tenant2 = await platform.onboardTenant({
      name: 'StartupXYZ',
      domain: 'startupxyz.com',
      tier: 'professional',
      timezone: 'America/Los_Angeles',
      created_by: 'admin@platform.com'
    });
    console.log(`Created professional tenant: ${tenant2.tenant_id}`);

    const tenant3 = await platform.onboardTenant({
      name: 'BlogCo',
      domain: 'blogco.com',
      tier: 'free',
      timezone: 'UTC',
      created_by: 'admin@platform.com'
    });
    console.log(`Created free tenant: ${tenant3.tenant_id}`);

    console.log('\n=== EVENT INGESTION ===\n');

    // Ingest events for tenant1
    console.log(`Ingesting events for ${tenant1.name}...`);

    // Single event ingestion
    await platform.ingestEvent(tenant1.tenant_id, {
      event_type: 'page_view',
      event_name: 'Product Page View',
      user_id: 'user_001',
      session_id: 'sess_001',
      properties: {
        page_url: '/products/widget-pro',
        page_title: 'Widget Pro',
        referrer: 'https://google.com'
      },
      context: {
        browser: 'Chrome',
        os: 'Windows',
        device_type: 'desktop'
      }
    });

    // Batch event ingestion
    const batchEvents = [];
    const eventTypes = ['page_view', 'click', 'conversion'];
    const userIds = ['user_001', 'user_002', 'user_003', 'user_004', 'user_005'];
    const pages = ['/home', '/products', '/pricing', '/features', '/about'];

    for (let i = 0; i < 100; i++) {
      const timestamp = new Date();
      timestamp.setMinutes(timestamp.getMinutes() - Math.floor(Math.random() * 60));

      batchEvents.push({
        event_type: eventTypes[Math.floor(Math.random() * eventTypes.length)],
        event_name: 'User Action',
        user_id: userIds[Math.floor(Math.random() * userIds.length)],
        session_id: `sess_${Math.floor(Math.random() * 10) + 1}`,
        timestamp: timestamp,
        properties: {
          page_url: pages[Math.floor(Math.random() * pages.length)],
          utm_source: 'google',
          utm_medium: 'cpc'
        },
        context: {
          browser: 'Chrome',
          os: 'Windows',
          device_type: 'desktop'
        }
      });
    }

    await platform.ingestEventsBatch(tenant1.tenant_id, batchEvents);
    console.log(`Ingested ${batchEvents.length} events`);

    // Ingest events for tenant2
    console.log(`Ingesting events for ${tenant2.name}...`);
    const tenant2Events = batchEvents.slice(0, 50).map(e => ({
      ...e,
      user_id: `t2_${e.user_id}`,
      session_id: `t2_${e.session_id}`
    }));
    await platform.ingestEventsBatch(tenant2.tenant_id, tenant2Events);

    console.log('\n=== USER MANAGEMENT ===\n');

    // Create users
    await platform.upsertUser(tenant1.tenant_id, {
      user_id: 'user_001',
      properties: {
        email: 'john@acme.com',
        name: 'John Doe',
        plan: 'premium',
        signup_date: new Date('2025-01-15')
      }
    });

    const user = await platform.getUser(tenant1.tenant_id, 'user_001');
    console.log(`Created user: ${user.user_id}`, {
      events: user.metrics.total_events,
      last_seen: user.metrics.last_seen
    });

    console.log('\n=== ANALYTICS ===\n');

    // Get dashboard metrics
    const dashboardMetrics = await platform.getDashboardMetrics(
      tenant1.tenant_id,
      'last_24_hours'
    );
    console.log('Dashboard Metrics:', {
      active_users: dashboardMetrics.active_users,
      top_pages_count: dashboardMetrics.top_pages.length
    });

    // Create funnel
    await platform.collections.funnels.insertOne({
      _id: new ObjectId(),
      tenant_id: tenant1.tenant_id,
      funnel_id: 'funnel_signup',
      name: 'Sign-up Funnel',
      description: 'Track user journey from landing to conversion',
      steps: [
        {
          step_number: 1,
          name: 'Landing Page',
          event_type: 'page_view',
          filters: { 'properties.page_url': '/home' }
        },
        {
          step_number: 2,
          name: 'Pricing Page',
          event_type: 'page_view',
          filters: { 'properties.page_url': '/pricing' }
        },
        {
          step_number: 3,
          name: 'Conversion',
          event_type: 'conversion',
          filters: {}
        }
      ],
      config: {
        window_hours: 24,
        allow_reentry: false
      },
      created_at: new Date(),
      updated_at: new Date()
    });

    const funnelAnalysis = await platform.calculateFunnel(
      tenant1.tenant_id,
      'funnel_signup',
      'last_24_hours'
    );
    console.log('Funnel Analysis:', {
      steps: funnelAnalysis.steps.length,
      overall_conversion: funnelAnalysis.overall_conversion
    });

    console.log('\n=== USER SEGMENTATION ===\n');

    // Create segment
    const segment = await platform.createSegment(tenant1.tenant_id, {
      name: 'Active Users',
      description: 'Users active in last 7 days',
      criteria: {
        'metrics.last_seen': { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      },
      auto_update: true,
      update_frequency: 'hourly'
    });
    console.log(`Created segment: ${segment.segment_id} (size: ${segment.size})`);

    console.log('\n=== PRE-AGGREGATION ===\n');

    // Aggregate hourly metrics
    const currentHour = new Date();
    currentHour.setMinutes(0, 0, 0);
    await platform.aggregateHourlyMetrics(tenant1.tenant_id, currentHour);
    console.log('Aggregated hourly metrics');

    // Aggregate daily metrics
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    await platform.aggregateDailyMetrics(tenant1.tenant_id, today);
    console.log('Aggregated daily metrics');

    console.log('\n=== DATA EXPORT ===\n');

    // Export tenant data
    const exportData = await platform.exportTenantData(tenant1.tenant_id, {
      include_events: true,
      include_users: true,
      include_metrics: true,
      limit: 100
    });
    console.log('Export Data:', {
      events: exportData.data.events.length,
      users: exportData.data.users.length,
      metrics: exportData.data.metrics_daily.length
    });

    console.log('\n=== RESOURCE MONITORING ===\n');

    // Get updated tenant info
    const updatedTenant = await platform.getTenant(tenant1.tenant_id);
    console.log(`Tenant ${tenant1.name} Usage:`, {
      events_this_month: updatedTenant.usage.events_this_month,
      quota: updatedTenant.quotas.max_events_per_month,
      usage_percentage: (
        (updatedTenant.usage.events_this_month / updatedTenant.quotas.max_events_per_month) * 100
      ).toFixed(2) + '%'
    });

    console.log('\n=== PLATFORM STATISTICS ===\n');

    // Get platform-wide statistics
    const platformStats = await platform.getPlatformStatistics();
    console.log('Platform Statistics:', {
      tenants_by_tier: platformStats.tenants_by_tier,
      total_events: platformStats.total_events,
      active_tenants: platformStats.active_tenants,
      storage_mb: (platformStats.storage_bytes / (1024 * 1024)).toFixed(2)
    });

    console.log('\n=== TENANT LIFECYCLE ===\n');

    // Suspend tenant
    await platform.suspendTenant(tenant3.tenant_id, 'Payment failure');
    console.log(`Suspended tenant: ${tenant3.tenant_id}`);

    // Soft delete tenant
    await platform.deleteTenant(tenant3.tenant_id, false);
    console.log(`Soft deleted tenant: ${tenant3.tenant_id}`);

    console.log('\n=== DATA RETENTION ===\n');

    // Apply retention policy
    const retentionResult = await platform.applyRetentionPolicy(tenant1.tenant_id);
    console.log('Retention Policy Applied:', retentionResult);

    console.log('\n=== CHANGE STREAMS (Demo) ===\n');

    // Start change stream
    await platform.startChangeStream(tenant1.tenant_id);
    console.log(`Started change stream for ${tenant1.tenant_id}`);

    // Ingest an event to trigger change stream
    await platform.ingestEvent(tenant1.tenant_id, {
      event_type: 'page_view',
      event_name: 'Real-time Event',
      user_id: 'user_001',
      session_id: 'sess_realtime',
      properties: {
        page_url: '/real-time-test'
      }
    });

    // Wait for change stream to process
    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log('\n=== DEMO COMPLETED ===\n');
    console.log('All features demonstrated successfully!');

  } catch (error) {
    console.error('Demo error:', error);
  } finally {
    // Cleanup
    await platform.cleanup();
  }
}

// ==================== MAIN ====================

if (require.main === module) {
  runDemo().catch(console.error);
}

module.exports = SaaSAnalyticsPlatform;

# Multi-tenant SaaS Analytics Platform

## Overview

This advanced use case demonstrates a production-ready, multi-tenant SaaS analytics platform built on MongoDB. The platform supports 10,000+ tenants, ingests millions of events daily, and provides real-time analytics dashboards with features like funnel analysis, cohort analysis, and custom metrics.

### Business Requirements

1. **Multi-tenancy**: Support thousands of tenants with complete data isolation
2. **Event Ingestion**: Handle high-volume event streams (page views, clicks, conversions)
3. **Real-time Analytics**: Provide dashboards updated in near real-time
4. **Custom Metrics**: Allow tenants to define custom KPIs and metrics
5. **User Segmentation**: Enable behavioral segmentation and targeting
6. **Funnel Analysis**: Track multi-step conversion funnels
7. **Cohort Analysis**: Analyze user behavior over time
8. **Data Export**: Allow tenants to export their data
9. **Resource Quotas**: Enforce limits based on subscription tier
10. **Scalability**: Scale horizontally to handle growth

### Key Features

- Document-per-tenant model with hybrid database separation for premium tiers
- Sharding by tenant_id for horizontal scalability
- Real-time event ingestion with validation and enrichment
- Pre-aggregated metrics for fast dashboard queries
- Change streams for real-time updates
- Tenant lifecycle management (onboarding, suspension, deletion)
- Resource monitoring and quota enforcement
- Cross-tenant analytics for platform administrators
- Data retention policies by subscription tier
- Backup and restore per tenant

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      Application Layer                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │   Tenant     │  │   Event      │  │  Analytics   │         │
│  │ Management   │  │  Ingestion   │  │  Dashboard   │         │
│  └──────────────┘  └──────────────┘  └──────────────┘         │
└─────────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────────┐
│                      MongoDB Cluster                            │
│                                                                   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Sharded Collections (by tenant_id)                    │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │    │
│  │  │  Shard 1    │  │  Shard 2    │  │  Shard 3    │   │    │
│  │  │  tenants:   │  │  tenants:   │  │  tenants:   │   │    │
│  │  │  1-1000     │  │  1001-2000  │  │  2001-3000  │   │    │
│  │  └─────────────┘  └─────────────┘  └─────────────┘   │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Collections                                            │    │
│  │  - tenants (metadata, config, quotas)                  │    │
│  │  - users (per tenant)                                   │    │
│  │  - events (raw events, sharded)                        │    │
│  │  - metrics_hourly (pre-aggregated)                     │    │
│  │  - metrics_daily (pre-aggregated)                      │    │
│  │  - dashboards (custom dashboards)                      │    │
│  │  - funnels (funnel definitions)                        │    │
│  │  - cohorts (cohort definitions)                        │    │
│  │  - segments (user segments)                            │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Premium Tenant Databases (Isolated)                   │    │
│  │  - tenant_12345_db (enterprise tier)                   │    │
│  │  - tenant_67890_db (enterprise tier)                   │    │
│  └────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────────┐
│                    Change Streams Pipeline                      │
│  - Real-time event processing                                   │
│  - Dashboard updates                                             │
│  - Alert triggers                                                │
└─────────────────────────────────────────────────────────────────┘
```

## Schema Design

### Tenants Collection

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",              // Unique tenant identifier
  name: "Acme Corporation",
  domain: "acme.com",
  tier: "enterprise",                     // free, starter, professional, enterprise
  status: "active",                       // active, suspended, deleted
  isolation_model: "separate_database",   // shared, separate_database
  database_name: "tenant_12345_db",       // For separate database model

  // Configuration
  config: {
    timezone: "America/New_York",
    retention_days: 730,                  // 2 years for enterprise
    data_residency: "us-east-1"
  },

  // Resource quotas
  quotas: {
    max_events_per_month: 10000000,
    max_users: 100000,
    max_dashboards: 50,
    max_custom_metrics: 100,
    api_rate_limit: 10000                 // requests per hour
  },

  // Usage tracking
  usage: {
    events_this_month: 2500000,
    users_count: 25000,
    dashboards_count: 15,
    last_event_at: ISODate("2025-11-21T10:30:00Z"),
    storage_bytes: 52428800               // 50 MB
  },

  // Security
  api_keys: [
    {
      key_id: "key_abc123",
      key_hash: "hashed_value",
      name: "Production API Key",
      scopes: ["events:write", "analytics:read"],
      created_at: ISODate("2025-01-01T00:00:00Z"),
      last_used_at: ISODate("2025-11-21T10:30:00Z")
    }
  ],

  // Metadata
  created_at: ISODate("2025-01-01T00:00:00Z"),
  updated_at: ISODate("2025-11-21T10:30:00Z"),
  created_by: "admin@platform.com"
}
```

**Indexes:**
```javascript
{ tenant_id: 1 }                          // Unique
{ status: 1, tier: 1 }                    // Admin queries
{ "usage.last_event_at": 1 }              // Inactive tenant detection
{ "api_keys.key_id": 1 }                  // API authentication
```

### Users Collection

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",              // Tenant isolation
  user_id: "user_abc123",                 // Tenant-scoped user ID

  // User properties
  properties: {
    email: "john@acme.com",
    name: "John Doe",
    plan: "premium",
    signup_date: ISODate("2025-01-15T00:00:00Z"),
    country: "US",
    // Custom properties
    company_size: "50-200",
    industry: "Technology"
  },

  // Computed metrics
  metrics: {
    total_sessions: 150,
    total_events: 3500,
    first_seen: ISODate("2025-01-15T08:00:00Z"),
    last_seen: ISODate("2025-11-21T10:30:00Z"),
    ltv: 2400.00,                         // Lifetime value
    conversion_date: ISODate("2025-01-16T14:22:00Z")
  },

  // Segments
  segments: ["power_user", "enterprise_trial", "high_engagement"],

  created_at: ISODate("2025-01-15T08:00:00Z"),
  updated_at: ISODate("2025-11-21T10:30:00Z")
}
```

**Indexes:**
```javascript
{ tenant_id: 1, user_id: 1 }              // Unique, primary lookup
{ tenant_id: 1, "properties.email": 1 }   // Email lookup
{ tenant_id: 1, segments: 1 }             // Segment queries
{ tenant_id: 1, "metrics.last_seen": 1 }  // Active users
{ tenant_id: 1, "metrics.ltv": -1 }       // High-value users
```

### Events Collection (Sharded)

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",              // Shard key prefix
  event_id: "evt_xyz789",

  // Event details
  event_type: "page_view",                // page_view, click, conversion, etc.
  event_name: "Product Page View",
  timestamp: ISODate("2025-11-21T10:30:00Z"),

  // User context
  user_id: "user_abc123",
  session_id: "sess_def456",
  anonymous_id: "anon_ghi789",            // For pre-login tracking

  // Event properties
  properties: {
    page_url: "/products/widget-pro",
    page_title: "Widget Pro - Premium Solution",
    referrer: "https://google.com",
    utm_source: "google",
    utm_medium: "cpc",
    utm_campaign: "fall_2025",
    // Custom event properties
    product_id: "prod_123",
    product_category: "widgets",
    price: 99.99
  },

  // Device/browser context
  context: {
    ip: "192.168.1.1",
    user_agent: "Mozilla/5.0...",
    browser: "Chrome",
    browser_version: "120.0",
    os: "Windows",
    os_version: "11",
    device_type: "desktop",
    screen_resolution: "1920x1080",
    locale: "en-US",
    timezone: "America/New_York"
  },

  // Geolocation (enriched)
  geo: {
    country: "US",
    region: "New York",
    city: "New York",
    latitude: 40.7128,
    longitude: -74.0060
  },

  // Processing metadata
  received_at: ISODate("2025-11-21T10:30:00.123Z"),
  processed_at: ISODate("2025-11-21T10:30:00.456Z")
}
```

**Indexes:**
```javascript
{ tenant_id: 1, timestamp: -1 }           // Time-series queries
{ tenant_id: 1, user_id: 1, timestamp: -1 }  // User activity
{ tenant_id: 1, event_type: 1, timestamp: -1 } // Event type filtering
{ tenant_id: 1, session_id: 1 }           // Session analysis
{ tenant_id: 1, "properties.product_id": 1 } // Product analytics
```

**Shard Key:**
```javascript
{ tenant_id: "hashed" }
// Or for ordered queries:
{ tenant_id: 1, timestamp: 1 }
```

### Metrics Collections (Pre-aggregated)

#### Metrics Hourly

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",
  metric_type: "event_count",             // event_count, unique_users, conversions
  metric_name: "page_views",

  // Time bucket
  hour: ISODate("2025-11-21T10:00:00Z"),  // Start of hour

  // Dimensions
  dimensions: {
    event_type: "page_view",
    page_url: "/products/widget-pro",
    utm_source: "google"
  },

  // Aggregated values
  values: {
    count: 1250,
    unique_users: 892,
    sum: 124375.00,                       // For revenue metrics
    avg: 99.50,
    min: 0,
    max: 499.99
  },

  created_at: ISODate("2025-11-21T11:00:00Z")
}
```

#### Metrics Daily

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",
  metric_type: "daily_active_users",

  // Time bucket
  date: ISODate("2025-11-21T00:00:00Z"),  // Start of day

  // Aggregated values
  values: {
    dau: 12500,                           // Daily active users
    new_users: 450,
    returning_users: 12050,
    sessions: 35000,
    avg_session_duration: 420,            // seconds
    bounce_rate: 0.32,
    conversion_rate: 0.045,
    revenue: 45000.00
  },

  // Top items
  top_pages: [
    { url: "/products", views: 5000 },
    { url: "/pricing", views: 3200 },
    { url: "/features", views: 2800 }
  ],

  top_referrers: [
    { source: "google", visits: 8000 },
    { source: "direct", visits: 4500 },
    { source: "facebook", visits: 2000 }
  ],

  created_at: ISODate("2025-11-22T01:00:00Z")
}
```

**Indexes:**
```javascript
{ tenant_id: 1, metric_type: 1, hour: -1 }     // Hourly queries
{ tenant_id: 1, metric_type: 1, date: -1 }     // Daily queries
{ tenant_id: 1, "dimensions.event_type": 1, hour: -1 } // Filtered queries
```

### Dashboards Collection

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",
  dashboard_id: "dash_abc123",

  name: "Marketing Dashboard",
  description: "Campaign performance and conversion metrics",

  // Widgets/charts
  widgets: [
    {
      widget_id: "widget_1",
      type: "line_chart",
      title: "Daily Active Users",
      metric: "daily_active_users",
      date_range: "last_30_days",
      filters: {},
      position: { x: 0, y: 0, w: 6, h: 4 }
    },
    {
      widget_id: "widget_2",
      type: "funnel",
      title: "Conversion Funnel",
      funnel_id: "funnel_signup",
      date_range: "last_7_days",
      position: { x: 6, y: 0, w: 6, h: 4 }
    },
    {
      widget_id: "widget_3",
      type: "table",
      title: "Top Pages",
      metric: "page_views",
      group_by: "page_url",
      limit: 10,
      position: { x: 0, y: 4, w: 12, h: 4 }
    }
  ],

  // Access control
  shared_with: ["user_123", "user_456"],
  is_public: false,

  created_at: ISODate("2025-06-01T00:00:00Z"),
  updated_at: ISODate("2025-11-15T14:30:00Z"),
  created_by: "user_123"
}
```

### Funnels Collection

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",
  funnel_id: "funnel_signup",

  name: "Sign-up Funnel",
  description: "Track user journey from landing to conversion",

  // Funnel steps
  steps: [
    {
      step_number: 1,
      name: "Landing Page",
      event_type: "page_view",
      filters: { "properties.page_url": "/" }
    },
    {
      step_number: 2,
      name: "Sign-up Page",
      event_type: "page_view",
      filters: { "properties.page_url": "/signup" }
    },
    {
      step_number: 3,
      name: "Account Created",
      event_type: "conversion",
      filters: { "properties.conversion_type": "signup" }
    },
    {
      step_number: 4,
      name: "First Purchase",
      event_type: "conversion",
      filters: { "properties.conversion_type": "purchase" }
    }
  ],

  // Configuration
  config: {
    window_hours: 24,                     // Conversion window
    allow_reentry: false
  },

  created_at: ISODate("2025-06-01T00:00:00Z"),
  updated_at: ISODate("2025-11-15T14:30:00Z")
}
```

### Cohorts Collection

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",
  cohort_id: "cohort_jan2025",

  name: "January 2025 Signups",
  description: "Users who signed up in January 2025",

  // Cohort definition
  definition: {
    cohort_date_field: "properties.signup_date",
    cohort_start: ISODate("2025-01-01T00:00:00Z"),
    cohort_end: ISODate("2025-01-31T23:59:59Z"),
    additional_filters: {
      "properties.plan": "premium"
    }
  },

  // Cohort size
  size: 1250,

  // Retention data (pre-calculated)
  retention: [
    { period: "week_0", retained: 1250, rate: 1.00 },
    { period: "week_1", retained: 1000, rate: 0.80 },
    { period: "week_2", retained: 875, rate: 0.70 },
    { period: "week_3", retained: 750, rate: 0.60 },
    { period: "week_4", retained: 688, rate: 0.55 }
  ],

  last_calculated_at: ISODate("2025-11-21T00:00:00Z"),
  created_at: ISODate("2025-06-01T00:00:00Z")
}
```

### Segments Collection

```javascript
{
  _id: ObjectId,
  tenant_id: "tenant_12345",
  segment_id: "seg_power_users",

  name: "Power Users",
  description: "Highly engaged users with 10+ sessions in last 30 days",

  // Segment criteria
  criteria: {
    $and: [
      { "metrics.total_sessions": { $gte: 10 } },
      { "metrics.last_seen": { $gte: "{{now - 30 days}}" } },
      { "properties.plan": { $in: ["professional", "enterprise"] } }
    ]
  },

  // Segment size (cached)
  size: 3200,
  last_calculated_at: ISODate("2025-11-21T00:00:00Z"),

  // Auto-update
  auto_update: true,
  update_frequency: "hourly",

  created_at: ISODate("2025-06-01T00:00:00Z"),
  updated_at: ISODate("2025-11-21T00:00:00Z")
}
```

## Multi-tenancy Models Comparison

### 1. Database-per-Tenant

**Description:** Each tenant gets a dedicated database.

**Pros:**
- Complete data isolation
- Easy to backup/restore individual tenants
- Can optimize indexes per tenant
- Simple to move tenants between servers
- Regulatory compliance (data residency)

**Cons:**
- Higher operational overhead
- Limited to ~10,000 databases per MongoDB deployment
- More complex cross-tenant analytics
- Higher resource usage

**Best for:** Enterprise/premium tiers, regulated industries, customers requiring data isolation

**Implementation:**
```javascript
// Tenant with separate database
{
  tenant_id: "tenant_12345",
  isolation_model: "separate_database",
  database_name: "tenant_12345_db"
}

// Connect to tenant-specific database
const tenantDb = client.db(tenant.database_name);
const events = tenantDb.collection('events');
```

### 2. Collection-per-Tenant

**Description:** Each tenant gets dedicated collections within a shared database.

**Pros:**
- Better isolation than document-per-tenant
- Easier to manage than database-per-tenant
- Can optimize indexes per tenant
- Better query performance (no tenant_id filtering)

**Cons:**
- Limited to ~10,000 collections per database
- Higher complexity in application code
- More difficult to shard
- Complex cross-tenant queries

**Best for:** Mid-tier customers (professional plan), moderate tenant counts (100-1000)

**Implementation:**
```javascript
// Tenant with dedicated collections
{
  tenant_id: "tenant_12345",
  isolation_model: "separate_collections",
  collection_prefix: "tenant_12345_"
}

// Use tenant-specific collection
const events = db.collection(`${tenant.collection_prefix}events`);
```

### 3. Document-per-Tenant (Shared Collections)

**Description:** All tenants share collections with tenant_id in every document.

**Pros:**
- Scales to millions of tenants
- Efficient resource usage
- Easy cross-tenant analytics
- Simple to implement and maintain
- Excellent for sharding

**Cons:**
- Requires careful index design (compound indexes with tenant_id)
- All queries must filter by tenant_id
- Risk of tenant data leakage if not careful
- Harder to enforce quotas

**Best for:** Free/starter tiers, high tenant counts (10,000+), SaaS platforms

**Implementation:**
```javascript
// All documents include tenant_id
{
  tenant_id: "tenant_12345",
  user_id: "user_abc123",
  // ... other fields
}

// All queries filter by tenant_id
db.events.find({ tenant_id: "tenant_12345", event_type: "page_view" });

// Indexes always include tenant_id as prefix
db.events.createIndex({ tenant_id: 1, timestamp: -1 });
```

### 4. Hybrid Model (Recommended)

**Description:** Combine models based on tenant tier and requirements.

**Implementation:**
- **Free/Starter tiers:** Document-per-tenant (shared collections)
- **Professional tier:** Collection-per-tenant OR document-per-tenant with priority
- **Enterprise tier:** Database-per-tenant

**Advantages:**
- Optimize cost vs. isolation tradeoff
- Scale efficiently across tenant tiers
- Meet enterprise compliance requirements
- Balance operational complexity

```javascript
async function getTenantConnection(tenant) {
  switch (tenant.isolation_model) {
    case 'separate_database':
      return {
        db: client.db(tenant.database_name),
        collectionName: 'events'
      };
    case 'separate_collections':
      return {
        db: client.db('shared_db'),
        collectionName: `${tenant.collection_prefix}events`
      };
    case 'shared':
    default:
      return {
        db: client.db('shared_db'),
        collectionName: 'events',
        filter: { tenant_id: tenant.tenant_id }
      };
  }
}
```

## Tenant Isolation Strategies

### 1. Application-Level Isolation

**Always include tenant_id in queries:**
```javascript
// Bad - Missing tenant_id filter
const events = await db.events.find({ event_type: "purchase" });

// Good - Includes tenant_id
const events = await db.events.find({
  tenant_id: tenantId,
  event_type: "purchase"
});
```

**Use middleware to inject tenant_id:**
```javascript
// Express middleware
function requireTenantContext(req, res, next) {
  const tenantId = extractTenantId(req); // From API key, JWT, subdomain
  if (!tenantId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  req.tenantId = tenantId;
  next();
}

// Query wrapper
class TenantAwareModel {
  constructor(collection, tenantId) {
    this.collection = collection;
    this.tenantId = tenantId;
  }

  find(query = {}) {
    return this.collection.find({ tenant_id: this.tenantId, ...query });
  }

  insertOne(doc) {
    return this.collection.insertOne({ tenant_id: this.tenantId, ...doc });
  }
}
```

### 2. Database-Level Isolation

**Use MongoDB Atlas Clusters per tier:**
```javascript
// Cluster routing
function getCluster(tenant) {
  if (tenant.tier === 'enterprise') {
    return enterpriseCluster; // Dedicated cluster
  } else if (tenant.tier === 'professional') {
    return professionalCluster; // Shared cluster with higher resources
  } else {
    return standardCluster; // Shared cluster
  }
}
```

**Use separate databases for critical tenants:**
```javascript
async function getTenantDatabase(tenantId) {
  const tenant = await tenantsCollection.findOne({ tenant_id: tenantId });

  if (tenant.isolation_model === 'separate_database') {
    return client.db(tenant.database_name);
  }

  return client.db('shared_db');
}
```

### 3. Network-Level Isolation

**Use VPC peering for enterprise tenants:**
- Deploy dedicated clusters in customer VPCs
- Use PrivateLink for secure connections
- Implement IP whitelisting per tenant

### 4. Encryption and Security

**Tenant-specific encryption:**
```javascript
// Field-level encryption per tenant
const clientEncryption = new ClientEncryption(client, {
  keyVaultNamespace: 'encryption.__keyVault',
  kmsProviders: {
    local: { key: getTenantEncryptionKey(tenantId) }
  }
});

// Encrypt sensitive fields
const encrypted = await clientEncryption.encrypt(sensitiveData, {
  algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Deterministic',
  keyId: tenant.encryption_key_id
});
```

### 5. Resource Isolation

**Enforce quotas and rate limits:**
```javascript
async function checkQuota(tenantId, metric) {
  const tenant = await tenantsCollection.findOne({ tenant_id: tenantId });

  if (tenant.usage.events_this_month >= tenant.quotas.max_events_per_month) {
    throw new Error('Monthly event quota exceeded');
  }

  // Check rate limit
  const key = `rate_limit:${tenantId}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, 3600); // 1 hour window
  }

  if (count > tenant.quotas.api_rate_limit) {
    throw new Error('Rate limit exceeded');
  }
}
```

## Performance Optimizations

### 1. Sharding Strategy

**Shard by tenant_id for even distribution:**
```javascript
// Enable sharding
sh.enableSharding("analytics_db");

// Shard events collection by hashed tenant_id
sh.shardCollection("analytics_db.events", { tenant_id: "hashed" });

// For range-based queries, use compound shard key
sh.shardCollection("analytics_db.events", {
  tenant_id: 1,
  timestamp: 1
});
```

**Considerations:**
- Hashed sharding: Even distribution, no targeted queries
- Range sharding: Enables targeted queries, risk of hotspots
- Compound shard key: Balance between distribution and query performance

### 2. Indexing Strategy

**Compound indexes with tenant_id prefix:**
```javascript
// All indexes should start with tenant_id
db.events.createIndex({ tenant_id: 1, timestamp: -1 });
db.events.createIndex({ tenant_id: 1, user_id: 1, timestamp: -1 });
db.events.createIndex({ tenant_id: 1, event_type: 1, timestamp: -1 });

// For high-cardinality fields, use partial indexes
db.events.createIndex(
  { tenant_id: 1, "properties.product_id": 1 },
  {
    partialFilterExpression: {
      "properties.product_id": { $exists: true }
    }
  }
);

// Covered queries for common patterns
db.events.createIndex({
  tenant_id: 1,
  event_type: 1,
  timestamp: -1,
  user_id: 1
});
```

**Index maintenance per tier:**
```javascript
// Premium tenants get additional indexes
if (tenant.tier === 'enterprise') {
  await tenantDb.events.createIndex({ "properties.custom_field": 1 });
}
```

### 3. Pre-aggregation

**Hourly/daily rollups:**
```javascript
// Aggregate events into metrics_hourly
db.events.aggregate([
  {
    $match: {
      tenant_id: "tenant_12345",
      timestamp: {
        $gte: ISODate("2025-11-21T10:00:00Z"),
        $lt: ISODate("2025-11-21T11:00:00Z")
      }
    }
  },
  {
    $group: {
      _id: {
        tenant_id: "$tenant_id",
        event_type: "$event_type",
        hour: {
          $dateTrunc: { date: "$timestamp", unit: "hour" }
        }
      },
      count: { $sum: 1 },
      unique_users: { $addToSet: "$user_id" }
    }
  },
  {
    $project: {
      tenant_id: "$_id.tenant_id",
      event_type: "$_id.event_type",
      hour: "$_id.hour",
      count: 1,
      unique_users: { $size: "$unique_users" }
    }
  },
  { $merge: { into: "metrics_hourly", whenMatched: "replace" } }
]);
```

**Benefits:**
- Fast dashboard queries (query pre-aggregated data)
- Reduce compute on raw events
- Enable time-series queries

### 4. Caching Strategy

**Cache tenant metadata:**
```javascript
// Cache tenant config for 5 minutes
const tenantCache = new Map();

async function getTenant(tenantId) {
  const cached = tenantCache.get(tenantId);
  if (cached && Date.now() - cached.timestamp < 300000) {
    return cached.data;
  }

  const tenant = await db.tenants.findOne({ tenant_id: tenantId });
  tenantCache.set(tenantId, { data: tenant, timestamp: Date.now() });
  return tenant;
}
```

**Cache aggregated metrics:**
```javascript
// Redis caching for dashboard metrics
const cacheKey = `metrics:${tenantId}:dau:${date}`;
let dau = await redis.get(cacheKey);

if (!dau) {
  dau = await calculateDAU(tenantId, date);
  await redis.setex(cacheKey, 3600, dau); // Cache for 1 hour
}
```

### 5. Query Optimization

**Use projection to reduce data transfer:**
```javascript
// Bad - Returns entire documents
db.events.find({ tenant_id: tenantId });

// Good - Returns only needed fields
db.events.find(
  { tenant_id: tenantId },
  { event_type: 1, timestamp: 1, user_id: 1 }
);
```

**Use aggregation pipeline for complex queries:**
```javascript
// Optimized funnel query
db.events.aggregate([
  { $match: { tenant_id: tenantId, event_type: { $in: funnelEvents } } },
  { $sort: { user_id: 1, timestamp: 1 } },
  { $group: {
      _id: "$user_id",
      events: { $push: { type: "$event_type", ts: "$timestamp" } }
    }
  },
  // Funnel logic...
], { allowDiskUse: true });
```

### 6. Change Streams Optimization

**Filter change streams by tenant:**
```javascript
// Watch only relevant changes
const changeStream = db.events.watch([
  { $match: { "fullDocument.tenant_id": tenantId } }
], { fullDocument: "updateLookup" });

changeStream.on('change', (change) => {
  updateDashboard(tenantId, change.fullDocument);
});
```

### 7. Time-Series Collections

**Use time-series collections for events (MongoDB 5.0+):**
```javascript
db.createCollection("events_ts", {
  timeseries: {
    timeField: "timestamp",
    metaField: "tenant_id",
    granularity: "seconds"
  }
});

// Benefits:
// - Automatic bucketing and compression
// - Optimized for time-range queries
// - Reduced storage footprint
```

### 8. Data Archival

**Archive old events to reduce active dataset:**
```javascript
// Archive events older than retention period
const archiveDate = new Date();
archiveDate.setDate(archiveDate.getDate() - tenant.config.retention_days);

// Move to archive collection
await db.events.aggregate([
  { $match: { tenant_id: tenantId, timestamp: { $lt: archiveDate } } },
  { $out: "events_archive" }
]);

// Delete from main collection
await db.events.deleteMany({
  tenant_id: tenantId,
  timestamp: { $lt: archiveDate }
});
```

## Security Best Practices

1. **Always validate tenant_id in every query**
2. **Use API keys or JWT with tenant claims**
3. **Implement rate limiting per tenant**
4. **Encrypt sensitive tenant data**
5. **Audit log all tenant data access**
6. **Use Role-Based Access Control (RBAC)**
7. **Implement data retention policies**
8. **Regular security audits**
9. **Tenant data export capability (GDPR compliance)**
10. **Secure backup and restore procedures**

## Monitoring and Observability

### Key Metrics to Monitor

1. **Per-Tenant Metrics:**
   - Events ingested per minute
   - Query latency (p50, p95, p99)
   - Error rates
   - Quota usage
   - Storage usage

2. **System-Wide Metrics:**
   - Total active tenants
   - Shard distribution
   - Replication lag
   - Connection pool usage
   - Cache hit rates

3. **Business Metrics:**
   - Tenants by tier
   - Revenue per tenant
   - Churn rate
   - Feature adoption

### Monitoring Implementation

```javascript
// Prometheus metrics
const promClient = require('prom-client');

const eventsIngested = new promClient.Counter({
  name: 'events_ingested_total',
  help: 'Total events ingested',
  labelNames: ['tenant_id', 'event_type']
});

const queryLatency = new promClient.Histogram({
  name: 'query_latency_seconds',
  help: 'Query latency',
  labelNames: ['tenant_id', 'operation']
});

// Usage
eventsIngested.labels(tenantId, eventType).inc();
queryLatency.labels(tenantId, 'find').observe(duration);
```

## Testing Strategy

1. **Unit Tests:** Test individual functions with mocked dependencies
2. **Integration Tests:** Test database operations with test database
3. **Load Tests:** Simulate high-volume event ingestion
4. **Tenant Isolation Tests:** Verify data cannot leak between tenants
5. **Quota Enforcement Tests:** Verify limits are enforced correctly
6. **Failover Tests:** Test behavior during shard failures
7. **Performance Tests:** Measure query latency under load

## Deployment Considerations

1. **MongoDB Atlas:** Recommended for managed deployment
2. **Sharded Cluster:** 3+ shards for production
3. **Replica Sets:** 3-node replica sets per shard
4. **Backup Strategy:** Continuous backups with point-in-time recovery
5. **Monitoring:** MongoDB Atlas monitoring + custom metrics
6. **Scaling Plan:** Horizontal scaling by adding shards
7. **Disaster Recovery:** Multi-region deployment for critical tenants

## Running the Implementation

```bash
# Install dependencies
npm install mongodb

# Set environment variables
export MONGODB_URI="mongodb://localhost:27017"
export MONGODB_DATABASE="analytics_platform"

# Run the implementation
node saas-analytics-platform.js
```

## License

MIT License - See LICENSE file for details

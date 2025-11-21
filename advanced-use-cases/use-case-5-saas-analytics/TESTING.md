# Testing Guide for Multi-tenant SaaS Analytics Platform

## Quick Start

### Prerequisites

```bash
# Install Node.js (v18 or higher)
# Install MongoDB (v6.0 or higher)

# Install dependencies
npm install mongodb
```

### Environment Setup

```bash
# Set MongoDB connection string
export MONGODB_URI="mongodb://localhost:27017"
export MONGODB_DATABASE="analytics_platform"

# Optional: Enable sharding (requires sharded cluster)
export ENABLE_SHARDING="false"
```

### Run the Demo

```bash
# Run the complete demo
node saas-analytics-platform.js

# Expected output:
# - Creates 3 tenants (enterprise, professional, free tiers)
# - Ingests 150+ events
# - Demonstrates analytics features
# - Shows platform statistics
```

## Testing Individual Features

### 1. Tenant Onboarding

```javascript
const SaaSAnalyticsPlatform = require('./saas-analytics-platform.js');

async function testOnboarding() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  // Create enterprise tenant
  const tenant = await platform.onboardTenant({
    name: 'Test Corp',
    domain: 'testcorp.com',
    tier: 'enterprise',
    timezone: 'America/New_York',
    created_by: 'admin@test.com'
  });

  console.log('Tenant created:', tenant.tenant_id);
  console.log('API Key:', tenant.api_keys[0].key_secret); // Only shown on creation

  await platform.cleanup();
}

testOnboarding();
```

### 2. Event Ingestion

```javascript
async function testEventIngestion() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  const tenantId = 'YOUR_TENANT_ID';

  // Single event
  await platform.ingestEvent(tenantId, {
    event_type: 'page_view',
    event_name: 'Homepage View',
    user_id: 'user_123',
    session_id: 'sess_456',
    properties: {
      page_url: '/',
      referrer: 'https://google.com'
    }
  });

  // Batch events
  const events = Array.from({ length: 100 }, (_, i) => ({
    event_type: 'page_view',
    user_id: `user_${i % 10}`,
    session_id: `sess_${i % 5}`,
    properties: { page_url: `/page-${i}` }
  }));

  await platform.ingestEventsBatch(tenantId, events);

  await platform.cleanup();
}

testEventIngestion();
```

### 3. Analytics Queries

```javascript
async function testAnalytics() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  const tenantId = 'YOUR_TENANT_ID';

  // Dashboard metrics
  const metrics = await platform.getDashboardMetrics(tenantId, 'last_24_hours');
  console.log('Active Users:', metrics.active_users);
  console.log('Top Pages:', metrics.top_pages);

  // Funnel analysis
  const funnel = await platform.calculateFunnel(tenantId, 'funnel_signup');
  console.log('Conversion Rate:', funnel.overall_conversion);

  await platform.cleanup();
}

testAnalytics();
```

### 4. User Segmentation

```javascript
async function testSegmentation() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  const tenantId = 'YOUR_TENANT_ID';

  // Create segment
  const segment = await platform.createSegment(tenantId, {
    name: 'Power Users',
    description: 'Users with 10+ sessions',
    criteria: {
      'metrics.total_sessions': { $gte: 10 }
    },
    auto_update: true
  });

  console.log('Segment created:', segment.segment_id);
  console.log('Segment size:', segment.size);

  // Get users in segment
  const users = await platform.getUsersBySegment(tenantId, segment.segment_id);
  console.log('Users:', users.length);

  await platform.cleanup();
}

testSegmentation();
```

### 5. Data Export

```javascript
async function testDataExport() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  const tenantId = 'YOUR_TENANT_ID';

  // Export all data
  const exportData = await platform.exportTenantData(tenantId, {
    include_events: true,
    include_users: true,
    include_metrics: true,
    limit: 10000
  });

  console.log('Events exported:', exportData.data.events.length);
  console.log('Users exported:', exportData.data.users.length);

  // Save to file
  const fs = require('fs');
  fs.writeFileSync(
    `export_${tenantId}.json`,
    JSON.stringify(exportData, null, 2)
  );

  await platform.cleanup();
}

testDataExport();
```

## Performance Testing

### Load Test - Event Ingestion

```javascript
async function loadTest() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  const tenantId = 'YOUR_TENANT_ID';
  const batchSize = 1000;
  const batches = 10;

  console.log(`Ingesting ${batchSize * batches} events...`);

  const startTime = Date.now();

  for (let i = 0; i < batches; i++) {
    const events = Array.from({ length: batchSize }, (_, j) => ({
      event_type: 'page_view',
      user_id: `user_${(i * batchSize + j) % 100}`,
      session_id: `sess_${(i * batchSize + j) % 20}`,
      properties: {
        page_url: `/page-${j}`,
        batch: i
      }
    }));

    await platform.ingestEventsBatch(tenantId, events);
    console.log(`Batch ${i + 1}/${batches} completed`);
  }

  const duration = Date.now() - startTime;
  const eventsPerSecond = (batchSize * batches) / (duration / 1000);

  console.log(`\nPerformance Results:`);
  console.log(`Total events: ${batchSize * batches}`);
  console.log(`Duration: ${duration}ms`);
  console.log(`Throughput: ${eventsPerSecond.toFixed(2)} events/second`);

  await platform.cleanup();
}

loadTest();
```

### Query Performance Test

```javascript
async function queryPerformanceTest() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  const tenantId = 'YOUR_TENANT_ID';

  // Test various query patterns
  const tests = [
    {
      name: 'Dashboard Metrics (24h)',
      fn: () => platform.getDashboardMetrics(tenantId, 'last_24_hours')
    },
    {
      name: 'Dashboard Metrics (30d)',
      fn: () => platform.getDashboardMetrics(tenantId, 'last_30_days')
    },
    {
      name: 'User Lookup',
      fn: () => platform.getUser(tenantId, 'user_001')
    }
  ];

  for (const test of tests) {
    const start = Date.now();
    await test.fn();
    const duration = Date.now() - start;
    console.log(`${test.name}: ${duration}ms`);
  }

  await platform.cleanup();
}

queryPerformanceTest();
```

## Multi-tenancy Testing

### Tenant Isolation Test

```javascript
async function testTenantIsolation() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  // Create two tenants
  const tenant1 = await platform.onboardTenant({
    name: 'Tenant 1',
    domain: 'tenant1.com',
    tier: 'professional'
  });

  const tenant2 = await platform.onboardTenant({
    name: 'Tenant 2',
    domain: 'tenant2.com',
    tier: 'professional'
  });

  // Ingest events for both
  await platform.ingestEvent(tenant1.tenant_id, {
    event_type: 'page_view',
    user_id: 'user_t1',
    properties: { page_url: '/tenant1-page' }
  });

  await platform.ingestEvent(tenant2.tenant_id, {
    event_type: 'page_view',
    user_id: 'user_t2',
    properties: { page_url: '/tenant2-page' }
  });

  // Verify isolation
  const metrics1 = await platform.getDashboardMetrics(tenant1.tenant_id);
  const metrics2 = await platform.getDashboardMetrics(tenant2.tenant_id);

  console.log('Tenant 1 active users:', metrics1.active_users);
  console.log('Tenant 2 active users:', metrics2.active_users);

  // Each should only see their own users
  if (metrics1.active_users === 1 && metrics2.active_users === 1) {
    console.log('✓ Tenant isolation verified');
  } else {
    console.error('✗ Tenant isolation failed!');
  }

  await platform.cleanup();
}

testTenantIsolation();
```

### Quota Enforcement Test

```javascript
async function testQuotaEnforcement() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  // Create free tier tenant with low quota
  const tenant = await platform.onboardTenant({
    name: 'Free Tenant',
    domain: 'free.com',
    tier: 'free' // 100,000 events/month
  });

  console.log('Max events:', tenant.quotas.max_events_per_month);

  try {
    // Try to exceed quota
    const events = Array.from({ length: 200000 }, (_, i) => ({
      event_type: 'page_view',
      user_id: `user_${i}`
    }));

    await platform.ingestEventsBatch(tenant.tenant_id, events);
    console.error('✗ Quota not enforced!');
  } catch (error) {
    if (error.message.includes('quota exceeded')) {
      console.log('✓ Quota enforcement working');
    } else {
      console.error('✗ Unexpected error:', error.message);
    }
  }

  await platform.cleanup();
}

testQuotaEnforcement();
```

## Monitoring and Observability

### Check Platform Health

```javascript
async function checkPlatformHealth() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  // Platform statistics
  const stats = await platform.getPlatformStatistics();

  console.log('\n=== PLATFORM HEALTH ===');
  console.log('Active Tenants:', stats.active_tenants);
  console.log('Total Events:', stats.total_events);
  console.log('Storage (MB):', (stats.storage_bytes / (1024 * 1024)).toFixed(2));
  console.log('Index Size (MB):', (stats.index_size_bytes / (1024 * 1024)).toFixed(2));

  console.log('\nTenants by Tier:');
  for (const tier of stats.tenants_by_tier) {
    console.log(`  ${tier._id}: ${tier.count} tenants, ${tier.total_events} events`);
  }

  await platform.cleanup();
}

checkPlatformHealth();
```

### Monitor Tenant Usage

```javascript
async function monitorTenantUsage() {
  const platform = new SaaSAnalyticsPlatform();
  await platform.initialize();

  const tenantId = 'YOUR_TENANT_ID';
  const tenant = await platform.getTenant(tenantId);

  console.log('\n=== TENANT USAGE ===');
  console.log('Tenant:', tenant.name);
  console.log('Tier:', tenant.tier);
  console.log('\nUsage:');
  console.log('  Events this month:', tenant.usage.events_this_month);
  console.log('  Quota:', tenant.quotas.max_events_per_month);
  console.log('  Usage %:', (
    (tenant.usage.events_this_month / tenant.quotas.max_events_per_month) * 100
  ).toFixed(2));
  console.log('  Users:', tenant.usage.users_count);
  console.log('  Dashboards:', tenant.usage.dashboards_count);
  console.log('  Last event:', tenant.usage.last_event_at);

  await platform.cleanup();
}

monitorTenantUsage();
```

## Database Verification

### Verify Indexes

```javascript
async function verifyIndexes() {
  const { MongoClient } = require('mongodb');
  const client = new MongoClient(process.env.MONGODB_URI);

  await client.connect();
  const db = client.db(process.env.MONGODB_DATABASE);

  const collections = ['tenants', 'users', 'events', 'metrics_hourly'];

  for (const collName of collections) {
    const indexes = await db.collection(collName).indexes();
    console.log(`\n${collName} indexes (${indexes.length}):`);
    for (const index of indexes) {
      console.log(`  ${index.name}: ${JSON.stringify(index.key)}`);
    }
  }

  await client.close();
}

verifyIndexes();
```

### Verify Sharding

```javascript
async function verifySharding() {
  const { MongoClient } = require('mongodb');
  const client = new MongoClient(process.env.MONGODB_URI);

  await client.connect();

  try {
    const adminDb = client.db('admin');

    // Check if sharding is enabled
    const shardStatus = await adminDb.command({ listShards: 1 });
    console.log('\nShards:', shardStatus.shards.length);

    // Check collection sharding
    const config = client.db('config');
    const collections = await config.collection('collections').find({}).toArray();

    console.log('\nSharded collections:');
    for (const coll of collections) {
      console.log(`  ${coll._id}: shard key = ${JSON.stringify(coll.key)}`);
    }
  } catch (error) {
    console.log('Sharding not enabled (expected for non-sharded deployments)');
  }

  await client.close();
}

verifySharding();
```

## Expected Results

### Demo Output

When running the full demo, you should see:

1. **Platform Initialization**
   - Database connection established
   - Collections created
   - Indexes created successfully
   - Sharding configured (if enabled)

2. **Tenant Onboarding**
   - 3 tenants created (enterprise, professional, free)
   - Each with appropriate quotas for their tier
   - API keys generated

3. **Event Ingestion**
   - 150+ events ingested across tenants
   - Events distributed across users and sessions
   - Various event types (page_view, click, conversion)

4. **Analytics**
   - Dashboard metrics calculated
   - Funnel analysis showing conversion rates
   - User segmentation working
   - Pre-aggregated metrics created

5. **Platform Statistics**
   - Total events counted
   - Active tenants identified
   - Storage usage calculated

### Performance Benchmarks

Expected performance on modern hardware:

- **Event Ingestion**: 1,000-10,000 events/second (batch)
- **Dashboard Queries**: <100ms for last 24 hours
- **Funnel Analysis**: <500ms for simple funnels
- **User Lookups**: <10ms with proper indexes
- **Segment Updates**: <1s for 10,000 users

## Troubleshooting

### Connection Issues

```bash
# Test MongoDB connection
mongosh $MONGODB_URI --eval "db.adminCommand('ping')"

# Check if MongoDB is running
sudo systemctl status mongod
```

### Index Not Used

```javascript
// Explain query to see if index is used
const explain = await collection.find({
  tenant_id: 'tenant_123',
  timestamp: { $gte: new Date() }
}).explain('executionStats');

console.log('Index used:', explain.executionStats.executionStages.indexName);
```

### Memory Issues

```javascript
// Use cursor for large result sets
const cursor = collection.find({ tenant_id: tenantId }).batchSize(100);

for await (const doc of cursor) {
  // Process document
}
```

## Next Steps

1. **Production Deployment**
   - Deploy MongoDB Atlas cluster (M30+ for sharding)
   - Configure replica sets
   - Enable backups
   - Setup monitoring

2. **Security Hardening**
   - Enable authentication
   - Use TLS/SSL
   - Implement field-level encryption
   - Setup audit logging

3. **Scalability**
   - Enable sharding for large deployments
   - Configure read preferences
   - Implement connection pooling
   - Add caching layer (Redis)

4. **Monitoring**
   - Setup MongoDB monitoring
   - Implement application metrics (Prometheus)
   - Configure alerts
   - Dashboard visualization (Grafana)

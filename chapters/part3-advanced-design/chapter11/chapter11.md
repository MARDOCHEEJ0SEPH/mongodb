# Chapter 11: Sharding and Horizontal Scaling

## Overview

Sharding is MongoDB's approach to horizontal scaling, distributing data across multiple machines to handle large datasets and high-throughput operations. As applications grow beyond the capacity of a single server, sharding becomes essential for maintaining performance and reliability. This chapter explores the architecture, strategies, and best practices for implementing and managing sharded clusters in production environments.

## Learning Objectives

By the end of this chapter, you will be able to:

- Understand sharding architecture and how MongoDB distributes data
- Select appropriate shard keys for different workload patterns
- Implement range-based, hash-based, and zone-aware sharding strategies
- Deploy and manage production sharded clusters
- Optimize sharded cluster performance and avoid common pitfalls
- Handle chunk migrations and balancer operations
- Troubleshoot sharding-related issues

## 11.1 Sharding Architecture

### Core Components

A MongoDB sharded cluster consists of three main components that work together to provide horizontal scalability:

**1. Shards**
Shards store the actual data. Each shard is typically a replica set that provides redundancy and high availability.

**2. Config Servers**
Config servers store metadata and configuration settings for the cluster, including which chunks of data live on which shards.

**3. Mongos Routers**
Mongos instances act as query routers, directing client operations to the appropriate shards.

```javascript
// Architecture visualization
/*
┌─────────────────────────────────────────────────────┐
│                   Application Layer                  │
└────────────────────┬────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        │            │            │
    ┌───▼───┐   ┌───▼───┐   ┌───▼───┐
    │Mongos │   │Mongos │   │Mongos │  (Query Routers)
    └───┬───┘   └───┬───┘   └───┬───┘
        │           │           │
        └───────────┼───────────┘
                    │
        ┌───────────┼───────────┐
        │           │           │
    ┌───▼───┐   ┌──▼────┐  ┌──▼────┐
    │Config │   │Config │  │Config │  (Config Servers)
    │Server │   │Server │  │Server │
    └───────┘   └───────┘  └───────┘
                    │
        ┌───────────┼───────────┐
        │           │           │
    ┌───▼───┐   ┌──▼────┐  ┌──▼────┐
    │Shard 1│   │Shard 2│  │Shard 3│  (Data Shards)
    │(RS)   │   │(RS)   │  │(RS)   │
    └───────┘   └───────┘  └───────┘
*/
```

### Shard Key Concepts

The shard key determines how MongoDB distributes documents across shards. It's one of the most critical decisions in a sharded cluster design.

```javascript
// Example: Sharding the orders collection by customer_id
sh.shardCollection("ecommerce.orders", { customer_id: 1 })

// Example document structure
{
  _id: ObjectId("..."),
  customer_id: "CUST123456",  // Shard key field
  order_date: ISODate("2025-11-21T10:30:00Z"),
  items: [
    { product_id: "PROD789", quantity: 2, price: 29.99 },
    { product_id: "PROD456", quantity: 1, price: 49.99 }
  ],
  total: 109.97,
  status: "completed"
}
```

### Chunk Distribution

MongoDB partitions data into chunks, which are contiguous ranges of shard key values. Each chunk is assigned to a specific shard.

```javascript
// View chunk distribution
db.getSiblingDB("config").chunks.aggregate([
  {
    $group: {
      _id: "$shard",
      chunkCount: { $sum: 1 }
    }
  },
  { $sort: { chunkCount: -1 } }
])

// Output example:
// { "_id": "shard01", "chunkCount": 45 }
// { "_id": "shard02", "chunkCount": 43 }
// { "_id": "shard03", "chunkCount": 44 }

// View chunk details for a specific collection
db.getSiblingDB("config").chunks.find(
  { ns: "ecommerce.orders" }
).limit(5).pretty()

// Output shows chunk ranges:
{
  "_id": "ecommerce.orders-customer_id_MinKey",
  "ns": "ecommerce.orders",
  "min": { "customer_id": { "$minKey": 1 } },
  "max": { "customer_id": "CUST00100000" },
  "shard": "shard01"
}
```

### Config Servers and Metadata

Config servers maintain the cluster's metadata using a replica set for high availability.

```javascript
// Connect to config server and explore metadata
use config

// View sharded collections
db.collections.find().pretty()

// Example output:
{
  "_id": "ecommerce.orders",
  "lastmodEpoch": ObjectId("..."),
  "lastmod": ISODate("2025-11-21T00:00:00Z"),
  "dropped": false,
  "key": { "customer_id": 1 },
  "unique": false,
  "uuid": UUID("...")
}

// View shard information
db.shards.find().pretty()

// Output:
{
  "_id": "shard01",
  "host": "shard01/mongo1:27018,mongo2:27018,mongo3:27018",
  "state": 1
}
```

### Mongos Router Role

Mongos instances route queries to the appropriate shards and merge results.

```javascript
// Mongos determines which shards to query based on the shard key

// Targeted query (queries only one shard)
db.orders.find({ customer_id: "CUST123456" })

// Scatter-gather query (queries all shards)
db.orders.find({ status: "pending" })

// View query execution on mongos
db.orders.find({ customer_id: "CUST123456" }).explain("executionStats")

// Output shows which shards were queried:
{
  "queryPlanner": {
    "winningPlan": {
      "stage": "SINGLE_SHARD",
      "shards": [
        {
          "shardName": "shard02",
          "connectionString": "shard02/mongo4:27018,mongo5:27018,mongo6:27018"
        }
      ]
    }
  }
}
```

## 11.2 Shard Key Selection

### Cardinality Considerations

Cardinality refers to the number of unique values in the shard key. High cardinality enables better distribution.

```javascript
// Poor shard key: Low cardinality (only 2 values)
sh.shardCollection("ecommerce.orders", { status: 1 })  // DON'T DO THIS
// status can only be: "pending", "completed" = 2 chunks maximum

// Better shard key: High cardinality
sh.shardCollection("ecommerce.orders", { customer_id: 1 })
// Millions of unique customer IDs = excellent distribution

// Analyze cardinality before choosing shard key
db.orders.aggregate([
  {
    $group: {
      _id: "$customer_id",
      count: { $sum: 1 }
    }
  },
  {
    $group: {
      _id: null,
      uniqueValues: { $sum: 1 },
      avgDocsPerValue: { $avg: "$count" },
      maxDocsPerValue: { $max: "$count" },
      minDocsPerValue: { $min: "$count" }
    }
  }
])

// Output:
{
  "_id": null,
  "uniqueValues": 1500000,      // High cardinality ✓
  "avgDocsPerValue": 4.2,
  "maxDocsPerValue": 150,       // No single value dominates ✓
  "minDocsPerValue": 1
}
```

### Write Distribution Patterns

Good shard keys distribute writes evenly across all shards.

```javascript
// Poor: Monotonically increasing shard key (hotspot on one shard)
sh.shardCollection("logs.events", { timestamp: 1 })  // DON'T DO THIS
// All writes go to the chunk with the highest timestamp range

// Better: Hash the monotonic field
sh.shardCollection("logs.events", { timestamp: "hashed" })
// Writes distributed evenly across all shards

// Best: Compound key with high-cardinality prefix
sh.shardCollection("logs.events", { user_id: 1, timestamp: 1 })
// Distributes writes by user_id first, then timestamp

// Monitoring write distribution
db.serverStatus().sharding

// Check if writes are balanced
db.getSiblingDB("config").chunks.aggregate([
  { $match: { ns: "logs.events" } },
  {
    $group: {
      _id: "$shard",
      chunks: { $sum: 1 },
      minKey: { $min: "$min" },
      maxKey: { $max: "$max" }
    }
  }
])
```

### Query Isolation

Queries that include the shard key can be routed to specific shards (targeted queries).

```javascript
// Create shard key for query isolation
sh.shardCollection("saas.tenants_data", { tenant_id: 1, created_at: 1 })

// Targeted query (queries only one shard)
db.tenants_data.find({
  tenant_id: "TENANT_12345",
  created_at: { $gte: ISODate("2025-01-01") }
})

// Check if query is targeted
db.tenants_data.find({
  tenant_id: "TENANT_12345",
  created_at: { $gte: ISODate("2025-01-01") }
}).explain("executionStats").queryPlanner.winningPlan

// Output shows SINGLE_SHARD:
{
  "stage": "SINGLE_SHARD",
  "shards": [
    { "shardName": "shard02" }
  ]
}

// Non-targeted query (scatter-gather across all shards)
db.tenants_data.find({
  user_email: "user@example.com"  // Not part of shard key
})
// Queries all shards and merges results
```

### Shard Key Immutability

Before MongoDB 4.2, shard keys were immutable. From 4.2+, you can update shard key values under certain conditions.

```javascript
// Before MongoDB 4.2: Shard key values cannot be updated
// If you need to change a shard key value, you must:
// 1. Insert new document with new shard key
// 2. Delete old document

// MongoDB 4.2+: Can update shard key values
db.orders.updateOne(
  { _id: ObjectId("..."), customer_id: "OLD_CUSTOMER_ID" },
  { $set: { customer_id: "NEW_CUSTOMER_ID" } }
)

// MongoDB 4.4+: Can update shard key value even if it changes which shard
// the document should be on (automatic migration)

// MongoDB 5.0+: Can refine shard keys by adding suffix fields
db.adminCommand({
  refineCollectionShardKey: "ecommerce.orders",
  key: { customer_id: 1, order_date: 1 }  // Adding order_date to existing key
})
```

### Compound Shard Keys

Compound shard keys use multiple fields to achieve better distribution and query targeting.

```javascript
// Compound shard key for multi-tenant application
sh.shardCollection("saas.metrics", {
  tenant_id: 1,      // High cardinality, enables tenant isolation
  metric_date: 1     // Adds time-based distribution
})

// Benefits:
// 1. Tenant isolation - queries by tenant_id are targeted
// 2. Time-based queries within tenant are efficient
// 3. Better distribution than single field

// Query patterns that benefit:
db.metrics.find({
  tenant_id: "TENANT_001",
  metric_date: { $gte: ISODate("2025-11-01") }
})  // Targeted to one shard

// Compound shard key for IoT data
sh.shardCollection("iot.sensor_readings", {
  device_id: 1,
  timestamp: 1
})

// Document structure:
{
  _id: ObjectId("..."),
  device_id: "DEVICE_98765",
  timestamp: ISODate("2025-11-21T10:30:00Z"),
  temperature: 22.5,
  humidity: 45.2,
  location: { type: "Point", coordinates: [-73.935242, 40.730610] }
}

// Analyze shard key effectiveness
db.getSiblingDB("config").chunks.aggregate([
  { $match: { ns: "iot.sensor_readings" } },
  { $group: { _id: "$shard", count: { $sum: 1 } } },
  { $sort: { count: -1 } }
])
```

## 11.3 Sharding Strategies

### Range-Based Sharding

Range-based sharding divides data into ranges based on shard key values.

```javascript
// Enable range-based sharding (default)
sh.shardCollection("products.catalog", { category: 1, sku: 1 })

// MongoDB creates chunks with ranges:
// Chunk 1: { category: MinKey } -> { category: "Electronics" }
// Chunk 2: { category: "Electronics" } -> { category: "Furniture" }
// Chunk 3: { category: "Furniture" } -> { category: MaxKey }

// Advantages:
// - Range queries are efficient
// - Related data stays together

// Disadvantages:
// - Risk of hotspots if access patterns are uneven

// Example: E-commerce with geographic shard key
sh.shardCollection("orders.regional", { region: 1, order_id: 1 })

db.getSiblingDB("config").chunks.find(
  { ns: "orders.regional" },
  { min: 1, max: 1, shard: 1 }
).pretty()

// Chunks organized by region:
{
  "min": { "region": "US-EAST", "order_id": MinKey },
  "max": { "region": "US-EAST", "order_id": MaxKey },
  "shard": "shard01"
}
{
  "min": { "region": "US-WEST", "order_id": MinKey },
  "max": { "region": "US-WEST", "order_id": MaxKey },
  "shard": "shard02"
}
```

### Hash-Based Sharding

Hash-based sharding applies a hash function to the shard key for even distribution.

```javascript
// Enable hash-based sharding
sh.shardCollection("logs.events", { user_id: "hashed" })

// MongoDB hashes the user_id value and distributes evenly
// Even if user_ids are sequential, writes are distributed

// Advantages:
// - Even write distribution
// - No hotspots from monotonic keys
// - Good for random access patterns

// Disadvantages:
// - Range queries require scatter-gather
// - Related documents may be on different shards

// Example: Time-series data with hashed timestamp
sh.shardCollection("metrics.timeseries", { _id: "hashed" })

// Insert data - writes distributed evenly
for (let i = 0; i < 100000; i++) {
  db.timeseries.insertOne({
    _id: new ObjectId(),  // Monotonically increasing, but hashed
    timestamp: new Date(),
    sensor_id: `SENSOR_${i % 1000}`,
    value: Math.random() * 100
  })
}

// Check distribution
db.getSiblingDB("config").chunks.aggregate([
  { $match: { ns: "metrics.timeseries" } },
  { $group: { _id: "$shard", chunks: { $sum: 1 } } }
])
// Result shows even distribution across all shards

// Compound hashed key (MongoDB 4.4+)
sh.shardCollection("analytics.events", {
  user_id: "hashed",
  event_date: 1
})
// Combines benefits of hash distribution and range queries on date
```

### Zone/Tag-Aware Sharding

Zone sharding associates specific data ranges with specific shards for geographic or hardware-based distribution.

```javascript
// Configure zones for geographic distribution
sh.addShardTag("shard01", "US-EAST")
sh.addShardTag("shard02", "US-WEST")
sh.addShardTag("shard03", "EU")

// Enable sharding on collection
sh.shardCollection("global.users", { country: 1, user_id: 1 })

// Define zone ranges
sh.addTagRange(
  "global.users",
  { country: "US", user_id: MinKey },
  { country: "US", user_id: MaxKey },
  "US-EAST"
)

sh.addTagRange(
  "global.users",
  { country: "GB", user_id: MinKey },
  { country: "GB", user_id: MaxKey },
  "EU"
)

sh.addTagRange(
  "global.users",
  { country: "DE", user_id: MinKey },
  { country: "DE", user_id: MaxKey },
  "EU"
)

// Verify zone configuration
sh.status()

// Users from US stored in shard01 (US-EAST)
// Users from GB, DE stored in shard03 (EU)

// Example: Hardware-based zones
sh.addShardTag("shard01", "SSD-FAST")
sh.addShardTag("shard02", "HDD-ARCHIVE")

// Hot data on fast storage
sh.addTagRange(
  "analytics.events",
  { event_date: ISODate("2025-01-01"), event_id: MinKey },
  { event_date: ISODate("2025-12-31"), event_id: MaxKey },
  "SSD-FAST"
)

// Cold data on archive storage
sh.addTagRange(
  "analytics.events",
  { event_date: ISODate("2020-01-01"), event_id: MinKey },
  { event_date: ISODate("2024-12-31"), event_id: MaxKey },
  "HDD-ARCHIVE"
)
```

### Geo-Distributed Sharding

Optimize for data locality in globally distributed applications.

```javascript
// Multi-region sharded cluster setup
// Region 1: US (shard01, shard02)
// Region 2: EU (shard03, shard04)
// Region 3: APAC (shard05, shard06)

sh.addShardTag("shard01", "US")
sh.addShardTag("shard02", "US")
sh.addShardTag("shard03", "EU")
sh.addShardTag("shard04", "EU")
sh.addShardTag("shard05", "APAC")
sh.addShardTag("shard06", "APAC")

// Shard by region code
sh.shardCollection("global.customer_data", { region: 1, customer_id: 1 })

// Define zones for each region
sh.addTagRange(
  "global.customer_data",
  { region: "US", customer_id: MinKey },
  { region: "US", customer_id: MaxKey },
  "US"
)

sh.addTagRange(
  "global.customer_data",
  { region: "EU", customer_id: MinKey },
  { region: "EU", customer_id: MaxKey },
  "EU"
)

sh.addTagRange(
  "global.customer_data",
  { region: "APAC", customer_id: MinKey },
  { region: "APAC", customer_id: MaxKey },
  "APAC"
)

// Application code determines region
function saveCustomerData(customerData) {
  // Automatically routed to local shard
  db.customer_data.insertOne({
    region: determineRegion(),  // "US", "EU", or "APAC"
    customer_id: generateCustomerId(),
    ...customerData
  })
}

// Benefits:
// 1. Low latency - data close to users
// 2. Compliance - data residency requirements met
// 3. Disaster recovery - regional isolation
```

## 11.4 Setting Up and Managing Sharded Clusters

### Sharded Cluster Deployment

Complete deployment example using replica sets.

```bash
#!/bin/bash
# Deploy a sharded cluster with 2 shards, 3 config servers, and 2 mongos

# 1. Start Config Server Replica Set
mongod --configsvr --replSet configRS --port 27019 --dbpath /data/configdb1 &
mongod --configsvr --replSet configRS --port 27020 --dbpath /data/configdb2 &
mongod --configsvr --replSet configRS --port 27021 --dbpath /data/configdb3 &

# Initiate config server replica set
mongosh --port 27019 --eval '
rs.initiate({
  _id: "configRS",
  configsvr: true,
  members: [
    { _id: 0, host: "localhost:27019" },
    { _id: 1, host: "localhost:27020" },
    { _id: 2, host: "localhost:27021" }
  ]
})
'

# 2. Start Shard 1 Replica Set
mongod --shardsvr --replSet shard1RS --port 27017 --dbpath /data/shard1-1 &
mongod --shardsvr --replSet shard1RS --port 27018 --dbpath /data/shard1-2 &

mongosh --port 27017 --eval '
rs.initiate({
  _id: "shard1RS",
  members: [
    { _id: 0, host: "localhost:27017" },
    { _id: 1, host: "localhost:27018" }
  ]
})
'

# 3. Start Shard 2 Replica Set
mongod --shardsvr --replSet shard2RS --port 27027 --dbpath /data/shard2-1 &
mongod --shardsvr --replSet shard2RS --port 27028 --dbpath /data/shard2-2 &

mongosh --port 27027 --eval '
rs.initiate({
  _id: "shard2RS",
  members: [
    { _id: 0, host: "localhost:27027" },
    { _id: 1, host: "localhost:27028" }
  ]
})
'

# 4. Start Mongos Routers
mongos --configdb configRS/localhost:27019,localhost:27020,localhost:27021 --port 27016 &
mongos --configdb configRS/localhost:27019,localhost:27020,localhost:27021 --port 27026 &

# 5. Add Shards to Cluster
mongosh --port 27016 --eval '
sh.addShard("shard1RS/localhost:27017,localhost:27018")
sh.addShard("shard2RS/localhost:27027,localhost:27028")
'

# 6. Enable Sharding on Database
mongosh --port 27016 --eval '
sh.enableSharding("ecommerce")
sh.shardCollection("ecommerce.orders", { customer_id: 1 })
'
```

```javascript
// JavaScript deployment using Docker Compose
// docker-compose.yml
/*
version: '3.8'

services:
  # Config Servers
  config1:
    image: mongo:7.0
    command: mongod --configsvr --replSet configRS --port 27019
    volumes:
      - config1-data:/data/db

  config2:
    image: mongo:7.0
    command: mongod --configsvr --replSet configRS --port 27019
    volumes:
      - config2-data:/data/db

  config3:
    image: mongo:7.0
    command: mongod --configsvr --replSet configRS --port 27019
    volumes:
      - config3-data:/data/db

  # Shard 1
  shard1-1:
    image: mongo:7.0
    command: mongod --shardsvr --replSet shard1RS --port 27018
    volumes:
      - shard1-1-data:/data/db

  shard1-2:
    image: mongo:7.0
    command: mongod --shardsvr --replSet shard1RS --port 27018
    volumes:
      - shard1-2-data:/data/db

  # Shard 2
  shard2-1:
    image: mongo:7.0
    command: mongod --shardsvr --replSet shard2RS --port 27018
    volumes:
      - shard2-1-data:/data/db

  shard2-2:
    image: mongo:7.0
    command: mongod --shardsvr --replSet shard2RS --port 27018
    volumes:
      - shard2-2-data:/data/db

  # Mongos Router
  mongos:
    image: mongo:7.0
    command: mongos --configdb configRS/config1:27019,config2:27019,config3:27019
    ports:
      - "27017:27017"
    depends_on:
      - config1
      - config2
      - config3

volumes:
  config1-data:
  config2-data:
  config3-data:
  shard1-1-data:
  shard1-2-data:
  shard2-1-data:
  shard2-2-data:
*/
```

### Adding and Removing Shards

Dynamically scale your cluster by adding or removing shards.

```javascript
// Add a new shard to the cluster
sh.addShard("shard3RS/mongo10:27017,mongo11:27017,mongo12:27017")

// Verify shard was added
sh.status()

// Output shows new shard:
// shards:
//   shard1RS: { host: "shard1RS/mongo1:27017,mongo2:27017" }
//   shard2RS: { host: "shard2RS/mongo4:27017,mongo5:27017" }
//   shard3RS: { host: "shard3RS/mongo10:27017,mongo11:27017" }

// Remove a shard (drains data first)
use admin
db.runCommand({ removeShard: "shard3RS" })

// First response shows draining started:
{
  "msg": "draining started successfully",
  "state": "started",
  "shard": "shard3RS",
  "note": "you need to drop or movePrimary these databases",
  "dbsToMove": ["testdb"],
  "ok": 1
}

// Check drain progress
db.runCommand({ removeShard: "shard3RS" })

// Progress response:
{
  "msg": "draining ongoing",
  "state": "ongoing",
  "remaining": {
    "chunks": 8,
    "dbs": 0
  },
  "ok": 1
}

// When complete:
{
  "msg": "removeshard completed successfully",
  "state": "completed",
  "shard": "shard3RS",
  "ok": 1
}

// Move database primary location
db.adminCommand({
  movePrimary: "analytics",
  to: "shard1RS"
})
```

### Balancer Configuration

The balancer migrates chunks between shards to maintain even distribution.

```javascript
// Check balancer status
sh.getBalancerState()  // Returns: true if enabled

// Stop the balancer (for maintenance)
sh.stopBalancer()

// Verify balancer stopped
sh.isBalancerRunning()  // Returns: false

// Start the balancer
sh.startBalancer()

// Configure balancer window (only run during off-peak hours)
use config
db.settings.updateOne(
  { _id: "balancer" },
  {
    $set: {
      activeWindow: {
        start: "01:00",  // 1 AM
        stop: "05:00"    // 5 AM
      }
    }
  },
  { upsert: true }
)

// Remove balancer window restriction
db.settings.updateOne(
  { _id: "balancer" },
  { $unset: { activeWindow: "" } }
)

// Configure balancer settings
db.settings.updateOne(
  { _id: "balancer" },
  {
    $set: {
      _secondaryThrottle: true,  // Wait for replication
      _waitForDelete: true       // Wait for range deletion
    }
  },
  { upsert: true }
)

// View balancer configuration
db.settings.findOne({ _id: "balancer" })
```

### Chunk Migration Monitoring

Monitor and control chunk migrations.

```javascript
// View active migrations
db.getSiblingDB("config").locks.find({ state: { $ne: 0 } }).pretty()

// View chunk migration history
db.getSiblingDB("config").changelog.find(
  { what: "moveChunk.commit" }
).sort({ time: -1 }).limit(10).pretty()

// Example output:
{
  "_id": "...",
  "server": "mongos1",
  "clientAddr": "...",
  "time": ISODate("2025-11-21T10:30:00Z"),
  "what": "moveChunk.commit",
  "ns": "ecommerce.orders",
  "details": {
    "min": { "customer_id": "CUST100000" },
    "max": { "customer_id": "CUST200000" },
    "from": "shard1RS",
    "to": "shard2RS",
    "counts": {
      "cloned": 50000,
      "clonedBytes": 52428800,
      "catchup": 120,
      "steady": 45
    }
  }
}

// Disable balancer for specific collection
sh.disableBalancing("ecommerce.orders")

// Re-enable balancing
sh.enableBalancing("ecommerce.orders")

// Check if collection balancing is disabled
db.getSiblingDB("config").collections.findOne({ _id: "ecommerce.orders" })

// Output:
{
  "_id": "ecommerce.orders",
  "lastmodEpoch": ObjectId("..."),
  "dropped": false,
  "key": { "customer_id": 1 },
  "unique": false,
  "noBalance": false  // balancing is enabled
}

// Manually move a chunk (advanced operation)
sh.moveChunk(
  "ecommerce.orders",
  { customer_id: "CUST500000" },  // Any value in the chunk
  "shard2RS"                        // Destination shard
)
```

## 11.5 Sharding Best Practices

### Avoiding Hotspots

Prevent all writes from going to a single shard.

```javascript
// ❌ POOR: Monotonically increasing shard key creates hotspot
sh.shardCollection("logs.events", { timestamp: 1 })
// All writes go to chunk with highest timestamp (one shard)

// ✅ GOOD: Hash monotonic values
sh.shardCollection("logs.events", { _id: "hashed" })
// Even distribution of writes

// ✅ BETTER: Compound key with high-cardinality prefix
sh.shardCollection("logs.events", { user_id: 1, timestamp: 1 })
// Distributes by user first, maintains time ordering within user

// Detect hotspots by monitoring operations per shard
db.serverStatus().opcounters

// On each shard, check write operations
db.serverStatus().metrics.document.inserted

// Example hotspot detection script
function detectWriteHotspots() {
  const shards = db.getSiblingDB("config").shards.find().toArray()
  const stats = []

  shards.forEach(shard => {
    const conn = new Mongo(shard.host.split('/')[1].split(',')[0])
    const serverStatus = conn.getDB("admin").serverStatus()
    stats.push({
      shard: shard._id,
      insertsPerSecond: serverStatus.metrics.document.inserted
    })
  })

  stats.sort((a, b) => b.insertsPerSecond - a.insertsPerSecond)

  const max = stats[0].insertsPerSecond
  const min = stats[stats.length - 1].insertsPerSecond
  const ratio = max / min

  if (ratio > 2) {
    print(`WARNING: Write hotspot detected! Ratio: ${ratio.toFixed(2)}`)
    printjson(stats)
  } else {
    print(`Write distribution is balanced. Ratio: ${ratio.toFixed(2)}`)
  }

  return stats
}

detectWriteHotspots()
```

### Pre-Splitting Chunks

Pre-split chunks before bulk loading to avoid migration overhead.

```javascript
// Enable sharding but don't import data yet
sh.enableSharding("analytics")
sh.shardCollection("analytics.events", { user_id: 1 })

// Pre-split based on expected data distribution
for (let i = 0; i < 100; i++) {
  sh.splitAt("analytics.events", { user_id: `USER${i * 10000}` })
}

// Verify chunks were created
db.getSiblingDB("config").chunks.count({ ns: "analytics.events" })
// Returns: 100

// Pre-split with zones for predictable distribution
sh.addShardTag("shard01", "GROUP_A")
sh.addShardTag("shard02", "GROUP_B")

// Split at known boundaries
sh.splitAt("analytics.events", { user_id: "USER500000" })

// Assign zones
sh.addTagRange(
  "analytics.events",
  { user_id: MinKey },
  { user_id: "USER500000" },
  "GROUP_A"
)

sh.addTagRange(
  "analytics.events",
  { user_id: "USER500000" },
  { user_id: MaxKey },
  "GROUP_B"
)

// Now bulk load data - already properly distributed
```

### Jumbo Chunks Handling

Jumbo chunks can't be moved by the balancer and create imbalances.

```javascript
// Identify jumbo chunks
db.getSiblingDB("config").chunks.find({
  ns: "ecommerce.orders",
  jumbo: true
}).pretty()

// Cause: Single shard key value with too many documents
// Example: One customer with 100,000 orders

// Solution 1: Split the jumbo chunk manually
sh.splitAt("ecommerce.orders", { customer_id: "CUST_HUGE_ACCOUNT" })
// Error: "Can't split chunk, too many documents for a single key value"

// Solution 2: Change to compound shard key to add granularity
// Requires resharding (MongoDB 5.0+)

// Solution 3: Refine shard key (add suffix)
db.adminCommand({
  refineCollectionShardKey: "ecommerce.orders",
  key: { customer_id: 1, order_date: 1 }
})

// Now MongoDB can split by order_date within the customer
sh.splitAt("ecommerce.orders", {
  customer_id: "CUST_HUGE_ACCOUNT",
  order_date: ISODate("2025-06-01")
})

// Solution 4: Clear jumbo flag after resolving (MongoDB 4.4+)
db.getSiblingDB("config").chunks.updateOne(
  { ns: "ecommerce.orders", min: { customer_id: "CUST_HUGE_ACCOUNT" } },
  { $unset: { jumbo: "" } }
)

// Prevention: Choose shard keys with good cardinality from the start
// Monitor document distribution per shard key value
db.orders.aggregate([
  {
    $group: {
      _id: "$customer_id",
      count: { $sum: 1 },
      sizeBytes: { $sum: { $bsonSize: "$$ROOT" } }
    }
  },
  { $match: { count: { $gt: 10000 } } },  // Flag large groups
  { $sort: { count: -1 } },
  { $limit: 10 }
])
```

### Resharding and Refining Shard Keys

Change shard keys without downtime (MongoDB 5.0+).

```javascript
// Original shard key
sh.shardCollection("social.posts", { author_id: 1 })

// After analysis, need better distribution
// Reshard with new shard key (MongoDB 5.0+)
db.adminCommand({
  reshardCollection: "social.posts",
  key: { author_id: 1, post_date: 1 },  // New compound key
  numInitialChunks: 4
})

// Monitor resharding progress
db.getSiblingDB("admin").aggregate([
  { $currentOp: { allUsers: true, localOps: false } },
  { $match: { type: "op", "command.reshardCollection": { $exists: true } } }
])

// Refine existing shard key by adding suffix (MongoDB 4.4+)
db.adminCommand({
  refineCollectionShardKey: "social.posts",
  key: { author_id: 1, post_date: 1 }  // Adds post_date to existing author_id
})

// Benefits of refining:
// - No data movement required
// - Can split chunks more granularly
// - Maintains existing distribution

// Example: Refining to fix jumbo chunks
db.adminCommand({
  refineCollectionShardKey: "ecommerce.orders",
  key: { customer_id: 1, _id: 1 }  // Add _id for ultimate granularity
})
```

### Performance Optimization

Best practices for optimal sharded cluster performance.

```javascript
// 1. Use targeted queries (include shard key)
// ✅ GOOD: Targeted query
db.orders.find({
  customer_id: "CUST123456",  // Shard key included
  status: "pending"
})

// ❌ POOR: Scatter-gather query
db.orders.find({
  status: "pending"  // No shard key, queries all shards
})

// 2. Create indexes that support your queries
// On each shard, create supporting indexes
db.orders.createIndex({ customer_id: 1, status: 1, order_date: -1 })

// 3. Use aggregation pipeline optimization
db.orders.aggregate([
  { $match: { customer_id: "CUST123456" } },  // Targeted, uses index
  { $match: { status: "pending" } },
  { $sort: { order_date: -1 } },
  { $limit: 10 }
])

// 4. Monitor query performance across shards
db.orders.find({ customer_id: "CUST123456" })
  .explain("executionStats")

// Check executionTimeMillis on each shard
// Identify slow shards

// 5. Configure read preference for read scaling
const MongoClient = require('mongodb').MongoClient

const client = new MongoClient(uri, {
  readPreference: 'secondaryPreferred',  // Read from secondaries
  readConcern: { level: 'majority' }
})

// 6. Use write concern appropriately
db.orders.insertOne(
  { customer_id: "CUST123456", ... },
  { writeConcern: { w: "majority", wtimeout: 5000 } }
)

// 7. Monitor chunk distribution balance
function checkBalance() {
  const stats = db.getSiblingDB("config").chunks.aggregate([
    { $group: { _id: "$shard", count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]).toArray()

  const max = stats[0].count
  const min = stats[stats.length - 1].count
  const imbalance = ((max - min) / min * 100).toFixed(2)

  print(`Chunk imbalance: ${imbalance}%`)
  if (imbalance > 20) {
    print("WARNING: Significant imbalance detected!")
  }

  return stats
}

checkBalance()

// 8. Connection pooling for mongos
// Application configuration
const client = new MongoClient(uri, {
  maxPoolSize: 100,
  minPoolSize: 10,
  maxIdleTimeMS: 30000
})

// 9. Use bulk operations for efficiency
const bulkOps = []
for (let i = 0; i < 10000; i++) {
  bulkOps.push({
    insertOne: {
      document: {
        customer_id: `CUST${i}`,
        order_date: new Date(),
        items: [...]
      }
    }
  })
}

db.orders.bulkWrite(bulkOps, { ordered: false })
// Distributed across shards automatically
```

## Real-World Use Cases

### E-Commerce Platform Sharding

```javascript
// Multi-tenant e-commerce platform
// Shard by tenant_id for isolation

sh.shardCollection("ecommerce.products", {
  tenant_id: 1,
  category: 1
})

sh.shardCollection("ecommerce.orders", {
  tenant_id: 1,
  order_date: 1
})

sh.shardCollection("ecommerce.customers", {
  tenant_id: 1,
  customer_id: 1
})

// Benefits:
// - Tenant data isolation
// - Predictable query performance
// - Easy tenant migration between shards
// - Compliance with data residency

// Query pattern - always includes tenant_id
db.orders.find({
  tenant_id: "STORE_12345",
  order_date: { $gte: ISODate("2025-11-01") },
  status: "pending"
})
```

### IoT Time-Series Data

```javascript
// IoT sensor data with millions of devices
sh.shardCollection("iot.measurements", {
  device_id: "hashed",  // Even distribution
  timestamp: 1           // Time-based queries
})

// Insert pattern
db.measurements.insertMany([
  {
    device_id: "DEV123",
    timestamp: ISODate("2025-11-21T10:30:00Z"),
    temperature: 22.5,
    humidity: 45.2
  },
  // ... millions more
])

// Query pattern - recent data for device
db.measurements.find({
  device_id: "DEV123",
  timestamp: { $gte: ISODate("2025-11-21T00:00:00Z") }
}).sort({ timestamp: -1 }).limit(100)

// Use time-series collections (MongoDB 5.0+)
db.createCollection("measurements", {
  timeseries: {
    timeField: "timestamp",
    metaField: "device_id",
    granularity: "minutes"
  }
})

// Automatically optimized for time-series workloads
```

### Social Media Platform

```javascript
// User posts sharded by user_id
sh.shardCollection("social.posts", {
  author_id: 1,
  created_at: -1
})

// User feed sharded by user_id
sh.shardCollection("social.feeds", {
  user_id: 1,
  post_date: -1
})

// Benefits:
// - User timeline queries are targeted
// - Write distribution across millions of users
// - Time-based queries efficient within user

// Query pattern
db.posts.find({
  author_id: "USER123456",
  created_at: { $gte: ISODate("2025-11-01") }
}).sort({ created_at: -1 }).limit(20)
```

## Chapter Summary

Sharding is MongoDB's solution for horizontal scaling, enabling you to distribute data across multiple servers. Key takeaways from this chapter:

1. **Architecture**: Sharded clusters consist of shards (data storage), config servers (metadata), and mongos routers (query routing).

2. **Shard Key Selection**: The most critical decision, requiring consideration of cardinality, write distribution, and query patterns.

3. **Sharding Strategies**: Range-based for sequential data, hash-based for even distribution, and zone-aware for geographic or hardware-based placement.

4. **Cluster Management**: Adding/removing shards, configuring the balancer, and monitoring chunk migrations are ongoing operational tasks.

5. **Performance Optimization**: Avoid hotspots, pre-split chunks, handle jumbo chunks, and use targeted queries with the shard key.

6. **Modern Features**: MongoDB 5.0+ supports resharding for changing shard keys without downtime.

Effective sharding requires careful planning, monitoring, and optimization. Start with a good shard key choice, monitor performance continuously, and adjust as your application scales.

## Review Questions

1. **What are the three main components of a MongoDB sharded cluster?**
   - Shards, config servers, and mongos routers

2. **Why is cardinality important in shard key selection?**
   - High cardinality enables better data distribution across shards

3. **What is the difference between range-based and hash-based sharding?**
   - Range maintains order and keeps related data together; hash distributes evenly but breaks ordering

4. **How do you avoid write hotspots with monotonically increasing values?**
   - Use hashed sharding or compound keys with high-cardinality prefix

5. **What is a jumbo chunk and why is it problematic?**
   - A chunk with too many documents for a single shard key value; can't be moved by balancer

6. **What is the purpose of zone sharding?**
   - To control data placement based on geography, hardware, or other requirements

7. **How can you tell if a query is targeted vs scatter-gather?**
   - Use explain() and look for SINGLE_SHARD vs multiple shards in the query plan

8. **What is the balancer and what does it do?**
   - Background process that migrates chunks between shards to maintain even distribution

9. **When should you pre-split chunks?**
   - Before bulk loading data to avoid migration overhead

10. **What MongoDB feature allows changing shard keys without downtime?**
    - Resharding (MongoDB 5.0+) or refining shard keys (MongoDB 4.4+)

## Hands-On Exercises

1. Set up a local sharded cluster with 2 shards
2. Choose and implement shard keys for an e-commerce application
3. Monitor chunk distribution and balancer activity
4. Simulate a write hotspot and fix it with a better shard key
5. Implement zone sharding for geographic data distribution
6. Analyze query performance using explain() on sharded collections
7. Perform a controlled shard addition and removal
8. Handle a jumbo chunk scenario by refining the shard key

# Chapter 18: High-Performance Read Operations

## Overview

Read performance is critical for application responsiveness and user experience. While write optimization focuses on data ingestion and updates, read optimization ensures that users can access data quickly and efficiently, even under heavy load. This chapter explores advanced techniques for maximizing read throughput, minimizing latency, and scaling read operations to handle millions of queries per second.

From query optimization and index selection to caching strategies and distributed reads, you'll learn how to build systems that serve data at scale while maintaining consistency and reliability.

## Learning Objectives

By the end of this chapter, you will be able to:

- Optimize queries using indexes, projections, and query planning
- Implement effective caching strategies at multiple levels
- Scale read operations across replica sets and sharded clusters
- Use database profiling and monitoring to identify slow queries
- Apply read preferences and read concerns appropriately
- Build materialized views for complex analytical queries
- Optimize aggregation pipelines for performance
- Design schemas that support efficient read patterns

## 18.1 Query Optimization Techniques

### Understanding Query Selectivity

Query selectivity refers to how well a query narrows down the result set. High selectivity means the query returns a small percentage of documents, making indexes more effective.

```javascript
// Low selectivity - returns most documents (bad for indexes)
db.users.find({ isActive: true });
// If 95% of users are active, scanning the entire collection might be faster

// High selectivity - returns few documents (good for indexes)
db.users.find({ email: "specific@example.com" });
// Email is unique, index is very effective

// Measure query selectivity
const totalDocs = db.users.countDocuments();
const matchedDocs = db.users.countDocuments({ status: "premium" });
const selectivity = matchedDocs / totalDocs;

console.log(`Selectivity: ${(selectivity * 100).toFixed(2)}%`);
// < 10% = highly selective (definitely use index)
// 10-30% = moderately selective (index probably helps)
// > 30% = low selectivity (collection scan might be faster)
```

### Index Selection and Forcing

```javascript
// Create compound index following ESR rule (Equality, Sort, Range)
db.orders.createIndex({
  customerId: 1,    // Equality
  status: 1,        // Equality
  orderDate: -1     // Sort
});

// MongoDB automatically selects the best index
db.orders.find({
  customerId: "CUST123",
  status: "completed"
}).sort({ orderDate: -1 });

// Check which index was selected
db.orders.find({
  customerId: "CUST123",
  status: "completed"
}).sort({ orderDate: -1 }).explain("executionStats");

// Force specific index with hint()
db.orders.find({
  customerId: "CUST123",
  orderDate: { $gte: new Date("2025-01-01") }
}).hint({ customerId: 1, orderDate: -1 });

// Force collection scan (for testing)
db.orders.find({ customerId: "CUST123" }).hint({ $natural: 1 });

// Compare query performance with different indexes
function compareIndexPerformance(query, indexes) {
  const results = [];

  // Test each index
  for (const index of indexes) {
    const start = Date.now();

    const explain = db.orders
      .find(query)
      .hint(index)
      .explain("executionStats");

    const duration = Date.now() - start;

    results.push({
      index: index,
      executionTime: explain.executionStats.executionTimeMillis,
      docsExamined: explain.executionStats.totalDocsExamined,
      docsReturned: explain.executionStats.nReturned,
      indexUsed: explain.executionStats.executionStages.indexName
    });
  }

  return results;
}

// Usage
const queryComparison = compareIndexPerformance(
  { customerId: "CUST123", status: "completed" },
  [
    { customerId: 1 },
    { customerId: 1, status: 1 },
    { customerId: 1, status: 1, orderDate: -1 }
  ]
);

printjson(queryComparison);
```

### Query Plan Caching

```javascript
// MongoDB caches query plans to avoid re-planning identical queries

// View query plan cache
db.orders.getPlanCache().list();

// Clear plan cache for a collection
db.orders.getPlanCache().clear();

// Clear specific query plan
db.orders.getPlanCache().clearPlansByQuery({
  customerId: "CUST123",
  status: "completed"
});

// Query plan cache is automatically invalidated when:
// 1. Indexes are created or dropped
// 2. Collection is rebuilt
// 3. mongod is restarted
// 4. Query plan performs poorly (adaptive query planning)

// Monitor plan cache effectiveness
const planCacheStats = db.orders.aggregate([
  { $planCacheStats: {} }
]).toArray();

planCacheStats.forEach(plan => {
  console.log('Query:', JSON.stringify(plan.createdFromQuery.query));
  console.log('Works:', plan.works);
  console.log('Cache hits:', plan.cachedPlan ? 'Yes' : 'No');
  console.log('---');
});
```

### Projection Optimization

```javascript
// Bad: Return entire document when only few fields needed
db.products.find({ category: "electronics" });
// Returns all fields including large description, images, reviews, etc.

// Good: Project only needed fields
db.products.find(
  { category: "electronics" },
  { name: 1, price: 1, inStock: 1, _id: 0 }
);

// Covered query - served entirely from index (fastest)
db.products.createIndex({ category: 1, name: 1, price: 1 });

db.products.find(
  { category: "electronics" },
  { name: 1, price: 1, _id: 0 }  // All fields in projection are in index
);

// Verify covered query
const explain = db.products.find(
  { category: "electronics" },
  { name: 1, price: 1, _id: 0 }
).explain("executionStats");

// Look for "IXSCAN" with totalDocsExamined === 0
// This means the query was served entirely from the index
console.log('Docs examined:', explain.executionStats.totalDocsExamined);
console.log('Index scan:', explain.executionStats.executionStages.stage);

// Array projection optimization
// Bad: Return entire large array
db.posts.find({ _id: "post123" });
// Returns all comments (could be thousands)

// Good: Use $slice to limit array elements
db.posts.find(
  { _id: "post123" },
  { comments: { $slice: 10 } }  // Only return first 10 comments
);

// Get last N elements
db.posts.find(
  { _id: "post123" },
  { comments: { $slice: -10 } }  // Last 10 comments
);

// Skip and limit within array
db.posts.find(
  { _id: "post123" },
  { comments: { $slice: [20, 10] } }  // Skip 20, return 10
);

// $elemMatch projection - return only matching array elements
db.posts.find(
  { _id: "post123" },
  {
    comments: {
      $elemMatch: {
        userId: "user456",
        approved: true
      }
    }
  }
);
```

### Query Optimization Patterns

```javascript
// Pattern 1: Avoid negation operators when possible
// Slow: Negation prevents index usage
db.products.find({ status: { $ne: "discontinued" } });

// Fast: Query for positive conditions
db.products.find({ status: { $in: ["active", "pending", "backorder"] } });

// Pattern 2: Use $exists sparingly
// Slow: $exists scans all documents
db.users.find({ phoneNumber: { $exists: true } });

// Fast: Use sparse index
db.users.createIndex({ phoneNumber: 1 }, { sparse: true });
db.users.find({ phoneNumber: { $ne: null } });

// Pattern 3: Optimize $or queries
// Slow: Multiple $or conditions can't use compound index
db.orders.find({
  $or: [
    { status: "pending" },
    { status: "processing" },
    { priority: "high" }
  ]
});

// Fast: Convert to $in when possible
db.orders.find({
  status: { $in: ["pending", "processing"] },
  priority: "high"
});

// Pattern 4: Use $expr carefully (doesn't use indexes by default)
// Slow: $expr with no index support
db.sales.find({
  $expr: {
    $gt: ["$quantity", "$reorderLevel"]
  }
});

// Fast: Pre-compute or use compound query
db.sales.find({
  quantity: { $exists: true },
  reorderLevel: { $exists: true }
}).forEach(doc => {
  if (doc.quantity > doc.reorderLevel) {
    // Process
  }
});

// Better: Denormalize if this is a frequent query
db.sales.updateMany({}, [
  {
    $set: {
      needsReorder: { $gt: ["$quantity", "$reorderLevel"] }
    }
  }
]);

// Now query is simple and fast
db.sales.createIndex({ needsReorder: 1 });
db.sales.find({ needsReorder: true });
```

## 18.2 Read Performance Patterns

### Point Query Optimization

```javascript
// Point queries: Return single document by unique identifier

// Fastest: Query by _id (always indexed)
db.users.findOne({ _id: ObjectId("507f1f77bcf86cd799439011") });

// Fast: Query by unique indexed field
db.users.createIndex({ email: 1 }, { unique: true });
db.users.findOne({ email: "user@example.com" });

// Optimized point query with projection
db.users.findOne(
  { email: "user@example.com" },
  { name: 1, email: 1, role: 1, _id: 0 }
);

// Batch point queries efficiently
async function batchGetUsers(userIds) {
  // Better than N individual queries
  return db.users.find({
    _id: { $in: userIds }
  }).toArray();
}

// Even better: Use bulk aggregation with lookup if needed
async function getUsersWithDetails(userIds) {
  return db.users.aggregate([
    {
      $match: {
        _id: { $in: userIds }
      }
    },
    {
      $lookup: {
        from: "profiles",
        localField: "_id",
        foreignField: "userId",
        as: "profile"
      }
    },
    {
      $unwind: {
        path: "$profile",
        preserveNullAndEmptyArrays: true
      }
    }
  ]).toArray();
}
```

### Range Query Optimization

```javascript
// Range queries: Return documents within a range

// Create appropriate index for range queries
db.events.createIndex({ timestamp: -1 });

// Efficient date range query
db.events.find({
  timestamp: {
    $gte: new Date("2025-01-01"),
    $lt: new Date("2025-02-01")
  }
}).sort({ timestamp: -1 });

// Compound index for filtered range queries
db.events.createIndex({ userId: 1, timestamp: -1 });

db.events.find({
  userId: "user123",
  timestamp: {
    $gte: new Date("2025-01-01"),
    $lt: new Date("2025-02-01")
  }
}).sort({ timestamp: -1 });

// Pagination with range queries
function paginateEvents(userId, pageSize, lastTimestamp = null) {
  const query = { userId };

  if (lastTimestamp) {
    // Cursor-based pagination (efficient)
    query.timestamp = { $lt: lastTimestamp };
  }

  return db.events
    .find(query)
    .sort({ timestamp: -1 })
    .limit(pageSize)
    .toArray();
}

// Usage
const page1 = await paginateEvents("user123", 20);
const page2 = await paginateEvents("user123", 20, page1[page1.length - 1].timestamp);
```

### Aggregation Performance

```javascript
// Optimize aggregation pipelines

// 1. Filter early with $match
// Bad: Filter after expensive operations
db.orders.aggregate([
  {
    $lookup: {
      from: "customers",
      localField: "customerId",
      foreignField: "_id",
      as: "customer"
    }
  },
  { $unwind: "$customer" },
  { $match: { "customer.country": "USA" } }  // Too late!
]);

// Good: Filter as early as possible
db.orders.aggregate([
  {
    $lookup: {
      from: "customers",
      let: { customerId: "$customerId" },
      pipeline: [
        {
          $match: {
            $expr: { $eq: ["$_id", "$$customerId"] },
            country: "USA"  // Filter in lookup
          }
        }
      ],
      as: "customer"
    }
  },
  { $match: { customer: { $ne: [] } } }
]);

// 2. Project late to reduce document size
// Good: Keep all fields until needed, then project
db.products.aggregate([
  { $match: { category: "electronics" } },
  {
    $lookup: {
      from: "inventory",
      localField: "_id",
      foreignField: "productId",
      as: "stock"
    }
  },
  { $unwind: "$stock" },
  // Only project at the end
  {
    $project: {
      name: 1,
      price: 1,
      inStock: "$stock.quantity"
    }
  }
]);

// 3. Use indexes in aggregation
db.sales.createIndex({ date: -1, region: 1 });

db.sales.aggregate([
  {
    $match: {  // This stage can use index
      date: {
        $gte: new Date("2025-01-01"),
        $lt: new Date("2025-02-01")
      },
      region: "North America"
    }
  },
  {
    $group: {
      _id: "$productId",
      totalSales: { $sum: "$amount" }
    }
  }
]);

// 4. Use $limit early to reduce processing
db.products.aggregate([
  { $match: { category: "electronics" } },
  { $sort: { price: -1 } },
  { $limit: 10 },  // Limit early
  {
    $lookup: {
      from: "reviews",
      localField: "_id",
      foreignField: "productId",
      as: "reviews"
    }
  }
]);

// 5. Allow disk use for large aggregations
db.largecollection.aggregate(
  [
    // ... pipeline stages
  ],
  { allowDiskUse: true }
);
```

### Geospatial Query Optimization

```javascript
// Create 2dsphere index for geospatial queries
db.locations.createIndex({ coordinates: "2dsphere" });

// Efficient geospatial query - find nearby locations
db.locations.find({
  coordinates: {
    $near: {
      $geometry: {
        type: "Point",
        coordinates: [-73.9857, 40.7484]  // NYC
      },
      $maxDistance: 5000  // 5km
    }
  }
});

// Geospatial query with additional filters
db.locations.createIndex({ coordinates: "2dsphere", category: 1 });

db.locations.find({
  category: "restaurant",
  coordinates: {
    $near: {
      $geometry: {
        type: "Point",
        coordinates: [-73.9857, 40.7484]
      },
      $maxDistance: 5000
    }
  }
});

// Geospatial aggregation with grouping
db.locations.aggregate([
  {
    $geoNear: {
      near: {
        type: "Point",
        coordinates: [-73.9857, 40.7484]
      },
      distanceField: "distance",
      maxDistance: 5000,
      spherical: true,
      query: { category: "restaurant" }
    }
  },
  {
    $group: {
      _id: "$cuisine",
      count: { $sum: 1 },
      avgDistance: { $avg: "$distance" }
    }
  },
  { $sort: { avgDistance: 1 } }
]);
```

## 18.3 Caching Strategies

### Working Set in RAM

```javascript
// MongoDB keeps frequently accessed data in RAM (working set)

// Check current cache usage
const serverStatus = db.serverStatus();
const wiredTiger = serverStatus.wiredTiger;

const cacheSize = wiredTiger.cache['maximum bytes configured'];
const cacheUsed = wiredTiger.cache['bytes currently in the cache'];
const cacheUsagePercent = (cacheUsed / cacheSize) * 100;

console.log(`Cache size: ${(cacheSize / 1024 / 1024 / 1024).toFixed(2)} GB`);
console.log(`Cache used: ${(cacheUsed / 1024 / 1024 / 1024).toFixed(2)} GB`);
console.log(`Cache usage: ${cacheUsagePercent.toFixed(2)}%`);

// Check if your working set fits in memory
const collStats = db.products.stats();
const dataSize = collStats.size;
const indexSize = collStats.totalIndexSize;
const totalSize = dataSize + indexSize;

console.log(`Data size: ${(dataSize / 1024 / 1024 / 1024).toFixed(2)} GB`);
console.log(`Index size: ${(indexSize / 1024 / 1024 / 1024).toFixed(2)} GB`);
console.log(`Total size: ${(totalSize / 1024 / 1024 / 1024).toFixed(2)} GB`);

if (totalSize < cacheSize) {
  console.log('✓ Working set fits in cache');
} else {
  console.log('⚠ Working set exceeds cache - consider more RAM or sharding');
}
```

### Application-Level Caching

```javascript
// Simple in-memory cache with TTL
class QueryCache {
  constructor(ttlMs = 60000) {
    this.cache = new Map();
    this.ttl = ttlMs;
  }

  generateKey(collection, query, options = {}) {
    return JSON.stringify({ collection, query, options });
  }

  get(collection, query, options) {
    const key = this.generateKey(collection, query, options);
    const cached = this.cache.get(key);

    if (!cached) return null;

    if (Date.now() - cached.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return cached.data;
  }

  set(collection, query, options, data) {
    const key = this.generateKey(collection, query, options);
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  invalidate(collection, query = null) {
    if (query === null) {
      // Invalidate all entries for collection
      for (const [key, value] of this.cache.entries()) {
        const parsed = JSON.parse(key);
        if (parsed.collection === collection) {
          this.cache.delete(key);
        }
      }
    } else {
      // Invalidate specific query
      const key = this.generateKey(collection, query);
      this.cache.delete(key);
    }
  }

  clear() {
    this.cache.clear();
  }
}

// Usage
const cache = new QueryCache(300000); // 5 minute TTL

async function getProduct(productId) {
  const cached = cache.get('products', { _id: productId });
  if (cached) {
    console.log('Cache hit');
    return cached;
  }

  console.log('Cache miss');
  const product = await db.products.findOne({ _id: productId });

  if (product) {
    cache.set('products', { _id: productId }, {}, product);
  }

  return product;
}

// Invalidate cache on updates
async function updateProduct(productId, updates) {
  const result = await db.products.updateOne(
    { _id: productId },
    { $set: updates }
  );

  // Invalidate cached entry
  cache.invalidate('products', { _id: productId });

  return result;
}
```

### Materialized Views

```javascript
// Pre-compute expensive aggregations and store results

// Original expensive query
db.orders.aggregate([
  {
    $match: {
      orderDate: {
        $gte: new Date("2025-01-01"),
        $lt: new Date("2025-02-01")
      }
    }
  },
  {
    $group: {
      _id: {
        customerId: "$customerId",
        productCategory: "$items.category"
      },
      totalSpent: { $sum: "$total" },
      orderCount: { $sum: 1 },
      avgOrderValue: { $avg: "$total" }
    }
  }
]);

// Create materialized view (on-write computation)
async function updateCustomerStats(orderId) {
  const order = await db.orders.findOne({ _id: orderId });

  // Update or create customer stats
  await db.customerStats.updateOne(
    {
      customerId: order.customerId,
      month: new Date(order.orderDate.getFullYear(), order.orderDate.getMonth(), 1)
    },
    {
      $inc: {
        totalSpent: order.total,
        orderCount: 1
      },
      $push: {
        orderIds: order._id
      },
      $setOnInsert: {
        customerId: order.customerId,
        month: new Date(order.orderDate.getFullYear(), order.orderDate.getMonth(), 1)
      }
    },
    { upsert: true }
  );
}

// Now query is instant
db.customerStats.find({
  month: new Date("2025-01-01")
}).sort({ totalSpent: -1 }).limit(10);

// Scheduled refresh of materialized views
async function refreshCustomerStats() {
  const lastMonth = new Date();
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  lastMonth.setDate(1);

  const nextMonth = new Date(lastMonth);
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  await db.customerStats.deleteMany({
    month: lastMonth
  });

  await db.orders.aggregate([
    {
      $match: {
        orderDate: {
          $gte: lastMonth,
          $lt: nextMonth
        }
      }
    },
    {
      $group: {
        _id: {
          customerId: "$customerId",
          month: lastMonth
        },
        totalSpent: { $sum: "$total" },
        orderCount: { $sum: 1 },
        avgOrderValue: { $avg: "$total" }
      }
    },
    {
      $merge: {
        into: "customerStats",
        whenMatched: "replace"
      }
    }
  ]);
}

// Run daily
setInterval(refreshCustomerStats, 24 * 60 * 60 * 1000);
```

### Read-Through Cache Pattern

```javascript
// Combine database and cache automatically
class CachedDatabase {
  constructor(db, cache) {
    this.db = db;
    this.cache = cache;
  }

  async findOne(collection, query, options = {}) {
    const cacheKey = `${collection}:${JSON.stringify(query)}`;

    // Try cache first
    let result = this.cache.get(cacheKey);

    if (result) {
      return result;
    }

    // Cache miss - fetch from database
    result = await this.db.collection(collection).findOne(query, options);

    if (result) {
      this.cache.set(cacheKey, result);
    }

    return result;
  }

  async find(collection, query, options = {}) {
    const cacheKey = `${collection}:find:${JSON.stringify(query)}:${JSON.stringify(options)}`;

    let result = this.cache.get(cacheKey);

    if (result) {
      return result;
    }

    result = await this.db.collection(collection).find(query, options).toArray();

    if (result.length > 0) {
      this.cache.set(cacheKey, result);
    }

    return result;
  }

  async updateOne(collection, filter, update, options = {}) {
    const result = await this.db.collection(collection).updateOne(
      filter,
      update,
      options
    );

    // Invalidate related cache entries
    this.invalidateCacheForCollection(collection);

    return result;
  }

  invalidateCacheForCollection(collection) {
    // Simple approach: clear all cache entries for this collection
    this.cache.invalidate(collection);
  }
}

// Usage
const cachedDb = new CachedDatabase(db, cache);

// These calls will use cache when possible
const user = await cachedDb.findOne('users', { email: 'user@example.com' });
const products = await cachedDb.find('products', { category: 'electronics' }, { limit: 20 });
```

## 18.4 Read Scaling

### Read Preference Strategies

```javascript
// Different read preference modes

// 1. primary (default) - all reads from primary
const { MongoClient, ReadPreference } = require('mongodb');

const client = await MongoClient.connect(uri, {
  readPreference: ReadPreference.PRIMARY
});

// 2. primaryPreferred - primary if available, else secondary
const db = client.db('mydb', {
  readPreference: ReadPreference.PRIMARY_PREFERRED
});

// 3. secondary - always read from secondary
db.collection('analytics').find(
  { date: { $gte: new Date("2025-01-01") } }
).read(ReadPreference.SECONDARY);

// 4. secondaryPreferred - secondary if available, else primary
db.collection('reports').find({}).read(ReadPreference.SECONDARY_PREFERRED);

// 5. nearest - read from nearest member (lowest network latency)
db.collection('locations').find({}).read(ReadPreference.NEAREST);

// Tag-based read preference
// Configure replica set members with tags first:
// cfg = rs.conf()
// cfg.members[0].tags = { datacenter: "east", usage: "production" }
// cfg.members[1].tags = { datacenter: "west", usage: "production" }
// cfg.members[2].tags = { datacenter: "east", usage: "analytics" }
// rs.reconfig(cfg)

// Read from specific tagged members
db.collection('data').find({}).read(
  ReadPreference.NEAREST,
  [{ datacenter: 'east' }]
);

// Complex tag preference with fallback
db.collection('data').find({}).read(
  ReadPreference.NEAREST,
  [
    { datacenter: 'east', usage: 'analytics' },  // Prefer this
    { datacenter: 'east' },                       // Fallback 1
    {}                                             // Fallback 2 (any member)
  ]
);
```

### Secondary Reads for Analytics

```javascript
// Offload analytics queries to secondaries

// Separate connection pools for different workloads
const primaryClient = await MongoClient.connect(uri, {
  readPreference: ReadPreference.PRIMARY,
  maxPoolSize: 50
});

const analyticsClient = await MongoClient.connect(uri, {
  readPreference: ReadPreference.SECONDARY,
  maxPoolSize: 20,
  readConcern: { level: 'available' }  // Fastest reads from secondaries
});

// Production traffic uses primary
const productionDb = primaryClient.db('mydb');

async function getProduct(productId) {
  return productionDb.collection('products').findOne({ _id: productId });
}

// Analytics queries use secondary
const analyticsDb = analyticsClient.db('mydb');

async function generateSalesReport(startDate, endDate) {
  return analyticsDb.collection('orders').aggregate([
    {
      $match: {
        orderDate: { $gte: startDate, $lt: endDate }
      }
    },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$orderDate" } },
        totalSales: { $sum: "$total" },
        orderCount: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ], {
    allowDiskUse: true  // Analytics might need disk
  }).toArray();
}
```

### Load Balancing Across Replicas

```javascript
// Distribute reads across multiple secondaries

// Connection with automatic load balancing
const client = await MongoClient.connect(uri, {
  readPreference: ReadPreference.SECONDARY_PREFERRED,
  readConcern: { level: 'local' },
  maxPoolSize: 100,
  serverSelectionTimeoutMS: 30000
});

// MongoDB driver automatically load balances across available secondaries

// Monitor which member served the query
async function queryWithMemberTracking(query) {
  const result = await db.collection('data')
    .find(query)
    .toArray();

  // Get connection status
  const status = await db.admin().command({ hello: 1 });
  console.log('Query served by:', status.me);

  return result;
}

// Custom round-robin across tagged members
class LoadBalancedQuery {
  constructor(db) {
    this.db = db;
    this.memberIndex = 0;
    this.members = ['east', 'west', 'central'];  // Tag values
  }

  async execute(collection, query) {
    const tag = this.members[this.memberIndex];
    this.memberIndex = (this.memberIndex + 1) % this.members.length;

    return this.db.collection(collection)
      .find(query)
      .read(ReadPreference.NEAREST, [{ datacenter: tag }])
      .toArray();
  }
}
```

## 18.5 Query Profiling and Analysis

### Database Profiler

```javascript
// Enable profiling at different levels

// Level 0: Profiler off
db.setProfilingLevel(0);

// Level 1: Profile slow queries (>100ms default)
db.setProfilingLevel(1, { slowms: 100 });

// Level 2: Profile all queries (use for debugging only!)
db.setProfilingLevel(2);

// Custom slow threshold
db.setProfilingLevel(1, {
  slowms: 50,  // Log queries slower than 50ms
  sampleRate: 0.5  // Sample 50% of queries
});

// Check current profiling level
db.getProfilingStatus();

// Query profiler collection
db.system.profile.find({
  op: "query",
  millis: { $gt: 100 }
}).sort({ ts: -1 }).limit(10).pretty();

// Analyze slow queries
db.system.profile.aggregate([
  {
    $match: {
      op: "query",
      millis: { $gt: 100 }
    }
  },
  {
    $group: {
      _id: {
        ns: "$ns",
        pattern: "$command.filter"
      },
      count: { $sum: 1 },
      avgMs: { $avg: "$millis" },
      maxMs: { $max: "$millis" },
      totalMs: { $sum: "$millis" }
    }
  },
  { $sort: { totalMs: -1 } },
  { $limit: 20 }
]);

// Clear profile collection
db.system.profile.drop();
```

### Slow Query Log Analysis

```javascript
// Parse and analyze slow query logs

async function analyzeSlowQueries() {
  const slowQueries = await db.system.profile.find({
    millis: { $gt: 100 }
  }).toArray();

  const analysis = {
    totalSlowQueries: slowQueries.length,
    byCollection: {},
    byOperation: {},
    top10Slowest: [],
    recommendations: []
  };

  // Group by collection
  slowQueries.forEach(query => {
    const ns = query.ns;
    if (!analysis.byCollection[ns]) {
      analysis.byCollection[ns] = {
        count: 0,
        totalTime: 0,
        avgTime: 0
      };
    }
    analysis.byCollection[ns].count++;
    analysis.byCollection[ns].totalTime += query.millis;
    analysis.byCollection[ns].avgTime =
      analysis.byCollection[ns].totalTime / analysis.byCollection[ns].count;

    // Group by operation
    const op = query.op;
    if (!analysis.byOperation[op]) {
      analysis.byOperation[op] = { count: 0, totalTime: 0 };
    }
    analysis.byOperation[op].count++;
    analysis.byOperation[op].totalTime += query.millis;
  });

  // Get top 10 slowest
  analysis.top10Slowest = slowQueries
    .sort((a, b) => b.millis - a.millis)
    .slice(0, 10)
    .map(q => ({
      ns: q.ns,
      op: q.op,
      millis: q.millis,
      filter: q.command.filter,
      planSummary: q.planSummary
    }));

  // Generate recommendations
  analysis.top10Slowest.forEach(query => {
    if (query.planSummary === 'COLLSCAN') {
      analysis.recommendations.push({
        type: 'MISSING_INDEX',
        collection: query.ns,
        suggestedIndex: query.filter,
        reason: 'Collection scan detected'
      });
    }

    if (query.millis > 1000) {
      analysis.recommendations.push({
        type: 'VERY_SLOW_QUERY',
        collection: query.ns,
        millis: query.millis,
        reason: 'Query exceeds 1 second'
      });
    }
  });

  return analysis;
}

// Run analysis
const analysis = await analyzeSlowQueries();
printjson(analysis);
```

### Query Performance Monitoring

```javascript
// Real-time query performance monitoring

class QueryMonitor {
  constructor(db) {
    this.db = db;
    this.metrics = new Map();
    this.startTime = Date.now();
  }

  async executeAndMeasure(collection, operation, ...args) {
    const startTime = process.hrtime.bigint();
    const startMem = process.memoryUsage();

    let result;
    let error = null;

    try {
      result = await this.db.collection(collection)[operation](...args);
    } catch (err) {
      error = err;
    }

    const endTime = process.hrtime.bigint();
    const endMem = process.memoryUsage();

    const durationNs = endTime - startTime;
    const durationMs = Number(durationNs) / 1000000;

    const key = `${collection}.${operation}`;
    const existing = this.metrics.get(key) || {
      count: 0,
      totalTime: 0,
      minTime: Infinity,
      maxTime: 0,
      errors: 0
    };

    existing.count++;
    existing.totalTime += durationMs;
    existing.minTime = Math.min(existing.minTime, durationMs);
    existing.maxTime = Math.max(existing.maxTime, durationMs);

    if (error) {
      existing.errors++;
    }

    this.metrics.set(key, existing);

    if (error) throw error;
    return result;
  }

  getReport() {
    const report = [];

    for (const [key, metrics] of this.metrics.entries()) {
      report.push({
        operation: key,
        count: metrics.count,
        avgMs: metrics.totalTime / metrics.count,
        minMs: metrics.minTime,
        maxMs: metrics.maxTime,
        totalMs: metrics.totalTime,
        errors: metrics.errors,
        errorRate: (metrics.errors / metrics.count) * 100
      });
    }

    return report.sort((a, b) => b.totalMs - a.totalMs);
  }

  reset() {
    this.metrics.clear();
    this.startTime = Date.now();
  }
}

// Usage
const monitor = new QueryMonitor(db);

// Wrap queries with monitoring
const users = await monitor.executeAndMeasure('users', 'find', { status: 'active' });
const product = await monitor.executeAndMeasure('products', 'findOne', { _id: 'P123' });

// Get performance report
console.log(monitor.getReport());
```

## Real-World Use Cases

### Use Case 1: E-commerce Product Catalog

High read volume with complex filtering and sorting:

```javascript
// Optimized product search with multiple filters

// Compound index for common query patterns
db.products.createIndex({
  category: 1,
  inStock: 1,
  price: 1,
  rating: -1
});

// Text index for search
db.products.createIndex({
  name: "text",
  description: "text",
  tags: "text"
}, {
  weights: {
    name: 10,
    tags: 5,
    description: 1
  }
});

async function searchProducts(filters, options = {}) {
  const query = {};

  if (filters.category) {
    query.category = filters.category;
  }

  if (filters.inStock) {
    query.inStock = true;
  }

  if (filters.priceMin || filters.priceMax) {
    query.price = {};
    if (filters.priceMin) query.price.$gte = filters.priceMin;
    if (filters.priceMax) query.price.$lte = filters.priceMax;
  }

  if (filters.search) {
    query.$text = { $search: filters.search };
  }

  const sort = {};
  if (filters.search) {
    sort.score = { $meta: "textScore" };
  } else if (options.sortBy) {
    sort[options.sortBy] = options.sortDir || 1;
  } else {
    sort.rating = -1;  // Default: highest rated first
  }

  const projection = {
    name: 1,
    price: 1,
    rating: 1,
    image: 1,
    inStock: 1
  };

  if (filters.search) {
    projection.score = { $meta: "textScore" };
  }

  const limit = options.limit || 20;
  const skip = options.skip || 0;

  return db.products
    .find(query, { projection })
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .toArray();
}
```

### Use Case 2: Social Media Feed

Personalized content with high concurrency:

```javascript
// Optimized social feed with fan-out pattern

// User's timeline (pre-computed feed)
db.timelines.createIndex({ userId: 1, timestamp: -1 });

// Push posts to followers' timelines (fan-out on write)
async function publishPost(userId, post) {
  // Insert original post
  const postDoc = {
    _id: new ObjectId(),
    userId,
    content: post.content,
    timestamp: new Date(),
    likes: 0,
    comments: 0
  };

  await db.posts.insertOne(postDoc);

  // Get followers (in batches to avoid memory issues)
  const followersCursor = db.follows.find(
    { followingId: userId },
    { projection: { followerId: 1 } }
  );

  const timelineInserts = [];

  for await (const follow of followersCursor) {
    timelineInserts.push({
      userId: follow.followerId,
      postId: postDoc._id,
      authorId: userId,
      timestamp: postDoc.timestamp
    });

    // Batch insert every 1000 entries
    if (timelineInserts.length >= 1000) {
      await db.timelines.insertMany(timelineInserts, { ordered: false });
      timelineInserts.length = 0;
    }
  }

  // Insert remaining
  if (timelineInserts.length > 0) {
    await db.timelines.insertMany(timelineInserts, { ordered: false });
  }

  return postDoc;
}

// Read feed (very fast - just query pre-computed timeline)
async function getFeed(userId, options = {}) {
  const limit = options.limit || 20;
  const beforeTimestamp = options.beforeTimestamp || new Date();

  const timeline = await db.timelines
    .find({
      userId,
      timestamp: { $lt: beforeTimestamp }
    })
    .sort({ timestamp: -1 })
    .limit(limit)
    .toArray();

  const postIds = timeline.map(t => t.postId);

  const posts = await db.posts
    .find({ _id: { $in: postIds } })
    .toArray();

  // Maintain timeline order
  const postMap = new Map(posts.map(p => [p._id.toString(), p]));
  return timeline.map(t => postMap.get(t.postId.toString()));
}
```

## Chapter Summary

This chapter explored comprehensive strategies for optimizing read performance in MongoDB:

1. **Query Optimization**: Use selective queries, proper indexes, projections, and covered queries. Avoid expensive operations like negation and $exists when possible.

2. **Read Performance Patterns**: Optimize point queries, range queries, aggregations, and geospatial queries using appropriate indexes and query structures.

3. **Caching Strategies**: Implement multi-level caching including working set optimization, application-level caches, materialized views, and read-through patterns.

4. **Read Scaling**: Use read preferences, secondary reads, and load balancing to distribute query load across replica set members.

5. **Query Profiling**: Enable database profiler, analyze slow queries, and implement real-time performance monitoring.

Key takeaways:
- Indexes are crucial but choose them carefully based on query patterns
- Projection reduces network overhead and improves performance
- Caching at multiple levels provides significant performance gains
- Secondary reads can offload analytics and reporting workloads
- Continuous monitoring and profiling identifies optimization opportunities

## Review Questions

1. **What is query selectivity** and why does it matter for index effectiveness?

2. **Explain the difference between a covered query and a regular indexed query.** When can you use covered queries?

3. **What are the five read preference modes** and when would you use each?

4. **How does MongoDB's query plan cache work?** When is it invalidated?

5. **What is the difference between materialized views and real-time aggregation?** When would you use each?

6. **How do you identify slow queries** using the database profiler?

7. **What is the fan-out on write pattern?** When is it appropriate despite write overhead?

8. **Explain the trade-offs** between read concerns (local, available, majority, linearizable).

9. **How would you optimize a complex aggregation pipeline** that processes millions of documents?

10. **What metrics should you monitor** to ensure optimal read performance?

## Practical Exercises

1. **Create a compound index** for a complex query with equality, range, and sort requirements following the ESR rule.

2. **Implement a caching layer** with TTL and cache invalidation for a frequently-accessed data set.

3. **Optimize an aggregation pipeline** by reordering stages and adding appropriate indexes.

4. **Design a read-heavy application** that uses read preferences to distribute load across secondaries.

5. **Analyze slow queries** using the profiler and generate index recommendations.

6. **Implement cursor-based pagination** for efficient scrolling through large result sets.

7. **Create a materialized view system** that pre-computes expensive aggregations.

8. **Build a monitoring dashboard** that tracks query performance metrics in real-time.

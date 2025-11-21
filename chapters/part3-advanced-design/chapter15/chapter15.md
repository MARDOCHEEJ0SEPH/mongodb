# Chapter 15: Advanced Indexing Strategies

## Overview

Indexes are critical for MongoDB query performance, but improper index design can hurt both query speed and write performance. This chapter explores advanced indexing techniques including performance analysis, covered queries, wildcard indexes, specialized index types, and strategies for building indexes in production environments. You'll learn how to analyze index effectiveness, identify opportunities for optimization, and implement sophisticated indexing strategies.

## Learning Objectives

By the end of this chapter, you will be able to:

- Analyze query performance and index efficiency using explain()
- Design and implement covered queries for maximum performance
- Utilize wildcard indexes for flexible schema querying
- Apply specialized index types (hashed, geospatial, text, collation)
- Implement rolling index builds in production without downtime
- Identify and remove unused or redundant indexes
- Optimize compound indexes using the ESR rule
- Balance index benefits against write performance costs
- Implement index build strategies that minimize production impact

## 15.1 Index Performance Analysis

### Query Plan Analysis with explain()

Understand how MongoDB executes queries and uses indexes.

```javascript
// Sample collection
db.orders.insertMany([
  {
    customerId: "CUST_001",
    orderDate: ISODate("2025-11-20"),
    status: "completed",
    total: 150.00,
    items: [
      { productId: "PROD_1", quantity: 2, price: 50.00 },
      { productId: "PROD_2", quantity: 1, price: 50.00 }
    ]
  },
  // ... thousands more
])

// Create indexes
db.orders.createIndex({ customerId: 1, orderDate: -1 })
db.orders.createIndex({ status: 1 })

// Analyze query with explain()
db.orders.find({
  customerId: "CUST_001",
  orderDate: { $gte: ISODate("2025-11-01") }
}).explain("executionStats")

// Output (simplified):
{
  "queryPlanner": {
    "winningPlan": {
      "stage": "FETCH",
      "inputStage": {
        "stage": "IXSCAN",  // Index scan ✓
        "indexName": "customerId_1_orderDate_-1",
        "keysExamined": 25,
        "direction": "forward",
        "indexBounds": {
          "customerId": ["CUST_001", "CUST_001"],
          "orderDate": ["ISODate('2025-11-01')", "ISODate('9999-12-31')"]
        }
      }
    },
    "rejectedPlans": [
      // Other possible plans MongoDB considered
    ]
  },
  "executionStats": {
    "executionSuccess": true,
    "nReturned": 20,           // Documents returned
    "executionTimeMillis": 2,   // Query execution time
    "totalKeysExamined": 25,    // Index entries scanned
    "totalDocsExamined": 25,    // Documents examined
    "executionStages": {
      "stage": "FETCH",
      "nReturned": 20,
      "executionTimeMillisEstimate": 1,
      "works": 26,
      "advanced": 20,
      "needTime": 5,
      "inputStage": {
        "stage": "IXSCAN",
        "nReturned": 25,
        "keysExamined": 25
      }
    }
  }
}

// Analyze for poor performance
db.orders.find({
  status: "pending",
  total: { $gt: 100 }
}).explain("executionStats")

// Warning signs:
// - totalDocsExamined >> nReturned (examining many docs to return few)
// - stage: "COLLSCAN" (collection scan, no index used)
// - executionTimeMillis is high
// - totalKeysExamined >> nReturned (index not selective)
```

### Index Efficiency Metrics

Evaluate index effectiveness using key metrics.

```javascript
// Key metrics to monitor:

// 1. Index Selectivity
// Ratio of totalKeysExamined to nReturned
// Goal: Close to 1.0 (ideal selectivity)

const stats = db.orders.find({ customerId: "CUST_001" })
  .explain("executionStats").executionStats

const selectivity = stats.nReturned / stats.totalKeysExamined
console.log(`Selectivity: ${selectivity}`)  // 1.0 = perfect

// 2. Document Examination Ratio
// Ratio of totalDocsExamined to nReturned
const docRatio = stats.totalDocsExamined / stats.nReturned
console.log(`Doc ratio: ${docRatio}`)  // 1.0 = optimal

// 3. Index vs Collection Scan
function analyzeIndexUsage(collection, query) {
  const plan = collection.find(query).explain("executionStats")
  const stage = plan.executionStats.executionStages.stage

  if (stage === "COLLSCAN") {
    console.log("⚠️  COLLSCAN detected - no index used!")
    return {
      usesIndex: false,
      recommendation: "Create an index for this query"
    }
  } else if (stage === "IXSCAN" || stage === "FETCH") {
    const keysExamined = plan.executionStats.totalKeysExamined
    const docsReturned = plan.executionStats.nReturned

    if (keysExamined > docsReturned * 10) {
      console.log("⚠️  Poor index selectivity")
      return {
        usesIndex: true,
        selectivity: docsReturned / keysExamined,
        recommendation: "Consider a more selective index"
      }
    }

    console.log("✓ Good index usage")
    return {
      usesIndex: true,
      selectivity: docsReturned / keysExamined,
      efficient: true
    }
  }
}

// 4. Query Time Analysis
db.orders.find({ customerId: "CUST_001" }).explain("executionStats")

// Compare execution time:
// - < 1ms: Excellent
// - 1-10ms: Good
// - 10-100ms: Acceptable
// - > 100ms: Needs optimization

// 5. Index Hit Ratio
function calculateIndexHitRatio() {
  const serverStatus = db.serverStatus()
  const indexCounters = serverStatus.indexCounters || serverStatus.metrics.queryExecutor

  const hits = indexCounters.hits
  const misses = indexCounters.misses
  const ratio = hits / (hits + misses)

  console.log(`Index hit ratio: ${(ratio * 100).toFixed(2)}%`)
  return ratio
}
```

### Index Usage Statistics

Track which indexes are being used in production.

```javascript
// Get index statistics
db.orders.aggregate([{ $indexStats: {} }])

// Output for each index:
{
  "name": "customerId_1_orderDate_-1",
  "key": { "customerId": 1, "orderDate": -1 },
  "host": "mongodb-server:27017",
  "accesses": {
    "ops": 125847,         // Number of times used
    "since": ISODate("2025-11-01T00:00:00Z")  // Reset time
  },
  "spec": {
    "v": 2,
    "key": { "customerId": 1, "orderDate": -1 },
    "name": "customerId_1_orderDate_-1"
  }
}

// Find unused indexes
function findUnusedIndexes(collection) {
  const indexStats = collection.aggregate([{ $indexStats: {} }]).toArray()

  const unused = indexStats.filter(stat =>
    stat.name !== "_id_" &&  // Skip default _id index
    stat.accesses.ops === 0
  )

  if (unused.length > 0) {
    console.log("Unused indexes found:")
    unused.forEach(idx => {
      console.log(`  - ${idx.name}: ${idx.accesses.ops} accesses`)
    })
  }

  return unused
}

findUnusedIndexes(db.orders)

// Find rarely used indexes
function findRarelyUsedIndexes(collection, threshold = 100) {
  const indexStats = collection.aggregate([{ $indexStats: {} }]).toArray()

  // Calculate time period
  const now = new Date()
  const oldest = indexStats.reduce((min, stat) =>
    stat.accesses.since < min ? stat.accesses.since : min,
    now
  )
  const daysSince = (now - oldest) / (1000 * 60 * 60 * 24)

  const rare = indexStats.filter(stat => {
    if (stat.name === "_id_") return false

    const opsPerDay = stat.accesses.ops / daysSince
    return opsPerDay < threshold
  }).map(stat => ({
    name: stat.name,
    totalOps: stat.accesses.ops,
    opsPerDay: (stat.accesses.ops / daysSince).toFixed(2)
  }))

  console.log(`Rarely used indexes (< ${threshold} ops/day):`)
  rare.forEach(idx => {
    console.log(`  - ${idx.name}: ${idx.opsPerDay} ops/day (total: ${idx.totalOps})`)
  })

  return rare
}
```

### Identifying Unused Indexes

Remove indexes that aren't providing value.

```javascript
// Comprehensive index analysis
function analyzeAllIndexes(collection) {
  const indexes = collection.getIndexes()
  const indexStats = collection.aggregate([{ $indexStats: {} }]).toArray()

  const analysis = indexes.map(index => {
    const stats = indexStats.find(s => s.name === index.name)

    return {
      name: index.name,
      keys: index.key,
      size: index.size || 0,
      usageCount: stats?.accesses.ops || 0,
      since: stats?.accesses.since,
      unique: index.unique || false,
      sparse: index.sparse || false,
      partial: !!index.partialFilterExpression
    }
  })

  // Sort by usage (least used first)
  analysis.sort((a, b) => a.usageCount - b.usageCount)

  console.log("\nIndex Analysis:")
  console.log("=" .repeat(80))

  analysis.forEach(idx => {
    if (idx.name === "_id_") return  // Skip default index

    const status = idx.usageCount === 0 ? "⚠️  UNUSED" :
                   idx.usageCount < 100 ? "⚠️  RARELY USED" :
                   "✓ ACTIVE"

    console.log(`${status} ${idx.name}`)
    console.log(`  Keys: ${JSON.stringify(idx.keys)}`)
    console.log(`  Usage: ${idx.usageCount} operations`)
    console.log(`  Properties: ${idx.unique ? 'unique ' : ''}${idx.sparse ? 'sparse ' : ''}${idx.partial ? 'partial' : ''}`)
    console.log()
  })

  return analysis
}

analyzeAllIndexes(db.orders)

// Drop unused index
db.orders.dropIndex("rarely_used_index_name")

// Verify index was dropped
db.orders.getIndexes()
```

## 15.2 Covered Queries and Projections

### Index-Only Queries

Serve queries entirely from index without fetching documents.

```javascript
// Create covering index
db.orders.createIndex({
  customerId: 1,
  orderDate: -1,
  status: 1,
  total: 1
})

// Covered query - all fields in index
db.orders.find(
  { customerId: "CUST_001" },
  { _id: 0, customerId: 1, orderDate: 1, status: 1, total: 1 }  // Exclude _id!
).sort({ orderDate: -1 })

// Check if covered
const plan = db.orders.find(
  { customerId: "CUST_001" },
  { _id: 0, customerId: 1, orderDate: 1, status: 1, total: 1 }
).explain("executionStats")

// Look for:
// - totalDocsExamined: 0 (no documents fetched!)
// - stage: "PROJECTION_COVERED" or "IXSCAN" only

// Not covered (includes _id or non-indexed field)
db.orders.find(
  { customerId: "CUST_001" },
  { customerId: 1, orderDate: 1, status: 1, total: 1 }  // _id included by default
)
// totalDocsExamined > 0 (must fetch documents)

// Covered aggregation
db.orders.aggregate([
  { $match: { customerId: "CUST_001" } },
  { $sort: { orderDate: -1 } },
  {
    $project: {
      _id: 0,
      customerId: 1,
      orderDate: 1,
      status: 1,
      total: 1
    }
  },
  { $limit: 10 }
])

// Verify with explain
db.orders.explain("executionStats").aggregate([...])
// Check: totalDocsExamined should be 0
```

### Projection Optimization

Optimize projections for performance.

```javascript
// ❌ POOR: Fetch entire document then project
db.orders.find(
  { customerId: "CUST_001" }
).project({
  orderDate: 1,
  total: 1
})

// Index: { customerId: 1 }
// Result: Fetches full documents, then projects
// totalDocsExamined: 100

// ✅ GOOD: Covered query
db.orders.find(
  { customerId: "CUST_001" },
  { _id: 0, customerId: 1, orderDate: 1, total: 1 }
)

// Index: { customerId: 1, orderDate: 1, total: 1 }
// Result: Served entirely from index
// totalDocsExamined: 0

// Projection with compound index
db.products.createIndex({
  category: 1,
  brand: 1,
  price: 1,
  name: 1
})

// Covered query
db.products.find(
  { category: "Electronics", brand: "Apple" },
  { _id: 0, category: 1, brand: 1, price: 1, name: 1 }
).sort({ price: 1 })

// Benefits:
// - No document fetch (faster)
// - Less memory usage
// - Reduced I/O
// - Better cache utilization

// Aggregation projection optimization
db.orders.aggregate([
  { $match: { customerId: "CUST_001" } },
  // Project early to reduce data size
  {
    $project: {
      orderDate: 1,
      total: 1,
      status: 1
      // Don't include items array if not needed
    }
  },
  { $sort: { orderDate: -1 } },
  { $limit: 10 }
])
```

### Return Key Optimization

Use hint() and returnKey for index-only results.

```javascript
// Force index usage and return only index keys
db.orders.find(
  { customerId: "CUST_001" }
).hint({ customerId: 1, orderDate: -1 })
 .returnKey()

// Returns only index key values:
/*
[
  { customerId: "CUST_001", orderDate: ISODate("2025-11-20") },
  { customerId: "CUST_001", orderDate: ISODate("2025-11-19") },
  { customerId: "CUST_001", orderDate: ISODate("2025-11-18") }
]
*/

// Useful for:
// - Checking index coverage
// - Debugging index usage
// - Getting unique key combinations

// Example: Find all unique customer-date combinations
db.orders.distinct("customerId")  // Uses index if available

// Or with aggregation:
db.orders.aggregate([
  {
    $group: {
      _id: {
        customerId: "$customerId",
        date: { $dateToString: { format: "%Y-%m-%d", date: "$orderDate" } }
      }
    }
  }
])

// Can be covered if index includes both fields
```

## 15.3 Wildcard Indexes

### When to Use Wildcard Indexes

Wildcard indexes support queries on unknown or variable fields.

```javascript
// Use case: Dynamic schema with unpredictable fields

// Documents with varying structure
db.products.insertMany([
  {
    _id: "PROD_1",
    name: "Laptop",
    specs: {
      cpu: "Intel i7",
      ram: "16GB",
      storage: "512GB SSD"
    }
  },
  {
    _id: "PROD_2",
    name: "Phone",
    specs: {
      camera: "12MP",
      battery: "4000mAh",
      display: "6.1 inch"
    }
  },
  {
    _id: "PROD_3",
    name: "Tablet",
    specs: {
      screen: "10.2 inch",
      weight: "1.2 lbs",
      connectivity: "WiFi + Cellular"
    }
  }
])

// Create wildcard index
db.products.createIndex({ "specs.$**": 1 })

// Now queries on any specs field use the index
db.products.find({ "specs.cpu": "Intel i7" })  // Uses index
db.products.find({ "specs.camera": "12MP" })   // Uses index
db.products.find({ "specs.weight": "1.2 lbs" }) // Uses index

// Check with explain
db.products.find({ "specs.battery": "4000mAh" })
  .explain("executionStats")
// Shows: stage: "IXSCAN", indexName: "specs.$**_1"

// When to use:
// ✓ Highly variable schema
// ✓ User-defined attributes
// ✓ JSON/BSON blobs with unpredictable structure
// ✓ Product catalogs with varying specs
// ✓ Log/event data with dynamic fields

// When NOT to use:
// ✗ Known query patterns (use specific indexes instead)
// ✗ High write volume (wildcard indexes are larger)
// ✗ Need covered queries (wildcards can't cover)
```

### Wildcard Projection

Control which paths are indexed.

```javascript
// Index all fields under specs
db.products.createIndex({ "specs.$**": 1 })

// Index all fields in document
db.products.createIndex({ "$**": 1 })

// Include specific paths
db.products.createIndex(
  { "$**": 1 },
  {
    wildcardProjection: {
      "specs.cpu": 1,
      "specs.ram": 1,
      "specs.storage": 1
    }
  }
)
// Only cpu, ram, storage are indexed

// Exclude specific paths
db.products.createIndex(
  { "$**": 1 },
  {
    wildcardProjection: {
      "internalMetadata": 0,
      "auditLog": 0
    }
  }
)
// All fields except internalMetadata and auditLog

// Combine with filters
db.products.createIndex(
  { "specs.$**": 1 },
  {
    wildcardProjection: {
      "specs.cpu": 1,
      "specs.ram": 1,
      "specs.gpu": 1
    }
  }
)

// Example: User attributes system
db.users.createIndex(
  { "customAttributes.$**": 1 }
)

db.users.insertOne({
  _id: "USER_1",
  email: "user@example.com",
  customAttributes: {
    company: "Acme Corp",
    department: "Engineering",
    location: "New York",
    customField1: "value1",
    customField2: "value2"
  }
})

// Any query on customAttributes uses index
db.users.find({ "customAttributes.department": "Engineering" })
db.users.find({ "customAttributes.location": "New York" })
```

### Performance Implications

Understand wildcard index trade-offs.

```javascript
// Wildcard index size
db.products.stats()

// Compare sizes:
const wildcardStats = db.runCommand({
  collStats: "products",
  indexDetails: true
}).indexSizes

console.log("Wildcard index size:", wildcardStats["$**_1"])
console.log("Specific index size:", wildcardStats["specs.cpu_1"])

// Wildcard indexes are typically larger
// because they index all matching paths

// Write performance impact
// Benchmark: Insert 1000 documents

// Without wildcard index
const start1 = Date.now()
for (let i = 0; i < 1000; i++) {
  db.productsNoWildcard.insertOne({
    name: `Product ${i}`,
    specs: {
      field1: `value${i}`,
      field2: Math.random(),
      field3: new Date()
    }
  })
}
const time1 = Date.now() - start1
console.log(`Without wildcard: ${time1}ms`)

// With wildcard index
const start2 = Date.now()
for (let i = 0; i < 1000; i++) {
  db.productsWithWildcard.insertOne({
    name: `Product ${i}`,
    specs: {
      field1: `value${i}`,
      field2: Math.random(),
      field3: new Date()
    }
  })
}
const time2 = Date.now() - start2
console.log(`With wildcard: ${time2}ms`)

// Typically: Wildcard index inserts are slower
// Trade-off: Flexibility vs write performance
```

### Limitations and Considerations

Understand wildcard index restrictions.

```javascript
// Limitations:

// 1. Cannot create covered queries
db.products.find(
  { "specs.cpu": "Intel i7" },
  { _id: 0, "specs.cpu": 1, "specs.ram": 1 }
)
// Still fetches documents (can't be covered)

// 2. Cannot be used for sorting
db.products.find({ "specs.cpu": "Intel i7" })
  .sort({ "specs.ram": 1 })
// May not use wildcard index for sort

// 3. Cannot combine with compound indexes
// ❌ Invalid:
db.products.createIndex({ category: 1, "specs.$**": 1 })

// ✓ Valid alternatives:
db.products.createIndex({ "specs.$**": 1 })
db.products.createIndex({ category: 1 })

// 4. Not used for $exists queries
db.products.find({ "specs.unknownField": { $exists: true } })
// Likely uses collection scan

// 5. Cannot use for $text search
// Use text index instead

// Best practices:
// - Use for truly variable schemas
// - Combine with specific indexes for known patterns
// - Monitor index size and write performance
// - Consider partial wildcard indexes with projection
```

## 15.4 Specialized Index Types

### Hashed Indexes for Sharding

Use hashed indexes for even shard key distribution.

```javascript
// Create hashed index
db.users.createIndex({ userId: "hashed" })

// Index structure (conceptual):
// { userId: "USER_12345" } -> hash: 1234567890
// { userId: "USER_12346" } -> hash: 9876543210

// Use for sharding
sh.shardCollection("app.users", { userId: "hashed" })

// Benefits:
// - Even distribution of data across shards
// - No hotspots from monotonically increasing keys
// - Good for random access patterns

// Limitations:
// - No range queries
// - Only equality matches

// Equality queries work
db.users.find({ userId: "USER_12345" })  // Uses hashed index

// Range queries don't use hashed index
db.users.find({ userId: { $gt: "USER_10000" } })  // Collection scan

// Compound hashed index (MongoDB 4.4+)
db.orders.createIndex({ customerId: "hashed", orderDate: 1 })

// Can shard on compound hashed key
sh.shardCollection("ecommerce.orders", {
  customerId: "hashed",
  orderDate: 1
})

// Queries:
db.orders.find({
  customerId: "CUST_123",
  orderDate: { $gte: ISODate("2025-11-01") }
})
// Uses hashed index for customerId, range for orderDate
```

### 2dsphere for Geospatial Queries

Index and query location data.

```javascript
// Create 2dsphere index
db.places.createIndex({ location: "2dsphere" })

// Insert location data (GeoJSON format)
db.places.insertMany([
  {
    name: "Central Park",
    location: {
      type: "Point",
      coordinates: [-73.968285, 40.785091]  // [longitude, latitude]
    }
  },
  {
    name: "Times Square",
    location: {
      type: "Point",
      coordinates: [-73.985130, 40.758896]
    }
  },
  {
    name: "Brooklyn Bridge Park",
    location: {
      type: "Polygon",
      coordinates: [[
        [-73.996864, 40.702802],
        [-73.996322, 40.703991],
        [-73.994885, 40.703474],
        [-73.995427, 40.702285],
        [-73.996864, 40.702802]
      ]]
    }
  }
])

// Find places near a point
db.places.find({
  location: {
    $near: {
      $geometry: {
        type: "Point",
        coordinates: [-73.9857, 40.7484]  // Near Times Square
      },
      $maxDistance: 1000  // 1000 meters
    }
  }
})

// Find places within a polygon
db.places.find({
  location: {
    $geoWithin: {
      $geometry: {
        type: "Polygon",
        coordinates: [[
          [-74.0, 40.7],
          [-73.9, 40.7],
          [-73.9, 40.8],
          [-74.0, 40.8],
          [-74.0, 40.7]
        ]]
      }
    }
  }
})

// Find places that intersect
db.places.find({
  location: {
    $geoIntersects: {
      $geometry: {
        type: "LineString",
        coordinates: [
          [-73.9857, 40.7484],
          [-73.968285, 40.785091]
        ]
      }
    }
  }
})

// Compound geospatial index
db.places.createIndex({ category: 1, location: "2dsphere" })

// Query with filter
db.places.find({
  category: "restaurant",
  location: {
    $near: {
      $geometry: { type: "Point", coordinates: [-73.9857, 40.7484] },
      $maxDistance: 500
    }
  }
})
```

### Text Indexes with Weights

Implement full-text search with relevance ranking.

```javascript
// Create text index with weights
db.articles.createIndex(
  {
    title: "text",
    body: "text",
    tags: "text"
  },
  {
    weights: {
      title: 10,    // Title matches most important
      tags: 5,      // Tags moderately important
      body: 1       // Body least important
    },
    name: "article_text_index"
  }
)

// Insert articles
db.articles.insertMany([
  {
    title: "Getting Started with MongoDB",
    body: "MongoDB is a document database that provides high performance...",
    tags: ["mongodb", "database", "tutorial"],
    author: "Jane Smith"
  },
  {
    title: "Advanced MongoDB Indexing",
    body: "Learn about compound indexes, text indexes, and geospatial indexes...",
    tags: ["mongodb", "indexing", "performance"],
    author: "John Doe"
  }
])

// Text search
db.articles.find({
  $text: { $search: "mongodb indexing" }
})

// With score projection
db.articles.find(
  { $text: { $search: "mongodb indexing" } },
  { score: { $meta: "textScore" } }
).sort({ score: { $meta: "textScore" } })

// Output (sorted by relevance):
/*
[
  {
    title: "Advanced MongoDB Indexing",  // Higher score (title + tags match)
    score: 15.5,
    ...
  },
  {
    title: "Getting Started with MongoDB",  // Lower score (only tags match)
    score: 5.2,
    ...
  }
]
*/

// Phrase search
db.articles.find({
  $text: { $search: "\"document database\"" }  // Exact phrase
})

// Negative terms
db.articles.find({
  $text: { $search: "mongodb -indexing" }  // MongoDB but not indexing
})

// Language-specific text index
db.articles.createIndex(
  { title: "text", body: "text" },
  { default_language: "spanish" }
)

// Multiple languages in same collection
db.articles.insertOne({
  title: "Introducción a MongoDB",
  body: "MongoDB es una base de datos de documentos...",
  language: "spanish"
})

db.articles.find({
  $text: { $search: "base datos", $language: "spanish" }
})
```

### Collation Indexes

Create case-insensitive and locale-aware indexes.

```javascript
// Create case-insensitive index
db.users.createIndex(
  { email: 1 },
  { collation: { locale: "en", strength: 2 } }
)
// strength: 2 means case-insensitive

// Case-insensitive queries
db.users.find(
  { email: "USER@EXAMPLE.COM" },
  { collation: { locale: "en", strength: 2 } }
)
// Matches: user@example.com, USER@EXAMPLE.COM, User@Example.com

// Create collection with default collation
db.createCollection("users", {
  collation: { locale: "en", strength: 2 }
})

// All queries on this collection are case-insensitive by default
db.users.find({ email: "USER@EXAMPLE.COM" })
// No need to specify collation in query

// Locale-specific sorting
db.names.createIndex(
  { lastName: 1 },
  { collation: { locale: "de" } }  // German collation
)

// German sort order (ä, ö, ü handled correctly)
db.names.find().sort({ lastName: 1 }).collation({ locale: "de" })

// Numeric collation
db.products.createIndex(
  { sku: 1 },
  { collation: { locale: "en", numericOrdering: true } }
)

// SKUs sorted numerically: SKU_1, SKU_2, SKU_10, SKU_20
// Instead of alphabetically: SKU_1, SKU_10, SKU_2, SKU_20

// Case-insensitive unique index
db.users.createIndex(
  { username: 1 },
  {
    unique: true,
    collation: { locale: "en", strength: 2 }
  }
)

// Prevents duplicates:
db.users.insertOne({ username: "john" })  // OK
db.users.insertOne({ username: "JOHN" })  // Error: duplicate key

// Collation strength levels:
// 1: Primary (base characters only, ignores case and accents)
// 2: Secondary (base characters and accents, ignores case)
// 3: Tertiary (base characters, accents, and case)
```

## 15.5 Index Build Strategies

### Rolling Index Builds

Build indexes without downtime in replica sets.

```javascript
// Strategy: Build index on secondaries first, then primary

// Step 1: Build on one secondary
// Connect to secondary-1
db.orders.createIndex(
  { customerId: 1, orderDate: -1 },
  { background: true }  // Deprecated in MongoDB 4.2+, but concept remains
)

// Step 2: Wait for completion, verify
db.orders.getIndexes()

// Step 3: Build on other secondaries
// Connect to secondary-2
db.orders.createIndex({ customerId: 1, orderDate: -1 })

// Step 4: Step down primary
rs.stepDown(60)  // Step down for 60 seconds

// Step 5: Build on old primary (now secondary)
// Wait for election, then connect to old primary
db.orders.createIndex({ customerId: 1, orderDate: -1 })

// Alternative: Use rolling restart method

// Step 1: Stop secondary-1
// Step 2: Start secondary-1 with --noIndexBuildRetry
// Step 3: Build index
// Step 4: Restart normally
// Step 5: Repeat for other members

// Automation script (simplified)
async function rollingIndexBuild(indexSpec, options = {}) {
  const members = rs.conf().members

  // Build on secondaries first
  const secondaries = members.filter(m => m.priority < 1 || !m.votes)

  for (const member of secondaries) {
    console.log(`Building index on ${member.host}`)
    const conn = new Mongo(member.host)
    await conn.getDB(dbName).getCollection(collName)
      .createIndex(indexSpec, options)
    console.log(`Completed on ${member.host}`)
  }

  // Step down primary
  console.log("Stepping down primary...")
  rs.stepDown(120)

  // Wait for new primary election
  await sleep(10000)

  // Build on old primary
  const oldPrimary = getPreviousPrimary()
  console.log(`Building index on ${oldPrimary}`)
  const conn = new Mongo(oldPrimary)
  await conn.getDB(dbName).getCollection(collName)
    .createIndex(indexSpec, options)

  console.log("Rolling index build complete!")
}
```

### Hybrid Index Builds (MongoDB 4.2+)

Modern index builds with improved locking.

```javascript
// MongoDB 4.2+ hybrid index build
// - Takes an intent lock (doesn't block reads/writes)
// - Builds index in two phases
// - Brief exclusive lock only at start and end

// Simply create index (hybrid build is automatic)
db.orders.createIndex({ customerId: 1, orderDate: -1 })

// Monitor index build progress
db.currentOp({
  $or: [
    { op: "command", "command.createIndexes": { $exists: true } },
    { op: "none", "msg": /Index Build/ }
  ]
})

// Output:
{
  "opid": 12345,
  "op": "command",
  "command": {
    "createIndexes": "orders",
    "indexes": [
      {
        "key": { "customerId": 1, "orderDate": -1 },
        "name": "customerId_1_orderDate_-1"
      }
    ]
  },
  "msg": "Index Build: scanning collection",
  "progress": {
    "done": 450000,
    "total": 1000000
  },
  "numYields": 1234,
  "locks": {},
  "waitingForLock": false
}

// Check build status
db.adminCommand({
  currentOp: true,
  $or: [
    { op: "command", "command.createIndexes": { $exists: true } }
  ]
})

// Kill long-running index build if needed
db.killOp(12345)

// Build multiple indexes in one command (more efficient)
db.orders.createIndexes([
  { customerId: 1 },
  { orderDate: -1 },
  { customerId: 1, orderDate: -1 },
  { status: 1, orderDate: -1 }
])

// Benefits:
// - Single collection scan for multiple indexes
// - Reduced overall build time
// - Less resource usage
```

### Index Build Performance Tuning

Optimize index build speed and resource usage.

```javascript
// Configuration for faster index builds

// 1. Increase indexBuildRetry parameter
db.adminCommand({
  setParameter: 1,
  maxIndexBuildMemoryUsageMegabytes: 500  // Default: 500MB
})

// 2. Build during off-peak hours
// Schedule index builds during low traffic

// 3. Use parallel index builds
// MongoDB builds multiple indexes in parallel automatically

// 4. Monitor resource usage
db.serverStatus().indexBuilds

// 5. Increase available resources temporarily
// - Add more RAM
// - Ensure sufficient disk I/O
// - Reduce other workload

// Estimate index build time
function estimateIndexBuildTime(collection) {
  const count = collection.countDocuments()
  const sampleSize = 10000

  const start = Date.now()

  // Build index on sample
  const tempColl = db.getCollection(`${collection.getName()}_sample`)

  collection.aggregate([
    { $sample: { size: sampleSize } },
    { $out: tempColl.getName() }
  ])

  tempColl.createIndex({ customerId: 1, orderDate: -1 })

  const sampleTime = Date.now() - start

  tempColl.drop()

  // Estimate total time
  const estimatedTime = (sampleTime / sampleSize) * count
  const minutes = Math.ceil(estimatedTime / 60000)

  console.log(`Estimated build time: ${minutes} minutes`)
  return minutes
}

// Batch index creation for new deployment
async function buildAllIndexes() {
  const indexes = [
    { collection: "orders", spec: { customerId: 1, orderDate: -1 } },
    { collection: "orders", spec: { status: 1 } },
    { collection: "products", spec: { category: 1, price: 1 } },
    { collection: "users", spec: { email: 1 }, options: { unique: true } }
  ]

  for (const idx of indexes) {
    console.log(`Building index on ${idx.collection}:`, idx.spec)
    const start = Date.now()

    await db.getCollection(idx.collection)
      .createIndex(idx.spec, idx.options || {})

    const duration = ((Date.now() - start) / 1000).toFixed(2)
    console.log(`Completed in ${duration}s`)
  }
}
```

### Minimizing Production Impact

Strategies for safe production index builds.

```javascript
// 1. Use rolling index builds (replica sets)
// 2. Build during maintenance windows
// 3. Monitor performance during build

// Performance monitoring during index build
function monitorIndexBuild(collection, indexName) {
  const interval = setInterval(() => {
    // Check operation performance
    const currentOps = db.currentOp({
      op: { $in: ["query", "command"] },
      secs_running: { $gt: 5 }
    })

    if (currentOps.inprog.length > 10) {
      console.log(`⚠️  ${currentOps.inprog.length} slow operations detected`)
    }

    // Check index build progress
    const buildOps = db.currentOp({
      "command.createIndexes": collection.getName()
    })

    if (buildOps.inprog.length > 0) {
      const progress = buildOps.inprog[0].progress
      if (progress) {
        const pct = ((progress.done / progress.total) * 100).toFixed(2)
        console.log(`Index build progress: ${pct}%`)
      }
    } else {
      console.log("Index build complete")
      clearInterval(interval)
    }

    // Check system resources
    const status = db.serverStatus()
    const memUsage = (status.mem.resident / status.mem.virtual * 100).toFixed(2)
    console.log(`Memory usage: ${memUsage}%`)

  }, 10000)  // Check every 10 seconds

  return interval
}

// Usage
const monitor = monitorIndexBuild(db.orders, "customerId_1_orderDate_-1")

// Build index
db.orders.createIndex({ customerId: 1, orderDate: -1 })

// 4. Test index build on staging first
// 5. Have rollback plan ready

// Rollback: Drop index if issues occur
db.orders.dropIndex("customerId_1_orderDate_-1")

// 6. Use index build commit quorum (MongoDB 4.4+)
db.orders.createIndex(
  { customerId: 1 },
  { commitQuorum: "majority" }  // Wait for majority to finish
)

// 7. Throttle application writes during build
// Implement rate limiting in application

// 8. Pre-split chunks in sharded clusters
// Before building index on large sharded collection
sh.splitAt("database.collection", { shardKey: value })
```

## Real-World Use Cases

### E-Commerce Index Strategy

```javascript
// Orders collection index strategy
db.orders.createIndexes([
  // Customer order history
  { customerId: 1, orderDate: -1 },

  // Order status tracking
  { status: 1, orderDate: -1 },

  // Payment processing
  { paymentStatus: 1, orderDate: 1 },

  // Shipping queries
  { shippingStatus: 1, estimatedDelivery: 1 },

  // Admin searches
  { orderNumber: 1 },

  // Date range queries
  { orderDate: -1 },

  // Covered query for dashboard
  { customerId: 1, orderDate: -1, status: 1, total: 1 }
])

// Products collection
db.products.createIndexes([
  // Category browsing
  { category: 1, subcategory: 1, price: 1 },

  // Search
  { name: "text", description: "text", tags: "text" },

  // Inventory management
  { sku: 1 },
  { barcode: 1 },

  // Price filtering
  { price: 1 },

  // Stock tracking
  { stockQuantity: 1 }
])
```

### Analytics Index Strategy

```javascript
// Time-series metrics collection
db.metrics.createIndexes([
  // Time-based queries
  { timestamp: -1 },

  // Metric filtering
  { metricName: 1, timestamp: -1 },

  // Multi-dimensional analysis
  { metricName: 1, dimension1: 1, dimension2: 1, timestamp: -1 },

  // Compound for common aggregations
  { metricName: 1, timestamp: -1, value: 1 }
])

// Event tracking
db.events.createIndexes([
  // User activity
  { userId: 1, timestamp: -1 },

  // Event type analysis
  { eventType: 1, timestamp: -1 },

  // Session tracking
  { sessionId: 1, timestamp: 1 },

  // Wildcard for dynamic properties
  { "properties.$**": 1 }
])
```

## Chapter Summary

Advanced indexing strategies are essential for MongoDB performance optimization:

1. **Performance Analysis**: Use explain() and $indexStats to understand and optimize index usage.

2. **Covered Queries**: Design indexes that serve queries entirely from the index without fetching documents.

3. **Wildcard Indexes**: Provide flexibility for variable schemas but understand their trade-offs.

4. **Specialized Indexes**: Use hashed indexes for sharding, 2dsphere for geospatial queries, text indexes for full-text search, and collation indexes for case-insensitive queries.

5. **Index Build Strategies**: Implement rolling builds and hybrid builds to minimize production impact.

6. **Index Maintenance**: Regularly analyze index usage, remove unused indexes, and optimize based on query patterns.

Remember: Every index improves read performance but adds write overhead. Balance index count with write performance requirements.

## Review Questions

1. **What metrics indicate poor index selectivity?**
   - High ratio of totalKeysExamined to nReturned

2. **What is required for a covered query?**
   - All queried and projected fields must be in the index, and _id must be excluded

3. **When should you use wildcard indexes?**
   - For truly variable schemas where query fields are unpredictable

4. **What is the purpose of hashed indexes?**
   - Even distribution of data for sharding and preventing hotspots

5. **How do you create a case-insensitive index?**
   - Use collation with strength: 2

6. **What is a hybrid index build?**
   - MongoDB 4.2+ feature that builds indexes with minimal locking

7. **How do you find unused indexes?**
   - Use $indexStats aggregation stage to check access counts

8. **What is the trade-off with wildcard indexes?**
   - Schema flexibility vs larger index size and slower writes

9. **How do text index weights work?**
   - Higher weights increase relevance scoring for matches in that field

10. **What is the benefit of building multiple indexes in one command?**
    - Single collection scan reduces overall build time

## Hands-On Exercises

1. Analyze query performance using explain() and optimize with indexes
2. Design and verify covered queries for common access patterns
3. Implement wildcard indexes for a dynamic attribute system
4. Create geospatial indexes and perform proximity searches
5. Build text search with weighted fields and relevance ranking
6. Perform rolling index build on a replica set
7. Identify and remove unused indexes from a collection
8. Design comprehensive index strategy for an e-commerce application

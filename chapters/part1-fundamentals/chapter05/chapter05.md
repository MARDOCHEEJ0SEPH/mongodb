# Chapter 5: Indexing Fundamentals

## Overview

Indexes are the single most important factor in MongoDB query performance. A well-designed index can transform a slow query that scans millions of documents into a lightning-fast operation that examines just a handful. Understanding how indexes work, when to use them, and how to design them effectively is essential for building performant MongoDB applications.

This chapter explores MongoDB's indexing architecture, the various types of indexes available, index properties that modify behavior, and best practices for index design and management. You'll learn to analyze index usage, identify missing indexes, and make informed decisions about index strategy.

## Learning Objectives

By the end of this chapter, you will be able to:

- Explain how B-tree indexes work and how MongoDB uses them
- Create and manage different types of indexes
- Apply index properties (unique, partial, sparse, TTL)
- Implement the ESR (Equality, Sort, Range) rule for compound indexes
- Analyze index usage and identify optimization opportunities
- Understand the trade-offs between query performance and write overhead
- Design effective indexing strategies for your applications

---

## 5.1 Index Concepts and Architecture

### B-tree Index Structure

MongoDB uses B-tree (balanced tree) data structures for most indexes:

**B-tree Characteristics:**

```
                    [50, 100]
                   /    |    \
                 /      |      \
        [10,25,40]  [60,75,90]  [110,125,140]
         / | | \     / | | \      / | | \
       ... document pointers ...
```

**How B-trees Work:**

1. **Balanced**: All leaf nodes are at the same depth
2. **Sorted**: Keys are stored in sorted order
3. **Efficient**: O(log n) time complexity for searches
4. **Range-friendly**: Sequential access for range queries

**Example Index Structure:**

```javascript
// Collection documents
{ _id: 1, username: "alice", age: 30 }
{ _id: 2, username: "bob", age: 25 }
{ _id: 3, username: "carol", age: 35 }

// Index on age field
// B-tree nodes (simplified):
// Root: [25, 30, 35]
//       / |  |  \
// Pointers to documents: _id:2, _id:1, _id:3

// Query: db.users.find({ age: 30 })
// 1. Traverse B-tree: Root -> find 30
// 2. Follow pointer to document _id: 1
// 3. Return document
```

### Index Storage and Memory Usage

**Index Storage:**

```javascript
// Check collection stats
db.products.stats()

{
  "ns": "mydb.products",
  "size": 10485760,        // Collection size
  "count": 10000,           // Document count
  "avgObjSize": 1024,       // Average document size
  "storageSize": 12582912,  // Total storage
  "totalIndexSize": 2097152, // Total index size
  "indexSizes": {
    "_id_": 524288,         // _id index size
    "category_1": 786432,   // category index size
    "price_1": 786432       // price index size
  }
}

// Index to data ratio
const ratio = stats.totalIndexSize / stats.size
print(`Index overhead: ${(ratio * 100).toFixed(1)}%`)

// Check index memory usage
db.serverStatus().indexCounters
```

**WiredTiger Cache:**

- Indexes and documents share WiredTiger cache
- Default: 50% of (RAM - 1GB) or 256MB
- Frequently accessed indexes stay in memory
- Working set should fit in cache for best performance

```javascript
// Monitor cache usage
db.serverStatus().wiredTiger.cache

{
  "bytes currently in the cache": 536870912,
  "bytes read into cache": 10737418240,
  "bytes written from cache": 5368709120,
  "pages evicted by application threads": 1000,
  "pages read into cache": 100000,
  "pages written from cache": 50000
}
```

### How MongoDB Uses Indexes

**Index Selection Process:**

```javascript
// MongoDB's query optimizer:
// 1. Identifies candidate indexes
// 2. Evaluates multiple query plans
// 3. Caches winning plan
// 4. Re-evaluates periodically

// Example: Multiple indexes available
db.products.createIndex({ category: 1 })
db.products.createIndex({ price: 1 })
db.products.createIndex({ category: 1, price: 1 })

// Query can use multiple indexes
db.products.find({
  category: "electronics",
  price: { $gte: 100, $lte: 500 }
})

// MongoDB evaluates:
// Plan 1: category_1 index
// Plan 2: price_1 index
// Plan 3: category_1_price_1 index (likely winner)

// Check chosen plan
db.products.find({
  category: "electronics",
  price: { $gte: 100, $lte: 500 }
}).explain("executionStats")
```

**Index-Only Queries (Covered Queries):**

```javascript
// Create compound index
db.products.createIndex({ category: 1, price: 1, name: 1 })

// Covered query (all fields in index)
db.products.find(
  { category: "electronics" },
  { price: 1, name: 1, _id: 0 }  // Exclude _id
).sort({ price: 1 })

// explain() shows:
// "totalDocsExamined": 0 (no documents fetched!)
// All data retrieved from index only

// Not covered (includes field not in index)
db.products.find(
  { category: "electronics" },
  { price: 1, name: 1, description: 1 }
)
// Must fetch documents for description field
```

### Index Intersection

MongoDB can use multiple indexes for a single query:

```javascript
// Two separate indexes
db.products.createIndex({ category: 1 })
db.products.createIndex({ price: 1 })

// Query uses both (index intersection)
db.products.find({
  category: "electronics",
  price: { $lt: 500 }
})

// explain() may show:
// "stage": "AND_SORTED" or "AND_HASH"
// Both indexes used, results combined

// When intersection happens:
// - No single index satisfies query
// - Multiple indexes available
// - Intersection is efficient

// Compound index usually better
db.products.createIndex({ category: 1, price: 1 })
// More efficient than intersection
```

---

## 5.2 Index Types

### Single Field Indexes

**Basic Single Field Index:**

```javascript
// Ascending index
db.users.createIndex({ username: 1 })

// Descending index
db.users.createIndex({ createdAt: -1 })

// Index on nested field
db.users.createIndex({ "profile.email": 1 })

// Index on array field (multikey index)
db.products.createIndex({ tags: 1 })

// Query usage
db.users.find({ username: "alice" })  // Uses username_1 index
db.users.find().sort({ createdAt: -1 }) // Uses createdAt_-1 index
```

**Direction Matters for Compound Queries:**

```javascript
// Single field: direction doesn't matter for single field
db.users.createIndex({ age: 1 })
db.users.find({ age: 30 })        // Uses index
db.users.find().sort({ age: 1 })  // Uses index
db.users.find().sort({ age: -1 }) // Uses index (reversed)

// Compound indexes: direction matters (covered later)
```

### Compound Indexes

Indexes on multiple fields:

```javascript
// Two-field compound index
db.products.createIndex({ category: 1, price: 1 })

// Three-field compound index
db.orders.createIndex({ customerId: 1, status: 1, orderDate: -1 })

// Index prefix usage
db.products.createIndex({ category: 1, price: 1, name: 1 })

// Can use index for:
db.products.find({ category: "electronics" })
// Uses: { category: 1 } prefix

db.products.find({ category: "electronics", price: { $lt: 500 } })
// Uses: { category: 1, price: 1 } prefix

db.products.find({ category: "electronics", price: { $lt: 500 } })
  .sort({ name: 1 })
// Uses: entire index

// Cannot efficiently use index for:
db.products.find({ price: { $lt: 500 } })
// Doesn't start with category (first field)

db.products.find({ name: "Widget" })
// Doesn't start with category

// Field order matters!
db.products.createIndex({ price: 1, category: 1 })
// Different from: { category: 1, price: 1 }
```

**Compound Index Direction:**

```javascript
// Create index
db.events.createIndex({ date: 1, priority: -1 })

// Supports these sorts:
db.events.find().sort({ date: 1, priority: -1 })  // ✓ Matches index
db.events.find().sort({ date: -1, priority: 1 })  // ✓ Reversed

// Does NOT support these efficiently:
db.events.find().sort({ date: 1, priority: 1 })   // ✗ Different direction
db.events.find().sort({ date: -1, priority: -1 }) // ✗ Different direction
```

### Multikey Indexes (Arrays)

Indexes on array fields:

```javascript
// Array field
db.products.insertOne({
  name: "MongoDB Book",
  tags: ["database", "nosql", "mongodb", "tutorial"]
})

// Create multikey index
db.products.createIndex({ tags: 1 })

// Queries that use multikey index
db.products.find({ tags: "mongodb" })
db.products.find({ tags: { $in: ["mongodb", "tutorial"] } })
db.products.find({ tags: { $all: ["mongodb", "database"] } })

// Multikey index on embedded documents
db.inventory.insertOne({
  item: "Widget",
  stock: [
    { warehouse: "A", quantity: 50 },
    { warehouse: "B", quantity: 30 }
  ]
})

db.inventory.createIndex({ "stock.warehouse": 1 })

db.inventory.find({ "stock.warehouse": "A" })

// Limitations: Cannot have two multikey fields
// ✗ ERROR: Cannot index parallel arrays
db.data.createIndex({ arrayField1: 1, arrayField2: 1 })

// ✓ OK: One multikey, one regular
db.data.createIndex({ arrayField: 1, regularField: 1 })
```

### Text Indexes

Full-text search indexes:

```javascript
// Create text index
db.articles.createIndex({ content: "text" })

// Multiple field text index
db.articles.createIndex({
  title: "text",
  content: "text",
  tags: "text"
})

// Weighted text index
db.articles.createIndex(
  { title: "text", content: "text" },
  {
    weights: {
      title: 10,
      content: 5
    },
    name: "ArticleTextIndex",
    default_language: "english"
  }
)

// Text search queries
db.articles.find({ $text: { $search: "mongodb database" } })

// Sort by relevance
db.articles.find(
  { $text: { $search: "mongodb" } },
  { score: { $meta: "textScore" } }
).sort({ score: { $meta: "textScore" } })

// Only one text index per collection
// To change: drop old, create new
db.articles.dropIndex("content_text")
db.articles.createIndex({ title: "text", content: "text" })
```

### Geospatial Indexes

**2dsphere Index (Spherical Geometry):**

```javascript
// Create 2dsphere index
db.places.createIndex({ location: "2dsphere" })

// Store GeoJSON
db.places.insertOne({
  name: "Coffee Shop",
  location: {
    type: "Point",
    coordinates: [-71.0589, 42.3601] // [longitude, latitude]
  }
})

// Store polygons
db.regions.insertOne({
  name: "Downtown",
  area: {
    type: "Polygon",
    coordinates: [[
      [-71.06, 42.36],
      [-71.05, 42.36],
      [-71.05, 42.37],
      [-71.06, 42.37],
      [-71.06, 42.36]
    ]]
  }
})

// Geospatial queries
// Find nearby
db.places.find({
  location: {
    $near: {
      $geometry: {
        type: "Point",
        coordinates: [-71.0589, 42.3601]
      },
      $maxDistance: 1000 // meters
    }
  }
})

// Find within radius
db.places.find({
  location: {
    $geoWithin: {
      $centerSphere: [[-71.0589, 42.3601], 5 / 6378.1] // 5km
    }
  }
})

// Find intersections
db.places.find({
  location: {
    $geoIntersects: {
      $geometry: {
        type: "Polygon",
        coordinates: [[[...]]]
      }
    }
  }
})
```

**2d Index (Flat Geometry):**

```javascript
// For legacy coordinate pairs
db.places.createIndex({ location: "2d" })

// Store as [x, y]
db.places.insertOne({
  name: "Store",
  location: [-71.0589, 42.3601]
})

// Queries
db.places.find({
  location: {
    $near: [-71.0589, 42.3601],
    $maxDistance: 0.1
  }
})

// Use 2dsphere for real-world coordinates
// Use 2d for flat maps, game coordinates, etc.
```

---

## 5.3 Index Properties

### Unique Indexes

Ensure field values are unique:

```javascript
// Create unique index
db.users.createIndex({ email: 1 }, { unique: true })

// Insert succeeds
db.users.insertOne({ email: "alice@example.com", name: "Alice" })

// Insert fails (duplicate)
db.users.insertOne({ email: "alice@example.com", name: "Alice2" })
// Error: E11000 duplicate key error

// Compound unique index
db.users.createIndex(
  { firstName: 1, lastName: 1 },
  { unique: true }
)

// Both fields together must be unique
db.users.insertOne({ firstName: "Alice", lastName: "Johnson" }) // ✓
db.users.insertOne({ firstName: "Alice", lastName: "Smith" })   // ✓
db.users.insertOne({ firstName: "Alice", lastName: "Johnson" }) // ✗

// Unique index with null
db.users.insertOne({ name: "Bob" }) // email: null
db.users.insertOne({ name: "Carol" }) // email: null
// ERROR: null is a value, duplicates not allowed

// Solution: Partial index (see below)
```

### Partial Indexes

Index only documents matching filter:

```javascript
// Index only active users
db.users.createIndex(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "active" }
  }
)

// Unique only among active users
db.users.insertOne({ email: "alice@example.com", status: "active" })
db.users.insertOne({ email: "alice@example.com", status: "deleted" }) // ✓
db.users.insertOne({ email: "alice@example.com", status: "active" })  // ✗

// Partial index examples
// Only index products in stock
db.products.createIndex(
  { sku: 1 },
  { partialFilterExpression: { quantity: { $gt: 0 } } }
)

// Only index recent orders
db.orders.createIndex(
  { customerId: 1 },
  {
    partialFilterExpression: {
      orderDate: { $gte: new Date("2024-01-01") }
    }
  }
)

// Complex partial filter
db.products.createIndex(
  { category: 1, price: 1 },
  {
    partialFilterExpression: {
      $and: [
        { price: { $exists: true } },
        { price: { $gt: 0 } },
        { status: "active" }
      ]
    }
  }
)

// Query must match filter to use index
db.products.find({
  category: "electronics",
  status: "active"
}) // Uses index

db.products.find({
  category: "electronics"
}) // Doesn't use partial index
```

### Sparse Indexes

Index only documents with the indexed field:

```javascript
// Sparse index
db.users.createIndex({ phone: 1 }, { sparse: true })

// Documents
db.users.insertOne({ name: "Alice", phone: "555-1234" })
db.users.insertOne({ name: "Bob" }) // No phone field

// Index only contains Alice's document
// Bob's document not in index

// Query with indexed field uses index
db.users.find({ phone: "555-1234" }) // Uses index

// Query without indexed field
db.users.find({ name: "Bob" }) // Full collection scan

// Sparse unique index (allows multiple nulls)
db.users.createIndex(
  { email: 1 },
  { unique: true, sparse: true }
)

db.users.insertOne({ name: "Alice", email: "alice@example.com" })
db.users.insertOne({ name: "Bob" })   // No email, not in index ✓
db.users.insertOne({ name: "Carol" }) // No email, not in index ✓
db.users.insertOne({ name: "Dan", email: "alice@example.com" }) // ✗

// Partial vs Sparse
// Sparse: Only indexes docs with field
// Partial: Only indexes docs matching filter
```

### TTL (Time-To-Live) Indexes

Automatically delete documents after time:

```javascript
// Delete after 24 hours
db.sessions.createIndex(
  { createdAt: 1 },
  { expireAfterSeconds: 86400 }
)

// Insert document
db.sessions.insertOne({
  sessionId: "abc123",
  userId: ObjectId("..."),
  createdAt: new Date()
})

// MongoDB automatically deletes after 24 hours

// Expire at specific time
db.logs.createIndex(
  { expireAt: 1 },
  { expireAfterSeconds: 0 }
)

db.logs.insertOne({
  message: "User logged in",
  expireAt: new Date(Date.now() + 3600000) // +1 hour
})

// Use cases
// - Session management
// - Temporary data
// - Log rotation
// - Cache invalidation

// TTL background task runs every 60 seconds
// Deletion may not be immediate

// Check TTL index
db.sessions.getIndexes()

// Modify expireAfterSeconds
db.runCommand({
  collMod: "sessions",
  index: {
    keyPattern: { createdAt: 1 },
    expireAfterSeconds: 172800 // 48 hours
  }
})
```

### Case-Insensitive Indexes

```javascript
// Collation for case-insensitive queries
db.users.createIndex(
  { username: 1 },
  { collation: { locale: "en", strength: 2 } }
)

// Case-insensitive queries
db.users.find(
  { username: "alice" },
  { collation: { locale: "en", strength: 2 } }
)
// Matches: "alice", "Alice", "ALICE"

// Default collection collation
db.createCollection("users", {
  collation: { locale: "en", strength: 2 }
})

// All queries use case-insensitive by default
db.users.find({ username: "alice" })

// Collation strengths:
// 1: Base characters only (a = A = á)
// 2: Accents ignored (a = A, but a ≠ á)
// 3: Case and accents matter (default)

// Language-specific collation
db.products.createIndex(
  { name: 1 },
  { collation: { locale: "es" } } // Spanish
)
```

---

## 5.4 Index Management

### Creating and Dropping Indexes

```javascript
// Create index
db.products.createIndex({ category: 1 })

// Create index with name
db.products.createIndex(
  { category: 1, price: 1 },
  { name: "category_price_idx" }
)

// Create multiple indexes
db.products.createIndexes([
  { category: 1 },
  { price: 1 },
  { "vendor.name": 1 }
])

// Drop index by name
db.products.dropIndex("category_1")

// Drop index by specification
db.products.dropIndex({ category: 1 })

// Drop all indexes (except _id)
db.products.dropIndexes()

// Drop specific indexes
db.products.dropIndexes([
  "category_1",
  "price_1"
])

// Check if index exists before creating
const indexes = db.products.getIndexes()
const hasIndex = indexes.some(idx => idx.name === "category_1")

if (!hasIndex) {
  db.products.createIndex({ category: 1 })
}
```

### Background vs Foreground Index Builds

```javascript
// Foreground index (default) - BLOCKING
db.products.createIndex({ category: 1 })
// - Faster build
// - Blocks all operations on collection
// - Use for development/maintenance windows

// Background index - NON-BLOCKING (legacy)
db.products.createIndex(
  { category: 1 },
  { background: true }
)
// - Slower build
// - Allows reads/writes during build
// - Use for production

// MongoDB 4.2+: Hybrid index builds
// - Optimized performance
// - Minimal blocking (only beginning and end)
// - Default behavior (background option ignored)

db.products.createIndex({ category: 1 })
// Automatically uses hybrid build

// Monitor index build progress
db.currentOp({
  $or: [
    { op: "command", "command.createIndexes": { $exists: true } },
    { op: "none", "msg": /^Index Build/ }
  ]
})

// Kill index build if needed
db.killOp(opId)
```

### Listing and Viewing Indexes

```javascript
// List all indexes
db.products.getIndexes()

// Output
[
  {
    "v": 2,
    "key": { "_id": 1 },
    "name": "_id_"
  },
  {
    "v": 2,
    "key": { "category": 1 },
    "name": "category_1"
  },
  {
    "v": 2,
    "key": { "category": 1, "price": 1 },
    "name": "category_price_idx"
  }
]

// List index names only
db.products.getIndexes().map(idx => idx.name)

// Get index statistics
db.products.aggregate([
  { $indexStats: {} }
])

// Output includes:
// - name: Index name
// - key: Index key pattern
// - host: Server hostname
// - accesses: Number of times index used
// - since: Statistics collection start time

// Find unused indexes
db.products.aggregate([
  { $indexStats: {} },
  {
    $match: {
      "accesses.ops": 0
    }
  }
])

// Index size
db.products.stats().indexSizes

// Total index size
db.products.stats().totalIndexSize
```

### Index Naming Conventions

```javascript
// Default naming: field1_direction_field2_direction
db.products.createIndex({ category: 1, price: -1 })
// Name: "category_1_price_-1"

// Custom naming (recommended for complex indexes)
db.products.createIndex(
  { category: 1, price: 1, name: 1 },
  { name: "cat_price_name_idx" }
)

// Naming best practices:
// 1. Descriptive names
db.orders.createIndex(
  { customerId: 1, status: 1, orderDate: -1 },
  { name: "customer_status_date_idx" }
)

// 2. Include purpose in name
db.products.createIndex(
  { category: 1, inStock: 1 },
  { name: "available_products_idx" }
)

// 3. Indicate special properties
db.users.createIndex(
  { email: 1 },
  {
    unique: true,
    name: "email_unique_idx"
  }
)

db.sessions.createIndex(
  { createdAt: 1 },
  {
    expireAfterSeconds: 3600,
    name: "session_ttl_idx"
  }
)

// 4. Keep names under 125 characters (MongoDB limit)

// Check index name length
const indexName = "very_long_index_name_that_might_exceed_limit"
if (indexName.length > 125) {
  print("Index name too long!")
}
```

---

## 5.5 Index Strategy and Best Practices

### ESR (Equality, Sort, Range) Rule

Design compound indexes following ESR order:

```javascript
// Query pattern
db.products.find({
  category: "electronics",     // Equality
  price: { $gte: 100, $lte: 500 } // Range
}).sort({ name: 1 })            // Sort

// ESR Rule: Equality, Sort, Range
// Optimal index:
db.products.createIndex({
  category: 1,  // E: Equality
  name: 1,      // S: Sort
  price: 1      // R: Range
})

// Why ESR?
// 1. Equality: Narrows to exact matches first
// 2. Sort: Enables index-sorted results
// 3. Range: Scans range within sorted results

// Example comparisons
// GOOD: ESR order
db.products.createIndex({ category: 1, name: 1, price: 1 })

// SUBOPTIMAL: Range before sort
db.products.createIndex({ category: 1, price: 1, name: 1 })
// Sort can't use index efficiently

// Multiple equality fields
db.orders.find({
  customerId: ObjectId("..."),  // Equality
  status: "shipped",            // Equality
  priority: { $gte: 5 }         // Range
}).sort({ orderDate: -1 })      // Sort

// ESR index:
db.orders.createIndex({
  customerId: 1,  // E
  status: 1,      // E
  orderDate: -1,  // S
  priority: 1     // R
})
```

### Index Selectivity

Selectivity = unique values / total documents

```javascript
// High selectivity (good for indexing)
db.users.distinct("email").length / db.users.count()
// Result: ~1.0 (each email unique)

// Low selectivity (poor for indexing)
db.users.distinct("gender").length / db.users.count()
// Result: ~0.00003 (only 2-3 values)

// Calculate selectivity
function calculateSelectivity(collection, field) {
  const distinctCount = db[collection].distinct(field).length
  const totalCount = db[collection].count()
  return distinctCount / totalCount
}

// Example results:
// email: 1.0 (excellent)
// username: 0.99 (excellent)
// zipCode: 0.02 (good)
// category: 0.001 (fair)
// gender: 0.00003 (poor)

// Indexing strategy:
// - High selectivity: Good standalone index
// - Low selectivity: Use in compound index
db.products.createIndex({ category: 1, sku: 1 })
// category (low selectivity) + sku (high selectivity)
```

### Covered Queries

Queries satisfied entirely by index:

```javascript
// Create covering index
db.products.createIndex({
  category: 1,
  price: 1,
  name: 1
})

// Covered query (all fields in index)
db.products.find(
  { category: "electronics" },
  {
    category: 1,
    price: 1,
    name: 1,
    _id: 0  // MUST exclude _id
  }
).sort({ price: 1 })

// Verify coverage
const explain = db.products.find(...).explain("executionStats")
print(explain.executionStats.totalDocsExamined) // Should be 0

// Not covered (fetches documents)
db.products.find(
  { category: "electronics" },
  {
    category: 1,
    price: 1,
    name: 1
    // _id: 1 (implicitly included)
  }
)

// _id always fetched unless explicitly excluded

// Benefits of covered queries:
// - No document fetching (faster)
// - Less memory usage
// - Better cache utilization
```

### Index Overhead and Write Performance

```javascript
// Index overhead on writes
// Each index requires:
// 1. Index entry insertion/update
// 2. B-tree rebalancing
// 3. Disk I/O

// Measure write performance
function benchmarkWrites() {
  const start = Date.now()

  for (let i = 0; i < 10000; i++) {
    db.test.insertOne({ value: i, data: "x".repeat(100) })
  }

  const duration = Date.now() - start
  print(`10,000 inserts: ${duration}ms`)
  return duration
}

// No indexes
db.test.drop()
benchmarkWrites() // ~500ms

// One index
db.test.createIndex({ value: 1 })
benchmarkWrites() // ~600ms (+20%)

// Five indexes
db.test.createIndexes([
  { value: 1 },
  { data: 1 },
  { value: 1, data: 1 },
  { value: -1 },
  { data: "text" }
])
benchmarkWrites() // ~1200ms (+140%)

// Index guidelines:
// - Only create needed indexes
// - Remove unused indexes
// - Monitor write performance
// - Consider partial indexes for large collections

// Find balance between read and write performance
```

### When NOT to Use Indexes

```javascript
// 1. Small collections (<1000 documents)
// Index overhead > benefit
db.smallCollection.count() // 100 documents
// Don't create multiple indexes

// 2. Low selectivity fields alone
db.users.createIndex({ status: 1 })
// Only 2-3 values (active, inactive, banned)
// Better: Use in compound index

// 3. Fields that change frequently
db.pageViews.createIndex({ count: 1 })
// count updated every page view
// High write overhead

// 4. Queries that return most documents
db.products.find({ inStock: true })
// Returns 95% of documents
// Collection scan may be faster

// 5. $where and JavaScript evaluation
db.products.find({
  $where: "this.price < this.cost * 1.5"
})
// Cannot use index efficiently

// 6. Negation queries
db.products.find({ category: { $ne: "electronics" } })
// Returns most documents, index not helpful

// 7. $nin with many values
db.products.find({
  category: { $nin: ["a", "b", "c", ... "z"] }
})
// Better to query positive match

// Better alternatives:
// - Restructure query
// - Use covered queries
// - Add selective filters
// - Use aggregation pipeline
```

---

## Chapter 5 Summary

In this chapter, you've mastered:

- **Index architecture**: B-tree structure, storage, and memory usage
- **Index types**: Single field, compound, multikey, text, geospatial
- **Index properties**: Unique, partial, sparse, TTL, collation
- **Index management**: Creating, dropping, background builds, naming
- **Index strategy**: ESR rule, selectivity, covered queries, overhead
- **Best practices**: When to index and when not to

### Key Takeaways

1. Indexes are essential for query performance on large collections
2. B-tree structure provides O(log n) lookup performance
3. Compound indexes support multiple query patterns
4. Use ESR rule (Equality, Sort, Range) for compound index design
5. High selectivity fields make better index candidates
6. Covered queries are the fastest (no document fetching)
7. Each index adds write overhead
8. Partial indexes reduce index size and overhead
9. TTL indexes automatically delete expired documents
10. Remove unused indexes to improve write performance

---

## What's Next?

Congratulations on completing Part 1: MongoDB Fundamentals! You now have a solid foundation in MongoDB's core concepts, data modeling, CRUD operations, querying, and indexing. In Part 2 (Chapters 6-10), you'll advance to intermediate topics including the Aggregation Framework, advanced data modeling patterns, transactions, replica sets, and security.

---

## Review Questions

1. How does a B-tree index improve query performance?
2. What is the difference between a single field and compound index?
3. When should you use the ESR rule for compound indexes?
4. What is a covered query and why is it beneficial?
5. How do multikey indexes work with array fields?
6. What is the difference between sparse and partial indexes?
7. How do TTL indexes work and what are their use cases?
8. What is index selectivity and why does it matter?
9. What are the trade-offs of having many indexes?
10. When should you NOT create an index?

---

## Hands-On Exercises

See the exercises directory for practical labs including:
- Creating and analyzing different index types
- Implementing the ESR rule for compound indexes
- Building covered queries for performance
- Using partial indexes to optimize storage
- Setting up TTL indexes for automatic deletion
- Identifying and removing unused indexes
- Benchmarking query performance with and without indexes
- Optimizing real-world query patterns

Continue to [Part 2: Intermediate MongoDB](../../part2-intermediate/chapter06/chapter06.md)

# Chapter 4: Querying and Filtering Data

## Overview

Querying is at the heart of any database interaction. MongoDB's query language is rich and expressive, enabling you to filter, search, and retrieve exactly the data you need. From simple equality checks to complex regex patterns, array matching, and full-text search, MongoDB provides powerful query operators that work seamlessly with its document model.

This chapter goes beyond basic queries to explore MongoDB's comprehensive set of query operators, advanced filtering techniques, text search capabilities, and query optimization strategies. Mastering these techniques will enable you to build efficient, sophisticated applications that leverage MongoDB's full querying power.

## Learning Objectives

By the end of this chapter, you will be able to:

- Apply comparison, logical, and element query operators effectively
- Query arrays and embedded documents with precision
- Use advanced query techniques including $expr and geospatial queries
- Implement full-text search with relevance scoring
- Analyze and optimize query performance using explain()
- Choose appropriate query patterns for your use cases
- Understand query execution and planning

---

## 4.1 Query Operators

### Comparison Operators

**$eq (Equal):**

```javascript
// Explicit equality
db.products.find({ price: { $eq: 19.99 } })

// Implicit equality (shorthand)
db.products.find({ price: 19.99 })

// Equality with null
db.users.find({ middleName: { $eq: null } })
// Matches: null, missing field

// Equality in embedded documents
db.products.find({ "inventory.quantity": { $eq: 0 } })
```

**$ne (Not Equal):**

```javascript
// Not equal
db.products.find({ status: { $ne: "discontinued" } })

// Excludes nulls and missing fields
db.users.find({ age: { $ne: null } })

// Not equal to value in array
db.products.find({ tags: { $ne: "outdated" } })
```

**$gt, $gte, $lt, $lte (Greater/Less Than):**

```javascript
// Greater than
db.products.find({ price: { $gt: 50 } })

// Greater than or equal
db.products.find({ price: { $gte: 50 } })

// Less than
db.products.find({ stock: { $lt: 10 } })

// Less than or equal
db.products.find({ stock: { $lte: 5 } })

// Range queries
db.products.find({
  price: { $gte: 10, $lte: 100 }
})

// Date ranges
db.orders.find({
  orderDate: {
    $gte: ISODate("2024-01-01"),
    $lt: ISODate("2024-02-01")
  }
})

// Multiple range conditions
db.products.find({
  price: { $gte: 10, $lte: 50 },
  rating: { $gte: 4.0 }
})
```

**$in and $nin (In/Not In Array):**

```javascript
// In array
db.products.find({
  category: { $in: ["electronics", "computers", "phones"] }
})

// Works with different types
db.users.find({
  status: { $in: ["active", "pending"] }
})

// In array with numbers
db.products.find({
  quantity: { $in: [0, 1, 2] }
})

// Not in array
db.products.find({
  status: { $nin: ["discontinued", "out-of-stock"] }
})

// In array with ObjectIds
db.posts.find({
  authorId: {
    $in: [
      ObjectId("507f1f77bcf86cd799439011"),
      ObjectId("507f1f77bcf86cd799439012")
    ]
  }
})

// Query optimization: $in with index
db.products.createIndex({ category: 1 })
db.products.find({ category: { $in: ["books", "magazines"] } })
```

### Logical Operators

**$and (Logical AND):**

```javascript
// Implicit AND (comma-separated)
db.products.find({
  category: "electronics",
  price: { $lt: 500 },
  inStock: true
})

// Explicit $and (when needed for same field)
db.inventory.find({
  $and: [
    { price: { $gt: 10 } },
    { price: { $lt: 100 } }
  ]
})

// Complex AND conditions
db.products.find({
  $and: [
    { $or: [{ category: "books" }, { category: "magazines" }] },
    { price: { $lt: 30 } },
    { inStock: true }
  ]
})

// AND with array conditions
db.products.find({
  $and: [
    { tags: "featured" },
    { tags: "new" }
  ]
})
```

**$or (Logical OR):**

```javascript
// Basic OR
db.products.find({
  $or: [
    { category: "electronics" },
    { category: "computers" }
  ]
})

// OR with different fields
db.users.find({
  $or: [
    { email: "alice@example.com" },
    { username: "alice" }
  ]
})

// OR with ranges
db.products.find({
  $or: [
    { price: { $lt: 10 } },
    { price: { $gt: 100 } }
  ]
})

// Complex OR with AND
db.products.find({
  $or: [
    {
      $and: [
        { category: "electronics" },
        { price: { $lt: 500 } }
      ]
    },
    {
      featured: true
    }
  ]
})
```

**$nor (Logical NOR):**

```javascript
// NOR - documents that fail all conditions
db.products.find({
  $nor: [
    { price: { $lt: 10 } },
    { discontinued: true },
    { outOfStock: true }
  ]
})
// Returns products: price >= 10, not discontinued, in stock

// NOR with OR
db.inventory.find({
  $nor: [
    { $or: [{ quantity: 0 }, { quantity: null }] },
    { discontinued: true }
  ]
})
```

**$not (Logical NOT):**

```javascript
// NOT with comparison
db.products.find({
  price: { $not: { $gte: 100 } }
})
// Equivalent to: { price: { $lt: 100 } }

// NOT with regex
db.users.find({
  email: { $not: /gmail\.com$/ }
})

// NOT with multiple conditions
db.products.find({
  tags: { $not: { $in: ["deprecated", "outdated"] } }
})

// Complex NOT
db.inventory.find({
  quantity: {
    $not: {
      $gte: 10,
      $lte: 100
    }
  }
})
```

### Element Operators

**$exists:**

```javascript
// Field exists
db.users.find({ middleName: { $exists: true } })

// Field does not exist
db.users.find({ middleName: { $exists: false } })

// Combine with other operators
db.products.find({
  discount: { $exists: true, $gt: 0 }
})

// Check nested field exists
db.users.find({
  "profile.bio": { $exists: true }
})

// Sparse data queries
db.products.find({
  "specs.warranty": { $exists: true }
})
```

**$type:**

```javascript
// Query by BSON type
db.users.find({ age: { $type: "number" } })

// Type by number (legacy)
db.users.find({ age: { $type: 16 } }) // Int32

// Common types:
// "double" (1), "string" (2), "object" (3), "array" (4)
// "binData" (5), "objectId" (7), "bool" (8), "date" (9)
// "null" (10), "int" (16), "long" (18), "decimal" (19)

// Multiple types
db.mixed.find({
  value: { $type: ["number", "string"] }
})

// Find documents with array field
db.products.find({ tags: { $type: "array" } })

// Find null vs missing
db.users.find({
  middleName: { $type: "null" }
}) // Only null values

db.users.find({
  middleName: { $exists: false }
}) // Missing field
```

### Evaluation Operators

**$regex (Regular Expression):**

```javascript
// Basic regex
db.users.find({ username: { $regex: /^alice/ } })

// Case-insensitive
db.users.find({
  username: { $regex: /alice/i }
})

// String format
db.users.find({
  email: { $regex: ".*@gmail\\.com$", $options: "i" }
})

// Options: i (case-insensitive), m (multiline), x (verbose), s (dotall)
db.products.find({
  description: {
    $regex: "mongodb.*database",
    $options: "is"
  }
})

// Find documents starting with
db.products.find({ sku: { $regex: /^WIDGET-/ } })

// Find documents containing
db.posts.find({ title: { $regex: /mongodb/i } })

// Find documents ending with
db.users.find({ email: { $regex: /@gmail\.com$/ } })

// Complex patterns
db.products.find({
  name: { $regex: /(laptop|notebook|computer)/i }
})

// Performance: Use index with prefix regex
db.products.createIndex({ sku: 1 })
db.products.find({ sku: { $regex: /^WIDGET-/ } }) // Uses index
db.products.find({ sku: { $regex: /WIDGET/ } })   // No index
```

**$text (Text Search):**

```javascript
// Create text index first
db.articles.createIndex({ title: "text", content: "text" })

// Basic text search
db.articles.find({ $text: { $search: "mongodb database" } })

// Exact phrase search
db.articles.find({
  $text: { $search: "\"document database\"" }
})

// Exclude terms
db.articles.find({
  $text: { $search: "mongodb -sql" }
})

// Text search with score
db.articles.find(
  { $text: { $search: "mongodb" } },
  { score: { $meta: "textScore" } }
).sort({ score: { $meta: "textScore" } })

// Case-sensitive search
db.articles.find({
  $text: { $search: "MongoDB", $caseSensitive: true }
})

// Diacritic-sensitive search
db.articles.find({
  $text: { $search: "café", $diacriticSensitive: true }
})
```

**$expr (Expression):**

```javascript
// Compare two fields
db.products.find({
  $expr: { $gt: ["$price", "$cost"] }
})

// Complex expressions
db.orders.find({
  $expr: {
    $gt: [
      { $multiply: ["$quantity", "$price"] },
      1000
    ]
  }
})

// Use aggregation operators in query
db.sales.find({
  $expr: {
    $eq: [
      { $month: "$saleDate" },
      { $month: new Date() }
    ]
  }
})

// Conditional logic
db.products.find({
  $expr: {
    $cond: {
      if: { $eq: ["$category", "electronics"] },
      then: { $gte: ["$price", 100] },
      else: { $gte: ["$price", 50] }
    }
  }
})

// String operations
db.users.find({
  $expr: {
    $eq: [
      { $toLower: "$email" },
      "alice@example.com"
    ]
  }
})
```

**$mod (Modulo):**

```javascript
// Find even numbers
db.numbers.find({ value: { $mod: [2, 0] } })

// Find odd numbers
db.numbers.find({ value: { $mod: [2, 1] } })

// Every 10th item
db.items.find({ itemNumber: { $mod: [10, 0] } })
```

---

## 4.2 Array Query Operators

### $all - All Elements Match

```javascript
// Array contains all specified values
db.products.find({
  tags: { $all: ["mongodb", "database"] }
})

// Order doesn't matter
db.products.find({
  tags: { $all: ["database", "mongodb", "nosql"] }
})

// Works with embedded documents
db.inventory.find({
  warehouses: {
    $all: [
      { $elemMatch: { location: "NY", quantity: { $gt: 10 } } },
      { $elemMatch: { location: "LA", quantity: { $gt: 5 } } }
    ]
  }
})
```

### $elemMatch - Element Match

```javascript
// Match array element with multiple conditions
db.students.find({
  scores: {
    $elemMatch: { type: "exam", score: { $gte: 90 } }
  }
})

// Without $elemMatch (matches different elements)
db.students.find({
  scores: { type: "exam", score: { $gte: 90 } }
})
// Could match: type from one element, score from another

// Complex elemMatch
db.inventory.find({
  items: {
    $elemMatch: {
      quantity: { $gt: 10, $lt: 100 },
      status: "available",
      warehouse: "NY"
    }
  }
})

// Nested array query
db.survey.find({
  results: {
    $elemMatch: {
      product: "xyz",
      scores: { $elemMatch: { $gte: 8, $lte: 10 } }
    }
  }
})

// elemMatch in projection
db.students.find(
  { scores: { $elemMatch: { type: "exam", score: { $gte: 90 } } } },
  { "scores.$": 1 }
)
```

### $size - Array Size

```javascript
// Exact array size
db.products.find({ tags: { $size: 3 } })

// Cannot use with ranges (use workaround)
// WRONG: db.products.find({ tags: { $size: { $gt: 3 } } })

// Workaround: Add array length field
db.products.updateMany(
  {},
  { $set: { tagCount: { $size: "$tags" } } }
)

db.products.find({ tagCount: { $gt: 3 } })

// Or use $expr
db.products.find({
  $expr: { $gt: [{ $size: "$tags" }, 3] }
})

// Find empty arrays
db.products.find({ tags: { $size: 0 } })
db.products.find({ tags: { $eq: [] } })

// Find documents with non-empty arrays
db.products.find({
  tags: { $exists: true, $not: { $size: 0 } }
})
```

### Querying Array Elements

```javascript
// Array contains value
db.products.find({ tags: "mongodb" })

// Array contains any of values
db.products.find({
  tags: { $in: ["mongodb", "database", "nosql"] }
})

// Query specific array position
db.products.find({ "tags.0": "featured" }) // First element

// Query nested arrays
db.matrix.find({ "data.0.0": 1 }) // First element of first array

// Array of scalars - range query
db.scores.find({
  results: { $gte: 80 }
}) // At least one element >= 80

// Array of embedded documents
db.orders.find({
  "items.sku": "WIDGET-001"
})

// Multiple conditions on array
db.products.find({
  $and: [
    { tags: "mongodb" },
    { tags: "tutorial" }
  ]
})
// Same as: { tags: { $all: ["mongodb", "tutorial"] } }

// Negation on arrays
db.products.find({
  tags: { $nin: ["deprecated", "outdated"] }
})
```

### Positional Operators

```javascript
// $ - Projects first matching element
db.students.find(
  { scores: { $gte: 90 } },
  { "scores.$": 1 }
)

// Update first matching element
db.students.updateOne(
  { _id: 1, scores: { $gte: 90 } },
  { $set: { "scores.$": 95 } }
)

// $[] - Projects/updates all elements
db.students.updateMany(
  {},
  { $inc: { "scores.$[]": 5 } }
)

// $[<identifier>] - Filtered positional
db.students.updateOne(
  { _id: 1 },
  { $set: { "scores.$[elem]": 100 } },
  { arrayFilters: [{ elem: { $gte: 95 } }] }
)

// Multiple array filters
db.students.updateMany(
  {},
  {
    $set: {
      "grades.$[grade].exam.$[score]": "pass"
    }
  },
  {
    arrayFilters: [
      { "grade.class": "math" },
      { "score": { $gte: 70 } }
    ]
  }
)
```

---

## 4.3 Advanced Query Techniques

### Nested Document Queries

```javascript
// Query nested field with dot notation
db.users.find({
  "profile.age": { $gte: 18 }
})

// Multiple nested fields
db.users.find({
  "profile.address.city": "Boston",
  "profile.address.state": "MA"
})

// Exact match of embedded document
db.users.find({
  profile: {
    firstName: "Alice",
    lastName: "Johnson"
  }
})
// Must match exactly (field order matters!)

// Better: Use dot notation
db.users.find({
  "profile.firstName": "Alice",
  "profile.lastName": "Johnson"
})

// Query nested arrays
db.blog.find({
  "comments.author": "Alice"
})

// Deep nesting
db.data.find({
  "level1.level2.level3.value": 42
})

// $elemMatch with nested documents
db.inventory.find({
  items: {
    $elemMatch: {
      "details.color": "red",
      "details.size": "large",
      quantity: { $gt: 5 }
    }
  }
})
```

### Dot Notation for Embedded Fields

```javascript
// Standard dot notation
db.products.find({
  "inventory.warehouse": "NY",
  "inventory.quantity": { $gt: 0 }
})

// Update nested fields
db.users.updateOne(
  { username: "alice" },
  {
    $set: {
      "profile.bio": "Updated bio",
      "settings.theme": "dark"
    }
  }
)

// Projection with dot notation
db.users.find(
  {},
  {
    "profile.firstName": 1,
    "profile.lastName": 1,
    "contact.email": 1
  }
)

// Array index with dot notation
db.products.find({
  "reviews.0.rating": 5
})

// Complex nested query
db.orders.find({
  "customer.address.coordinates.lat": { $gte: 40, $lte: 45 },
  "customer.address.coordinates.lng": { $gte: -75, $lte: -70 }
})
```

### $expr for Field Comparisons

```javascript
// Compare two fields
db.sales.find({
  $expr: { $gt: ["$revenue", "$target"] }
})

// Arithmetic operations
db.products.find({
  $expr: {
    $lt: ["$price", { $multiply: ["$cost", 1.5] }]
  }
})

// Date comparisons
db.events.find({
  $expr: {
    $gte: [
      "$endDate",
      { $add: ["$startDate", 86400000] } // +1 day in ms
    ]
  }
})

// String operations
db.users.find({
  $expr: {
    $eq: [
      { $substr: ["$email", 0, 5] },
      "admin"
    ]
  }
})

// Array operations
db.products.find({
  $expr: {
    $gt: [{ $size: "$tags" }, 5]
  }
})

// Conditional expressions
db.products.find({
  $expr: {
    $cond: {
      if: { $gte: ["$quantity", 100] },
      then: { $lte: ["$price", "$bulkPrice"] },
      else: { $lte: ["$price", "$retailPrice"] }
    }
  }
})

// Combine with regular operators
db.orders.find({
  status: "completed",
  $expr: {
    $gt: [
      { $subtract: ["$total", "$discount"] },
      1000
    ]
  }
})
```

### Geospatial Queries Introduction

```javascript
// Create 2dsphere index for geospatial queries
db.places.createIndex({ location: "2dsphere" })

// Store location as GeoJSON
db.places.insertOne({
  name: "Coffee Shop",
  location: {
    type: "Point",
    coordinates: [-71.0589, 42.3601] // [longitude, latitude]
  }
})

// $near - Find nearby locations
db.places.find({
  location: {
    $near: {
      $geometry: {
        type: "Point",
        coordinates: [-71.0589, 42.3601]
      },
      $maxDistance: 5000 // meters
    }
  }
})

// $geoWithin - Find within area
db.places.find({
  location: {
    $geoWithin: {
      $centerSphere: [
        [-71.0589, 42.3601],
        5 / 6378.1 // 5 km radius (Earth radius in km)
      ]
    }
  }
})

// $geoIntersects - Find intersections
db.places.find({
  location: {
    $geoIntersects: {
      $geometry: {
        type: "Polygon",
        coordinates: [[
          [-71.06, 42.36],
          [-71.05, 42.36],
          [-71.05, 42.37],
          [-71.06, 42.37],
          [-71.06, 42.36]
        ]]
      }
    }
  }
})

// Legacy coordinate pairs (2d index)
db.places.createIndex({ location: "2d" })
db.places.find({
  location: {
    $near: [-71.0589, 42.3601],
    $maxDistance: 0.1 // degrees
  }
})
```

---

## 4.4 Text Search

### Creating Text Indexes

```javascript
// Single field text index
db.articles.createIndex({ content: "text" })

// Multiple fields text index
db.articles.createIndex({
  title: "text",
  content: "text",
  tags: "text"
})

// Weighted text index (relevance)
db.articles.createIndex(
  {
    title: "text",
    content: "text"
  },
  {
    weights: {
      title: 10,
      content: 5
    },
    name: "ArticleTextIndex"
  }
)

// Only one text index per collection
// Drop existing before creating new
db.articles.dropIndex("content_text")

// Compound index with text
db.articles.createIndex({
  category: 1,
  content: "text"
})
```

### Text Search Queries

```javascript
// Basic text search
db.articles.find({
  $text: { $search: "mongodb database" }
})
// Searches for "mongodb" OR "database"

// Phrase search (exact match)
db.articles.find({
  $text: { $search: "\"document database\"" }
})

// Multiple phrases
db.articles.find({
  $text: { $search: "\"document database\" \"nosql\"" }
})

// Negation (exclude terms)
db.articles.find({
  $text: { $search: "mongodb -relational -sql" }
})

// Combine terms and negation
db.articles.find({
  $text: { $search: "\"mongodb\" database -sql" }
})

// Text search with other criteria
db.articles.find({
  $text: { $search: "mongodb" },
  category: "tutorial",
  publishedDate: { $gte: ISODate("2024-01-01") }
})

// Case-sensitive search
db.articles.find({
  $text: { $search: "MongoDB", $caseSensitive: true }
})

// Language-specific search
db.articles.find({
  $text: { $search: "base de données", $language: "french" }
})
```

### Text Search Scoring and Relevance

```javascript
// Get text score
db.articles.find(
  { $text: { $search: "mongodb database" } },
  { score: { $meta: "textScore" } }
)

// Sort by relevance
db.articles.find(
  { $text: { $search: "mongodb" } },
  { score: { $meta: "textScore" } }
).sort({ score: { $meta: "textScore" } })

// Filter by minimum score
db.articles.find(
  {
    $text: { $search: "mongodb" },
    score: { $meta: "textScore" }
  },
  { score: { $meta: "textScore" } }
).find({ score: { $gte: 1.0 } })

// Combine scoring with other sorts
db.articles.find(
  { $text: { $search: "mongodb" } },
  { score: { $meta: "textScore" } }
).sort({
  score: { $meta: "textScore" },
  publishedDate: -1
})

// Project score for debugging
db.articles.find(
  { $text: { $search: "mongodb database" } },
  {
    title: 1,
    score: { $meta: "textScore" }
  }
).sort({ score: { $meta: "textScore" } })
```

### Language Support and Stemming

```javascript
// Default language: English
db.articles.createIndex(
  { content: "text" },
  { default_language: "english" }
)

// Supported languages:
// danish, dutch, english, finnish, french, german, hungarian,
// italian, norwegian, portuguese, romanian, russian, spanish,
// swedish, turkish, arabic, persian, urdu, simplified chinese

// Spanish text index
db.articulos.createIndex(
  { contenido: "text" },
  { default_language: "spanish" }
)

// Per-document language
db.articles.insertOne({
  title: "MongoDB Guide",
  content: "MongoDB is a document database...",
  language: "english"
})

db.articles.insertOne({
  title: "Guide MongoDB",
  content: "MongoDB est une base de données...",
  language: "french"
})

// Text index with language field
db.articles.createIndex(
  { content: "text" },
  { language_override: "language" }
)

// Search respects document language
db.articles.find({
  $text: { $search: "database" }
})

// Stemming examples (English)
// Search "run" matches: run, running, runs, ran
db.articles.find({
  $text: { $search: "run" }
})

// None language (no stemming)
db.code.createIndex(
  { content: "text" },
  { default_language: "none" }
)
```

---

## 4.5 Query Optimization Basics

### Understanding Query Execution

```javascript
// Query execution stages:
// 1. Query parsing
// 2. Query planning (choose index)
// 3. Query execution
// 4. Return results

// Simple query execution
db.products.find({ category: "electronics" })
// 1. Parses query
// 2. Chooses index on category (if exists)
// 3. Scans index or collection
// 4. Returns matching documents

// Execution with sort
db.products.find({ category: "electronics" }).sort({ price: 1 })
// May use: IXSCAN (index scan) + FETCH
// Or: COLLSCAN (collection scan) + SORT

// Covered query (best case)
db.products.find(
  { category: "electronics" },
  { category: 1, price: 1, _id: 0 }
).sort({ price: 1 })
// If index exists on { category: 1, price: 1 }
// Uses: IXSCAN only (no FETCH needed)
```

### explain() Method Usage

```javascript
// Query plan (no execution)
db.products.find({ category: "electronics" }).explain()

// Execution statistics
db.products.find({ category: "electronics" }).explain("executionStats")

// All plans considered
db.products.find({ category: "electronics" }).explain("allPlansExecution")

// Example output
{
  "queryPlanner": {
    "winningPlan": {
      "stage": "FETCH",
      "inputStage": {
        "stage": "IXSCAN",
        "keyPattern": { "category": 1 },
        "indexName": "category_1"
      }
    }
  },
  "executionStats": {
    "executionSuccess": true,
    "nReturned": 150,
    "executionTimeMillis": 5,
    "totalKeysExamined": 150,
    "totalDocsExamined": 150
  }
}

// Analyze specific query
const explain = db.products
  .find({ price: { $gte: 100, $lte: 500 } })
  .sort({ price: 1 })
  .explain("executionStats")

print("Documents returned:", explain.executionStats.nReturned)
print("Documents examined:", explain.executionStats.totalDocsExamined)
print("Time:", explain.executionStats.executionTimeMillis, "ms")

// Check if index used
function usesIndex(explainResult) {
  return explainResult.queryPlanner.winningPlan.inputStage &&
         explainResult.queryPlanner.winningPlan.inputStage.stage === "IXSCAN"
}
```

### Query Planning and Execution Stats

```javascript
// Key metrics to monitor:

// 1. Execution time
db.products.find({ category: "electronics" })
  .explain("executionStats").executionStats.executionTimeMillis

// 2. Documents examined vs returned
const stats = db.products.find({ status: "active" })
  .explain("executionStats").executionStats

const efficiency = stats.nReturned / stats.totalDocsExamined
print(`Efficiency: ${(efficiency * 100).toFixed(2)}%`)

// 3. Index usage
// IXSCAN = Index scan (good)
// COLLSCAN = Collection scan (bad for large collections)

// 4. Sort in memory
// "memoryLimitExceeded": false (good)
// "memoryLimitExceeded": true (bad - needs index)

// 5. Rejected plans
const allPlans = db.products.find({ category: "electronics" })
  .explain("allPlansExecution")

print("Rejected plans:", allPlans.queryPlanner.rejectedPlans.length)

// Example: Good query
db.products.createIndex({ category: 1, price: 1 })
db.products.find({ category: "electronics" })
  .sort({ price: 1 })
  .explain("executionStats")
// executionTimeMillis: 2
// totalKeysExamined: 100
// totalDocsExamined: 100
// stage: IXSCAN

// Example: Bad query (needs index)
db.products.find({ description: /mongodb/i })
  .explain("executionStats")
// executionTimeMillis: 150
// totalKeysExamined: 0
// totalDocsExamined: 10000
// stage: COLLSCAN
```

### Identifying Slow Queries

```javascript
// Enable profiling
db.setProfilingLevel(2) // 0=off, 1=slow only, 2=all

// Set slow query threshold (100ms)
db.setProfilingLevel(1, { slowms: 100 })

// View slow queries
db.system.profile.find().sort({ ts: -1 }).limit(10).pretty()

// Find slowest queries
db.system.profile.find()
  .sort({ millis: -1 })
  .limit(5)
  .forEach(doc => {
    print(`${doc.millis}ms: ${JSON.stringify(doc.command)}`)
  })

// Analyze query patterns
db.system.profile.aggregate([
  { $group: {
    _id: "$command.filter",
    count: { $sum: 1 },
    avgTime: { $avg: "$millis" },
    maxTime: { $max: "$millis" }
  }},
  { $sort: { avgTime: -1 } },
  { $limit: 10 }
])

// Current operations
db.currentOp({
  "active": true,
  "secs_running": { $gte: 3 }
})

// Kill slow operation
db.killOp(opId)

// Index recommendations
db.products.find({ category: "electronics", price: { $gte: 100 } })
  .explain("executionStats")

// If COLLSCAN, create index:
db.products.createIndex({ category: 1, price: 1 })

// Disable profiling (production)
db.setProfilingLevel(0)
```

---

## Chapter 4 Summary

In this chapter, you've mastered:

- **Comparison operators**: $eq, $ne, $gt, $gte, $lt, $lte, $in, $nin
- **Logical operators**: $and, $or, $not, $nor for complex conditions
- **Element operators**: $exists and $type for field-level queries
- **Evaluation operators**: $regex, $text, $expr, $mod for advanced filtering
- **Array operators**: $all, $elemMatch, $size for array querying
- **Advanced techniques**: Nested documents, dot notation, field comparisons
- **Text search**: Full-text search with relevance scoring and language support
- **Query optimization**: Using explain() to analyze and improve queries

### Key Takeaways

1. Use comparison operators for range queries and filtering
2. Logical operators enable complex query conditions
3. $elemMatch ensures all conditions apply to same array element
4. Dot notation provides access to nested fields
5. $expr enables field-to-field comparisons and calculations
6. Text search provides powerful full-text search capabilities
7. Always use explain() to understand query performance
8. Index usage is critical for query performance
9. Monitor totalDocsExamined vs nReturned for efficiency
10. Avoid COLLSCAN on large collections

---

## What's Next?

In Chapter 5, we'll dive deep into indexing fundamentals - the key to query performance. You'll learn about index types, properties, management strategies, and best practices for designing optimal indexes.

---

## Review Questions

1. What is the difference between $and (implicit) and $and (explicit)?
2. When should you use $elemMatch instead of simple array queries?
3. How does $expr differ from regular query operators?
4. What is the purpose of text search scoring?
5. How do you create a text index on multiple fields with different weights?
6. What does the explain() method tell you about query performance?
7. What is the difference between IXSCAN and COLLSCAN?
8. How do you identify slow queries in production?
9. What is a covered query and why is it beneficial?
10. When should you use geospatial queries?

---

## Hands-On Exercises

See the exercises directory for practical labs including:
- Building complex query filters
- Querying arrays and nested documents
- Implementing full-text search
- Optimizing slow queries with indexes
- Analyzing query performance with explain()
- Creating geospatial queries

Continue to [Chapter 5: Indexing Fundamentals](../chapter05/chapter05.md)

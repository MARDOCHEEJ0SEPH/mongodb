# Chapter 3: CRUD Operations Mastery

## Overview

CRUD operations - Create, Read, Update, and Delete - form the foundation of all database interactions. While the basics are straightforward, mastering MongoDB's CRUD operations requires understanding the nuances of write concerns, acknowledgment levels, atomic operations, update operators, and bulk operations. This chapter goes beyond simple insertions and queries to explore the full power and flexibility of MongoDB's data manipulation capabilities.

Whether you're building a simple application or a high-performance distributed system, understanding these operations deeply will enable you to write efficient, reliable, and maintainable database code.

## Learning Objectives

By the end of this chapter, you will be able to:

- Perform create operations with various acknowledgment levels
- Execute read operations with projections and cursor manipulation
- Apply update operations using MongoDB's rich set of operators
- Implement delete operations safely and efficiently
- Optimize performance with bulk operations
- Handle errors and edge cases in CRUD operations
- Choose appropriate write and read concerns for your use case

---

## 3.1 Create Operations

### insertOne() and insertMany()

**insertOne()** adds a single document to a collection:

```javascript
// Basic insertOne
const result = db.users.insertOne({
  username: "alice",
  email: "alice@example.com",
  createdAt: new Date()
})

console.log(result)
// {
//   acknowledged: true,
//   insertedId: ObjectId("507f1f77bcf86cd799439011")
// }

// insertOne with custom _id
db.products.insertOne({
  _id: "WIDGET-001",
  name: "Blue Widget",
  price: 19.99,
  inStock: true
})

// insertOne will fail if _id already exists
try {
  db.users.insertOne({
    _id: ObjectId("507f1f77bcf86cd799439011"),
    username: "duplicate"
  })
} catch (e) {
  console.log("Duplicate key error:", e.code) // 11000
}
```

**insertMany()** adds multiple documents in a single operation:

```javascript
// Basic insertMany
const result = db.products.insertMany([
  {
    name: "Red Widget",
    price: 24.99,
    category: "widgets"
  },
  {
    name: "Green Gadget",
    price: 34.99,
    category: "gadgets"
  },
  {
    name: "Blue Gizmo",
    price: 14.99,
    category: "gizmos"
  }
])

console.log(result)
// {
//   acknowledged: true,
//   insertedIds: {
//     '0': ObjectId("..."),
//     '1': ObjectId("..."),
//     '2': ObjectId("...")
//   }
// }

// insertMany with 1000 documents
const documents = []
for (let i = 0; i < 1000; i++) {
  documents.push({
    index: i,
    value: Math.random(),
    timestamp: new Date()
  })
}
db.measurements.insertMany(documents)
```

### Ordered vs Unordered Inserts

By default, insertMany performs **ordered** inserts - stopping at the first error:

```javascript
// Ordered insert (default)
try {
  db.users.insertMany([
    { _id: 1, name: "Alice" },    // Success
    { _id: 2, name: "Bob" },      // Success
    { _id: 2, name: "Duplicate" }, // ERROR - duplicate key
    { _id: 3, name: "Carol" }     // SKIPPED due to previous error
  ], { ordered: true })
} catch (e) {
  console.log("Error at index:", e.writeErrors[0].index)
}

// Result: Only Alice and Bob inserted

// Unordered insert - continues on errors
try {
  db.users.insertMany([
    { _id: 1, name: "Alice" },    // Success
    { _id: 2, name: "Bob" },      // Success
    { _id: 2, name: "Duplicate" }, // ERROR - duplicate key
    { _id: 3, name: "Carol" }     // SUCCESS - continues despite error
  ], { ordered: false })
} catch (e) {
  console.log("Total errors:", e.writeErrors.length)
  console.log("Successful inserts:", e.result.nInserted)
}

// Result: Alice, Bob, and Carol inserted; one error for duplicate
```

**When to Use Each:**

- **Ordered**: When insert sequence matters, or you want to stop on first error
- **Unordered**: For maximum throughput, when you want to insert as many documents as possible regardless of errors

### Write Concerns and Acknowledgment

Write concerns control the level of acknowledgment for write operations:

```javascript
// w: 1 (default) - Acknowledge from primary
db.logs.insertOne(
  { message: "User logged in", timestamp: new Date() },
  { writeConcern: { w: 1 } }
)

// w: "majority" - Acknowledge from majority of replica set
db.transactions.insertOne(
  {
    orderId: "ORD-001",
    amount: 1299.99,
    status: "pending"
  },
  { writeConcern: { w: "majority", wtimeout: 5000 } }
)

// w: 0 - No acknowledgment (fire and forget)
db.analytics.insertOne(
  { event: "page_view", page: "/home" },
  { writeConcern: { w: 0 } }
)

// j: true - Wait for journal write
db.criticalData.insertOne(
  { importantField: "critical value" },
  { writeConcern: { w: "majority", j: true } }
)
```

**Write Concern Levels:**

| Level | Description | Use Case |
|-------|-------------|----------|
| w: 0 | No acknowledgment | High-throughput logging, analytics |
| w: 1 | Primary acknowledgment | Default, general use |
| w: "majority" | Majority of replica set | Important data, durability required |
| w: <number> | Specific number of nodes | Custom requirements |
| j: true | Journal write confirmed | Critical data, durability essential |
| wtimeout | Maximum wait time | Prevent indefinite blocking |

### Handling Duplicate Key Errors

```javascript
// Unique index on email
db.users.createIndex({ email: 1 }, { unique: true })

// Handle duplicate key error
function createUser(userData) {
  try {
    const result = db.users.insertOne(userData)
    return { success: true, userId: result.insertedId }
  } catch (e) {
    if (e.code === 11000) {
      // Duplicate key error
      return {
        success: false,
        error: "Email already exists"
      }
    }
    throw e // Re-throw other errors
  }
}

// Alternative: Use upsert (covered in update section)
db.users.updateOne(
  { email: "alice@example.com" },
  {
    $setOnInsert: {
      username: "alice",
      createdAt: new Date()
    },
    $set: {
      lastLoginAt: new Date()
    }
  },
  { upsert: true }
)
```

---

## 3.2 Read Operations

### find() and findOne()

**findOne()** returns a single document:

```javascript
// Find first matching document
const user = db.users.findOne({ username: "alice" })

// Find by _id
const user = db.users.findOne({ _id: ObjectId("507f1f77bcf86cd799439011") })

// Find with projection (return specific fields)
const user = db.users.findOne(
  { username: "alice" },
  { projection: { email: 1, profile: 1, _id: 0 } }
)
// Returns: { email: "alice@example.com", profile: {...} }

// findOne returns null if not found
const notFound = db.users.findOne({ username: "nonexistent" })
console.log(notFound) // null
```

**find()** returns a cursor to multiple documents:

```javascript
// Find all documents
const cursor = db.users.find()

// Find with filter
const cursor = db.products.find({ category: "electronics" })

// Iterate cursor
db.products.find({ price: { $lt: 50 } }).forEach(product => {
  print(`${product.name}: $${product.price}`)
})

// Convert to array (careful with large result sets!)
const products = db.products.find({ inStock: true }).toArray()

// Count results
const count = db.products.find({ category: "books" }).count()
// Modern alternative:
const count = db.products.countDocuments({ category: "books" })
```

### Query Selectors and Operators

**Comparison Operators:**

```javascript
// $eq (equal)
db.products.find({ price: { $eq: 19.99 } })
db.products.find({ price: 19.99 }) // Shorthand

// $ne (not equal)
db.products.find({ status: { $ne: "discontinued" } })

// $gt, $gte, $lt, $lte (greater/less than)
db.products.find({
  price: { $gte: 10, $lte: 50 }
})

// $in (in array)
db.products.find({
  category: { $in: ["electronics", "computers", "gadgets"] }
})

// $nin (not in array)
db.users.find({
  status: { $nin: ["banned", "suspended"] }
})
```

**Logical Operators:**

```javascript
// $and (implicit)
db.products.find({
  category: "electronics",
  price: { $lt: 1000 },
  inStock: true
})

// $and (explicit)
db.products.find({
  $and: [
    { price: { $gte: 100 } },
    { price: { $lte: 500 } }
  ]
})

// $or
db.products.find({
  $or: [
    { category: "electronics" },
    { category: "computers" }
  ]
})

// $nor (not or)
db.products.find({
  $nor: [
    { price: { $lt: 10 } },
    { discontinued: true }
  ]
})

// $not
db.products.find({
  price: { $not: { $gte: 100 } }
})

// Complex combination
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

### Projection for Field Selection

Projections control which fields are returned:

```javascript
// Include specific fields
db.users.find(
  {},
  { username: 1, email: 1, _id: 0 }
)
// Returns: { username: "alice", email: "alice@example.com" }

// Exclude specific fields
db.users.find(
  {},
  { passwordHash: 0, securityAnswers: 0 }
)
// Returns all fields except passwordHash and securityAnswers

// Nested field projection
db.users.find(
  {},
  { "profile.firstName": 1, "profile.lastName": 1, _id: 0 }
)

// Array element projection
// $ - First matching element
db.posts.find(
  { "comments.userId": ObjectId("user1") },
  { "comments.$": 1 }
)

// $elemMatch - First matching element with condition
db.students.find(
  { scores: { $elemMatch: { type: "exam", score: { $gte: 90 } } } },
  { "scores.$": 1 }
)

// $slice - Limit array elements
db.posts.find(
  {},
  {
    title: 1,
    comments: { $slice: 5 } // First 5 comments
  }
)

db.posts.find(
  {},
  {
    title: 1,
    comments: { $slice: -5 } // Last 5 comments
  }
)

db.posts.find(
  {},
  {
    title: 1,
    comments: { $slice: [10, 5] } // Skip 10, return 5
  }
)
```

### Cursor Methods (limit, skip, sort)

```javascript
// Limit results
db.products.find().limit(10)

// Skip results (pagination)
db.products.find().skip(20).limit(10) // Page 3, 10 per page

// Sort ascending (1) or descending (-1)
db.products.find().sort({ price: 1 }) // Cheapest first
db.products.find().sort({ price: -1 }) // Most expensive first

// Sort by multiple fields
db.products.find().sort({ category: 1, price: -1 })

// Combine cursor methods
db.products
  .find({ category: "electronics" })
  .sort({ price: 1 })
  .skip(0)
  .limit(20)

// Pagination helper function
function getPage(collection, filter, page, pageSize) {
  return collection
    .find(filter)
    .sort({ _id: 1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .toArray()
}

const page2 = getPage(db.products, { inStock: true }, 2, 25)

// Count with skip/limit
const total = db.products.countDocuments({ inStock: true })
const pageCount = Math.ceil(total / pageSize)
```

### Query Performance Considerations

```javascript
// Use indexes for better performance
db.products.createIndex({ category: 1, price: 1 })

// Query uses index
db.products.find({ category: "electronics" }).sort({ price: 1 })

// Covered query (all fields in index)
db.products.createIndex({ category: 1, price: 1, name: 1 })
db.products.find(
  { category: "electronics" },
  { price: 1, name: 1, _id: 0 }
).sort({ price: 1 })

// Use explain() to analyze query
db.products.find({ category: "electronics" }).explain("executionStats")

// Projection reduces data transfer
// BAD: Returns entire documents
db.products.find({ category: "electronics" })

// GOOD: Returns only needed fields
db.products.find(
  { category: "electronics" },
  { name: 1, price: 1 }
)

// Avoid $where and JavaScript evaluation
// BAD: Slow, requires JavaScript evaluation
db.products.find({
  $where: "this.price < this.compareAtPrice"
})

// GOOD: Use $expr
db.products.find({
  $expr: { $lt: ["$price", "$compareAtPrice"] }
})

// Limit results when possible
// BAD: Returns all matching documents
const products = db.products.find({ inStock: true }).toArray()

// GOOD: Limit to needed amount
const products = db.products.find({ inStock: true }).limit(100).toArray()
```

---

## 3.3 Update Operations

### updateOne(), updateMany(), replaceOne()

**updateOne()** updates the first matching document:

```javascript
// Update single field
db.users.updateOne(
  { username: "alice" },
  { $set: { lastLoginAt: new Date() } }
)

// Update returns result
const result = db.users.updateOne(
  { username: "alice" },
  { $set: { status: "active" } }
)

console.log(result)
// {
//   acknowledged: true,
//   matchedCount: 1,
//   modifiedCount: 1,
//   upsertedId: null
// }

// No match returns matchedCount: 0
const result = db.users.updateOne(
  { username: "nonexistent" },
  { $set: { status: "active" } }
)
console.log(result.matchedCount) // 0
```

**updateMany()** updates all matching documents:

```javascript
// Update multiple documents
db.products.updateMany(
  { category: "electronics", inStock: false },
  { $set: { status: "out_of_stock", updatedAt: new Date() } }
)

// Update all documents
db.products.updateMany(
  {},
  { $set: { updatedAt: new Date() } }
)

// Result shows how many modified
const result = db.products.updateMany(
  { price: { $lt: 10 } },
  { $set: { clearance: true } }
)

console.log(`Updated ${result.modifiedCount} products`)
```

**replaceOne()** replaces entire document:

```javascript
// Replace entire document (keeps _id)
db.products.replaceOne(
  { _id: ObjectId("...") },
  {
    name: "Updated Product",
    price: 29.99,
    category: "new-category",
    inStock: true
  }
)

// Note: All fields except _id are replaced
// Previous fields not in new document are removed
```

### Update Operators

**$set and $unset:**

```javascript
// $set - Set field value
db.users.updateOne(
  { username: "alice" },
  {
    $set: {
      email: "newemail@example.com",
      "profile.bio": "Updated bio",
      updatedAt: new Date()
    }
  }
)

// $set creates nested structure if doesn't exist
db.users.updateOne(
  { username: "alice" },
  {
    $set: {
      "settings.notifications.email": true
    }
  }
)

// $unset - Remove field
db.users.updateOne(
  { username: "alice" },
  {
    $unset: {
      tempField: "",
      "profile.deprecated": ""
    }
  }
)
```

**$inc - Increment/Decrement:**

```javascript
// Increment by 1
db.posts.updateOne(
  { _id: ObjectId("...") },
  { $inc: { views: 1 } }
)

// Decrement (negative increment)
db.products.updateOne(
  { sku: "WIDGET-001" },
  { $inc: { inventory: -1 } }
)

// Increment multiple fields
db.users.updateOne(
  { username: "alice" },
  {
    $inc: {
      postCount: 1,
      totalLikes: 10,
      reputation: 5
    }
  }
)

// Increment with decimal
db.accounts.updateOne(
  { accountId: "ACC-001" },
  { $inc: { balance: NumberDecimal("100.50") } }
)
```

**$mul - Multiply:**

```javascript
// Apply discount (multiply by 0.9 for 10% off)
db.products.updateMany(
  { category: "clearance" },
  { $mul: { price: 0.9 } }
)

// Double a value
db.stats.updateOne(
  { _id: "daily" },
  { $mul: { multiplier: 2 } }
)
```

**$min and $max:**

```javascript
// $min - Update only if new value is less than current
db.products.updateOne(
  { sku: "WIDGET-001" },
  { $min: { lowestPrice: 15.99 } }
)

// $max - Update only if new value is greater than current
db.products.updateOne(
  { sku: "WIDGET-001" },
  { $max: { highestPrice: 24.99 } }
)

// Track min/max values
db.sensors.updateOne(
  { sensorId: "TEMP-01" },
  {
    $min: { minTemp: 18.5 },
    $max: { maxTemp: 32.1 }
  }
)
```

**$currentDate:**

```javascript
// Set to current date
db.users.updateOne(
  { username: "alice" },
  {
    $currentDate: {
      lastModified: true,
      "profile.updatedAt": { $type: "date" }
    }
  }
)

// Use timestamp instead of date
db.logs.insertOne({
  message: "Update",
  timestamp: { $currentDate: { $type: "timestamp" } }
})
```

### Array Update Operators

**$push - Add to array:**

```javascript
// Add single item
db.users.updateOne(
  { username: "alice" },
  { $push: { tags: "developer" } }
)

// Add multiple items
db.users.updateOne(
  { username: "alice" },
  {
    $push: {
      tags: { $each: ["mongodb", "databases", "nosql"] }
    }
  }
)

// Add with position
db.users.updateOne(
  { username: "alice" },
  {
    $push: {
      tags: {
        $each: ["featured"],
        $position: 0 // Add at beginning
      }
    }
  }
)

// Add and keep sorted
db.students.updateOne(
  { studentId: "S001" },
  {
    $push: {
      scores: {
        $each: [85, 92, 78],
        $sort: -1 // Sort descending
      }
    }
  }
)

// Add and limit array size
db.posts.updateOne(
  { _id: ObjectId("...") },
  {
    $push: {
      recentViews: {
        $each: [{ userId: ObjectId("..."), timestamp: new Date() }],
        $slice: -10 // Keep last 10
      }
    }
  }
)
```

**$pull - Remove from array:**

```javascript
// Remove matching values
db.users.updateOne(
  { username: "alice" },
  { $pull: { tags: "beginner" } }
)

// Remove all matching a condition
db.posts.updateOne(
  { _id: ObjectId("...") },
  {
    $pull: {
      comments: { score: { $lte: 0 } }
    }
  }
)

// Remove multiple values
db.users.updateOne(
  { username: "alice" },
  {
    $pull: {
      tags: { $in: ["deprecated", "old", "unused"] }
    }
  }
)
```

**$pop - Remove first/last element:**

```javascript
// Remove last element (-1 for first)
db.users.updateOne(
  { username: "alice" },
  { $pop: { loginHistory: 1 } }
)

// Remove first element
db.users.updateOne(
  { username: "alice" },
  { $pop: { notifications: -1 } }
)
```

**$addToSet - Add unique values:**

```javascript
// Add only if not already present
db.users.updateOne(
  { username: "alice" },
  { $addToSet: { tags: "developer" } }
)

// Add multiple unique values
db.users.updateOne(
  { username: "alice" },
  {
    $addToSet: {
      tags: { $each: ["mongodb", "databases", "nosql"] }
    }
  }
)
```

**Array positional operators:**

```javascript
// $ - Update first matching element
db.posts.updateOne(
  { _id: ObjectId("..."), "comments.userId": ObjectId("user1") },
  {
    $set: {
      "comments.$.approved": true,
      "comments.$.moderatedAt": new Date()
    }
  }
)

// $[] - Update all elements
db.posts.updateOne(
  { _id: ObjectId("...") },
  {
    $set: {
      "comments.$[].visible": true
    }
  }
)

// $[<identifier>] - Update matching elements with filter
db.posts.updateOne(
  { _id: ObjectId("...") },
  {
    $set: {
      "comments.$[elem].flagged": true
    }
  },
  {
    arrayFilters: [{ "elem.score": { $lt: 0 } }]
  }
)
```

### Upserts and Their Use Cases

Upsert = Update + Insert (update if exists, insert if not):

```javascript
// Basic upsert
db.users.updateOne(
  { username: "alice" },
  {
    $set: {
      lastLoginAt: new Date()
    },
    $setOnInsert: {
      createdAt: new Date(),
      loginCount: 0
    }
  },
  { upsert: true }
)

// Page view counter
db.pageViews.updateOne(
  { url: "/home", date: "2024-01-15" },
  {
    $inc: { count: 1 },
    $setOnInsert: { url: "/home", date: "2024-01-15" }
  },
  { upsert: true }
)

// User preferences
db.preferences.updateOne(
  { userId: ObjectId("user1") },
  {
    $set: {
      theme: "dark",
      language: "en"
    },
    $setOnInsert: {
      userId: ObjectId("user1"),
      createdAt: new Date()
    }
  },
  { upsert: true }
)

// Upsert returns upsertedId if inserted
const result = db.counters.updateOne(
  { _id: "pageView" },
  { $inc: { count: 1 } },
  { upsert: true }
)

if (result.upsertedId) {
  console.log("Created new counter:", result.upsertedId)
}
```

### findAndModify Operations

Atomically find and modify a document:

```javascript
// findOneAndUpdate
const doc = db.counters.findOneAndUpdate(
  { _id: "orderId" },
  { $inc: { sequence: 1 } },
  {
    returnDocument: "after", // Return updated document
    upsert: true
  }
)

console.log("New order ID:", doc.sequence)

// findOneAndReplace
const oldDoc = db.products.findOneAndReplace(
  { sku: "WIDGET-001" },
  {
    sku: "WIDGET-001",
    name: "Updated Widget",
    price: 22.99
  },
  { returnDocument: "before" }
)

console.log("Previous version:", oldDoc)

// findOneAndDelete
const deleted = db.tempData.findOneAndDelete(
  { expiresAt: { $lt: new Date() } }
)

if (deleted) {
  console.log("Deleted expired document:", deleted._id)
}

// Use case: Implement a queue
function getNextQueueItem() {
  return db.queue.findOneAndUpdate(
    {
      status: "pending",
      lockedUntil: { $lt: new Date() }
    },
    {
      $set: {
        status: "processing",
        lockedUntil: new Date(Date.now() + 300000), // 5 min lock
        processedBy: "worker-1",
        processedAt: new Date()
      }
    },
    {
      sort: { priority: -1, createdAt: 1 },
      returnDocument: "after"
    }
  )
}
```

---

## 3.4 Delete Operations

### deleteOne() and deleteMany()

**deleteOne()** removes first matching document:

```javascript
// Delete single document
const result = db.users.deleteOne({ username: "alice" })

console.log(result)
// {
//   acknowledged: true,
//   deletedCount: 1
// }

// Delete by _id
db.products.deleteOne({ _id: ObjectId("507f1f77bcf86cd799439011") })

// No match returns deletedCount: 0
const result = db.users.deleteOne({ username: "nonexistent" })
console.log(result.deletedCount) // 0
```

**deleteMany()** removes all matching documents:

```javascript
// Delete multiple documents
const result = db.logs.deleteMany({
  timestamp: { $lt: new Date("2024-01-01") }
})

console.log(`Deleted ${result.deletedCount} old log entries`)

// Delete all documents (dangerous!)
db.tempCollection.deleteMany({})

// Delete with complex filter
db.products.deleteMany({
  $and: [
    { discontinued: true },
    { lastOrderDate: { $lt: new Date("2023-01-01") } },
    { inventory: { $eq: 0 } }
  ]
})
```

### Safe Deletion Patterns

```javascript
// 1. Count before delete
const count = db.products.countDocuments({ status: "archived" })
console.log(`About to delete ${count} products`)
if (count > 1000) {
  console.log("WARNING: Large deletion!")
  // Prompt for confirmation
}

// 2. Find before delete
const toDelete = db.products.find({ status: "archived" }).toArray()
console.log("Will delete:", toDelete)
// Confirm, then delete
db.products.deleteMany({ status: "archived" })

// 3. Delete with limit (manual batching)
function deleteInBatches(collection, filter, batchSize) {
  let totalDeleted = 0
  while (true) {
    const docs = collection.find(filter).limit(batchSize).toArray()
    if (docs.length === 0) break

    const ids = docs.map(doc => doc._id)
    const result = collection.deleteMany({ _id: { $in: ids } })
    totalDeleted += result.deletedCount

    console.log(`Deleted ${totalDeleted} documents so far...`)
  }
  return totalDeleted
}

deleteInBatches(db.logs, { old: true }, 1000)

// 4. Archive before delete
const archived = db.activeUsers.find({ lastLogin: { $lt: oldDate } }).toArray()
db.archivedUsers.insertMany(archived)
db.activeUsers.deleteMany({ lastLogin: { $lt: oldDate } })
```

### Soft Deletes vs Hard Deletes

**Hard Delete** (permanent removal):

```javascript
db.users.deleteOne({ _id: ObjectId("...") })
```

**Soft Delete** (mark as deleted):

```javascript
// Mark as deleted
db.users.updateOne(
  { _id: ObjectId("...") },
  {
    $set: {
      deleted: true,
      deletedAt: new Date(),
      deletedBy: ObjectId("admin1")
    }
  }
)

// Query only non-deleted
db.users.find({ deleted: { $ne: true } })

// Create view for non-deleted users
db.createView(
  "activeUsers",
  "users",
  [{ $match: { deleted: { $ne: true } } }]
)

// Index to exclude deleted documents
db.users.createIndex(
  { email: 1 },
  { partialFilterExpression: { deleted: { $ne: true } } }
)

// Permanent deletion after retention period
db.users.deleteMany({
  deleted: true,
  deletedAt: { $lt: new Date(Date.now() - 90 * 86400000) } // 90 days
})
```

**Soft Delete Benefits:**
- Data recovery possible
- Audit trail maintained
- Referential integrity preserved
- Gradual deletion (archival)

**Soft Delete Drawbacks:**
- Increased storage
- All queries must filter deleted
- Unique indexes more complex

---

## 3.5 Bulk Operations

### Bulk Write Operations

Bulk operations improve performance by batching multiple operations:

```javascript
// Build bulk operation
const bulkOps = db.products.initializeUnorderedBulkOp()

// Add operations
bulkOps.find({ sku: "WIDGET-001" }).updateOne({ $inc: { views: 1 } })
bulkOps.find({ sku: "WIDGET-002" }).updateOne({ $inc: { views: 1 } })
bulkOps.insert({ sku: "WIDGET-003", name: "New Widget", price: 19.99 })
bulkOps.find({ discontinued: true }).delete()

// Execute
const result = bulkOps.execute()

console.log(result)
// {
//   nInserted: 1,
//   nUpserted: 0,
//   nMatched: 2,
//   nModified: 2,
//   nRemoved: 5
// }

// Modern bulkWrite API
const result = db.products.bulkWrite([
  {
    insertOne: {
      document: {
        sku: "WIDGET-001",
        name: "Blue Widget",
        price: 19.99
      }
    }
  },
  {
    updateOne: {
      filter: { sku: "WIDGET-002" },
      update: { $set: { price: 24.99 } }
    }
  },
  {
    updateMany: {
      filter: { category: "clearance" },
      update: { $mul: { price: 0.5 } }
    }
  },
  {
    deleteOne: {
      filter: { sku: "OBSOLETE-001" }
    }
  },
  {
    replaceOne: {
      filter: { sku: "WIDGET-003" },
      replacement: {
        sku: "WIDGET-003",
        name: "Replaced Widget",
        price: 29.99
      },
      upsert: true
    }
  }
])

console.log(result)
// {
//   insertedCount: 1,
//   matchedCount: 2,
//   modifiedCount: 2,
//   deletedCount: 1,
//   upsertedCount: 1,
//   insertedIds: { '0': ObjectId("...") },
//   upsertedIds: { '4': ObjectId("...") }
// }
```

### Ordered vs Unordered Bulk Writes

```javascript
// Ordered (default) - stops on first error
db.collection.bulkWrite(
  [
    { insertOne: { document: { _id: 1, name: "First" } } },
    { insertOne: { document: { _id: 1, name: "Duplicate" } } }, // ERROR
    { insertOne: { document: { _id: 2, name: "Skipped" } } }
  ],
  { ordered: true }
)
// Only first insert succeeds

// Unordered - continues on errors
db.collection.bulkWrite(
  [
    { insertOne: { document: { _id: 1, name: "First" } } },
    { insertOne: { document: { _id: 1, name: "Duplicate" } } }, // ERROR
    { insertOne: { document: { _id: 2, name: "Third" } } }
  ],
  { ordered: false }
)
// First and third inserts succeed
```

### Performance Optimization with Bulk Operations

```javascript
// BAD: Individual operations (slow)
for (let i = 0; i < 10000; i++) {
  db.products.insertOne({
    sku: `PROD-${i}`,
    name: `Product ${i}`,
    price: Math.random() * 100
  })
}

// GOOD: Bulk insert (fast)
const products = []
for (let i = 0; i < 10000; i++) {
  products.push({
    sku: `PROD-${i}`,
    name: `Product ${i}`,
    price: Math.random() * 100
  })
}
db.products.insertMany(products, { ordered: false })

// GOOD: Bulk write for mixed operations
const operations = []

for (const update of updateData) {
  operations.push({
    updateOne: {
      filter: { _id: update.id },
      update: { $set: update.changes }
    }
  })
}

// Execute in batches of 1000
const batchSize = 1000
for (let i = 0; i < operations.length; i += batchSize) {
  const batch = operations.slice(i, i + batchSize)
  db.collection.bulkWrite(batch, { ordered: false })
}

// Bulk upserts
const userUpdates = [
  { userId: "user1", lastSeen: new Date(), status: "online" },
  { userId: "user2", lastSeen: new Date(), status: "online" },
  // ... thousands more
]

const bulkOps = userUpdates.map(u => ({
  updateOne: {
    filter: { userId: u.userId },
    update: { $set: u },
    upsert: true
  }
}))

db.users.bulkWrite(bulkOps, { ordered: false })
```

---

## Chapter 3 Summary

In this chapter, you've mastered:

- **Create operations**: insertOne, insertMany, ordered vs unordered inserts
- **Write concerns**: Controlling acknowledgment levels for durability
- **Read operations**: find, findOne, projections, cursor manipulation
- **Query operators**: Comparison, logical, and element operators
- **Update operations**: updateOne, updateMany, replaceOne, and rich update operators
- **Array operations**: $push, $pull, $addToSet, and positional operators
- **Upserts**: Combining insert and update logic
- **Delete operations**: Safe deletion patterns and soft deletes
- **Bulk operations**: Optimizing performance with batched writes

### Key Takeaways

1. Use write concerns appropriate for your durability requirements
2. Always use projections to limit returned fields
3. Understand the difference between updateOne and replaceOne
4. Leverage atomic update operators like $inc, $push, $pull
5. Use upserts for "create if not exists" patterns
6. Implement soft deletes for data that may need recovery
7. Bulk operations significantly improve performance for batch updates
8. Use findAndModify for atomic read-modify-write operations

---

## What's Next?

In Chapter 4, we'll explore advanced querying and filtering techniques, including query operators, array queries, text search, and query optimization strategies. You'll learn how to construct complex queries efficiently.

---

## Review Questions

1. What is the difference between ordered and unordered inserts?
2. When would you use write concern w: "majority"?
3. How does findOne differ from find with limit(1)?
4. What is the difference between $set and replaceOne?
5. How do you increment a numeric field atomically?
6. What is the difference between $push and $addToSet?
7. When should you use upsert?
8. What are the benefits of soft deletes over hard deletes?
9. How do bulk operations improve performance?
10. What is the purpose of the findAndModify operations?

---

## Hands-On Exercises

See the exercises directory for practical labs including:
- Implementing user registration with duplicate handling
- Building a page view counter with upserts
- Creating a product inventory management system
- Implementing soft delete functionality
- Optimizing batch updates with bulk operations
- Building an atomic queue system

Continue to [Chapter 4: Querying and Filtering Data](../chapter04/chapter04.md)

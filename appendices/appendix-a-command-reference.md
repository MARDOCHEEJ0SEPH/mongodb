# Appendix A: MongoDB Command Reference

## Table of Contents
- [Database Commands](#database-commands)
- [Collection Commands](#collection-commands)
- [CRUD Operations](#crud-operations)
- [Index Commands](#index-commands)
- [Aggregation Commands](#aggregation-commands)
- [Replication Commands](#replication-commands)
- [Sharding Commands](#sharding-commands)
- [Administrative Commands](#administrative-commands)
- [Diagnostic Commands](#diagnostic-commands)
- [User Management Commands](#user-management-commands)

---

## Database Commands

### Show Databases
```javascript
// List all databases
show dbs
// or
show databases

// Get database statistics
db.stats()

// Example output fields:
// - db: database name
// - collections: number of collections
// - views: number of views
// - objects: number of documents
// - avgObjSize: average document size
// - dataSize: total data size
// - storageSize: total storage allocated
// - indexes: number of indexes
// - indexSize: total index size
```

### Use Database
```javascript
// Switch to or create database
use myDatabase

// Get current database
db

// Get database name
db.getName()
```

### Drop Database
```javascript
// Drop current database (USE WITH CAUTION)
db.dropDatabase()

// Example:
use tempDatabase
db.dropDatabase()
// Output: { "dropped" : "tempDatabase", "ok" : 1 }
```

### Create Database
```javascript
// Databases are created implicitly when you first store data
use newDatabase
db.myCollection.insertOne({ name: "First Document" })
```

---

## Collection Commands

### Show Collections
```javascript
// List all collections in current database
show collections
// or
show tables
// or
db.getCollectionNames()

// Get collection statistics
db.myCollection.stats()
```

### Create Collection
```javascript
// Create collection explicitly
db.createCollection("myCollection")

// Create with options
db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email"],
      properties: {
        name: {
          bsonType: "string",
          description: "must be a string and is required"
        },
        email: {
          bsonType: "string",
          pattern: "^.+@.+$",
          description: "must be a valid email address"
        },
        age: {
          bsonType: "int",
          minimum: 0,
          maximum: 150,
          description: "must be an integer between 0 and 150"
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
})

// Create capped collection
db.createCollection("logs", {
  capped: true,
  size: 5242880,      // 5MB
  max: 5000           // Maximum 5000 documents
})

// Create time series collection (MongoDB 5.0+)
db.createCollection("weather", {
  timeseries: {
    timeField: "timestamp",
    metaField: "sensorId",
    granularity: "hours"
  }
})
```

### Rename Collection
```javascript
// Rename collection
db.oldName.renameCollection("newName")

// Rename with drop target if exists
db.oldName.renameCollection("newName", true)
```

### Drop Collection
```javascript
// Drop collection
db.myCollection.drop()

// Example output:
// true (if successful)
// false (if collection doesn't exist)
```

---

## CRUD Operations

### Insert Operations

#### insertOne()
```javascript
// Insert single document
db.users.insertOne({
  name: "John Doe",
  email: "john@example.com",
  age: 30,
  createdAt: new Date()
})

// Returns:
// {
//   "acknowledged": true,
//   "insertedId": ObjectId("...")
// }
```

#### insertMany()
```javascript
// Insert multiple documents
db.users.insertMany([
  {
    name: "Alice Smith",
    email: "alice@example.com",
    age: 28
  },
  {
    name: "Bob Johnson",
    email: "bob@example.com",
    age: 35
  }
])

// Insert with ordered option
db.users.insertMany(
  [/* documents */],
  { ordered: false }  // Continue on error
)

// Returns:
// {
//   "acknowledged": true,
//   "insertedIds": [ObjectId("..."), ObjectId("...")]
// }
```

### Find Operations

#### find()
```javascript
// Find all documents
db.users.find()

// Find with query filter
db.users.find({ age: { $gte: 30 } })

// Find with projection
db.users.find(
  { age: { $gte: 30 } },
  { name: 1, email: 1, _id: 0 }
)

// Find with options
db.users.find({ age: { $gte: 30 } })
  .sort({ age: -1 })
  .limit(10)
  .skip(20)

// Pretty print
db.users.find().pretty()
```

#### findOne()
```javascript
// Find single document
db.users.findOne({ email: "john@example.com" })

// Find with projection
db.users.findOne(
  { email: "john@example.com" },
  { name: 1, age: 1 }
)
```

#### Count Documents
```javascript
// Count all documents
db.users.countDocuments()

// Count with filter
db.users.countDocuments({ age: { $gte: 30 } })

// Estimated count (faster, less accurate)
db.users.estimatedDocumentCount()
```

### Update Operations

#### updateOne()
```javascript
// Update single document
db.users.updateOne(
  { email: "john@example.com" },
  {
    $set: { age: 31 },
    $currentDate: { lastModified: true }
  }
)

// Returns:
// {
//   "acknowledged": true,
//   "matchedCount": 1,
//   "modifiedCount": 1
// }
```

#### updateMany()
```javascript
// Update multiple documents
db.users.updateMany(
  { age: { $lt: 18 } },
  {
    $set: { status: "minor" }
  }
)

// Returns:
// {
//   "acknowledged": true,
//   "matchedCount": 5,
//   "modifiedCount": 5
// }
```

#### replaceOne()
```javascript
// Replace entire document
db.users.replaceOne(
  { email: "john@example.com" },
  {
    name: "John Doe",
    email: "john@example.com",
    age: 31,
    city: "New York"
  }
)
```

#### findOneAndUpdate()
```javascript
// Find and update, returning the document
db.users.findOneAndUpdate(
  { email: "john@example.com" },
  { $inc: { age: 1 } },
  {
    returnNewDocument: true,  // Return updated document
    upsert: false
  }
)
```

### Delete Operations

#### deleteOne()
```javascript
// Delete single document
db.users.deleteOne({ email: "john@example.com" })

// Returns:
// {
//   "acknowledged": true,
//   "deletedCount": 1
// }
```

#### deleteMany()
```javascript
// Delete multiple documents
db.users.deleteMany({ age: { $lt: 18 } })

// Delete all documents
db.users.deleteMany({})

// Returns:
// {
//   "acknowledged": true,
//   "deletedCount": 5
// }
```

#### findOneAndDelete()
```javascript
// Find and delete, returning the document
db.users.findOneAndDelete(
  { email: "john@example.com" }
)

// Returns the deleted document
```

---

## Index Commands

### Create Indexes

#### createIndex()
```javascript
// Single field index
db.users.createIndex({ email: 1 })

// Compound index
db.users.createIndex({ lastName: 1, firstName: 1 })

// Unique index
db.users.createIndex(
  { email: 1 },
  { unique: true }
)

// Partial index
db.users.createIndex(
  { email: 1 },
  {
    partialFilterExpression: {
      age: { $gte: 18 }
    }
  }
)

// TTL index (auto-delete after expiration)
db.sessions.createIndex(
  { createdAt: 1 },
  { expireAfterSeconds: 3600 }  // 1 hour
)

// Text index
db.articles.createIndex({ content: "text", title: "text" })

// Geospatial index
db.places.createIndex({ location: "2dsphere" })

// Wildcard index
db.products.createIndex({ "attributes.$**": 1 })

// Hashed index (for sharding)
db.users.createIndex({ userId: "hashed" })
```

#### createIndexes()
```javascript
// Create multiple indexes
db.users.createIndexes([
  { key: { email: 1 }, unique: true },
  { key: { lastName: 1, firstName: 1 } },
  { key: { createdAt: -1 } }
])
```

### List Indexes
```javascript
// List all indexes on collection
db.users.getIndexes()

// Example output:
[
  {
    "v": 2,
    "key": { "_id": 1 },
    "name": "_id_"
  },
  {
    "v": 2,
    "key": { "email": 1 },
    "name": "email_1",
    "unique": true
  }
]
```

### Drop Indexes
```javascript
// Drop specific index by name
db.users.dropIndex("email_1")

// Drop specific index by key pattern
db.users.dropIndex({ email: 1 })

// Drop all indexes except _id
db.users.dropIndexes()

// Drop multiple indexes
db.users.dropIndexes(["email_1", "lastName_1_firstName_1"])
```

### Index Operations
```javascript
// Rebuild indexes
db.users.reIndex()

// Get index sizes
db.users.stats().indexSizes

// Hide index (MongoDB 4.4+)
db.users.hideIndex("email_1")

// Unhide index
db.users.unhideIndex("email_1")
```

---

## Aggregation Commands

### Basic Aggregation
```javascript
// Simple aggregation pipeline
db.orders.aggregate([
  {
    $match: {
      status: "completed",
      orderDate: { $gte: ISODate("2024-01-01") }
    }
  },
  {
    $group: {
      _id: "$customerId",
      totalAmount: { $sum: "$amount" },
      orderCount: { $sum: 1 }
    }
  },
  {
    $sort: { totalAmount: -1 }
  },
  {
    $limit: 10
  }
])
```

### Advanced Pipeline Stages
```javascript
// Complex aggregation with multiple stages
db.orders.aggregate([
  // Stage 1: Match documents
  {
    $match: {
      status: "completed"
    }
  },

  // Stage 2: Lookup (join) with customers
  {
    $lookup: {
      from: "customers",
      localField: "customerId",
      foreignField: "_id",
      as: "customer"
    }
  },

  // Stage 3: Unwind array
  {
    $unwind: "$customer"
  },

  // Stage 4: Add computed fields
  {
    $addFields: {
      taxAmount: { $multiply: ["$amount", 0.1] },
      totalWithTax: { $multiply: ["$amount", 1.1] }
    }
  },

  // Stage 5: Group by category
  {
    $group: {
      _id: "$category",
      totalRevenue: { $sum: "$totalWithTax" },
      avgOrderValue: { $avg: "$amount" },
      orderCount: { $sum: 1 },
      customers: { $addToSet: "$customer.name" }
    }
  },

  // Stage 6: Project final shape
  {
    $project: {
      category: "$_id",
      totalRevenue: { $round: ["$totalRevenue", 2] },
      avgOrderValue: { $round: ["$avgOrderValue", 2] },
      orderCount: 1,
      uniqueCustomers: { $size: "$customers" },
      _id: 0
    }
  },

  // Stage 7: Sort results
  {
    $sort: { totalRevenue: -1 }
  }
])
```

### Aggregation Operators
```javascript
// Using various accumulator operators
db.sales.aggregate([
  {
    $group: {
      _id: "$region",
      totalSales: { $sum: "$amount" },
      avgSale: { $avg: "$amount" },
      maxSale: { $max: "$amount" },
      minSale: { $min: "$amount" },
      firstSale: { $first: "$amount" },
      lastSale: { $last: "$amount" },
      stdDevSales: { $stdDevPop: "$amount" },
      products: { $push: "$product" },
      uniqueProducts: { $addToSet: "$product" }
    }
  }
])
```

### $facet for Multiple Pipelines
```javascript
// Run multiple aggregation pipelines
db.products.aggregate([
  {
    $facet: {
      categorizedByPrice: [
        {
          $bucket: {
            groupBy: "$price",
            boundaries: [0, 50, 100, 200, 500],
            default: "Other",
            output: {
              count: { $sum: 1 },
              products: { $push: "$name" }
            }
          }
        }
      ],
      categorizedByRating: [
        {
          $bucket: {
            groupBy: "$rating",
            boundaries: [0, 2, 3, 4, 5],
            default: "Unrated",
            output: {
              count: { $sum: 1 }
            }
          }
        }
      ],
      statistics: [
        {
          $group: {
            _id: null,
            avgPrice: { $avg: "$price" },
            avgRating: { $avg: "$rating" },
            count: { $sum: 1 }
          }
        }
      ]
    }
  }
])
```

---

## Replication Commands

### Replica Set Status
```javascript
// Get replica set status
rs.status()

// Get replica set configuration
rs.conf()

// Check if current node is primary
db.isMaster()
// or (MongoDB 5.0+)
db.hello()
```

### Replica Set Initialization
```javascript
// Initialize replica set
rs.initiate({
  _id: "myReplicaSet",
  members: [
    { _id: 0, host: "mongo1.example.com:27017" },
    { _id: 1, host: "mongo2.example.com:27017" },
    { _id: 2, host: "mongo3.example.com:27017" }
  ]
})
```

### Replica Set Management
```javascript
// Add member to replica set
rs.add("mongo4.example.com:27017")

// Add member with options
rs.add({
  host: "mongo4.example.com:27017",
  priority: 0,
  votes: 0
})

// Remove member
rs.remove("mongo4.example.com:27017")

// Step down primary (force election)
rs.stepDown(60)  // Step down for 60 seconds

// Reconfigure replica set
var config = rs.conf()
config.members[2].priority = 2
rs.reconfig(config)

// Force reconfiguration
rs.reconfig(config, { force: true })
```

### Replica Set Information
```javascript
// Print replica set information
rs.printReplicationInfo()

// Print secondary replication information
rs.printSecondaryReplicationInfo()

// Print replica set help
rs.help()
```

---

## Sharding Commands

### Sharding Status
```javascript
// Get sharding status (run on mongos)
sh.status()

// Detailed sharding status
sh.status({ verbose: true })

// Check if sharding is enabled
db.adminCommand({ isdbgrid: 1 })
```

### Enable Sharding
```javascript
// Enable sharding on database
sh.enableSharding("myDatabase")

// Shard a collection (hashed sharding)
sh.shardCollection(
  "myDatabase.myCollection",
  { userId: "hashed" }
)

// Shard a collection (range sharding)
sh.shardCollection(
  "myDatabase.orders",
  { customerId: 1, orderDate: 1 }
)

// Shard with unique index
sh.shardCollection(
  "myDatabase.users",
  { email: 1 },
  { unique: true }
)
```

### Shard Management
```javascript
// Add shard
sh.addShard("shard1/mongo1.example.com:27017")

// Add shard replica set
sh.addShard("shard2/mongo2.example.com:27017,mongo3.example.com:27017")

// Remove shard
sh.removeShard("shard1")

// Check shard removal status
db.adminCommand({ removeShard: "shard1" })

// Move chunk
sh.moveChunk(
  "myDatabase.myCollection",
  { userId: 12345 },
  "shard2"
)

// Split chunk
sh.splitAt(
  "myDatabase.myCollection",
  { userId: 50000 }
)

// Split chunk at median
sh.splitFind(
  "myDatabase.myCollection",
  { userId: 50000 }
)
```

### Balancer Operations
```javascript
// Check balancer status
sh.getBalancerState()

// Start balancer
sh.startBalancer()

// Stop balancer
sh.stopBalancer()

// Wait for balancer
sh.waitForBalancer(true, 60000)  // Wait up to 60 seconds

// Check if balancer is running
sh.isBalancerRunning()

// Set balancer window
db.settings.updateOne(
  { _id: "balancer" },
  {
    $set: {
      activeWindow: {
        start: "23:00",
        stop: "06:00"
      }
    }
  },
  { upsert: true }
)
```

---

## Administrative Commands

### Server Status
```javascript
// Get server status
db.serverStatus()

// Get specific sections
db.serverStatus({ repl: 1 })
db.serverStatus({ metrics: 1 })

// Get server build info
db.serverBuildInfo()

// Get server version
db.version()
```

### Database Profiling
```javascript
// Enable profiling (level 2 = all operations)
db.setProfilingLevel(2)

// Profile only slow operations (>100ms)
db.setProfilingLevel(1, { slowms: 100 })

// Disable profiling
db.setProfilingLevel(0)

// Get profiling status
db.getProfilingStatus()

// View profiler data
db.system.profile.find().sort({ ts: -1 }).limit(10)

// Get profiler collection size
db.system.profile.stats()
```

### Current Operations
```javascript
// Show current operations
db.currentOp()

// Show current operations with filter
db.currentOp({
  "active": true,
  "secs_running": { $gt: 5 }
})

// Kill operation
db.killOp(12345)  // opid from currentOp()

// Kill all operations matching criteria
db.currentOp().inprog.forEach(function(op) {
  if (op.secs_running > 300) {
    db.killOp(op.opid)
  }
})
```

### Administration Commands
```javascript
// Shutdown server (requires auth)
db.shutdownServer()

// Shutdown with force
db.shutdownServer({ force: true })

// Get database command list
db.listCommands()

// Get command help
db.help()
db.myCollection.help()

// Get free monitoring status
db.getFreeMonitoringStatus()

// Enable free monitoring
db.enableFreeMonitoring()

// Disable free monitoring
db.disableFreeMonitoring()
```

---

## Diagnostic Commands

### Explain Plans
```javascript
// Explain query execution
db.users.find({ age: { $gte: 30 } }).explain()

// Detailed execution stats
db.users.find({ age: { $gte: 30 } }).explain("executionStats")

// All available information
db.users.find({ age: { $gte: 30 } }).explain("allPlansExecution")

// Explain aggregation
db.users.explain("executionStats").aggregate([
  { $match: { age: { $gte: 30 } } },
  { $group: { _id: "$city", count: { $sum: 1 } } }
])

// Explain update
db.users.explain("executionStats").updateMany(
  { age: { $lt: 18 } },
  { $set: { status: "minor" } }
)
```

### Validation
```javascript
// Validate collection
db.users.validate()

// Full validation (slower, more thorough)
db.users.validate({ full: true })

// Validate specific index
db.users.validate({ scandata: false })
```

### Connection Pool Stats
```javascript
// Get connection pool statistics
db.serverStatus().connections

// Example output:
// {
//   "current": 52,
//   "available": 51148,
//   "totalCreated": 203,
//   "active": 3
// }
```

### Storage Statistics
```javascript
// Get collection statistics
db.users.stats()

// Get storage statistics
db.users.storageSize()
db.users.totalSize()
db.users.totalIndexSize()

// Get data size
db.users.dataSize()
```

### Log Analysis
```javascript
// Get recent log messages
db.adminCommand({ getLog: "global" })

// Get startup warnings
db.adminCommand({ getLog: "startupWarnings" })

// Set log verbosity
db.setLogLevel(1)
db.setLogLevel(2, "query")

// Get log components
db.getLogComponents()
```

---

## User Management Commands

### Create Users
```javascript
// Create user with read/write access
db.createUser({
  user: "appUser",
  pwd: "securePassword123",
  roles: [
    { role: "readWrite", db: "myDatabase" }
  ]
})

// Create admin user
db.createUser({
  user: "adminUser",
  pwd: "adminPassword123",
  roles: [
    { role: "userAdminAnyDatabase", db: "admin" },
    { role: "dbAdminAnyDatabase", db: "admin" },
    { role: "readWriteAnyDatabase", db: "admin" }
  ]
})

// Create user with custom roles
db.createUser({
  user: "customUser",
  pwd: "password123",
  roles: [
    { role: "read", db: "reporting" },
    { role: "readWrite", db: "analytics" },
    "customRole"
  ]
})
```

### Manage Users
```javascript
// Update user password
db.changeUserPassword("appUser", "newPassword123")

// Update user roles
db.updateUser("appUser", {
  roles: [
    { role: "readWrite", db: "myDatabase" },
    { role: "read", db: "reporting" }
  ]
})

// Grant roles to user
db.grantRolesToUser("appUser", [
  { role: "dbAdmin", db: "myDatabase" }
])

// Revoke roles from user
db.revokeRolesFromUser("appUser", [
  { role: "dbAdmin", db: "myDatabase" }
])

// Drop user
db.dropUser("appUser")

// Get user information
db.getUser("appUser")

// List all users
db.getUsers()
```

### Custom Roles
```javascript
// Create custom role
db.createRole({
  role: "customRole",
  privileges: [
    {
      resource: { db: "myDatabase", collection: "users" },
      actions: ["find", "insert", "update"]
    },
    {
      resource: { db: "myDatabase", collection: "orders" },
      actions: ["find"]
    }
  ],
  roles: []
})

// Update role privileges
db.updateRole("customRole", {
  privileges: [
    {
      resource: { db: "myDatabase", collection: "" },
      actions: ["find", "insert", "update", "remove"]
    }
  ]
})

// Grant privileges to role
db.grantPrivilegesToRole("customRole", [
  {
    resource: { db: "myDatabase", collection: "logs" },
    actions: ["insert"]
  }
])

// Drop role
db.dropRole("customRole")

// Get role information
db.getRole("customRole", { showPrivileges: true })
```

### Authentication
```javascript
// Authenticate user
db.auth("username", "password")

// Logout
db.logout()

// Get current user
db.runCommand({ connectionStatus: 1 })
```

---

## Database Administration Commands

### Backup and Restore
```javascript
// Create backup using mongodump (command line)
// mongodump --db myDatabase --out /backup/

// Restore using mongorestore (command line)
// mongorestore --db myDatabase /backup/myDatabase/

// Export collection to JSON
// mongoexport --db myDatabase --collection users --out users.json

// Import collection from JSON
// mongoimport --db myDatabase --collection users --file users.json
```

### Compact and Repair
```javascript
// Compact collection (reclaim space)
db.runCommand({ compact: "users" })

// Repair database (offline operation via command line)
// mongod --repair --dbpath /data/db

// Convert collection to different storage engine
db.runCommand({
  convertToCapped: "users",
  size: 10485760  // 10MB
})
```

### Configuration
```javascript
// Get current configuration
db.adminCommand({ getCmdLineOpts: 1 })

// Set parameter
db.adminCommand({
  setParameter: 1,
  logLevel: 1
})

// Get parameter
db.adminCommand({
  getParameter: 1,
  logLevel: 1
})

// Get all parameters
db.adminCommand({ getParameter: "*" })
```

---

## Utility Commands and Functions

### Data Types
```javascript
// ObjectId
var objId = ObjectId()
var objIdFromString = ObjectId("507f1f77bcf86cd799439011")

// ISODate
var now = ISODate()
var specificDate = ISODate("2024-01-01T00:00:00Z")

// NumberInt (32-bit integer)
var intValue = NumberInt(42)

// NumberLong (64-bit integer)
var longValue = NumberLong("9223372036854775807")

// NumberDecimal (128-bit decimal)
var decimalValue = NumberDecimal("123.45")

// Binary data
var binData = BinData(0, "SGVsbG8gV29ybGQ=")

// UUID
var uuid = UUID()

// Regular Expression
var regex = /pattern/i
```

### Bulk Operations
```javascript
// Initialize bulk operation
var bulk = db.users.initializeUnorderedBulkOp()

// Add operations to bulk
bulk.insert({ name: "Alice", age: 25 })
bulk.find({ name: "Bob" }).updateOne({ $set: { age: 30 } })
bulk.find({ age: { $lt: 18 } }).remove()

// Execute bulk operation
bulk.execute()

// Ordered bulk operation
var orderedBulk = db.users.initializeOrderedBulkOp()
```

### Helpful Shell Commands
```javascript
// Clear screen
cls

// Exit shell
exit
// or
quit()

// Show help
help

// Load JavaScript file
load("/path/to/script.js")

// Print JSON
printjson(db.users.findOne())

// Sleep
sleep(1000)  // milliseconds

// Get hostname
hostname()

// Get current date
Date()

// Execute shell command (limited functionality)
run("date")
```

---

## Quick Reference Tables

### Query Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `$eq` | Equal to | `{ age: { $eq: 25 } }` |
| `$ne` | Not equal to | `{ age: { $ne: 25 } }` |
| `$gt` | Greater than | `{ age: { $gt: 25 } }` |
| `$gte` | Greater than or equal | `{ age: { $gte: 25 } }` |
| `$lt` | Less than | `{ age: { $lt: 25 } }` |
| `$lte` | Less than or equal | `{ age: { $lte: 25 } }` |
| `$in` | In array | `{ status: { $in: ["A", "B"] } }` |
| `$nin` | Not in array | `{ status: { $nin: ["A", "B"] } }` |

### Update Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `$set` | Set field value | `{ $set: { age: 26 } }` |
| `$unset` | Remove field | `{ $unset: { age: "" } }` |
| `$inc` | Increment by value | `{ $inc: { age: 1 } }` |
| `$mul` | Multiply by value | `{ $mul: { price: 1.1 } }` |
| `$rename` | Rename field | `{ $rename: { "name": "fullName" } }` |
| `$currentDate` | Set to current date | `{ $currentDate: { lastModified: true } }` |
| `$min` | Update if less than | `{ $min: { age: 25 } }` |
| `$max` | Update if greater than | `{ $max: { age: 25 } }` |

### Array Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `$push` | Add element to array | `{ $push: { tags: "new" } }` |
| `$pull` | Remove element from array | `{ $pull: { tags: "old" } }` |
| `$pop` | Remove first (-1) or last (1) | `{ $pop: { tags: 1 } }` |
| `$addToSet` | Add if not exists | `{ $addToSet: { tags: "unique" } }` |
| `$each` | Modify multiple elements | `{ $push: { tags: { $each: ["a", "b"] } } }` |

---

## Performance Tips

1. **Always create appropriate indexes** for frequently queried fields
2. **Use projection** to return only needed fields
3. **Limit results** when possible with `.limit()`
4. **Use aggregation** instead of multiple queries when possible
5. **Monitor with explain()** to understand query performance
6. **Use covered queries** where indexes contain all queried fields
7. **Avoid $where and JavaScript expressions** in queries
8. **Use bulk operations** for multiple inserts/updates

---

*For more detailed information, refer to the official MongoDB documentation at https://docs.mongodb.com/*

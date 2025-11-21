# Appendix F: MongoDB Glossary

## Table of Contents
- [Core Concepts](#core-concepts)
- [Data Structures](#data-structures)
- [Operations](#operations)
- [Indexing](#indexing)
- [Replication](#replication)
- [Sharding](#sharding)
- [Transactions](#transactions)
- [Security](#security)
- [Performance](#performance)
- [Administration](#administration)

---

## Core Concepts

### Database
A container for collections. Each database has its own set of files on the file system. A single MongoDB deployment can host multiple databases.

**Example:**
```javascript
use myDatabase  // Switch to database
show dbs        // List all databases
```

### Collection
A grouping of MongoDB documents, analogous to a table in relational databases. Collections are schema-less, meaning documents within a collection can have different fields.

**Example:**
```javascript
db.users           // Reference to 'users' collection
db.createCollection("products")
```

### Document
A record in a MongoDB collection, stored in BSON format. Documents are composed of field-value pairs similar to JSON objects.

**Example:**
```javascript
{
  _id: ObjectId("507f1f77bcf86cd799439011"),
  name: "John Doe",
  age: 30,
  email: "john@example.com"
}
```

### Field
A key-value pair in a document. Fields are analogous to columns in relational databases but can be different across documents in the same collection.

**Example:**
```javascript
{
  username: "johndoe",    // Field: username
  email: "john@example.com"  // Field: email
}
```

### _id
A unique identifier for each document in a collection. MongoDB automatically creates an `_id` field with an ObjectId value if not specified. This field acts as the primary key.

**Example:**
```javascript
{
  _id: ObjectId("507f1f77bcf86cd799439011"),
  name: "Example"
}
```

### BSON
**Binary JSON** - A binary-encoded serialization of JSON-like documents. BSON extends JSON to include additional data types like Date, Binary data, and ObjectId.

**Features:**
- Efficient encoding/decoding
- Support for additional data types
- Traversable format
- Size prefix for quick scanning

### Namespace
The combination of database name and collection name, formatted as `database.collection`.

**Example:**
```
myDatabase.users
myDatabase.products
admin.system.version
```

---

## Data Structures

### Array
An ordered list of values. Arrays in MongoDB can contain values of different types, including nested documents and other arrays.

**Example:**
```javascript
{
  tags: ["mongodb", "database", "nosql"],
  scores: [95, 87, 92],
  addresses: [
    { street: "123 Main St", city: "NYC" },
    { street: "456 Park Ave", city: "LA" }
  ]
}
```

### Embedded Document
A document nested inside another document. Used to denormalize data and avoid joins.

**Example:**
```javascript
{
  name: "John Doe",
  address: {              // Embedded document
    street: "123 Main St",
    city: "New York",
    zipCode: "10001"
  }
}
```

### Reference
A way to link documents across collections using the value of one document's field (typically `_id`) in another document. Similar to foreign keys in relational databases.

**Example:**
```javascript
// Users collection
{
  _id: ObjectId("user123"),
  name: "John Doe"
}

// Orders collection
{
  _id: ObjectId("order456"),
  userId: ObjectId("user123"),  // Reference to user
  total: 100.00
}
```

### ObjectId
A 12-byte identifier typically used as the default value for `_id` fields. Composed of timestamp, machine identifier, process ID, and counter.

**Structure:**
- 4 bytes: Unix timestamp
- 5 bytes: Random value
- 3 bytes: Incrementing counter

**Example:**
```javascript
ObjectId("507f1f77bcf86cd799439011")
```

### Binary Data (BinData)
A BSON data type for storing binary data such as images, files, or encrypted data.

**Example:**
```javascript
{
  _id: ObjectId("..."),
  profileImage: BinData(0, "SGVsbG8gV29ybGQ=")
}
```

---

## Operations

### CRUD
**Create, Read, Update, Delete** - The four basic operations for working with data.

**Example:**
```javascript
// Create
db.users.insertOne({ name: "John" })

// Read
db.users.find({ name: "John" })

// Update
db.users.updateOne({ name: "John" }, { $set: { age: 30 } })

// Delete
db.users.deleteOne({ name: "John" })
```

### Query
An operation to retrieve documents from a collection based on specified criteria.

**Example:**
```javascript
db.users.find({ age: { $gte: 18 } })
```

### Projection
Specifying which fields to include or exclude in query results to reduce data transfer and improve performance.

**Example:**
```javascript
// Include only name and email, exclude _id
db.users.find({}, { name: 1, email: 1, _id: 0 })
```

### Cursor
A pointer to the result set of a query. Cursors allow iteration over query results and support methods like `sort()`, `limit()`, and `skip()`.

**Example:**
```javascript
const cursor = db.users.find()
cursor.forEach(doc => printjson(doc))
```

### Aggregation
A framework for performing data processing and transformation operations on documents. Uses a pipeline approach where documents pass through multiple stages.

**Example:**
```javascript
db.orders.aggregate([
  { $match: { status: "completed" } },
  { $group: { _id: "$userId", total: { $sum: "$amount" } } },
  { $sort: { total: -1 } }
])
```

### Pipeline
A sequence of data aggregation stages where each stage transforms the documents as they pass through.

**Example:**
```javascript
[
  { $match: { ... } },    // Stage 1: Filter
  { $group: { ... } },    // Stage 2: Group
  { $sort: { ... } }      // Stage 3: Sort
]
```

### Upsert
An operation that either updates an existing document or inserts a new one if no match is found. Combination of "update" and "insert".

**Example:**
```javascript
db.users.updateOne(
  { email: "john@example.com" },
  { $set: { name: "John Doe", lastLogin: new Date() } },
  { upsert: true }  // Insert if not found
)
```

### Bulk Write
An operation that performs multiple write operations (insert, update, delete) in a single batch, improving performance.

**Example:**
```javascript
db.users.bulkWrite([
  { insertOne: { document: { name: "Alice" } } },
  { updateOne: { filter: { name: "Bob" }, update: { $set: { age: 30 } } } },
  { deleteOne: { filter: { name: "Charlie" } } }
])
```

---

## Indexing

### Index
A data structure that improves query performance by allowing the database to quickly locate documents without scanning the entire collection.

**Example:**
```javascript
db.users.createIndex({ email: 1 })
```

### Compound Index
An index on multiple fields. The order of fields matters for query optimization.

**Example:**
```javascript
db.users.createIndex({ lastName: 1, firstName: 1 })
```

### Unique Index
An index that enforces uniqueness of values in the indexed field(s), preventing duplicate values.

**Example:**
```javascript
db.users.createIndex({ email: 1 }, { unique: true })
```

### Multikey Index
An index automatically created when indexing a field that contains an array. Each element of the array gets an index entry.

**Example:**
```javascript
db.articles.createIndex({ tags: 1 })
// Indexes each tag in the array
```

### Text Index
A specialized index for full-text search capabilities on string content.

**Example:**
```javascript
db.articles.createIndex({ title: "text", content: "text" })
db.articles.find({ $text: { $search: "mongodb tutorial" } })
```

### Geospatial Index
An index optimized for geospatial queries on location data. Supports 2d and 2dsphere indexes.

**Example:**
```javascript
db.places.createIndex({ location: "2dsphere" })
db.places.find({
  location: {
    $near: {
      $geometry: { type: "Point", coordinates: [-73.97, 40.77] },
      $maxDistance: 1000
    }
  }
})
```

### Hashed Index
An index that hashes the value of a field, commonly used as a shard key for even data distribution.

**Example:**
```javascript
db.users.createIndex({ userId: "hashed" })
```

### Wildcard Index
An index on all or specified fields within a document, useful for schemas with unpredictable field names.

**Example:**
```javascript
db.products.createIndex({ "attributes.$**": 1 })
```

### TTL Index
**Time To Live** index - Automatically removes documents after a specified time period.

**Example:**
```javascript
db.sessions.createIndex(
  { createdAt: 1 },
  { expireAfterSeconds: 3600 }  // Expire after 1 hour
)
```

### Covered Query
A query where all requested fields are in the index, allowing MongoDB to return results without examining documents.

**Example:**
```javascript
// Index: { username: 1, email: 1 }
db.users.find(
  { username: "john" },
  { username: 1, email: 1, _id: 0 }  // Covered by index
)
```

### Index Selectivity
The ratio of unique values to total documents. High selectivity means the index is more effective at narrowing results.

**Good selectivity:** Email addresses, usernames
**Poor selectivity:** Boolean fields, status with few values

---

## Replication

### Replica Set
A group of MongoDB servers that maintain the same data set, providing redundancy and high availability.

**Components:**
- Primary: Receives all write operations
- Secondaries: Replicate primary's data
- Arbiter: Participates in elections but doesn't hold data

**Example:**
```javascript
rs.initiate({
  _id: "myReplicaSet",
  members: [
    { _id: 0, host: "mongo1:27017" },
    { _id: 1, host: "mongo2:27017" },
    { _id: 2, host: "mongo3:27017" }
  ]
})
```

### Primary
The only member of a replica set that receives write operations. All reads are directed to the primary by default.

### Secondary
A member of a replica set that maintains a copy of the primary's data through replication. Can serve read operations if configured.

### Arbiter
A replica set member that participates in elections but does not hold data. Used to break ties in elections with an even number of data-bearing members.

**Example:**
```javascript
rs.addArb("mongo4:27017")
```

### Oplog
**Operations Log** - A capped collection that records all operations that modify data. Secondaries replicate by applying operations from the oplog.

**View oplog:**
```javascript
use local
db.oplog.rs.find().sort({ $natural: -1 }).limit(10)
```

### Priority
A setting that influences which member becomes primary during an election. Higher priority members are preferred.

**Example:**
```javascript
var config = rs.conf()
config.members[0].priority = 2  // Higher priority
rs.reconfig(config)
```

### Election
The process by which replica set members select a new primary when the current primary becomes unavailable.

### Heartbeat
Regular communication between replica set members to monitor availability and trigger elections if needed.

### Replication Lag
The delay between an operation on the primary and its application on a secondary.

**Check lag:**
```javascript
rs.printSlaveReplicationInfo()
```

### Read Preference
Setting that determines which members of a replica set handle read operations.

**Options:**
- `primary`: All reads from primary (default)
- `primaryPreferred`: Primary if available, otherwise secondary
- `secondary`: Only from secondaries
- `secondaryPreferred`: Secondary if available, otherwise primary
- `nearest`: Lowest network latency

**Example:**
```javascript
db.users.find().readPref("secondary")
```

### Write Concern
A setting that specifies the level of acknowledgment requested from MongoDB for write operations.

**Example:**
```javascript
db.users.insertOne(
  { name: "John" },
  { writeConcern: { w: "majority", wtimeout: 5000 } }
)
```

### Read Concern
A setting that specifies the consistency and isolation properties of data read from MongoDB.

**Levels:**
- `local`: Default, returns most recent data
- `available`: No guarantee data is majority committed
- `majority`: Only majority-committed data
- `linearizable`: Strongest guarantee
- `snapshot`: Read from snapshot (transactions)

---

## Sharding

### Sharding
The process of distributing data across multiple machines (shards) to support horizontal scaling and handle large data sets.

### Shard
A single MongoDB instance or replica set that holds a subset of the sharded data.

### Shard Key
The field(s) used to distribute documents across shards. Choice of shard key is critical for performance.

**Example:**
```javascript
sh.shardCollection("myDb.users", { userId: "hashed" })
```

### Chunk
A contiguous range of shard key values. MongoDB splits collections into chunks and distributes them across shards.

**Default chunk size:** 64MB (configurable)

### Balancer
A background process that automatically migrates chunks between shards to maintain even data distribution.

**Control balancer:**
```javascript
sh.startBalancer()
sh.stopBalancer()
sh.getBalancerState()
```

### mongos
A routing service that directs client requests to the appropriate shard(s). Applications connect to mongos instead of directly to shards.

### Config Server
A replica set that stores metadata about the sharded cluster, including chunk distribution and cluster configuration.

### Zone Sharding
Associating specific ranges of shard key values with specific shards, useful for geographic data distribution.

**Example:**
```javascript
sh.addShardTag("shard0", "US")
sh.addShardTag("shard1", "EU")
sh.addTagRange("myDb.users", { country: "US" }, { country: "US\uffff" }, "US")
```

### Hashed Sharding
A sharding strategy that uses a hash of the shard key value for distribution, providing even distribution.

**Example:**
```javascript
sh.shardCollection("myDb.users", { userId: "hashed" })
```

### Ranged Sharding
A sharding strategy that distributes documents based on ranges of shard key values.

**Example:**
```javascript
sh.shardCollection("myDb.orders", { orderDate: 1 })
```

---

## Transactions

### Multi-Document Transaction
A set of operations that execute atomically across multiple documents, collections, or databases. Provides ACID guarantees.

**Example:**
```javascript
const session = client.startSession()
session.startTransaction()
try {
  await db.accounts.updateOne(
    { _id: "A" },
    { $inc: { balance: -100 } },
    { session }
  )
  await db.accounts.updateOne(
    { _id: "B" },
    { $inc: { balance: 100 } },
    { session }
  )
  await session.commitTransaction()
} catch (error) {
  await session.abortTransaction()
  throw error
} finally {
  await session.endSession()
}
```

### Session
A client-side abstraction that groups operations together, required for multi-document transactions.

### ACID
**Atomicity, Consistency, Isolation, Durability** - Properties that guarantee reliable transaction processing.

- **Atomicity:** All or nothing
- **Consistency:** Valid state transitions
- **Isolation:** Concurrent transactions don't interfere
- **Durability:** Committed changes persist

### Snapshot Isolation
A transaction isolation level where transactions read from a consistent snapshot of data at the start of the transaction.

### Commit
Finalizing a transaction, making all changes permanent.

### Abort/Rollback
Canceling a transaction, reverting all changes made within it.

---

## Security

### Authentication
The process of verifying the identity of a client connecting to MongoDB.

**Mechanisms:**
- SCRAM-SHA-256 (default)
- x.509 certificates
- LDAP
- Kerberos

**Example:**
```javascript
db.auth("username", "password")
```

### Authorization
Determining what operations an authenticated user can perform. Implemented through role-based access control (RBAC).

### Role
A set of privileges that define what actions a user can perform on specific resources.

**Built-in roles:**
- `read`
- `readWrite`
- `dbAdmin`
- `userAdmin`
- `clusterAdmin`
- `root`

**Example:**
```javascript
db.createUser({
  user: "appUser",
  pwd: "password",
  roles: [{ role: "readWrite", db: "myDb" }]
})
```

### Privilege
A specific action allowed on a resource (database, collection).

**Example actions:**
- `find`
- `insert`
- `update`
- `remove`
- `createIndex`

### TLS/SSL
**Transport Layer Security/Secure Sockets Layer** - Encryption protocol for securing network communications.

**Enable TLS:**
```yaml
net:
  tls:
    mode: requireTLS
    certificateKeyFile: /path/to/cert.pem
```

### Encryption at Rest
Encrypting data files on disk to protect data if physical media is compromised.

**Enable (Enterprise):**
```yaml
security:
  enableEncryption: true
  encryptionKeyFile: /path/to/keyfile
```

### Client-Side Field Level Encryption (CSFLE)
Encrypting specific fields on the client side before sending to the server, ensuring sensitive data is never in plaintext on the server.

### Auditing
Recording database operations for compliance and security analysis (Enterprise feature).

**Enable:**
```yaml
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
```

### Keyfile
A file containing a shared secret used for internal authentication between replica set or sharded cluster members.

**Create keyfile:**
```bash
openssl rand -base64 756 > /etc/mongodb-keyfile
chmod 400 /etc/mongodb-keyfile
```

---

## Performance

### Working Set
The subset of data and indexes that applications access most frequently. Should fit in RAM for optimal performance.

### WiredTiger
The default storage engine in MongoDB, providing document-level concurrency control and compression.

**Features:**
- Document-level locking
- Compression (snappy, zlib, zstd)
- Checkpointing
- Journaling

### Cache
In-memory storage used by WiredTiger to hold frequently accessed data and indexes.

**Default size:** 50% of (RAM - 1GB) or 256MB, whichever is larger

### Journal
A write-ahead log that ensures data durability by recording operations before they're applied to data files.

### Compaction
The process of rewriting and defragmenting data files to reclaim disk space and improve performance.

**Run compaction:**
```javascript
db.runCommand({ compact: "collectionName" })
```

### Profiler
A tool that records slow operations for performance analysis.

**Enable:**
```javascript
db.setProfilingLevel(1, { slowms: 100 })  // Profile ops > 100ms
```

**View profiler data:**
```javascript
db.system.profile.find().sort({ ts: -1 })
```

### Explain Plan
Detailed information about how MongoDB executes a query, including index usage and performance metrics.

**Example:**
```javascript
db.users.find({ age: { $gte: 18 } }).explain("executionStats")
```

**Key metrics:**
- `executionTimeMillis`
- `totalKeysExamined`
- `totalDocsExamined`
- `nReturned`

---

## Administration

### mongod
The primary daemon process for MongoDB database server.

**Start mongod:**
```bash
mongod --config /etc/mongod.conf
```

### mongos
The routing service for sharded clusters.

**Start mongos:**
```bash
mongos --config /etc/mongos.conf
```

### mongosh
The MongoDB shell, an interactive JavaScript interface to MongoDB.

**Connect:**
```bash
mongosh "mongodb://localhost:27017"
```

### mongodump
A utility for creating binary exports of MongoDB databases.

**Example:**
```bash
mongodump --db myDatabase --out /backup/
```

### mongorestore
A utility for restoring data from mongodump backups.

**Example:**
```bash
mongorestore --db myDatabase /backup/myDatabase/
```

### mongoexport
A utility for exporting data to JSON or CSV format.

**Example:**
```bash
mongoexport --db myDb --collection users --out users.json
```

### mongoimport
A utility for importing data from JSON, CSV, or TSV files.

**Example:**
```bash
mongoimport --db myDb --collection users --file users.json
```

### mongostat
A utility that provides a quick overview of database statistics.

**Example:**
```bash
mongostat --host mongodb://localhost:27017
```

### mongotop
A utility that tracks the amount of time MongoDB spends reading and writing data.

**Example:**
```bash
mongotop --host mongodb://localhost:27017
```

### Feature Compatibility Version (FCV)
A setting that determines which features are available, allowing for controlled upgrades.

**Set FCV:**
```javascript
db.adminCommand({ setFeatureCompatibilityVersion: "7.0" })
```

### Capped Collection
A fixed-size collection that automatically overwrites oldest documents when it reaches its size limit. Maintains insertion order.

**Create:**
```javascript
db.createCollection("logs", { capped: true, size: 100000, max: 5000 })
```

### View
A read-only queryable object whose contents are defined by an aggregation pipeline on other collections.

**Create:**
```javascript
db.createView("activeUsers", "users", [
  { $match: { status: "active" } }
])
```

### Change Stream
A feature that allows applications to subscribe to real-time data changes on collections, databases, or entire deployments.

**Watch changes:**
```javascript
const changeStream = db.collection.watch()
changeStream.on('change', (change) => {
  console.log(change)
})
```

### Atlas
MongoDB's fully managed cloud database service (Database-as-a-Service).

### Ops Manager / Cloud Manager
MongoDB's management platforms for on-premise and cloud deployments, providing monitoring, backup, and automation.

---

## Acronyms and Abbreviations

- **ACID:** Atomicity, Consistency, Isolation, Durability
- **BSON:** Binary JSON
- **CRUD:** Create, Read, Update, Delete
- **CSFLE:** Client-Side Field Level Encryption
- **CSV:** Comma-Separated Values
- **DBaaS:** Database as a Service
- **FCV:** Feature Compatibility Version
- **HIPAA:** Health Insurance Portability and Accountability Act
- **JSON:** JavaScript Object Notation
- **LDAP:** Lightweight Directory Access Protocol
- **MVCC:** Multi-Version Concurrency Control
- **PCI DSS:** Payment Card Industry Data Security Standard
- **RBAC:** Role-Based Access Control
- **REST:** Representational State Transfer
- **SLA:** Service Level Agreement
- **SSL:** Secure Sockets Layer
- **TLS:** Transport Layer Security
- **TTL:** Time To Live
- **UUID:** Universally Unique Identifier
- **YAML:** YAML Ain't Markup Language

---

*This glossary provides definitions for common MongoDB terms. For more detailed information, refer to the official MongoDB documentation.*

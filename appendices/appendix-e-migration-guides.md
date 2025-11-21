# Appendix E: Migration Guides

## Table of Contents
- [SQL to MongoDB Migration](#sql-to-mongodb-migration)
- [PostgreSQL to MongoDB](#postgresql-to-mongodb)
- [MySQL to MongoDB](#mysql-to-mongodb)
- [Cassandra to MongoDB](#cassandra-to-mongodb)
- [Version Upgrade Guides](#version-upgrade-guides)
  - [MongoDB 4.x to 5.x](#mongodb-4x-to-5x)
  - [MongoDB 5.x to 6.x](#mongodb-5x-to-6x)
  - [MongoDB 6.x to 7.x](#mongodb-6x-to-7x)
- [Migration Best Practices](#migration-best-practices)
- [Common Migration Challenges](#common-migration-challenges)

---

## SQL to MongoDB Migration

### Terminology Mapping

| SQL | MongoDB | Description |
|-----|---------|-------------|
| Database | Database | Same concept |
| Table | Collection | Container for documents |
| Row | Document | Single record |
| Column | Field | Data attribute |
| Index | Index | Same concept |
| JOIN | `$lookup`, Embedding | Combining data |
| PRIMARY KEY | `_id` | Unique identifier |
| FOREIGN KEY | Reference | Document reference |
| Transaction | Transaction | Multi-document ACID |
| View | View | Read-only view |

### Schema Design Differences

#### SQL: Normalized Design
```sql
-- Users table
CREATE TABLE users (
    user_id INT PRIMARY KEY,
    username VARCHAR(50),
    email VARCHAR(100)
);

-- Orders table
CREATE TABLE orders (
    order_id INT PRIMARY KEY,
    user_id INT,
    order_date DATE,
    total DECIMAL(10,2),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- Order items table
CREATE TABLE order_items (
    item_id INT PRIMARY KEY,
    order_id INT,
    product_name VARCHAR(100),
    quantity INT,
    price DECIMAL(10,2),
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
);
```

#### MongoDB: Embedded Design
```javascript
// Embedded documents (denormalized)
{
  _id: ObjectId("..."),
  username: "johndoe",
  email: "john@example.com",
  orders: [
    {
      orderId: 1001,
      orderDate: ISODate("2024-01-15"),
      total: 150.00,
      items: [
        {
          productName: "Widget",
          quantity: 2,
          price: 50.00
        },
        {
          productName: "Gadget",
          quantity: 1,
          price: 50.00
        }
      ]
    }
  ]
}
```

#### MongoDB: Referenced Design (Normalized)
```javascript
// Users collection
{
  _id: ObjectId("user123"),
  username: "johndoe",
  email: "john@example.com"
}

// Orders collection
{
  _id: ObjectId("order456"),
  userId: ObjectId("user123"),
  orderDate: ISODate("2024-01-15"),
  total: 150.00,
  items: [
    {
      productName: "Widget",
      quantity: 2,
      price: 50.00
    }
  ]
}
```

### Query Translation

#### SELECT
```sql
-- SQL
SELECT * FROM users WHERE age >= 25;

SELECT username, email FROM users WHERE age >= 25;

SELECT * FROM users WHERE city = 'NYC' AND age >= 25;
```

```javascript
// MongoDB
db.users.find({ age: { $gte: 25 } })

db.users.find(
  { age: { $gte: 25 } },
  { username: 1, email: 1, _id: 0 }
)

db.users.find({
  city: 'NYC',
  age: { $gte: 25 }
})
```

#### INSERT
```sql
-- SQL
INSERT INTO users (username, email, age)
VALUES ('johndoe', 'john@example.com', 30);
```

```javascript
// MongoDB
db.users.insertOne({
  username: 'johndoe',
  email: 'john@example.com',
  age: 30
})
```

#### UPDATE
```sql
-- SQL
UPDATE users
SET age = 31
WHERE username = 'johndoe';
```

```javascript
// MongoDB
db.users.updateOne(
  { username: 'johndoe' },
  { $set: { age: 31 } }
)
```

#### DELETE
```sql
-- SQL
DELETE FROM users WHERE age < 18;
```

```javascript
// MongoDB
db.users.deleteMany({ age: { $lt: 18 } })
```

#### JOIN
```sql
-- SQL
SELECT u.username, o.order_date, o.total
FROM users u
INNER JOIN orders o ON u.user_id = o.user_id
WHERE u.city = 'NYC';
```

```javascript
// MongoDB
db.users.aggregate([
  {
    $match: { city: 'NYC' }
  },
  {
    $lookup: {
      from: 'orders',
      localField: '_id',
      foreignField: 'userId',
      as: 'orders'
    }
  },
  {
    $unwind: '$orders'
  },
  {
    $project: {
      username: 1,
      orderDate: '$orders.orderDate',
      total: '$orders.total'
    }
  }
])
```

#### GROUP BY
```sql
-- SQL
SELECT city, COUNT(*) as count, AVG(age) as avg_age
FROM users
GROUP BY city
HAVING COUNT(*) > 10;
```

```javascript
// MongoDB
db.users.aggregate([
  {
    $group: {
      _id: '$city',
      count: { $sum: 1 },
      avgAge: { $avg: '$age' }
    }
  },
  {
    $match: {
      count: { $gt: 10 }
    }
  }
])
```

### Migration Strategy

#### 1. Assessment Phase
```
✓ Analyze current SQL schema
✓ Identify relationships and join patterns
✓ Determine query patterns
✓ Assess data volume and growth
✓ Identify performance bottlenecks
```

#### 2. Design Phase
```javascript
// Decision: Embed vs Reference

// Embed when:
// - One-to-few relationships
// - Data is frequently accessed together
// - Data doesn't change frequently
// - Document size < 16MB

// Example: User profile with addresses
{
  _id: ObjectId("..."),
  username: "johndoe",
  addresses: [
    { type: "home", street: "123 Main St", city: "NYC" },
    { type: "work", street: "456 Office Blvd", city: "NYC" }
  ]
}

// Reference when:
// - One-to-many or many-to-many
// - Data is large or unbounded
// - Data changes frequently
// - Need to query independently

// Example: User and Orders (separate collections)
```

#### 3. Data Migration
```javascript
// ETL Script Example (Node.js)
const { MongoClient } = require('mongodb');
const mysql = require('mysql2/promise');

async function migrateUsers() {
  // Connect to MySQL
  const sqlConnection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'password',
    database: 'mydb'
  });

  // Connect to MongoDB
  const mongoClient = await MongoClient.connect('mongodb://localhost:27017');
  const db = mongoClient.db('mydb');

  // Fetch users from MySQL
  const [rows] = await sqlConnection.execute('SELECT * FROM users');

  // Transform and insert into MongoDB
  const users = rows.map(row => ({
    _id: row.user_id.toString(),
    username: row.username,
    email: row.email,
    age: row.age,
    createdAt: new Date(row.created_at),
    // Add any transformations
  }));

  // Bulk insert
  if (users.length > 0) {
    await db.collection('users').insertMany(users, { ordered: false });
  }

  console.log(`Migrated ${users.length} users`);

  await sqlConnection.end();
  await mongoClient.close();
}

migrateUsers().catch(console.error);
```

#### 4. Application Migration
```javascript
// Before (SQL)
const mysql = require('mysql2/promise');

async function getUserOrders(userId) {
  const connection = await mysql.createConnection(config);

  const [users] = await connection.execute(
    'SELECT * FROM users WHERE user_id = ?',
    [userId]
  );

  const [orders] = await connection.execute(
    'SELECT * FROM orders WHERE user_id = ?',
    [userId]
  );

  return { user: users[0], orders };
}

// After (MongoDB with embedding)
const { MongoClient } = require('mongodb');

async function getUserOrders(userId) {
  const client = await MongoClient.connect(mongoUri);
  const db = client.db('mydb');

  const user = await db.collection('users').findOne({
    _id: userId
  });

  // Orders are embedded in user document
  return user;
}
```

---

## PostgreSQL to MongoDB

### Specific Considerations

#### PostgreSQL Features → MongoDB Equivalents

| PostgreSQL | MongoDB | Notes |
|------------|---------|-------|
| JSONB | Native Document | Better performance in MongoDB |
| Arrays | Arrays | Native support in both |
| Full-text search | Text indexes, Atlas Search | Atlas Search more powerful |
| Triggers | Change Streams | Event-driven architecture |
| Stored Procedures | Aggregation Pipeline, Functions | Server-side execution |
| Materialized Views | Views, On-demand aggregation | Different refresh mechanisms |
| ACID Transactions | Multi-document transactions | MongoDB 4.0+ |

### Migration Example: PostgreSQL JSONB to MongoDB

```sql
-- PostgreSQL
CREATE TABLE events (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(50),
    event_data JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO events (event_type, event_data)
VALUES ('purchase', '{"product": "Widget", "price": 29.99, "quantity": 2}');

SELECT * FROM events WHERE event_data->>'product' = 'Widget';
```

```javascript
// MongoDB (much more natural)
db.events.insertOne({
  eventType: 'purchase',
  eventData: {
    product: 'Widget',
    price: 29.99,
    quantity: 2
  },
  createdAt: new Date()
})

db.events.find({ 'eventData.product': 'Widget' })
```

### Migration Script: PostgreSQL to MongoDB

```javascript
const { Client } = require('pg');
const { MongoClient } = require('mongodb');

async function migrateFromPostgres() {
  // PostgreSQL connection
  const pgClient = new Client({
    host: 'localhost',
    port: 5432,
    database: 'mydb',
    user: 'postgres',
    password: 'password'
  });

  await pgClient.connect();

  // MongoDB connection
  const mongoClient = await MongoClient.connect('mongodb://localhost:27017');
  const db = mongoClient.db('mydb');

  // Migrate users table
  const result = await pgClient.query('SELECT * FROM users');

  const users = result.rows.map(row => ({
    _id: row.id.toString(),
    username: row.username,
    email: row.email,
    profile: row.profile_data, // JSONB → native object
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }));

  await db.collection('users').insertMany(users);

  console.log(`Migrated ${users.length} users`);

  await pgClient.end();
  await mongoClient.close();
}
```

---

## MySQL to MongoDB

### MySQL-Specific Considerations

#### Data Type Mapping

| MySQL | MongoDB BSON | Notes |
|-------|--------------|-------|
| INT | Int32 | Use NumberInt() |
| BIGINT | Int64 | Use NumberLong() |
| DECIMAL | Decimal128 | Use NumberDecimal() |
| VARCHAR | String | UTF-8 by default |
| TEXT | String | No size limit in MongoDB |
| DATETIME | Date | ISODate() |
| BLOB | BinData | Binary data |
| JSON | Object | Native in MongoDB |
| ENUM | String | Use validation |

### Migration Script: MySQL to MongoDB

```javascript
const mysql = require('mysql2/promise');
const { MongoClient } = require('mongodb');

async function migrateMySQLToMongoDB() {
  // MySQL connection
  const mysqlConnection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'password',
    database: 'ecommerce'
  });

  // MongoDB connection
  const mongoClient = await MongoClient.connect('mongodb://localhost:27017');
  const db = mongoClient.db('ecommerce');

  try {
    // Migrate products
    const [products] = await mysqlConnection.execute('SELECT * FROM products');

    const mongoProducts = products.map(p => ({
      _id: p.product_id.toString(),
      name: p.product_name,
      description: p.description,
      price: parseFloat(p.price),
      categoryId: p.category_id.toString(),
      stock: p.stock_quantity,
      createdAt: p.created_at,
      updatedAt: p.updated_at
    }));

    await db.collection('products').insertMany(mongoProducts);

    // Migrate with relationships embedded
    const [orders] = await mysqlConnection.execute(`
      SELECT
        o.*,
        oi.order_item_id,
        oi.product_id,
        oi.quantity,
        oi.price as item_price
      FROM orders o
      LEFT JOIN order_items oi ON o.order_id = oi.order_id
    `);

    // Group order items by order
    const ordersMap = new Map();

    orders.forEach(row => {
      if (!ordersMap.has(row.order_id)) {
        ordersMap.set(row.order_id, {
          _id: row.order_id.toString(),
          userId: row.user_id.toString(),
          orderDate: row.order_date,
          status: row.status,
          total: parseFloat(row.total),
          items: []
        });
      }

      if (row.order_item_id) {
        ordersMap.get(row.order_id).items.push({
          productId: row.product_id.toString(),
          quantity: row.quantity,
          price: parseFloat(row.item_price)
        });
      }
    });

    await db.collection('orders').insertMany(Array.from(ordersMap.values()));

    console.log('Migration completed successfully');
  } finally {
    await mysqlConnection.end();
    await mongoClient.close();
  }
}
```

### Handling MySQL AUTO_INCREMENT

```javascript
// MySQL AUTO_INCREMENT
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50)
);

// MongoDB equivalent using counter collection
async function getNextSequence(db, sequenceName) {
  const result = await db.collection('counters').findOneAndUpdate(
    { _id: sequenceName },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );

  return result.value.seq;
}

// Usage
const userId = await getNextSequence(db, 'userId');
await db.collection('users').insertOne({
  _id: userId,
  username: 'johndoe'
});
```

---

## Cassandra to MongoDB

### Architecture Differences

| Cassandra | MongoDB |
|-----------|---------|
| Wide-column store | Document store |
| CQL (SQL-like) | MongoDB Query Language |
| Partition key + Clustering key | Shard key (if sharded) |
| Eventual consistency (tunable) | Configurable consistency |
| No joins | $lookup, embedding |
| Static columns | Embedded documents |

### Data Model Mapping

```cql
-- Cassandra
CREATE TABLE users_by_email (
    email TEXT PRIMARY KEY,
    user_id UUID,
    username TEXT,
    created_at TIMESTAMP
);

CREATE TABLE user_posts (
    user_id UUID,
    post_id TIMEUUID,
    title TEXT,
    content TEXT,
    PRIMARY KEY (user_id, post_id)
) WITH CLUSTERING ORDER BY (post_id DESC);
```

```javascript
// MongoDB

// Collection: users
{
  _id: UUID("..."),
  email: "user@example.com",
  username: "johndoe",
  createdAt: ISODate("2024-01-01")
}

// Index for email lookup
db.users.createIndex({ email: 1 }, { unique: true })

// Collection: posts (embedded or referenced)
{
  _id: ObjectId("..."),
  userId: UUID("..."),
  title: "Post Title",
  content: "Post content...",
  createdAt: ISODate("2024-01-15")
}

// Index for user's posts
db.posts.createIndex({ userId: 1, createdAt: -1 })
```

### Migration Strategy

```javascript
const cassandra = require('cassandra-driver');
const { MongoClient } = require('mongodb');
const { v4: uuidv4 } = require('uuid');

async function migrateCassandraToMongoDB() {
  // Cassandra connection
  const cassandraClient = new cassandra.Client({
    contactPoints: ['127.0.0.1'],
    localDataCenter: 'datacenter1',
    keyspace: 'mykeyspace'
  });

  // MongoDB connection
  const mongoClient = await MongoClient.connect('mongodb://localhost:27017');
  const db = mongoClient.db('mydb');

  try {
    // Query Cassandra
    const query = 'SELECT * FROM users_by_email';
    const result = await cassandraClient.execute(query);

    // Transform to MongoDB documents
    const users = result.rows.map(row => ({
      _id: row.user_id.toString(),
      email: row.email,
      username: row.username,
      createdAt: row.created_at
    }));

    // Insert into MongoDB
    if (users.length > 0) {
      await db.collection('users').insertMany(users, { ordered: false });
    }

    // Migrate time-series data (user_posts)
    const postsQuery = 'SELECT * FROM user_posts';
    const postsResult = await cassandraClient.execute(postsQuery);

    const posts = postsResult.rows.map(row => ({
      _id: row.post_id.toString(),
      userId: row.user_id.toString(),
      title: row.title,
      content: row.content,
      createdAt: new Date(row.post_id.getDate()) // TIMEUUID → Date
    }));

    if (posts.length > 0) {
      await db.collection('posts').insertMany(posts, { ordered: false });
    }

    console.log(`Migrated ${users.length} users and ${posts.length} posts`);
  } finally {
    await cassandraClient.shutdown();
    await mongoClient.close();
  }
}
```

---

## Version Upgrade Guides

### MongoDB 4.x to 5.x

#### Major Changes in MongoDB 5.0

1. **Time Series Collections**
2. **Versioned API**
3. **Native Time Series Support**
4. **Improved Resharding**
5. **Windows Support Changes**

#### Pre-Upgrade Checklist

- [ ] Backup all data
- [ ] Review release notes
- [ ] Test in non-production environment
- [ ] Check driver compatibility
- [ ] Update monitoring tools
- [ ] Plan rollback strategy

#### Upgrade Process

```bash
# 1. Upgrade to latest 4.4 patch release
sudo apt-get update
sudo apt-get install -y mongodb-org=4.4.28

# 2. Set Feature Compatibility Version to 4.4
mongosh
db.adminCommand({ setFeatureCompatibilityVersion: "4.4" })

# 3. Upgrade binaries to 5.0
sudo apt-get install -y mongodb-org=5.0.24

# 4. Restart MongoDB
sudo systemctl restart mongod

# 5. Set Feature Compatibility Version to 5.0
mongosh
db.adminCommand({ setFeatureCompatibilityVersion: "5.0" })
```

#### Replica Set Upgrade

```bash
# 1. Upgrade secondaries one at a time
# On each secondary:
sudo systemctl stop mongod
sudo apt-get install -y mongodb-org=5.0.24
sudo systemctl start mongod

# Wait for secondary to catch up
mongosh
rs.status()

# 2. Step down primary
rs.stepDown()

# 3. Upgrade old primary (now secondary)
sudo systemctl stop mongod
sudo apt-get install -y mongodb-org=5.0.24
sudo systemctl start mongod

# 4. Set FCV on new primary
db.adminCommand({ setFeatureCompatibilityVersion: "5.0" })
```

#### Application Updates

```javascript
// Use new Versioned API (optional but recommended)
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true
  }
});
```

---

### MongoDB 5.x to 6.x

#### Major Changes in MongoDB 6.0

1. **Queryable Encryption**
2. **Clustered Collections**
3. **Change Stream Enhancements**
4. **Time Series Improvements**
5. **Aggregation Pipeline Improvements**

#### Compatibility Changes

```javascript
// Remove deprecated features
// - MapReduce (use aggregation pipeline)
// - geoNear command (use $geoNear in aggregation)

// Before (deprecated in 5.0, removed in 6.0)
db.collection.mapReduce(
  function() { emit(this.category, this.price); },
  function(key, values) { return Array.sum(values); },
  { out: "results" }
);

// After (aggregation pipeline)
db.collection.aggregate([
  {
    $group: {
      _id: "$category",
      total: { $sum: "$price" }
    }
  },
  {
    $out: "results"
  }
]);
```

#### Upgrade Process

```bash
# 1. Ensure on latest 5.0 patch
sudo apt-get install -y mongodb-org=5.0.24

# 2. Set FCV to 5.0
db.adminCommand({ setFeatureCompatibilityVersion: "5.0" })

# 3. Upgrade to MongoDB 6.0
sudo apt-get install -y mongodb-org=6.0.13

# 4. Restart
sudo systemctl restart mongod

# 5. Set FCV to 6.0
db.adminCommand({ setFeatureCompatibilityVersion: "6.0" })
```

---

### MongoDB 6.x to 7.x

#### Major Changes in MongoDB 7.0

1. **Queryable Encryption Improvements**
2. **Compound Wildcard Indexes**
3. **Improved Query Performance**
4. **Time Series Collection Enhancements**
5. **Bulk Write API**

#### New Features

```javascript
// 1. Compound Wildcard Indexes
db.collection.createIndex({
  "userMetadata.$**": 1,
  "timestamp": -1
});

// 2. Improved Bulk Write
const operations = [
  { insertOne: { document: { name: "Alice" } } },
  { updateOne: { filter: { name: "Bob" }, update: { $set: { age: 30 } } } },
  { deleteOne: { filter: { name: "Charlie" } } }
];

await db.collection.bulkWrite(operations);

// 3. Time Series Improvements
db.createCollection("sensor_data", {
  timeseries: {
    timeField: "timestamp",
    metaField: "sensorId",
    granularity: "seconds"  // New granularity option
  }
});
```

#### Upgrade Process

```bash
# 1. Upgrade to latest 6.0 patch
sudo apt-get install -y mongodb-org=6.0.13

# 2. Set FCV to 6.0
db.adminCommand({ setFeatureCompatibilityVersion: "6.0" })

# 3. Upgrade to MongoDB 7.0
sudo apt-get install -y mongodb-org=7.0.5

# 4. Restart
sudo systemctl restart mongod

# 5. Set FCV to 7.0
db.adminCommand({ setFeatureCompatibilityVersion: "7.0" })
```

#### Driver Updates

```javascript
// Update MongoDB drivers
// Node.js
npm install mongodb@6.3.0

// Python
pip install pymongo==4.6.1

// Java
// Update pom.xml to mongodb-driver-sync 4.11.1
```

---

## Migration Best Practices

### 1. Planning

```
✓ Define clear objectives
✓ Assess current system
✓ Design target schema
✓ Create migration plan
✓ Establish success criteria
✓ Plan for rollback
```

### 2. Testing

```javascript
// Migration testing checklist
const testMigration = {
  dataIntegrity: [
    'Verify record counts match',
    'Spot check random samples',
    'Validate data types',
    'Check for data loss'
  ],
  performance: [
    'Benchmark queries',
    'Load testing',
    'Index effectiveness',
    'Response times'
  ],
  functionality: [
    'Test all CRUD operations',
    'Verify relationships',
    'Test edge cases',
    'Validate constraints'
  ]
};
```

### 3. Parallel Running

```javascript
// Dual-write pattern for gradual migration
async function createUser(userData) {
  try {
    // Write to old system (MySQL)
    await mysqlConnection.execute(
      'INSERT INTO users (username, email) VALUES (?, ?)',
      [userData.username, userData.email]
    );

    // Write to new system (MongoDB)
    await mongoDb.collection('users').insertOne(userData);

    return { success: true };
  } catch (error) {
    // Handle inconsistency
    console.error('Dual-write error:', error);
    throw error;
  }
}
```

### 4. Incremental Migration

```javascript
// Migrate in batches
async function migrateInBatches(collection, batchSize = 1000) {
  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    const [rows] = await sqlConnection.execute(
      `SELECT * FROM ${collection} LIMIT ? OFFSET ?`,
      [batchSize, offset]
    );

    if (rows.length === 0) {
      hasMore = false;
      break;
    }

    // Transform and insert
    const documents = rows.map(transformRow);
    await mongoDb.collection(collection).insertMany(documents);

    offset += batchSize;
    console.log(`Migrated ${offset} documents`);
  }
}
```

### 5. Data Validation

```javascript
// Validation script
async function validateMigration() {
  // Check counts
  const [sqlCount] = await sqlConnection.execute('SELECT COUNT(*) as count FROM users');
  const mongoCount = await mongoDb.collection('users').countDocuments();

  console.log(`SQL count: ${sqlCount[0].count}`);
  console.log(`MongoDB count: ${mongoCount}`);

  if (sqlCount[0].count !== mongoCount) {
    console.error('Count mismatch!');
    return false;
  }

  // Spot check random samples
  const [randomRows] = await sqlConnection.execute(
    'SELECT * FROM users ORDER BY RAND() LIMIT 100'
  );

  for (const row of randomRows) {
    const mongoDoc = await mongoDb.collection('users').findOne({
      _id: row.id.toString()
    });

    if (!mongoDoc) {
      console.error(`Missing document: ${row.id}`);
      return false;
    }

    // Compare fields
    if (mongoDoc.username !== row.username || mongoDoc.email !== row.email) {
      console.error(`Data mismatch for user: ${row.id}`);
      return false;
    }
  }

  console.log('Validation passed!');
  return true;
}
```

---

## Common Migration Challenges

### 1. Schema Design

**Challenge:** Translating normalized SQL to document model

**Solution:**
- Analyze query patterns
- Embed frequently accessed together data
- Reference large or unbounded data
- Use hybrid approach when needed

### 2. Data Consistency

**Challenge:** Maintaining consistency during migration

**Solution:**
```javascript
// Use transactions for critical operations
const session = client.startSession();

try {
  await session.withTransaction(async () => {
    await db.collection('users').insertOne(userData, { session });
    await db.collection('profiles').insertOne(profileData, { session });
  });
} finally {
  await session.endSession();
}
```

### 3. Performance

**Challenge:** Slow migration for large datasets

**Solution:**
```javascript
// Parallel processing
const { Worker } = require('worker_threads');

async function parallelMigration(totalRecords, workers = 4) {
  const recordsPerWorker = Math.ceil(totalRecords / workers);

  const promises = Array.from({ length: workers }, (_, i) => {
    return new Promise((resolve, reject) => {
      const worker = new Worker('./migrationWorker.js', {
        workerData: {
          offset: i * recordsPerWorker,
          limit: recordsPerWorker
        }
      });

      worker.on('message', resolve);
      worker.on('error', reject);
    });
  });

  await Promise.all(promises);
}
```

### 4. Downtime

**Challenge:** Minimizing downtime during migration

**Solution:**
- Use dual-write pattern
- Implement feature flags
- Gradual rollout
- Blue-green deployment

### 5. Data Type Mismatches

**Challenge:** Different data types between systems

**Solution:**
```javascript
// Type conversion utilities
const typeConverters = {
  date: (sqlDate) => new Date(sqlDate),
  decimal: (sqlDecimal) => NumberDecimal(sqlDecimal.toString()),
  bigint: (sqlBigint) => NumberLong(sqlBigint.toString()),
  json: (sqlJson) => JSON.parse(sqlJson),
  boolean: (sqlBool) => Boolean(sqlBool)
};

function convertTypes(row, schema) {
  const converted = {};

  for (const [key, value] of Object.entries(row)) {
    const converter = typeConverters[schema[key]];
    converted[key] = converter ? converter(value) : value;
  }

  return converted;
}
```

---

## Migration Checklist

### Pre-Migration
- [ ] Create comprehensive backup
- [ ] Document current schema
- [ ] Design target schema
- [ ] Create migration scripts
- [ ] Test migration in staging
- [ ] Prepare rollback plan
- [ ] Update monitoring and alerting
- [ ] Train team on new system

### During Migration
- [ ] Monitor migration progress
- [ ] Validate data continuously
- [ ] Handle errors gracefully
- [ ] Log all operations
- [ ] Monitor system resources
- [ ] Be ready to rollback

### Post-Migration
- [ ] Validate data integrity
- [ ] Performance testing
- [ ] Update documentation
- [ ] Monitor for issues
- [ ] Optimize indexes
- [ ] Archive old system
- [ ] Post-mortem review

---

*For more detailed information, refer to the official MongoDB documentation and migration tools.*

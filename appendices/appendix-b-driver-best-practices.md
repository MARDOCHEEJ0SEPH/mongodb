# Appendix B: MongoDB Driver Best Practices

## Table of Contents
- [Node.js Driver](#nodejs-driver)
- [Python (PyMongo) Driver](#python-pymongo-driver)
- [Java Driver](#java-driver)
- [Go Driver](#go-driver)
- [Connection Pooling](#connection-pooling)
- [Error Handling Patterns](#error-handling-patterns)
- [Transaction Patterns](#transaction-patterns)
- [Performance Optimization](#performance-optimization)

---

## Node.js Driver

### Installation and Setup

```bash
# Install MongoDB Node.js driver
npm install mongodb

# Install with TypeScript support
npm install mongodb @types/mongodb
```

### Connection Management

#### Basic Connection
```javascript
const { MongoClient } = require('mongodb');

// Connection URI
const uri = 'mongodb://localhost:27017';

// Create client
const client = new MongoClient(uri, {
  maxPoolSize: 50,
  minPoolSize: 10,
  maxIdleTimeMS: 30000,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
});

// Connect to MongoDB
async function connectToMongo() {
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    return client;
  } catch (error) {
    console.error('Connection error:', error);
    throw error;
  }
}
```

#### Connection Pool Configuration
```javascript
const client = new MongoClient(uri, {
  // Connection Pool Settings
  maxPoolSize: 50,              // Maximum connections
  minPoolSize: 10,              // Minimum connections
  maxIdleTimeMS: 30000,         // Close idle connections after 30s
  waitQueueTimeoutMS: 5000,     // Wait 5s for connection from pool

  // Server Selection
  serverSelectionTimeoutMS: 5000,

  // Socket Settings
  socketTimeoutMS: 45000,       // Close socket after 45s of inactivity

  // Replica Set Settings
  replicaSet: 'myReplicaSet',
  readPreference: 'secondaryPreferred',

  // Write Concern
  w: 'majority',
  wtimeoutMS: 5000,

  // Read Concern
  readConcernLevel: 'majority',

  // Compression
  compressors: ['snappy', 'zlib'],

  // Retry Settings
  retryWrites: true,
  retryReads: true,
});
```

#### Singleton Pattern
```javascript
// db.js - Database connection singleton
let cachedClient = null;
let cachedDb = null;

async function connectToDatabase() {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  const client = new MongoClient(process.env.MONGODB_URI, {
    maxPoolSize: 50,
    minPoolSize: 10,
  });

  await client.connect();
  const db = client.db(process.env.DB_NAME);

  cachedClient = client;
  cachedDb = db;

  return { client, db };
}

module.exports = { connectToDatabase };
```

### CRUD Operations Best Practices

#### Insert Operations
```javascript
// Single insert with error handling
async function createUser(userData) {
  const { db } = await connectToDatabase();

  try {
    const result = await db.collection('users').insertOne({
      ...userData,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return {
      success: true,
      userId: result.insertedId,
    };
  } catch (error) {
    if (error.code === 11000) {
      // Duplicate key error
      throw new Error('User already exists');
    }
    throw error;
  }
}

// Bulk insert with ordered: false for better performance
async function createMultipleUsers(users) {
  const { db } = await connectToDatabase();

  const usersWithTimestamps = users.map(user => ({
    ...user,
    createdAt: new Date(),
    updatedAt: new Date(),
  }));

  try {
    const result = await db.collection('users').insertMany(
      usersWithTimestamps,
      { ordered: false }  // Continue on error
    );

    return {
      success: true,
      insertedCount: result.insertedCount,
      insertedIds: result.insertedIds,
    };
  } catch (error) {
    // Handle partial success
    if (error.writeErrors) {
      return {
        success: false,
        insertedCount: error.result.insertedCount,
        errors: error.writeErrors,
      };
    }
    throw error;
  }
}
```

#### Find Operations
```javascript
// Find with pagination and projection
async function getUsers(page = 1, limit = 20, filters = {}) {
  const { db } = await connectToDatabase();
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    db.collection('users')
      .find(filters)
      .project({ password: 0 })  // Exclude sensitive fields
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    db.collection('users').countDocuments(filters),
  ]);

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
}

// Find with cursor for large datasets
async function processLargeDataset() {
  const { db } = await connectToDatabase();
  const cursor = db.collection('logs').find({
    timestamp: { $gte: new Date('2024-01-01') },
  });

  try {
    for await (const doc of cursor) {
      // Process each document
      await processDocument(doc);
    }
  } finally {
    await cursor.close();
  }
}
```

#### Update Operations
```javascript
// Update with optimistic locking
async function updateUser(userId, updates, version) {
  const { db } = await connectToDatabase();

  const result = await db.collection('users').findOneAndUpdate(
    {
      _id: new ObjectId(userId),
      version: version,  // Optimistic lock
    },
    {
      $set: {
        ...updates,
        updatedAt: new Date(),
      },
      $inc: { version: 1 },
    },
    {
      returnDocument: 'after',
      projection: { password: 0 },
    }
  );

  if (!result.value) {
    throw new Error('Update conflict or user not found');
  }

  return result.value;
}

// Bulk update operations
async function bulkUpdateUsers(updates) {
  const { db } = await connectToDatabase();

  const bulkOps = updates.map(({ userId, data }) => ({
    updateOne: {
      filter: { _id: new ObjectId(userId) },
      update: {
        $set: {
          ...data,
          updatedAt: new Date(),
        },
      },
    },
  }));

  const result = await db.collection('users').bulkWrite(bulkOps, {
    ordered: false,
  });

  return {
    matchedCount: result.matchedCount,
    modifiedCount: result.modifiedCount,
  };
}
```

### Aggregation Patterns
```javascript
// Complex aggregation with proper typing
async function getUserStatistics(startDate, endDate) {
  const { db } = await connectToDatabase();

  const pipeline = [
    {
      $match: {
        createdAt: {
          $gte: startDate,
          $lte: endDate,
        },
        status: 'active',
      },
    },
    {
      $lookup: {
        from: 'orders',
        localField: '_id',
        foreignField: 'userId',
        as: 'orders',
      },
    },
    {
      $addFields: {
        orderCount: { $size: '$orders' },
        totalSpent: { $sum: '$orders.amount' },
      },
    },
    {
      $group: {
        _id: '$country',
        userCount: { $sum: 1 },
        avgOrderCount: { $avg: '$orderCount' },
        totalRevenue: { $sum: '$totalSpent' },
      },
    },
    {
      $sort: { totalRevenue: -1 },
    },
  ];

  const results = await db.collection('users')
    .aggregate(pipeline)
    .toArray();

  return results;
}

// Aggregation with cursor for memory efficiency
async function streamAggregation() {
  const { db } = await connectToDatabase();

  const cursor = db.collection('events').aggregate([
    { $match: { type: 'purchase' } },
    { $group: { _id: '$product', count: { $sum: 1 } } },
  ], {
    allowDiskUse: true,  // Use disk for large datasets
    batchSize: 1000,
  });

  for await (const doc of cursor) {
    // Stream processing
    console.log(doc);
  }
}
```

### Transaction Patterns
```javascript
// Multi-document transaction
async function transferFunds(fromAccountId, toAccountId, amount) {
  const { client, db } = await connectToDatabase();
  const session = client.startSession();

  try {
    await session.withTransaction(async () => {
      const accounts = db.collection('accounts');

      // Debit from account
      const debitResult = await accounts.updateOne(
        {
          _id: new ObjectId(fromAccountId),
          balance: { $gte: amount },
        },
        {
          $inc: { balance: -amount },
        },
        { session }
      );

      if (debitResult.matchedCount === 0) {
        throw new Error('Insufficient funds');
      }

      // Credit to account
      await accounts.updateOne(
        { _id: new ObjectId(toAccountId) },
        { $inc: { balance: amount } },
        { session }
      );

      // Record transaction
      await db.collection('transactions').insertOne(
        {
          from: fromAccountId,
          to: toAccountId,
          amount,
          timestamp: new Date(),
        },
        { session }
      );
    }, {
      readPreference: 'primary',
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' },
      maxCommitTimeMS: 30000,
    });

    return { success: true };
  } catch (error) {
    console.error('Transaction failed:', error);
    throw error;
  } finally {
    await session.endSession();
  }
}
```

### Change Streams
```javascript
// Watch for changes
async function watchUserChanges() {
  const { db } = await connectToDatabase();

  const changeStream = db.collection('users').watch([
    {
      $match: {
        'operationType': { $in: ['insert', 'update', 'replace'] },
      },
    },
  ], {
    fullDocument: 'updateLookup',
  });

  changeStream.on('change', (change) => {
    console.log('Change detected:', change);

    switch (change.operationType) {
      case 'insert':
        handleNewUser(change.fullDocument);
        break;
      case 'update':
        handleUserUpdate(change.fullDocument);
        break;
      case 'delete':
        handleUserDeletion(change.documentKey);
        break;
    }
  });

  changeStream.on('error', (error) => {
    console.error('Change stream error:', error);
    // Implement reconnection logic
  });

  // Graceful shutdown
  process.on('SIGINT', async () => {
    await changeStream.close();
    process.exit();
  });
}
```

### Error Handling
```javascript
// Comprehensive error handling
async function robustOperation(data) {
  const { db } = await connectToDatabase();

  try {
    return await db.collection('items').insertOne(data);
  } catch (error) {
    // Duplicate key error
    if (error.code === 11000) {
      throw new Error('Item already exists');
    }

    // Write concern error
    if (error.code === 100) {
      throw new Error('Write concern timeout');
    }

    // Network error
    if (error.name === 'MongoNetworkError') {
      // Implement retry logic
      return await retryOperation(() =>
        db.collection('items').insertOne(data)
      );
    }

    // Topology error
    if (error.name === 'MongoTopologyClosedError') {
      // Reconnect
      await reconnectToDatabase();
      return await db.collection('items').insertOne(data);
    }

    throw error;
  }
}

// Retry helper
async function retryOperation(operation, maxRetries = 3, delay = 1000) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await operation();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, delay * (i + 1)));
    }
  }
}
```

---

## Python (PyMongo) Driver

### Installation and Setup

```bash
# Install PyMongo
pip install pymongo

# Install with extras
pip install pymongo[srv,encryption,snappy,zstd]
```

### Connection Management

#### Basic Connection
```python
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure
import os

# Connection URI
uri = os.getenv('MONGODB_URI', 'mongodb://localhost:27017')

# Create client
client = MongoClient(
    uri,
    maxPoolSize=50,
    minPoolSize=10,
    maxIdleTimeMS=30000,
    serverSelectionTimeoutMS=5000,
    retryWrites=True,
    retryReads=True,
)

# Test connection
try:
    client.admin.command('ping')
    print('Connected to MongoDB')
except ConnectionFailure:
    print('Failed to connect to MongoDB')
```

#### Context Manager Pattern
```python
from contextlib import contextmanager
from pymongo import MongoClient

class MongoDBConnection:
    def __init__(self, uri, db_name):
        self.uri = uri
        self.db_name = db_name
        self.client = None
        self.db = None

    def __enter__(self):
        self.client = MongoClient(self.uri)
        self.db = self.client[self.db_name]
        return self.db

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self.client:
            self.client.close()

# Usage
with MongoDBConnection(uri, 'mydb') as db:
    result = db.users.find_one({'email': 'user@example.com'})
```

#### Singleton Pattern
```python
class DatabaseConnection:
    _instance = None
    _client = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def get_client(self, uri=None):
        if self._client is None:
            uri = uri or os.getenv('MONGODB_URI')
            self._client = MongoClient(
                uri,
                maxPoolSize=50,
                minPoolSize=10,
            )
        return self._client

    def get_database(self, db_name):
        client = self.get_client()
        return client[db_name]

# Usage
db_conn = DatabaseConnection()
db = db_conn.get_database('mydb')
```

### CRUD Operations Best Practices

#### Insert Operations
```python
from pymongo.errors import DuplicateKeyError, BulkWriteError
from datetime import datetime
from bson import ObjectId

def create_user(db, user_data):
    """Create a single user with error handling"""
    try:
        user_data['created_at'] = datetime.utcnow()
        user_data['updated_at'] = datetime.utcnow()

        result = db.users.insert_one(user_data)
        return {
            'success': True,
            'user_id': str(result.inserted_id)
        }
    except DuplicateKeyError:
        return {
            'success': False,
            'error': 'User already exists'
        }

def bulk_create_users(db, users):
    """Bulk insert with error handling"""
    from pymongo import InsertOne

    operations = [
        InsertOne({
            **user,
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        })
        for user in users
    ]

    try:
        result = db.users.bulk_write(operations, ordered=False)
        return {
            'success': True,
            'inserted_count': result.inserted_count
        }
    except BulkWriteError as e:
        return {
            'success': False,
            'inserted_count': e.details['nInserted'],
            'errors': e.details['writeErrors']
        }
```

#### Find Operations
```python
def get_users_paginated(db, page=1, limit=20, filters=None):
    """Get users with pagination"""
    filters = filters or {}
    skip = (page - 1) * limit

    cursor = db.users.find(
        filters,
        {'password': 0}  # Exclude password
    ).sort('created_at', -1).skip(skip).limit(limit)

    users = list(cursor)
    total = db.users.count_documents(filters)

    return {
        'users': users,
        'pagination': {
            'page': page,
            'limit': limit,
            'total': total,
            'pages': (total + limit - 1) // limit
        }
    }

def process_large_dataset(db, query):
    """Process large dataset with cursor"""
    cursor = db.logs.find(query).batch_size(1000)

    try:
        for document in cursor:
            # Process each document
            process_document(document)
    finally:
        cursor.close()
```

#### Update Operations
```python
def update_user(db, user_id, updates, version):
    """Update with optimistic locking"""
    result = db.users.find_one_and_update(
        {
            '_id': ObjectId(user_id),
            'version': version
        },
        {
            '$set': {
                **updates,
                'updated_at': datetime.utcnow()
            },
            '$inc': {'version': 1}
        },
        return_document=True,
        projection={'password': 0}
    )

    if result is None:
        raise ValueError('Update conflict or user not found')

    return result

def bulk_update_users(db, updates):
    """Bulk update operations"""
    from pymongo import UpdateOne

    operations = [
        UpdateOne(
            {'_id': ObjectId(user_id)},
            {
                '$set': {
                    **data,
                    'updated_at': datetime.utcnow()
                }
            }
        )
        for user_id, data in updates
    ]

    result = db.users.bulk_write(operations, ordered=False)
    return {
        'matched_count': result.matched_count,
        'modified_count': result.modified_count
    }
```

### Aggregation Patterns
```python
def get_user_statistics(db, start_date, end_date):
    """Complex aggregation pipeline"""
    pipeline = [
        {
            '$match': {
                'created_at': {
                    '$gte': start_date,
                    '$lte': end_date
                },
                'status': 'active'
            }
        },
        {
            '$lookup': {
                'from': 'orders',
                'localField': '_id',
                'foreignField': 'user_id',
                'as': 'orders'
            }
        },
        {
            '$addFields': {
                'order_count': {'$size': '$orders'},
                'total_spent': {'$sum': '$orders.amount'}
            }
        },
        {
            '$group': {
                '_id': '$country',
                'user_count': {'$sum': 1},
                'avg_order_count': {'$avg': '$order_count'},
                'total_revenue': {'$sum': '$total_spent'}
            }
        },
        {
            '$sort': {'total_revenue': -1}
        }
    ]

    results = list(db.users.aggregate(pipeline, allowDiskUse=True))
    return results
```

### Transaction Patterns
```python
from pymongo.errors import OperationFailure

def transfer_funds(db, from_account_id, to_account_id, amount):
    """Multi-document transaction"""
    with db.client.start_session() as session:
        with session.start_transaction(
            read_concern={'level': 'snapshot'},
            write_concern={'w': 'majority'},
            read_preference='primary'
        ):
            try:
                # Debit from account
                debit_result = db.accounts.update_one(
                    {
                        '_id': ObjectId(from_account_id),
                        'balance': {'$gte': amount}
                    },
                    {'$inc': {'balance': -amount}},
                    session=session
                )

                if debit_result.matched_count == 0:
                    raise ValueError('Insufficient funds')

                # Credit to account
                db.accounts.update_one(
                    {'_id': ObjectId(to_account_id)},
                    {'$inc': {'balance': amount}},
                    session=session
                )

                # Record transaction
                db.transactions.insert_one(
                    {
                        'from': from_account_id,
                        'to': to_account_id,
                        'amount': amount,
                        'timestamp': datetime.utcnow()
                    },
                    session=session
                )

                return {'success': True}

            except Exception as e:
                session.abort_transaction()
                raise
```

### Change Streams
```python
def watch_user_changes(db):
    """Watch for collection changes"""
    pipeline = [
        {
            '$match': {
                'operationType': {'$in': ['insert', 'update', 'replace']}
            }
        }
    ]

    with db.users.watch(pipeline, full_document='updateLookup') as stream:
        for change in stream:
            operation = change['operationType']

            if operation == 'insert':
                handle_new_user(change['fullDocument'])
            elif operation == 'update':
                handle_user_update(change['fullDocument'])
            elif operation == 'delete':
                handle_user_deletion(change['documentKey'])
```

---

## Java Driver

### Installation (Maven)

```xml
<dependency>
    <groupId>org.mongodb</groupId>
    <artifactId>mongodb-driver-sync</artifactId>
    <version>4.11.0</version>
</dependency>

<!-- For reactive programming -->
<dependency>
    <groupId>org.mongodb</groupId>
    <artifactId>mongodb-driver-reactivestreams</artifactId>
    <version>4.11.0</version>
</dependency>
```

### Connection Management

```java
import com.mongodb.ConnectionString;
import com.mongodb.MongoClientSettings;
import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import com.mongodb.client.MongoDatabase;
import com.mongodb.connection.ConnectionPoolSettings;
import java.util.concurrent.TimeUnit;

public class MongoDBConnection {
    private static MongoClient mongoClient;

    public static MongoClient getClient() {
        if (mongoClient == null) {
            ConnectionString connectionString = new ConnectionString(
                System.getenv("MONGODB_URI")
            );

            ConnectionPoolSettings poolSettings = ConnectionPoolSettings.builder()
                .maxSize(50)
                .minSize(10)
                .maxWaitTime(5000, TimeUnit.MILLISECONDS)
                .maxConnectionIdleTime(30000, TimeUnit.MILLISECONDS)
                .build();

            MongoClientSettings settings = MongoClientSettings.builder()
                .applyConnectionString(connectionString)
                .applyToConnectionPoolSettings(builder ->
                    builder.applySettings(poolSettings)
                )
                .retryWrites(true)
                .retryReads(true)
                .build();

            mongoClient = MongoClients.create(settings);
        }
        return mongoClient;
    }

    public static MongoDatabase getDatabase(String dbName) {
        return getClient().getDatabase(dbName);
    }

    public static void close() {
        if (mongoClient != null) {
            mongoClient.close();
        }
    }
}
```

### CRUD Operations

```java
import com.mongodb.client.MongoCollection;
import com.mongodb.client.model.Filters;
import com.mongodb.client.model.Updates;
import com.mongodb.client.result.InsertOneResult;
import org.bson.Document;
import org.bson.types.ObjectId;
import java.util.Date;

public class UserRepository {
    private final MongoCollection<Document> collection;

    public UserRepository(MongoDatabase database) {
        this.collection = database.getCollection("users");
    }

    // Insert
    public String createUser(String name, String email) {
        Document user = new Document()
            .append("name", name)
            .append("email", email)
            .append("createdAt", new Date())
            .append("updatedAt", new Date());

        InsertOneResult result = collection.insertOne(user);
        return result.getInsertedId().asObjectId().getValue().toString();
    }

    // Find
    public Document findUserByEmail(String email) {
        return collection.find(Filters.eq("email", email)).first();
    }

    // Update
    public void updateUser(String userId, String newEmail) {
        collection.updateOne(
            Filters.eq("_id", new ObjectId(userId)),
            Updates.combine(
                Updates.set("email", newEmail),
                Updates.currentDate("updatedAt")
            )
        );
    }

    // Delete
    public void deleteUser(String userId) {
        collection.deleteOne(Filters.eq("_id", new ObjectId(userId)));
    }
}
```

---

## Go Driver

### Installation

```bash
go get go.mongodb.org/mongo-driver/mongo
```

### Connection Management

```go
package database

import (
    "context"
    "go.mongodb.org/mongo-driver/mongo"
    "go.mongodb.org/mongo-driver/mongo/options"
    "go.mongodb.org/mongo-driver/mongo/readpref"
    "log"
    "time"
)

var client *mongo.Client

func Connect(uri string) error {
    ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
    defer cancel()

    clientOptions := options.Client().
        ApplyURI(uri).
        SetMaxPoolSize(50).
        SetMinPoolSize(10).
        SetMaxConnIdleTime(30 * time.Second).
        SetRetryWrites(true).
        SetRetryReads(true)

    var err error
    client, err = mongo.Connect(ctx, clientOptions)
    if err != nil {
        return err
    }

    // Ping to verify connection
    if err = client.Ping(ctx, readpref.Primary()); err != nil {
        return err
    }

    log.Println("Connected to MongoDB")
    return nil
}

func GetClient() *mongo.Client {
    return client
}

func GetDatabase(name string) *mongo.Database {
    return client.Database(name)
}

func Disconnect() error {
    ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
    defer cancel()
    return client.Disconnect(ctx)
}
```

### CRUD Operations

```go
package repository

import (
    "context"
    "go.mongodb.org/mongo-driver/bson"
    "go.mongodb.org/mongo-driver/bson/primitive"
    "go.mongodb.org/mongo-driver/mongo"
    "time"
)

type User struct {
    ID        primitive.ObjectID `bson:"_id,omitempty"`
    Name      string             `bson:"name"`
    Email     string             `bson:"email"`
    CreatedAt time.Time          `bson:"created_at"`
    UpdatedAt time.Time          `bson:"updated_at"`
}

type UserRepository struct {
    collection *mongo.Collection
}

func NewUserRepository(db *mongo.Database) *UserRepository {
    return &UserRepository{
        collection: db.Collection("users"),
    }
}

func (r *UserRepository) Create(ctx context.Context, user *User) error {
    user.CreatedAt = time.Now()
    user.UpdatedAt = time.Now()

    result, err := r.collection.InsertOne(ctx, user)
    if err != nil {
        return err
    }

    user.ID = result.InsertedID.(primitive.ObjectID)
    return nil
}

func (r *UserRepository) FindByEmail(ctx context.Context, email string) (*User, error) {
    var user User
    err := r.collection.FindOne(ctx, bson.M{"email": email}).Decode(&user)
    if err != nil {
        return nil, err
    }
    return &user, nil
}

func (r *UserRepository) Update(ctx context.Context, id primitive.ObjectID, updates bson.M) error {
    updates["updated_at"] = time.Now()

    _, err := r.collection.UpdateOne(
        ctx,
        bson.M{"_id": id},
        bson.M{"$set": updates},
    )
    return err
}

func (r *UserRepository) Delete(ctx context.Context, id primitive.ObjectID) error {
    _, err := r.collection.DeleteOne(ctx, bson.M{"_id": id})
    return err
}
```

---

## Connection Pooling

### Best Practices

1. **Set appropriate pool sizes** based on your workload
2. **Reuse client instances** - don't create new clients per request
3. **Monitor pool metrics** to detect issues
4. **Configure timeouts** appropriately
5. **Handle connection failures** gracefully

### Recommended Settings

```javascript
// Node.js
{
  maxPoolSize: 50,        // Default: 100
  minPoolSize: 10,        // Default: 0
  maxIdleTimeMS: 30000,   // 30 seconds
  waitQueueTimeoutMS: 5000
}
```

---

## Error Handling Patterns

### Transient vs Persistent Errors

**Transient Errors** (retry):
- Network timeouts
- Primary election in progress
- Write concern errors

**Persistent Errors** (don't retry):
- Authentication failures
- Duplicate key errors
- Invalid queries

### Retry Logic

```javascript
async function withRetry(operation, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await operation();
    } catch (error) {
      if (!isRetryableError(error) || i === maxRetries - 1) {
        throw error;
      }
      await sleep(Math.pow(2, i) * 1000); // Exponential backoff
    }
  }
}
```

---

*For driver-specific documentation, refer to the official MongoDB driver documentation for your language.*

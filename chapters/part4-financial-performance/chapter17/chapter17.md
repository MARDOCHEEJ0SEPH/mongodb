# Chapter 17: High-Performance Write Operations

## Overview

Write performance is critical for modern applications that handle high transaction volumes, real-time data ingestion, or user-generated content at scale. Whether you're processing financial transactions, ingesting IoT sensor data, or handling social media interactions, optimizing write operations can mean the difference between a responsive system and one that struggles under load.

MongoDB provides numerous features and techniques to maximize write throughput while maintaining data consistency and durability. This chapter explores advanced strategies for optimizing write operations, from individual updates to massive bulk inserts, and teaches you how to identify and eliminate write bottlenecks.

## Learning Objectives

By the end of this chapter, you will be able to:

- Optimize write operations for maximum throughput and minimal latency
- Implement efficient bulk write strategies for high-volume data ingestion
- Tune write concerns and connection pooling for your workload
- Choose appropriate update patterns to minimize document growth and fragmentation
- Distribute writes across shards to avoid hotspots
- Benchmark and measure write performance accurately
- Identify and resolve write bottlenecks in production systems
- Apply workload-specific optimization techniques

## 17.1 Write Performance Optimization

### Understanding Write Performance Factors

Several factors affect write performance in MongoDB:

1. **Write Concern**: How many replica set members must acknowledge writes
2. **Journaling**: Whether writes must be committed to the journal
3. **Index Overhead**: Number and complexity of indexes that must be updated
4. **Document Size**: Larger documents require more I/O and may cause relocation
5. **Network Latency**: Distance between application and database
6. **Hardware**: Disk I/O, CPU, and memory availability

### Write Concern Tuning

```javascript
// Different write concern levels and their performance implications

// 1. Fastest - No acknowledgment (fire and forget)
// WARNING: Not recommended for most applications
db.metrics.insertOne(
  { sensor: "temp1", value: 72.5, timestamp: new Date() },
  { writeConcern: { w: 0 } }
);

// 2. Fast - Acknowledge from primary only
// Good for non-critical data or when secondaries are only for redundancy
db.logs.insertOne(
  { level: "info", message: "User login", timestamp: new Date() },
  { writeConcern: { w: 1 } }
);

// 3. Balanced - Acknowledge from primary + journal
// Good balance of performance and durability
db.userActions.insertOne(
  { userId: "user123", action: "purchase", timestamp: new Date() },
  { writeConcern: { w: 1, j: true } }
);

// 4. Safe - Acknowledge from majority of replica set members
// Required for critical data and distributed transactions
db.financialTransactions.insertOne(
  {
    from: "ACC001",
    to: "ACC002",
    amount: NumberDecimal("1000.00"),
    timestamp: new Date()
  },
  { writeConcern: { w: "majority", j: true, wtimeout: 5000 } }
);

// 5. Safest - Acknowledge from all replica set members
// Rarely needed; use only for most critical operations
db.criticalConfig.updateOne(
  { _id: "system_config" },
  { $set: { maintenanceMode: true } },
  { writeConcern: { w: "all", j: true, wtimeout: 10000 } }
);
```

### Connection Pooling for Write Performance

```javascript
// Node.js driver connection pool configuration
const { MongoClient } = require('mongodb');

const client = new MongoClient(uri, {
  // Pool size - number of connections maintained
  maxPoolSize: 100,        // Maximum connections in the pool
  minPoolSize: 10,         // Minimum connections to maintain

  // Connection timeout settings
  connectTimeoutMS: 10000, // Time to establish initial connection
  socketTimeoutMS: 45000,  // Time to wait for socket operation

  // Server selection
  serverSelectionTimeoutMS: 30000,

  // Write operation settings
  writeConcern: {
    w: 'majority',
    j: true,
    wtimeout: 5000
  },

  // Retry writes on network errors
  retryWrites: true,

  // Connection monitoring
  heartbeatFrequencyMS: 10000,

  // Compression for reduced network overhead
  compressors: ['snappy', 'zlib']
});

// Monitor pool events
client.on('connectionPoolCreated', (event) => {
  console.log('Connection pool created:', event);
});

client.on('connectionCheckedOut', (event) => {
  console.log('Connection checked out');
});

client.on('connectionCheckedIn', (event) => {
  console.log('Connection checked in');
});

client.on('connectionPoolClosed', (event) => {
  console.log('Connection pool closed');
});
```

### Optimizing Index Overhead

```javascript
// Strategy 1: Minimize number of indexes
// Each index adds write overhead

// Before optimization - Too many indexes
db.products.createIndex({ name: 1 });
db.products.createIndex({ category: 1 });
db.products.createIndex({ price: 1 });
db.products.createIndex({ brand: 1 });
db.products.createIndex({ name: 1, category: 1 });  // Redundant!
db.products.createIndex({ category: 1, price: 1 });

// After optimization - Compound indexes cover multiple queries
db.products.dropIndexes();
db.products.createIndex({ category: 1, price: 1, brand: 1 });  // ESR rule
db.products.createIndex({ name: "text" });  // Text search

// Strategy 2: Use partial indexes to reduce index size
db.orders.createIndex(
  { status: 1, createdAt: -1 },
  {
    partialFilterExpression: {
      status: { $in: ["pending", "processing"] }
    }
  }
);
// Only indexes ~5% of documents instead of all documents

// Strategy 3: Build indexes in background (for large collections)
db.largeCollection.createIndex(
  { timestamp: -1 },
  { background: true }  // Note: deprecated in 4.2+, use normal builds (they're hybrid)
);

// Strategy 4: Delay index builds for bulk imports
// 1. Drop non-essential indexes
// 2. Import data
// 3. Rebuild indexes
const indexes = db.products.getIndexes();
db.products.dropIndex("category_1_price_1");

// ... bulk import ...

db.products.createIndex({ category: 1, price: 1 });
```

### Write Distribution Across Shards

```javascript
// Good shard key - distributes writes evenly
db.adminCommand({
  shardCollection: "analytics.events",
  key: { userId: "hashed" }  // Hash ensures even distribution
});

// Example: Even write distribution
for (let i = 0; i < 10000; i++) {
  db.events.insertOne({
    userId: `user${Math.floor(Math.random() * 100000)}`,
    event: "page_view",
    timestamp: new Date()
  });
}
// Writes distributed evenly across all shards

// Bad shard key - creates write hotspot
db.adminCommand({
  shardCollection: "analytics.events_bad",
  key: { timestamp: 1 }  // All writes go to same chunk!
});

// Example: All writes hit the same shard (the one with latest timestamp range)
for (let i = 0; i < 10000; i++) {
  db.events_bad.insertOne({
    userId: `user${i}`,
    event: "page_view",
    timestamp: new Date()  // Always increasing = always same shard
  });
}

// Better approach for time-series with sharding
db.adminCommand({
  shardCollection: "analytics.events_optimized",
  key: { userId: "hashed", timestamp: 1 }  // Compound: hash + range
});
```

## 17.2 Bulk Insert Strategies

### Ordered vs Unordered Bulk Writes

```javascript
// Ordered bulk write - stops on first error
const orderedBulk = db.products.initializeOrderedBulkOp();

orderedBulk.insert({ _id: 1, name: "Product 1", price: 10 });
orderedBulk.insert({ _id: 2, name: "Product 2", price: 20 });
orderedBulk.insert({ _id: 2, name: "Product 2 Duplicate", price: 25 });  // Duplicate key error!
orderedBulk.insert({ _id: 3, name: "Product 3", price: 30 });  // This won't execute

try {
  orderedBulk.execute();
} catch (error) {
  console.log("Error:", error.message);
  // Only documents 1 and 2 were inserted
}

// Unordered bulk write - continues on error, processes all operations
const unorderedBulk = db.products.initializeUnorderedBulkOp();

unorderedBulk.insert({ _id: 4, name: "Product 4", price: 40 });
unorderedBulk.insert({ _id: 5, name: "Product 5", price: 50 });
unorderedBulk.insert({ _id: 5, name: "Product 5 Duplicate", price: 55 });  // Error, but continues
unorderedBulk.insert({ _id: 6, name: "Product 6", price: 60 });  // Still executes

try {
  unorderedBulk.execute();
} catch (error) {
  console.log("Errors occurred:", error.writeErrors.length);
  console.log("Successful inserts:", error.nInserted);
  // Documents 4, 5, and 6 were inserted
}

// Modern bulkWrite API
const operations = [
  { insertOne: { document: { _id: 7, name: "Product 7", price: 70 } } },
  { insertOne: { document: { _id: 8, name: "Product 8", price: 80 } } },
  {
    updateOne: {
      filter: { _id: 7 },
      update: { $set: { featured: true } }
    }
  },
  {
    deleteOne: {
      filter: { _id: 8 }
    }
  }
];

// Unordered execution (default)
db.products.bulkWrite(operations, { ordered: false });

// Ordered execution
db.products.bulkWrite(operations, { ordered: true });
```

### High-Volume Batch Processing

```javascript
// Efficient batch processing for large datasets
async function processBatchInserts(documents, batchSize = 1000) {
  const db = client.db('mydb');
  const collection = db.collection('events');

  let processed = 0;
  let errors = 0;

  for (let i = 0; i < documents.length; i += batchSize) {
    const batch = documents.slice(i, i + batchSize);

    try {
      const result = await collection.insertMany(batch, {
        ordered: false,  // Continue on errors
        writeConcern: { w: 1 }  // Fast write concern for bulk loads
      });

      processed += result.insertedCount;
      console.log(`Processed ${processed}/${documents.length}`);

    } catch (error) {
      if (error.writeErrors) {
        errors += error.writeErrors.length;
        processed += (batch.length - error.writeErrors.length);
      }
      console.error(`Batch error: ${error.message}`);
    }

    // Optional: Add small delay to avoid overwhelming the server
    if (i + batchSize < documents.length) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }

  return { processed, errors };
}

// Usage example
const events = [];
for (let i = 0; i < 100000; i++) {
  events.push({
    userId: `user${Math.floor(Math.random() * 10000)}`,
    event: "click",
    timestamp: new Date(),
    metadata: { page: "/home", session: `session${i}` }
  });
}

processBatchInserts(events, 5000)
  .then(result => console.log("Import complete:", result));
```

### Parallel Insert Operations

```javascript
// Parallel insertion using multiple connections
async function parallelBulkInsert(documents, parallelism = 4) {
  const batchSize = Math.ceil(documents.length / parallelism);
  const batches = [];

  for (let i = 0; i < parallelism; i++) {
    const start = i * batchSize;
    const end = start + batchSize;
    batches.push(documents.slice(start, end));
  }

  // Process all batches in parallel
  const results = await Promise.all(
    batches.map(async (batch, index) => {
      const db = client.db('mydb');
      const collection = db.collection('events');

      console.log(`Worker ${index}: Processing ${batch.length} documents`);

      try {
        const result = await collection.insertMany(batch, {
          ordered: false,
          writeConcern: { w: 1 }
        });

        return {
          workerId: index,
          success: result.insertedCount,
          errors: 0
        };
      } catch (error) {
        return {
          workerId: index,
          success: error.insertedCount || 0,
          errors: error.writeErrors ? error.writeErrors.length : batch.length
        };
      }
    })
  );

  const totalSuccess = results.reduce((sum, r) => sum + r.success, 0);
  const totalErrors = results.reduce((sum, r) => sum + r.errors, 0);

  return { totalSuccess, totalErrors, workers: results };
}

// Generate test data
const testData = Array.from({ length: 50000 }, (_, i) => ({
  _id: new ObjectId(),
  sequence: i,
  data: `Record ${i}`,
  timestamp: new Date()
}));

// Insert using 8 parallel workers
parallelBulkInsert(testData, 8)
  .then(result => {
    console.log(`Inserted: ${result.totalSuccess}`);
    console.log(`Errors: ${result.totalErrors}`);
  });
```

### Memory Management for Bulk Operations

```javascript
// Stream-based processing for very large datasets
const fs = require('fs');
const readline = require('readline');
const { MongoClient } = require('mongodb');

async function streamBulkInsert(filePath, batchSize = 1000) {
  const client = await MongoClient.connect(uri);
  const collection = client.db('mydb').collection('imports');

  let batch = [];
  let totalProcessed = 0;

  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  for await (const line of rl) {
    try {
      const document = JSON.parse(line);
      batch.push(document);

      if (batch.length >= batchSize) {
        await collection.insertMany(batch, { ordered: false });
        totalProcessed += batch.length;
        console.log(`Processed: ${totalProcessed}`);
        batch = [];  // Clear batch to free memory
      }
    } catch (error) {
      console.error(`Error processing line: ${error.message}`);
    }
  }

  // Insert remaining documents
  if (batch.length > 0) {
    await collection.insertMany(batch, { ordered: false });
    totalProcessed += batch.length;
  }

  await client.close();
  return totalProcessed;
}

// Usage
streamBulkInsert('./large-dataset.jsonl', 5000)
  .then(count => console.log(`Total imported: ${count}`));
```

## 17.3 Update Performance

### In-Place Updates vs Document Replacement

```javascript
// In-place update - modifies existing document without changing size
// FAST: Document stays in same location
db.users.updateOne(
  { _id: "user123" },
  {
    $set: { lastLogin: new Date() },
    $inc: { loginCount: 1 }
  }
);

// Document replacement - creates entirely new document
// SLOWER: May require document relocation if size changes
db.users.replaceOne(
  { _id: "user123" },
  {
    _id: "user123",
    name: "John Doe",
    email: "john@example.com",
    lastLogin: new Date(),
    loginCount: 125
  }
);

// Array updates - can cause document growth
// Potential performance impact if document relocates
db.posts.updateOne(
  { _id: "post123" },
  {
    $push: {
      comments: {
        userId: "user456",
        text: "Great post!",
        timestamp: new Date()
      }
    }
  }
);

// Better: Use $slice to limit array size
db.posts.updateOne(
  { _id: "post123" },
  {
    $push: {
      recentComments: {
        $each: [{
          userId: "user456",
          text: "Great post!",
          timestamp: new Date()
        }],
        $slice: -100  // Keep only last 100 comments
      }
    }
  }
);
```

### Avoiding Document Growth and Fragmentation

```javascript
// Problem: Unbounded array growth
const badSchema = {
  _id: "user123",
  name: "John Doe",
  activityLog: []  // This could grow to thousands of entries!
};

// Every activity adds to the array
db.users.updateOne(
  { _id: "user123" },
  { $push: { activityLog: { action: "login", time: new Date() } } }
);
// Document grows, may need relocation, causes fragmentation

// Solution 1: Separate collection for events
db.userActivities.insertOne({
  userId: "user123",
  action: "login",
  timestamp: new Date()
});

// Solution 2: Bucketing pattern
const bucket = {
  userId: "user123",
  date: "2025-01-15",
  activities: []  // Limited to one day
};

db.dailyActivities.updateOne(
  { userId: "user123", date: "2025-01-15" },
  {
    $push: {
      activities: {
        $each: [{ action: "login", time: new Date() }],
        $slice: -1000  // Limit to 1000 per day
      }
    }
  },
  { upsert: true }
);

// Solution 3: Pre-allocate space for frequently updated fields
db.counters.insertOne({
  _id: "user123",
  loginCount: 0,
  padding: "x".repeat(1000)  // Reserve space for future growth
});

db.counters.updateOne(
  { _id: "user123" },
  {
    $inc: { loginCount: 1 },
    $unset: { padding: "" }  // Remove padding on first update
  }
);
```

### Update Patterns for High Throughput

```javascript
// Pattern 1: Batch updates using bulkWrite
const updates = [
  {
    updateOne: {
      filter: { _id: "user1" },
      update: { $set: { status: "active" } }
    }
  },
  {
    updateOne: {
      filter: { _id: "user2" },
      update: { $inc: { score: 10 } }
    }
  },
  {
    updateMany: {
      filter: { status: "pending" },
      update: { $set: { status: "processed" } }
    }
  }
];

db.users.bulkWrite(updates, { ordered: false });

// Pattern 2: Upsert for idempotent updates
db.userStats.updateOne(
  {
    userId: "user123",
    date: "2025-01-15"
  },
  {
    $inc: { pageViews: 1, sessions: 1 },
    $setOnInsert: { firstVisit: new Date() }
  },
  { upsert: true }
);

// Pattern 3: findOneAndUpdate when you need the result
const updatedDoc = db.inventory.findOneAndUpdate(
  {
    sku: "WIDGET-001",
    quantity: { $gt: 0 }
  },
  {
    $inc: { quantity: -1 },
    $set: { lastSold: new Date() }
  },
  {
    returnDocument: "after",  // Return updated document
    projection: { quantity: 1, lastSold: 1 }
  }
);

if (!updatedDoc) {
  console.log("Out of stock!");
}

// Pattern 4: Minimize update frequency with time-based batching
// Instead of updating on every view:
db.articles.updateOne({ _id: "article1" }, { $inc: { views: 1 } });

// Batch updates in memory, flush periodically:
const viewCounts = new Map();

function recordView(articleId) {
  viewCounts.set(articleId, (viewCounts.get(articleId) || 0) + 1);
}

async function flushViewCounts() {
  const bulkOps = Array.from(viewCounts.entries()).map(([articleId, count]) => ({
    updateOne: {
      filter: { _id: articleId },
      update: { $inc: { views: count } }
    }
  }));

  if (bulkOps.length > 0) {
    await db.articles.bulkWrite(bulkOps, { ordered: false });
    viewCounts.clear();
  }
}

// Flush every 10 seconds
setInterval(flushViewCounts, 10000);
```

## 17.4 Write Workload Patterns

### Insert-Heavy Workloads

```javascript
// Time-series data ingestion optimization
db.createCollection("sensorData", {
  timeseries: {
    timeField: "timestamp",
    metaField: "sensorId",
    granularity: "seconds"
  }
});

// Optimized for high-frequency inserts
async function ingestSensorData(readings) {
  // Use unacknowledged writes for maximum throughput
  // (only if you can tolerate some data loss)
  return db.sensorData.insertMany(readings, {
    ordered: false,
    writeConcern: { w: 0 }  // Fire and forget
  });
}

// For more reliability, use w:1 with batching
async function ingestWithBatching(readings, batchSize = 10000) {
  for (let i = 0; i < readings.length; i += batchSize) {
    const batch = readings.slice(i, i + batchSize);
    await db.sensorData.insertMany(batch, {
      ordered: false,
      writeConcern: { w: 1 }
    });
  }
}
```

### Update-Heavy Workloads

```javascript
// Real-time gaming leaderboard
// Problem: Many concurrent updates to same documents

// Approach 1: In-memory aggregation + periodic flush
class LeaderboardManager {
  constructor(db) {
    this.db = db;
    this.scoreUpdates = new Map();
    this.flushInterval = 5000; // 5 seconds

    setInterval(() => this.flush(), this.flushInterval);
  }

  updateScore(userId, scoreChange) {
    const current = this.scoreUpdates.get(userId) || 0;
    this.scoreUpdates.set(userId, current + scoreChange);
  }

  async flush() {
    if (this.scoreUpdates.size === 0) return;

    const bulkOps = Array.from(this.scoreUpdates.entries()).map(
      ([userId, scoreDelta]) => ({
        updateOne: {
          filter: { userId },
          update: {
            $inc: { score: scoreDelta },
            $set: { lastUpdated: new Date() }
          },
          upsert: true
        }
      })
    );

    await this.db.collection('leaderboard').bulkWrite(bulkOps, {
      ordered: false
    });

    this.scoreUpdates.clear();
  }
}

// Approach 2: Sharded counter pattern for extreme concurrency
// Split counter across multiple documents
async function incrementCounter(counterId, amount) {
  const shardId = Math.floor(Math.random() * 10); // 10 shards

  await db.counterShards.updateOne(
    { counterId, shardId },
    { $inc: { count: amount } },
    { upsert: true }
  );
}

// Read counter by summing all shards
async function getCounterValue(counterId) {
  const result = await db.counterShards.aggregate([
    { $match: { counterId } },
    { $group: { _id: null, total: { $sum: "$count" } } }
  ]).toArray();

  return result[0]?.total || 0;
}
```

### Mixed Workloads

```javascript
// E-commerce inventory management
// Reads and writes happening simultaneously

// Use appropriate read concern for consistency
async function purchaseProduct(sku, quantity) {
  const session = client.startSession();

  try {
    session.startTransaction({
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" }
    });

    // Read current inventory
    const product = await db.inventory.findOne(
      { sku, quantity: { $gte: quantity } },
      { session }
    );

    if (!product) {
      throw new Error("Insufficient inventory");
    }

    // Update inventory
    await db.inventory.updateOne(
      { sku },
      {
        $inc: { quantity: -quantity },
        $set: { lastSold: new Date() }
      },
      { session }
    );

    // Record sale
    await db.sales.insertOne(
      {
        sku,
        quantity,
        price: product.price,
        total: product.price * quantity,
        timestamp: new Date()
      },
      { session }
    );

    await session.commitTransaction();
    return { success: true };

  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}

// Separate read path for product browsing (doesn't need transactions)
async function getProductDetails(sku) {
  return db.inventory.findOne(
    { sku },
    {
      readConcern: { level: "local" },  // Faster reads
      projection: { name: 1, price: 1, quantity: 1 }
    }
  );
}
```

## 17.5 Benchmarking Write Performance

### Using MongoDB's Built-in Tools

```javascript
// mongoperf configuration for write benchmarking
const mongoperfConfig = {
  nThreads: 16,
  fileSizeMB: 1000,
  sleepMicros: 0,
  mmf: true,
  r: false,
  w: true,  // Write test
  recSizeKB: 4,
  syncDelay: 0
};

// Save to mongoperf.json and run:
// mongoperf < mongoperf.json
```

### Custom Benchmarking Scripts

```javascript
// Comprehensive write benchmark
async function benchmarkWrites(config) {
  const {
    collection,
    documentCount,
    batchSize = 1000,
    documentGenerator,
    writeConcern = { w: 1 }
  } = config;

  const results = {
    totalDocuments: documentCount,
    batchSize,
    startTime: new Date(),
    endTime: null,
    duration: 0,
    insertsPerSecond: 0,
    errors: 0,
    batches: []
  };

  let inserted = 0;

  for (let i = 0; i < documentCount; i += batchSize) {
    const batchStart = Date.now();
    const batch = [];

    for (let j = 0; j < batchSize && (i + j) < documentCount; j++) {
      batch.push(documentGenerator(i + j));
    }

    try {
      await collection.insertMany(batch, {
        ordered: false,
        writeConcern
      });

      const batchDuration = Date.now() - batchStart;
      inserted += batch.length;

      results.batches.push({
        batchNumber: Math.floor(i / batchSize) + 1,
        documentsInserted: batch.length,
        durationMs: batchDuration,
        ratePerSecond: (batch.length / batchDuration) * 1000
      });

      console.log(
        `Batch ${results.batches.length}: ${batch.length} docs in ${batchDuration}ms ` +
        `(${Math.round((batch.length / batchDuration) * 1000)} docs/sec)`
      );

    } catch (error) {
      results.errors++;
      console.error(`Batch error: ${error.message}`);
    }
  }

  results.endTime = new Date();
  results.duration = results.endTime - results.startTime;
  results.insertsPerSecond = (inserted / results.duration) * 1000;

  return results;
}

// Usage example
const client = await MongoClient.connect(uri);
const db = client.db('benchmarks');
const collection = db.collection('writetest');

// Drop and recreate collection
await collection.drop().catch(() => {});

const results = await benchmarkWrites({
  collection,
  documentCount: 100000,
  batchSize: 5000,
  documentGenerator: (i) => ({
    _id: new ObjectId(),
    sequence: i,
    userId: `user${Math.floor(Math.random() * 10000)}`,
    data: `Record ${i}`,
    timestamp: new Date(),
    metadata: {
      source: 'benchmark',
      version: 1
    }
  }),
  writeConcern: { w: 'majority', j: true }
});

console.log('\n=== Benchmark Results ===');
console.log(`Total documents: ${results.totalDocuments}`);
console.log(`Total duration: ${results.duration}ms`);
console.log(`Average rate: ${Math.round(results.insertsPerSecond)} docs/sec`);
console.log(`Errors: ${results.errors}`);

await client.close();
```

### Performance Metrics Collection

```javascript
// Monitor write performance in production
class WriteMetricsCollector {
  constructor(db) {
    this.db = db;
    this.metrics = {
      writes: 0,
      writeTime: 0,
      errors: 0,
      retries: 0
    };

    // Report metrics every 60 seconds
    setInterval(() => this.report(), 60000);
  }

  async timedWrite(collection, operation, options = {}) {
    const startTime = Date.now();
    let retries = 0;

    while (retries <= 3) {
      try {
        const result = await collection[operation.type](
          ...operation.args,
          options
        );

        const duration = Date.now() - startTime;
        this.metrics.writes++;
        this.metrics.writeTime += duration;

        if (retries > 0) {
          this.metrics.retries += retries;
        }

        return result;

      } catch (error) {
        if (this.isRetryableError(error) && retries < 3) {
          retries++;
          await this.sleep(Math.pow(2, retries) * 100); // Exponential backoff
          continue;
        }

        this.metrics.errors++;
        throw error;
      }
    }
  }

  isRetryableError(error) {
    return error.code === 11000 ||  // Duplicate key
           error.hasErrorLabel('TransientTransactionError') ||
           error.hasErrorLabel('NetworkError');
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  report() {
    const avgWriteTime = this.metrics.writes > 0
      ? this.metrics.writeTime / this.metrics.writes
      : 0;

    console.log('=== Write Metrics (last 60s) ===');
    console.log(`Total writes: ${this.metrics.writes}`);
    console.log(`Average write time: ${avgWriteTime.toFixed(2)}ms`);
    console.log(`Errors: ${this.metrics.errors}`);
    console.log(`Retries: ${this.metrics.retries}`);
    console.log(`Writes/sec: ${(this.metrics.writes / 60).toFixed(2)}`);

    // Reset metrics
    this.metrics = { writes: 0, writeTime: 0, errors: 0, retries: 0 };
  }
}

// Usage
const metricsCollector = new WriteMetricsCollector(db);

await metricsCollector.timedWrite(
  db.collection('users'),
  {
    type: 'insertOne',
    args: [{ name: 'John Doe', email: 'john@example.com' }]
  },
  { writeConcern: { w: 'majority' } }
);
```

### Bottleneck Identification

```javascript
// Analyze write performance bottlenecks
async function analyzeWriteBottlenecks(db) {
  console.log('\n=== Write Performance Analysis ===\n');

  // 1. Check current write operations
  const currentOps = await db.adminCommand({
    currentOp: true,
    $or: [
      { op: "insert" },
      { op: "update" },
      { op: "remove" }
    ]
  });

  console.log(`Current write operations: ${currentOps.inprog.length}`);

  // 2. Check write lock percentage
  const serverStatus = await db.adminCommand({ serverStatus: 1 });
  const lockStats = serverStatus.locks.Global.acquireWaitCount;

  console.log('\nLock Statistics:');
  console.log(`Write lock waits: ${lockStats.W || 0}`);

  // 3. Check connection pool usage
  console.log('\nConnection Pool:');
  console.log(`Active connections: ${serverStatus.connections.current}`);
  console.log(`Available connections: ${serverStatus.connections.available}`);

  // 4. Check WiredTiger cache
  const wtCache = serverStatus.wiredTiger.cache;
  const cacheUsedPercent = (wtCache['bytes currently in the cache'] /
                            wtCache['maximum bytes configured']) * 100;

  console.log('\nWiredTiger Cache:');
  console.log(`Cache usage: ${cacheUsedPercent.toFixed(2)}%`);
  console.log(`Pages evicted: ${wtCache['pages evicted by application threads']}`);

  // 5. Check index build status
  const inProgressIndexBuilds = await db.adminCommand({
    currentOp: true,
    $or: [
      { op: "command", "command.createIndexes": { $exists: true } }
    ]
  });

  console.log(`\nIndex builds in progress: ${inProgressIndexBuilds.inprog.length}`);

  // 6. Recommendations
  console.log('\n=== Recommendations ===');

  if (currentOps.inprog.length > 100) {
    console.log('⚠️  High number of concurrent writes - consider connection pooling');
  }

  if (cacheUsedPercent > 95) {
    console.log('⚠️  Cache pressure detected - consider increasing cache size');
  }

  if (lockStats.W > 1000) {
    console.log('⚠️  High lock contention - review write patterns');
  }

  return {
    currentOps: currentOps.inprog.length,
    lockWaits: lockStats.W,
    cacheUsage: cacheUsedPercent,
    connections: serverStatus.connections
  };
}

// Run analysis
analyzeWriteBottlenecks(db);
```

## Real-World Use Cases

### Use Case 1: Log Aggregation System

A monitoring platform ingesting millions of log entries per minute:

```javascript
// Optimized log ingestion
const LogIngestion = {
  buffer: [],
  maxBufferSize: 10000,
  flushInterval: 1000, // 1 second

  async init(db) {
    this.collection = db.collection('logs');

    // Create capped collection for fixed-size log storage
    await db.createCollection('logs', {
      capped: true,
      size: 10737418240, // 10GB
      max: 100000000     // 100 million documents
    });

    // Use time-series collection for better compression
    await db.createCollection('logsTimeSeries', {
      timeseries: {
        timeField: 'timestamp',
        metaField: 'source',
        granularity: 'seconds'
      },
      expireAfterSeconds: 2592000 // 30 days
    });

    setInterval(() => this.flush(), this.flushInterval);
  },

  ingest(logEntry) {
    this.buffer.push({
      ...logEntry,
      timestamp: new Date()
    });

    if (this.buffer.length >= this.maxBufferSize) {
      this.flush();
    }
  },

  async flush() {
    if (this.buffer.length === 0) return;

    const batch = this.buffer.splice(0);

    try {
      await this.collection.insertMany(batch, {
        ordered: false,
        writeConcern: { w: 0 } // Unacknowledged for max throughput
      });
    } catch (error) {
      console.error('Flush error:', error.message);
    }
  }
};
```

### Use Case 2: Real-Time Analytics Dashboard

High-frequency updates for live metrics:

```javascript
// Efficient metrics aggregation
class MetricsAggregator {
  constructor(db) {
    this.db = db;
    this.metrics = new Map();
    this.flushInterval = 5000;

    setInterval(() => this.flush(), this.flushInterval);
  }

  recordMetric(metricName, value, tags = {}) {
    const key = `${metricName}:${JSON.stringify(tags)}`;
    const current = this.metrics.get(key) || {
      metricName,
      tags,
      count: 0,
      sum: 0,
      min: Infinity,
      max: -Infinity
    };

    current.count++;
    current.sum += value;
    current.min = Math.min(current.min, value);
    current.max = Math.max(current.max, value);

    this.metrics.set(key, current);
  }

  async flush() {
    if (this.metrics.size === 0) return;

    const timestamp = new Date();
    const bulkOps = [];

    for (const [key, metric] of this.metrics) {
      bulkOps.push({
        updateOne: {
          filter: {
            metricName: metric.metricName,
            tags: metric.tags,
            timestamp: {
              $gte: new Date(timestamp - timestamp.getSeconds() * 1000)
            }
          },
          update: {
            $inc: {
              count: metric.count,
              sum: metric.sum
            },
            $min: { min: metric.min },
            $max: { max: metric.max },
            $setOnInsert: {
              timestamp,
              metricName: metric.metricName,
              tags: metric.tags
            }
          },
          upsert: true
        }
      });
    }

    await this.db.collection('metrics').bulkWrite(bulkOps, {
      ordered: false
    });

    this.metrics.clear();
  }
}
```

## Chapter Summary

This chapter covered comprehensive strategies for optimizing write performance in MongoDB:

1. **Write Performance Optimization**: Tune write concerns, configure connection pools, minimize index overhead, and distribute writes evenly across shards.

2. **Bulk Insert Strategies**: Use ordered vs unordered bulk operations appropriately, implement batch processing, leverage parallel inserts, and manage memory efficiently.

3. **Update Performance**: Prefer in-place updates, avoid document growth and fragmentation, use appropriate update patterns for high throughput.

4. **Write Workload Patterns**: Optimize for insert-heavy, update-heavy, and mixed workloads using appropriate techniques for each scenario.

5. **Benchmarking**: Use proper benchmarking tools and techniques to measure write performance and identify bottlenecks.

Key takeaways:
- Choose write concerns based on durability requirements vs performance needs
- Batch operations whenever possible for better throughput
- Avoid unbounded document growth that causes relocation
- Use appropriate indexing strategies to balance read and write performance
- Monitor and measure continuously to identify optimization opportunities

## Review Questions

1. **What is the performance impact of different write concern levels?** Compare w:0, w:1, w:majority, and w:all.

2. **When should you use ordered vs unordered bulk operations?** Provide scenarios for each.

3. **How does document growth affect write performance?** Explain the relocation problem and solutions.

4. **What is the sharded counter pattern?** When would you use it instead of a simple counter?

5. **How do you optimize bulk inserts for very large datasets?** Describe batching, streaming, and parallel processing approaches.

6. **What metrics should you monitor** to identify write performance bottlenecks?

7. **How does connection pooling affect write performance?** What are the key configuration parameters?

8. **When should you use time-series collections** for write-heavy workloads?

9. **How do you benchmark write performance accurately?** What factors should you control?

10. **What is the trade-off between write performance and data durability?** How do you balance them for different use cases?

## Practical Exercises

1. **Implement a high-throughput logger** that buffers writes and flushes periodically while handling backpressure.

2. **Create a benchmark suite** that compares ordered vs unordered bulk writes, different batch sizes, and write concerns.

3. **Build a counter system** that can handle 10,000 increments per second using the sharded counter pattern.

4. **Optimize an existing schema** that suffers from document growth by refactoring to prevent relocation.

5. **Implement parallel bulk insertion** that distributes work across multiple connections and measures throughput.

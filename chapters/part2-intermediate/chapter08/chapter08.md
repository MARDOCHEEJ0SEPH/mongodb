# Chapter 8: Transactions and Data Consistency

## Overview

MongoDB's transaction support enables multi-document ACID transactions, allowing you to perform multiple operations atomically across multiple documents, collections, and even databases. Understanding transactions and data consistency is crucial for building applications that require strong consistency guarantees, particularly in financial systems, e-commerce platforms, and other domains where data integrity is paramount.

This chapter explores MongoDB's approach to transactions, consistency guarantees, and best practices for maintaining data integrity at scale. We'll cover single-document atomicity, multi-document transactions, read and write concerns, and strategies for handling distributed transactions.

## Learning Objectives

By the end of this chapter, you will be able to:

- Understand ACID properties in the context of MongoDB
- Implement multi-document transactions correctly and efficiently
- Configure read and write concerns for different consistency requirements
- Handle transaction errors, retries, and rollbacks
- Optimize transaction performance and avoid common pitfalls
- Design applications that balance consistency with performance
- Implement retryable writes and reads for resilience
- Understand transaction behavior in replica sets and sharded clusters

## 8.1 ACID Properties in MongoDB

### Atomicity in Single Document Operations

MongoDB guarantees atomicity for operations on single documents, even when the document contains embedded arrays and subdocuments.

```javascript
// Single document update is atomic
db.accounts.updateOne(
  { _id: "account123" },
  {
    $inc: { balance: -100 },
    $push: {
      transactions: {
        type: "debit",
        amount: 100,
        timestamp: new Date()
      }
    }
  }
);

// Either both the balance decrement and transaction log happen,
// or neither happens - no partial updates

// Complex single-document operation
db.orders.updateOne(
  { _id: orderId },
  {
    $set: {
      status: "completed",
      completedAt: new Date()
    },
    $inc: { "inventory.quantity": -1 },
    $push: {
      statusHistory: {
        status: "completed",
        timestamp: new Date()
      }
    }
  }
);
// All updates are atomic at the document level
```

### Consistency Guarantees

MongoDB provides different levels of consistency based on your configuration:

```javascript
// Immediate consistency within a single document
db.users.updateOne(
  { _id: userId },
  { $set: { lastLogin: new Date() } }
);

// The next read will see this update
const user = db.users.findOne({ _id: userId });
// user.lastLogin will reflect the update

// Eventual consistency with default read concern
// Reading from secondary replicas might show slightly stale data
db.users.findOne(
  { _id: userId },
  { readPreference: "secondary" }
);
// Might not immediately reflect the most recent write
```

### Isolation Levels

```javascript
// MongoDB 4.0+ provides snapshot isolation for transactions
const session = db.getMongo().startSession();
session.startTransaction({
  readConcern: { level: "snapshot" },
  writeConcern: { w: "majority" }
});

try {
  const accountsCol = session.getDatabase("bank").accounts;

  // These operations see a consistent snapshot
  const account1 = accountsCol.findOne(
    { _id: "account1" },
    { session }
  );

  const account2 = accountsCol.findOne(
    { _id: "account2" },
    { session }
  );

  // Perform transfer
  accountsCol.updateOne(
    { _id: "account1" },
    { $inc: { balance: -100 } },
    { session }
  );

  accountsCol.updateOne(
    { _id: "account2" },
    { $inc: { balance: 100 } },
    { session }
  );

  await session.commitTransaction();
} catch (error) {
  await session.abortTransaction();
  throw error;
} finally {
  session.endSession();
}
```

### Durability with Write Concerns

```javascript
// Ensure durability by writing to journal
db.orders.insertOne(
  { /* order data */ },
  { writeConcern: { w: "majority", j: true } }
);

// w: "majority" - Wait for majority of replica set to acknowledge
// j: true - Wait for journal to be written to disk

// Maximum durability (slower, but safest)
db.criticalData.insertOne(
  { /* data */ },
  {
    writeConcern: {
      w: "majority",
      j: true,
      wtimeout: 5000  // Timeout after 5 seconds
    }
  }
);
```

## 8.2 Multi-Document Transactions

### Transaction Syntax and API

```javascript
// Basic transaction structure
const session = client.startSession();

try {
  session.startTransaction();

  const db = client.db("myDatabase");
  const col1 = db.collection("collection1");
  const col2 = db.collection("collection2");

  // All operations must pass the session
  await col1.insertOne({ data: "value1" }, { session });
  await col2.updateOne(
    { _id: "doc1" },
    { $set: { updated: true } },
    { session }
  );

  // Commit the transaction
  await session.commitTransaction();
  console.log("Transaction committed successfully");

} catch (error) {
  // Abort on error
  await session.abortTransaction();
  console.error("Transaction aborted:", error);
  throw error;

} finally {
  // Always end the session
  await session.endSession();
}
```

### Real-World Example: Bank Transfer

```javascript
async function transferMoney(fromAccountId, toAccountId, amount) {
  const session = client.startSession();

  try {
    session.startTransaction({
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      readPreference: "primary"
    });

    const accountsCol = client.db("bank").collection("accounts");

    // Read source account
    const fromAccount = await accountsCol.findOne(
      { _id: fromAccountId },
      { session }
    );

    if (!fromAccount) {
      throw new Error("Source account not found");
    }

    if (fromAccount.balance < amount) {
      throw new Error("Insufficient funds");
    }

    // Debit source account
    await accountsCol.updateOne(
      { _id: fromAccountId },
      {
        $inc: { balance: -amount },
        $push: {
          transactions: {
            type: "debit",
            amount: amount,
            toAccount: toAccountId,
            timestamp: new Date(),
            transactionId: new ObjectId()
          }
        }
      },
      { session }
    );

    // Credit destination account
    await accountsCol.updateOne(
      { _id: toAccountId },
      {
        $inc: { balance: amount },
        $push: {
          transactions: {
            type: "credit",
            amount: amount,
            fromAccount: fromAccountId,
            timestamp: new Date(),
            transactionId: new ObjectId()
          }
        }
      },
      { session }
    );

    // Create transfer record
    const transfersCol = client.db("bank").collection("transfers");
    await transfersCol.insertOne(
      {
        fromAccount: fromAccountId,
        toAccount: toAccountId,
        amount: amount,
        status: "completed",
        timestamp: new Date()
      },
      { session }
    );

    // Commit the transaction
    await session.commitTransaction();
    return { success: true, message: "Transfer completed" };

  } catch (error) {
    await session.abortTransaction();
    console.error("Transfer failed:", error.message);
    return { success: false, error: error.message };

  } finally {
    await session.endSession();
  }
}

// Usage
await transferMoney("account1", "account2", 100.00);
```

### Transaction Lifecycle

```javascript
// Detailed transaction lifecycle management
async function performComplexTransaction() {
  const session = client.startSession();
  const transactionOptions = {
    readPreference: "primary",
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" },
    maxCommitTimeMS: 30000  // Maximum time to commit
  };

  try {
    // Start the transaction
    session.startTransaction(transactionOptions);
    console.log("Transaction started");

    const db = client.db("ecommerce");

    // Operation 1: Update inventory
    const inventoryResult = await db.collection("inventory").updateOne(
      { sku: "LAPTOP-001", quantity: { $gte: 1 } },
      { $inc: { quantity: -1 } },
      { session }
    );

    if (inventoryResult.matchedCount === 0) {
      throw new Error("Product out of stock");
    }

    // Operation 2: Create order
    const order = {
      customerId: "customer123",
      items: [{ sku: "LAPTOP-001", quantity: 1, price: 999.99 }],
      total: 999.99,
      status: "pending",
      createdAt: new Date()
    };

    const orderResult = await db.collection("orders").insertOne(
      order,
      { session }
    );

    // Operation 3: Update customer stats
    await db.collection("customers").updateOne(
      { _id: "customer123" },
      {
        $inc: { totalOrders: 1, lifetimeValue: 999.99 },
        $set: { lastOrderDate: new Date() }
      },
      { session }
    );

    // Commit the transaction
    await session.commitTransaction();
    console.log("Transaction committed successfully");

    return {
      success: true,
      orderId: orderResult.insertedId
    };

  } catch (error) {
    // Abort the transaction on any error
    console.log("Aborting transaction due to error:", error.message);
    await session.abortTransaction();

    return {
      success: false,
      error: error.message
    };

  } finally {
    // Always end the session
    await session.endSession();
  }
}
```

### Commit and Abort Operations

```javascript
// Explicit commit with error handling
async function commitWithRetry(session, maxRetries = 3) {
  let retries = 0;

  while (retries < maxRetries) {
    try {
      await session.commitTransaction();
      console.log("Transaction committed");
      return true;

    } catch (error) {
      if (error.hasErrorLabel("UnknownTransactionCommitResult")) {
        // Transient error, retry commit
        console.log(`Retrying commit (attempt ${retries + 1})`);
        retries++;
        continue;
      } else {
        // Permanent error, throw
        throw error;
      }
    }
  }

  throw new Error("Failed to commit after maximum retries");
}

// Conditional abort
async function processOrderWithValidation(orderData) {
  const session = client.startSession();

  try {
    session.startTransaction();

    const db = client.db("ecommerce");

    // Insert order
    const result = await db.collection("orders").insertOne(
      orderData,
      { session }
    );

    // Perform validation
    const validationResult = await validateOrder(result.insertedId);

    if (!validationResult.valid) {
      // Abort if validation fails
      console.log("Validation failed, aborting transaction");
      await session.abortTransaction();
      return { success: false, reason: validationResult.reason };
    }

    // Commit if validation passes
    await session.commitTransaction();
    return { success: true, orderId: result.insertedId };

  } catch (error) {
    await session.abortTransaction();
    throw error;

  } finally {
    await session.endSession();
  }
}
```

### Transaction Size Limitations

```javascript
// MongoDB transaction limits:
// - Max 16MB of operations
// - 60 second default timeout
// - Performance degrades with many operations

// BAD: Too many operations in one transaction
async function badTransactionPattern() {
  const session = client.startSession();
  session.startTransaction();

  try {
    // Don't do this - too many operations
    for (let i = 0; i < 10000; i++) {
      await db.collection.insertOne({ data: i }, { session });
    }
    await session.commitTransaction();

  } catch (error) {
    await session.abortTransaction();
  } finally {
    await session.endSession();
  }
}

// GOOD: Batch operations or use bulk writes outside transaction
async function goodTransactionPattern() {
  // Perform bulk insert outside transaction
  const documents = Array.from({ length: 10000 }, (_, i) => ({
    data: i,
    processed: false
  }));

  await db.collection.insertMany(documents);

  // Use transaction only for critical multi-document update
  const session = client.startSession();
  session.startTransaction();

  try {
    await db.collection.updateMany(
      { processed: false },
      { $set: { processed: true, processedAt: new Date() } },
      { session }
    );

    await db.summary.insertOne(
      { total: 10000, processedAt: new Date() },
      { session }
    );

    await session.commitTransaction();

  } catch (error) {
    await session.abortTransaction();
  } finally {
    await session.endSession();
  }
}
```

## 8.3 Read and Write Concerns

### Write Concern Levels

```javascript
// w: 0 - Unacknowledged (fire and forget)
db.logs.insertOne(
  { message: "Log entry", timestamp: new Date() },
  { writeConcern: { w: 0 } }
);
// Fastest, but no confirmation of write

// w: 1 - Acknowledged (default)
db.orders.insertOne(
  { /* order data */ },
  { writeConcern: { w: 1 } }
);
// Waits for primary to acknowledge

// w: "majority" - Majority acknowledgment
db.transactions.insertOne(
  { /* transaction data */ },
  { writeConcern: { w: "majority" } }
);
// Waits for majority of replica set nodes

// w: 2 - Specific number of nodes
db.criticalData.insertOne(
  { /* data */ },
  { writeConcern: { w: 2, wtimeout: 5000 } }
);
// Waits for 2 nodes, times out after 5 seconds

// w: "majority" with journal
db.financialRecords.insertOne(
  { /* record */ },
  { writeConcern: { w: "majority", j: true } }
);
// Maximum durability guarantee
```

### Journal Acknowledgment

```javascript
// Without journal acknowledgment (j: false or undefined)
db.collection.insertOne(
  { data: "value" },
  { writeConcern: { w: 1 } }
);
// May lose data if server crashes before journal flush

// With journal acknowledgment (j: true)
db.collection.insertOne(
  { data: "critical value" },
  { writeConcern: { w: 1, j: true } }
);
// Data persisted to journal before acknowledgment
// Survives crashes and restarts

// Majority with journal (strongest durability)
db.collection.insertOne(
  { data: "very critical value" },
  { writeConcern: { w: "majority", j: true, wtimeout: 10000 } }
);
```

### Read Concern Levels

```javascript
// local - Default, returns most recent data
db.collection.findOne(
  { _id: documentId },
  { readConcern: { level: "local" } }
);
// May return data that could be rolled back

// available - Similar to local, optimized for sharded clusters
db.collection.findOne(
  { _id: documentId },
  { readConcern: { level: "available" } }
);
// Best performance, no consistency guarantees

// majority - Only returns data acknowledged by majority
db.collection.findOne(
  { _id: documentId },
  { readConcern: { level: "majority" } }
);
// Returns data that won't be rolled back
// Slower than local

// linearizable - Strongest consistency (read-your-writes)
db.collection.findOne(
  { _id: documentId },
  { readConcern: { level: "linearizable" } }
);
// Guarantees read-after-write consistency
// Only works with primary reads
// Slowest option

// snapshot - Consistent point-in-time view (transactions)
const session = client.startSession();
session.startTransaction({
  readConcern: { level: "snapshot" }
});

const doc1 = await db.col1.findOne({ _id: "id1" }, { session });
const doc2 = await db.col2.findOne({ _id: "id2" }, { session });
// Both reads see the same consistent snapshot
```

### Read Preference Options

```javascript
// primary - Default, read from primary only
db.collection.find().readPref("primary");

// primaryPreferred - Primary if available, else secondary
db.collection.find().readPref("primaryPreferred");

// secondary - Read from secondary only
db.collection.find().readPref("secondary");
// Good for analytics, reporting queries

// secondaryPreferred - Secondary if available, else primary
db.collection.find().readPref("secondaryPreferred");

// nearest - Read from node with lowest latency
db.collection.find().readPref("nearest");

// With tag sets for geo-distributed reads
db.collection.find().readPref("secondary", [
  { datacenter: "east" },  // Prefer east datacenter
  { datacenter: "west" }   // Fallback to west
]);

// Combining read preference with read concern
db.collection.find(
  { category: "electronics" },
  {
    readPreference: "secondaryPreferred",
    readConcern: { level: "majority" }
  }
);
```

### Consistency Guarantees Example

```javascript
// Scenario: Update and immediately read
async function updateAndRead(documentId, newValue) {
  // Write with majority concern
  await db.collection.updateOne(
    { _id: documentId },
    { $set: { value: newValue } },
    { writeConcern: { w: "majority" } }
  );

  // Read with majority concern ensures we see the write
  const doc = await db.collection.findOne(
    { _id: documentId },
    { readConcern: { level: "majority" } }
  );

  console.log("Updated value:", doc.value);
  // Guaranteed to see the update
}

// Read-your-writes guarantee with causally consistent sessions
async function causalConsistencyExample() {
  const session = client.startSession({ causalConsistency: true });

  try {
    // Write operation
    await db.users.updateOne(
      { _id: "user123" },
      { $set: { lastLogin: new Date() } },
      { session, writeConcern: { w: "majority" } }
    );

    // Read operation - guaranteed to see the write
    const user = await db.users.findOne(
      { _id: "user123" },
      { session, readConcern: { level: "majority" } }
    );

    console.log("Last login:", user.lastLogin);
    // Will see the updated lastLogin value

  } finally {
    session.endSession();
  }
}
```

## 8.4 Retryable Writes and Reads

### Automatic Retry Mechanisms

```javascript
// MongoDB drivers automatically retry certain operations

// Retryable writes (MongoDB 3.6+)
const client = new MongoClient(uri, {
  retryWrites: true  // Enabled by default
});

// These operations are automatically retried once on network errors:
// - insertOne, updateOne, deleteOne
// - findOneAndUpdate, findOneAndReplace, findOneAndDelete
// - insertMany (ordered:true only)
// - bulkWrite (ordered operations)

// Example: Automatic retry on transient network error
await db.collection.insertOne({ data: "value" });
// If network error occurs, driver automatically retries once

// Retryable reads (MongoDB 4.2+)
const clientWithRetryReads = new MongoClient(uri, {
  retryReads: true  // Enabled by default
});

// Read operations automatically retry on network errors
const doc = await db.collection.findOne({ _id: documentId });
// Automatically retried on transient failures
```

### Idempotent Operations

```javascript
// Design operations to be idempotent (safe to retry)

// BAD: Not idempotent
async function incrementCounter(userId) {
  const user = await db.users.findOne({ _id: userId });
  const newCount = user.loginCount + 1;

  await db.users.updateOne(
    { _id: userId },
    { $set: { loginCount: newCount } }
  );
  // If this fails and retries, count could be wrong
}

// GOOD: Idempotent operation
async function incrementCounterIdempotent(userId) {
  await db.users.updateOne(
    { _id: userId },
    { $inc: { loginCount: 1 } }
  );
  // Safe to retry - $inc handles idempotency
}

// Idempotent with unique transaction ID
async function processPayment(paymentData) {
  const transactionId = paymentData.transactionId;  // Unique ID

  try {
    await db.payments.insertOne({
      _id: transactionId,  // Use transaction ID as _id
      ...paymentData,
      processedAt: new Date()
    });

    return { success: true };

  } catch (error) {
    if (error.code === 11000) {  // Duplicate key error
      // Payment already processed, return success
      return { success: true, message: "Already processed" };
    }
    throw error;
  }
}
```

### Network Error Handling

```javascript
// Handling network errors with retry logic
async function robustWrite(collection, document, maxRetries = 3) {
  let attempt = 0;

  while (attempt < maxRetries) {
    try {
      const result = await collection.insertOne(document, {
        writeConcern: { w: "majority", wtimeout: 5000 }
      });

      return { success: true, insertedId: result.insertedId };

    } catch (error) {
      attempt++;

      // Check if error is retryable
      if (error.hasErrorLabel("RetryableWriteError") && attempt < maxRetries) {
        console.log(`Retrying write (attempt ${attempt + 1})...`);
        await sleep(1000 * attempt);  // Exponential backoff
        continue;
      }

      // Non-retryable error or max retries reached
      return { success: false, error: error.message };
    }
  }
}

// Handling transient transaction errors
async function transactionWithRetry(operation, maxRetries = 3) {
  let attempt = 0;

  while (attempt < maxRetries) {
    const session = client.startSession();

    try {
      session.startTransaction();

      await operation(session);

      // Commit with retry logic
      await commitWithRetry(session);

      return { success: true };

    } catch (error) {
      await session.abortTransaction();

      // Check if we should retry
      if (
        error.hasErrorLabel("TransientTransactionError") &&
        attempt < maxRetries
      ) {
        console.log(`Retrying transaction (attempt ${attempt + 1})...`);
        attempt++;
        await sleep(1000 * attempt);
        continue;
      }

      return { success: false, error: error.message };

    } finally {
      session.endSession();
    }
  }
}

async function commitWithRetry(session, maxRetries = 3) {
  let attempt = 0;

  while (attempt < maxRetries) {
    try {
      await session.commitTransaction();
      return;

    } catch (error) {
      if (error.hasErrorLabel("UnknownTransactionCommitResult")) {
        attempt++;
        console.log(`Retrying commit (attempt ${attempt})...`);
        await sleep(1000);
        continue;
      }
      throw error;
    }
  }

  throw new Error("Failed to commit after retries");
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
```

## 8.5 Transaction Best Practices

### When to Use Transactions

```javascript
// ✅ GOOD: Use transactions for multi-document consistency
async function transferWithInventory(fromAccount, toAccount, item, price) {
  const session = client.startSession();

  try {
    session.startTransaction();

    // Transfer money
    await db.accounts.updateOne(
      { _id: fromAccount, balance: { $gte: price } },
      { $inc: { balance: -price } },
      { session }
    );

    await db.accounts.updateOne(
      { _id: toAccount },
      { $inc: { balance: price } },
      { session }
    );

    // Transfer item
    await db.inventory.updateOne(
      { _id: item, owner: fromAccount },
      { $set: { owner: toAccount } },
      { session }
    );

    await session.commitTransaction();

  } catch (error) {
    await session.abortTransaction();
    throw error;

  } finally {
    await session.endSession();
  }
}

// ❌ BAD: Don't use transactions when single-document will do
async function updateUserProfile(userId, updates) {
  // This doesn't need a transaction
  const session = client.startSession();
  session.startTransaction();

  await db.users.updateOne(
    { _id: userId },
    { $set: updates },
    { session }
  );

  await session.commitTransaction();
  session.endSession();
}

// ✅ GOOD: Single document update
async function updateUserProfileSimple(userId, updates) {
  await db.users.updateOne(
    { _id: userId },
    { $set: updates }
  );
}
```

### Performance Implications

```javascript
// Transactions add overhead - use judiciously

// Without transaction: ~2ms
async function simpleWrite() {
  const start = Date.now();
  await db.collection.insertOne({ data: "value" });
  console.log(`Simple write: ${Date.now() - start}ms`);
}

// With transaction: ~10-20ms
async function transactionalWrite() {
  const start = Date.now();
  const session = client.startSession();

  try {
    session.startTransaction();
    await db.collection.insertOne({ data: "value" }, { session });
    await session.commitTransaction();
  } finally {
    session.endSession();
  }

  console.log(`Transactional write: ${Date.now() - start}ms`);
}

// Best practice: Minimize transaction scope
async function optimizedTransaction(criticalData, nonCriticalData) {
  // Write non-critical data outside transaction
  await db.logs.insertOne(nonCriticalData);

  // Only use transaction for critical operations
  const session = client.startSession();

  try {
    session.startTransaction();

    await db.critical.insertOne(criticalData, { session });
    await db.related.updateOne(
      { _id: criticalData.relatedId },
      { $inc: { count: 1 } },
      { session }
    );

    await session.commitTransaction();

  } catch (error) {
    await session.abortTransaction();
    throw error;

  } finally {
    session.endSession();
  }
}
```

### Transaction Timeout Handling

```javascript
// Set appropriate timeouts
const session = client.startSession();

try {
  session.startTransaction({
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" },
    maxCommitTimeMS: 30000  // 30 second timeout
  });

  // Long-running operations
  await performOperations(session);

  await session.commitTransaction();

} catch (error) {
  if (error.errorLabels && error.errorLabels.includes("TransientTransactionError")) {
    // Retry the entire transaction
    console.log("Transient error, consider retrying");
  } else {
    console.error("Transaction failed:", error);
  }

  await session.abortTransaction();

} finally {
  session.endSession();
}

// Handle transaction timeouts
async function transactionWithTimeout(operation, timeoutMs = 60000) {
  const session = client.startSession();

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error("Transaction timeout")), timeoutMs);
  });

  try {
    session.startTransaction();

    await Promise.race([
      operation(session),
      timeoutPromise
    ]);

    await session.commitTransaction();
    return { success: true };

  } catch (error) {
    await session.abortTransaction();
    return { success: false, error: error.message };

  } finally {
    session.endSession();
  }
}
```

### Distributed Transactions in Sharded Clusters

```javascript
// Transactions work across shards (MongoDB 4.2+)
const session = client.startSession();

try {
  session.startTransaction({
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" }
  });

  // These collections might be on different shards
  await db.orders.insertOne(orderData, { session });
  await db.customers.updateOne(
    { _id: customerId },
    { $inc: { orderCount: 1 } },
    { session }
  );
  await db.inventory.updateMany(
    { _id: { $in: productIds } },
    { $inc: { quantity: -1 } },
    { session }
  );

  await session.commitTransaction();

} catch (error) {
  await session.abortTransaction();
  throw error;

} finally {
  session.endSession();
}

// Performance considerations for sharded transactions
// - Higher latency due to cross-shard coordination
// - Choose shard keys that minimize cross-shard transactions
// - Consider application-level patterns to avoid multi-shard transactions
```

## Real-World Use Cases

### E-Commerce Order Processing

```javascript
async function processOrder(orderData) {
  const session = client.startSession();

  try {
    session.startTransaction({
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      maxCommitTimeMS: 30000
    });

    const db = client.db("ecommerce");

    // 1. Validate and reserve inventory
    for (const item of orderData.items) {
      const result = await db.collection("inventory").updateOne(
        {
          sku: item.sku,
          quantity: { $gte: item.quantity }
        },
        {
          $inc: { quantity: -item.quantity, reserved: item.quantity }
        },
        { session }
      );

      if (result.matchedCount === 0) {
        throw new Error(`Insufficient inventory for ${item.sku}`);
      }
    }

    // 2. Create order
    const order = {
      ...orderData,
      status: "pending",
      createdAt: new Date(),
      total: orderData.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      )
    };

    const orderResult = await db.collection("orders").insertOne(
      order,
      { session }
    );

    // 3. Update customer
    await db.collection("customers").updateOne(
      { _id: orderData.customerId },
      {
        $inc: {
          totalOrders: 1,
          lifetimeValue: order.total
        },
        $set: { lastOrderDate: new Date() }
      },
      { session }
    );

    // 4. Create payment record
    await db.collection("payments").insertOne(
      {
        orderId: orderResult.insertedId,
        customerId: orderData.customerId,
        amount: order.total,
        status: "pending",
        createdAt: new Date()
      },
      { session }
    );

    await session.commitTransaction();

    return {
      success: true,
      orderId: orderResult.insertedId,
      total: order.total
    };

  } catch (error) {
    await session.abortTransaction();
    console.error("Order processing failed:", error);

    return {
      success: false,
      error: error.message
    };

  } finally {
    await session.endSession();
  }
}
```

### Financial Ledger System

```javascript
async function recordLedgerEntry(entry) {
  const session = client.startSession();

  try {
    session.startTransaction({
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority", j: true }  // Maximum durability
    });

    const db = client.db("accounting");

    // 1. Insert ledger entry (immutable)
    const entryDoc = {
      ...entry,
      entryId: new ObjectId(),
      timestamp: new Date(),
      status: "posted"
    };

    await db.collection("ledger").insertOne(entryDoc, { session });

    // 2. Update account balances
    for (const transaction of entry.transactions) {
      await db.collection("accounts").updateOne(
        { accountNumber: transaction.account },
        {
          $inc: {
            balance: transaction.type === "debit"
              ? -transaction.amount
              : transaction.amount
          },
          $push: {
            transactions: {
              entryId: entryDoc.entryId,
              amount: transaction.amount,
              type: transaction.type,
              timestamp: entryDoc.timestamp
            }
          }
        },
        { session }
      );
    }

    // 3. Verify balanced entry
    const totalDebits = entry.transactions
      .filter(t => t.type === "debit")
      .reduce((sum, t) => sum + t.amount, 0);

    const totalCredits = entry.transactions
      .filter(t => t.type === "credit")
      .reduce((sum, t) => sum + t.amount, 0);

    if (Math.abs(totalDebits - totalCredits) > 0.01) {
      throw new Error("Unbalanced ledger entry");
    }

    await session.commitTransaction();

    return {
      success: true,
      entryId: entryDoc.entryId
    };

  } catch (error) {
    await session.abortTransaction();

    return {
      success: false,
      error: error.message
    };

  } finally {
    await session.endSession();
  }
}
```

## Best Practices Summary

1. **Use Transactions Sparingly**: Only when multi-document atomicity is required
2. **Keep Transactions Short**: Minimize operations and execution time
3. **Handle Errors Properly**: Implement retry logic for transient errors
4. **Choose Appropriate Concerns**: Balance consistency with performance
5. **Design for Idempotency**: Make operations safe to retry
6. **Monitor Transaction Performance**: Track duration and success rates
7. **Consider Single-Document Alternatives**: Use embedded documents when possible
8. **Set Timeouts**: Prevent indefinite hangs with maxCommitTimeMS
9. **Use Majority Write Concern**: For critical data that must survive failures
10. **Test Failure Scenarios**: Ensure proper handling of aborts and rollbacks

## Chapter Summary

MongoDB's transaction support provides powerful consistency guarantees:

- **ACID Properties**: Single-document atomicity by default, multi-document ACID with transactions
- **Multi-Document Transactions**: Enable atomic operations across documents, collections, and databases
- **Read/Write Concerns**: Configurable consistency levels from eventual to linearizable
- **Retryable Operations**: Automatic retry mechanisms for network errors and transient failures
- **Best Practices**: Use transactions judiciously, keep them short, handle errors appropriately

Understanding transactions and consistency is essential for building reliable MongoDB applications that maintain data integrity while achieving acceptable performance.

## Review Questions

1. **What level of atomicity does MongoDB guarantee for single-document operations?**
   - No atomicity guarantees
   - Field-level atomicity only
   - Complete document atomicity including arrays and subdocuments
   - Collection-level atomicity

2. **Which write concern provides the strongest durability guarantee?**
   - w: 0
   - w: 1
   - w: "majority"
   - w: "majority", j: true

3. **What does read concern "majority" guarantee?**
   - Fastest read performance
   - Data that won't be rolled back
   - Read from majority of servers
   - Majority of fields are returned

4. **When should you use transactions in MongoDB?**
   - For all database operations
   - Only for multi-document atomicity requirements
   - Only in sharded clusters
   - Only for read operations

5. **What happens when you call abortTransaction()?**
   - All operations in the transaction are rolled back
   - Only the last operation is rolled back
   - The transaction is paused
   - The session is deleted

6. **Which operations are automatically retryable in MongoDB 3.6+?**
   - All read operations
   - insertOne, updateOne, deleteOne
   - Only findOne operations
   - Aggregate operations

7. **What is an idempotent operation?**
   - An operation that always fails
   - An operation that's safe to retry without side effects
   - An operation that requires a transaction
   - An operation that modifies multiple documents

8. **What is the default maximum transaction duration?**
   - 30 seconds
   - 60 seconds
   - No limit
   - 5 minutes

9. **Can transactions span multiple shards?**
   - No, never
   - Yes, in MongoDB 4.2+
   - Only in replica sets
   - Only with special configuration

10. **What is the recommended approach for operations that don't require multi-document atomicity?**
    - Always use transactions for consistency
    - Use single-document operations
    - Use two-phase commit
    - Use external transaction managers

**Answers**: 1-Complete document atomicity, 2-w:"majority" j:true, 3-Data won't be rolled back, 4-Only for multi-document atomicity, 5-All operations rolled back, 6-insertOne/updateOne/deleteOne, 7-Safe to retry, 8-60 seconds, 9-Yes in 4.2+, 10-Use single-document operations

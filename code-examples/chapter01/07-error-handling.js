/**
 * Chapter 1 - Example 7: Error Handling
 *
 * Demonstrates proper error handling for MongoDB operations.
 */

const { MongoClient, MongoError } = require('mongodb');

const url = 'mongodb://localhost:27017';
const dbName = 'chapter01_errors';

async function demonstrateErrorHandling() {
  const client = new MongoClient(url);

  try {
    await client.connect();
    console.log('✅ Connected to MongoDB\n');

    const db = client.db(dbName);
    const collection = db.collection('test_errors');

    // Clear existing data
    await collection.deleteMany({});

    // =========================
    // 1. DUPLICATE KEY ERROR
    // =========================
    console.log('1️⃣  DUPLICATE KEY ERROR');
    console.log('='.repeat(60));

    try {
      // Insert a document
      const doc = { _id: 'unique-id-123', name: 'Test' };
      await collection.insertOne(doc);
      console.log('✅ First insert successful');

      // Try to insert duplicate
      await collection.insertOne(doc);
    } catch (error) {
      if (error.code === 11000) {
        console.log('❌ Duplicate key error caught:');
        console.log(`   Document with _id '${error.keyValue._id}' already exists\n`);
      }
    }

    // =========================
    // 2. VALIDATION ERROR
    // =========================
    console.log('2️⃣  VALIDATION ERROR');
    console.log('='.repeat(60));

    try {
      await db.createCollection('validated', {
        validator: {
          $jsonSchema: {
            bsonType: 'object',
            required: ['email', 'age'],
            properties: {
              email: { bsonType: 'string' },
              age: { bsonType: 'int', minimum: 0 }
            }
          }
        }
      });

      // Try invalid document
      await db.collection('validated').insertOne({ email: 'test@example.com' });
    } catch (error) {
      console.log('❌ Validation error caught:');
      console.log(`   ${error.message.substring(0, 100)}...\n`);
    }

    // =========================
    // 3. WRITE CONCERN ERROR
    // =========================
    console.log('3️⃣  WRITE CONCERN TIMEOUT');
    console.log('='.repeat(60));

    try {
      await collection.insertOne(
        { name: 'Test' },
        { writeConcern: { w: 3, wtimeout: 1 } } // Requires 3 replicas with 1ms timeout
      );
    } catch (error) {
      if (error.writeConcernError) {
        console.log('❌ Write concern error (expected in standalone):');
        console.log(`   ${error.message}\n`);
      }
    }

    // =========================
    // 4. NETWORK ERRORS
    // =========================
    console.log('4️⃣  NETWORK ERROR SIMULATION');
    console.log('='.repeat(60));

    try {
      const badClient = new MongoClient('mongodb://nonexistent:27017', {
        serverSelectionTimeoutMS: 2000
      });
      await badClient.connect();
    } catch (error) {
      console.log('❌ Network error caught:');
      console.log(`   ${error.message}\n`);
    }

    // =========================
    // 5. RETRY LOGIC
    // =========================
    console.log('5️⃣  RETRY LOGIC EXAMPLE');
    console.log('='.repeat(60));

    async function retryOperation(operation, maxRetries = 3) {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          return await operation();
        } catch (error) {
          console.log(`   Attempt ${attempt} failed: ${error.message}`);

          if (attempt === maxRetries) {
            throw new Error(`Operation failed after ${maxRetries} attempts`);
          }

          // Exponential backoff
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
          console.log(`   Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    // Simulate retryable operation
    let attemptCount = 0;
    await retryOperation(async () => {
      attemptCount++;
      if (attemptCount < 2) {
        throw new Error('Simulated transient error');
      }
      return await collection.insertOne({ name: 'Retry test' });
    });
    console.log('✅ Operation succeeded with retry\n');

    // =========================
    // 6. PROPER ERROR HANDLING PATTERN
    // =========================
    console.log('6️⃣  COMPREHENSIVE ERROR HANDLING');
    console.log('='.repeat(60));

    async function safeMongoOperation(operation) {
      try {
        return await operation();
      } catch (error) {
        // Categorize and handle different error types
        if (error.code === 11000) {
          console.log('❌ Duplicate key error:', error.keyValue);
          return { success: false, reason: 'duplicate' };
        } else if (error.name === 'MongoServerError') {
          console.log('❌ Server error:', error.message);
          return { success: false, reason: 'server_error' };
        } else if (error.name === 'MongoNetworkError') {
          console.log('❌ Network error:', error.message);
          return { success: false, reason: 'network_error' };
        } else if (error.name === 'MongoTimeoutError') {
          console.log('❌ Timeout error:', error.message);
          return { success: false, reason: 'timeout' };
        } else {
          console.log('❌ Unknown error:', error.message);
          return { success: false, reason: 'unknown', error };
        }
      }
    }

    const result = await safeMongoOperation(async () => {
      return await collection.insertOne({ name: 'Safe operation', timestamp: new Date() });
    });

    if (result.insertedId) {
      console.log('✅ Operation successful:', result.insertedId);
    }
    console.log('');

  } catch (error) {
    console.error('💥 Fatal error:', error.message);
    throw error;
  } finally {
    // Always close connection
    await client.close();
    console.log('👋 Connection closed\n');
  }
}

// Execute with global error handling
demonstrateErrorHandling()
  .then(() => {
    console.log('🎉 Error handling examples completed!\n');
    process.exit(0);
  })
  .catch(error => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
  });

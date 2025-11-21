/**
 * Chapter 13 - Change Streams
 * Real-time data processing with MongoDB change streams
 */

const { MongoClient } = require('mongodb');

async function changeStreamsExample() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter13_changestreams');
    const products = db.collection('products');

    console.log('🔄 MONGODB CHANGE STREAMS\n');

    // Clear existing data
    await products.deleteMany({});

    // =========================
    // BASIC CHANGE STREAM
    // =========================
    console.log('1️⃣  Basic Change Stream');
    console.log('='.repeat(60));

    // Open a change stream
    const changeStream = products.watch();

    console.log('✅ Change stream opened on products collection');
    console.log('   Watching for changes...\n');

    // Handle change events
    let changeCount = 0;
    changeStream.on('change', (change) => {
      changeCount++;
      console.log(`📢 Change ${changeCount} detected:`);
      console.log(`   Operation: ${change.operationType}`);

      if (change.operationType === 'insert') {
        console.log(`   Document: ${change.fullDocument.name}`);
      } else if (change.operationType === 'update') {
        console.log(`   Updated fields: ${JSON.stringify(change.updateDescription?.updatedFields)}`);
      } else if (change.operationType === 'delete') {
        console.log(`   Deleted ID: ${change.documentKey._id}`);
      }
      console.log('');
    });

    // Simulate database changes
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('📝 Performing database operations...\n');

    // Insert
    const insertResult = await products.insertOne({
      name: 'Laptop Pro',
      price: 1299.99,
      category: 'Electronics'
    });

    await new Promise(resolve => setTimeout(resolve, 500));

    // Update
    await products.updateOne(
      { _id: insertResult.insertedId },
      { $set: { price: 1199.99, onSale: true } }
    );

    await new Promise(resolve => setTimeout(resolve, 500));

    // Delete
    await products.deleteOne({ _id: insertResult.insertedId });

    await new Promise(resolve => setTimeout(resolve, 500));

    // Close change stream
    await changeStream.close();

    // =========================
    // FILTERED CHANGE STREAM
    // =========================
    console.log('\n2️⃣  Filtered Change Stream');
    console.log('='.repeat(60));

    // Watch only insert and update operations
    const filteredStream = products.watch([
      {
        $match: {
          $or: [
            { operationType: 'insert' },
            { operationType: 'update' }
          ]
        }
      }
    ]);

    console.log('✅ Filtered change stream opened');
    console.log('   Watching only for inserts and updates\n');

    filteredStream.on('change', (change) => {
      console.log(`📢 ${change.operationType.toUpperCase()} operation detected`);
    });

    // Test operations
    await products.insertOne({ name: 'Mouse', price: 29.99 });
    await new Promise(resolve => setTimeout(resolve, 500));

    await products.deleteOne({ name: 'Mouse' }); // Won't trigger filtered stream
    await new Promise(resolve => setTimeout(resolve, 500));

    await filteredStream.close();

    // =========================
    // CHANGE STREAM USE CASES
    // =========================
    console.log('\n3️⃣  Common Use Cases');
    console.log('='.repeat(60));

    console.log('\n🎯 Real-time Notifications:');
    console.log('   • Notify users of updates');
    console.log('   • Trigger webhooks');
    console.log('   • Send push notifications');

    console.log('\n🔄 Data Synchronization:');
    console.log('   • Sync to cache (Redis)');
    console.log('   • Replicate to search engine (Elasticsearch)');
    console.log('   • Update materialized views');

    console.log('\n📊 Audit Trails:');
    console.log('   • Log all changes');
    console.log('   • Compliance tracking');
    console.log('   • Security monitoring');

    console.log('\n🏗️  Event-Driven Architecture:');
    console.log('   • Microservices communication');
    console.log('   • Event sourcing');
    console.log('   • Saga patterns');

    // =========================
    // RESUME TOKEN
    // =========================
    console.log('\n4️⃣  Resume Token (Fault Tolerance)');
    console.log('='.repeat(60));

    const resumableStream = products.watch();
    let resumeToken = null;

    resumableStream.on('change', (change) => {
      // Save resume token
      resumeToken = change._id;
      console.log('📝 Resume token saved (for fault tolerance)');
    });

    await products.insertOne({ name: 'Keyboard', price: 79.99 });
    await new Promise(resolve => setTimeout(resolve, 500));

    await resumableStream.close();

    if (resumeToken) {
      console.log('✅ Can resume from token if connection fails\n');

      // Resume from token
      const resumedStream = products.watch([], {
        resumeAfter: resumeToken
      });

      console.log('✅ Stream resumed from previous position');
      await resumedStream.close();
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

changeStreamsExample()
  .then(() => console.log('\n🎉 Change streams demonstration completed!'))
  .catch(console.error);

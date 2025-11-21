/**
 * Chapter 3 - Bulk Operations
 * Efficient batch processing of multiple operations
 */

const { MongoClient } = require('mongodb');

async function bulkOperations() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter03_crud');
    const inventory = db.collection('inventory');

    await inventory.deleteMany({});

    console.log('📦 BULK OPERATIONS\n');

    // =========================
    // ORDERED BULK WRITE
    // =========================
    console.log('1️⃣  ORDERED BULK WRITE');
    console.log('='.repeat(60));

    const orderedOps = [
      { insertOne: { document: { item: 'A', qty: 100 } } },
      { insertOne: { document: { item: 'B', qty: 200 } } },
      { updateOne: { filter: { item: 'A' }, update: { $inc: { qty: 50 } } } },
      { deleteOne: { filter: { item: 'B' } } },
      { insertOne: { document: { item: 'C', qty: 300 } } }
    ];

    console.time('Ordered bulk write');
    const orderedResult = await inventory.bulkWrite(orderedOps, { ordered: true });
    console.timeEnd('Ordered bulk write');

    console.log(`✅ Inserted: ${orderedResult.insertedCount}`);
    console.log(`✅ Updated: ${orderedResult.modifiedCount}`);
    console.log(`✅ Deleted: ${orderedResult.deletedCount}\n`);

    // =========================
    // UNORDERED BULK WRITE
    // =========================
    console.log('2️⃣  UNORDERED BULK WRITE (Parallel)');
    console.log('='.repeat(60));

    const unorderedOps = Array.from({ length: 1000 }, (_, i) => ({
      insertOne: {
        document: {
          item: `Item-${i}`,
          qty: Math.floor(Math.random() * 1000),
          price: parseFloat((Math.random() * 100).toFixed(2))
        }
      }
    }));

    console.time('Unordered bulk write (1000 docs)');
    const unorderedResult = await inventory.bulkWrite(unorderedOps, { ordered: false });
    console.timeEnd('Unordered bulk write (1000 docs)');

    console.log(`✅ Inserted: ${unorderedResult.insertedCount} documents\n`);

    // =========================
    // MIXED OPERATIONS
    // =========================
    console.log('3️⃣  MIXED BULK OPERATIONS');
    console.log('='.repeat(60));

    const mixedOps = [
      // Insert new items
      { insertOne: { document: { item: 'Widget', qty: 100, price: 15.99 } } },
      { insertOne: { document: { item: 'Gadget', qty: 50, price: 29.99 } } },

      // Update existing items
      { updateMany: { filter: { qty: { $lt: 100 } }, update: { $set: { lowStock: true } } } },

      // Replace a document
      { replaceOne: { filter: { item: 'A' }, replacement: { item: 'A', qty: 500, price: 9.99 } } },

      // Upsert
      { updateOne: { filter: { item: 'Z' }, update: { $set: { qty: 75 } }, upsert: true } },

      // Delete old items
      { deleteMany: { filter: { qty: { $lt: 10 } } } }
    ];

    const mixedResult = await inventory.bulkWrite(mixedOps);
    console.log(`✅ Inserted: ${mixedResult.insertedCount}`);
    console.log(`✅ Updated: ${mixedResult.modifiedCount}`);
    console.log(`✅ Upserted: ${mixedResult.upsertedCount}`);
    console.log(`✅ Deleted: ${mixedResult.deletedCount}\n`);

    // =========================
    // PERFORMANCE COMPARISON
    // =========================
    console.log('4️⃣  PERFORMANCE: Bulk vs Individual');
    console.log('='.repeat(60));

    const testData = Array.from({ length: 500 }, (_, i) => ({
      item: `Test-${i}`,
      value: i
    }));

    // Individual inserts
    console.time('500 individual inserts');
    for (const doc of testData.slice(0, 500)) {
      await inventory.insertOne(doc);
    }
    console.timeEnd('500 individual inserts');

    // Bulk insert
    const bulkInserts = testData.map(doc => ({
      insertOne: { document: { ...doc, bulk: true } }
    }));

    console.time('500 bulk inserts');
    await inventory.bulkWrite(bulkInserts, { ordered: false });
    console.timeEnd('500 bulk inserts');

    console.log('\n💡 Bulk operations are significantly faster!\n');

    // Final count
    const finalCount = await inventory.countDocuments({});
    console.log(`📊 Total documents: ${finalCount}\n`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

bulkOperations()
  .then(() => console.log('🎉 Bulk operations completed!'))
  .catch(console.error);

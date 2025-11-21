/**
 * Chapter 17 - High-Performance Write Operations
 * Bulk write optimization and performance tuning
 */

const { MongoClient } = require('mongodb');

async function highPerformanceWrites() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter17_performance');
    const metrics = db.collection('metrics');

    console.log('⚡ HIGH-PERFORMANCE WRITE OPERATIONS\n');

    await metrics.deleteMany({});

    // =========================
    // PERFORMANCE COMPARISON
    // =========================
    console.log('1️⃣  Performance Comparison');
    console.log('='.repeat(60));

    const testData = Array.from({ length: 5000 }, (_, i) => ({
      sensor: `SENSOR${(i % 100).toString().padStart(3, '0')}`,
      temperature: 20 + Math.random() * 10,
      humidity: 40 + Math.random() * 30,
      timestamp: new Date(Date.now() - Math.random() * 86400000),
      reading: Math.random() * 100
    }));

    // Individual inserts (slow)
    console.log('\n📝 Individual inserts (not recommended):');
    console.time('Individual inserts (100 docs)');
    for (let i = 0; i < 100; i++) {
      await metrics.insertOne(testData[i]);
    }
    console.timeEnd('Individual inserts (100 docs)');

    // Bulk insert (fast)
    console.log('\n📦 Bulk insert (recommended):');
    console.time('Bulk insert (5000 docs)');
    await metrics.insertMany(testData, { ordered: false });
    console.timeEnd('Bulk insert (5000 docs)');

    console.log('\n✅ Bulk operations are 10-50x faster!\n');

    // =========================
    // WRITE CONCERN TUNING
    // =========================
    console.log('2️⃣  Write Concern Performance');
    console.log('='.repeat(60));

    await metrics.deleteMany({});

    // w:0 (unacknowledged, fastest but unsafe)
    console.log('\n⚠️  w:0 (unacknowledged - not recommended):');
    console.time('Insert with w:0');
    await metrics.insertMany(
      testData.slice(0, 1000),
      { writeConcern: { w: 0 }, ordered: false }
    );
    console.timeEnd('Insert with w:0');

    // w:1 (acknowledged, default)
    console.log('\n✅ w:1 (acknowledged - recommended):');
    console.time('Insert with w:1');
    await metrics.insertMany(
      testData.slice(1000, 2000),
      { writeConcern: { w: 1 }, ordered: false }
    );
    console.timeEnd('Insert with w:1');

    // w:'majority' (safest but slower)
    console.log('\n🔒 w:majority (safest, slower):');
    console.time('Insert with w:majority');
    await metrics.insertMany(
      testData.slice(2000, 3000),
      { writeConcern: { w: 'majority' }, ordered: false }
    );
    console.timeEnd('Insert with w:majority');

    // =========================
    // BULK WRITE OPERATIONS
    // =========================
    console.log('\n3️⃣  Advanced Bulk Write Operations');
    console.log('='.repeat(60));

    const bulkOps = [
      {
        insertOne: {
          document: { sensor: 'NEW001', temperature: 25, timestamp: new Date() }
        }
      },
      {
        updateMany: {
          filter: { temperature: { $gt: 28 } },
          update: { $set: { alert: true } }
        }
      },
      {
        deleteMany: {
          filter: { timestamp: { $lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }
        }
      }
    ];

    console.time('Bulk write (mixed operations)');
    const bulkResult = await metrics.bulkWrite(bulkOps, { ordered: false });
    console.timeEnd('Bulk write (mixed operations)');

    console.log(`\nResults:`);
    console.log(`  Inserted: ${bulkResult.insertedCount}`);
    console.log(`  Updated: ${bulkResult.modifiedCount}`);
    console.log(`  Deleted: ${bulkResult.deletedCount}\n`);

    // =========================
    // BATCHING STRATEGY
    // =========================
    console.log('4️⃣  Optimal Batching Strategy');
    console.log('='.repeat(60));

    const largDataset = Array.from({ length: 50000 }, (_, i) => ({
      id: i,
      data: 'x'.repeat(100),
      timestamp: new Date()
    }));

    const batchSize = 1000;
    let totalInserted = 0;

    console.log(`\nInserting 50,000 documents in batches of ${batchSize}...`);
    console.time('Batched inserts');

    for (let i = 0; i < largDataset.length; i += batchSize) {
      const batch = largDataset.slice(i, i + batchSize);
      await metrics.insertMany(batch, { ordered: false });
      totalInserted += batch.length;

      if (i % 10000 === 0) {
        console.log(`  Progress: ${totalInserted} / ${largDataset.length}`);
      }
    }

    console.timeEnd('Batched inserts');
    console.log(`✅ Inserted ${totalInserted} documents\n`);

    // =========================
    // BEST PRACTICES
    // =========================
    console.log('5️⃣  Write Performance Best Practices');
    console.log('='.repeat(60));

    console.log('\n✓ DO:');
    console.log('  • Use insertMany() for bulk inserts');
    console.log('  • Set ordered:false for better performance');
    console.log('  • Batch large datasets (1000-10000 docs per batch)');
    console.log('  • Use appropriate write concern (w:1 for most cases)');
    console.log('  • Create indexes before bulk loading');
    console.log('  • Use connection pooling');
    console.log('  • Monitor write performance metrics');

    console.log('\n✗ DON\'T:');
    console.log('  • Use individual inserts in loops');
    console.log('  • Use w:0 in production (unsafe)');
    console.log('  • Create indexes during bulk loading');
    console.log('  • Use w:majority unnecessarily');
    console.log('  • Insert huge batches (>10000 docs)');
    console.log('  • Ignore write errors');

    // Final stats
    const finalCount = await metrics.countDocuments({});
    console.log(`\n📊 Total documents in collection: ${finalCount}\n`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

highPerformanceWrites()
  .then(() => console.log('🎉 High-performance writes demonstration completed!'))
  .catch(console.error);

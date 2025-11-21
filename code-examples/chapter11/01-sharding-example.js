/**
 * Chapter 11 - Sharding Example
 * Demonstrates sharding concepts and shard key selection
 */

const { MongoClient } = require('mongodb');

async function shardingExample() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter11_sharding');

    console.log('🔀 MONGODB SHARDING CONCEPTS\n');

    // =========================
    // SHARD KEY SELECTION
    // =========================
    console.log('1️⃣  Shard Key Selection Strategies');
    console.log('='.repeat(60));

    console.log('\n📌 Good Shard Keys:');
    console.log('  ✓ High cardinality (many unique values)');
    console.log('  ✓ Even write distribution');
    console.log('  ✓ Query isolation (targeted queries)');
    console.log('  ✓ Monotonically increasing values avoided (causes hotspots)');

    console.log('\n🎯 Example Shard Keys:\n');

    // Example 1: User ID (hash-based)
    console.log('  USER COLLECTION:');
    console.log('    Shard key: { userId: "hashed" }');
    console.log('    ✓ Evenly distributed writes');
    console.log('    ✓ High cardinality');
    console.log('    ✗ Range queries scatter across shards\n');

    // Example 2: Compound shard key
    console.log('  ORDERS COLLECTION:');
    console.log('    Shard key: { customerId: 1, orderDate: 1 }');
    console.log('    ✓ Targeted queries by customerId');
    console.log('    ✓ Time-based partitioning');
    console.log('    ✓ Good for customer-specific queries\n');

    // Example 3: Location-based
    console.log('  EVENTS COLLECTION (Geo-distributed):');
    console.log('    Shard key: { region: 1, timestamp: 1 }');
    console.log('    ✓ Geographic isolation');
    console.log('    ✓ Targeted queries by region');
    console.log('    ✓ Useful for multi-region deployments\n');

    // =========================
    // SIMULATED SHARD DISTRIBUTION
    // =========================
    console.log('2️⃣  Simulating Shard Distribution');
    console.log('='.repeat(60));

    const users = db.collection('users_sharded');
    await users.deleteMany({});

    // Insert documents that would distribute across shards
    const userData = Array.from({ length: 1000 }, (_, i) => ({
      userId: `USER${String(i).padStart(6, '0')}`,
      name: `User ${i}`,
      region: ['US-East', 'US-West', 'EU', 'Asia'][i % 4],
      createdAt: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000)
    }));

    await users.insertMany(userData);

    // Analyze distribution by region (simulating shard distribution)
    const distribution = await users.aggregate([
      {
        $group: {
          _id: '$region',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]).toArray();

    console.log('\nDocument distribution by region (shard key):');
    distribution.forEach(region => {
      const percentage = ((region.count / 1000) * 100).toFixed(1);
      console.log(`  ${region._id}: ${region.count} docs (${percentage}%)`);
    });

    // =========================
    // CHUNK DISTRIBUTION SIMULATION
    // =========================
    console.log('\n3️⃣  Chunk Distribution Simulation');
    console.log('='.repeat(60));

    // Simulate chunk ranges
    const chunkRanges = [
      { shard: 'shard0', min: 0, max: 250, region: 'US-East' },
      { shard: 'shard1', min: 250, max: 500, region: 'US-West' },
      { shard: 'shard2', min: 500, max: 750, region: 'EU' },
      { shard: 'shard3', min: 750, max: 1000, region: 'Asia' }
    ];

    console.log('\nChunk ranges across shards:');
    chunkRanges.forEach(chunk => {
      console.log(`  ${chunk.shard}: [${chunk.min}, ${chunk.max}) - ${chunk.region}`);
    });

    // =========================
    // QUERY ROUTING
    // =========================
    console.log('\n4️⃣  Query Routing Examples');
    console.log('='.repeat(60));

    console.log('\nTargeted query (single shard):');
    console.log('  db.users.find({ region: "US-East" })');
    console.log('  → Routes to shard0 only ✓\n');

    console.log('Scatter-gather query (all shards):');
    console.log('  db.users.find({ name: /User 5/ })');
    console.log('  → Routes to all shards ✗\n');

    console.log('Compound shard key query:');
    console.log('  db.orders.find({ customerId: "CUST123", orderDate: { $gte: date } })');
    console.log('  → Routes to specific shard ✓\n');

    // =========================
    // BEST PRACTICES
    // =========================
    console.log('5️⃣  Sharding Best Practices');
    console.log('='.repeat(60));

    console.log('\n✓ DO:');
    console.log('  • Choose shard keys based on query patterns');
    console.log('  • Test shard key with production-like data');
    console.log('  • Monitor chunk distribution');
    console.log('  • Use compound shard keys for better targeting');
    console.log('  • Pre-split chunks for large imports');

    console.log('\n✗ DON\'T:');
    console.log('  • Use low-cardinality fields (e.g., boolean)');
    console.log('  • Use monotonically increasing values (causes hotspots)');
    console.log('  • Ignore query patterns');
    console.log('  • Change shard key after sharding (immutable)');
    console.log('  • Create too many small chunks');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

shardingExample()
  .then(() => console.log('\n🎉 Sharding example completed!'))
  .catch(console.error);

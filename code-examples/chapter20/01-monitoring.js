/**
 * Chapter 20 - Performance Monitoring and Tuning
 * MongoDB monitoring and diagnostic tools
 */

const { MongoClient } = require('mongodb');

async function performanceMonitoring() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter20_monitoring');

    console.log('📊 MONGODB PERFORMANCE MONITORING\n');

    // =========================
    // SERVER STATUS
    // =========================
    console.log('1️⃣  Server Status and Metrics');
    console.log('='.repeat(60));

    const adminDb = client.db('admin');
    const serverStatus = await adminDb.command({ serverStatus: 1 });

    console.log('\n🖥️  Server Information:');
    console.log(`   Version: ${serverStatus.version}`);
    console.log(`   Process: ${serverStatus.process}`);
    console.log(`   Uptime: ${(serverStatus.uptime / 3600).toFixed(2)} hours`);

    console.log('\n📡 Connections:');
    console.log(`   Current: ${serverStatus.connections.current}`);
    console.log(`   Available: ${serverStatus.connections.available}`);
    console.log(`   Total Created: ${serverStatus.connections.totalCreated}`);

    console.log('\n💾 Memory:');
    console.log(`   Resident: ${(serverStatus.mem.resident || 0)} MB`);
    console.log(`   Virtual: ${(serverStatus.mem.virtual || 0)} MB`);

    console.log('\n📈 Network:');
    console.log(`   Bytes In: ${(serverStatus.network.bytesIn / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Bytes Out: ${(serverStatus.network.bytesOut / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Requests: ${serverStatus.network.numRequests}`);

    console.log('\n⚙️  Operations:');
    if (serverStatus.opcounters) {
      console.log(`   Insert: ${serverStatus.opcounters.insert}`);
      console.log(`   Query: ${serverStatus.opcounters.query}`);
      console.log(`   Update: ${serverStatus.opcounters.update}`);
      console.log(`   Delete: ${serverStatus.opcounters.delete}`);
    }

    // =========================
    // DATABASE STATS
    // =========================
    console.log('\n2️⃣  Database Statistics');
    console.log('='.repeat(60));

    const dbStats = await db.stats();
    console.log(`\nDatabase: ${db.databaseName}`);
    console.log(`   Collections: ${dbStats.collections}`);
    console.log(`   Documents: ${dbStats.objects}`);
    console.log(`   Data Size: ${(dbStats.dataSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Storage Size: ${(dbStats.storageSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Indexes: ${dbStats.indexes}`);
    console.log(`   Index Size: ${(dbStats.indexSize / 1024 / 1024).toFixed(2)} MB`);

    // =========================
    // COLLECTION STATS
    // =========================
    console.log('\n3️⃣  Collection Statistics');
    console.log('='.repeat(60));

    // Create sample collection
    const testCollection = db.collection('test_monitoring');
    await testCollection.deleteMany({});

    await testCollection.insertMany(
      Array.from({ length: 1000 }, (_, i) => ({
        id: i,
        data: 'test data',
        timestamp: new Date()
      }))
    );

    const collStats = await db.command({ collStats: 'test_monitoring' });
    console.log(`\nCollection: ${collStats.ns}`);
    console.log(`   Documents: ${collStats.count}`);
    console.log(`   Size: ${(collStats.size / 1024).toFixed(2)} KB`);
    console.log(`   Avg Document Size: ${collStats.avgObjSize} bytes`);
    console.log(`   Storage Size: ${(collStats.storageSize / 1024).toFixed(2)} KB`);
    console.log(`   Indexes: ${collStats.nindexes}`);
    console.log(`   Total Index Size: ${(collStats.totalIndexSize / 1024).toFixed(2)} KB`);

    // =========================
    // QUERY PROFILING
    // =========================
    console.log('\n4️⃣  Query Profiling');
    console.log('='.repeat(60));

    // Enable profiling (level 2 = profile all operations)
    await db.setProfilingLevel(2);
    console.log('\n✅ Profiling enabled (level 2)');

    // Run some queries
    await testCollection.findOne({ id: 500 });
    await testCollection.find({ id: { $gt: 100, $lt: 200 } }).toArray();

    // Get profiling data
    const profileData = await db.collection('system.profile')
      .find({})
      .sort({ ts: -1 })
      .limit(5)
      .toArray();

    console.log('\n📝 Recent operations:');
    profileData.forEach((op, i) => {
      console.log(`\n   ${i + 1}. ${op.op} on ${op.ns}`);
      console.log(`      Duration: ${op.millis}ms`);
      console.log(`      Documents: ${op.nreturned || op.nModified || 0}`);
    });

    // Disable profiling
    await db.setProfilingLevel(0);

    // =========================
    // CURRENT OPERATIONS
    // =========================
    console.log('\n5️⃣  Current Operations');
    console.log('='.repeat(60));

    const currentOps = await adminDb.command({ currentOp: 1 });
    console.log(`\nActive operations: ${currentOps.inprog.length}`);

    if (currentOps.inprog.length > 0) {
      currentOps.inprog.slice(0, 3).forEach(op => {
        console.log(`\n   Operation: ${op.op}`);
        console.log(`   Running: ${op.secs_running}s`);
        if (op.ns) console.log(`   Namespace: ${op.ns}`);
      });
    }

    // =========================
    // INDEX USAGE STATS
    // =========================
    console.log('\n6️⃣  Index Usage Statistics');
    console.log('='.repeat(60));

    await testCollection.createIndex({ id: 1 });
    await testCollection.createIndex({ timestamp: 1 });

    const indexStats = await testCollection.aggregate([
      { $indexStats: {} }
    ]).toArray();

    console.log('\nIndex usage:');
    indexStats.forEach(idx => {
      console.log(`\n   ${idx.name}:`);
      console.log(`      Accesses: ${idx.accesses.ops}`);
      console.log(`      Since: ${idx.accesses.since}`);
    });

    // =========================
    // MONITORING BEST PRACTICES
    // =========================
    console.log('\n7️⃣  Monitoring Best Practices');
    console.log('='.repeat(60));

    console.log('\n📌 Key Metrics to Monitor:');
    console.log('   • Connection count and pool usage');
    console.log('   • Operation latency (p50, p95, p99)');
    console.log('   • Slow queries (>100ms)');
    console.log('   • Memory usage and page faults');
    console.log('   • Disk I/O and IOPS');
    console.log('   • Replication lag (if using replica sets)');
    console.log('   • Index hit ratio');
    console.log('   • Lock contention');

    console.log('\n🔧 Monitoring Tools:');
    console.log('   • MongoDB Cloud Manager / Ops Manager');
    console.log('   • MongoDB Compass (GUI)');
    console.log('   • Prometheus + Grafana');
    console.log('   • mongotop (top-like utility)');
    console.log('   • mongostat (vmstat-like utility)');
    console.log('   • Database profiler');
    console.log('   • Application performance monitoring (APM)');

    console.log('\n⚠️  Alert Thresholds:');
    console.log('   • Connection pool >80% utilized');
    console.log('   • Queries >1000ms');
    console.log('   • Memory usage >90%');
    console.log('   • Disk utilization >85%');
    console.log('   • Replication lag >10 seconds');
    console.log('   • Lock wait time >100ms');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

performanceMonitoring()
  .then(() => console.log('\n🎉 Monitoring demonstration completed!'))
  .catch(console.error);

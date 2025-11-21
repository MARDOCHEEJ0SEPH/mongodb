# Chapter 23: Scaling MongoDB Applications

## Overview

Scaling database systems requires understanding both vertical and horizontal scaling strategies, along with application-level patterns that distribute load effectively. This chapter explores comprehensive scaling approaches for MongoDB, from hardware upgrades to sharding strategies, read scaling patterns, microservices architectures, and cloud auto-scaling implementations.

## Learning Objectives

By the end of this chapter, you will be able to:

- Implement vertical scaling strategies and understand their limitations
- Design and execute horizontal scaling with sharding
- Implement read scaling patterns using replicas and caching
- Apply application-level scaling patterns including microservices and CQRS
- Configure cloud auto-scaling based on metrics and predictive models
- Optimize costs while maintaining performance and availability

## 23.1 Vertical Scaling

### 23.1.1 Hardware Upgrades

Vertical scaling involves increasing the resources of individual servers.

**Resource Assessment:**

```javascript
// MongoDB resource utilization analysis
class ResourceAnalyzer {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
  }

  async analyze() {
    const client = await MongoClient.connect(this.mongoUri);
    const admin = client.db('admin');

    const analysis = {
      timestamp: new Date(),
      current: {},
      recommendations: []
    };

    // Get current server status
    const serverStatus = await admin.command({ serverStatus: 1 });

    // CPU Analysis
    analysis.current.cpu = {
      availableCores: serverStatus.host?.split(',').length || 'unknown',
      usage: serverStatus.extra_info?.page_faults || 0
    };

    // Memory Analysis
    const wiredTiger = serverStatus.wiredTiger;
    const cacheMaxBytes = wiredTiger?.cache['maximum bytes configured'] || 0;
    const cacheUsedBytes = wiredTiger?.cache['bytes currently in the cache'] || 0;
    const cacheDirtyBytes = wiredTiger?.cache['tracked dirty bytes in the cache'] || 0;

    analysis.current.memory = {
      configured: (cacheMaxBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      used: (cacheUsedBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      dirty: (cacheDirtyBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      utilization: ((cacheUsedBytes / cacheMaxBytes) * 100).toFixed(2) + '%'
    };

    // Check if cache is under pressure
    if (cacheUsedBytes / cacheMaxBytes > 0.95) {
      analysis.recommendations.push({
        type: 'MEMORY',
        severity: 'HIGH',
        message: 'WiredTiger cache utilization > 95%. Consider increasing RAM.',
        suggestedAction: 'Increase memory or reduce cache size configuration'
      });
    }

    // Disk I/O Analysis
    const dbStats = await client.db('production').stats();
    analysis.current.disk = {
      dataSize: (dbStats.dataSize / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      indexSize: (dbStats.indexSize / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      storageSize: (dbStats.storageSize / 1024 / 1024 / 1024).toFixed(2) + ' GB',
      workingSet: ((dbStats.dataSize + dbStats.indexSize) / 1024 / 1024 / 1024).toFixed(2) + ' GB'
    };

    // Check if working set fits in memory
    const workingSetBytes = dbStats.dataSize + dbStats.indexSize;
    if (workingSetBytes > cacheMaxBytes) {
      analysis.recommendations.push({
        type: 'MEMORY',
        severity: 'MEDIUM',
        message: 'Working set exceeds cache size. May cause disk I/O.',
        workingSet: (workingSetBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        cacheSize: (cacheMaxBytes / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        suggestedAction: 'Increase RAM to fit entire working set in cache'
      });
    }

    // Connection Analysis
    analysis.current.connections = {
      current: serverStatus.connections.current,
      available: serverStatus.connections.available,
      utilizationPct: ((serverStatus.connections.current /
                       (serverStatus.connections.current + serverStatus.connections.available)) * 100).toFixed(2)
    };

    if (serverStatus.connections.current /
        (serverStatus.connections.current + serverStatus.connections.available) > 0.8) {
      analysis.recommendations.push({
        type: 'CONNECTION',
        severity: 'MEDIUM',
        message: 'Connection utilization > 80%.',
        suggestedAction: 'Increase maxIncomingConnections or implement connection pooling'
      });
    }

    await client.close();

    this.printAnalysis(analysis);
    return analysis;
  }

  printAnalysis(analysis) {
    console.log('\n=== RESOURCE UTILIZATION ANALYSIS ===\n');
    console.log('Timestamp:', analysis.timestamp);
    console.log('\nCurrent Resources:');
    console.log(JSON.stringify(analysis.current, null, 2));
    console.log('\nRecommendations:');
    analysis.recommendations.forEach(rec => {
      console.log(`[${rec.severity}] ${rec.type}: ${rec.message}`);
      console.log(`  Action: ${rec.suggestedAction}\n`);
    });
  }
}

// Usage
const analyzer = new ResourceAnalyzer('mongodb://localhost:27017');
analyzer.analyze();
```

**Optimizing WiredTiger Configuration:**

```yaml
# mongod.conf - Optimized for large memory server

storage:
  dbPath: /data/mongodb
  journal:
    enabled: true
  wiredTiger:
    engineConfig:
      # Set cache to 50% of RAM (minus 1-2 GB for OS)
      # For 64GB RAM server: 30GB cache
      cacheSizeGB: 30
      journalCompressor: snappy
      directoryForIndexes: true  # Separate directory for indexes
    collectionConfig:
      blockCompressor: snappy
    indexConfig:
      prefixCompression: true

# For servers with NVMe SSD
  syncPeriodSecs: 60  # Increase for better performance on fast disks

systemLog:
  destination: file
  path: /var/log/mongodb/mongod.log
  logAppend: true

net:
  port: 27017
  bindIp: 0.0.0.0
  maxIncomingConnections: 5000  # Increased for high-memory server

operationProfiling:
  mode: slowOp
  slowOpThresholdMs: 100
```

### 23.1.2 Storage Optimization

**Choosing the Right Storage:**

```javascript
// Storage performance testing
class StoragePerformanceTester {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
  }

  async runTests() {
    const client = await MongoClient.connect(this.mongoUri);
    const db = client.db('performance_test');
    const collection = db.collection('storage_test');

    const results = {
      timestamp: new Date(),
      tests: []
    };

    // Test 1: Sequential Writes
    results.tests.push(
      await this.testSequentialWrites(collection)
    );

    // Test 2: Random Writes
    results.tests.push(
      await this.testRandomWrites(collection)
    );

    // Test 3: Sequential Reads
    results.tests.push(
      await this.testSequentialReads(collection)
    );

    // Test 4: Random Reads
    results.tests.push(
      await this.testRandomReads(collection)
    );

    // Cleanup
    await collection.drop();
    await client.close();

    this.printResults(results);
    return results;
  }

  async testSequentialWrites(collection) {
    const docCount = 100000;
    const startTime = Date.now();

    const docs = [];
    for (let i = 0; i < docCount; i++) {
      docs.push({
        _id: i,
        value: Math.random(),
        timestamp: new Date(),
        data: 'x'.repeat(1000)
      });

      if (docs.length >= 1000) {
        await collection.insertMany(docs, { ordered: true });
        docs.length = 0;
      }
    }

    if (docs.length > 0) {
      await collection.insertMany(docs, { ordered: true });
    }

    const duration = Date.now() - startTime;
    const throughput = (docCount / duration * 1000).toFixed(2);

    return {
      test: 'Sequential Writes',
      documents: docCount,
      duration: duration + ' ms',
      throughput: throughput + ' docs/sec'
    };
  }

  async testRandomWrites(collection) {
    const updateCount = 50000;
    const maxId = 100000;
    const startTime = Date.now();

    for (let i = 0; i < updateCount; i++) {
      const randomId = Math.floor(Math.random() * maxId);
      await collection.updateOne(
        { _id: randomId },
        { $set: { updated: new Date(), value: Math.random() } }
      );
    }

    const duration = Date.now() - startTime;
    const throughput = (updateCount / duration * 1000).toFixed(2);

    return {
      test: 'Random Writes',
      updates: updateCount,
      duration: duration + ' ms',
      throughput: throughput + ' ops/sec'
    };
  }

  async testSequentialReads(collection) {
    const startTime = Date.now();

    const cursor = collection.find({}).sort({ _id: 1 });
    let count = 0;

    while (await cursor.hasNext()) {
      await cursor.next();
      count++;
    }

    const duration = Date.now() - startTime;
    const throughput = (count / duration * 1000).toFixed(2);

    return {
      test: 'Sequential Reads',
      documents: count,
      duration: duration + ' ms',
      throughput: throughput + ' docs/sec'
    };
  }

  async testRandomReads(collection) {
    const readCount = 50000;
    const maxId = 100000;
    const startTime = Date.now();

    for (let i = 0; i < readCount; i++) {
      const randomId = Math.floor(Math.random() * maxId);
      await collection.findOne({ _id: randomId });
    }

    const duration = Date.now() - startTime;
    const throughput = (readCount / duration * 1000).toFixed(2);

    return {
      test: 'Random Reads',
      documents: readCount,
      duration: duration + ' ms',
      throughput: throughput + ' ops/sec'
    };
  }

  printResults(results) {
    console.log('\n=== STORAGE PERFORMANCE TEST RESULTS ===\n');
    results.tests.forEach(test => {
      console.log(`${test.test}:`);
      console.log(`  Documents/Updates: ${test.documents || test.updates}`);
      console.log(`  Duration: ${test.duration}`);
      console.log(`  Throughput: ${test.throughput}\n`);
    });
  }
}
```

### 23.1.3 Limitations of Vertical Scaling

```javascript
// Calculate vertical scaling cost efficiency
class ScalingCostAnalysis {
  analyzeVerticalScaling() {
    // Cost example (AWS pricing - approximate)
    const instanceTypes = [
      { name: 'r6g.xlarge',   vcpu: 4,   ram: 32,  hourly: 0.252,  storage: 'EBS' },
      { name: 'r6g.2xlarge',  vcpu: 8,   ram: 64,  hourly: 0.504,  storage: 'EBS' },
      { name: 'r6g.4xlarge',  vcpu: 16,  ram: 128, hourly: 1.008,  storage: 'EBS' },
      { name: 'r6g.8xlarge',  vcpu: 32,  ram: 256, hourly: 2.016,  storage: 'EBS' },
      { name: 'r6g.16xlarge', vcpu: 64,  ram: 512, hourly: 4.032,  storage: 'EBS' }
    ];

    console.log('\n=== VERTICAL SCALING COST ANALYSIS ===\n');
    console.log('Instance Type    vCPU   RAM(GB)   $/hour   $/month   $/vCPU   $/GB RAM');
    console.log('─'.repeat(80));

    const baseline = instanceTypes[0];

    instanceTypes.forEach(instance => {
      const monthly = (instance.hourly * 730).toFixed(2);
      const costPerVcpu = (instance.hourly / instance.vcpu).toFixed(4);
      const costPerGbRam = (instance.hourly / instance.ram).toFixed(4);
      const costIncreasePct = ((instance.hourly / baseline.hourly - 1) * 100).toFixed(0);
      const performanceIncreasePct = ((instance.vcpu / baseline.vcpu - 1) * 100).toFixed(0);

      console.log(
        `${instance.name.padEnd(15)} ${instance.vcpu.toString().padEnd(6)} ` +
        `${instance.ram.toString().padEnd(9)} $${instance.hourly.toFixed(3).padEnd(7)} ` +
        `$${monthly.padEnd(8)} $${costPerVcpu.padEnd(7)} $${costPerGbRam}`
      );

      if (instance !== baseline) {
        console.log(
          `  → ${costIncreasePct}% cost increase for ${performanceIncreasePct}% performance increase`
        );
      }
    });

    console.log('\nDiminishing Returns:');
    console.log('- Doubling resources doesn\'t double performance');
    console.log('- Single point of failure remains');
    console.log('- Hardware limitations (e.g., max 512GB RAM)');
    console.log('- Network bandwidth constraints');
    console.log('\nWhen to stop vertical scaling:');
    console.log('- Cost per unit performance increases significantly');
    console.log('- Approaching hardware limits');
    console.log('- Need higher availability');
    console.log('- Geographic distribution required');
  }
}

new ScalingCostAnalysis().analyzeVerticalScaling();
```

## 23.2 Horizontal Scaling with Sharding

### 23.2.1 When to Shard

```javascript
// Sharding decision framework
class ShardingAnalyzer {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
  }

  async shouldShard() {
    const client = await MongoClient.connect(this.mongoUri);
    const admin = client.db('admin');

    const criteria = {
      timestamp: new Date(),
      checks: [],
      recommendation: null
    };

    // Check 1: Data Size
    const dbStats = await client.db('production').stats();
    const dataSizeGB = dbStats.dataSize / 1024 / 1024 / 1024;
    const shouldShardBySize = dataSizeGB > 200; // Threshold: 200GB

    criteria.checks.push({
      criterion: 'Data Size',
      value: dataSizeGB.toFixed(2) + ' GB',
      threshold: '200 GB',
      needsSharding: shouldShardBySize,
      score: shouldShardBySize ? 10 : 0
    });

    // Check 2: Working Set vs RAM
    const serverStatus = await admin.command({ serverStatus: 1 });
    const cacheMaxBytes = serverStatus.wiredTiger?.cache['maximum bytes configured'] || 0;
    const workingSetBytes = dbStats.dataSize + dbStats.indexSize;
    const workingSetGB = workingSetBytes / 1024 / 1024 / 1024;
    const cacheGB = cacheMaxBytes / 1024 / 1024 / 1024;
    const shouldShardByWorkingSet = workingSetBytes > cacheMaxBytes * 0.8;

    criteria.checks.push({
      criterion: 'Working Set vs RAM',
      value: `${workingSetGB.toFixed(2)} GB working set, ${cacheGB.toFixed(2)} GB cache`,
      threshold: 'Working set < 80% of cache',
      needsSharding: shouldShardByWorkingSet,
      score: shouldShardByWorkingSet ? 8 : 0
    });

    // Check 3: Write Throughput
    const opcounters = serverStatus.opcounters;
    const prevOpcounters = this.loadPreviousOpcounters();
    const writesPerSec = prevOpcounters ?
      (opcounters.insert + opcounters.update + opcounters.delete -
       prevOpcounters.insert - prevOpcounters.update - prevOpcounters.delete) / 60 : 0;
    const shouldShardByWrites = writesPerSec > 10000;

    criteria.checks.push({
      criterion: 'Write Throughput',
      value: writesPerSec.toFixed(0) + ' writes/sec',
      threshold: '10000 writes/sec',
      needsSharding: shouldShardByWrites,
      score: shouldShardByWrites ? 9 : 0
    });

    // Check 4: Read Throughput
    const readsPerSec = prevOpcounters ?
      (opcounters.query + opcounters.getmore -
       prevOpcounters.query - prevOpcounters.getmore) / 60 : 0;
    const shouldShardByReads = readsPerSec > 50000;

    criteria.checks.push({
      criterion: 'Read Throughput',
      value: readsPerSec.toFixed(0) + ' reads/sec',
      threshold: '50000 reads/sec',
      needsSharding: shouldShardByReads,
      score: shouldShardByReads ? 7 : 0
    });

    // Check 5: Geographic Distribution
    // This would require application-level data analysis
    const needsGeoDistribution = false; // Placeholder

    criteria.checks.push({
      criterion: 'Geographic Distribution',
      value: needsGeoDistribution ? 'Required' : 'Not required',
      threshold: 'N/A',
      needsSharding: needsGeoDistribution,
      score: needsGeoDistribution ? 10 : 0
    });

    // Calculate total score
    const totalScore = criteria.checks.reduce((sum, check) => sum + check.score, 0);
    const maxScore = criteria.checks.length * 10;

    criteria.totalScore = totalScore;
    criteria.maxScore = maxScore;
    criteria.scorePercentage = (totalScore / maxScore * 100).toFixed(0);

    // Make recommendation
    if (totalScore > 20) {
      criteria.recommendation = 'STRONGLY RECOMMEND SHARDING';
      criteria.rationale = 'Multiple criteria exceed thresholds. Sharding will improve performance and scalability.';
    } else if (totalScore > 10) {
      criteria.recommendation = 'CONSIDER SHARDING';
      criteria.rationale = 'Some criteria approach thresholds. Plan for sharding in the near future.';
    } else {
      criteria.recommendation = 'CONTINUE VERTICAL SCALING';
      criteria.rationale = 'Current load is manageable with vertical scaling. Monitor metrics closely.';
    }

    await client.close();

    this.printAnalysis(criteria);
    return criteria;
  }

  loadPreviousOpcounters() {
    // Load from previous measurement (implementation detail)
    return null;
  }

  printAnalysis(criteria) {
    console.log('\n=== SHARDING DECISION ANALYSIS ===\n');
    console.log(`Timestamp: ${criteria.timestamp}\n`);

    console.log('Criteria Analysis:');
    criteria.checks.forEach(check => {
      const status = check.needsSharding ? '⚠️  EXCEEDS' : '✓ OK';
      console.log(`${status} ${check.criterion}`);
      console.log(`  Current: ${check.value}`);
      console.log(`  Threshold: ${check.threshold}`);
      console.log(`  Score: ${check.score}/10\n`);
    });

    console.log(`Total Score: ${criteria.totalScore}/${criteria.maxScore} (${criteria.scorePercentage}%)\n`);
    console.log(`RECOMMENDATION: ${criteria.recommendation}`);
    console.log(`Rationale: ${criteria.rationale}`);
  }
}
```

### 23.2.2 Shard Key Selection Revisited

```javascript
// Advanced shard key analysis
class ShardKeyAnalyzer {
  constructor(mongoUri, database, collection) {
    this.mongoUri = mongoUri;
    this.database = database;
    this.collection = collection;
  }

  async analyzeCandidates(candidateFields) {
    const client = await MongoClient.connect(this.mongoUri);
    const coll = client.db(this.database).collection(this.collection);

    const analysis = {
      timestamp: new Date(),
      collection: `${this.database}.${this.collection}`,
      candidates: []
    };

    for (const field of candidateFields) {
      const score = await this.scoreShardKey(coll, field);
      analysis.candidates.push(score);
    }

    // Sort by total score
    analysis.candidates.sort((a, b) => b.totalScore - a.totalScore);

    await client.close();

    this.printAnalysis(analysis);
    return analysis;
  }

  async scoreShardKey(collection, field) {
    const score = {
      field: Array.isArray(field) ? field.join(', ') : field,
      metrics: {},
      totalScore: 0
    };

    // Metric 1: Cardinality (0-25 points)
    const cardinality = await collection.distinct(field).then(arr => arr.length);
    const totalDocs = await collection.countDocuments();
    const cardinalityRatio = cardinality / totalDocs;

    score.metrics.cardinality = {
      unique: cardinality,
      total: totalDocs,
      ratio: cardinalityRatio.toFixed(4),
      score: Math.min(cardinalityRatio * 25, 25)
    };

    // Metric 2: Write Distribution (0-25 points)
    const writeDistribution = await this.analyzeWriteDistribution(collection, field);
    score.metrics.writeDistribution = writeDistribution;

    // Metric 3: Query Patterns (0-25 points)
    const queryPatterns = await this.analyzeQueryPatterns(collection, field);
    score.metrics.queryPatterns = queryPatterns;

    // Metric 4: Frequency (0-25 points)
    const frequency = await this.analyzeFrequency(collection, field);
    score.metrics.frequency = frequency;

    // Calculate total score
    score.totalScore =
      score.metrics.cardinality.score +
      score.metrics.writeDistribution.score +
      score.metrics.queryPatterns.score +
      score.metrics.frequency.score;

    return score;
  }

  async analyzeWriteDistribution(collection, field) {
    // Sample recent writes to check for hotspots
    const recentDocs = await collection
      .find({})
      .sort({ _id: -1 })
      .limit(10000)
      .toArray();

    const valueCounts = {};
    recentDocs.forEach(doc => {
      const value = this.getFieldValue(doc, field);
      valueCounts[value] = (valueCounts[value] || 0) + 1;
    });

    const values = Object.values(valueCounts);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    const coefficientOfVariation = stdDev / avg;

    // Lower CV = better distribution
    // Score: 25 points for CV < 0.5, decreasing linearly to 0 for CV > 2.0
    const score = Math.max(0, 25 - (coefficientOfVariation - 0.5) / 1.5 * 25);

    return {
      uniqueValues: Object.keys(valueCounts).length,
      coefficientOfVariation: coefficientOfVariation.toFixed(3),
      distribution: coefficientOfVariation < 0.5 ? 'Excellent' :
                    coefficientOfVariation < 1.0 ? 'Good' :
                    coefficientOfVariation < 1.5 ? 'Fair' : 'Poor',
      score: score
    };
  }

  async analyzeQueryPatterns(collection, field) {
    // Check if field is used in indexes
    const indexes = await collection.indexes();
    const isIndexed = indexes.some(idx => {
      const keys = Object.keys(idx.key);
      return Array.isArray(field) ?
        field.every(f => keys.includes(f)) :
        keys.includes(field);
    });

    // Higher score if field is commonly queried (indexed)
    return {
      isIndexed: isIndexed,
      score: isIndexed ? 20 : 5,
      note: isIndexed ?
        'Field is indexed, likely used in queries' :
        'Field is not indexed, may not be queried often'
    };
  }

  async analyzeFrequency(collection, field) {
    // Check how often the field changes
    const sample = await collection.aggregate([
      { $sample: { size: 1000 } },
      { $project: { field: `$${field}`, _id: 1 } }
    ]).toArray();

    const hasField = sample.filter(doc =>
      this.getFieldValue(doc, field) !== null
    ).length;

    const frequencyScore = (hasField / sample.length) * 25;

    return {
      samplesWithField: hasField,
      totalSamples: sample.length,
      frequency: (hasField / sample.length * 100).toFixed(1) + '%',
      score: frequencyScore
    };
  }

  getFieldValue(doc, field) {
    if (Array.isArray(field)) {
      return field.map(f => doc[f]).join('|');
    }
    return doc[field];
  }

  printAnalysis(analysis) {
    console.log('\n=== SHARD KEY ANALYSIS ===\n');
    console.log(`Collection: ${analysis.collection}`);
    console.log(`Analyzed: ${analysis.timestamp}\n`);

    analysis.candidates.forEach((candidate, index) => {
      console.log(`${index + 1}. ${candidate.field} (Score: ${candidate.totalScore.toFixed(1)}/100)`);
      console.log('   Cardinality:');
      console.log(`     Unique values: ${candidate.metrics.cardinality.unique}`);
      console.log(`     Ratio: ${candidate.metrics.cardinality.ratio}`);
      console.log(`     Score: ${candidate.metrics.cardinality.score.toFixed(1)}/25`);
      console.log('   Write Distribution:');
      console.log(`     Distribution: ${candidate.metrics.writeDistribution.distribution}`);
      console.log(`     CV: ${candidate.metrics.writeDistribution.coefficientOfVariation}`);
      console.log(`     Score: ${candidate.metrics.writeDistribution.score.toFixed(1)}/25`);
      console.log('   Query Patterns:');
      console.log(`     Indexed: ${candidate.metrics.queryPatterns.isIndexed}`);
      console.log(`     Score: ${candidate.metrics.queryPatterns.score}/25`);
      console.log('   Frequency:');
      console.log(`     Presence: ${candidate.metrics.frequency.frequency}`);
      console.log(`     Score: ${candidate.metrics.frequency.score.toFixed(1)}/25\n`);
    });

    console.log(`\nRECOMMENDATION: Use "${analysis.candidates[0].field}" as shard key`);
  }
}

// Usage
const analyzer = new ShardKeyAnalyzer(
  'mongodb://localhost:27017',
  'production',
  'orders'
);

analyzer.analyzeCandidates([
  'userId',
  'orderId',
  'timestamp',
  ['userId', 'timestamp']  // Compound key
]);
```

### 23.2.3 Adding Shards Dynamically

```javascript
// Dynamic shard management
class ShardManager {
  constructor(mongosUri) {
    this.mongosUri = mongosUri;
  }

  async addShard(shardConnectionString, shardName) {
    const client = await MongoClient.connect(this.mongosUri);
    const admin = client.db('admin');

    try {
      console.log(`Adding shard: ${shardName}`);

      // Add the shard
      const result = await admin.command({
        addShard: shardConnectionString,
        name: shardName
      });

      console.log('Shard added successfully:', result);

      // Wait for shard to be fully integrated
      await this.waitForShardIntegration(admin, shardName);

      // Trigger balancer
      await this.enableBalancer(admin);

      console.log(`Shard ${shardName} is now active and balancing`);

    } catch (error) {
      console.error('Failed to add shard:', error);
      throw error;
    } finally {
      await client.close();
    }
  }

  async waitForShardIntegration(admin, shardName) {
    console.log('Waiting for shard integration...');

    while (true) {
      const shards = await admin.command({ listShards: 1 });
      const shard = shards.shards.find(s => s._id === shardName);

      if (shard && shard.state === 1) {
        console.log(`Shard ${shardName} is integrated`);
        break;
      }

      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  async enableBalancer(admin) {
    await admin.command({ balancerStart: 1 });
    console.log('Balancer started');
  }

  async removeShard(shardName) {
    const client = await MongoClient.connect(this.mongosUri);
    const admin = client.db('admin');

    try {
      console.log(`Starting removal of shard: ${shardName}`);

      // Start shard removal
      const result = await admin.command({
        removeShard: shardName
      });

      console.log('Shard removal initiated:', result);

      // Monitor progress
      await this.monitorShardRemoval(admin, shardName);

      console.log(`Shard ${shardName} removed successfully`);

    } catch (error) {
      console.error('Failed to remove shard:', error);
      throw error;
    } finally {
      await client.close();
    }
  }

  async monitorShardRemoval(admin, shardName) {
    console.log('Monitoring shard removal progress...');

    while (true) {
      const result = await admin.command({
        removeShard: shardName
      });

      console.log(`State: ${result.state}`);

      if (result.state === 'completed') {
        console.log('Shard removal completed');
        break;
      }

      if (result.state === 'ongoing') {
        console.log(`Progress: ${result.remaining.chunks} chunks remaining`);
        console.log(`Databases: ${result.remaining.dbs || 0} databases remaining`);
      }

      await new Promise(resolve => setTimeout(resolve, 30000)); // Check every 30s
    }
  }

  async rebalanceShards() {
    const client = await MongoClient.connect(this.mongosUri);
    const admin = client.db('admin');

    try {
      // Get shard statistics
      const stats = await this.getShardStats(admin);
      this.printShardStats(stats);

      // Check if rebalancing is needed
      const needsRebalancing = this.checkRebalancingNeeded(stats);

      if (needsRebalancing) {
        console.log('Rebalancing needed, starting balancer...');
        await admin.command({ balancerStart: 1 });

        // Monitor balancing
        await this.monitorBalancing(admin);
      } else {
        console.log('Shards are balanced, no action needed');
      }

    } finally {
      await client.close();
    }
  }

  async getShardStats(admin) {
    const config = admin.getSiblingDB('config');

    // Get all shards
    const shards = await config.collection('shards').find({}).toArray();

    // Get chunk distribution
    const chunksByShhard = await config.collection('chunks')
      .aggregate([
        { $group: { _id: '$shard', count: { $sum: 1 } } }
      ])
      .toArray();

    return {
      shards: shards,
      chunkDistribution: chunksByShard
    };
  }

  checkRebalancingNeeded(stats) {
    const chunks = stats.chunkDistribution;
    if (chunks.length === 0) return false;

    const avg = chunks.reduce((sum, s) => sum + s.count, 0) / chunks.length;
    const maxDeviation = Math.max(...chunks.map(s => Math.abs(s.count - avg)));

    // Rebalance if any shard deviates > 20% from average
    return maxDeviation / avg > 0.2;
  }

  async monitorBalancing(admin) {
    console.log('Monitoring balancer progress...');

    while (true) {
      const balancerStatus = await admin.command({ balancerStatus: 1 });

      if (!balancerStatus.inBalancerRound) {
        console.log('Balancing completed');
        break;
      }

      console.log('Balancer is running...');
      await new Promise(resolve => setTimeout(resolve, 60000)); // Check every minute
    }
  }

  printShardStats(stats) {
    console.log('\n=== SHARD STATISTICS ===\n');
    console.log('Shards:');
    stats.shards.forEach(shard => {
      console.log(`  ${shard._id}: ${shard.host}`);
    });

    console.log('\nChunk Distribution:');
    stats.chunkDistribution.forEach(dist => {
      console.log(`  ${dist._id}: ${dist.count} chunks`);
    });
  }
}
```

## 23.3 Read Scaling Patterns

### 23.3.1 Read Replicas

```javascript
// Read replica routing strategy
class ReadReplicaRouter {
  constructor(replicaSetUri) {
    this.replicaSetUri = replicaSetUri;
  }

  async createReadClient(options = {}) {
    const {
      preferredRegion = null,
      maxStaleness = 90,
      workloadType = 'mixed'
    } = options;

    let readPreference;

    switch (workloadType) {
      case 'analytics':
        // Analytics: Route to secondaries to avoid impacting primary
        readPreference = {
          mode: 'secondary',
          tagSets: preferredRegion ? [{ region: preferredRegion }, {}] : [{}],
          maxStalenessSeconds: 300 // Can tolerate more staleness
        };
        break;

      case 'real-time':
        // Real-time: Read from primary for freshest data
        readPreference = {
          mode: 'primary'
        };
        break;

      case 'reporting':
        // Reporting: Use nearest for best performance
        readPreference = {
          mode: 'nearest',
          tagSets: [{ workload: 'reporting' }, {}],
          maxStalenessSeconds: maxStaleness
        };
        break;

      default:
        // Mixed: Prefer primary but fall back to secondary
        readPreference = {
          mode: 'primaryPreferred',
          tagSets: preferredRegion ? [{ region: preferredRegion }, {}] : [{}],
          maxStalenessSeconds: maxStaleness
        };
    }

    const client = await MongoClient.connect(this.replicaSetUri, {
      readPreference: readPreference,
      readConcern: { level: 'majority' },
      maxPoolSize: 100
    });

    return client;
  }

  async demonstrateReadDistribution() {
    // Create clients with different read preferences
    const primaryClient = await this.createReadClient({ workloadType: 'real-time' });
    const secondaryClient = await this.createReadClient({ workloadType: 'analytics' });
    const nearestClient = await this.createReadClient({ workloadType: 'reporting' });

    const db = 'production';
    const collection = 'orders';

    console.log('\n=== READ DISTRIBUTION DEMO ===\n');

    // Perform reads and show which member served the request
    await this.performRead(primaryClient, db, collection, 'Real-time query');
    await this.performRead(secondaryClient, db, collection, 'Analytics query');
    await this.performRead(nearestClient, db, collection, 'Reporting query');

    await primaryClient.close();
    await secondaryClient.close();
    await nearestClient.close();
  }

  async performRead(client, db, collection, queryType) {
    try {
      const result = await client.db(db).collection(collection)
        .findOne({ status: 'completed' });

      // Get connection info
      const admin = client.db('admin');
      const hello = await admin.command({ hello: 1 });

      console.log(`${queryType}:`);
      console.log(`  Served by: ${hello.me}`);
      console.log(`  Is Primary: ${hello.ismaster || false}`);
      console.log(`  Is Secondary: ${hello.secondary || false}\n`);

    } catch (error) {
      console.error(`Error in ${queryType}:`, error.message);
    }
  }
}

// Usage
const router = new ReadReplicaRouter('mongodb://replica-set:27017/?replicaSet=rs0');
router.demonstrateReadDistribution();
```

### 23.3.2 Caching Layers

```javascript
// Redis caching layer for MongoDB
const redis = require('redis');

class MongoDBCache {
  constructor(mongoUri, redisConfig) {
    this.mongoUri = mongoUri;
    this.redisClient = redis.createClient(redisConfig);
    this.defaultTTL = 300; // 5 minutes
  }

  async connect() {
    this.mongoClient = await MongoClient.connect(this.mongoUri);
    await this.redisClient.connect();
  }

  async findOne(database, collection, query, options = {}) {
    const cacheKey = this.generateCacheKey(database, collection, query);
    const ttl = options.ttl || this.defaultTTL;

    // Try cache first
    const cached = await this.redisClient.get(cacheKey);
    if (cached) {
      console.log('Cache HIT:', cacheKey);
      return JSON.parse(cached);
    }

    console.log('Cache MISS:', cacheKey);

    // Query MongoDB
    const result = await this.mongoClient
      .db(database)
      .collection(collection)
      .findOne(query);

    // Store in cache
    if (result) {
      await this.redisClient.setEx(
        cacheKey,
        ttl,
        JSON.stringify(result)
      );
    }

    return result;
  }

  async find(database, collection, query, options = {}) {
    const cacheKey = this.generateCacheKey(database, collection, query, options);
    const ttl = options.ttl || this.defaultTTL;

    // Try cache first
    const cached = await this.redisClient.get(cacheKey);
    if (cached) {
      console.log('Cache HIT:', cacheKey);
      return JSON.parse(cached);
    }

    console.log('Cache MISS:', cacheKey);

    // Query MongoDB
    let cursor = this.mongoClient
      .db(database)
      .collection(collection)
      .find(query);

    if (options.sort) cursor = cursor.sort(options.sort);
    if (options.limit) cursor = cursor.limit(options.limit);
    if (options.skip) cursor = cursor.skip(options.skip);

    const results = await cursor.toArray();

    // Store in cache
    if (results.length > 0) {
      await this.redisClient.setEx(
        cacheKey,
        ttl,
        JSON.stringify(results)
      );
    }

    return results;
  }

  async invalidate(database, collection, query = null) {
    if (query) {
      // Invalidate specific query
      const cacheKey = this.generateCacheKey(database, collection, query);
      await this.redisClient.del(cacheKey);
      console.log('Invalidated cache key:', cacheKey);
    } else {
      // Invalidate all keys for collection
      const pattern = `mongo:${database}:${collection}:*`;
      const keys = await this.redisClient.keys(pattern);
      if (keys.length > 0) {
        await this.redisClient.del(keys);
        console.log(`Invalidated ${keys.length} cache keys for ${database}.${collection}`);
      }
    }
  }

  generateCacheKey(database, collection, query, options = {}) {
    const queryStr = JSON.stringify(query);
    const optionsStr = JSON.stringify({
      sort: options.sort,
      limit: options.limit,
      skip: options.skip
    });
    const hash = require('crypto')
      .createHash('md5')
      .update(queryStr + optionsStr)
      .digest('hex');

    return `mongo:${database}:${collection}:${hash}`;
  }

  async getStats() {
    const info = await this.redisClient.info('stats');
    const lines = info.split('\r\n');
    const stats = {};

    lines.forEach(line => {
      const [key, value] = line.split(':');
      if (key && value) {
        stats[key] = value;
      }
    });

    return {
      keyspace_hits: parseInt(stats.keyspace_hits) || 0,
      keyspace_misses: parseInt(stats.keyspace_misses) || 0,
      hit_rate: stats.keyspace_hits && stats.keyspace_misses ?
        (parseInt(stats.keyspace_hits) /
         (parseInt(stats.keyspace_hits) + parseInt(stats.keyspace_misses)) * 100).toFixed(2) + '%' :
        'N/A'
    };
  }

  async close() {
    await this.mongoClient.close();
    await this.redisClient.quit();
  }
}

// Usage example with cache-aside pattern
class OrderService {
  constructor(cache) {
    this.cache = cache;
  }

  async getOrder(orderId) {
    return await this.cache.findOne('production', 'orders', { _id: orderId });
  }

  async getRecentOrders(userId, limit = 10) {
    return await this.cache.find(
      'production',
      'orders',
      { userId: userId },
      {
        sort: { createdAt: -1 },
        limit: limit,
        ttl: 60 // Cache for 1 minute
      }
    );
  }

  async createOrder(orderData) {
    // Write to MongoDB
    const client = await MongoClient.connect(this.cache.mongoUri);
    const result = await client.db('production')
      .collection('orders')
      .insertOne(orderData);
    await client.close();

    // Invalidate relevant caches
    await this.cache.invalidate('production', 'orders', { userId: orderData.userId });

    return result;
  }

  async updateOrder(orderId, updates) {
    // Write to MongoDB
    const client = await MongoClient.connect(this.cache.mongoUri);
    const result = await client.db('production')
      .collection('orders')
      .updateOne({ _id: orderId }, { $set: updates });
    await client.close();

    // Invalidate cache for this specific order
    await this.cache.invalidate('production', 'orders', { _id: orderId });

    return result;
  }
}
```

### 23.3.3 CDN Integration for Global Reads

```javascript
// CDN-based read caching for geographically distributed reads
class CDNIntegratedCache {
  constructor(config) {
    this.mongoUri = config.mongoUri;
    this.cdnEndpoint = config.cdnEndpoint;
    this.cdnApiKey = config.cdnApiKey;
  }

  async getCachedDocument(collection, documentId) {
    const cdnUrl = `${this.cdnEndpoint}/${collection}/${documentId}`;

    try {
      // Try CDN first
      const response = await fetch(cdnUrl);

      if (response.ok) {
        console.log('CDN HIT:', cdnUrl);
        return await response.json();
      }

      console.log('CDN MISS:', cdnUrl);

      // Fetch from MongoDB
      const client = await MongoClient.connect(this.mongoUri);
      const doc = await client.db('production')
        .collection(collection)
        .findOne({ _id: documentId });
      await client.close();

      // Push to CDN
      if (doc) {
        await this.pushToCDN(collection, documentId, doc);
      }

      return doc;

    } catch (error) {
      console.error('Error fetching from CDN:', error);

      // Fallback to MongoDB
      const client = await MongoClient.connect(this.mongoUri);
      const doc = await client.db('production')
        .collection(collection)
        .findOne({ _id: documentId });
      await client.close();

      return doc;
    }
  }

  async pushToCDN(collection, documentId, document) {
    // Push document to CDN edge locations
    try {
      await fetch(`${this.cdnEndpoint}/api/cache`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.cdnApiKey}`
        },
        body: JSON.stringify({
          path: `/${collection}/${documentId}`,
          content: document,
          ttl: 3600 // 1 hour
        })
      });

      console.log('Pushed to CDN:', `/${collection}/${documentId}`);
    } catch (error) {
      console.error('Failed to push to CDN:', error);
    }
  }

  async invalidateCDN(collection, documentId) {
    try {
      await fetch(`${this.cdnEndpoint}/api/purge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.cdnApiKey}`
        },
        body: JSON.stringify({
          paths: [`/${collection}/${documentId}`]
        })
      });

      console.log('Invalidated CDN cache:', `/${collection}/${documentId}`);
    } catch (error) {
      console.error('Failed to invalidate CDN:', error);
    }
  }
}
```

## 23.4 Application-Level Scaling

### 23.4.1 Microservices Architecture

```javascript
// Microservices with dedicated MongoDB instances
class MicroserviceArchitecture {
  /*
   * Order Service - orders database
   * User Service - users database
   * Product Service - products database
   * Analytics Service - analytics database
   */

  constructor() {
    this.services = {
      orders: {
        mongoUri: 'mongodb://orders-db:27017/orders',
        client: null
      },
      users: {
        mongoUri: 'mongodb://users-db:27017/users',
        client: null
      },
      products: {
        mongoUri: 'mongodb://products-db:27017/products',
        client: null
      },
      analytics: {
        mongoUri: 'mongodb://analytics-db:27017/analytics',
        client: null
      }
    };
  }

  async connect() {
    for (const [service, config] of Object.entries(this.services)) {
      config.client = await MongoClient.connect(config.mongoUri);
      console.log(`${service} service connected`);
    }
  }

  // Order Service Methods
  async createOrder(orderData) {
    const ordersDb = this.services.orders.client.db('orders');

    // Start transaction for order creation
    const session = this.services.orders.client.startSession();

    try {
      await session.withTransaction(async () => {
        // Insert order
        const order = await ordersDb.collection('orders').insertOne({
          ...orderData,
          createdAt: new Date(),
          status: 'pending'
        }, { session });

        // Update inventory (could be external service call)
        await this.updateInventory(orderData.items);

        return order;
      });

      console.log('Order created successfully');
    } finally {
      await session.endSession();
    }
  }

  async getOrder(orderId) {
    const ordersDb = this.services.orders.client.db('orders');
    return await ordersDb.collection('orders').findOne({ _id: orderId });
  }

  // User Service Methods
  async getUser(userId) {
    const usersDb = this.services.users.client.db('users');
    return await usersDb.collection('users').findOne({ _id: userId });
  }

  // Product Service Methods
  async getProduct(productId) {
    const productsDb = this.services.products.client.db('products');
    return await productsDb.collection('products').findOne({ _id: productId });
  }

  // Analytics Service Methods
  async logEvent(eventData) {
    const analyticsDb = this.services.analytics.client.db('analytics');
    await analyticsDb.collection('events').insertOne({
      ...eventData,
      timestamp: new Date()
    });
  }

  // Cross-service query (using API composition pattern)
  async getOrderDetails(orderId) {
    // Get order from orders service
    const order = await this.getOrder(orderId);

    if (!order) return null;

    // Get user details
    const user = await this.getUser(order.userId);

    // Get product details for each item
    const products = await Promise.all(
      order.items.map(item => this.getProduct(item.productId))
    );

    // Compose response
    return {
      order: order,
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      },
      items: order.items.map((item, index) => ({
        ...item,
        productName: products[index].name,
        productPrice: products[index].price
      }))
    };
  }

  async close() {
    for (const [service, config] of Object.entries(this.services)) {
      await config.client.close();
      console.log(`${service} service disconnected`);
    }
  }
}
```

### 23.4.2 CQRS (Command Query Responsibility Segregation)

```javascript
// CQRS pattern with separate read and write models
class CQRSImplementation {
  constructor(writeDbUri, readDbUri) {
    this.writeDbUri = writeDbUri;
    this.readDbUri = readDbUri;
  }

  async connect() {
    this.writeClient = await MongoClient.connect(this.writeDbUri);
    this.readClient = await MongoClient.connect(this.readDbUri);

    // Set up change stream to sync write to read model
    this.setupChangeStream();
  }

  // Command side (writes)
  async createOrder(orderData) {
    const writeDb = this.writeClient.db('orders_write');

    // Write to normalized write model
    const session = this.writeClient.startSession();

    try {
      await session.withTransaction(async () => {
        // Insert order
        const order = await writeDb.collection('orders').insertOne({
          userId: orderData.userId,
          status: 'pending',
          createdAt: new Date()
        }, { session });

        // Insert order items
        const items = orderData.items.map(item => ({
          orderId: order.insertedId,
          productId: item.productId,
          quantity: item.quantity,
          price: item.price
        }));

        await writeDb.collection('order_items').insertMany(items, { session });

        return order.insertedId;
      });

    } finally {
      await session.endSession();
    }
  }

  // Query side (reads)
  async getOrder(orderId) {
    const readDb = this.readClient.db('orders_read');

    // Read from denormalized read model
    return await readDb.collection('order_views').findOne({ _id: orderId });
  }

  async getOrdersByUser(userId) {
    const readDb = this.readClient.db('orders_read');

    // Optimized query on read model
    return await readDb.collection('order_views')
      .find({ userId: userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray();
  }

  async getOrderAnalytics(userId) {
    const readDb = this.readClient.db('orders_read');

    // Pre-aggregated analytics in read model
    return await readDb.collection('user_order_stats').findOne({ _id: userId });
  }

  // Sync write model to read model
  setupChangeStream() {
    const writeDb = this.writeClient.db('orders_write');
    const readDb = this.readClient.db('orders_read');

    // Watch for changes in orders collection
    const changeStream = writeDb.collection('orders').watch();

    changeStream.on('change', async (change) => {
      console.log('Change detected:', change.operationType);

      if (change.operationType === 'insert') {
        await this.projectOrderToReadModel(change.fullDocument);
      } else if (change.operationType === 'update') {
        await this.updateOrderInReadModel(change.documentKey._id);
      } else if (change.operationType === 'delete') {
        await readDb.collection('order_views')
          .deleteOne({ _id: change.documentKey._id });
      }
    });

    console.log('Change stream setup for CQRS synchronization');
  }

  async projectOrderToReadModel(order) {
    const writeDb = this.writeClient.db('orders_write');
    const readDb = this.readClient.db('orders_read');

    // Fetch related data
    const items = await writeDb.collection('order_items')
      .find({ orderId: order._id })
      .toArray();

    // Create denormalized view
    const orderView = {
      _id: order._id,
      userId: order.userId,
      status: order.status,
      createdAt: order.createdAt,
      items: items,
      totalAmount: items.reduce((sum, item) =>
        sum + (item.price * item.quantity), 0
      ),
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0)
    };

    // Insert into read model
    await readDb.collection('order_views').insertOne(orderView);

    // Update user statistics
    await this.updateUserStats(order.userId);
  }

  async updateOrderInReadModel(orderId) {
    const writeDb = this.writeClient.db('orders_write');
    const readDb = this.readClient.db('orders_read');

    // Fetch latest order data
    const order = await writeDb.collection('orders').findOne({ _id: orderId });
    const items = await writeDb.collection('order_items')
      .find({ orderId: orderId })
      .toArray();

    // Update read model
    await readDb.collection('order_views').replaceOne(
      { _id: orderId },
      {
        _id: order._id,
        userId: order.userId,
        status: order.status,
        createdAt: order.createdAt,
        items: items,
        totalAmount: items.reduce((sum, item) =>
          sum + (item.price * item.quantity), 0
        ),
        itemCount: items.reduce((sum, item) => sum + item.quantity, 0)
      }
    );

    // Update user statistics
    await this.updateUserStats(order.userId);
  }

  async updateUserStats(userId) {
    const readDb = this.readClient.db('orders_read');

    // Aggregate user statistics
    const stats = await readDb.collection('order_views').aggregate([
      { $match: { userId: userId } },
      {
        $group: {
          _id: '$userId',
          totalOrders: { $sum: 1 },
          totalSpent: { $sum: '$totalAmount' },
          totalItems: { $sum: '$itemCount' },
          lastOrderDate: { $max: '$createdAt' }
        }
      }
    ]).toArray();

    if (stats.length > 0) {
      await readDb.collection('user_order_stats').replaceOne(
        { _id: userId },
        stats[0],
        { upsert: true }
      );
    }
  }

  async close() {
    await this.writeClient.close();
    await this.readClient.close();
  }
}
```

## 23.5 Auto-Scaling Strategies

### 23.5.1 Cloud Auto-Scaling

```javascript
// AWS Auto-scaling integration for MongoDB
const AWS = require('aws-sdk');

class MongoDBAutoScaler {
  constructor(config) {
    this.cloudwatch = new AWS.CloudWatch({ region: config.region });
    this.autoscaling = new AWS.AutoScaling({ region: config.region });
    this.mongoUri = config.mongoUri;
    this.autoScalingGroupName = config.autoScalingGroupName;
  }

  async monitorAndScale() {
    const client = await MongoClient.connect(this.mongoUri);
    const admin = client.db('admin');

    try {
      // Collect metrics
      const metrics = await this.collectMetrics(admin);

      // Publish to CloudWatch
      await this.publishMetrics(metrics);

      // Make scaling decision
      const scalingDecision = this.analyzeMetrics(metrics);

      if (scalingDecision.shouldScale) {
        await this.executeScaling(scalingDecision);
      }

    } finally {
      await client.close();
    }
  }

  async collectMetrics(admin) {
    const serverStatus = await admin.command({ serverStatus: 1 });
    const dbStats = await admin.getSiblingDB('production').stats();

    return {
      timestamp: new Date(),
      connections: {
        current: serverStatus.connections.current,
        available: serverStatus.connections.available,
        utilization: (serverStatus.connections.current /
          (serverStatus.connections.current + serverStatus.connections.available))
      },
      memory: {
        cacheSizeGB: serverStatus.wiredTiger.cache['maximum bytes configured'] / 1024 / 1024 / 1024,
        cacheUsedGB: serverStatus.wiredTiger.cache['bytes currently in the cache'] / 1024 / 1024 / 1024,
        utilization: serverStatus.wiredTiger.cache['bytes currently in the cache'] /
          serverStatus.wiredTiger.cache['maximum bytes configured']
      },
      operations: {
        insert: serverStatus.opcounters.insert,
        query: serverStatus.opcounters.query,
        update: serverStatus.opcounters.update,
        delete: serverStatus.opcounters.delete
      },
      disk: {
        dataSizeGB: dbStats.dataSize / 1024 / 1024 / 1024,
        indexSizeGB: dbStats.indexSize / 1024 / 1024 / 1024
      }
    };
  }

  async publishMetrics(metrics) {
    const params = {
      Namespace: 'MongoDB/Custom',
      MetricData: [
        {
          MetricName: 'ConnectionUtilization',
          Value: metrics.connections.utilization * 100,
          Unit: 'Percent',
          Timestamp: metrics.timestamp
        },
        {
          MetricName: 'MemoryUtilization',
          Value: metrics.memory.utilization * 100,
          Unit: 'Percent',
          Timestamp: metrics.timestamp
        },
        {
          MetricName: 'CurrentConnections',
          Value: metrics.connections.current,
          Unit: 'Count',
          Timestamp: metrics.timestamp
        }
      ]
    };

    await this.cloudwatch.putMetricData(params).promise();
    console.log('Metrics published to CloudWatch');
  }

  analyzeMetrics(metrics) {
    const decision = {
      shouldScale: false,
      direction: null,
      reason: null
    };

    // Scale up conditions
    if (metrics.connections.utilization > 0.8) {
      decision.shouldScale = true;
      decision.direction = 'up';
      decision.reason = 'High connection utilization';
    } else if (metrics.memory.utilization > 0.9) {
      decision.shouldScale = true;
      decision.direction = 'up';
      decision.reason = 'High memory utilization';
    }

    // Scale down conditions
    else if (metrics.connections.utilization < 0.3 && metrics.memory.utilization < 0.5) {
      decision.shouldScale = true;
      decision.direction = 'down';
      decision.reason = 'Low resource utilization';
    }

    return decision;
  }

  async executeScaling(decision) {
    console.log(`Scaling decision: ${decision.direction} - ${decision.reason}`);

    // Get current capacity
    const asg = await this.autoscaling.describeAutoScalingGroups({
      AutoScalingGroupNames: [this.autoScalingGroupName]
    }).promise();

    const currentCapacity = asg.AutoScalingGroups[0].DesiredCapacity;

    // Calculate new capacity
    let newCapacity;
    if (decision.direction === 'up') {
      newCapacity = Math.min(currentCapacity + 1, 10); // Max 10 instances
    } else {
      newCapacity = Math.max(currentCapacity - 1, 3); // Min 3 instances
    }

    if (newCapacity === currentCapacity) {
      console.log('Already at capacity limits');
      return;
    }

    // Set new capacity
    await this.autoscaling.setDesiredCapacity({
      AutoScalingGroupName: this.autoScalingGroupName,
      DesiredCapacity: newCapacity
    }).promise();

    console.log(`Scaled from ${currentCapacity} to ${newCapacity} instances`);
  }
}

// Run auto-scaler every 5 minutes
const scaler = new MongoDBAutoScaler({
  region: 'us-east-1',
  mongoUri: 'mongodb://replica-set:27017',
  autoScalingGroupName: 'mongodb-asg'
});

setInterval(() => {
  scaler.monitorAndScale().catch(console.error);
}, 5 * 60 * 1000);
```

### 23.5.2 Predictive Scaling

```javascript
// Machine learning-based predictive scaling
class PredictiveScaler {
  constructor(config) {
    this.mongoUri = config.mongoUri;
    this.historicalDataDays = 30;
    this.predictionHorizonHours = 4;
  }

  async collectHistoricalMetrics() {
    // Collect metrics from CloudWatch or monitoring system
    // This is a simplified example
    const metrics = [];
    const endTime = new Date();
    const startTime = new Date(endTime - this.historicalDataDays * 24 * 60 * 60 * 1000);

    // In practice, query CloudWatch or your monitoring system
    // For demo, generating sample data
    for (let time = startTime; time < endTime; time.setHours(time.getHours() + 1)) {
      metrics.push({
        timestamp: new Date(time),
        hour: time.getHours(),
        dayOfWeek: time.getDay(),
        connections: this.simulateMetric(time, 'connections'),
        memory: this.simulateMetric(time, 'memory'),
        operations: this.simulateMetric(time, 'operations')
      });
    }

    return metrics;
  }

  simulateMetric(time, metricType) {
    const hour = time.getHours();
    const dayOfWeek = time.getDay();

    // Simulate business hours pattern
    const isBusinessHours = hour >= 9 && hour <= 17;
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;

    let baseValue;
    if (metricType === 'connections') {
      baseValue = 100;
      if (isBusinessHours && isWeekday) baseValue *= 3;
    } else if (metricType === 'memory') {
      baseValue = 0.4;
      if (isBusinessHours && isWeekday) baseValue += 0.3;
    } else {
      baseValue = 1000;
      if (isBusinessHours && isWeekday) baseValue *= 5;
    }

    // Add some randomness
    return baseValue * (0.8 + Math.random() * 0.4);
  }

  async predictFutureLoad() {
    const historicalData = await this.collectHistoricalMetrics();

    // Simple time-series prediction using moving average
    // In production, use more sophisticated models (ARIMA, LSTM, etc.)
    const predictions = [];
    const now = new Date();

    for (let i = 1; i <= this.predictionHorizonHours; i++) {
      const futureTime = new Date(now.getTime() + i * 60 * 60 * 1000);
      const hour = futureTime.getHours();
      const dayOfWeek = futureTime.getDay();

      // Find similar historical periods
      const similarPeriods = historicalData.filter(m =>
        m.hour === hour && m.dayOfWeek === dayOfWeek
      );

      if (similarPeriods.length > 0) {
        const avgConnections = similarPeriods.reduce((sum, m) =>
          sum + m.connections, 0) / similarPeriods.length;
        const avgMemory = similarPeriods.reduce((sum, m) =>
          sum + m.memory, 0) / similarPeriods.length;
        const avgOperations = similarPeriods.reduce((sum, m) =>
          sum + m.operations, 0) / similarPeriods.length;

        predictions.push({
          timestamp: futureTime,
          connections: avgConnections,
          memory: avgMemory,
          operations: avgOperations
        });
      }
    }

    return predictions;
  }

  async recommendCapacity() {
    const predictions = await this.predictFutureLoad();

    const recommendations = predictions.map(pred => {
      let recommendedInstances = 3; // Minimum

      // Scale based on predicted connections
      if (pred.connections > 800) {
        recommendedInstances = Math.ceil(pred.connections / 300);
      }

      // Scale based on predicted memory
      if (pred.memory > 0.75) {
        recommendedInstances = Math.max(recommendedInstances,
          Math.ceil(pred.memory / 0.6 * 3));
      }

      return {
        timestamp: pred.timestamp,
        predictedConnections: Math.round(pred.connections),
        predictedMemory: pred.memory.toFixed(2),
        recommendedInstances: recommendedInstances
      };
    });

    this.printRecommendations(recommendations);
    return recommendations;
  }

  printRecommendations(recommendations) {
    console.log('\n=== PREDICTIVE SCALING RECOMMENDATIONS ===\n');
    console.log('Time\t\t\tConnections\tMemory\t\tInstances');
    console.log('─'.repeat(80));

    recommendations.forEach(rec => {
      console.log(
        `${rec.timestamp.toISOString().substring(11, 16)}\t\t` +
        `${rec.predictedConnections}\t\t${rec.predictedMemory}\t\t${rec.recommendedInstances}`
      );
    });
  }
}

// Usage
const predictor = new PredictiveScaler({
  mongoUri: 'mongodb://replica-set:27017'
});

predictor.recommendCapacity();
```

## Chapter Summary

In this chapter, we explored comprehensive strategies for scaling MongoDB applications:

- **Vertical Scaling**: We analyzed resource utilization, optimized hardware configurations, and understood the limitations and diminishing returns of vertical scaling approaches.

- **Horizontal Scaling**: We implemented decision frameworks for when to shard, analyzed shard key selection with scoring systems, and automated dynamic shard management with rebalancing capabilities.

- **Read Scaling**: We designed read replica routing strategies, implemented multi-layered caching with Redis, and integrated CDN caching for globally distributed reads.

- **Application-Level Scaling**: We architected microservices with dedicated MongoDB instances and implemented CQRS patterns for separating read and write workloads.

- **Auto-Scaling**: We created cloud auto-scaling integrations with CloudWatch metrics and developed predictive scaling using historical data analysis.

Effective scaling requires a combination of database-level optimizations, infrastructure automation, and application architecture patterns. Understanding when and how to apply each strategy is crucial for building scalable systems.

## Review Questions

1. **When should you stop vertical scaling and move to horizontal scaling?**
   - What metrics indicate this transition point?

2. **Explain the sharding decision framework.**
   - What factors contribute to the decision to shard?

3. **How do you evaluate different shard key candidates?**
   - What metrics are most important?

4. **Compare read replica routing strategies for different workload types.**
   - When would you use each strategy?

5. **Describe the cache-aside pattern with MongoDB and Redis.**
   - How do you handle cache invalidation?

6. **What are the benefits of CQRS for MongoDB applications?**
   - What complexity does it introduce?

7. **How does predictive scaling differ from reactive auto-scaling?**
   - What are the advantages of each approach?

8. **Design a microservices architecture for an e-commerce platform.**
   - How would you partition data across services?

9. **What metrics should trigger auto-scaling events?**
   - How do you avoid scaling oscillation?

10. **Compare the costs and benefits of different scaling strategies.**
    - How do you optimize for cost while maintaining performance?

## Practical Exercise

Build a comprehensive scaling solution:

1. Implement resource utilization monitoring
2. Create a sharding decision framework
3. Analyze and select optimal shard keys
4. Implement read replica routing
5. Build a caching layer with Redis
6. Design a microservices architecture
7. Implement CQRS pattern
8. Create cloud auto-scaling integration
9. Build predictive scaling models
10. Benchmark different scaling strategies

Test your solution with:
- Simulated traffic patterns
- Different workload types
- Scaling up and down scenarios
- Cost analysis
- Performance measurements at different scales

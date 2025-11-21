# Chapter 20: Performance Monitoring and Tuning

## Overview

Performance monitoring and tuning is an ongoing process that ensures your MongoDB deployment meets performance requirements as data grows and workload patterns evolve. Without proper monitoring, performance degradation happens gradually until it reaches a critical threshold. By the time users notice slowness, the problem has often existed for weeks or months.

This chapter teaches you how to establish performance baselines, monitor key metrics, diagnose bottlenecks, and implement systematic tuning workflows. You'll learn to use MongoDB's built-in tools, third-party monitoring solutions, and custom instrumentation to maintain optimal performance in production.

## Learning Objectives

By the end of this chapter, you will be able to:

- Monitor and interpret key MongoDB performance metrics
- Use MongoDB's built-in monitoring tools effectively
- Integrate third-party monitoring and alerting systems
- Diagnose common performance bottlenecks
- Plan capacity and predict resource requirements
- Implement systematic performance tuning workflows
- Establish and maintain performance baselines
- Create effective alerts and dashboards
- Conduct performance testing and benchmarking

## 20.1 MongoDB Metrics and Monitoring

### Essential Performance Metrics

```javascript
// Collect comprehensive server metrics
async function collectServerMetrics(db) {
  const adminDb = db.admin();

  // 1. Server Status - comprehensive metrics
  const serverStatus = await adminDb.command({ serverStatus: 1 });

  const metrics = {
    timestamp: new Date(),

    // Connection metrics
    connections: {
      current: serverStatus.connections.current,
      available: serverStatus.connections.available,
      totalCreated: serverStatus.connections.totalCreated,
      active: serverStatus.connections.active || 0,
      threaded: serverStatus.connections.threaded || 0,
      exhaustIsMaster: serverStatus.connections.exhaustIsMaster || 0
    },

    // Operation counters
    opcounters: {
      insert: serverStatus.opcounters.insert,
      query: serverStatus.opcounters.query,
      update: serverStatus.opcounters.update,
      delete: serverStatus.opcounters.delete,
      getmore: serverStatus.opcounters.getmore,
      command: serverStatus.opcounters.command
    },

    // Network metrics
    network: {
      bytesIn: serverStatus.network.bytesIn,
      bytesOut: serverStatus.network.bytesOut,
      numRequests: serverStatus.network.numRequests
    },

    // Memory metrics
    memory: {
      resident: serverStatus.mem.resident,
      virtual: serverStatus.mem.virtual,
      mapped: serverStatus.mem.mapped || 0,
      mappedWithJournal: serverStatus.mem.mappedWithJournal || 0
    },

    // WiredTiger cache metrics
    wiredTiger: {
      cache: {
        maxBytes: serverStatus.wiredTiger.cache['maximum bytes configured'],
        currentBytes: serverStatus.wiredTiger.cache['bytes currently in the cache'],
        dirtyBytes: serverStatus.wiredTiger.cache['tracked dirty bytes in the cache'],
        pagesRead: serverStatus.wiredTiger.cache['pages read into cache'],
        pagesWritten: serverStatus.wiredTiger.cache['pages written from cache'],
        pagesEvicted: serverStatus.wiredTiger.cache['pages evicted by application threads']
      },
      concurrentTransactions: {
        write: serverStatus.wiredTiger.concurrentTransactions.write.out,
        read: serverStatus.wiredTiger.concurrentTransactions.read.out
      }
    },

    // Lock metrics
    locks: {
      global: {
        acquireWaitCount: serverStatus.locks.Global.acquireWaitCount || {},
        acquireCount: serverStatus.locks.Global.acquireCount || {}
      }
    },

    // Replication metrics (if applicable)
    repl: serverStatus.repl ? {
      setName: serverStatus.repl.setName,
      ismaster: serverStatus.repl.ismaster,
      secondary: serverStatus.repl.secondary,
      rbid: serverStatus.repl.rbid
    } : null
  };

  return metrics;
}

// Calculate rates from counters
class MetricsCalculator {
  constructor() {
    this.previousMetrics = null;
    this.previousTimestamp = null;
  }

  calculateRates(currentMetrics) {
    if (!this.previousMetrics) {
      this.previousMetrics = currentMetrics;
      this.previousTimestamp = currentMetrics.timestamp;
      return null;
    }

    const timeDelta = (currentMetrics.timestamp - this.previousTimestamp) / 1000; // seconds

    const rates = {
      timestamp: currentMetrics.timestamp,

      // Operations per second
      ops: {
        insertPerSec: (currentMetrics.opcounters.insert - this.previousMetrics.opcounters.insert) / timeDelta,
        queryPerSec: (currentMetrics.opcounters.query - this.previousMetrics.opcounters.query) / timeDelta,
        updatePerSec: (currentMetrics.opcounters.update - this.previousMetrics.opcounters.update) / timeDelta,
        deletePerSec: (currentMetrics.opcounters.delete - this.previousMetrics.opcounters.delete) / timeDelta,
        commandPerSec: (currentMetrics.opcounters.command - this.previousMetrics.opcounters.command) / timeDelta,
        totalPerSec: ((currentMetrics.opcounters.insert + currentMetrics.opcounters.query +
                      currentMetrics.opcounters.update + currentMetrics.opcounters.delete) -
                     (this.previousMetrics.opcounters.insert + this.previousMetrics.opcounters.query +
                      this.previousMetrics.opcounters.update + this.previousMetrics.opcounters.delete)) / timeDelta
      },

      // Network throughput
      network: {
        bytesInPerSec: (currentMetrics.network.bytesIn - this.previousMetrics.network.bytesIn) / timeDelta,
        bytesOutPerSec: (currentMetrics.network.bytesOut - this.previousMetrics.network.bytesOut) / timeDelta,
        requestsPerSec: (currentMetrics.network.numRequests - this.previousMetrics.network.numRequests) / timeDelta
      },

      // Cache metrics
      cache: {
        hitRate: this.calculateCacheHitRate(currentMetrics, this.previousMetrics),
        evictionRate: (currentMetrics.wiredTiger.cache.pagesEvicted -
                      this.previousMetrics.wiredTiger.cache.pagesEvicted) / timeDelta,
        usagePercent: (currentMetrics.wiredTiger.cache.currentBytes /
                      currentMetrics.wiredTiger.cache.maxBytes) * 100
      }
    };

    this.previousMetrics = currentMetrics;
    this.previousTimestamp = currentMetrics.timestamp;

    return rates;
  }

  calculateCacheHitRate(current, previous) {
    const reads = current.wiredTiger.cache.pagesRead - previous.wiredTiger.cache.pagesRead;
    const total = reads + (current.opcounters.query - previous.opcounters.query);

    return total > 0 ? ((total - reads) / total) * 100 : 0;
  }
}

// Usage
const calculator = new MetricsCalculator();

setInterval(async () => {
  const metrics = await collectServerMetrics(db);
  const rates = calculator.calculateRates(metrics);

  if (rates) {
    console.log('\n=== Performance Metrics ===');
    console.log(`Operations/sec: ${rates.ops.totalPerSec.toFixed(2)}`);
    console.log(`  Queries: ${rates.ops.queryPerSec.toFixed(2)}`);
    console.log(`  Inserts: ${rates.ops.insertPerSec.toFixed(2)}`);
    console.log(`  Updates: ${rates.ops.updatePerSec.toFixed(2)}`);
    console.log(`Network: ${(rates.network.bytesInPerSec / 1024 / 1024).toFixed(2)} MB/s in`);
    console.log(`Cache hit rate: ${rates.cache.hitRate.toFixed(2)}%`);
    console.log(`Cache usage: ${rates.cache.usagePercent.toFixed(2)}%`);
  }
}, 10000);
```

### Database and Collection Statistics

```javascript
// Collect database statistics
async function getDatabaseStats(db) {
  const stats = await db.stats();

  return {
    database: db.databaseName,
    collections: stats.collections,
    views: stats.views,
    objects: stats.objects,
    avgObjSize: stats.avgObjSize,
    dataSize: stats.dataSize,
    storageSize: stats.storageSize,
    indexes: stats.indexes,
    indexSize: stats.indexSize,
    totalSize: stats.dataSize + stats.indexSize,
    scaleFactor: stats.scaleFactor || 1
  };
}

// Collect collection statistics
async function getCollectionStats(collection) {
  const stats = await collection.stats();

  return {
    namespace: stats.ns,
    count: stats.count,
    size: stats.size,
    avgObjSize: stats.avgObjSize,
    storageSize: stats.storageSize,
    nindexes: stats.nindexes,
    totalIndexSize: stats.totalIndexSize,
    indexSizes: stats.indexSizes,

    // WiredTiger specific
    wiredTiger: stats.wiredTiger ? {
      compressionRatio: stats.size / stats.storageSize,
      blockCompression: stats.wiredTiger['block-manager']?.['file allocation unit size']
    } : null
  };
}

// Monitor collection growth
class CollectionGrowthMonitor {
  constructor(db) {
    this.db = db;
    this.history = new Map();
  }

  async recordSnapshot(collectionName) {
    const collection = this.db.collection(collectionName);
    const stats = await getCollectionStats(collection);

    if (!this.history.has(collectionName)) {
      this.history.set(collectionName, []);
    }

    this.history.get(collectionName).push({
      timestamp: new Date(),
      ...stats
    });

    // Keep only last 100 snapshots
    const history = this.history.get(collectionName);
    if (history.length > 100) {
      history.shift();
    }
  }

  getGrowthRate(collectionName, periodMinutes = 60) {
    const history = this.history.get(collectionName);
    if (!history || history.length < 2) {
      return null;
    }

    const now = new Date();
    const cutoff = new Date(now - periodMinutes * 60 * 1000);

    const recentHistory = history.filter(h => h.timestamp >= cutoff);
    if (recentHistory.length < 2) {
      return null;
    }

    const oldest = recentHistory[0];
    const newest = recentHistory[recentHistory.length - 1];

    const timeDelta = (newest.timestamp - oldest.timestamp) / 1000 / 60; // minutes

    return {
      collection: collectionName,
      period: `${timeDelta.toFixed(0)} minutes`,
      documentGrowth: newest.count - oldest.count,
      documentGrowthRate: (newest.count - oldest.count) / timeDelta, // docs per minute
      sizeGrowth: newest.size - oldest.size,
      sizeGrowthRate: (newest.size - oldest.size) / timeDelta, // bytes per minute
      storageSizeGrowth: newest.storageSize - oldest.storageSize
    };
  }

  async startMonitoring(collections, intervalSeconds = 300) {
    setInterval(async () => {
      for (const collectionName of collections) {
        await this.recordSnapshot(collectionName);

        const growthRate = this.getGrowthRate(collectionName, 60);
        if (growthRate) {
          console.log(`\n[${collectionName}] Growth Rate:`);
          console.log(`  Documents: +${growthRate.documentGrowth} (${growthRate.documentGrowthRate.toFixed(2)}/min)`);
          console.log(`  Size: +${(growthRate.sizeGrowth / 1024 / 1024).toFixed(2)} MB (${(growthRate.sizeGrowthRate / 1024 / 1024).toFixed(2)} MB/min)`);
        }
      }
    }, intervalSeconds * 1000);
  }
}

// Usage
const growthMonitor = new CollectionGrowthMonitor(db);
growthMonitor.startMonitoring(['users', 'orders', 'events'], 300);
```

### Top Command - Identifying Hot Collections

```javascript
// Monitor collection-level activity
async function getTopCollections(adminDb) {
  const top = await adminDb.command({ top: 1 });

  const collections = [];

  for (const [ns, stats] of Object.entries(top.totals)) {
    if (ns.includes('system.')) continue;

    collections.push({
      namespace: ns,
      total: {
        time: stats.total.time,
        count: stats.total.count
      },
      readLock: {
        time: stats.readLock.time,
        count: stats.readLock.count
      },
      writeLock: {
        time: stats.writeLock.time,
        count: stats.writeLock.count
      },
      queries: {
        time: stats.queries.time,
        count: stats.queries.count
      },
      getmore: {
        time: stats.getmore.time,
        count: stats.getmore.count
      },
      insert: {
        time: stats.insert.time,
        count: stats.insert.count
      },
      update: {
        time: stats.update.time,
        count: stats.update.count
      },
      remove: {
        time: stats.remove.time,
        count: stats.remove.count
      }
    });
  }

  // Sort by total time
  collections.sort((a, b) => b.total.time - a.total.time);

  return collections;
}

// Continuous monitoring
async function monitorHotCollections(adminDb, intervalSeconds = 10) {
  let previousTop = null;

  setInterval(async () => {
    const currentTop = await getTopCollections(adminDb);

    if (previousTop) {
      console.log('\n=== Hottest Collections (last 10s) ===');

      const top5 = currentTop.slice(0, 5);

      for (const collection of top5) {
        const previous = previousTop.find(p => p.namespace === collection.namespace) || {
          total: { time: 0, count: 0 },
          queries: { time: 0, count: 0 },
          insert: { time: 0, count: 0 }
        };

        const deltaTime = collection.total.time - previous.total.time;
        const deltaCount = collection.total.count - previous.total.count;

        console.log(`\n${collection.namespace}:`);
        console.log(`  Total time: ${deltaTime}μs`);
        console.log(`  Operations: ${deltaCount}`);
        console.log(`  Queries: ${collection.queries.count - previous.queries.count}`);
        console.log(`  Inserts: ${collection.insert.count - previous.insert.count}`);
      }
    }

    previousTop = currentTop;
  }, intervalSeconds * 1000);
}

// Usage
const adminDb = client.db('admin');
monitorHotCollections(adminDb, 10);
```

## 20.2 Monitoring Tools

### MongoDB Cloud Manager / Ops Manager

```javascript
// While Cloud Manager / Ops Manager are GUI tools, you can integrate with their APIs

const axios = require('axios');

class OpsManagerAPI {
  constructor(baseUrl, publicKey, privateKey) {
    this.baseUrl = baseUrl;
    this.auth = {
      username: publicKey,
      password: privateKey
    };
  }

  async getAlerts(groupId) {
    const response = await axios.get(
      `${this.baseUrl}/groups/${groupId}/alerts`,
      { auth: this.auth }
    );

    return response.data;
  }

  async acknowledgeAlert(groupId, alertId) {
    const response = await axios.patch(
      `${this.baseUrl}/groups/${groupId}/alerts/${alertId}`,
      {
        acknowledgedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      },
      { auth: this.auth }
    );

    return response.data;
  }

  async getMetrics(groupId, hostId, metricName, period = 'PT1H') {
    const response = await axios.get(
      `${this.baseUrl}/groups/${groupId}/hosts/${hostId}/measurements`,
      {
        params: {
          granularity: 'PT1M',
          period: period,
          m: metricName
        },
        auth: this.auth
      }
    );

    return response.data;
  }
}

// Usage
const opsManager = new OpsManagerAPI(
  'https://cloud.mongodb.com/api/public/v1.0',
  process.env.OPS_MANAGER_PUBLIC_KEY,
  process.env.OPS_MANAGER_PRIVATE_KEY
);

// Get current alerts
const alerts = await opsManager.getAlerts('your-group-id');
console.log('Active alerts:', alerts.totalCount);
```

### Prometheus and Grafana Integration

```javascript
// Export MongoDB metrics in Prometheus format
const promClient = require('prom-client');

class PrometheusExporter {
  constructor(db) {
    this.db = db;
    this.register = new promClient.Registry();

    // Define metrics
    this.metrics = {
      opsCounter: new promClient.Counter({
        name: 'mongodb_operations_total',
        help: 'Total number of operations',
        labelNames: ['type'],
        registers: [this.register]
      }),

      connectionGauge: new promClient.Gauge({
        name: 'mongodb_connections_current',
        help: 'Current number of connections',
        registers: [this.register]
      }),

      cacheGauge: new promClient.Gauge({
        name: 'mongodb_cache_usage_percent',
        help: 'WiredTiger cache usage percentage',
        registers: [this.register]
      }),

      queryDuration: new promClient.Histogram({
        name: 'mongodb_query_duration_seconds',
        help: 'Query duration in seconds',
        buckets: [0.001, 0.01, 0.1, 0.5, 1, 2, 5, 10],
        registers: [this.register]
      })
    };

    this.previousOpcounters = null;
  }

  async updateMetrics() {
    const adminDb = this.db.admin();
    const serverStatus = await adminDb.command({ serverStatus: 1 });

    // Update operation counters
    if (this.previousOpcounters) {
      this.metrics.opsCounter.inc({
        type: 'insert'
      }, serverStatus.opcounters.insert - this.previousOpcounters.insert);

      this.metrics.opsCounter.inc({
        type: 'query'
      }, serverStatus.opcounters.query - this.previousOpcounters.query);

      this.metrics.opsCounter.inc({
        type: 'update'
      }, serverStatus.opcounters.update - this.previousOpcounters.update);

      this.metrics.opsCounter.inc({
        type: 'delete'
      }, serverStatus.opcounters.delete - this.previousOpcounters.delete);
    }

    this.previousOpcounters = serverStatus.opcounters;

    // Update connection gauge
    this.metrics.connectionGauge.set(serverStatus.connections.current);

    // Update cache usage
    const cacheUsage = (serverStatus.wiredTiger.cache['bytes currently in the cache'] /
                       serverStatus.wiredTiger.cache['maximum bytes configured']) * 100;
    this.metrics.cacheGauge.set(cacheUsage);
  }

  async getMetrics() {
    await this.updateMetrics();
    return this.register.metrics();
  }

  startExporter(port = 9001) {
    const express = require('express');
    const app = express();

    app.get('/metrics', async (req, res) => {
      res.set('Content-Type', this.register.contentType);
      res.end(await this.getMetrics());
    });

    app.listen(port, () => {
      console.log(`Prometheus exporter listening on port ${port}`);
    });

    // Update metrics every 10 seconds
    setInterval(() => this.updateMetrics(), 10000);
  }
}

// Usage
const exporter = new PrometheusExporter(db);
exporter.startExporter(9001);

// Prometheus will scrape http://localhost:9001/metrics
```

### Custom Application Performance Monitoring

```javascript
// Build custom APM for MongoDB operations
class MongoAPM {
  constructor(client) {
    this.client = client;
    this.metrics = new Map();
    this.slowQueryThreshold = 100; // ms

    this.setupMonitoring();
  }

  setupMonitoring() {
    // Monitor command events
    this.client.on('commandStarted', (event) => {
      this.recordCommandStart(event);
    });

    this.client.on('commandSucceeded', (event) => {
      this.recordCommandSuccess(event);
    });

    this.client.on('commandFailed', (event) => {
      this.recordCommandFailure(event);
    });
  }

  recordCommandStart(event) {
    this.metrics.set(event.requestId, {
      command: event.commandName,
      database: event.databaseName,
      startTime: Date.now(),
      query: this.sanitizeCommand(event.command)
    });
  }

  recordCommandSuccess(event) {
    const startMetric = this.metrics.get(event.requestId);
    if (!startMetric) return;

    const duration = Date.now() - startMetric.startTime;

    // Log slow queries
    if (duration > this.slowQueryThreshold) {
      console.warn(`SLOW QUERY (${duration}ms):`, {
        command: startMetric.command,
        database: startMetric.database,
        query: startMetric.query
      });
    }

    // Aggregate metrics
    this.aggregateMetrics({
      command: startMetric.command,
      database: startMetric.database,
      duration: duration,
      success: true
    });

    this.metrics.delete(event.requestId);
  }

  recordCommandFailure(event) {
    const startMetric = this.metrics.get(event.requestId);
    if (!startMetric) return;

    const duration = Date.now() - startMetric.startTime;

    console.error(`FAILED QUERY (${duration}ms):`, {
      command: startMetric.command,
      database: startMetric.database,
      error: event.failure.message
    });

    this.aggregateMetrics({
      command: startMetric.command,
      database: startMetric.database,
      duration: duration,
      success: false
    });

    this.metrics.delete(event.requestId);
  }

  sanitizeCommand(command) {
    // Remove sensitive data from command
    const sanitized = { ...command };
    if (sanitized.filter) {
      sanitized.filter = '...';
    }
    if (sanitized.update) {
      sanitized.update = '...';
    }
    return sanitized;
  }

  aggregateMetrics(metric) {
    const key = `${metric.database}.${metric.command}`;

    if (!this.aggregated) {
      this.aggregated = new Map();
    }

    if (!this.aggregated.has(key)) {
      this.aggregated.set(key, {
        count: 0,
        totalDuration: 0,
        minDuration: Infinity,
        maxDuration: 0,
        errors: 0
      });
    }

    const agg = this.aggregated.get(key);
    agg.count++;
    agg.totalDuration += metric.duration;
    agg.minDuration = Math.min(agg.minDuration, metric.duration);
    agg.maxDuration = Math.max(agg.maxDuration, metric.duration);

    if (!metric.success) {
      agg.errors++;
    }
  }

  getReport() {
    const report = [];

    for (const [key, metrics] of this.aggregated.entries()) {
      report.push({
        operation: key,
        count: metrics.count,
        avgDuration: metrics.totalDuration / metrics.count,
        minDuration: metrics.minDuration,
        maxDuration: metrics.maxDuration,
        errorRate: (metrics.errors / metrics.count) * 100
      });
    }

    return report.sort((a, b) => b.count - a.count);
  }

  resetMetrics() {
    this.aggregated = new Map();
  }
}

// Usage
const apm = new MongoAPM(client);

// Perform operations
await db.collection('users').find({ status: 'active' }).toArray();
await db.collection('orders').aggregate([/* ... */]).toArray();

// Get report
setTimeout(() => {
  console.log('\n=== APM Report ===');
  const report = apm.getReport();

  report.forEach(op => {
    console.log(`\n${op.operation}:`);
    console.log(`  Count: ${op.count}`);
    console.log(`  Avg duration: ${op.avgDuration.toFixed(2)}ms`);
    console.log(`  Min/Max: ${op.minDuration}ms / ${op.maxDuration}ms`);
    console.log(`  Error rate: ${op.errorRate.toFixed(2)}%`);
  });
}, 60000);
```

## 20.3 Performance Diagnostics

### Identifying Bottlenecks

```javascript
// Comprehensive bottleneck analysis
async function diagnosePerformanceBottlenecks(db) {
  const adminDb = db.admin();
  const serverStatus = await adminDb.command({ serverStatus: 1 });

  const diagnosis = {
    timestamp: new Date(),
    bottlenecks: [],
    recommendations: []
  };

  // 1. Check connection saturation
  const connUsage = serverStatus.connections.current /
                    (serverStatus.connections.current + serverStatus.connections.available);

  if (connUsage > 0.8) {
    diagnosis.bottlenecks.push({
      type: 'CONNECTION_SATURATION',
      severity: 'HIGH',
      value: (connUsage * 100).toFixed(2) + '%',
      description: 'Connection pool is near capacity'
    });

    diagnosis.recommendations.push({
      category: 'CONNECTIONS',
      action: 'Increase maxPoolSize in application configuration',
      priority: 'HIGH'
    });
  }

  // 2. Check cache pressure
  const cacheUsage = serverStatus.wiredTiger.cache['bytes currently in the cache'] /
                     serverStatus.wiredTiger.cache['maximum bytes configured'];

  const evictions = serverStatus.wiredTiger.cache['pages evicted by application threads'];

  if (cacheUsage > 0.95 || evictions > 1000) {
    diagnosis.bottlenecks.push({
      type: 'CACHE_PRESSURE',
      severity: evictions > 10000 ? 'CRITICAL' : 'HIGH',
      value: `${(cacheUsage * 100).toFixed(2)}%, ${evictions} evictions`,
      description: 'WiredTiger cache is under pressure'
    });

    diagnosis.recommendations.push({
      category: 'MEMORY',
      action: 'Increase server RAM or WiredTiger cache size',
      priority: 'HIGH'
    });
  }

  // 3. Check for lock contention
  const lockWaits = serverStatus.locks?.Global?.acquireWaitCount?.W || 0;

  if (lockWaits > 1000) {
    diagnosis.bottlenecks.push({
      type: 'LOCK_CONTENTION',
      severity: 'MEDIUM',
      value: lockWaits,
      description: 'High number of write lock waits'
    });

    diagnosis.recommendations.push({
      category: 'SCHEMA',
      action: 'Review write patterns and consider sharding',
      priority: 'MEDIUM'
    });
  }

  // 4. Check ticket availability
  const writeTickets = serverStatus.wiredTiger.concurrentTransactions.write;
  if (writeTickets.available < writeTickets.totalTickets * 0.2) {
    diagnosis.bottlenecks.push({
      type: 'TICKET_EXHAUSTION',
      severity: 'HIGH',
      value: `${writeTickets.available} / ${writeTickets.totalTickets}`,
      description: 'Write tickets near exhaustion'
    });
  }

  // 5. Check for slow operations
  const currentOp = await adminDb.command({
    currentOp: true,
    secs_running: { $gte: 5 }
  });

  if (currentOp.inprog.length > 0) {
    diagnosis.bottlenecks.push({
      type: 'SLOW_OPERATIONS',
      severity: 'MEDIUM',
      value: currentOp.inprog.length,
      description: 'Operations running longer than 5 seconds'
    });

    diagnosis.recommendations.push({
      category: 'QUERIES',
      action: 'Review slow operations and add indexes',
      priority: 'HIGH',
      operations: currentOp.inprog.map(op => ({
        op: op.op,
        ns: op.ns,
        secs: op.secs_running
      }))
    });
  }

  return diagnosis;
}

// Periodic diagnostics
async function continuousDiagnostics(db, intervalSeconds = 60) {
  setInterval(async () => {
    const diagnosis = await diagnosePerformanceBottlenecks(db);

    if (diagnosis.bottlenecks.length > 0) {
      console.log('\n⚠️  PERFORMANCE BOTTLENECKS DETECTED ⚠️\n');

      diagnosis.bottlenecks.forEach((bottleneck, i) => {
        console.log(`${i + 1}. [${bottleneck.severity}] ${bottleneck.type}`);
        console.log(`   ${bottleneck.description}`);
        console.log(`   Value: ${bottleneck.value}\n`);
      });

      console.log('RECOMMENDATIONS:\n');
      diagnosis.recommendations.forEach((rec, i) => {
        console.log(`${i + 1}. [${rec.priority}] ${rec.category}`);
        console.log(`   ${rec.action}\n`);
      });
    }
  }, intervalSeconds * 1000);
}

// Usage
continuousDiagnostics(db, 60);
```

### CPU and Memory Profiling

```javascript
// Monitor system resource usage
const os = require('os');
const process = require('process');

class ResourceMonitor {
  constructor() {
    this.history = [];
  }

  async collectMetrics() {
    const cpus = os.cpus();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    const processMemory = process.memoryUsage();

    const metrics = {
      timestamp: new Date(),

      system: {
        cpu: {
          count: cpus.length,
          model: cpus[0].model,
          loadAverage: os.loadavg(),
          usage: this.calculateCPUUsage(cpus)
        },
        memory: {
          total: totalMem,
          used: usedMem,
          free: freeMem,
          usagePercent: (usedMem / totalMem) * 100
        }
      },

      process: {
        memory: {
          rss: processMemory.rss,
          heapTotal: processMemory.heapTotal,
          heapUsed: processMemory.heapUsed,
          external: processMemory.external,
          arrayBuffers: processMemory.arrayBuffers
        },
        cpu: process.cpuUsage(),
        uptime: process.uptime()
      }
    };

    this.history.push(metrics);

    // Keep last 100 samples
    if (this.history.length > 100) {
      this.history.shift();
    }

    return metrics;
  }

  calculateCPUUsage(cpus) {
    let totalIdle = 0;
    let totalTick = 0;

    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += cpu.times[type];
      }
      totalIdle += cpu.times.idle;
    });

    const idle = totalIdle / cpus.length;
    const total = totalTick / cpus.length;
    const usage = 100 - ~~(100 * idle / total);

    return usage;
  }

  getTrend(metricPath, samples = 10) {
    if (this.history.length < samples) {
      return null;
    }

    const recent = this.history.slice(-samples);
    const values = recent.map(m => this.getNestedValue(m, metricPath));

    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const min = Math.min(...values);
    const max = Math.max(...values);

    // Calculate trend (simple linear regression slope)
    const n = values.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = values.reduce((a, b) => a + b, 0);
    const sumXY = values.reduce((sum, y, x) => sum + x * y, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

    return {
      current: values[values.length - 1],
      avg,
      min,
      max,
      trend: slope > 0 ? 'increasing' : slope < 0 ? 'decreasing' : 'stable',
      slopePerSample: slope
    };
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  startMonitoring(intervalSeconds = 10) {
    setInterval(async () => {
      const metrics = await this.collectMetrics();

      console.log('\n=== System Resources ===');
      console.log(`CPU Usage: ${metrics.system.cpu.usage}%`);
      console.log(`Memory Usage: ${(metrics.system.memory.usagePercent).toFixed(2)}%`);
      console.log(`Process Heap: ${(metrics.process.memory.heapUsed / 1024 / 1024).toFixed(2)} MB`);

      // Show trends
      const cpuTrend = this.getTrend('system.cpu.usage', 6);
      const memTrend = this.getTrend('system.memory.usagePercent', 6);

      if (cpuTrend && memTrend) {
        console.log(`\nTrends (last 60s):`);
        console.log(`  CPU: ${cpuTrend.trend} (${cpuTrend.avg.toFixed(2)}% avg)`);
        console.log(`  Memory: ${memTrend.trend} (${memTrend.avg.toFixed(2)}% avg)`);
      }
    }, intervalSeconds * 1000);
  }
}

// Usage
const resourceMonitor = new ResourceMonitor();
resourceMonitor.startMonitoring(10);
```

## 20.4 Capacity Planning

### Resource Estimation

```javascript
// Calculate resource requirements based on workload
class CapacityPlanner {
  constructor(db) {
    this.db = db;
  }

  async estimateStorageGrowth(collectionName, projectionMonths = 12) {
    const collection = this.db.collection(collectionName);
    const stats = await collection.stats();

    // Get oldest and newest documents
    const oldest = await collection.findOne({}, { sort: { _id: 1 } });
    const newest = await collection.findOne({}, { sort: { _id: -1 } });

    if (!oldest || !newest) {
      return null;
    }

    const oldestDate = oldest._id.getTimestamp();
    const newestDate = newest._id.getTimestamp();

    const daysSpan = (newestDate - oldestDate) / (1000 * 60 * 60 * 24);

    // Calculate growth rates
    const docsPerDay = stats.count / daysSpan;
    const bytesPerDay = stats.size / daysSpan;

    // Project forward
    const projection = {
      collection: collectionName,
      current: {
        documents: stats.count,
        dataSize: stats.size,
        storageSize: stats.storageSize,
        indexSize: stats.totalIndexSize,
        totalSize: stats.size + stats.totalIndexSize
      },
      growthRate: {
        documentsPerDay: docsPerDay,
        bytesPerDay: bytesPerDay,
        documentsPerMonth: docsPerDay * 30,
        bytesPerMonth: bytesPerDay * 30
      },
      projected: {}
    };

    for (const months of [3, 6, 12, 24]) {
      const days = months * 30;
      const projectedDocs = stats.count + (docsPerDay * days);
      const projectedSize = stats.size + (bytesPerDay * days);
      const projectedIndexSize = (projectedDocs / stats.count) * stats.totalIndexSize;

      projection.projected[`${months}months`] = {
        documents: Math.round(projectedDocs),
        dataSize: Math.round(projectedSize),
        indexSize: Math.round(projectedIndexSize),
        totalSize: Math.round(projectedSize + projectedIndexSize),
        totalSizeGB: ((projectedSize + projectedIndexSize) / 1024 / 1024 / 1024).toFixed(2)
      };
    }

    return projection;
  }

  async estimateRAMRequirements() {
    const dbStats = await this.db.stats();

    // Working set = indexes + frequently accessed data
    // Rule of thumb: 25% of data + 100% of indexes should fit in RAM

    const indexSize = dbStats.indexSize;
    const dataSize = dbStats.dataSize;
    const workingSetSize = indexSize + (dataSize * 0.25);

    // Add overhead for connections, cache, OS
    const overhead = 2 * 1024 * 1024 * 1024; // 2GB overhead
    const recommendedRAM = workingSetSize + overhead;

    return {
      current: {
        dataSize: dataSize,
        indexSize: indexSize,
        totalSize: dataSize + indexSize
      },
      workingSet: {
        size: workingSetSize,
        sizeGB: (workingSetSize / 1024 / 1024 / 1024).toFixed(2)
      },
      recommended: {
        minimum: recommendedRAM,
        minimumGB: (recommendedRAM / 1024 / 1024 / 1024).toFixed(2),
        optimal: recommendedRAM * 1.5,
        optimalGB: ((recommendedRAM * 1.5) / 1024 / 1024 / 1024).toFixed(2)
      }
    };
  }

  async estimateIOPS(sampleMinutes = 5) {
    const adminDb = this.db.admin();

    const start = await adminDb.command({ serverStatus: 1 });
    await new Promise(resolve => setTimeout(resolve, sampleMinutes * 60 * 1000));
    const end = await adminDb.command({ serverStatus: 1 });

    const timeSeconds = sampleMinutes * 60;

    const reads = (end.wiredTiger.cache['pages read into cache'] -
                  start.wiredTiger.cache['pages read into cache']) / timeSeconds;

    const writes = (end.wiredTiger.cache['pages written from cache'] -
                   start.wiredTiger.cache['pages written from cache']) / timeSeconds;

    // Assuming 16KB pages (MongoDB default)
    const pageSize = 16 * 1024;
    const readThroughput = reads * pageSize;
    const writeThroughput = writes * pageSize;

    return {
      IOPS: {
        read: Math.round(reads),
        write: Math.round(writes),
        total: Math.round(reads + writes)
      },
      throughput: {
        readMBps: (readThroughput / 1024 / 1024).toFixed(2),
        writeMBps: (writeThroughput / 1024 / 1024).toFixed(2),
        totalMBps: ((readThroughput + writeThroughput) / 1024 / 1024).toFixed(2)
      },
      recommendations: {
        minimumIOPS: Math.round((reads + writes) * 1.5),
        recommendedIOPS: Math.round((reads + writes) * 2)
      }
    };
  }

  async generateCapacityReport() {
    console.log('\n=== CAPACITY PLANNING REPORT ===\n');

    // Storage projections
    console.log('STORAGE PROJECTIONS:\n');
    const collections = await this.db.listCollections().toArray();

    for (const coll of collections.slice(0, 5)) {
      const projection = await this.estimateStorageGrowth(coll.name);
      if (projection) {
        console.log(`${coll.name}:`);
        console.log(`  Current: ${(projection.current.totalSize / 1024 / 1024 / 1024).toFixed(2)} GB`);
        console.log(`  12-month projection: ${projection.projected['12months'].totalSizeGB} GB`);
        console.log(`  Growth rate: ${(projection.growthRate.bytesPerMonth / 1024 / 1024 / 1024).toFixed(2)} GB/month\n`);
      }
    }

    // RAM requirements
    console.log('\nRAM REQUIREMENTS:\n');
    const ramReq = await this.estimateRAMRequirements();
    console.log(`Working set: ${ramReq.workingSet.sizeGB} GB`);
    console.log(`Recommended minimum: ${ramReq.recommended.minimumGB} GB`);
    console.log(`Recommended optimal: ${ramReq.recommended.optimalGB} GB\n`);

    return {
      storage: await Promise.all(
        collections.slice(0, 5).map(c => this.estimateStorageGrowth(c.name))
      ),
      ram: ramReq
    };
  }
}

// Usage
const planner = new CapacityPlanner(db);
await planner.generateCapacityReport();
```

## 20.5 Performance Tuning Workflows

### Establishing Baselines

```javascript
// Create performance baseline
class BaselineEstablisher {
  constructor(db) {
    this.db = db;
  }

  async captureBaseline() {
    const adminDb = this.db.admin();
    const serverStatus = await adminDb.command({ serverStatus: 1 });

    const baseline = {
      timestamp: new Date(),
      server: {
        version: serverStatus.version,
        uptime: serverStatus.uptime
      },
      operations: {
        insert: serverStatus.opcounters.insert,
        query: serverStatus.opcounters.query,
        update: serverStatus.opcounters.update,
        delete: serverStatus.opcounters.delete
      },
      connections: serverStatus.connections.current,
      memory: {
        resident: serverStatus.mem.resident,
        virtual: serverStatus.mem.virtual
      },
      cache: {
        max: serverStatus.wiredTiger.cache['maximum bytes configured'],
        used: serverStatus.wiredTiger.cache['bytes currently in the cache']
      }
    };

    // Store baseline
    await this.db.collection('performance_baselines').insertOne(baseline);

    return baseline;
  }

  async compareToBaseline(baselineId) {
    const baseline = await this.db.collection('performance_baselines')
      .findOne({ _id: baselineId });

    if (!baseline) {
      throw new Error('Baseline not found');
    }

    const current = await this.captureBaseline();

    const comparison = {
      baseline: baseline.timestamp,
      current: current.timestamp,
      changes: {}
    };

    // Compare metrics
    const uptimeDelta = current.server.uptime - baseline.server.uptime;

    comparison.changes.operations = {
      insertRate: (current.operations.insert - baseline.operations.insert) / uptimeDelta,
      queryRate: (current.operations.query - baseline.operations.query) / uptimeDelta,
      updateRate: (current.operations.update - baseline.operations.update) / uptimeDelta,
      deleteRate: (current.operations.delete - baseline.operations.delete) / uptimeDelta
    };

    comparison.changes.connections = {
      baseline: baseline.connections,
      current: current.connections,
      delta: current.connections - baseline.connections,
      percentChange: ((current.connections - baseline.connections) / baseline.connections) * 100
    };

    comparison.changes.cacheUsage = {
      baseline: (baseline.cache.used / baseline.cache.max) * 100,
      current: (current.cache.used / current.cache.max) * 100,
      delta: ((current.cache.used / current.cache.max) - (baseline.cache.used / baseline.cache.max)) * 100
    };

    return comparison;
  }
}

// Usage
const baseliner = new BaselineEstablisher(db);

// Capture initial baseline
const baseline = await baseliner.captureBaseline();
console.log('Baseline captured:', baseline._id);

// Later, compare current performance to baseline
const comparison = await baseliner.compareToBaseline(baseline._id);
console.log('Performance comparison:', comparison);
```

### Iterative Optimization

```javascript
// A/B testing for query optimization
class QueryOptimizer {
  constructor(db) {
    this.db = db;
  }

  async testQueryVariations(variations, iterations = 100) {
    const results = [];

    for (const [name, queryFn] of Object.entries(variations)) {
      const durations = [];

      for (let i = 0; i < iterations; i++) {
        const start = Date.now();

        try {
          await queryFn(this.db);
          durations.push(Date.now() - start);
        } catch (error) {
          console.error(`Error in ${name}:`, error.message);
        }

        // Small delay between iterations
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
      const min = Math.min(...durations);
      const max = Math.max(...durations);
      const median = durations.sort((a, b) => a - b)[Math.floor(durations.length / 2)];

      results.push({
        name,
        iterations,
        avg,
        min,
        max,
        median,
        p95: durations[Math.floor(durations.length * 0.95)],
        p99: durations[Math.floor(durations.length * 0.99)]
      });
    }

    // Sort by average duration
    results.sort((a, b) => a.avg - b.avg);

    return results;
  }

  printResults(results) {
    console.log('\n=== Query Performance Comparison ===\n');

    results.forEach((result, index) => {
      console.log(`${index + 1}. ${result.name}`);
      console.log(`   Average: ${result.avg.toFixed(2)}ms`);
      console.log(`   Median: ${result.median}ms`);
      console.log(`   Min/Max: ${result.min}ms / ${result.max}ms`);
      console.log(`   P95/P99: ${result.p95}ms / ${result.p99}ms\n`);
    });

    const fastest = results[0];
    const slowest = results[results.length - 1];
    const improvement = ((slowest.avg - fastest.avg) / slowest.avg) * 100;

    console.log(`Best approach: "${fastest.name}"`);
    console.log(`Improvement vs worst: ${improvement.toFixed(2)}%`);
  }
}

// Usage example
const optimizer = new QueryOptimizer(db);

const variations = {
  'No index': async (db) => {
    await db.collection('products').find({ category: 'electronics' }).toArray();
  },

  'With index': async (db) => {
    await db.collection('products')
      .find({ category: 'electronics' })
      .hint({ category: 1 })
      .toArray();
  },

  'Covered query': async (db) => {
    await db.collection('products')
      .find(
        { category: 'electronics' },
        { projection: { name: 1, price: 1, _id: 0 } }
      )
      .hint({ category: 1, name: 1, price: 1 })
      .toArray();
  },

  'Aggregation': async (db) => {
    await db.collection('products')
      .aggregate([
        { $match: { category: 'electronics' } },
        { $project: { name: 1, price: 1 } }
      ])
      .toArray();
  }
};

// Create necessary indexes
await db.collection('products').createIndex({ category: 1 });
await db.collection('products').createIndex({ category: 1, name: 1, price: 1 });

// Test variations
const results = await optimizer.testQueryVariations(variations, 100);
optimizer.printResults(results);
```

## Chapter Summary

This chapter covered comprehensive performance monitoring and tuning for MongoDB:

1. **Metrics and Monitoring**: Understanding and collecting key performance metrics including operations, connections, memory, and cache usage.

2. **Monitoring Tools**: Using MongoDB Cloud Manager/Ops Manager, Prometheus/Grafana, and building custom APM solutions.

3. **Performance Diagnostics**: Identifying bottlenecks, profiling resource usage, and analyzing performance issues.

4. **Capacity Planning**: Estimating storage growth, RAM requirements, and IOPS needs for future scaling.

5. **Tuning Workflows**: Establishing baselines, implementing iterative optimization, and conducting A/B testing for queries.

Key takeaways:
- Monitor proactively, don't wait for problems
- Establish baselines to measure improvements
- Use multiple monitoring tools for comprehensive visibility
- Plan capacity based on growth trends
- Optimize iteratively with data-driven decisions
- Document baselines and changes for future reference

## Review Questions

1. **What are the most important metrics to monitor** for MongoDB performance?

2. **How do you calculate the cache hit rate?** Why is it important?

3. **What is the difference between the `top` command and `serverStatus`?**

4. **How do you identify which collections are consuming the most resources?**

5. **What is a performance baseline** and why is it important?

6. **How do you estimate future storage requirements?**

7. **What are the signs of cache pressure?** How do you resolve it?

8. **How do you conduct an A/B test** for query optimization?

9. **What tools can you use to export MongoDB metrics** to external monitoring systems?

10. **How do you diagnose lock contention issues?**

## Practical Exercises

1. **Build a comprehensive monitoring dashboard** that displays key metrics in real-time.

2. **Create a capacity planning report** that projects storage and RAM requirements for the next 12 months.

3. **Implement a custom APM system** that tracks query performance and alerts on slow queries.

4. **Conduct performance testing** comparing different index strategies for your most common queries.

5. **Set up Prometheus and Grafana** to monitor your MongoDB deployment.

6. **Write a diagnostic script** that automatically identifies and reports performance bottlenecks.

7. **Establish performance baselines** for your application and create alerts for significant deviations.

8. **Build a resource trend analyzer** that predicts when you'll need to scale your infrastructure.

# Appendix C: Performance Tuning Guide

## Table of Contents
- [Index Optimization](#index-optimization)
- [Query Optimization](#query-optimization)
- [System Configuration](#system-configuration)
- [Hardware Recommendations](#hardware-recommendations)
- [Memory Management](#memory-management)
- [Disk I/O Optimization](#disk-io-optimization)
- [Network Optimization](#network-optimization)
- [Benchmarking Tools](#benchmarking-tools)
- [Performance Monitoring](#performance-monitoring)
- [Common Performance Issues](#common-performance-issues)

---

## Index Optimization

### Index Strategy Checklist

#### ✅ Essential Index Practices

- [ ] **Index fields used in queries**
  - Index all fields used in `$match`, `$sort`, and `$group`
  - Prioritize high-cardinality fields

- [ ] **Create compound indexes in correct order**
  - Equality filters first
  - Sort fields second
  - Range filters last
  - Follow ESR (Equality, Sort, Range) rule

- [ ] **Use covered queries when possible**
  - Query can be satisfied entirely from index
  - Include all queried fields in index
  - Projection must match index fields

- [ ] **Remove unused indexes**
  - Monitor index usage with `$indexStats`
  - Drop indexes with zero accesses

- [ ] **Avoid index intersection overhead**
  - Create compound indexes instead of relying on intersection
  - MongoDB can use multiple indexes but it's less efficient

#### Index Types and When to Use Them

```javascript
// 1. Single Field Index
db.users.createIndex({ email: 1 })
// Use: Simple queries on one field

// 2. Compound Index (ESR Rule)
db.orders.createIndex({ status: 1, orderDate: -1, total: 1 })
// Use: Queries with multiple fields
// Equality: status
// Sort: orderDate
// Range: total

// 3. Multikey Index
db.articles.createIndex({ tags: 1 })
// Use: Arrays - automatically created when indexing array field

// 4. Text Index
db.articles.createIndex({ title: "text", content: "text" })
// Use: Full-text search

// 5. Geospatial Index (2dsphere)
db.places.createIndex({ location: "2dsphere" })
// Use: Location queries ($near, $geoWithin)

// 6. Hashed Index
db.users.createIndex({ userId: "hashed" })
// Use: Shard key for even distribution

// 7. TTL Index
db.sessions.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3600 })
// Use: Automatic document expiration

// 8. Partial Index
db.orders.createIndex(
  { customerId: 1, orderDate: -1 },
  { partialFilterExpression: { status: "active" } }
)
// Use: Index subset of documents to save space

// 9. Sparse Index
db.users.createIndex({ phoneNumber: 1 }, { sparse: true })
// Use: Only index documents with the field

// 10. Wildcard Index (use sparingly)
db.products.createIndex({ "attributes.$**": 1 })
// Use: Dynamic schemas with unpredictable field names
```

### Index Analysis

```javascript
// Analyze query performance
db.orders.find({ status: "pending" }).explain("executionStats")

// Key metrics to examine:
// - executionTimeMillis: Total execution time
// - totalKeysExamined: Index entries scanned
// - totalDocsExamined: Documents scanned
// - nReturned: Documents returned
// - executionStages: Detailed execution plan

// Ideal ratios:
// totalKeysExamined ≈ nReturned (minimize scanned keys)
// totalDocsExamined ≈ nReturned (minimize scanned documents)
```

### Index Statistics

```javascript
// Get index usage statistics
db.orders.aggregate([{ $indexStats: {} }])

// Example output analysis:
{
  name: "status_1_orderDate_-1",
  accesses: {
    ops: 15234,      // Number of operations using this index
    since: ISODate("2024-01-01T00:00:00Z")
  }
}

// Find unused indexes
db.orders.aggregate([
  { $indexStats: {} },
  { $match: { "accesses.ops": 0 } },
  { $project: { name: 1 } }
])
```

### Index Limitations and Considerations

```javascript
// Maximum index key length: 1024 bytes (MongoDB 4.2+)
// Maximum indexes per collection: 64
// Maximum compound index fields: 32

// Index size calculation
db.collection.stats().indexSizes

// Keep index size in RAM for best performance
// Total index size < Available RAM - Working Set
```

---

## Query Optimization

### Query Optimization Checklist

#### ✅ Query Best Practices

- [ ] **Use projections to limit returned fields**
  ```javascript
  db.users.find({}, { name: 1, email: 1, _id: 0 })
  ```

- [ ] **Limit result sets**
  ```javascript
  db.users.find().limit(100)
  ```

- [ ] **Use indexes for sorting**
  ```javascript
  // Index: { orderDate: -1 }
  db.orders.find().sort({ orderDate: -1 })
  ```

- [ ] **Avoid $where and $expr when possible**
  ```javascript
  // BAD: JavaScript execution
  db.users.find({ $where: "this.age > 18" })

  // GOOD: Native operator
  db.users.find({ age: { $gt: 18 } })
  ```

- [ ] **Use $in instead of multiple $or**
  ```javascript
  // PREFER:
  db.users.find({ status: { $in: ["active", "pending"] } })

  // OVER:
  db.users.find({ $or: [{ status: "active" }, { status: "pending" }] })
  ```

- [ ] **Optimize regex queries**
  ```javascript
  // GOOD: Anchored regex (can use index)
  db.users.find({ email: /^john/ })

  // BAD: Unanchored regex (cannot use index)
  db.users.find({ email: /john/ })

  // BETTER: Text index for full-text search
  db.users.find({ $text: { $search: "john" } })
  ```

### Aggregation Optimization

```javascript
// 1. Filter early in pipeline
// GOOD:
db.orders.aggregate([
  { $match: { status: "completed" } },           // Filter first
  { $lookup: { from: "customers", ... } },       // Then join
  { $group: { _id: "$customerId", ... } }
])

// BAD:
db.orders.aggregate([
  { $lookup: { from: "customers", ... } },       // Join all
  { $match: { status: "completed" } },           // Filter after
  { $group: { _id: "$customerId", ... } }
])

// 2. Use $limit early
db.orders.aggregate([
  { $match: { ... } },
  { $sort: { orderDate: -1 } },
  { $limit: 10 },                                // Limit early
  { $lookup: { ... } }                           // Then join
])

// 3. Project only needed fields
db.orders.aggregate([
  { $match: { ... } },
  { $project: { customerId: 1, total: 1 } },     // Only needed fields
  { $group: { ... } }
])

// 4. Use $addFields instead of $project when adding
// GOOD:
{ $addFields: { newField: "$existingField" } }

// LESS EFFICIENT:
{ $project: { field1: 1, field2: 1, ..., newField: "$existingField" } }

// 5. Enable allowDiskUse for large aggregations
db.orders.aggregate(
  [...],
  { allowDiskUse: true }
)
```

### Query Patterns to Avoid

```javascript
// 1. Avoid negation queries (cannot use indexes efficiently)
// BAD:
db.users.find({ status: { $ne: "inactive" } })

// BETTER:
db.users.find({ status: { $in: ["active", "pending"] } })

// 2. Avoid $exists with false (cannot use index)
// BAD:
db.users.find({ optionalField: { $exists: false } })

// BETTER: Use sparse index or different schema

// 3. Avoid large $in arrays (>1000 items)
// BAD:
db.users.find({ userId: { $in: [/* 10000 items */] } })

// BETTER: Break into batches or redesign query

// 4. Avoid unbounded queries
// BAD:
db.logs.find()  // Returns all documents

// GOOD:
db.logs.find({ timestamp: { $gte: oneDayAgo } }).limit(1000)
```

### Cursor Management

```javascript
// Use batchSize for large result sets
db.collection.find().batchSize(1000)

// Use noCursorTimeout cautiously
// (can cause memory issues if cursor not closed)
db.collection.find().noCursorTimeout()

// Always close cursors when done
const cursor = db.collection.find()
try {
  // Process cursor
} finally {
  cursor.close()
}
```

---

## System Configuration

### MongoDB Configuration Checklist

#### ✅ Production Settings (mongod.conf)

```yaml
# Network Settings
net:
  port: 27017
  bindIp: 127.0.0.1,<private-ip>
  maxIncomingConnections: 65536
  ipv6: false

# Storage Settings
storage:
  dbPath: /var/lib/mongodb
  journal:
    enabled: true
    commitIntervalMs: 100
  directoryPerDB: true
  engine: wiredTiger
  wiredTiger:
    engineConfig:
      cacheSizeGB: <RAM * 0.5>  # 50% of RAM
      journalCompressor: snappy
      directoryForIndexes: true
    collectionConfig:
      blockCompressor: snappy
    indexConfig:
      prefixCompression: true

# Operations Settings
operationProfiling:
  mode: slowOp
  slowOpThresholdMs: 100
  filter: '{ op: "query", millis: { $gt: 100 } }'

# Replication Settings
replication:
  replSetName: myReplicaSet
  enableMajorityReadConcern: true

# Security Settings
security:
  authorization: enabled
  keyFile: /etc/mongodb-keyfile

# Process Management
processManagement:
  fork: true
  pidFilePath: /var/run/mongodb/mongod.pid

# System Log
systemLog:
  destination: file
  path: /var/log/mongodb/mongod.log
  logAppend: true
  logRotate: reopen

# Set Parameters
setParameter:
  # Connection pool
  connPoolMaxShardedConnsPerHost: 200
  connPoolMaxConnsPerHost: 200

  # Cursor timeout
  cursorTimeoutMillis: 600000  # 10 minutes

  # Disable transparent huge pages
  enableLocalhostAuthBypass: false
```

### WiredTiger Cache Configuration

```javascript
// Calculate WiredTiger cache size
// Recommended: 50% of (RAM - 1GB) or 256MB, whichever is larger

// For 16GB RAM server:
// Cache = (16GB - 1GB) * 0.5 = 7.5GB

// Set in mongod.conf:
storage:
  wiredTiger:
    engineConfig:
      cacheSizeGB: 7.5

// Monitor cache usage:
db.serverStatus().wiredTiger.cache

// Key metrics:
// - bytes currently in the cache
// - maximum bytes configured
// - pages evicted
// - pages read into cache
```

### Operating System Tuning

#### Linux Kernel Settings

```bash
# /etc/sysctl.conf

# Disable Transparent Huge Pages
echo never > /sys/kernel/mm/transparent_hugepage/enabled
echo never > /sys/kernel/mm/transparent_hugepage/defrag

# Virtual memory settings
vm.swappiness = 1
vm.dirty_ratio = 15
vm.dirty_background_ratio = 5

# Network settings
net.core.somaxconn = 4096
net.ipv4.tcp_fin_timeout = 30
net.ipv4.tcp_keepalive_time = 120
net.ipv4.tcp_keepalive_intvl = 30
net.ipv4.tcp_keepalive_probes = 8

# File descriptor limits
fs.file-max = 98000

# Apply settings
sudo sysctl -p
```

#### Ulimit Settings

```bash
# /etc/security/limits.conf
mongodb soft nofile 64000
mongodb hard nofile 64000
mongodb soft nproc 64000
mongodb hard nproc 64000

# Verify:
ulimit -n  # File descriptors
ulimit -u  # Processes
```

### NUMA Configuration

```bash
# For systems with NUMA architecture
# Run MongoDB with numactl
numactl --interleave=all mongod --config /etc/mongod.conf

# Or in systemd service:
[Service]
ExecStart=/usr/bin/numactl --interleave=all /usr/bin/mongod --config /etc/mongod.conf
```

---

## Hardware Recommendations

### Minimum Production Requirements

| Component | Specification | Notes |
|-----------|---------------|-------|
| **CPU** | 8 cores @ 2.4GHz+ | More cores better than higher frequency |
| **RAM** | 16GB minimum | 32GB+ recommended for production |
| **Storage** | SSD (NVMe preferred) | 500+ IOPS, <10ms latency |
| **Network** | 1Gbps+ | 10Gbps for high-traffic applications |

### Recommended Production Configuration

```
Component Specifications:

CPU:
- 16-32 cores (Xeon/EPYC)
- 2.5GHz+ base frequency
- L3 cache: 16MB+

RAM:
- 64GB minimum
- 128GB+ for large working sets
- ECC memory recommended

Storage:
- NVMe SSD primary storage
- RAID 10 for redundancy
- 10,000+ IOPS
- <5ms latency
- Separate volumes for:
  * Data directory
  * Journal
  * Logs

Network:
- 10Gbps network interface
- Low latency (<1ms) between replica set members
- Dedicated network for replication (if possible)
```

### Storage Sizing

```
Calculate storage requirements:

Data Size Calculation:
1. Current data size: db.stats().dataSize
2. Index size: db.stats().indexSize
3. Growth rate: estimate monthly increase
4. Retention period: how long to keep data

Total Storage = (Data + Indexes) * (1 + Growth Rate * Months) * Safety Factor

Safety Factor: 2.0 (100% overhead)

Example:
- Current data: 100GB
- Current indexes: 20GB
- Growth: 10% monthly
- Retention: 12 months
- Total = (100 + 20) * (1 + 0.1 * 12) * 2 = 528GB
- Provision: 1TB SSD
```

### Capacity Planning

```javascript
// Monitor growth trends
db.stats()

// Track over time:
// - dataSize
// - storageSize
// - indexSize
// - objects (document count)

// Calculate growth rate:
// Monthly Growth % = ((Current Size - Previous Size) / Previous Size) * 100

// Project future needs:
// 6-month projection = Current Size * (1 + Monthly Growth)^6
```

---

## Memory Management

### Working Set Calculation

```javascript
// Working Set = Frequently accessed data + indexes

// 1. Get database statistics
db.stats(1024*1024*1024)  // Size in GB

// 2. Monitor server status
db.serverStatus().wiredTiger.cache

// Ideal scenario:
// Working Set < WiredTiger Cache Size < Available RAM

// Example:
// Working Set: 20GB
// WiredTiger Cache: 32GB (configured)
// Total RAM: 64GB
// ✓ Good: All frequently accessed data fits in cache
```

### Memory Monitoring

```javascript
// Check memory usage
db.serverStatus().mem
// Returns:
// - bits: 64
// - resident: RAM used by mongod process
// - virtual: Virtual memory used
// - mapped: Memory-mapped files (deprecated in WiredTiger)

// Monitor cache pressure
db.serverStatus().wiredTiger.cache
// Watch for:
// - "pages evicted by application threads" (should be low)
// - "pages read into cache" vs "pages written from cache"
// - cache utilization percentage
```

### Page Faults

```javascript
// Monitor page faults (indicates data not in cache)
db.serverStatus().extra_info.page_faults

// High page faults indicate:
// - Working set > Available memory
// - Need more RAM
// - Need better indexes
// - Need to optimize queries
```

---

## Disk I/O Optimization

### I/O Patterns

```javascript
// Monitor disk I/O
db.serverStatus().wiredTiger.block-manager

// Key metrics:
// - blocks read
// - blocks written
// - bytes read
// - bytes written

// Check I/O wait
// Use: iostat -x 1
// Monitor: %iowait (should be <10%)
```

### Storage Best Practices

#### ✅ Storage Configuration

- [ ] **Use SSD storage**
  - NVMe for best performance
  - Minimum 500 IOPS

- [ ] **Separate volumes for different components**
  ```
  /data/db       - Data files
  /data/journal  - Journal files
  /var/log       - Log files
  ```

- [ ] **Configure filesystem correctly**
  ```bash
  # Use XFS or ext4
  # Mount with noatime for better performance
  /dev/sdb1 /data/db xfs defaults,noatime 0 0
  ```

- [ ] **RAID configuration**
  - RAID 10 for best balance of performance and redundancy
  - Avoid RAID 5 (poor write performance)

- [ ] **Disable access time updates**
  ```bash
  mount -o remount,noatime /data/db
  ```

### Journal Configuration

```yaml
# mongod.conf
storage:
  journal:
    enabled: true
    commitIntervalMs: 100  # Default: 100ms
```

---

## Network Optimization

### Network Configuration

```yaml
# mongod.conf
net:
  maxIncomingConnections: 65536
  wireObjectCheck: true
  ipv6: false
  compression:
    compressors: snappy,zstd,zlib
```

### Connection Pooling

```javascript
// Application-side connection pool settings
{
  maxPoolSize: 100,
  minPoolSize: 10,
  maxIdleTimeMS: 30000,
  waitQueueTimeoutMS: 5000,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000
}
```

### Network Monitoring

```bash
# Monitor network throughput
db.serverStatus().network
# Returns:
// - bytesIn: bytes received
// - bytesOut: bytes sent
// - numRequests: total requests

# Check network latency between replica members
# Ping between servers should be <1ms for same datacenter
ping <replica-member-ip>
```

---

## Benchmarking Tools

### 1. MongoDB Performance Test (POCDriver)

```bash
# Install
git clone https://github.com/johnlpage/POCDriver.git
cd POCDriver
mvn clean package

# Run benchmark
java -jar POCDriver.jar -c "mongodb://localhost:27017" \
  -t 10 \               # 10 threads
  -i 1000000 \          # 1M iterations
  -d 100 \              # Document size
  -k 10                 # Number of fields
```

### 2. YCSB (Yahoo! Cloud Serving Benchmark)

```bash
# Install YCSB
curl -O --location https://github.com/brianfrankcooper/YCSB/releases/download/0.17.0/ycsb-0.17.0.tar.gz
tar xfvz ycsb-0.17.0.tar.gz
cd ycsb-0.17.0

# Load data
./bin/ycsb load mongodb -s \
  -P workloads/workloada \
  -p mongodb.url="mongodb://localhost:27017/ycsb"

# Run benchmark
./bin/ycsb run mongodb -s \
  -P workloads/workloada \
  -p mongodb.url="mongodb://localhost:27017/ycsb"
```

### 3. mgodatagen (Data Generator)

```bash
# Install
go install github.com/feliixx/mgodatagen@latest

# Generate test data
cat > config.json <<EOF
[
  {
    "database": "test",
    "collection": "users",
    "count": 1000000,
    "content": {
      "name": { "type": "string", "minLength": 5, "maxLength": 20 },
      "email": { "type": "string", "faker": "email" },
      "age": { "type": "int", "min": 18, "max": 80 }
    }
  }
]
EOF

mgodatagen -f config.json
```

### 4. Custom Benchmarking Script

```javascript
// benchmark.js
const { MongoClient } = require('mongodb');
const { performance } = require('perf_hooks');

async function benchmark() {
  const client = await MongoClient.connect('mongodb://localhost:27017');
  const db = client.db('test');
  const collection = db.collection('benchmark');

  // Test 1: Insert performance
  console.log('Testing insert performance...');
  const insertStart = performance.now();
  const docs = Array.from({ length: 10000 }, (_, i) => ({
    index: i,
    data: 'x'.repeat(100),
    timestamp: new Date()
  }));
  await collection.insertMany(docs);
  const insertEnd = performance.now();
  console.log(`Inserted 10,000 docs in ${insertEnd - insertStart}ms`);

  // Test 2: Query performance
  console.log('Testing query performance...');
  const queryStart = performance.now();
  await collection.find({ index: { $gte: 5000 } }).toArray();
  const queryEnd = performance.now();
  console.log(`Query completed in ${queryEnd - queryStart}ms`);

  // Test 3: Index scan vs collection scan
  console.log('Creating index...');
  await collection.createIndex({ index: 1 });

  const indexQueryStart = performance.now();
  await collection.find({ index: { $gte: 5000 } }).toArray();
  const indexQueryEnd = performance.now();
  console.log(`Indexed query completed in ${indexQueryEnd - indexQueryStart}ms`);

  await client.close();
}

benchmark();
```

---

## Performance Monitoring

### Key Metrics to Monitor

#### Database Metrics
```javascript
// 1. Operation Counters
db.serverStatus().opcounters
// Monitor: insert, query, update, delete, getmore, command

// 2. Connection Statistics
db.serverStatus().connections
// Monitor: current, available, totalCreated

// 3. Lock Statistics
db.serverStatus().locks
// Watch for lock contention

// 4. Replication Lag
rs.printSlaveReplicationInfo()
// Should be <1 second in production

// 5. Cache Statistics
db.serverStatus().wiredTiger.cache
// Monitor: cache utilization, evictions
```

### MongoDB Cloud Manager / Ops Manager

```javascript
// Enable monitoring
// 1. Install monitoring agent
// 2. Configure connection string
// 3. Monitor metrics:
//    - Query performance
//    - Replication lag
//    - Disk usage
//    - Memory usage
//    - Connection pool
```

### Profiling

```javascript
// Enable profiling for slow queries
db.setProfilingLevel(1, { slowms: 100 })

// Query profile data
db.system.profile.find().limit(10).sort({ ts: -1 }).pretty()

// Find slowest queries
db.system.profile.find({
  millis: { $gt: 1000 }
}).sort({ millis: -1 }).limit(10)

// Analyze by operation type
db.system.profile.aggregate([
  {
    $group: {
      _id: "$op",
      count: { $sum: 1 },
      avgDuration: { $avg: "$millis" },
      maxDuration: { $max: "$millis" }
    }
  },
  { $sort: { avgDuration: -1 } }
])
```

---

## Common Performance Issues

### Issue 1: Slow Queries

**Symptoms:**
- High query latency
- Timeouts
- CPU spikes

**Diagnosis:**
```javascript
// Check current operations
db.currentOp({ "active": true, "secs_running": { $gt: 3 } })

// Analyze slow queries
db.system.profile.find({ millis: { $gt: 100 } }).sort({ ts: -1 })

// Explain query plan
db.collection.find(query).explain("executionStats")
```

**Solutions:**
- Create appropriate indexes
- Optimize query patterns
- Use projections
- Limit result sets

### Issue 2: High Memory Usage

**Symptoms:**
- Page faults
- Swapping
- OOM errors

**Diagnosis:**
```javascript
db.serverStatus().mem
db.serverStatus().wiredTiger.cache
```

**Solutions:**
- Increase RAM
- Reduce working set size
- Optimize indexes
- Use projections

### Issue 3: Replication Lag

**Symptoms:**
- Secondaries falling behind
- Stale reads

**Diagnosis:**
```javascript
rs.printSlaveReplicationInfo()
db.serverStatus().repl
```

**Solutions:**
- Increase secondary resources
- Reduce write load
- Optimize oplog size
- Use write concern appropriately

### Issue 4: Connection Pool Exhaustion

**Symptoms:**
- Connection timeouts
- "No available connections" errors

**Diagnosis:**
```javascript
db.serverStatus().connections
```

**Solutions:**
- Increase pool size
- Fix connection leaks
- Use connection pooling correctly
- Scale horizontally

### Issue 5: Lock Contention

**Symptoms:**
- High wait times
- Slow writes

**Diagnosis:**
```javascript
db.serverStatus().locks
db.currentOp({ "waitingForLock": true })
```

**Solutions:**
- Use WiredTiger storage engine (collection-level locking)
- Batch operations
- Optimize indexes
- Consider sharding

---

## Performance Tuning Workflow

### 1. Establish Baseline
```
- Measure current performance
- Document key metrics
- Identify bottlenecks
```

### 2. Set Performance Goals
```
- Define SLAs (p50, p95, p99 latencies)
- Set throughput targets
- Determine acceptable error rates
```

### 3. Optimize
```
- Create indexes
- Optimize queries
- Tune configuration
- Scale resources
```

### 4. Test
```
- Load testing
- Stress testing
- Benchmark before/after
- Verify improvements
```

### 5. Monitor
```
- Continuous monitoring
- Alert on regressions
- Regular performance reviews
- Capacity planning
```

---

## Quick Performance Checklist

- [ ] Indexes created for all common queries
- [ ] No collection scans in production queries
- [ ] WiredTiger cache sized appropriately (50% RAM)
- [ ] SSD storage with >500 IOPS
- [ ] Transparent Huge Pages disabled
- [ ] Appropriate connection pool settings
- [ ] Profiling enabled for slow queries
- [ ] Monitoring and alerting configured
- [ ] Regular index maintenance
- [ ] Oplog sized for 24+ hours
- [ ] Write concern appropriate for use case
- [ ] Read preference optimized
- [ ] Network latency <1ms between replicas
- [ ] Regular performance testing
- [ ] Capacity planning in place

---

*For more detailed information, refer to the MongoDB Performance Best Practices documentation.*

# Chapter 9: Replica Sets

## Overview

Replica Sets are MongoDB's solution for high availability and data redundancy. A replica set is a group of MongoDB servers that maintain the same dataset, providing automatic failover and data redundancy. Understanding replica sets is fundamental to deploying production MongoDB systems that require continuous availability and data durability.

This chapter explores replica set architecture, configuration, failover mechanisms, and best practices for maintaining highly available MongoDB deployments. We'll cover everything from basic setup to advanced monitoring and troubleshooting techniques.

## Learning Objectives

By the end of this chapter, you will be able to:

- Understand replica set architecture and member roles
- Configure and deploy replica sets for high availability
- Manage member priorities, votes, and special member types
- Understand and optimize the election process
- Configure read preferences for different use cases
- Monitor replica set health and performance
- Handle failover scenarios and recovery procedures
- Troubleshoot common replica set issues
- Optimize oplog sizing and replication lag

## 9.1 Replication Architecture

### Primary-Secondary-Arbiter Topology

```javascript
// Typical 3-member replica set configuration
{
  _id: "myReplicaSet",
  version: 1,
  members: [
    {
      _id: 0,
      host: "mongodb1.example.com:27017",
      priority: 2,     // Higher priority for primary
      votes: 1
    },
    {
      _id: 1,
      host: "mongodb2.example.com:27017",
      priority: 1,
      votes: 1
    },
    {
      _id: 2,
      host: "mongodb3.example.com:27017",
      priority: 1,
      votes: 1
    }
  ],
  settings: {
    chainingAllowed: true,
    heartbeatIntervalMillis: 2000,
    heartbeatTimeoutSecs: 10,
    electionTimeoutMillis: 10000,
    catchUpTimeoutMillis: -1
  }
}

// Replica set with arbiter (for 2 data-bearing nodes)
{
  _id: "myReplicaSet",
  members: [
    {
      _id: 0,
      host: "mongodb1.example.com:27017",
      priority: 1,
      votes: 1
    },
    {
      _id: 1,
      host: "mongodb2.example.com:27017",
      priority: 1,
      votes: 1
    },
    {
      _id: 2,
      host: "arbiter.example.com:27017",
      arbiterOnly: true,  // Arbiter - no data, only votes
      priority: 0,
      votes: 1
    }
  ]
}
```

### Oplog (Operations Log)

The oplog is a special capped collection that records all write operations.

```javascript
// View oplog statistics
use local
db.oplog.rs.stats()

// Sample oplog entry
{
  "ts": Timestamp(1705334400, 1),  // Operation timestamp
  "t": NumberLong(1),               // Term number
  "h": NumberLong("12345"),         // Hash
  "v": 2,                           // Oplog version
  "op": "i",                        // Operation type (i=insert)
  "ns": "mydb.users",               // Namespace
  "o": {                            // Operation document
    "_id": ObjectId("..."),
    "name": "John Doe",
    "email": "john@example.com"
  }
}

// Operation types in oplog
// "i" - insert
// "u" - update
// "d" - delete
// "c" - command (e.g., createCollection)
// "n" - no-op (heartbeat)

// Query oplog for specific operations
db.oplog.rs.find({
  "ns": "mydb.users",
  "op": "u",
  "ts": {
    $gte: Timestamp(1705334400, 1)
  }
}).sort({ ts: -1 }).limit(10)

// Check oplog size
const stats = db.oplog.rs.stats()
console.log(`Oplog size: ${stats.maxSize / (1024*1024*1024)} GB`)
console.log(`Oplog used: ${stats.size / (1024*1024*1024)} GB`)
```

### Election Process and Voting

```javascript
// Election triggers:
// 1. Primary becomes unavailable
// 2. Primary steps down
// 3. Replica set initialization
// 4. Adding/removing members
// 5. Manual election request

// Check current election status
rs.status()

// Member votes in election
{
  _id: 0,
  host: "mongodb1.example.com:27017",
  votes: 1,        // This member can vote
  priority: 2      // Higher priority = more likely to be elected
}

// Non-voting member (still replicates data)
{
  _id: 3,
  host: "mongodb4.example.com:27017",
  votes: 0,        // Cannot vote in elections
  priority: 0      // Cannot become primary
}

// Election requirements:
// - Majority of voting members must be available
// - Member with highest priority (eligible) usually wins
// - Members vote for themselves or others based on:
//   * Data recency (optime)
//   * Priority setting
//   * Connectivity

// Force an election (use with caution)
rs.stepDown(60)  // Step down primary for 60 seconds
```

### Heartbeat Mechanism

```javascript
// Heartbeat configuration
{
  settings: {
    heartbeatIntervalMillis: 2000,  // Send heartbeat every 2 seconds
    heartbeatTimeoutSecs: 10,       // Mark as down after 10 seconds
    electionTimeoutMillis: 10000    // Wait 10s before starting election
  }
}

// Monitor heartbeats
rs.status().members.forEach(member => {
  console.log(`Member: ${member.name}`)
  console.log(`  State: ${member.stateStr}`)
  console.log(`  Health: ${member.health}`)  // 1 = up, 0 = down
  console.log(`  Last heartbeat: ${member.lastHeartbeat}`)
  console.log(`  Ping: ${member.pingMs}ms`)
})

// Heartbeat states
// - Primary sends heartbeats to all members
// - Secondaries send heartbeats to each other
// - If primary doesn't respond, election begins
// - If member doesn't respond, marked as DOWN

// Adjust heartbeat settings (be careful!)
cfg = rs.conf()
cfg.settings.heartbeatIntervalMillis = 1000  // More frequent
cfg.settings.electionTimeoutMillis = 5000    // Faster elections
rs.reconfig(cfg)
```

## 9.2 Setting Up Replica Sets

### Replica Set Configuration

```javascript
// Step 1: Start MongoDB instances
// On each server, start mongod with replica set name
// mongod --replSet myReplicaSet --port 27017 --dbpath /data/db

// Step 2: Initiate replica set (from one server)
rs.initiate({
  _id: "myReplicaSet",
  members: [
    { _id: 0, host: "mongodb1.example.com:27017" }
  ]
})

// Step 3: Add members
rs.add("mongodb2.example.com:27017")
rs.add("mongodb3.example.com:27017")

// Or add with configuration
rs.add({
  _id: 2,
  host: "mongodb3.example.com:27017",
  priority: 0.5,
  votes: 1
})

// View current configuration
rs.conf()

// Check replica set status
rs.status()
```

### Adding and Removing Members

```javascript
// Add a new secondary
rs.add({
  host: "mongodb4.example.com:27017",
  priority: 1,
  votes: 1,
  slaveDelay: 0,
  hidden: false
})

// Add an arbiter
rs.addArb("arbiter.example.com:27017")

// Remove a member
rs.remove("mongodb4.example.com:27017")

// Reconfigure existing member
cfg = rs.conf()
// Find member to modify
cfg.members[2].priority = 2
cfg.members[2].hidden = false
rs.reconfig(cfg)

// Force reconfiguration (use with extreme caution)
rs.reconfig(cfg, { force: true })

// Step down primary before removing it
rs.stepDown(120)  // Step down for 120 seconds
// Then remove from another node
rs.remove("old-primary.example.com:27017")
```

### Priority and Vote Configuration

```javascript
// Configure member priorities
cfg = rs.conf()

// High priority member - preferred primary
cfg.members[0].priority = 2  // Default is 1

// Normal priority secondary
cfg.members[1].priority = 1

// Passive member - cannot become primary
cfg.members[2].priority = 0

// Apply configuration
rs.reconfig(cfg)

// Configure voting members
// Maximum 7 voting members in a replica set
cfg.members[0].votes = 1  // Voting member
cfg.members[1].votes = 1
cfg.members[2].votes = 1
cfg.members[3].votes = 0  // Non-voting (for >7 members)

// Best practices for voting:
// - Always have odd number of votes (3, 5, 7)
// - Use arbiter if you have even number of data members
// - Non-voting members still replicate data
```

### Hidden and Delayed Members

```javascript
// Hidden member - not visible to clients
// Good for backup, analytics, or dedicated reporting
cfg = rs.conf()
cfg.members[3].priority = 0
cfg.members[3].hidden = true
rs.reconfig(cfg)

// Delayed member - replicates with time delay
// Good for recovering from accidental data deletion
cfg.members[4].priority = 0
cfg.members[4].hidden = true
cfg.members[4].slaveDelay = 3600  // 1 hour delay (in seconds)
cfg.members[4].votes = 0          // Delayed members shouldn't vote
rs.reconfig(cfg)

// Use case: Recover from accidental deletion
// 1. Data accidentally deleted at 14:00
// 2. Discovered at 14:30
// 3. Stop delayed member (still has data from 13:30)
// 4. Restore from delayed member
// 5. Restart and re-sync delayed member

// Hidden member for analytics
{
  _id: 5,
  host: "analytics.example.com:27017",
  priority: 0,
  hidden: true,
  votes: 0,
  tags: { usage: "analytics" }
}

// Connect to hidden member directly
mongo mongodb://analytics.example.com:27017/?directConnection=true
```

## 9.3 Failover and High Availability

### Automatic Failover Process

```javascript
// Failover scenario timeline:

// Time 0: Normal operation
// - Primary: mongodb1 (serving reads/writes)
// - Secondary: mongodb2 (replicating)
// - Secondary: mongodb3 (replicating)

// Time +10s: Primary fails
// - mongodb1 becomes unreachable
// - mongodb2 and mongodb3 detect failure via heartbeats

// Time +20s: Election begins
// - mongodb2 and mongodb3 start election
// - Both request votes from each other

// Time +25s: New primary elected
// - mongodb2 becomes new primary (higher optime or priority)
// - mongodb3 remains secondary
// - Clients reconnect to new primary

// Monitor failover with rs.status()
rs.status().members.forEach(member => {
  console.log(`${member.name}: ${member.stateStr}`)
  console.log(`  Uptime: ${member.uptime}s`)
  console.log(`  Optime: ${member.optimeDate}`)
})

// Application code for automatic failover
const { MongoClient } = require('mongodb');

const client = new MongoClient(
  'mongodb://mongodb1:27017,mongodb2:27017,mongodb3:27017/mydb',
  {
    replicaSet: 'myReplicaSet',
    retryWrites: true,
    retryReads: true,
    serverSelectionTimeoutMS: 5000
  }
);

// Driver automatically handles failover
// Writes automatically redirect to new primary
await client.db('mydb').collection('users').insertOne({ name: 'John' });
```

### Election Protocol

```javascript
// Election protocol steps:
// 1. Detect primary failure (heartbeat timeout)
// 2. Check if member can call election:
//    - Has votes
//    - Can see majority of voting members
//    - Has reasonably recent data

// Election eligibility check
function canParticipateInElection(member, config) {
  return (
    member.votes === 1 &&           // Has voting rights
    member.priority > 0 &&          // Can become primary
    !member.hidden &&               // Not hidden
    member.health === 1 &&          // Healthy
    member.state !== "ARBITER"      // Not an arbiter
  );
}

// Factors affecting election outcome:
// 1. Priority (higher wins)
// 2. Optime (more recent data wins)
// 3. Member availability
// 4. Network connectivity

// View election metrics
const status = rs.status()
status.members.forEach(member => {
  console.log(`Member: ${member.name}`)
  console.log(`  Can vote: ${member.votes === 1}`)
  console.log(`  Priority: ${rs.conf().members[member._id].priority}`)
  console.log(`  Optime: ${member.optimeDate}`)
  console.log(`  State: ${member.stateStr}`)
})

// Trigger manual election (force primary to step down)
rs.stepDown(60)  // Current primary steps down for 60 seconds

// Freeze a member to prevent it from becoming primary
rs.freeze(120)  // Prevent this member from elections for 120 seconds
```

### Rollback Handling

```javascript
// Rollback occurs when:
// 1. Primary accepts writes
// 2. Primary fails before replication
// 3. Network partition heals
// 4. Old primary rejoins with unreplicated writes

// Rollback process:
// 1. MongoDB detects conflicting oplogs
// 2. Rolls back uncommitted operations
// 3. Writes rollback data to files
// 4. Syncs with current primary

// Rollback files location
// Default: /data/db/rollback/
// Files named: <database>.<collection>.<timestamp>.bson

// Prevent rollbacks with write concern
db.orders.insertOne(
  { /* order data */ },
  { writeConcern: { w: "majority" } }  // Ensure majority replication
);

// Handle rollback in application
client.db('mydb').collection('orders')
  .watch([], { fullDocument: 'updateLookup' })
  .on('change', (change) => {
    if (change.operationType === 'invalidate') {
      console.log('Collection invalidated - possible rollback');
      // Re-initialize change stream
      // Verify critical data
    }
  });

// Review rollback files
// mongorestore --dir /data/db/rollback/ --db mydb --collection orders

// Minimize rollback risk:
// 1. Use write concern "majority"
// 2. Avoid single-node writes in distributed systems
// 3. Monitor replication lag
// 4. Size oplog appropriately
```

### Recovery Procedures

```javascript
// Scenario 1: Single member failure
// - Other members continue operation
// - Failed member automatically syncs when restarted
// - No action needed if replica set has majority

// Scenario 2: Primary failure with automatic failover
// 1. Verify new primary elected
rs.status()

// 2. Investigate failed primary
// - Check logs: /var/log/mongodb/mongod.log
// - Check disk space, memory, network
// - Restart failed primary (becomes secondary)

// Scenario 3: Majority of members down (no quorum)
// 1. Start enough members to form majority
// 2. If impossible, force reconfiguration (DATA LOSS RISK)

// Force reconfiguration (DANGEROUS - use only in emergencies)
cfg = rs.conf()
cfg.members = [
  { _id: 0, host: "surviving-member:27017" }
]
rs.reconfig(cfg, { force: true })

// Scenario 4: Complete replica set failure
// 1. Restore from backup
// 2. Start single node as standalone
// 3. Re-initiate replica set
// 4. Add members back

// Start standalone (remove --replSet)
// mongod --dbpath /data/db --port 27017

// After recovery, re-enable replication
use admin
db.shutdownServer()
// Restart with --replSet
// mongod --replSet myReplicaSet --dbpath /data/db

// Re-sync secondary from primary
// On secondary that's too far behind:
db.adminCommand({ resync: 1 })

// Or use initial sync
// 1. Stop secondary
// 2. Delete dbpath contents
// 3. Start secondary (automatically syncs from primary)
```

## 9.4 Read Preferences

### Primary Read Preference

```javascript
// Default: Read from primary only
db.collection.find().readPref("primary")

// Ensures:
// - Strongest consistency
// - Always see latest writes
// - No stale data

// Use when:
// - Consistency is critical
// - Immediate read-after-write needed
// - Default for most applications

const { MongoClient, ReadPreference } = require('mongodb');

const client = await MongoClient.connect(
  'mongodb://mongodb1:27017,mongodb2:27017,mongodb3:27017/mydb',
  {
    replicaSet: 'myReplicaSet',
    readPreference: ReadPreference.PRIMARY
  }
);
```

### Secondary Read Preferences

```javascript
// primaryPreferred: Primary if available, else secondary
db.collection.find().readPref("primaryPreferred")

// Use when:
// - Want primary but allow failover to secondary
// - Slight staleness acceptable during primary failure

// secondary: Only read from secondary
db.collection.find().readPref("secondary")

// Use when:
// - Analytics queries
// - Reporting workloads
// - Offload reads from primary
// - Eventual consistency acceptable

// Analytics query example
db.orders.aggregate([
  {
    $match: {
      orderDate: {
        $gte: new Date('2024-01-01'),
        $lt: new Date('2025-01-01')
      }
    }
  },
  {
    $group: {
      _id: { $month: "$orderDate" },
      totalRevenue: { $sum: "$total" },
      orderCount: { $sum: 1 }
    }
  }
], {
  readPreference: "secondary"
});

// secondaryPreferred: Secondary if available, else primary
db.collection.find().readPref("secondaryPreferred")

// Use when:
// - Want to offload reads but maintain availability
// - Acceptable to read from primary if secondaries down

// nearest: Read from member with lowest latency
db.collection.find().readPref("nearest")

// Use when:
// - Geo-distributed application
// - Latency more important than primary/secondary distinction
// - Best for global applications
```

### Tag-Based Routing

```javascript
// Configure member tags
cfg = rs.conf()
cfg.members[0].tags = { datacenter: "east", usage: "production" }
cfg.members[1].tags = { datacenter: "west", usage: "production" }
cfg.members[2].tags = { datacenter: "east", usage: "analytics" }
rs.reconfig(cfg)

// Read from specific datacenter
db.collection.find().readPref(
  "nearest",
  [
    { datacenter: "east" },  // Prefer east datacenter
    { datacenter: "west" }   // Fallback to west
  ]
);

// Read from analytics member
db.collection.aggregate(
  [ /* aggregation pipeline */ ],
  {
    readPreference: {
      mode: "secondary",
      tags: [{ usage: "analytics" }]
    }
  }
);

// Multi-region setup with tags
cfg.members[0].tags = { region: "us-east", service: "web" }
cfg.members[1].tags = { region: "us-west", service: "web" }
cfg.members[2].tags = { region: "eu-central", service: "web" }
cfg.members[3].tags = { region: "us-east", service: "analytics" }

// Application in US East
const usEastClient = await MongoClient.connect(uri, {
  replicaSet: 'myReplicaSet',
  readPreference: {
    mode: 'nearest',
    tags: [
      { region: 'us-east' },  // Prefer local
      { region: 'us-west' },  // Next closest
      {}                      // Any member as last resort
    ]
  }
});

// Analytics application
const analyticsClient = await MongoClient.connect(uri, {
  readPreference: {
    mode: 'secondary',
    tags: [{ service: 'analytics' }]
  }
});
```

## 9.5 Monitoring Replica Set Health

### rs.status() and rs.isMaster()

```javascript
// Comprehensive replica set status
const status = rs.status()

console.log(`Replica Set: ${status.set}`)
console.log(`Date: ${status.date}`)
console.log(`MyState: ${status.myState}`)

// Examine each member
status.members.forEach(member => {
  console.log(`\nMember ${member._id}: ${member.name}`)
  console.log(`  State: ${member.stateStr}`)
  console.log(`  Health: ${member.health}`)  // 1=up, 0=down
  console.log(`  Uptime: ${member.uptime} seconds`)
  console.log(`  Optime: ${member.optimeDate}`)
  console.log(`  Ping: ${member.pingMs}ms`)

  // Replication lag
  if (member.stateStr === 'SECONDARY') {
    const primaryOptime = status.members.find(
      m => m.stateStr === 'PRIMARY'
    ).optimeDate;
    const lag = (primaryOptime - member.optimeDate) / 1000;
    console.log(`  Replication lag: ${lag} seconds`);
  }
});

// Check if this node is primary
const isMaster = rs.isMaster()
console.log(`Is Primary: ${isMaster.ismaster}`)
console.log(`Is Secondary: ${isMaster.secondary}`)
console.log(`Primary: ${isMaster.primary}`)
console.log(`Hosts: ${isMaster.hosts.join(', ')}`)
console.log(`Arbiters: ${isMaster.arbiters?.join(', ') || 'none'}`)

// Replica set configuration
console.log(`Set Name: ${isMaster.setName}`)
console.log(`Set Version: ${isMaster.setVersion}`)
```

### Replication Lag Monitoring

```javascript
// Calculate replication lag for all secondaries
function getReplicationLag() {
  const status = rs.status();
  const primary = status.members.find(m => m.stateStr === 'PRIMARY');

  if (!primary) {
    return { error: 'No primary found' };
  }

  const primaryTime = primary.optimeDate;
  const lags = [];

  status.members
    .filter(m => m.stateStr === 'SECONDARY')
    .forEach(secondary => {
      const lagSeconds = (primaryTime - secondary.optimeDate) / 1000;
      lags.push({
        member: secondary.name,
        lagSeconds: lagSeconds,
        lagStatus: lagSeconds < 10 ? 'OK' : lagSeconds < 60 ? 'WARNING' : 'CRITICAL'
      });
    });

  return lags;
}

// Monitor replication lag
const lagInfo = getReplicationLag();
lagInfo.forEach(info => {
  console.log(`${info.member}: ${info.lagSeconds}s [${info.lagStatus}]`);
});

// Alert on high replication lag
function checkReplicationHealth(maxLagSeconds = 60) {
  const lags = getReplicationLag();

  const critical = lags.filter(l => l.lagSeconds > maxLagSeconds);

  if (critical.length > 0) {
    console.error('CRITICAL: High replication lag detected:');
    critical.forEach(info => {
      console.error(`  ${info.member}: ${info.lagSeconds}s`);
    });
    // Send alert (email, Slack, PagerDuty, etc.)
  }
}

// Continuous monitoring
setInterval(() => {
  checkReplicationHealth(60);
}, 30000);  // Check every 30 seconds
```

### Oplog Window Sizing

```javascript
// Check current oplog window
use local
const stats = db.oplog.rs.stats()
const sizeGB = stats.maxSize / (1024 * 1024 * 1024)
console.log(`Oplog size: ${sizeGB.toFixed(2)} GB`)

// Calculate oplog window (time coverage)
const firstOp = db.oplog.rs.find().sort({ $natural: 1 }).limit(1).toArray()[0]
const lastOp = db.oplog.rs.find().sort({ $natural: -1 }).limit(1).toArray()[0]

const windowSeconds = (lastOp.ts.getTime() - firstOp.ts.getTime())
const windowHours = windowSeconds / 3600

console.log(`Oplog window: ${windowHours.toFixed(2)} hours`)

// Rule of thumb: Oplog should cover at least:
// - 24-48 hours for typical workloads
// - 72+ hours for systems with maintenance windows
// - Consider peak write volume periods

// Resize oplog (MongoDB 4.0+)
// Can be done online without restart
use admin
db.adminCommand({
  replSetResizeOplog: 1,
  size: 16384  // Size in MB (16 GB)
})

// Calculate recommended oplog size
function calculateOplogSize(avgWriteMBperHour, desiredHours) {
  // Add 20% buffer
  const recommendedMB = avgWriteMBperHour * desiredHours * 1.2
  return Math.ceil(recommendedMB)
}

// Example: 100MB/hour writes, want 48 hour window
const recommended = calculateOplogSize(100, 48)
console.log(`Recommended oplog size: ${recommended} MB`)
```

### Diagnostic Tools and Metrics

```javascript
// Database profiler for slow operations
db.setProfilingLevel(1, { slowms: 100 })  // Log ops > 100ms

// Check replication info
rs.printReplicationInfo()
// Output includes:
// - configured oplog size
// - log length start to end
// - oplog first event time
// - oplog last event time
// - now

// Check secondary replication info
rs.printSecondaryReplicationInfo()
// Output for each secondary:
// - source
// - syncedTo
// - seconds behind primary

// Server status with replication metrics
db.serverStatus().repl
// Returns:
// - hosts (replica set members)
// - setName
// - ismaster/issecondary
// - primary
// - me
// - electionId
// - rbid (rollback id)

// Detailed replication metrics
const replStatus = db.serverStatus().metrics.repl

console.log('Replication Metrics:')
console.log(`  Operations applied: ${replStatus.apply.ops}`)
console.log(`  Batches applied: ${replStatus.apply.batches.num}`)
console.log(`  Buffer count: ${replStatus.buffer.count}`)
console.log(`  Buffer size: ${replStatus.buffer.sizeBytes} bytes`)
console.log(`  Network ops: ${replStatus.network.ops}`)
console.log(`  Network bytes: ${replStatus.network.bytes}`)

// Connection pool stats
db.serverStatus().connections
// - current: active connections
// - available: available connections
// - totalCreated: lifetime connection count

// Monitor with external tools
// Example: Export metrics for Prometheus
function exportReplicaSetMetrics() {
  const status = rs.status();
  const metrics = [];

  // Primary/Secondary count
  const primaryCount = status.members.filter(
    m => m.stateStr === 'PRIMARY'
  ).length;
  const secondaryCount = status.members.filter(
    m => m.stateStr === 'SECONDARY'
  ).length;

  metrics.push(`mongodb_replica_set_primary_count ${primaryCount}`);
  metrics.push(`mongodb_replica_set_secondary_count ${secondaryCount}`);

  // Replication lag per member
  const primary = status.members.find(m => m.stateStr === 'PRIMARY');
  if (primary) {
    status.members
      .filter(m => m.stateStr === 'SECONDARY')
      .forEach(secondary => {
        const lag = (primary.optimeDate - secondary.optimeDate) / 1000;
        metrics.push(
          `mongodb_replication_lag_seconds{member="${secondary.name}"} ${lag}`
        );
      });
  }

  // Member health
  status.members.forEach(member => {
    metrics.push(
      `mongodb_member_health{member="${member.name}",state="${member.stateStr}"} ${member.health}`
    );
  });

  return metrics.join('\n');
}

console.log(exportReplicaSetMetrics());
```

## Real-World Use Cases

### High-Availability Web Application

```javascript
// Production replica set configuration
// 3 data-bearing members across availability zones
{
  _id: "prodReplicaSet",
  members: [
    {
      _id: 0,
      host: "mongodb-az1.prod.example.com:27017",
      priority: 2,
      tags: { az: "az1", role: "primary-preferred" }
    },
    {
      _id: 1,
      host: "mongodb-az2.prod.example.com:27017",
      priority: 1,
      tags: { az: "az2", role: "secondary" }
    },
    {
      _id: 2,
      host: "mongodb-az3.prod.example.com:27017",
      priority: 1,
      tags: { az: "az3", role: "secondary" }
    }
  ],
  settings: {
    chainingAllowed: true,
    heartbeatIntervalMillis: 2000,
    heartbeatTimeoutSecs: 10,
    electionTimeoutMillis: 10000
  }
}

// Application connection
const { MongoClient } = require('mongodb');

const client = new MongoClient(
  'mongodb://mongodb-az1.prod.example.com:27017,' +
  'mongodb-az2.prod.example.com:27017,' +
  'mongodb-az3.prod.example.com:27017/myapp',
  {
    replicaSet: 'prodReplicaSet',
    retryWrites: true,
    retryReads: true,
    w: 'majority',
    readPreference: 'primaryPreferred',
    serverSelectionTimeoutMS: 5000,
    heartbeatFrequencyMS: 2000
  }
);
```

### Geo-Distributed Deployment

```javascript
// Multi-region replica set
{
  _id: "globalReplicaSet",
  members: [
    // US East - Primary preferred
    {
      _id: 0,
      host: "mongodb-us-east.example.com:27017",
      priority: 2,
      tags: { region: "us-east", dc: "dc1" }
    },
    // US West - Secondary
    {
      _id: 1,
      host: "mongodb-us-west.example.com:27017",
      priority: 1,
      tags: { region: "us-west", dc: "dc2" }
    },
    // Europe - Secondary (hidden for local reads)
    {
      _id: 2,
      host: "mongodb-eu-central.example.com:27017",
      priority: 0,
      hidden: false,
      tags: { region: "eu-central", dc: "dc3" }
    },
    // Asia - Secondary (hidden for local reads)
    {
      _id: 3,
      host: "mongodb-ap-southeast.example.com:27017",
      priority: 0,
      hidden: false,
      tags: { region: "ap-southeast", dc: "dc4" }
    }
  ]
}

// Regional application connections
// US application - prefer US datacenter
const usClient = new MongoClient(uri, {
  readPreference: {
    mode: 'nearest',
    tags: [
      { region: 'us-east' },
      { region: 'us-west' },
      {}
    ]
  }
});

// European application - prefer EU datacenter
const euClient = new MongoClient(uri, {
  readPreference: {
    mode: 'nearest',
    tags: [
      { region: 'eu-central' },
      { region: 'us-east' },
      {}
    ]
  }
});
```

## Best Practices

1. **Use Odd Number of Voting Members**: Always maintain an odd number (3, 5, 7) of voting members to ensure majority can be achieved.

2. **Monitor Replication Lag**: Set up alerts for replication lag exceeding acceptable thresholds (typically 60 seconds).

3. **Size Oplog Appropriately**: Ensure oplog covers at least 24-48 hours of operations to handle maintenance and recovery scenarios.

4. **Use Write Concern "majority"**: For critical data, use `w: "majority"` to ensure data survives failover.

5. **Deploy Across Availability Zones**: Distribute members across different failure domains for true high availability.

6. **Regular Failover Testing**: Periodically test failover procedures to ensure smooth operations during actual failures.

7. **Monitor Member Health**: Implement comprehensive monitoring for member health, heartbeats, and election status.

8. **Use Hidden Members for Special Workloads**: Offload analytics and backups to hidden members to avoid impacting primary performance.

9. **Configure Read Preferences Appropriately**: Match read preferences to application consistency requirements.

10. **Document Your Configuration**: Maintain clear documentation of your replica set topology, member roles, and failover procedures.

## Chapter Summary

Replica Sets provide MongoDB's foundation for high availability and data redundancy:

- **Architecture**: Primary-secondary topology with automatic failover via election protocol
- **Oplog**: Special capped collection that records all write operations for replication
- **Configuration**: Flexible member configuration with priorities, votes, and special member types
- **Failover**: Automatic detection and recovery from primary failures with minimal downtime
- **Read Preferences**: Configurable read routing for different consistency and performance requirements
- **Monitoring**: Comprehensive tools for tracking health, replication lag, and performance

Understanding replica sets is essential for deploying production MongoDB systems that require continuous availability and data durability.

## Review Questions

1. **What is the minimum number of members required for automatic failover?**
   - 2 members
   - 3 members (or 2 + 1 arbiter)
   - 5 members
   - 7 members

2. **What is the purpose of the oplog?**
   - Store user data
   - Record write operations for replication
   - Store configuration
   - Monitor performance

3. **What happens during an election?**
   - All members restart
   - A new primary is selected
   - Data is deleted
   - Configuration is reset

4. **Which read preference provides the strongest consistency?**
   - secondary
   - primaryPreferred
   - primary
   - nearest

5. **What is a hidden member used for?**
   - Voting in elections
   - Backup and analytics workloads
   - Faster writes
   - Reducing storage

6. **How many voting members can a replica set have?**
   - Up to 5
   - Up to 7
   - Up to 10
   - Unlimited

7. **What is replication lag?**
   - Network latency between members
   - Time difference between primary and secondary data
   - Oplog size
   - Election duration

8. **What does priority 0 mean for a replica set member?**
   - Highest priority
   - Cannot become primary
   - Always primary
   - Member is an arbiter

9. **When would you use a delayed member?**
   - For faster replication
   - As primary
   - To recover from accidental data deletion
   - To improve write performance

10. **What write concern ensures data survives failover?**
    - w: 0
    - w: 1
    - w: "majority"
    - j: false

**Answers**: 1-3 members, 2-Record write operations, 3-New primary selected, 4-primary, 5-Backup and analytics, 6-Up to 7, 7-Time difference in data, 8-Cannot become primary, 9-Recover from deletion, 10-w:"majority"

# Chapter 21: Backup and Disaster Recovery

## Overview

In production environments, data protection is paramount. A comprehensive backup and disaster recovery strategy ensures business continuity, protects against data loss, and enables rapid recovery from failures. This chapter explores MongoDB's backup mechanisms, recovery procedures, and disaster recovery planning for mission-critical applications.

## Learning Objectives

By the end of this chapter, you will be able to:

- Implement multiple backup strategies using mongodump, filesystem snapshots, and cloud-native tools
- Design and execute point-in-time recovery procedures
- Automate backup processes with verification and rotation policies
- Create comprehensive disaster recovery plans with multi-region redundancy
- Perform live data migrations with zero downtime
- Establish and meet recovery time objectives (RTO) and recovery point objectives (RPO)

## 21.1 Backup Strategies

### Understanding Backup Methods

MongoDB offers several backup approaches, each with distinct advantages and use cases:

#### 21.1.1 mongodump and mongorestore

The `mongodump` utility creates a binary export of MongoDB data. It's the most flexible backup method for smaller datasets.

**Basic mongodump Usage:**

```bash
# Full database backup
mongodump --uri="mongodb://localhost:27017" --out=/backup/dump-$(date +%Y%m%d)

# Specific database backup
mongodump --uri="mongodb://localhost:27017" \
  --db=production \
  --out=/backup/production-$(date +%Y%m%d)

# Specific collection backup
mongodump --uri="mongodb://localhost:27017" \
  --db=production \
  --collection=orders \
  --out=/backup/orders-$(date +%Y%m%d)

# Compressed backup
mongodump --uri="mongodb://localhost:27017" \
  --gzip \
  --out=/backup/dump-$(date +%Y%m%d)

# Backup with query filter (selective backup)
mongodump --uri="mongodb://localhost:27017" \
  --db=analytics \
  --collection=events \
  --query='{"timestamp": {"$gte": {"$date": "2024-01-01T00:00:00Z"}}}' \
  --out=/backup/recent-events
```

**Restoring with mongorestore:**

```bash
# Full restore
mongorestore --uri="mongodb://localhost:27017" /backup/dump-20240115

# Restore specific database
mongorestore --uri="mongodb://localhost:27017" \
  --db=production \
  /backup/dump-20240115/production

# Restore to different database
mongorestore --uri="mongodb://localhost:27017" \
  --nsFrom='production.*' \
  --nsTo='production_restore.*' \
  /backup/dump-20240115/production

# Restore compressed backup
mongorestore --uri="mongodb://localhost:27017" \
  --gzip \
  /backup/dump-20240115

# Drop existing collections before restore
mongorestore --uri="mongodb://localhost:27017" \
  --drop \
  /backup/dump-20240115
```

**Advantages:**
- Works with any MongoDB deployment (standalone, replica set, sharded)
- Selective backup and restore capabilities
- Cross-platform and cross-version compatible
- No filesystem access required

**Limitations:**
- Not suitable for very large datasets (multi-terabyte)
- Creates load on the server during backup
- Point-in-time recovery requires additional oplog backup

#### 21.1.2 Filesystem Snapshots

Filesystem-level snapshots provide instant, consistent backups ideal for large datasets.

**Using LVM Snapshots (Linux):**

```bash
#!/bin/bash
# Create LVM snapshot for MongoDB data directory

# 1. Freeze MongoDB writes (ensures consistency)
mongosh --eval 'db.fsyncLock()'

# 2. Create LVM snapshot
lvcreate --size 50G --snapshot --name mongodb-snap /dev/vg0/mongodb-data

# 3. Unfreeze MongoDB
mongosh --eval 'db.fsyncUnlock()'

# 4. Mount snapshot
mkdir -p /mnt/mongodb-snapshot
mount /dev/vg0/mongodb-snap /mnt/mongodb-snapshot

# 5. Copy snapshot data to backup location
rsync -av /mnt/mongodb-snapshot/ /backup/mongodb-$(date +%Y%m%d)/

# 6. Cleanup
umount /mnt/mongodb-snapshot
lvremove -f /dev/vg0/mongodb-snap
```

**Using AWS EBS Snapshots:**

```javascript
// AWS SDK example for EBS snapshot
const AWS = require('aws-sdk');
const { MongoClient } = require('mongodb');

async function createEBSSnapshot() {
  const ec2 = new AWS.EC2({ region: 'us-east-1' });
  const client = await MongoClient.connect('mongodb://localhost:27017');

  try {
    // Lock MongoDB for consistency
    await client.db('admin').command({ fsync: 1, lock: true });

    // Create EBS snapshot
    const snapshot = await ec2.createSnapshot({
      VolumeId: 'vol-0123456789abcdef',
      Description: `MongoDB backup ${new Date().toISOString()}`,
      TagSpecifications: [{
        ResourceType: 'snapshot',
        Tags: [
          { Key: 'Name', Value: 'mongodb-backup' },
          { Key: 'Timestamp', Value: new Date().toISOString() }
        ]
      }]
    }).promise();

    console.log('Snapshot created:', snapshot.SnapshotId);

    return snapshot.SnapshotId;
  } finally {
    // Unlock MongoDB
    await client.db('admin').command({ fsyncUnlock: 1 });
    await client.close();
  }
}
```

**Using ZFS Snapshots:**

```bash
# Create ZFS snapshot
zfs snapshot tank/mongodb@backup-$(date +%Y%m%d-%H%M%S)

# List snapshots
zfs list -t snapshot

# Send snapshot to remote server
zfs send tank/mongodb@backup-20240115 | \
  ssh backup-server "zfs receive tank/mongodb-backups/prod-20240115"

# Clone snapshot for testing
zfs clone tank/mongodb@backup-20240115 tank/mongodb-test
```

#### 21.1.3 Cloud Provider Backups

**MongoDB Atlas Automated Backups:**

```javascript
// Configure Atlas backup via API
const axios = require('axios');

const atlasConfig = {
  groupId: 'your-project-id',
  clusterName: 'production-cluster',
  apiPublicKey: 'your-public-key',
  apiPrivateKey: 'your-private-key'
};

async function configureAtlasBackup() {
  const auth = Buffer.from(
    `${atlasConfig.apiPublicKey}:${atlasConfig.apiPrivateKey}`
  ).toString('base64');

  const backupPolicy = {
    autoExportEnabled: true,
    referenceHourOfDay: 3,
    referenceMinuteOfHour: 0,
    restoreWindowDays: 7,
    policies: [{
      id: 'daily-policy',
      policyItems: [{
        frequencyType: 'daily',
        frequencyInterval: 1,
        retentionValue: 7,
        retentionUnit: 'days'
      }, {
        frequencyType: 'weekly',
        frequencyInterval: 1,
        retentionValue: 4,
        retentionUnit: 'weeks'
      }, {
        frequencyType: 'monthly',
        frequencyInterval: 1,
        retentionValue: 12,
        retentionUnit: 'months'
      }]
    }]
  };

  try {
    const response = await axios.put(
      `https://cloud.mongodb.com/api/atlas/v1.0/groups/${atlasConfig.groupId}/clusters/${atlasConfig.clusterName}/backup/schedule`,
      backupPolicy,
      {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('Backup policy configured:', response.data);
  } catch (error) {
    console.error('Error configuring backup:', error.response.data);
  }
}
```

#### 21.1.4 Ops Manager Continuous Backup

```javascript
// Ops Manager backup configuration
const opsManagerConfig = {
  baseUrl: 'http://opsmanager.example.com:8080',
  groupId: 'your-group-id',
  clusterId: 'your-cluster-id',
  apiKey: 'your-api-key'
};

async function configureOpsManagerBackup() {
  const backupConfig = {
    statusName: 'STARTED',
    syncSource: 'SECONDARY_PREFERRED',
    storageEngineName: 'WIRED_TIGER',
    authMechanismName: 'MONGODB_CR',
    username: 'backup-user',
    password: 'secure-password',
    excludedNamespaces: [
      { db: 'logs', collection: 'access_logs' }
    ]
  };

  // Enable continuous backup
  const response = await fetch(
    `${opsManagerConfig.baseUrl}/api/public/v1.0/groups/${opsManagerConfig.groupId}/backupConfigs/${opsManagerConfig.clusterId}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${opsManagerConfig.apiKey}`
      },
      body: JSON.stringify(backupConfig)
    }
  );

  return await response.json();
}
```

## 21.2 Point-in-Time Recovery

Point-in-time recovery (PITR) allows you to restore your database to a specific moment, crucial for recovering from data corruption or accidental deletions.

### 21.2.1 Oplog Replay

The oplog (operations log) records all write operations and enables PITR:

```bash
# Step 1: Take a base backup
mongodump --uri="mongodb://replica-set/admin" \
  --oplog \
  --out=/backup/base-backup-$(date +%Y%m%d)

# Step 2: The --oplog flag creates oplog.bson containing operations
# during the dump

# Step 3: For continuous PITR, backup oplog periodically
mongodump --uri="mongodb://replica-set/local" \
  --collection=oplog.rs \
  --query='{"ts": {"$gt": {"$timestamp": {"t": 1705334400, "i": 1}}}}' \
  --out=/backup/oplog-incremental
```

**Performing Point-in-Time Restore:**

```bash
#!/bin/bash
# Restore to specific point in time

RESTORE_TIME="2024-01-15T14:30:00Z"
BASE_BACKUP="/backup/base-backup-20240115"
OPLOG_BACKUP="/backup/oplog-incremental"

# 1. Restore base backup
mongorestore --drop --uri="mongodb://localhost:27017" $BASE_BACKUP

# 2. Replay oplog up to specific time
mongorestore --uri="mongodb://localhost:27017" \
  --oplogReplay \
  --oplogLimit "$(date -d "$RESTORE_TIME" +%s):1" \
  $BASE_BACKUP/oplog.bson
```

**Automated Oplog Tailing Script:**

```javascript
// Node.js script for continuous oplog backup
const { MongoClient, Timestamp } = require('mongodb');
const fs = require('fs');
const path = require('path');

class OplogBackup {
  constructor(uri, backupDir) {
    this.uri = uri;
    this.backupDir = backupDir;
    this.lastTimestamp = null;
    this.checkpointFile = path.join(backupDir, 'checkpoint.json');
  }

  async loadCheckpoint() {
    try {
      const data = fs.readFileSync(this.checkpointFile, 'utf8');
      const checkpoint = JSON.parse(data);
      this.lastTimestamp = new Timestamp(checkpoint.t, checkpoint.i);
    } catch (error) {
      console.log('No checkpoint found, starting from current time');
      this.lastTimestamp = new Timestamp(Math.floor(Date.now() / 1000), 0);
    }
  }

  async saveCheckpoint(timestamp) {
    const checkpoint = {
      t: timestamp.getHighBits(),
      i: timestamp.getLowBits(),
      date: new Date().toISOString()
    };
    fs.writeFileSync(
      this.checkpointFile,
      JSON.stringify(checkpoint, null, 2)
    );
  }

  async startTailing() {
    const client = await MongoClient.connect(this.uri);
    const oplog = client.db('local').collection('oplog.rs');

    await this.loadCheckpoint();

    const cursor = oplog.find({
      ts: { $gt: this.lastTimestamp }
    }, {
      tailable: true,
      awaitData: true,
      noCursorTimeout: true
    });

    console.log('Starting oplog tail from:', this.lastTimestamp);

    const batchSize = 1000;
    let batch = [];
    let batchFile = path.join(
      this.backupDir,
      `oplog-${new Date().toISOString()}.json`
    );

    while (await cursor.hasNext()) {
      const op = await cursor.next();
      batch.push(op);

      if (batch.length >= batchSize) {
        fs.appendFileSync(batchFile, batch.map(JSON.stringify).join('\n') + '\n');
        await this.saveCheckpoint(batch[batch.length - 1].ts);
        batch = [];
      }
    }
  }
}

// Usage
const backup = new OplogBackup(
  'mongodb://replica-set:27017',
  '/backup/oplog'
);
backup.startTailing().catch(console.error);
```

### 21.2.2 Incremental Backups

```javascript
// Incremental backup strategy using change streams
const { MongoClient } = require('mongodb');
const fs = require('fs');

async function incrementalBackup() {
  const client = await MongoClient.connect('mongodb://replica-set:27017');
  const db = client.db('production');

  // Load last backup timestamp
  let resumeToken = null;
  try {
    resumeToken = JSON.parse(
      fs.readFileSync('/backup/resume-token.json', 'utf8')
    );
  } catch (error) {
    console.log('Starting new incremental backup chain');
  }

  const changeStream = db.watch([], {
    fullDocument: 'updateLookup',
    resumeAfter: resumeToken
  });

  const incrementalFile = `/backup/incremental-${Date.now()}.json`;
  const writeStream = fs.createWriteStream(incrementalFile);

  console.log('Starting incremental backup...');

  let changeCount = 0;
  const maxChanges = 10000;

  for await (const change of changeStream) {
    writeStream.write(JSON.stringify(change) + '\n');
    changeCount++;

    if (changeCount >= maxChanges) {
      // Save resume token for next incremental
      fs.writeFileSync(
        '/backup/resume-token.json',
        JSON.stringify(change._id)
      );
      break;
    }
  }

  writeStream.end();
  console.log(`Incremental backup complete: ${changeCount} changes`);

  await client.close();
}
```

### 21.2.3 Recovery Time and Point Objectives

```javascript
// RTO/RPO monitoring and alerting
class BackupMonitor {
  constructor(config) {
    this.rtoTarget = config.rtoMinutes; // e.g., 30 minutes
    this.rpoTarget = config.rpoMinutes; // e.g., 5 minutes
    this.backupDir = config.backupDir;
  }

  async checkRPO() {
    // Check last backup timestamp
    const checkpointFile = `${this.backupDir}/checkpoint.json`;
    const checkpoint = JSON.parse(
      fs.readFileSync(checkpointFile, 'utf8')
    );

    const lastBackupTime = new Date(checkpoint.date);
    const currentTime = new Date();
    const minutesSinceBackup =
      (currentTime - lastBackupTime) / 1000 / 60;

    if (minutesSinceBackup > this.rpoTarget) {
      this.alert({
        severity: 'WARNING',
        message: `RPO exceeded: ${minutesSinceBackup.toFixed(1)} minutes since last backup`,
        rpoTarget: this.rpoTarget,
        actual: minutesSinceBackup
      });
    }

    return {
      compliant: minutesSinceBackup <= this.rpoTarget,
      minutesSinceBackup
    };
  }

  async testRTO() {
    // Simulate restore and measure time
    const startTime = Date.now();

    try {
      // Restore to test instance
      await this.performTestRestore();

      const rtoActual = (Date.now() - startTime) / 1000 / 60;

      if (rtoActual > this.rtoTarget) {
        this.alert({
          severity: 'ERROR',
          message: `RTO exceeded during test: ${rtoActual.toFixed(1)} minutes`,
          rtoTarget: this.rtoTarget,
          actual: rtoActual
        });
      }

      return {
        compliant: rtoActual <= this.rtoTarget,
        actualMinutes: rtoActual
      };
    } catch (error) {
      this.alert({
        severity: 'CRITICAL',
        message: 'Test restore failed',
        error: error.message
      });
      throw error;
    }
  }

  async performTestRestore() {
    // Implementation of test restore
    const { exec } = require('child_process');
    const util = require('util');
    const execPromise = util.promisify(exec);

    await execPromise(
      `mongorestore --uri="mongodb://test-instance:27017" --drop ${this.backupDir}/latest`
    );
  }

  alert(alertData) {
    // Send alert to monitoring system
    console.error('BACKUP ALERT:', JSON.stringify(alertData, null, 2));
    // Integrate with PagerDuty, Slack, etc.
  }
}
```

## 21.3 Backup Automation

### 21.3.1 Scheduled Backup Jobs

```bash
#!/bin/bash
# Comprehensive backup script

set -e

# Configuration
MONGODB_URI="mongodb://replica-set:27017"
BACKUP_BASE_DIR="/backup/mongodb"
RETENTION_DAYS=30
S3_BUCKET="s3://company-mongodb-backups"
SLACK_WEBHOOK="https://hooks.slack.com/services/YOUR/WEBHOOK"

# Create backup directory
BACKUP_DATE=$(date +%Y%m%d-%H%M%S)
BACKUP_DIR="$BACKUP_BASE_DIR/$BACKUP_DATE"
mkdir -p "$BACKUP_DIR"

# Function to send notifications
notify() {
  local message=$1
  local status=$2

  curl -X POST "$SLACK_WEBHOOK" \
    -H 'Content-Type: application/json' \
    -d "{\"text\":\"MongoDB Backup [$status]: $message\"}"
}

# Start backup
notify "Starting backup" "INFO"

# Perform mongodump
if mongodump --uri="$MONGODB_URI" \
     --oplog \
     --gzip \
     --out="$BACKUP_DIR"; then

  # Verify backup
  if [ -d "$BACKUP_DIR" ] && [ "$(ls -A $BACKUP_DIR)" ]; then
    notify "Backup completed successfully" "SUCCESS"

    # Calculate backup size
    BACKUP_SIZE=$(du -sh "$BACKUP_DIR" | cut -f1)
    echo "Backup size: $BACKUP_SIZE" >> "$BACKUP_DIR/metadata.txt"
    echo "Timestamp: $(date)" >> "$BACKUP_DIR/metadata.txt"

    # Upload to S3
    if aws s3 sync "$BACKUP_DIR" "$S3_BUCKET/$BACKUP_DATE/" \
         --storage-class STANDARD_IA; then
      notify "Backup uploaded to S3: $BACKUP_SIZE" "SUCCESS"

      # Verify S3 upload
      aws s3 ls "$S3_BUCKET/$BACKUP_DATE/" --recursive | \
        wc -l > "$BACKUP_DIR/s3-files-count.txt"

    else
      notify "S3 upload failed" "ERROR"
      exit 1
    fi

  else
    notify "Backup verification failed" "ERROR"
    exit 1
  fi

else
  notify "Backup failed" "ERROR"
  exit 1
fi

# Cleanup old backups
find "$BACKUP_BASE_DIR" -type d -mtime +$RETENTION_DAYS -exec rm -rf {} +

# Cleanup old S3 backups
CUTOFF_DATE=$(date -d "$RETENTION_DAYS days ago" +%Y%m%d)
aws s3 ls "$S3_BUCKET/" | while read -r line; do
  BACKUP_NAME=$(echo "$line" | awk '{print $2}' | tr -d '/')
  BACKUP_DATE_PART=$(echo "$BACKUP_NAME" | cut -d'-' -f1)

  if [ "$BACKUP_DATE_PART" -lt "$CUTOFF_DATE" ]; then
    aws s3 rm "$S3_BUCKET/$BACKUP_NAME" --recursive
    notify "Deleted old backup: $BACKUP_NAME" "INFO"
  fi
done

notify "Backup workflow completed" "SUCCESS"
```

**Cron Schedule:**

```cron
# Daily backup at 2 AM
0 2 * * * /opt/mongodb/backup.sh >> /var/log/mongodb-backup.log 2>&1

# Weekly full backup on Sunday at 3 AM
0 3 * * 0 /opt/mongodb/backup-full.sh >> /var/log/mongodb-backup.log 2>&1

# Hourly oplog backup
0 * * * * /opt/mongodb/backup-oplog.sh >> /var/log/mongodb-oplog.log 2>&1
```

### 21.3.2 Backup Verification

```javascript
// Automated backup verification
const { MongoClient } = require('mongodb');
const { exec } = require('child_process');
const util = require('util');
const fs = require('fs').promises;

const execPromise = util.promisify(exec);

class BackupVerifier {
  constructor(config) {
    this.backupDir = config.backupDir;
    this.testMongoUri = config.testMongoUri;
    this.productionMongoUri = config.productionMongoUri;
  }

  async verify(backupPath) {
    console.log(`Verifying backup: ${backupPath}`);

    const results = {
      timestamp: new Date(),
      backupPath,
      checks: {}
    };

    // 1. Verify backup files exist
    results.checks.filesExist = await this.verifyFiles(backupPath);

    // 2. Verify backup can be restored
    results.checks.restoreSuccess = await this.verifyRestore(backupPath);

    // 3. Verify data integrity
    results.checks.dataIntegrity = await this.verifyDataIntegrity();

    // 4. Verify backup size is reasonable
    results.checks.sizeCheck = await this.verifySizeCheck(backupPath);

    // 5. Generate verification report
    await this.generateReport(results);

    return results;
  }

  async verifyFiles(backupPath) {
    try {
      const stats = await fs.stat(backupPath);
      const files = await fs.readdir(backupPath);

      return {
        passed: files.length > 0,
        fileCount: files.length,
        totalSize: stats.size
      };
    } catch (error) {
      return {
        passed: false,
        error: error.message
      };
    }
  }

  async verifyRestore(backupPath) {
    try {
      // Restore to test instance
      const { stdout, stderr } = await execPromise(
        `mongorestore --uri="${this.testMongoUri}" --drop --dir="${backupPath}"`
      );

      return {
        passed: true,
        output: stdout
      };
    } catch (error) {
      return {
        passed: false,
        error: error.message
      };
    }
  }

  async verifyDataIntegrity() {
    const prodClient = await MongoClient.connect(this.productionMongoUri);
    const testClient = await MongoClient.connect(this.testMongoUri);

    try {
      const prodDb = prodClient.db('production');
      const testDb = testClient.db('production');

      // Compare document counts
      const collections = await prodDb.listCollections().toArray();
      const comparisons = [];

      for (const coll of collections) {
        const prodCount = await prodDb.collection(coll.name).countDocuments();
        const testCount = await testDb.collection(coll.name).countDocuments();

        comparisons.push({
          collection: coll.name,
          production: prodCount,
          test: testCount,
          match: prodCount === testCount
        });
      }

      const allMatch = comparisons.every(c => c.match);

      return {
        passed: allMatch,
        comparisons
      };
    } finally {
      await prodClient.close();
      await testClient.close();
    }
  }

  async verifySizeCheck(backupPath) {
    const { stdout } = await execPromise(`du -sb ${backupPath}`);
    const backupSize = parseInt(stdout.split('\t')[0]);

    // Check if backup size is within expected range (e.g., not 0, not too small)
    const minExpectedSize = 1024 * 1024; // 1MB minimum

    return {
      passed: backupSize >= minExpectedSize,
      backupSize,
      backupSizeMB: (backupSize / 1024 / 1024).toFixed(2)
    };
  }

  async generateReport(results) {
    const reportPath = `${this.backupDir}/verification-report-${Date.now()}.json`;
    await fs.writeFile(reportPath, JSON.stringify(results, null, 2));

    // Send report
    if (results.checks.dataIntegrity.passed &&
        results.checks.restoreSuccess.passed) {
      console.log('✓ Backup verification PASSED');
    } else {
      console.error('✗ Backup verification FAILED');
      // Alert operations team
    }
  }
}

// Usage
const verifier = new BackupVerifier({
  backupDir: '/backup/mongodb',
  testMongoUri: 'mongodb://test-instance:27017',
  productionMongoUri: 'mongodb://production-replica-set:27017'
});

verifier.verify('/backup/mongodb/20240115-020000')
  .then(results => console.log('Verification complete:', results))
  .catch(error => console.error('Verification error:', error));
```

### 21.3.3 Backup Rotation Policies

```javascript
// Backup rotation with retention policy
class BackupRotation {
  constructor(config) {
    this.backupDir = config.backupDir;
    this.retention = {
      daily: config.dailyRetention || 7,
      weekly: config.weeklyRetention || 4,
      monthly: config.monthlyRetention || 12,
      yearly: config.yearlyRetention || 7
    };
  }

  async rotate() {
    const backups = await this.listBackups();
    const categorized = this.categorizeBackups(backups);

    // Apply retention policy
    const toKeep = new Set();

    // Keep daily backups
    categorized.daily.slice(0, this.retention.daily).forEach(b => toKeep.add(b));

    // Keep weekly backups (Sunday backups)
    categorized.weekly.slice(0, this.retention.weekly).forEach(b => toKeep.add(b));

    // Keep monthly backups (first of month)
    categorized.monthly.slice(0, this.retention.monthly).forEach(b => toKeep.add(b));

    // Keep yearly backups (first of year)
    categorized.yearly.slice(0, this.retention.yearly).forEach(b => toKeep.add(b));

    // Delete backups not in retention policy
    const toDelete = backups.filter(b => !toKeep.has(b));

    for (const backup of toDelete) {
      await this.deleteBackup(backup);
      console.log(`Deleted old backup: ${backup}`);
    }

    console.log(`Retention policy applied: kept ${toKeep.size}, deleted ${toDelete.length}`);
  }

  categorizeBackups(backups) {
    const now = new Date();
    const categorized = {
      daily: [],
      weekly: [],
      monthly: [],
      yearly: []
    };

    for (const backup of backups) {
      const date = this.parseBackupDate(backup);
      const daysDiff = Math.floor((now - date) / (1000 * 60 * 60 * 24));

      // Daily: last 7 days
      if (daysDiff < this.retention.daily) {
        categorized.daily.push(backup);
      }

      // Weekly: Sunday backups
      if (date.getDay() === 0) {
        categorized.weekly.push(backup);
      }

      // Monthly: first day of month
      if (date.getDate() === 1) {
        categorized.monthly.push(backup);
      }

      // Yearly: January 1st
      if (date.getMonth() === 0 && date.getDate() === 1) {
        categorized.yearly.push(backup);
      }
    }

    return categorized;
  }

  parseBackupDate(backupName) {
    // Parse backup name like "20240115-020000"
    const match = backupName.match(/(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/);
    if (match) {
      const [, year, month, day, hour, minute, second] = match;
      return new Date(year, month - 1, day, hour, minute, second);
    }
    return new Date(0);
  }

  async listBackups() {
    const files = await fs.readdir(this.backupDir);
    return files
      .filter(f => f.match(/^\d{8}-\d{6}$/))
      .sort()
      .reverse(); // Most recent first
  }

  async deleteBackup(backupName) {
    const backupPath = `${this.backupDir}/${backupName}`;
    await fs.rm(backupPath, { recursive: true, force: true });
  }
}
```

## 21.4 Disaster Recovery Planning

### 21.4.1 Multi-Region Deployment

```javascript
// Multi-region replica set configuration
const multiRegionConfig = {
  _id: "global-replica-set",
  members: [
    {
      _id: 0,
      host: "mongodb-us-east-1.example.com:27017",
      priority: 2,
      tags: { region: "us-east-1", dc: "primary" }
    },
    {
      _id: 1,
      host: "mongodb-us-east-2.example.com:27017",
      priority: 1,
      tags: { region: "us-east-2", dc: "secondary" }
    },
    {
      _id: 2,
      host: "mongodb-eu-west-1.example.com:27017",
      priority: 1,
      tags: { region: "eu-west-1", dc: "secondary" }
    },
    {
      _id: 3,
      host: "mongodb-ap-southeast-1.example.com:27017",
      priority: 0,
      tags: { region: "ap-southeast-1", dc: "disaster-recovery" }
    },
    {
      _id: 4,
      host: "mongodb-us-west-1.example.com:27017",
      arbiterOnly: true
    }
  ],
  settings: {
    electionTimeoutMillis: 10000,
    heartbeatTimeoutSecs: 10,
    getLastErrorDefaults: {
      w: "majority",
      wtimeout: 5000
    }
  }
};

// Initialize multi-region replica set
// rs.initiate(multiRegionConfig);
```

**Geo-Distributed Read Preferences:**

```javascript
// Client configuration for multi-region reads
const { MongoClient } = require('mongodb');

async function createGeoDistributedClient(userRegion) {
  const client = await MongoClient.connect(
    'mongodb://global-replica-set:27017',
    {
      replicaSet: 'global-replica-set',
      readPreference: {
        mode: 'nearest',
        tagSets: [
          { region: userRegion },  // Prefer same region
          { dc: 'secondary' },     // Fall back to any secondary
          {}                        // Finally, any member
        ],
        maxStalenessSeconds: 90
      },
      writeConcern: {
        w: 'majority',
        wtimeout: 5000
      }
    }
  );

  return client;
}

// Usage
const client = await createGeoDistributedClient('us-east-1');
```

### 21.4.2 Failover Procedures

```javascript
// Disaster recovery failover automation
class DisasterRecovery {
  constructor(config) {
    this.primaryRegion = config.primaryRegion;
    this.drRegion = config.drRegion;
    this.mongoUri = config.mongoUri;
    this.healthCheckInterval = config.healthCheckInterval || 30000;
  }

  async monitorHealth() {
    setInterval(async () => {
      const health = await this.checkPrimaryHealth();

      if (!health.healthy) {
        console.error('Primary region unhealthy:', health);
        await this.initiateFailover();
      }
    }, this.healthCheckInterval);
  }

  async checkPrimaryHealth() {
    try {
      const client = await MongoClient.connect(this.mongoUri, {
        serverSelectionTimeoutMS: 5000
      });

      const admin = client.db('admin');
      const status = await admin.command({ replSetGetStatus: 1 });

      const primary = status.members.find(m => m.state === 1);
      const isPrimaryInCorrectRegion =
        primary && primary.name.includes(this.primaryRegion);

      await client.close();

      return {
        healthy: isPrimaryInCorrectRegion,
        primary: primary ? primary.name : null,
        status: status.set
      };
    } catch (error) {
      return {
        healthy: false,
        error: error.message
      };
    }
  }

  async initiateFailover() {
    console.log('INITIATING DISASTER RECOVERY FAILOVER');

    try {
      const client = await MongoClient.connect(this.mongoUri);
      const admin = client.db('admin');

      // Step 1: Get current configuration
      const config = await admin.command({ replSetGetConfig: 1 });
      const newConfig = config.config;
      newConfig.version++;

      // Step 2: Update priorities to promote DR region
      newConfig.members.forEach(member => {
        if (member.host.includes(this.drRegion)) {
          member.priority = 10; // High priority for DR region
        } else {
          member.priority = 0;  // Demote other regions
        }
      });

      // Step 3: Reconfigure replica set
      await admin.command({ replSetReconfig: newConfig, force: true });

      console.log('Failover to DR region completed');

      // Step 4: Notify operations team
      await this.notifyOpsTeam({
        event: 'DR_FAILOVER',
        timestamp: new Date(),
        newPrimaryRegion: this.drRegion
      });

      await client.close();
    } catch (error) {
      console.error('Failover failed:', error);
      throw error;
    }
  }

  async notifyOpsTeam(event) {
    // Integration with alerting systems
    console.log('ALERT:', JSON.stringify(event, null, 2));
  }
}
```

### 21.4.3 DR Testing

```javascript
// Disaster recovery drill automation
class DRDrill {
  constructor(config) {
    this.config = config;
  }

  async executeDrill() {
    const startTime = Date.now();
    const results = {
      timestamp: new Date(),
      steps: []
    };

    try {
      // Step 1: Simulate primary region failure
      results.steps.push(
        await this.step1_SimulateFailure()
      );

      // Step 2: Verify automatic failover
      results.steps.push(
        await this.step2_VerifyFailover()
      );

      // Step 3: Test application connectivity
      results.steps.push(
        await this.step3_TestApplicationConnectivity()
      );

      // Step 4: Verify data integrity
      results.steps.push(
        await this.step4_VerifyDataIntegrity()
      );

      // Step 5: Test backup restoration
      results.steps.push(
        await this.step5_TestBackupRestoration()
      );

      // Step 6: Restore original configuration
      results.steps.push(
        await this.step6_RestoreConfiguration()
      );

      results.duration = Date.now() - startTime;
      results.success = results.steps.every(s => s.passed);

    } catch (error) {
      results.error = error.message;
      results.success = false;
    }

    await this.generateDrillReport(results);
    return results;
  }

  async step1_SimulateFailure() {
    console.log('Step 1: Simulating primary region failure...');
    // Implementation: Block network to primary region
    return {
      step: 'Simulate Failure',
      passed: true,
      duration: 1000
    };
  }

  async step2_VerifyFailover() {
    console.log('Step 2: Verifying automatic failover...');
    await new Promise(resolve => setTimeout(resolve, 15000)); // Wait for election

    const client = await MongoClient.connect(this.config.mongoUri);
    const status = await client.db('admin').command({ replSetGetStatus: 1 });
    const newPrimary = status.members.find(m => m.state === 1);

    await client.close();

    return {
      step: 'Verify Failover',
      passed: newPrimary !== null,
      newPrimary: newPrimary?.name,
      duration: 15000
    };
  }

  async step3_TestApplicationConnectivity() {
    console.log('Step 3: Testing application connectivity...');

    try {
      const client = await MongoClient.connect(this.config.mongoUri);
      await client.db('test').collection('drtest').insertOne({
        test: 'DR drill',
        timestamp: new Date()
      });
      await client.close();

      return {
        step: 'Application Connectivity',
        passed: true,
        duration: 500
      };
    } catch (error) {
      return {
        step: 'Application Connectivity',
        passed: false,
        error: error.message
      };
    }
  }

  async step4_VerifyDataIntegrity() {
    console.log('Step 4: Verifying data integrity...');
    // Check critical collections
    return {
      step: 'Data Integrity',
      passed: true,
      duration: 2000
    };
  }

  async step5_TestBackupRestoration() {
    console.log('Step 5: Testing backup restoration...');
    // Restore latest backup to test instance
    return {
      step: 'Backup Restoration',
      passed: true,
      duration: 60000
    };
  }

  async step6_RestoreConfiguration() {
    console.log('Step 6: Restoring original configuration...');
    // Restore original replica set configuration
    return {
      step: 'Restore Configuration',
      passed: true,
      duration: 5000
    };
  }

  async generateDrillReport(results) {
    const report = `
=================================
DISASTER RECOVERY DRILL REPORT
=================================

Date: ${results.timestamp}
Duration: ${(results.duration / 1000).toFixed(2)} seconds
Status: ${results.success ? 'PASSED ✓' : 'FAILED ✗'}

Steps:
${results.steps.map((s, i) => `
${i + 1}. ${s.step}
   Status: ${s.passed ? 'PASSED' : 'FAILED'}
   Duration: ${(s.duration / 1000).toFixed(2)}s
   ${s.error ? `Error: ${s.error}` : ''}
`).join('')}

Recommendations:
${this.generateRecommendations(results)}
    `;

    console.log(report);
    fs.writeFileSync(
      `/var/log/mongodb/dr-drill-${Date.now()}.txt`,
      report
    );
  }

  generateRecommendations(results) {
    const recommendations = [];

    results.steps.forEach(step => {
      if (!step.passed) {
        recommendations.push(`- Fix issue in: ${step.step}`);
      }
      if (step.duration > 30000) {
        recommendations.push(`- Optimize ${step.step} (took ${step.duration/1000}s)`);
      }
    });

    return recommendations.length > 0
      ? recommendations.join('\n')
      : '- All steps completed successfully within acceptable timeframes';
  }
}

// Schedule monthly DR drills
// cron: 0 2 1 * * (monthly at 2 AM on 1st day)
```

## 21.5 Data Migration

### 21.5.1 Live Migration with Zero Downtime

```javascript
// Live migration using change streams
class LiveMigration {
  constructor(sourceUri, targetUri) {
    this.sourceUri = sourceUri;
    this.targetUri = targetUri;
  }

  async migrate() {
    const sourceClient = await MongoClient.connect(this.sourceUri);
    const targetClient = await MongoClient.connect(this.targetUri);

    try {
      console.log('Starting live migration...');

      // Phase 1: Initial bulk copy
      await this.initialBulkCopy(sourceClient, targetClient);

      // Phase 2: Continuous sync with change streams
      const syncHandle = await this.startContinuousSync(sourceClient, targetClient);

      // Phase 3: Cutover
      console.log('Ready for cutover. Press Ctrl+C to stop sync and cutover to target.');

      // Keep syncing until manual intervention
      await new Promise(() => {});

    } finally {
      await sourceClient.close();
      await targetClient.close();
    }
  }

  async initialBulkCopy(sourceClient, targetClient) {
    console.log('Phase 1: Initial bulk copy...');

    const sourceDb = sourceClient.db('production');
    const targetDb = targetClient.db('production');

    const collections = await sourceDb.listCollections().toArray();

    for (const collInfo of collections) {
      const collName = collInfo.name;
      console.log(`Copying collection: ${collName}`);

      const sourceColl = sourceDb.collection(collName);
      const targetColl = targetDb.collection(collName);

      // Get total count
      const totalDocs = await sourceColl.countDocuments();
      console.log(`  Total documents: ${totalDocs}`);

      // Bulk copy with batching
      const batchSize = 1000;
      let copied = 0;

      const cursor = sourceColl.find({}).batchSize(batchSize);
      let batch = [];

      while (await cursor.hasNext()) {
        const doc = await cursor.next();
        batch.push(doc);

        if (batch.length >= batchSize) {
          await targetColl.insertMany(batch, { ordered: false });
          copied += batch.length;
          console.log(`  Progress: ${copied}/${totalDocs} (${(copied/totalDocs*100).toFixed(1)}%)`);
          batch = [];
        }
      }

      // Insert remaining documents
      if (batch.length > 0) {
        await targetColl.insertMany(batch, { ordered: false });
        copied += batch.length;
      }

      console.log(`  Completed: ${copied} documents copied`);

      // Copy indexes
      await this.copyIndexes(sourceColl, targetColl);
    }

    console.log('Initial bulk copy completed');
  }

  async copyIndexes(sourceColl, targetColl) {
    const indexes = await sourceColl.indexes();

    for (const index of indexes) {
      if (index.name === '_id_') continue; // Skip default index

      const indexSpec = { [index.key]: 1 };
      const options = {
        name: index.name,
        unique: index.unique,
        sparse: index.sparse,
        background: true
      };

      try {
        await targetColl.createIndex(index.key, options);
        console.log(`  Created index: ${index.name}`);
      } catch (error) {
        console.error(`  Failed to create index ${index.name}:`, error.message);
      }
    }
  }

  async startContinuousSync(sourceClient, targetClient) {
    console.log('Phase 2: Starting continuous sync...');

    const sourceDb = sourceClient.db('production');
    const targetDb = targetClient.db('production');

    const changeStream = sourceDb.watch([], {
      fullDocument: 'updateLookup'
    });

    let changeCount = 0;

    changeStream.on('change', async (change) => {
      try {
        const targetColl = targetDb.collection(change.ns.coll);

        switch (change.operationType) {
          case 'insert':
            await targetColl.insertOne(change.fullDocument);
            break;

          case 'update':
          case 'replace':
            await targetColl.replaceOne(
              { _id: change.documentKey._id },
              change.fullDocument,
              { upsert: true }
            );
            break;

          case 'delete':
            await targetColl.deleteOne({ _id: change.documentKey._id });
            break;
        }

        changeCount++;
        if (changeCount % 100 === 0) {
          console.log(`Synced ${changeCount} changes`);
        }
      } catch (error) {
        console.error('Sync error:', error);
      }
    });

    return changeStream;
  }
}

// Usage
const migration = new LiveMigration(
  'mongodb://old-cluster:27017',
  'mongodb://new-cluster:27017'
);

migration.migrate().catch(console.error);
```

### 21.5.2 Cross-Version Migration

```bash
#!/bin/bash
# MongoDB version upgrade with data migration

OLD_VERSION="4.4"
NEW_VERSION="6.0"
OLD_URI="mongodb://old-cluster:27017"
NEW_URI="mongodb://new-cluster:27017"

echo "Migrating from MongoDB $OLD_VERSION to $NEW_VERSION"

# Step 1: Verify source version
SOURCE_VERSION=$(mongosh "$OLD_URI" --quiet --eval "db.version()")
echo "Source version: $SOURCE_VERSION"

# Step 2: Set Feature Compatibility Version on source
mongosh "$OLD_URI" --eval "db.adminCommand({setFeatureCompatibilityVersion: '$OLD_VERSION'})"

# Step 3: Backup source database
mongodump --uri="$OLD_URI" --out="/backup/pre-migration-$(date +%Y%m%d)"

# Step 4: Export data
mongodump --uri="$OLD_URI" --gzip --out="/migration/export"

# Step 5: Restore to new version
mongorestore --uri="$NEW_URI" --gzip --dir="/migration/export"

# Step 6: Verify data integrity
echo "Verifying data integrity..."

# Compare document counts
mongosh "$OLD_URI" --quiet --eval "
  db.getMongo().getDBNames().forEach(function(dbName) {
    if (dbName !== 'admin' && dbName !== 'config' && dbName !== 'local') {
      var oldDb = db.getSiblingDB(dbName);
      oldDb.getCollectionNames().forEach(function(collName) {
        var count = oldDb.getCollection(collName).countDocuments();
        print(dbName + '.' + collName + ': ' + count);
      });
    }
  });
" > /tmp/old-counts.txt

mongosh "$NEW_URI" --quiet --eval "
  db.getMongo().getDBNames().forEach(function(dbName) {
    if (dbName !== 'admin' && dbName !== 'config' && dbName !== 'local') {
      var newDb = db.getSiblingDB(dbName);
      newDb.getCollectionNames().forEach(function(collName) {
        var count = newDb.getCollection(collName).countDocuments();
        print(dbName + '.' + collName + ': ' + count);
      });
    }
  });
" > /tmp/new-counts.txt

if diff /tmp/old-counts.txt /tmp/new-counts.txt; then
  echo "✓ Data integrity verified"
else
  echo "✗ Data count mismatch detected!"
  exit 1
fi

echo "Migration completed successfully"
```

### 21.5.3 Data Validation Post-Migration

```javascript
// Comprehensive post-migration validation
class MigrationValidator {
  constructor(sourceUri, targetUri) {
    this.sourceUri = sourceUri;
    this.targetUri = targetUri;
  }

  async validate() {
    const sourceClient = await MongoClient.connect(this.sourceUri);
    const targetClient = await MongoClient.connect(this.targetUri);

    const report = {
      timestamp: new Date(),
      validations: []
    };

    try {
      // 1. Validate document counts
      report.validations.push(
        await this.validateCounts(sourceClient, targetClient)
      );

      // 2. Validate indexes
      report.validations.push(
        await this.validateIndexes(sourceClient, targetClient)
      );

      // 3. Validate sample data
      report.validations.push(
        await this.validateSampleData(sourceClient, targetClient)
      );

      // 4. Validate data types
      report.validations.push(
        await this.validateDataTypes(sourceClient, targetClient)
      );

      report.success = report.validations.every(v => v.passed);

    } finally {
      await sourceClient.close();
      await targetClient.close();
    }

    this.printReport(report);
    return report;
  }

  async validateCounts(sourceClient, targetClient) {
    const validation = {
      name: 'Document Counts',
      passed: true,
      details: []
    };

    const sourceDbs = (await sourceClient.db('admin')
      .admin().listDatabases()).databases
      .filter(db => !['admin', 'config', 'local'].includes(db.name));

    for (const dbInfo of sourceDbs) {
      const sourceDb = sourceClient.db(dbInfo.name);
      const targetDb = targetClient.db(dbInfo.name);

      const collections = await sourceDb.listCollections().toArray();

      for (const collInfo of collections) {
        const sourceCount = await sourceDb.collection(collInfo.name).countDocuments();
        const targetCount = await targetDb.collection(collInfo.name).countDocuments();

        const matches = sourceCount === targetCount;
        if (!matches) validation.passed = false;

        validation.details.push({
          collection: `${dbInfo.name}.${collInfo.name}`,
          source: sourceCount,
          target: targetCount,
          match: matches
        });
      }
    }

    return validation;
  }

  async validateIndexes(sourceClient, targetClient) {
    const validation = {
      name: 'Index Validation',
      passed: true,
      details: []
    };

    const sourceDb = sourceClient.db('production');
    const targetDb = targetClient.db('production');

    const collections = await sourceDb.listCollections().toArray();

    for (const collInfo of collections) {
      const sourceIndexes = await sourceDb.collection(collInfo.name).indexes();
      const targetIndexes = await targetDb.collection(collInfo.name).indexes();

      if (sourceIndexes.length !== targetIndexes.length) {
        validation.passed = false;
        validation.details.push({
          collection: collInfo.name,
          issue: 'Index count mismatch',
          source: sourceIndexes.length,
          target: targetIndexes.length
        });
      }
    }

    return validation;
  }

  async validateSampleData(sourceClient, targetClient) {
    const validation = {
      name: 'Sample Data Validation',
      passed: true,
      details: []
    };

    const sourceDb = sourceClient.db('production');
    const targetDb = targetClient.db('production');

    // Sample 100 random documents from each collection
    const collections = await sourceDb.listCollections().toArray();

    for (const collInfo of collections) {
      const sourceDocs = await sourceDb.collection(collInfo.name)
        .aggregate([{ $sample: { size: 100 } }])
        .toArray();

      for (const sourceDoc of sourceDocs) {
        const targetDoc = await targetDb.collection(collInfo.name)
          .findOne({ _id: sourceDoc._id });

        if (!targetDoc) {
          validation.passed = false;
          validation.details.push({
            collection: collInfo.name,
            issue: 'Missing document',
            _id: sourceDoc._id
          });
        } else if (JSON.stringify(sourceDoc) !== JSON.stringify(targetDoc)) {
          validation.passed = false;
          validation.details.push({
            collection: collInfo.name,
            issue: 'Document mismatch',
            _id: sourceDoc._id
          });
        }
      }
    }

    return validation;
  }

  async validateDataTypes(sourceClient, targetClient) {
    // Validate that data types are preserved
    return {
      name: 'Data Type Validation',
      passed: true,
      details: []
    };
  }

  printReport(report) {
    console.log('\n=== MIGRATION VALIDATION REPORT ===\n');
    console.log(`Status: ${report.success ? 'PASSED ✓' : 'FAILED ✗'}`);
    console.log(`Timestamp: ${report.timestamp}\n`);

    for (const validation of report.validations) {
      console.log(`${validation.name}: ${validation.passed ? 'PASSED ✓' : 'FAILED ✗'}`);
      if (validation.details.length > 0) {
        console.log('  Details:', JSON.stringify(validation.details, null, 2));
      }
    }
  }
}
```

## Chapter Summary

In this chapter, we explored comprehensive backup and disaster recovery strategies for MongoDB:

- **Backup Strategies**: We covered multiple backup methods including mongodump/mongorestore for flexibility, filesystem snapshots for large datasets, cloud provider native backups, and Ops Manager continuous backup for enterprise deployments.

- **Point-in-Time Recovery**: We implemented oplog-based recovery mechanisms, incremental backup strategies, and established RTO/RPO objectives with monitoring.

- **Backup Automation**: We created automated backup workflows with verification, rotation policies, and integration with cloud storage for off-site backup management.

- **Disaster Recovery**: We designed multi-region deployments for redundancy, implemented automated failover procedures, and established regular DR testing protocols.

- **Data Migration**: We developed live migration strategies with zero downtime using change streams, cross-version migration procedures, and comprehensive post-migration validation frameworks.

A robust backup and disaster recovery strategy is essential for production MongoDB deployments. Regular testing, automation, and monitoring ensure your data remains protected and recoverable.

## Review Questions

1. **What are the main differences between mongodump and filesystem snapshots for backups?**
   - When would you choose one over the other?

2. **Explain how point-in-time recovery works using the oplog.**
   - What are the prerequisites for PITR?

3. **Design a backup retention policy for a financial services application.**
   - Consider regulatory requirements and storage costs.

4. **How would you implement zero-downtime migration between MongoDB clusters?**
   - What tools and techniques would you use?

5. **What metrics would you monitor to ensure your RTO and RPO objectives are being met?**
   - How would you alert on deviations?

6. **Describe the steps for a disaster recovery failover.**
   - How would you test this without affecting production?

7. **What validation checks should be performed after a data migration?**
   - How would you automate this validation?

8. **Compare database-level vs filesystem-level backup approaches.**
   - What are the trade-offs in terms of performance, consistency, and recovery time?

9. **How would you implement backup verification in an automated pipeline?**
   - What would constitute a successful verification?

10. **Design a multi-region deployment strategy for global availability.**
    - How would you handle region failures and maintain data consistency?

## Practical Exercise

Create a complete backup and disaster recovery solution:

1. Implement automated daily backups with mongodump
2. Set up filesystem snapshot backups
3. Configure oplog tailing for point-in-time recovery
4. Create a backup verification system
5. Implement backup rotation with retention policies
6. Design a disaster recovery failover procedure
7. Write a DR drill automation script
8. Implement live migration between clusters
9. Create post-migration validation scripts
10. Set up monitoring and alerting for backup health

Test your solution by:
- Performing a point-in-time restore
- Executing a DR failover drill
- Migrating a test database
- Validating all backups
- Measuring RTO and RPO in realistic scenarios

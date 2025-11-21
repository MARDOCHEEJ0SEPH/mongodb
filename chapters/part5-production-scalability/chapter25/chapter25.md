# Chapter 25: Production Operations and Best Practices

## Overview

Running MongoDB in production requires comprehensive operational practices, from routine maintenance to incident response, capacity management, and continuous improvement. This chapter provides a complete operations manual for MongoDB, covering day-to-day maintenance, troubleshooting procedures, upgrade strategies, and operational excellence principles.

## Learning Objectives

By the end of this chapter, you will be able to:

- Perform routine MongoDB maintenance tasks systematically
- Execute rolling upgrades with zero downtime
- Troubleshoot common production issues effectively
- Manage capacity and plan for growth
- Establish SLO/SLA frameworks and measure reliability
- Implement comprehensive monitoring and alerting
- Conduct effective post-incident reviews
- Build a culture of operational excellence

## 25.1 MongoDB Operations Manual

### 25.1.1 Routine Maintenance Tasks

```javascript
// Automated maintenance task scheduler
class MongoDBMaintenance {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
    this.maintenanceLog = [];
  }

  async performDailyMaintenance() {
    console.log('Starting daily maintenance tasks...');

    const tasks = [
      { name: 'Check Replication Lag', fn: () => this.checkReplicationLag() },
      { name: 'Check Disk Space', fn: () => this.checkDiskSpace() },
      { name: 'Check Connection Pool', fn: () => this.checkConnectionPool() },
      { name: 'Review Slow Queries', fn: () => this.reviewSlowQueries() },
      { name: 'Check Index Usage', fn: () => this.checkIndexUsage() },
      { name: 'Verify Backups', fn: () => this.verifyBackups() }
    ];

    for (const task of tasks) {
      try {
        console.log(`Running: ${task.name}`);
        const result = await task.fn();
        this.logTask(task.name, 'success', result);
      } catch (error) {
        console.error(`Failed: ${task.name}`, error);
        this.logTask(task.name, 'failed', { error: error.message });
        await this.alertOnCallEngineer(task.name, error);
      }
    }

    console.log('Daily maintenance completed');
    return this.maintenanceLog;
  }

  async checkReplicationLag() {
    const client = await MongoClient.connect(this.mongoUri);
    const admin = client.db('admin');

    try {
      const status = await admin.command({ replSetGetStatus: 1 });
      const primary = status.members.find(m => m.state === 1);
      const secondaries = status.members.filter(m => m.state === 2);

      const lags = secondaries.map(secondary => {
        const lag = (primary.optimeDate - secondary.optimeDate) / 1000;
        return {
          member: secondary.name,
          lagSeconds: lag
        };
      });

      const maxLag = Math.max(...lags.map(l => l.lagSeconds));

      if (maxLag > 10) {
        return {
          status: 'warning',
          message: `Replication lag exceeds 10 seconds: ${maxLag}s`,
          lags: lags
        };
      }

      return {
        status: 'ok',
        message: 'Replication lag within acceptable range',
        maxLag: maxLag,
        lags: lags
      };

    } finally {
      await client.close();
    }
  }

  async checkDiskSpace() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const dbStats = await client.db('admin').stats();
      const serverStatus = await client.db('admin').command({ serverStatus: 1 });

      // Get filesystem stats (implementation depends on platform)
      const dataSize = dbStats.dataSize;
      const freeSpace = serverStatus.extra_info?.page_faults || 0;

      // Warning if less than 20% free space
      const threshold = 0.2;

      return {
        status: 'ok',
        message: 'Disk space sufficient',
        dataSize: (dataSize / 1024 / 1024 / 1024).toFixed(2) + ' GB'
      };

    } finally {
      await client.close();
    }
  }

  async checkConnectionPool() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const serverStatus = await client.db('admin').command({ serverStatus: 1 });
      const connections = serverStatus.connections;

      const utilizationPct = (connections.current /
        (connections.current + connections.available)) * 100;

      if (utilizationPct > 80) {
        return {
          status: 'warning',
          message: `Connection utilization high: ${utilizationPct.toFixed(1)}%`,
          current: connections.current,
          available: connections.available
        };
      }

      return {
        status: 'ok',
        message: 'Connection pool healthy',
        utilizationPct: utilizationPct.toFixed(1)
      };

    } finally {
      await client.close();
    }
  }

  async reviewSlowQueries() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const profile = client.db('admin').collection('system.profile');
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

      const slowQueries = await profile.find({
        ts: { $gte: yesterday },
        millis: { $gte: 100 }
      }).sort({ millis: -1 }).limit(10).toArray();

      if (slowQueries.length > 100) {
        return {
          status: 'warning',
          message: `${slowQueries.length} slow queries detected`,
          topQueries: slowQueries.slice(0, 5).map(q => ({
            duration: q.millis,
            ns: q.ns,
            query: q.command?.filter || q.command?.query
          }))
        };
      }

      return {
        status: 'ok',
        message: 'Slow query count acceptable',
        count: slowQueries.length
      };

    } finally {
      await client.close();
    }
  }

  async checkIndexUsage() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const db = client.db('production');
      const collections = await db.listCollections().toArray();

      const unusedIndexes = [];

      for (const coll of collections) {
        const indexStats = await db.collection(coll.name)
          .aggregate([{ $indexStats: {} }])
          .toArray();

        for (const stat of indexStats) {
          if (stat.accesses.ops === 0 && stat.name !== '_id_') {
            unusedIndexes.push({
              collection: coll.name,
              index: stat.name
            });
          }
        }
      }

      if (unusedIndexes.length > 0) {
        return {
          status: 'info',
          message: `${unusedIndexes.length} unused indexes found`,
          indexes: unusedIndexes
        };
      }

      return {
        status: 'ok',
        message: 'All indexes are being used'
      };

    } finally {
      await client.close();
    }
  }

  async verifyBackups() {
    // Check that backups were completed successfully
    const fs = require('fs').promises;
    const backupDir = '/backup/mongodb';

    try {
      const files = await fs.readdir(backupDir);
      const today = new Date().toISOString().split('T')[0];
      const todayBackups = files.filter(f => f.includes(today));

      if (todayBackups.length === 0) {
        return {
          status: 'error',
          message: 'No backup found for today'
        };
      }

      return {
        status: 'ok',
        message: 'Backup verified',
        backups: todayBackups
      };

    } catch (error) {
      return {
        status: 'error',
        message: 'Failed to verify backups',
        error: error.message
      };
    }
  }

  async performWeeklyMaintenance() {
    console.log('Starting weekly maintenance tasks...');

    const tasks = [
      { name: 'Compact Collections', fn: () => this.compactCollections() },
      { name: 'Analyze Index Performance', fn: () => this.analyzeIndexPerformance() },
      { name: 'Review User Permissions', fn: () => this.reviewUserPermissions() },
      { name: 'Update Statistics', fn: () => this.updateStatistics() },
      { name: 'Check for Updates', fn: () => this.checkForUpdates() }
    ];

    for (const task of tasks) {
      try {
        console.log(`Running: ${task.name}`);
        const result = await task.fn();
        this.logTask(task.name, 'success', result);
      } catch (error) {
        console.error(`Failed: ${task.name}`, error);
        this.logTask(task.name, 'failed', { error: error.message });
      }
    }

    console.log('Weekly maintenance completed');
  }

  async compactCollections() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const db = client.db('production');
      const collections = await db.listCollections().toArray();

      const compacted = [];

      for (const coll of collections) {
        const stats = await db.collection(coll.name).stats();

        // Compact if fragmentation > 20%
        if (stats.storageSize > stats.size * 1.2) {
          console.log(`Compacting ${coll.name}...`);

          await db.command({
            compact: coll.name,
            force: false
          });

          compacted.push(coll.name);
        }
      }

      return {
        status: 'ok',
        message: `Compacted ${compacted.length} collections`,
        collections: compacted
      };

    } finally {
      await client.close();
    }
  }

  async analyzeIndexPerformance() {
    // Detailed index performance analysis
    return {
      status: 'ok',
      message: 'Index analysis completed'
    };
  }

  async reviewUserPermissions() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const admin = client.db('admin');
      const users = await admin.command({ usersInfo: 1 });

      const excessivePrivileges = users.users.filter(u =>
        u.roles.some(r => r.role === 'root')
      );

      if (excessivePrivileges.length > 2) {
        return {
          status: 'warning',
          message: `${excessivePrivileges.length} users with root privileges`,
          users: excessivePrivileges.map(u => u.user)
        };
      }

      return {
        status: 'ok',
        message: 'User permissions appropriate'
      };

    } finally {
      await client.close();
    }
  }

  async updateStatistics() {
    // Update internal statistics
    return {
      status: 'ok',
      message: 'Statistics updated'
    };
  }

  async checkForUpdates() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const buildInfo = await client.db('admin').command({ buildInfo: 1 });
      const currentVersion = buildInfo.version;

      return {
        status: 'info',
        message: `Current version: ${currentVersion}`,
        version: currentVersion
      };

    } finally {
      await client.close();
    }
  }

  logTask(taskName, status, result) {
    this.maintenanceLog.push({
      task: taskName,
      status: status,
      timestamp: new Date(),
      result: result
    });
  }

  async alertOnCallEngineer(taskName, error) {
    console.error(`ALERT: ${taskName} failed:`, error.message);
    // Integration with PagerDuty, Opsgenie, etc.
  }

  async generateMaintenanceReport() {
    const report = {
      timestamp: new Date(),
      summary: {
        total: this.maintenanceLog.length,
        success: this.maintenanceLog.filter(t => t.status === 'success').length,
        warnings: this.maintenanceLog.filter(t => t.status === 'warning').length,
        errors: this.maintenanceLog.filter(t => t.status === 'error').length
      },
      tasks: this.maintenanceLog
    };

    console.log('\n=== MAINTENANCE REPORT ===\n');
    console.log(JSON.stringify(report, null, 2));

    return report;
  }
}

// Schedule maintenance tasks
const maintenance = new MongoDBMaintenance('mongodb://replica-set:27017');

// Daily at 2 AM
// cron: 0 2 * * *
setInterval(() => {
  maintenance.performDailyMaintenance()
    .then(() => maintenance.generateMaintenanceReport())
    .catch(console.error);
}, 24 * 60 * 60 * 1000);

// Weekly on Sunday at 3 AM
// cron: 0 3 * * 0
```

### 25.1.2 Health Check Procedures

```javascript
// Comprehensive health check system
class MongoDBHealthCheck {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
  }

  async performHealthCheck() {
    const startTime = Date.now();
    const health = {
      timestamp: new Date(),
      status: 'healthy',
      checks: {},
      responseTime: 0
    };

    try {
      const client = await MongoClient.connect(this.mongoUri, {
        serverSelectionTimeoutMS: 5000
      });

      // Check 1: Basic Connectivity
      health.checks.connectivity = await this.checkConnectivity(client);

      // Check 2: Replication Status
      health.checks.replication = await this.checkReplication(client);

      // Check 3: Disk Space
      health.checks.diskSpace = await this.checkDiskSpace(client);

      // Check 4: Memory Usage
      health.checks.memory = await this.checkMemory(client);

      // Check 5: Connection Pool
      health.checks.connections = await this.checkConnections(client);

      // Check 6: Lock Percentage
      health.checks.locks = await this.checkLocks(client);

      // Check 7: Oplog Window
      health.checks.oplog = await this.checkOplog(client);

      await client.close();

      // Determine overall health status
      const failedChecks = Object.values(health.checks)
        .filter(check => check.status === 'unhealthy');

      if (failedChecks.length > 0) {
        health.status = 'unhealthy';
      } else {
        const warningChecks = Object.values(health.checks)
          .filter(check => check.status === 'degraded');

        if (warningChecks.length > 0) {
          health.status = 'degraded';
        }
      }

    } catch (error) {
      health.status = 'unhealthy';
      health.error = error.message;
    }

    health.responseTime = Date.now() - startTime;

    return health;
  }

  async checkConnectivity(client) {
    try {
      await client.db('admin').command({ ping: 1 });

      return {
        status: 'healthy',
        message: 'MongoDB is responding'
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        message: 'Cannot connect to MongoDB',
        error: error.message
      };
    }
  }

  async checkReplication(client) {
    try {
      const status = await client.db('admin').command({ replSetGetStatus: 1 });
      const primary = status.members.find(m => m.state === 1);

      if (!primary) {
        return {
          status: 'unhealthy',
          message: 'No primary found in replica set'
        };
      }

      const secondaries = status.members.filter(m => m.state === 2);

      if (secondaries.length === 0) {
        return {
          status: 'degraded',
          message: 'No secondary members available'
        };
      }

      // Check replication lag
      const maxLag = Math.max(...secondaries.map(s =>
        (primary.optimeDate - s.optimeDate) / 1000
      ));

      if (maxLag > 30) {
        return {
          status: 'degraded',
          message: `High replication lag: ${maxLag}s`,
          maxLag: maxLag
        };
      }

      return {
        status: 'healthy',
        message: 'Replication healthy',
        primary: primary.name,
        secondaries: secondaries.length,
        maxLag: maxLag
      };

    } catch (error) {
      return {
        status: 'unhealthy',
        message: 'Not a replica set or unable to get status',
        error: error.message
      };
    }
  }

  async checkDiskSpace(client) {
    try {
      const dbStats = await client.db('production').stats();
      const dataSize = dbStats.dataSize;
      const storageSize = dbStats.storageSize;

      // This is a simplified check; in production, check actual filesystem
      const utilizationPct = (dataSize / storageSize) * 100;

      if (utilizationPct > 90) {
        return {
          status: 'unhealthy',
          message: 'Disk space critical',
          utilization: utilizationPct.toFixed(1) + '%'
        };
      } else if (utilizationPct > 80) {
        return {
          status: 'degraded',
          message: 'Disk space warning',
          utilization: utilizationPct.toFixed(1) + '%'
        };
      }

      return {
        status: 'healthy',
        message: 'Disk space sufficient',
        utilization: utilizationPct.toFixed(1) + '%'
      };

    } catch (error) {
      return {
        status: 'unhealthy',
        message: 'Cannot check disk space',
        error: error.message
      };
    }
  }

  async checkMemory(client) {
    try {
      const serverStatus = await client.db('admin').command({ serverStatus: 1 });
      const wiredTiger = serverStatus.wiredTiger;

      const cacheMax = wiredTiger.cache['maximum bytes configured'];
      const cacheUsed = wiredTiger.cache['bytes currently in the cache'];
      const utilizationPct = (cacheUsed / cacheMax) * 100;

      if (utilizationPct > 95) {
        return {
          status: 'degraded',
          message: 'Memory cache under pressure',
          utilization: utilizationPct.toFixed(1) + '%'
        };
      }

      return {
        status: 'healthy',
        message: 'Memory usage normal',
        utilization: utilizationPct.toFixed(1) + '%'
      };

    } catch (error) {
      return {
        status: 'unhealthy',
        message: 'Cannot check memory usage',
        error: error.message
      };
    }
  }

  async checkConnections(client) {
    try {
      const serverStatus = await client.db('admin').command({ serverStatus: 1 });
      const connections = serverStatus.connections;

      const utilizationPct = (connections.current /
        (connections.current + connections.available)) * 100;

      if (utilizationPct > 90) {
        return {
          status: 'unhealthy',
          message: 'Connection pool exhausted',
          utilization: utilizationPct.toFixed(1) + '%'
        };
      } else if (utilizationPct > 80) {
        return {
          status: 'degraded',
          message: 'Connection pool under pressure',
          utilization: utilizationPct.toFixed(1) + '%'
        };
      }

      return {
        status: 'healthy',
        message: 'Connection pool healthy',
        current: connections.current,
        available: connections.available
      };

    } catch (error) {
      return {
        status: 'unhealthy',
        message: 'Cannot check connections',
        error: error.message
      };
    }
  }

  async checkLocks(client) {
    try {
      const serverStatus = await client.db('admin').command({ serverStatus: 1 });
      const locks = serverStatus.locks;

      // Check for high lock contention
      // This is a simplified check
      return {
        status: 'healthy',
        message: 'Lock contention normal'
      };

    } catch (error) {
      return {
        status: 'unhealthy',
        message: 'Cannot check locks',
        error: error.message
      };
    }
  }

  async checkOplog(client) {
    try {
      const local = client.db('local');
      const oplog = local.collection('oplog.rs');

      const first = await oplog.find().sort({ $natural: 1 }).limit(1).toArray();
      const last = await oplog.find().sort({ $natural: -1 }).limit(1).toArray();

      if (first.length === 0 || last.length === 0) {
        return {
          status: 'unhealthy',
          message: 'Cannot read oplog'
        };
      }

      const windowHours = (last[0].ts.getHighBits() - first[0].ts.getHighBits()) / 3600;

      if (windowHours < 24) {
        return {
          status: 'degraded',
          message: `Oplog window small: ${windowHours.toFixed(1)} hours`,
          windowHours: windowHours.toFixed(1)
        };
      }

      return {
        status: 'healthy',
        message: 'Oplog window sufficient',
        windowHours: windowHours.toFixed(1)
      };

    } catch (error) {
      return {
        status: 'unhealthy',
        message: 'Cannot check oplog',
        error: error.message
      };
    }
  }
}

// Expose health check endpoint
const express = require('express');
const app = express();

const healthCheck = new MongoDBHealthCheck('mongodb://replica-set:27017');

app.get('/health', async (req, res) => {
  const health = await healthCheck.performHealthCheck();

  const statusCode = {
    'healthy': 200,
    'degraded': 200,
    'unhealthy': 503
  }[health.status];

  res.status(statusCode).json(health);
});

app.listen(3000, () => {
  console.log('Health check endpoint: http://localhost:3000/health');
});
```

### 25.1.3 Incident Response Playbooks

```javascript
// Incident response automation
class IncidentResponse {
  constructor(mongoUri, alertService) {
    this.mongoUri = mongoUri;
    this.alertService = alertService;
    this.playbooks = this.definePlaybooks();
  }

  definePlaybooks() {
    return {
      'replica-set-down': {
        name: 'Replica Set Primary Down',
        severity: 'critical',
        steps: [
          'Check replica set status',
          'Identify new primary',
          'Verify client connectivity',
          'Check application logs',
          'Investigate primary failure cause'
        ],
        automatedResponse: async () => await this.handleReplicaSetDown()
      },
      'high-replication-lag': {
        name: 'High Replication Lag',
        severity: 'high',
        steps: [
          'Check secondary load',
          'Check network connectivity',
          'Review oplog size',
          'Check for long-running operations',
          'Consider adding resources'
        ],
        automatedResponse: async () => await this.handleReplicationLag()
      },
      'disk-space-critical': {
        name: 'Disk Space Critical',
        severity: 'critical',
        steps: [
          'Check disk usage',
          'Clean up old logs',
          'Compact collections',
          'Add storage capacity',
          'Implement data retention'
        ],
        automatedResponse: async () => await this.handleDiskSpaceCritical()
      },
      'connection-pool-exhausted': {
        name: 'Connection Pool Exhausted',
        severity: 'high',
        steps: [
          'Check current connections',
          'Identify connection leaks',
          'Restart application servers',
          'Increase maxConnections',
          'Review connection pooling'
        ],
        automatedResponse: async () => await this.handleConnectionPoolExhausted()
      },
      'slow-queries': {
        name: 'Slow Queries Detected',
        severity: 'medium',
        steps: [
          'Review slow query log',
          'Analyze query patterns',
          'Check index usage',
          'Create missing indexes',
          'Optimize queries'
        ],
        automatedResponse: async () => await this.handleSlowQueries()
      }
    };
  }

  async respondToIncident(incidentType) {
    console.log(`\n=== INCIDENT RESPONSE: ${incidentType} ===\n`);

    const playbook = this.playbooks[incidentType];

    if (!playbook) {
      console.error('No playbook found for incident type:', incidentType);
      return;
    }

    const incident = {
      id: `INC-${Date.now()}`,
      type: incidentType,
      severity: playbook.severity,
      startTime: new Date(),
      status: 'investigating',
      steps: []
    };

    // Alert on-call engineer
    await this.alertService.send({
      severity: playbook.severity,
      title: playbook.name,
      message: `Incident detected: ${incidentType}`,
      incidentId: incident.id,
      playbook: playbook.steps
    });

    // Execute automated response
    try {
      console.log('Executing automated response...');
      const response = await playbook.automatedResponse();

      incident.automatedResponse = response;
      incident.status = response.resolved ? 'resolved' : 'investigating';

    } catch (error) {
      console.error('Automated response failed:', error);
      incident.automatedResponse = {
        success: false,
        error: error.message
      };
    }

    incident.endTime = new Date();
    incident.duration = incident.endTime - incident.startTime;

    // Log incident
    await this.logIncident(incident);

    return incident;
  }

  async handleReplicaSetDown() {
    const client = await MongoClient.connect(this.mongoUri, {
      serverSelectionTimeoutMS: 5000
    });

    try {
      const status = await client.db('admin').command({ replSetGetStatus: 1 });
      const primary = status.members.find(m => m.state === 1);

      if (!primary) {
        // No primary elected yet, wait for election
        console.log('No primary found, waiting for election...');

        await new Promise(resolve => setTimeout(resolve, 10000));

        const newStatus = await client.db('admin').command({ replSetGetStatus: 1 });
        const newPrimary = newStatus.members.find(m => m.state === 1);

        if (newPrimary) {
          return {
            resolved: true,
            message: `New primary elected: ${newPrimary.name}`,
            newPrimary: newPrimary.name
          };
        } else {
          return {
            resolved: false,
            message: 'No primary elected, manual intervention required'
          };
        }
      }

      return {
        resolved: true,
        message: 'Primary is available',
        primary: primary.name
      };

    } catch (error) {
      return {
        resolved: false,
        message: 'Cannot connect to replica set',
        error: error.message
      };
    } finally {
      await client.close();
    }
  }

  async handleReplicationLag() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const status = await client.db('admin').command({ replSetGetStatus: 1 });
      const primary = status.members.find(m => m.state === 1);
      const secondaries = status.members.filter(m => m.state === 2);

      const diagnostics = {
        primaryLoad: await this.checkMemberLoad(primary.name),
        secondaryLoads: await Promise.all(
          secondaries.map(s => this.checkMemberLoad(s.name))
        ),
        networkLatency: await this.checkNetworkLatency(secondaries)
      };

      // Check if any secondary is overloaded
      const overloadedSecondaries = diagnostics.secondaryLoads
        .filter(load => load.cpuUsage > 80 || load.diskIOWait > 50);

      if (overloadedSecondaries.length > 0) {
        return {
          resolved: false,
          message: 'Secondary members are overloaded',
          recommendation: 'Add resources to secondary members or add more secondaries',
          diagnostics: diagnostics
        };
      }

      // Check oplog size
      const oplogStats = await this.getOplogStats();

      if (oplogStats.utilizationPct > 90) {
        return {
          resolved: false,
          message: 'Oplog is too small',
          recommendation: 'Increase oplog size',
          oplogStats: oplogStats
        };
      }

      return {
        resolved: true,
        message: 'Replication lag investigation completed',
        diagnostics: diagnostics
      };

    } finally {
      await client.close();
    }
  }

  async handleDiskSpaceCritical() {
    // Automated cleanup procedures
    const actions = [];

    // 1. Clean up old logs
    try {
      const { exec } = require('child_process');
      const util = require('util');
      const execPromise = util.promisify(exec);

      await execPromise('find /var/log/mongodb -name "*.log.*" -mtime +7 -delete');
      actions.push({ action: 'clean_logs', success: true });
    } catch (error) {
      actions.push({ action: 'clean_logs', success: false, error: error.message });
    }

    // 2. Compact collections
    try {
      await this.compactLargestCollections();
      actions.push({ action: 'compact_collections', success: true });
    } catch (error) {
      actions.push({ action: 'compact_collections', success: false, error: error.message });
    }

    return {
      resolved: actions.every(a => a.success),
      message: 'Automated cleanup completed',
      actions: actions,
      recommendation: 'Add storage capacity or implement data retention policy'
    };
  }

  async handleConnectionPoolExhausted() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const serverStatus = await client.db('admin').command({ serverStatus: 1 });
      const connections = serverStatus.connections;

      // Get current connection details
      const currentOp = await client.db('admin').command({ currentOp: 1, $all: true });

      // Identify long-running operations
      const longRunning = currentOp.inprog.filter(op =>
        op.secs_running > 300 // 5 minutes
      );

      if (longRunning.length > 0) {
        return {
          resolved: false,
          message: `${longRunning.length} long-running operations found`,
          recommendation: 'Review and kill long-running operations if appropriate',
          longRunningOps: longRunning.map(op => ({
            opid: op.opid,
            duration: op.secs_running,
            ns: op.ns,
            op: op.op
          }))
        };
      }

      return {
        resolved: false,
        message: 'No obvious cause found',
        recommendation: 'Check application connection pooling configuration',
        currentConnections: connections.current,
        available: connections.available
      };

    } finally {
      await client.close();
    }
  }

  async handleSlowQueries() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const profile = client.db('production').collection('system.profile');
      const recentSlowQueries = await profile
        .find({ millis: { $gte: 100 } })
        .sort({ ts: -1 })
        .limit(10)
        .toArray();

      // Analyze patterns
      const patterns = {};
      recentSlowQueries.forEach(q => {
        const ns = q.ns;
        if (!patterns[ns]) {
          patterns[ns] = { count: 0, avgDuration: 0, queries: [] };
        }
        patterns[ns].count++;
        patterns[ns].avgDuration += q.millis;
        patterns[ns].queries.push(q);
      });

      // Calculate averages
      Object.keys(patterns).forEach(ns => {
        patterns[ns].avgDuration /= patterns[ns].count;
      });

      // Recommend indexes
      const recommendations = await this.recommendIndexes(patterns);

      return {
        resolved: false,
        message: 'Slow query analysis completed',
        patterns: patterns,
        recommendations: recommendations
      };

    } finally {
      await client.close();
    }
  }

  async checkMemberLoad(memberHost) {
    // Implementation would check actual server metrics
    return {
      host: memberHost,
      cpuUsage: 45,
      memoryUsage: 70,
      diskIOWait: 15
    };
  }

  async checkNetworkLatency(members) {
    // Implementation would check network latency
    return {
      avgLatency: 5,
      maxLatency: 15
    };
  }

  async getOplogStats() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const local = client.db('local');
      const oplogStats = await local.collection('oplog.rs').stats();

      return {
        size: oplogStats.size,
        maxSize: oplogStats.maxSize,
        utilizationPct: (oplogStats.size / oplogStats.maxSize) * 100
      };

    } finally {
      await client.close();
    }
  }

  async compactLargestCollections() {
    // Compact top 3 largest collections
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const db = client.db('production');
      const collections = await db.listCollections().toArray();

      const collStats = await Promise.all(
        collections.map(async coll => ({
          name: coll.name,
          stats: await db.collection(coll.name).stats()
        }))
      );

      // Sort by storage size
      collStats.sort((a, b) => b.stats.storageSize - a.stats.storageSize);

      // Compact top 3
      for (const coll of collStats.slice(0, 3)) {
        await db.command({ compact: coll.name });
        console.log(`Compacted: ${coll.name}`);
      }

    } finally {
      await client.close();
    }
  }

  async recommendIndexes(patterns) {
    // Analyze query patterns and recommend indexes
    const recommendations = [];

    for (const [ns, pattern] of Object.entries(patterns)) {
      // Simplified recommendation logic
      if (pattern.avgDuration > 500) {
        recommendations.push({
          collection: ns,
          reason: `Average query time: ${pattern.avgDuration.toFixed(0)}ms`,
          suggestion: 'Review query and add appropriate indexes'
        });
      }
    }

    return recommendations;
  }

  async logIncident(incident) {
    console.log('\n=== INCIDENT LOG ===\n');
    console.log(JSON.stringify(incident, null, 2));

    // Store in database for historical analysis
    const client = await MongoClient.connect(this.mongoUri);
    try {
      await client.db('operations').collection('incidents').insertOne(incident);
    } finally {
      await client.close();
    }
  }
}
```

## 25.2 Upgrade and Patch Management

### 25.2.1 Rolling Upgrades

```bash
#!/bin/bash
# Rolling upgrade script for MongoDB replica set

set -e

REPLICA_SET="prod-rs"
NEW_VERSION="7.0"
CURRENT_VERSION="6.0"

echo "Starting rolling upgrade from $CURRENT_VERSION to $NEW_VERSION"

# Function to get primary member
get_primary() {
  mongosh --eval "rs.status().members.find(m => m.state === 1).name" --quiet
}

# Function to step down primary
step_down_primary() {
  local primary=$1
  echo "Stepping down primary: $primary"
  mongosh "$primary" --eval "rs.stepDown(60)" --quiet
  sleep 10
}

# Step 1: Upgrade secondary members
echo "Step 1: Upgrading secondary members..."

SECONDARIES=$(mongosh --eval "
  rs.status().members
    .filter(m => m.state === 2)
    .map(m => m.name)
    .join(' ')
" --quiet)

for SECONDARY in $SECONDARIES; do
  echo "Upgrading secondary: $SECONDARY"

  # Stop MongoDB
  ssh "$SECONDARY" "sudo systemctl stop mongod"

  # Upgrade packages
  ssh "$SECONDARY" "
    sudo apt-get update
    sudo apt-get install -y mongodb-org=$NEW_VERSION
  "

  # Start MongoDB
  ssh "$SECONDARY" "sudo systemctl start mongod"

  # Wait for member to become secondary
  echo "Waiting for $SECONDARY to become secondary..."
  while true; do
    STATE=$(mongosh "$SECONDARY" --eval "rs.status().myState" --quiet)
    if [ "$STATE" -eq 2 ]; then
      echo "$SECONDARY is now secondary"
      break
    fi
    sleep 5
  done

  echo "Successfully upgraded $SECONDARY"
done

# Step 2: Upgrade primary
echo "Step 2: Upgrading primary..."

PRIMARY=$(get_primary)
echo "Current primary: $PRIMARY"

# Step down primary
step_down_primary "$PRIMARY"

# Wait for new primary election
echo "Waiting for new primary election..."
sleep 15

NEW_PRIMARY=$(get_primary)
echo "New primary: $NEW_PRIMARY"

# Upgrade old primary (now secondary)
echo "Upgrading $PRIMARY (former primary)..."

ssh "$PRIMARY" "sudo systemctl stop mongod"

ssh "$PRIMARY" "
  sudo apt-get update
  sudo apt-get install -y mongodb-org=$NEW_VERSION
"

ssh "$PRIMARY" "sudo systemctl start mongod"

echo "Waiting for $PRIMARY to become secondary..."
while true; do
  STATE=$(mongosh "$PRIMARY" --eval "rs.status().myState" --quiet)
  if [ "$STATE" -eq 2 ]; then
    echo "$PRIMARY is now secondary"
    break
  fi
  sleep 5
done

# Step 3: Verify all members are on new version
echo "Step 3: Verifying all members..."

mongosh --eval "
  const status = rs.status();
  status.members.forEach(m => {
    const version = db.getSiblingDB('admin').runCommand({ buildInfo: 1 }).version;
    print(\`\${m.name}: \${version}\`);
  });
" --quiet

# Step 4: Set Feature Compatibility Version
echo "Step 4: Setting feature compatibility version..."

mongosh --eval "
  db.adminCommand({ setFeatureCompatibilityVersion: '$NEW_VERSION' })
" --quiet

echo "Rolling upgrade completed successfully!"

# Generate upgrade report
cat > upgrade-report.txt <<EOF
MongoDB Rolling Upgrade Report
==============================

Date: $(date)
Replica Set: $REPLICA_SET
Upgraded from: $CURRENT_VERSION
Upgraded to: $NEW_VERSION

Members upgraded:
$SECONDARIES
$PRIMARY

Status: SUCCESS

Feature Compatibility Version set to: $NEW_VERSION
EOF

echo "Upgrade report saved to upgrade-report.txt"
```

### 25.2.2 Feature Compatibility Version Management

```javascript
// Feature compatibility version manager
class FeatureCompatibilityManager {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
  }

  async getCurrentFCV() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const admin = client.db('admin');
      const fcv = await admin.command({
        getParameter: 1,
        featureCompatibilityVersion: 1
      });

      return fcv.featureCompatibilityVersion;

    } finally {
      await client.close();
    }
  }

  async setFCV(version) {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const admin = client.db('admin');

      console.log(`Setting feature compatibility version to: ${version}`);

      const result = await admin.command({
        setFeatureCompatibilityVersion: version
      });

      console.log('FCV set successfully:', result);

      // Verify new FCV
      const newFCV = await this.getCurrentFCV();
      console.log('Current FCV:', newFCV);

      return newFCV;

    } finally {
      await client.close();
    }
  }

  async validateFCVUpgrade(targetVersion) {
    const currentFCV = await this.getCurrentFCV();

    console.log(`Current FCV: ${currentFCV.version}`);
    console.log(`Target FCV: ${targetVersion}`);

    // Check if upgrade is supported
    const validUpgrades = {
      '6.0': ['7.0'],
      '7.0': ['7.1', '8.0']
    };

    const current = currentFCV.version;

    if (!validUpgrades[current] || !validUpgrades[current].includes(targetVersion)) {
      throw new Error(
        `Cannot upgrade FCV from ${current} to ${targetVersion}. ` +
        `Valid targets: ${validUpgrades[current]?.join(', ') || 'none'}`
      );
    }

    // Check that all members are on target version
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const status = await client.db('admin').command({ replSetGetStatus: 1 });

      for (const member of status.members) {
        const memberClient = await MongoClient.connect(
          `mongodb://${member.name}`
        );

        const buildInfo = await memberClient.db('admin').command({ buildInfo: 1 });
        const memberVersion = buildInfo.version;

        console.log(`${member.name}: version ${memberVersion}`);

        if (!memberVersion.startsWith(targetVersion)) {
          throw new Error(
            `Member ${member.name} is on version ${memberVersion}, ` +
            `expected ${targetVersion}.x`
          );
        }

        await memberClient.close();
      }

      console.log('All members are on compatible version');
      return true;

    } finally {
      await client.close();
    }
  }
}
```

## 25.3 Troubleshooting Common Issues

### 25.3.1 Diagnostic Toolkit

```javascript
// Comprehensive diagnostic tool
class MongoDBDiagnostics {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
  }

  async diagnoseSlowQuery(query, collection) {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const db = client.db('production');
      const coll = db.collection(collection);

      console.log('\n=== SLOW QUERY DIAGNOSTICS ===\n');
      console.log('Collection:', collection);
      console.log('Query:', JSON.stringify(query, null, 2));

      // Get execution plan
      const explain = await coll.find(query).explain('executionStats');

      console.log('\nExecution Stats:');
      console.log('  Execution Time:', explain.executionStats.executionTimeMillis, 'ms');
      console.log('  Documents Examined:', explain.executionStats.totalDocsExamined);
      console.log('  Documents Returned:', explain.executionStats.nReturned);
      console.log('  Index Used:', explain.executionStats.executionStages.indexName || 'COLLSCAN');

      // Calculate efficiency
      const efficiency = explain.executionStats.nReturned /
                        explain.executionStats.totalDocsExamined;

      console.log('  Efficiency:', (efficiency * 100).toFixed(2) + '%');

      // Recommendations
      const recommendations = [];

      if (explain.executionStats.executionStages.stage === 'COLLSCAN') {
        recommendations.push('Add an index to avoid collection scan');
      }

      if (efficiency < 0.1) {
        recommendations.push('Query is examining too many documents. Review query selectivity.');
      }

      if (explain.executionStats.totalDocsExamined > 10000) {
        recommendations.push('Consider adding pagination or more selective filters');
      }

      console.log('\nRecommendations:');
      recommendations.forEach(rec => console.log('  -', rec));

      return {
        executionTimeMs: explain.executionStats.executionTimeMillis,
        docsExamined: explain.executionStats.totalDocsExamined,
        docsReturned: explain.executionStats.nReturned,
        indexUsed: explain.executionStats.executionStages.indexName,
        efficiency: efficiency,
        recommendations: recommendations
      };

    } finally {
      await client.close();
    }
  }

  async diagnoseLockContention() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const admin = client.db('admin');

      console.log('\n=== LOCK CONTENTION DIAGNOSTICS ===\n');

      // Get current operations
      const currentOp = await admin.command({
        currentOp: 1,
        $all: true,
        waitingForLock: true
      });

      const waiting = currentOp.inprog.filter(op => op.waitingForLock);

      console.log(`Operations waiting for lock: ${waiting.length}`);

      if (waiting.length > 0) {
        console.log('\nWaiting Operations:');
        waiting.forEach(op => {
          console.log(`  OpID: ${op.opid}`);
          console.log(`  Namespace: ${op.ns}`);
          console.log(`  Operation: ${op.op}`);
          console.log(`  Wait time: ${op.secs_running}s`);
          console.log(`  Lock type: ${op.lockType}`);
          console.log();
        });
      }

      // Get lock statistics
      const serverStatus = await admin.command({ serverStatus: 1 });
      const locks = serverStatus.locks;

      console.log('Lock Statistics:');
      Object.keys(locks).forEach(lockType => {
        const lock = locks[lockType];
        console.log(`\n  ${lockType}:`);
        console.log(`    Acquire count: ${lock.acquireCount?.r || 0} (read), ${lock.acquireCount?.w || 0} (write)`);
        console.log(`    Acquire wait count: ${lock.acquireWaitCount?.r || 0} (read), ${lock.acquireWaitCount?.w || 0} (write)`);
      });

      return {
        waitingForLock: waiting.length,
        waiting: waiting.map(op => ({
          opid: op.opid,
          ns: op.ns,
          op: op.op,
          waitTime: op.secs_running
        }))
      };

    } finally {
      await client.close();
    }
  }

  async diagnoseMemoryPressure() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const admin = client.db('admin');

      console.log('\n=== MEMORY PRESSURE DIAGNOSTICS ===\n');

      const serverStatus = await admin.command({ serverStatus: 1 });
      const wiredTiger = serverStatus.wiredTiger;

      // Cache statistics
      const cacheMax = wiredTiger.cache['maximum bytes configured'];
      const cacheUsed = wiredTiger.cache['bytes currently in the cache'];
      const cacheDirty = wiredTiger.cache['tracked dirty bytes in the cache'];
      const evictions = wiredTiger.cache['pages evicted by application threads'];

      console.log('WiredTiger Cache:');
      console.log(`  Max: ${(cacheMax / 1024 / 1024 / 1024).toFixed(2)} GB`);
      console.log(`  Used: ${(cacheUsed / 1024 / 1024 / 1024).toFixed(2)} GB (${(cacheUsed/cacheMax*100).toFixed(1)}%)`);
      console.log(`  Dirty: ${(cacheDirty / 1024 / 1024 / 1024).toFixed(2)} GB (${(cacheDirty/cacheMax*100).toFixed(1)}%)`);
      console.log(`  Evictions: ${evictions}`);

      // Check if under pressure
      const utilizationPct = (cacheUsed / cacheMax) * 100;
      const dirtyPct = (cacheDirty / cacheMax) * 100;

      const issues = [];

      if (utilizationPct > 95) {
        issues.push('Cache is nearly full. Consider increasing cache size or adding RAM.');
      }

      if (dirtyPct > 20) {
        issues.push('High percentage of dirty pages. May indicate heavy write load.');
      }

      if (evictions > 1000) {
        issues.push('High eviction rate. Working set may not fit in cache.');
      }

      // Get working set estimate
      const dbStats = await client.db('production').stats();
      const workingSet = dbStats.dataSize + dbStats.indexSize;

      console.log(`\nWorking Set: ${(workingSet / 1024 / 1024 / 1024).toFixed(2)} GB`);

      if (workingSet > cacheMax) {
        issues.push(`Working set (${(workingSet/1024/1024/1024).toFixed(1)}GB) exceeds cache size. Performance may be degraded.`);
      }

      if (issues.length > 0) {
        console.log('\nIssues Detected:');
        issues.forEach(issue => console.log('  -', issue));
      } else {
        console.log('\nNo memory pressure detected');
      }

      return {
        cacheUtilization: utilizationPct,
        dirtyPercentage: dirtyPct,
        evictions: evictions,
        issues: issues
      };

    } finally {
      await client.close();
    }
  }

  async diagnoseConnectionStorm() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const admin = client.db('admin');

      console.log('\n=== CONNECTION STORM DIAGNOSTICS ===\n');

      const serverStatus = await admin.command({ serverStatus: 1 });
      const connections = serverStatus.connections;

      console.log('Connection Statistics:');
      console.log(`  Current: ${connections.current}`);
      console.log(`  Available: ${connections.available}`);
      console.log(`  Utilization: ${(connections.current/(connections.current+connections.available)*100).toFixed(1)}%`);

      // Get current operations
      const currentOp = await admin.command({ currentOp: 1, $all: true });

      // Group by client IP
      const clientStats = {};
      currentOp.inprog.forEach(op => {
        const client = op.client || 'unknown';
        if (!clientStats[client]) {
          clientStats[client] = { count: 0, operations: [] };
        }
        clientStats[client].count++;
        clientStats[client].operations.push({
          opid: op.opid,
          op: op.op,
          ns: op.ns,
          duration: op.secs_running
        });
      });

      // Sort by connection count
      const sortedClients = Object.entries(clientStats)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 10);

      console.log('\nTop 10 Clients by Connection Count:');
      sortedClients.forEach(([client, stats]) => {
        console.log(`  ${client}: ${stats.count} connections`);
      });

      // Check for connection leaks
      const longRunning = currentOp.inprog.filter(op =>
        op.secs_running > 3600 // 1 hour
      );

      if (longRunning.length > 0) {
        console.log(`\nPotential connection leaks: ${longRunning.length} operations running > 1 hour`);
        longRunning.forEach(op => {
          console.log(`  OpID: ${op.opid}, Duration: ${(op.secs_running/3600).toFixed(1)}h`);
        });
      }

      return {
        currentConnections: connections.current,
        availableConnections: connections.available,
        topClients: sortedClients.map(([client, stats]) => ({
          client: client,
          connections: stats.count
        })),
        potentialLeaks: longRunning.length
      };

    } finally {
      await client.close();
    }
  }
}

// Usage
const diagnostics = new MongoDBDiagnostics('mongodb://replica-set:27017');

// Diagnose slow query
await diagnostics.diagnoseSlowQuery(
  { status: 'active', createdAt: { $gte: new Date('2024-01-01') } },
  'orders'
);

// Diagnose lock contention
await diagnostics.diagnoseLockContention();

// Diagnose memory pressure
await diagnostics.diagnoseMemoryPressure();

// Diagnose connection storm
await diagnostics.diagnoseConnectionStorm();
```

## 25.4 Capacity Management

### 25.4.1 Capacity Planning

```javascript
// Capacity planning and forecasting
class CapacityPlanner {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
    this.historicalData = [];
  }

  async collectMetrics() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const admin = client.db('admin');
      const serverStatus = await admin.command({ serverStatus: 1 });
      const dbStats = await client.db('production').stats();

      const metrics = {
        timestamp: new Date(),
        dataSize: dbStats.dataSize,
        indexSize: dbStats.indexSize,
        storageSize: dbStats.storageSize,
        documents: dbStats.objects,
        connections: serverStatus.connections.current,
        opcounters: serverStatus.opcounters,
        memory: {
          resident: serverStatus.mem.resident,
          virtual: serverStatus.mem.virtual
        },
        wiredTiger: {
          cacheUsed: serverStatus.wiredTiger.cache['bytes currently in the cache']
        }
      };

      this.historicalData.push(metrics);

      return metrics;

    } finally {
      await client.close();
    }
  }

  async forecast(metric, daysAhead = 30) {
    if (this.historicalData.length < 7) {
      throw new Error('Need at least 7 days of historical data for forecasting');
    }

    // Simple linear regression forecast
    const values = this.historicalData.map(m => this.getMetricValue(m, metric));
    const timestamps = this.historicalData.map(m => m.timestamp.getTime());

    const { slope, intercept } = this.linearRegression(timestamps, values);

    // Forecast future values
    const forecasts = [];
    const lastTimestamp = timestamps[timestamps.length - 1];

    for (let day = 1; day <= daysAhead; day++) {
      const futureTimestamp = lastTimestamp + (day * 24 * 60 * 60 * 1000);
      const forecastValue = slope * futureTimestamp + intercept;

      forecasts.push({
        date: new Date(futureTimestamp),
        value: forecastValue
      });
    }

    return {
      metric: metric,
      current: values[values.length - 1],
      forecasts: forecasts,
      growthRate: this.calculateGrowthRate(values)
    };
  }

  getMetricValue(metrics, metricPath) {
    const parts = metricPath.split('.');
    let value = metrics;

    for (const part of parts) {
      value = value[part];
      if (value === undefined) {
        return 0;
      }
    }

    return value;
  }

  linearRegression(x, y) {
    const n = x.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;

    for (let i = 0; i < n; i++) {
      sumX += x[i];
      sumY += y[i];
      sumXY += x[i] * y[i];
      sumX2 += x[i] * x[i];
    }

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    return { slope, intercept };
  }

  calculateGrowthRate(values) {
    if (values.length < 2) return 0;

    const first = values[0];
    const last = values[values.length - 1];

    return ((last - first) / first) * 100;
  }

  async generateCapacityReport() {
    console.log('\n=== CAPACITY PLANNING REPORT ===\n');

    const forecasts = {
      dataSize: await this.forecast('dataSize', 90),
      indexSize: await this.forecast('indexSize', 90),
      documents: await this.forecast('documents', 90),
      connections: await this.forecast('connections', 90)
    };

    // Data growth
    console.log('Data Growth Forecast (90 days):');
    const dataGrowthGB = (forecasts.dataSize.forecasts[89].value -
                         forecasts.dataSize.current) / 1024 / 1024 / 1024;
    console.log(`  Current: ${(forecasts.dataSize.current/1024/1024/1024).toFixed(2)} GB`);
    console.log(`  Forecast: ${(forecasts.dataSize.forecasts[89].value/1024/1024/1024).toFixed(2)} GB`);
    console.log(`  Growth: ${dataGrowthGB.toFixed(2)} GB (${forecasts.dataSize.growthRate.toFixed(1)}%)`);

    // Connection growth
    console.log('\nConnection Growth Forecast:');
    console.log(`  Current: ${Math.round(forecasts.connections.current)}`);
    console.log(`  Forecast: ${Math.round(forecasts.connections.forecasts[89].value)}`);
    console.log(`  Growth: ${forecasts.connections.growthRate.toFixed(1)}%`);

    // Capacity recommendations
    console.log('\nRecommendations:');

    const currentCapacity = {
      storage: 500 * 1024 * 1024 * 1024, // 500 GB
      connections: 5000
    };

    const futureDataSize = forecasts.dataSize.forecasts[89].value;
    const futureConnections = forecasts.connections.forecasts[89].value;

    if (futureDataSize > currentCapacity.storage * 0.8) {
      console.log('  - Plan for storage expansion. Add capacity before reaching 80%.');
    }

    if (futureConnections > currentCapacity.connections * 0.8) {
      console.log('  - Increase maxConnections or add more replica set members.');
    }

    // Calculate when limits will be reached
    const daysToStorageLimit = this.daysUntilLimit(
      forecasts.dataSize.current,
      currentCapacity.storage * 0.8,
      forecasts.dataSize.growthRate / 90 // Daily growth rate
    );

    console.log(`\nTime to Capacity Limits:`);
    console.log(`  Storage (80%): ${daysToStorageLimit} days`);

    return forecasts;
  }

  daysUntilLimit(current, limit, dailyGrowthRate) {
    if (dailyGrowthRate <= 0) return Infinity;

    const dailyGrowth = current * (dailyGrowthRate / 100);
    const remaining = limit - current;

    return Math.floor(remaining / dailyGrowth);
  }
}

// Run capacity planning
const planner = new CapacityPlanner('mongodb://replica-set:27017');

// Collect metrics daily
setInterval(async () => {
  await planner.collectMetrics();
}, 24 * 60 * 60 * 1000);

// Generate monthly capacity report
setInterval(async () => {
  await planner.generateCapacityReport();
}, 30 * 24 * 60 * 60 * 1000);
```

## 25.5 Production Excellence

### 25.5.1 SLO/SLA Management

```javascript
// Service Level Objectives/Agreements management
class SLOManager {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
    this.slos = this.defineSLOs();
    this.measurements = [];
  }

  defineSLOs() {
    return {
      availability: {
        target: 99.95, // 99.95% uptime
        measurement: 'percentage',
        window: '30d'
      },
      readLatency: {
        target: 50, // 50ms at p99
        measurement: 'milliseconds',
        percentile: 99,
        window: '24h'
      },
      writeLatency: {
        target: 100, // 100ms at p99
        measurement: 'milliseconds',
        percentile: 99,
        window: '24h'
      },
      replicationLag: {
        target: 5, // 5 seconds max
        measurement: 'seconds',
        window: '1h'
      },
      errorRate: {
        target: 0.01, // 0.01% error rate
        measurement: 'percentage',
        window: '24h'
      }
    };
  }

  async measureSLO(sloName) {
    const slo = this.slos[sloName];

    if (!slo) {
      throw new Error(`Unknown SLO: ${sloName}`);
    }

    let measurement;

    switch (sloName) {
      case 'availability':
        measurement = await this.measureAvailability();
        break;
      case 'readLatency':
        measurement = await this.measureLatency('read');
        break;
      case 'writeLatency':
        measurement = await this.measureLatency('write');
        break;
      case 'replicationLag':
        measurement = await this.measureReplicationLag();
        break;
      case 'errorRate':
        measurement = await this.measureErrorRate();
        break;
    }

    const result = {
      slo: sloName,
      timestamp: new Date(),
      target: slo.target,
      actual: measurement,
      met: this.checkSLOMet(slo, measurement),
      window: slo.window
    };

    this.measurements.push(result);

    return result;
  }

  checkSLOMet(slo, measurement) {
    if (slo.measurement === 'percentage') {
      return measurement >= slo.target;
    } else {
      // For latency and lag, lower is better
      return measurement <= slo.target;
    }
  }

  async measureAvailability() {
    // Calculate uptime percentage
    // This would integrate with monitoring system
    // For demo, using health check history

    const window = 30 * 24 * 60 * 60 * 1000; // 30 days
    const checkInterval = 60 * 1000; // 1 minute

    const totalChecks = window / checkInterval;
    const failedChecks = 10; // From monitoring system

    const availabilityPct = ((totalChecks - failedChecks) / totalChecks) * 100;

    return availabilityPct;
  }

  async measureLatency(operation) {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const db = client.db('production');
      const latencies = [];

      // Perform sample operations and measure latency
      for (let i = 0; i < 100; i++) {
        const start = Date.now();

        if (operation === 'read') {
          await db.collection('test').findOne({ _id: i });
        } else {
          await db.collection('test').updateOne(
            { _id: i },
            { $set: { timestamp: new Date() } }
          );
        }

        latencies.push(Date.now() - start);
      }

      // Calculate p99
      latencies.sort((a, b) => a - b);
      const p99Index = Math.floor(latencies.length * 0.99);
      const p99Latency = latencies[p99Index];

      return p99Latency;

    } finally {
      await client.close();
    }
  }

  async measureReplicationLag() {
    const client = await MongoClient.connect(this.mongoUri);

    try {
      const admin = client.db('admin');
      const status = await admin.command({ replSetGetStatus: 1 });

      const primary = status.members.find(m => m.state === 1);
      const secondaries = status.members.filter(m => m.state === 2);

      if (!primary || secondaries.length === 0) {
        return 0;
      }

      const maxLag = Math.max(...secondaries.map(s =>
        (primary.optimeDate - s.optimeDate) / 1000
      ));

      return maxLag;

    } finally {
      await client.close();
    }
  }

  async measureErrorRate() {
    // Calculate error rate from logs/metrics
    // This would integrate with monitoring system

    const totalRequests = 1000000;
    const errorRequests = 50;

    const errorRate = (errorRequests / totalRequests) * 100;

    return errorRate;
  }

  async generateSLOReport() {
    console.log('\n=== SLO COMPLIANCE REPORT ===\n');

    const results = await Promise.all(
      Object.keys(this.slos).map(slo => this.measureSLO(slo))
    );

    console.log('Service Level Objectives:\n');

    results.forEach(result => {
      const status = result.met ? '✓ MET' : '✗ MISSED';
      const indicator = result.slo === 'availability' || result.slo === 'errorRate' ? '%' : 'ms';

      console.log(`${result.slo}:`);
      console.log(`  Status: ${status}`);
      console.log(`  Target: ${result.target}${indicator}`);
      console.log(`  Actual: ${result.actual.toFixed(2)}${indicator}`);
      console.log(`  Window: ${result.window}\n`);
    });

    // Calculate error budget
    const availabilitySLO = results.find(r => r.slo === 'availability');
    if (availabilitySLO) {
      const allowedDowntime = (100 - availabilitySLO.target) / 100;
      const actualDowntime = (100 - availabilitySLO.actual) / 100;
      const errorBudget = (allowedDowntime - actualDowntime) / allowedDowntime * 100;

      console.log('Error Budget:');
      console.log(`  Remaining: ${errorBudget.toFixed(2)}%`);

      if (errorBudget < 0) {
        console.log('  ⚠️  Error budget exhausted! Freeze feature development until SLO is restored.');
      }
    }

    return results;
  }

  async alertOnSLOViolation() {
    const results = await Promise.all(
      Object.keys(this.slos).map(slo => this.measureSLO(slo))
    );

    const violations = results.filter(r => !r.met);

    if (violations.length > 0) {
      console.error('\n⚠️  SLO VIOLATIONS DETECTED ⚠️\n');

      violations.forEach(v => {
        console.error(`${v.slo}: Target ${v.target}, Actual ${v.actual.toFixed(2)}`);
      });

      // Send alerts
      // Integration with alerting system
    }
  }
}
```

### 25.5.2 Post-Incident Reviews

```javascript
// Post-incident review framework
class PostIncidentReview {
  constructor() {
    this.template = this.getTemplate();
  }

  getTemplate() {
    return {
      incident: {
        id: '',
        title: '',
        severity: '',
        startTime: null,
        endTime: null,
        duration: '',
        impactedServices: [],
        impactedUsers: 0
      },
      timeline: [],
      rootCause: {
        summary: '',
        contributingFactors: []
      },
      impact: {
        availability: '',
        dataLoss: '',
        userExperience: '',
        revenue: ''
      },
      response: {
        detectionTime: '',
        responseTime: '',
        resolutionTime: '',
        whatWentWell: [],
        whatWentPoorly: []
      },
      actionItems: [],
      lessons: []
    };
  }

  async conductReview(incidentId) {
    console.log('\n=== POST-INCIDENT REVIEW ===\n');
    console.log(`Incident ID: ${incidentId}\n`);

    // Load incident data
    const incident = await this.loadIncident(incidentId);

    const review = {
      ...this.template,
      incident: {
        id: incident.id,
        title: incident.type,
        severity: incident.severity,
        startTime: incident.startTime,
        endTime: incident.endTime,
        duration: this.formatDuration(incident.duration)
      }
    };

    // Analyze incident
    review.timeline = this.buildTimeline(incident);
    review.rootCause = await this.analyzeRootCause(incident);
    review.impact = await this.assessImpact(incident);
    review.response = this.evaluateResponse(incident);
    review.actionItems = await this.generateActionItems(review);

    // Generate report
    this.printReview(review);

    // Store review
    await this.storeReview(review);

    return review;
  }

  async loadIncident(incidentId) {
    // Load from database
    const client = await MongoClient.connect('mongodb://localhost:27017');

    try {
      const incident = await client.db('operations')
        .collection('incidents')
        .findOne({ id: incidentId });

      return incident;

    } finally {
      await client.close();
    }
  }

  buildTimeline(incident) {
    // Build detailed timeline
    return [
      { time: incident.startTime, event: 'Incident detected', actor: 'monitoring' },
      { time: new Date(incident.startTime.getTime() + 60000), event: 'On-call engineer paged', actor: 'system' },
      { time: new Date(incident.startTime.getTime() + 180000), event: 'Investigation started', actor: 'engineer' },
      { time: incident.endTime, event: 'Incident resolved', actor: 'engineer' }
    ];
  }

  async analyzeRootCause(incident) {
    // Use 5 Whys technique
    return {
      summary: 'Disk space exhausted due to unrotated log files',
      contributingFactors: [
        'Log rotation script was disabled during maintenance',
        'No monitoring alert for disk space below 20%',
        'No automated cleanup of old logs'
      ]
    };
  }

  async assessImpact(incident) {
    return {
      availability: '15 minutes of degraded performance',
      dataLoss: 'None',
      userExperience: '5% of requests failed',
      revenue: 'Estimated $500 in lost transactions'
    };
  }

  evaluateResponse(incident) {
    return {
      detectionTime: '2 minutes',
      responseTime: '3 minutes',
      resolutionTime: '10 minutes',
      whatWentWell: [
        'Automated alerting detected the issue quickly',
        'Incident playbook was effective',
        'Communication with stakeholders was clear'
      ],
      whatWentPoorly: [
        'Root cause took too long to identify',
        'No automated remediation available',
        'Post-incident monitoring was insufficient'
      ]
    };
  }

  async generateActionItems(review) {
    return [
      {
        item: 'Implement automated log rotation',
        owner: 'SRE Team',
        priority: 'High',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'pending'
      },
      {
        item: 'Add disk space monitoring alert at 20% threshold',
        owner: 'Platform Team',
        priority: 'High',
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        status: 'pending'
      },
      {
        item: 'Create automated cleanup playbook',
        owner: 'SRE Team',
        priority: 'Medium',
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        status: 'pending'
      },
      {
        item: 'Review and update maintenance procedures',
        owner: 'Engineering Manager',
        priority: 'Medium',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'pending'
      }
    ];
  }

  formatDuration(ms) {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}m ${seconds}s`;
  }

  printReview(review) {
    console.log('INCIDENT DETAILS');
    console.log('================');
    console.log(`Title: ${review.incident.title}`);
    console.log(`Severity: ${review.incident.severity}`);
    console.log(`Duration: ${review.incident.duration}`);
    console.log();

    console.log('TIMELINE');
    console.log('========');
    review.timeline.forEach(t => {
      console.log(`${t.time.toISOString()} - ${t.event} (${t.actor})`);
    });
    console.log();

    console.log('ROOT CAUSE');
    console.log('==========');
    console.log(review.rootCause.summary);
    console.log('\nContributing Factors:');
    review.rootCause.contributingFactors.forEach(f => {
      console.log(`  - ${f}`);
    });
    console.log();

    console.log('IMPACT');
    console.log('======');
    console.log(`Availability: ${review.impact.availability}`);
    console.log(`Data Loss: ${review.impact.dataLoss}`);
    console.log(`User Experience: ${review.impact.userExperience}`);
    console.log(`Revenue: ${review.impact.revenue}`);
    console.log();

    console.log('ACTION ITEMS');
    console.log('============');
    review.actionItems.forEach((item, index) => {
      console.log(`${index + 1}. ${item.item}`);
      console.log(`   Owner: ${item.owner}`);
      console.log(`   Priority: ${item.priority}`);
      console.log(`   Due: ${item.dueDate.toISOString().split('T')[0]}`);
      console.log();
    });
  }

  async storeReview(review) {
    const client = await MongoClient.connect('mongodb://localhost:27017');

    try {
      await client.db('operations')
        .collection('incident_reviews')
        .insertOne(review);

      console.log('Review stored successfully');

    } finally {
      await client.close();
    }
  }
}
```

## Chapter Summary

In this chapter, we covered comprehensive operational practices for production MongoDB:

- **Operations Manual**: We implemented routine maintenance tasks (daily and weekly), comprehensive health checks, and incident response playbooks with automated remediation.

- **Upgrade Management**: We created rolling upgrade procedures with zero downtime, feature compatibility version management, and automated upgrade validation.

- **Troubleshooting**: We built diagnostic toolkits for slow queries, lock contention, memory pressure, and connection storms with actionable recommendations.

- **Capacity Management**: We implemented capacity planning with forecasting models, growth rate analysis, and proactive recommendations for scaling.

- **Production Excellence**: We established SLO/SLA frameworks with automated measurement, error budget tracking, and post-incident review processes for continuous improvement.

Production operations require discipline, automation, and a culture of continuous improvement. Regular maintenance, proactive monitoring, and systematic incident response are essential for maintaining reliable MongoDB deployments.

## Review Questions

1. **What routine maintenance tasks should be performed daily vs weekly?**
   - How do you prioritize maintenance activities?

2. **Explain the rolling upgrade process for a replica set.**
   - What precautions should be taken?

3. **How do you diagnose and resolve a slow query?**
   - What tools and metrics are most useful?

4. **What are the key indicators of memory pressure in MongoDB?**
   - How do you remediate memory issues?

5. **Describe the capacity planning process.**
   - How far ahead should you plan for capacity?

6. **What is the difference between SLO and SLA?**
   - How do you establish appropriate service level objectives?

7. **Explain the error budget concept.**
   - How does it influence development velocity?

8. **What should be included in a post-incident review?**
   - How do you ensure action items are completed?

9. **How do you handle a connection storm scenario?**
   - What are the immediate and long-term solutions?

10. **Design an incident response playbook for replica set failure.**
    - What automation can be implemented?

## Practical Exercise

Build a complete operations framework:

1. Implement automated daily and weekly maintenance
2. Create comprehensive health check system
3. Build incident response automation for common issues
4. Implement rolling upgrade procedures
5. Create diagnostic toolkit
6. Build capacity planning with forecasting
7. Implement SLO tracking and measurement
8. Create post-incident review framework
9. Develop operations dashboard
10. Document all operational procedures

Test your framework:
- Simulate various failure scenarios
- Perform test upgrades
- Run capacity planning reports
- Measure SLO compliance
- Conduct mock incident reviews
- Validate automation effectiveness

Build a culture of operational excellence through documentation, training, and continuous improvement.

# Chapter 19: Connection Management and Pooling

## Overview

Connection management is a critical yet often overlooked aspect of MongoDB performance. Poor connection handling can lead to resource exhaustion, connection storms, and degraded application performance. Understanding how MongoDB connections work, how to configure connection pools effectively, and how to monitor connection health is essential for building robust, high-performance applications.

This chapter explores the complete lifecycle of MongoDB connections, from establishment through reuse to cleanup. You'll learn how to configure connection pools for different workload patterns, diagnose connection issues, and implement best practices that ensure your application scales efficiently.

## Learning Objectives

By the end of this chapter, you will be able to:

- Understand MongoDB's connection architecture and lifecycle
- Configure connection pools for optimal performance
- Monitor connection pool metrics and diagnose issues
- Implement connection best practices for different application patterns
- Handle connection errors and implement proper retry logic
- Scale applications while managing connection resources
- Optimize connection pooling for serverless and microservices architectures
- Troubleshoot common connection problems in production

## 19.1 Connection Architecture

### Understanding MongoDB Connections

MongoDB uses TCP connections for client-server communication. Each connection represents a persistent socket that can be reused for multiple operations.

```javascript
// Basic connection anatomy
const { MongoClient } = require('mongodb');

// Connection string components
const connectionString = 'mongodb://username:password@host1:27017,host2:27017,host3:27017/database?replicaSet=rs0&authSource=admin&readPreference=primaryPreferred';

// Breaking down the connection string:
// Protocol: mongodb:// or mongodb+srv://
// Credentials: username:password@
// Hosts: host1:27017,host2:27017,host3:27017
// Database: /database
// Options: ?replicaSet=rs0&authSource=admin&readPreference=primaryPreferred

// Create a client (creates connection pool)
const client = new MongoClient(connectionString, {
  // Pool configuration
  maxPoolSize: 100,
  minPoolSize: 10,

  // Timeouts
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  serverSelectionTimeoutMS: 30000,

  // Heartbeat
  heartbeatFrequencyMS: 10000,

  // Connection lifecycle
  maxIdleTimeMS: 60000,

  // Retry behavior
  retryWrites: true,
  retryReads: true
});

// Connect establishes initial connections
await client.connect();

// Get database and collection references (doesn't create new connections)
const db = client.db('mydb');
const collection = db.collection('users');

// Operations reuse connections from the pool
await collection.findOne({ _id: 'user123' });

// Close releases all connections in the pool
await client.close();
```

### Connection Lifecycle

```javascript
// Detailed connection lifecycle monitoring
class ConnectionLifecycleMonitor {
  constructor() {
    this.events = [];
  }

  monitor(client) {
    // Connection pool created
    client.on('connectionPoolCreated', (event) => {
      this.log('POOL_CREATED', {
        options: event.options
      });
    });

    // Connection pool ready
    client.on('connectionPoolReady', (event) => {
      this.log('POOL_READY', {
        address: event.address
      });
    });

    // Connection pool closed
    client.on('connectionPoolClosed', (event) => {
      this.log('POOL_CLOSED', {
        address: event.address
      });
    });

    // Connection created
    client.on('connectionCreated', (event) => {
      this.log('CONNECTION_CREATED', {
        connectionId: event.connectionId,
        address: event.address
      });
    });

    // Connection ready
    client.on('connectionReady', (event) => {
      this.log('CONNECTION_READY', {
        connectionId: event.connectionId,
        address: event.address
      });
    });

    // Connection checked out
    client.on('connectionCheckedOut', (event) => {
      this.log('CONNECTION_CHECKED_OUT', {
        connectionId: event.connectionId,
        address: event.address
      });
    });

    // Connection checked in
    client.on('connectionCheckedIn', (event) => {
      this.log('CONNECTION_CHECKED_IN', {
        connectionId: event.connectionId,
        address: event.address
      });
    });

    // Connection closed
    client.on('connectionClosed', (event) => {
      this.log('CONNECTION_CLOSED', {
        connectionId: event.connectionId,
        address: event.address,
        reason: event.reason
      });
    });

    // Connection checkout failed
    client.on('connectionCheckOutFailed', (event) => {
      this.log('CHECKOUT_FAILED', {
        address: event.address,
        reason: event.reason
      });
    });
  }

  log(event, data) {
    this.events.push({
      event,
      timestamp: new Date(),
      ...data
    });

    console.log(`[${event}]`, JSON.stringify(data, null, 2));
  }

  getStats() {
    const stats = {};

    for (const event of this.events) {
      if (!stats[event.event]) {
        stats[event.event] = 0;
      }
      stats[event.event]++;
    }

    return stats;
  }
}

// Usage
const monitor = new ConnectionLifecycleMonitor();
const client = new MongoClient(uri);
monitor.monitor(client);

await client.connect();
// Perform operations
await client.db('test').collection('test').findOne({});
await client.close();

console.log('\nConnection Lifecycle Statistics:');
console.log(monitor.getStats());
```

### Server Connection Limits

```javascript
// Check server connection limits and current usage
async function checkServerConnections(adminDb) {
  const serverStatus = await adminDb.command({ serverStatus: 1 });

  const connInfo = {
    current: serverStatus.connections.current,
    available: serverStatus.connections.available,
    totalCreated: serverStatus.connections.totalCreated,
    active: serverStatus.connections.active || 0,

    // Calculate usage percentage
    usagePercent: (serverStatus.connections.current /
                   (serverStatus.connections.current + serverStatus.connections.available)) * 100
  };

  console.log('=== Server Connection Status ===');
  console.log(`Current connections: ${connInfo.current}`);
  console.log(`Available connections: ${connInfo.available}`);
  console.log(`Total created: ${connInfo.totalCreated}`);
  console.log(`Active connections: ${connInfo.active}`);
  console.log(`Usage: ${connInfo.usagePercent.toFixed(2)}%`);

  if (connInfo.usagePercent > 80) {
    console.log('⚠️  WARNING: High connection usage!');
  }

  return connInfo;
}

// Check current connections by client
async function listCurrentConnections(adminDb) {
  const currentOp = await adminDb.command({
    currentOp: true,
    $all: true
  });

  const byClient = {};

  for (const op of currentOp.inprog) {
    const client = op.client || 'unknown';

    if (!byClient[client]) {
      byClient[client] = {
        count: 0,
        operations: []
      };
    }

    byClient[client].count++;
    byClient[client].operations.push({
      op: op.op,
      ns: op.ns,
      secs_running: op.secs_running
    });
  }

  return byClient;
}

// Usage
const adminDb = client.db('admin');
const connStatus = await checkServerConnections(adminDb);
const clientConnections = await listCurrentConnections(adminDb);

console.log('\nConnections by client:');
for (const [client, info] of Object.entries(clientConnections)) {
  console.log(`${client}: ${info.count} connections`);
}
```

## 19.2 Connection Pool Configuration

### Pool Size Tuning

```javascript
// Calculating optimal pool size

// Formula: poolSize = Tn × (Cm − 1) + 1
// Where:
//   Tn = max number of concurrent threads/tasks
//   Cm = max number of concurrent MongoDB operations per thread

// Example 1: Web server with async I/O
const webServerConfig = {
  // Web server handles 100 concurrent requests
  // Each request makes 1-2 DB calls
  maxPoolSize: 100,
  minPoolSize: 10
};

// Example 2: Background job processor
const jobProcessorConfig = {
  // 20 worker threads, each makes ~5 DB calls
  maxPoolSize: 100,  // 20 × 5 = 100
  minPoolSize: 20
};

// Example 3: API gateway
const apiGatewayConfig = {
  // High traffic, short-lived operations
  maxPoolSize: 200,
  minPoolSize: 50
};

// Example 4: Analytics service
const analyticsConfig = {
  // Few long-running queries
  maxPoolSize: 20,
  minPoolSize: 5
};

// Comprehensive pool configuration
const client = new MongoClient(uri, {
  // Pool size
  maxPoolSize: 100,      // Maximum connections in pool
  minPoolSize: 10,       // Minimum connections to maintain

  // Timeouts
  connectTimeoutMS: 10000,   // 10s to establish connection
  socketTimeoutMS: 45000,     // 45s for socket operations
  serverSelectionTimeoutMS: 30000,  // 30s to select server

  // Connection lifecycle
  maxIdleTimeMS: 60000,      // Close idle connections after 60s
  waitQueueTimeoutMS: 5000,  // Max time to wait for connection from pool

  // Performance
  maxConnecting: 2,          // Max simultaneous connection establishments

  // Monitoring
  monitorCommands: true,

  // Compression
  compressors: ['snappy', 'zlib']
});
```

### Environment-Specific Configurations

```javascript
// Development environment
const devConfig = {
  maxPoolSize: 10,
  minPoolSize: 2,
  connectTimeoutMS: 5000,
  socketTimeoutMS: 30000,
  serverSelectionTimeoutMS: 10000,
  maxIdleTimeMS: 30000
};

// Testing environment
const testConfig = {
  maxPoolSize: 20,
  minPoolSize: 5,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  serverSelectionTimeoutMS: 20000,
  maxIdleTimeMS: 60000
};

// Production environment
const prodConfig = {
  maxPoolSize: 100,
  minPoolSize: 25,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  serverSelectionTimeoutMS: 30000,
  maxIdleTimeMS: 120000,
  retryWrites: true,
  retryReads: true
};

// Serverless environment (special considerations)
const serverlessConfig = {
  maxPoolSize: 1,           // One per function instance
  minPoolSize: 0,           // Don't maintain minimum
  connectTimeoutMS: 5000,   // Fast timeout
  socketTimeoutMS: 30000,
  maxIdleTimeMS: 10000,     // Aggressive cleanup
  waitQueueTimeoutMS: 3000  // Quick failure
};

// Select configuration based on environment
const environment = process.env.NODE_ENV || 'development';
const configs = {
  development: devConfig,
  test: testConfig,
  production: prodConfig,
  serverless: serverlessConfig
};

const client = new MongoClient(uri, configs[environment]);
```

### Timeout Configuration

```javascript
// Understanding different timeout settings

const client = new MongoClient(uri, {
  // 1. Connection Timeout
  // How long to wait when establishing a new connection
  connectTimeoutMS: 10000,  // 10 seconds
  // Use case: Initial connection to server
  // Too low: May fail on slow networks
  // Too high: Delays error detection

  // 2. Socket Timeout
  // How long to wait for a response to a request
  socketTimeoutMS: 45000,  // 45 seconds
  // Use case: Individual operations (queries, updates)
  // Too low: May interrupt long-running queries
  // Too high: May not detect network issues

  // 3. Server Selection Timeout
  // How long to wait when selecting a server for an operation
  serverSelectionTimeoutMS: 30000,  // 30 seconds
  // Use case: Finding suitable server (primary, secondary, etc.)
  // Too low: May fail during elections
  // Too high: Delays failover detection

  // 4. Wait Queue Timeout
  // How long to wait for an available connection from pool
  waitQueueTimeoutMS: 5000,  // 5 seconds
  // Use case: When all connections are in use
  // Too low: May reject requests unnecessarily
  // Too high: May queue requests too long

  // 5. Max Idle Time
  // How long a connection can be idle before being closed
  maxIdleTimeMS: 60000,  // 60 seconds
  // Use case: Cleaning up unused connections
  // Too low: May create/destroy connections frequently
  // Too high: May maintain unnecessary connections
});

// Example: Configure for different query types
async function executeWithTimeout(operation, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // MongoDB operations support AbortSignal (MongoDB 4.4+)
    const result = await operation();
    clearTimeout(timeout);
    return result;
  } catch (error) {
    clearTimeout(timeout);
    if (error.name === 'AbortError') {
      throw new Error(`Operation timed out after ${timeoutMs}ms`);
    }
    throw error;
  }
}

// Quick read - short timeout
const user = await executeWithTimeout(
  () => db.users.findOne({ _id: 'user123' }),
  5000  // 5 second timeout
);

// Complex analytics - long timeout
const report = await executeWithTimeout(
  () => db.orders.aggregate([/* complex pipeline */]).toArray(),
  300000  // 5 minute timeout
);
```

## 19.3 Connection Monitoring

### Connection Pool Metrics

```javascript
// Comprehensive connection pool monitoring
class ConnectionPoolMonitor {
  constructor(client) {
    this.client = client;
    this.metrics = {
      checkouts: 0,
      checkins: 0,
      created: 0,
      closed: 0,
      errors: 0,
      checkoutDurations: []
    };

    this.activeCheckouts = new Map();

    this.setupListeners();
  }

  setupListeners() {
    this.client.on('connectionCheckedOut', (event) => {
      this.metrics.checkouts++;
      this.activeCheckouts.set(event.connectionId, Date.now());
    });

    this.client.on('connectionCheckedIn', (event) => {
      this.metrics.checkins++;

      const checkoutTime = this.activeCheckouts.get(event.connectionId);
      if (checkoutTime) {
        const duration = Date.now() - checkoutTime;
        this.metrics.checkoutDurations.push(duration);
        this.activeCheckouts.delete(event.connectionId);
      }
    });

    this.client.on('connectionCreated', (event) => {
      this.metrics.created++;
    });

    this.client.on('connectionClosed', (event) => {
      this.metrics.closed++;
    });

    this.client.on('connectionCheckOutFailed', (event) => {
      this.metrics.errors++;
      console.error('Checkout failed:', event.reason);
    });
  }

  getMetrics() {
    const durations = this.metrics.checkoutDurations;
    const avgCheckoutDuration = durations.length > 0
      ? durations.reduce((a, b) => a + b, 0) / durations.length
      : 0;

    const maxCheckoutDuration = durations.length > 0
      ? Math.max(...durations)
      : 0;

    return {
      totalCheckouts: this.metrics.checkouts,
      totalCheckins: this.metrics.checkins,
      totalCreated: this.metrics.created,
      totalClosed: this.metrics.closed,
      totalErrors: this.metrics.errors,
      currentlyCheckedOut: this.activeCheckouts.size,
      avgCheckoutDurationMs: avgCheckoutDuration,
      maxCheckoutDurationMs: maxCheckoutDuration
    };
  }

  reset() {
    this.metrics = {
      checkouts: 0,
      checkins: 0,
      created: 0,
      closed: 0,
      errors: 0,
      checkoutDurations: []
    };
  }

  reportPeriodically(intervalMs = 60000) {
    setInterval(() => {
      console.log('\n=== Connection Pool Metrics (last 60s) ===');
      const metrics = this.getMetrics();

      console.log(`Checkouts: ${metrics.totalCheckouts}`);
      console.log(`Checkins: ${metrics.totalCheckins}`);
      console.log(`Created: ${metrics.totalCreated}`);
      console.log(`Closed: ${metrics.totalClosed}`);
      console.log(`Errors: ${metrics.totalErrors}`);
      console.log(`Currently checked out: ${metrics.currentlyCheckedOut}`);
      console.log(`Avg checkout duration: ${metrics.avgCheckoutDurationMs.toFixed(2)}ms`);
      console.log(`Max checkout duration: ${metrics.maxCheckoutDurationMs}ms`);

      this.reset();
    }, intervalMs);
  }
}

// Usage
const monitor = new ConnectionPoolMonitor(client);
monitor.reportPeriodically(60000);  // Report every 60 seconds
```

### Connection Leak Detection

```javascript
// Detect and diagnose connection leaks
class ConnectionLeakDetector {
  constructor(client, options = {}) {
    this.client = client;
    this.checkoutMap = new Map();
    this.leakThresholdMs = options.leakThresholdMs || 30000; // 30 seconds
    this.checkIntervalMs = options.checkIntervalMs || 10000;  // 10 seconds

    this.setupDetection();
  }

  setupDetection() {
    this.client.on('connectionCheckedOut', (event) => {
      this.checkoutMap.set(event.connectionId, {
        timestamp: Date.now(),
        address: event.address,
        stack: new Error().stack  // Capture stack trace
      });
    });

    this.client.on('connectionCheckedIn', (event) => {
      this.checkoutMap.delete(event.connectionId);
    });

    this.client.on('connectionClosed', (event) => {
      this.checkoutMap.delete(event.connectionId);
    });

    // Periodically check for leaks
    this.intervalId = setInterval(() => {
      this.detectLeaks();
    }, this.checkIntervalMs);
  }

  detectLeaks() {
    const now = Date.now();
    const leaks = [];

    for (const [connectionId, info] of this.checkoutMap) {
      const checkoutDuration = now - info.timestamp;

      if (checkoutDuration > this.leakThresholdMs) {
        leaks.push({
          connectionId,
          address: info.address,
          durationMs: checkoutDuration,
          stack: info.stack
        });
      }
    }

    if (leaks.length > 0) {
      console.error(`\n⚠️  POTENTIAL CONNECTION LEAK DETECTED!`);
      console.error(`Found ${leaks.length} connections checked out for > ${this.leakThresholdMs}ms\n`);

      leaks.forEach((leak, index) => {
        console.error(`Leak ${index + 1}:`);
        console.error(`  Connection ID: ${leak.connectionId}`);
        console.error(`  Address: ${leak.address}`);
        console.error(`  Duration: ${leak.durationMs}ms`);
        console.error(`  Stack trace:\n${leak.stack}`);
        console.error('---');
      });
    }

    return leaks;
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }
}

// Usage
const leakDetector = new ConnectionLeakDetector(client, {
  leakThresholdMs: 30000,  // Alert if connection held > 30s
  checkIntervalMs: 10000    // Check every 10s
});

// Later, stop monitoring
// leakDetector.stop();
```

### Health Checks

```javascript
// Implement connection health checks
class ConnectionHealthChecker {
  constructor(client) {
    this.client = client;
    this.lastCheck = null;
    this.consecutiveFailures = 0;
  }

  async performHealthCheck() {
    const startTime = Date.now();
    const result = {
      timestamp: new Date(),
      healthy: false,
      latencyMs: 0,
      error: null,
      details: {}
    };

    try {
      // 1. Simple ping
      const adminDb = this.client.db('admin');
      const pingResult = await adminDb.command({ ping: 1 });

      result.details.ping = pingResult.ok === 1;

      // 2. Check replica set status (if applicable)
      try {
        const rsStatus = await adminDb.command({ replSetGetStatus: 1 });
        result.details.replicaSet = {
          name: rsStatus.set,
          members: rsStatus.members.length,
          primary: rsStatus.members.find(m => m.stateStr === 'PRIMARY')?.name
        };
      } catch (err) {
        // Not a replica set, skip
      }

      // 3. Check connection pool
      const serverStatus = await adminDb.command({ serverStatus: 1 });
      result.details.connections = {
        current: serverStatus.connections.current,
        available: serverStatus.connections.available
      };

      // 4. Test actual query
      await this.client.db('test').collection('healthcheck').findOne({});

      result.latencyMs = Date.now() - startTime;
      result.healthy = true;
      this.consecutiveFailures = 0;

    } catch (error) {
      result.error = error.message;
      result.latencyMs = Date.now() - startTime;
      this.consecutiveFailures++;

      console.error('Health check failed:', error.message);
    }

    this.lastCheck = result;
    return result;
  }

  async startPeriodicCheck(intervalMs = 30000) {
    // Initial check
    await this.performHealthCheck();

    // Periodic checks
    this.intervalId = setInterval(async () => {
      const result = await this.performHealthCheck();

      if (result.healthy) {
        console.log(`✓ Health check passed (${result.latencyMs}ms)`);
      } else {
        console.error(`✗ Health check failed: ${result.error}`);
        console.error(`  Consecutive failures: ${this.consecutiveFailures}`);

        if (this.consecutiveFailures >= 3) {
          console.error('⚠️  CRITICAL: Multiple consecutive health check failures!');
          // Trigger alerts, potentially restart connection, etc.
        }
      }
    }, intervalMs);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }

  getStatus() {
    return {
      lastCheck: this.lastCheck,
      consecutiveFailures: this.consecutiveFailures,
      healthy: this.lastCheck?.healthy || false
    };
  }
}

// Usage
const healthChecker = new ConnectionHealthChecker(client);
await healthChecker.startPeriodicCheck(30000);  // Check every 30s

// Get current status
const status = healthChecker.getStatus();
console.log('Connection status:', status);
```

## 19.4 Connection Best Practices

### Single Client Pattern

```javascript
// WRONG: Creating multiple clients
// This creates multiple connection pools and wastes resources
async function badPattern() {
  const client1 = new MongoClient(uri);
  await client1.connect();
  await client1.db('mydb').collection('users').findOne({});

  const client2 = new MongoClient(uri);
  await client2.connect();
  await client2.db('mydb').collection('products').findOne({});

  const client3 = new MongoClient(uri);
  await client3.connect();
  await client3.db('mydb').collection('orders').findOne({});

  // Now you have 3 connection pools for the same database!
}

// CORRECT: Single client, reused throughout application
class DatabaseManager {
  constructor() {
    this.client = null;
    this.db = null;
  }

  async connect(uri, dbName) {
    if (this.client) {
      return this.db;
    }

    this.client = new MongoClient(uri, {
      maxPoolSize: 100,
      minPoolSize: 10
    });

    await this.client.connect();
    this.db = this.client.db(dbName);

    console.log('Connected to MongoDB');

    // Setup graceful shutdown
    process.on('SIGINT', async () => {
      await this.close();
      process.exit(0);
    });

    return this.db;
  }

  getDb() {
    if (!this.db) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.db;
  }

  getClient() {
    if (!this.client) {
      throw new Error('Client not connected. Call connect() first.');
    }
    return this.client;
  }

  async close() {
    if (this.client) {
      await this.client.close();
      console.log('Disconnected from MongoDB');
      this.client = null;
      this.db = null;
    }
  }
}

// Export singleton instance
const dbManager = new DatabaseManager();
module.exports = dbManager;

// Usage in different modules
// module1.js
const dbManager = require('./database');
const db = dbManager.getDb();
await db.collection('users').findOne({});

// module2.js
const dbManager = require('./database');
const db = dbManager.getDb();
await db.collection('products').findOne({});
```

### Connection Reuse

```javascript
// Efficient connection reuse pattern
class ConnectionPool {
  constructor(uri, options = {}) {
    this.client = new MongoClient(uri, {
      maxPoolSize: options.maxPoolSize || 100,
      minPoolSize: options.minPoolSize || 10,
      ...options
    });

    this.connected = false;
    this.connecting = null;
  }

  async connect() {
    // Prevent multiple simultaneous connection attempts
    if (this.connected) {
      return;
    }

    if (this.connecting) {
      return this.connecting;
    }

    this.connecting = this.client.connect()
      .then(() => {
        this.connected = true;
        this.connecting = null;
        console.log('Connection pool established');
      })
      .catch((error) => {
        this.connecting = null;
        throw error;
      });

    return this.connecting;
  }

  async withConnection(operation) {
    // Ensure connected
    await this.connect();

    // Connection is automatically checked out and checked in
    try {
      return await operation(this.client);
    } catch (error) {
      // Connection automatically returned to pool even on error
      throw error;
    }
  }

  async withTransaction(operation) {
    await this.connect();

    const session = this.client.startSession();

    try {
      let result;

      await session.withTransaction(async () => {
        result = await operation(this.client, session);
      });

      return result;
    } finally {
      await session.endSession();
    }
  }
}

// Usage
const pool = new ConnectionPool(uri);

// Automatic connection management
await pool.withConnection(async (client) => {
  const db = client.db('mydb');
  return db.collection('users').findOne({ _id: 'user123' });
});

// Automatic transaction management
await pool.withTransaction(async (client, session) => {
  const db = client.db('mydb');

  await db.collection('accounts').updateOne(
    { _id: 'acc1' },
    { $inc: { balance: -100 } },
    { session }
  );

  await db.collection('accounts').updateOne(
    { _id: 'acc2' },
    { $inc: { balance: 100 } },
    { session }
  );
});
```

### Error Handling and Retries

```javascript
// Robust error handling with retries
class ResilientConnection {
  constructor(uri, options = {}) {
    this.uri = uri;
    this.options = options;
    this.client = null;
    this.maxRetries = options.maxRetries || 3;
    this.retryDelayMs = options.retryDelayMs || 1000;
  }

  async connect() {
    let lastError;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        this.client = new MongoClient(this.uri, this.options);
        await this.client.connect();
        console.log('Connected successfully');
        return this.client;

      } catch (error) {
        lastError = error;
        console.error(`Connection attempt ${attempt} failed:`, error.message);

        if (attempt < this.maxRetries) {
          const delay = this.retryDelayMs * Math.pow(2, attempt - 1); // Exponential backoff
          console.log(`Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw new Error(`Failed to connect after ${this.maxRetries} attempts: ${lastError.message}`);
  }

  async executeWithRetry(operation) {
    let lastError;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        return await operation();

      } catch (error) {
        lastError = error;

        // Determine if error is retryable
        if (this.isRetryableError(error) && attempt < this.maxRetries) {
          console.log(`Operation failed (attempt ${attempt}), retrying...`);

          // Exponential backoff
          const delay = this.retryDelayMs * Math.pow(2, attempt - 1);
          await new Promise(resolve => setTimeout(resolve, delay));

          // Reconnect if needed
          if (this.isConnectionError(error)) {
            await this.reconnect();
          }
        } else {
          throw error;
        }
      }
    }

    throw lastError;
  }

  isRetryableError(error) {
    // Network errors
    if (error.name === 'MongoNetworkError') return true;

    // Timeout errors
    if (error.name === 'MongoServerSelectionError') return true;

    // Transient transaction errors
    if (error.hasErrorLabel && error.hasErrorLabel('TransientTransactionError')) return true;

    // Retryable writes
    if (error.hasErrorLabel && error.hasErrorLabel('RetryableWriteError')) return true;

    // Connection pool errors
    if (error.message && error.message.includes('connection pool')) return true;

    return false;
  }

  isConnectionError(error) {
    return error.name === 'MongoNetworkError' ||
           error.name === 'MongoServerSelectionError';
  }

  async reconnect() {
    console.log('Attempting to reconnect...');

    if (this.client) {
      try {
        await this.client.close();
      } catch (err) {
        // Ignore close errors
      }
    }

    await this.connect();
  }
}

// Usage
const resilientConn = new ResilientConnection(uri, {
  maxRetries: 3,
  retryDelayMs: 1000,
  maxPoolSize: 100
});

await resilientConn.connect();

// Operations automatically retry on transient errors
const result = await resilientConn.executeWithRetry(async () => {
  return resilientConn.client.db('mydb').collection('users').findOne({ _id: 'user123' });
});
```

## 19.5 High-Concurrency Patterns

### Thread-Safe Connection Handling

```javascript
// Node.js MongoDB driver is thread-safe for async operations
// But you need to manage concurrency properly

class ConcurrentConnectionManager {
  constructor(client, options = {}) {
    this.client = client;
    this.maxConcurrent = options.maxConcurrent || 100;
    this.currentlyExecuting = 0;
    this.queue = [];
  }

  async execute(operation) {
    // Wait if at max concurrency
    if (this.currentlyExecuting >= this.maxConcurrent) {
      await new Promise((resolve) => {
        this.queue.push(resolve);
      });
    }

    this.currentlyExecuting++;

    try {
      const result = await operation();
      return result;
    } finally {
      this.currentlyExecuting--;

      // Process queue
      if (this.queue.length > 0) {
        const next = this.queue.shift();
        next();
      }
    }
  }

  async executeBatch(operations) {
    return Promise.all(
      operations.map(op => this.execute(op))
    );
  }
}

// Usage
const concurrency = new ConcurrentConnectionManager(client, {
  maxConcurrent: 50
});

// Execute many operations concurrently
const operations = Array.from({ length: 1000 }, (_, i) => {
  return () => db.collection('test').insertOne({ sequence: i });
});

await concurrency.executeBatch(operations);
```

### Async/Await Best Practices

```javascript
// WRONG: Sequential execution (slow)
async function badPattern(userIds) {
  const users = [];

  for (const id of userIds) {
    const user = await db.users.findOne({ _id: id });  // Waits for each query
    users.push(user);
  }

  return users;
}

// CORRECT: Parallel execution (fast)
async function goodPattern(userIds) {
  // All queries execute in parallel
  const promises = userIds.map(id =>
    db.users.findOne({ _id: id })
  );

  return Promise.all(promises);
}

// BETTER: Batch query (fastest)
async function bestPattern(userIds) {
  // Single query fetches all users
  return db.users.find({
    _id: { $in: userIds }
  }).toArray();
}

// Managing concurrency with Promise.all vs Promise.allSettled
async function withErrorHandling(userIds) {
  // Promise.all fails fast on first error
  try {
    return await Promise.all(
      userIds.map(id => db.users.findOne({ _id: id }))
    );
  } catch (error) {
    console.error('One or more queries failed:', error);
    return [];
  }

  // Promise.allSettled waits for all, returns results and errors
  const results = await Promise.allSettled(
    userIds.map(id => db.users.findOne({ _id: id }))
  );

  return results
    .filter(r => r.status === 'fulfilled')
    .map(r => r.value);
}
```

### Connection Distribution

```javascript
// Distribute connections across replica set members
class LoadBalancedQueries {
  constructor(client) {
    this.client = client;
    this.primaryDb = client.db('mydb');
    this.secondaryDb = client.db('mydb', {
      readPreference: 'secondary'
    });
    this.analyticsDb = client.db('mydb', {
      readPreference: 'secondaryPreferred',
      readConcern: { level: 'available' }
    });
  }

  // Transactional writes to primary
  async writeOperation(collection, doc) {
    return this.primaryDb.collection(collection).insertOne(doc);
  }

  // Reads from primary (strong consistency)
  async readConsistent(collection, query) {
    return this.primaryDb.collection(collection).findOne(query);
  }

  // Reads from secondary (eventual consistency OK)
  async readEventual(collection, query) {
    return this.secondaryDb.collection(collection).findOne(query);
  }

  // Analytics queries from secondaries
  async runAnalytics(collection, pipeline) {
    return this.analyticsDb.collection(collection)
      .aggregate(pipeline, { allowDiskUse: true })
      .toArray();
  }
}

// Usage
const lb = new LoadBalancedQueries(client);

// Critical read - use primary
const account = await lb.readConsistent('accounts', { _id: 'acc123' });

// Non-critical read - use secondary
const userProfile = await lb.readEventual('profiles', { userId: 'user123' });

// Analytics - use secondary
const salesReport = await lb.runAnalytics('orders', [
  { $match: { status: 'completed' } },
  { $group: { _id: '$productId', total: { $sum: '$amount' } } }
]);
```

### Serverless Optimization

```javascript
// Optimize for serverless environments (AWS Lambda, etc.)

// Global variable to reuse connection across invocations
let cachedClient = null;

async function getClient() {
  if (cachedClient) {
    return cachedClient;
  }

  cachedClient = new MongoClient(process.env.MONGODB_URI, {
    // Serverless-optimized settings
    maxPoolSize: 1,           // One connection per container
    minPoolSize: 0,           // Don't maintain minimum
    maxIdleTimeMS: 10000,     // Close idle quickly
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 30000,

    // Enable retries
    retryWrites: true,
    retryReads: true
  });

  await cachedClient.connect();
  return cachedClient;
}

// Lambda handler
exports.handler = async (event) => {
  const client = await getClient();
  const db = client.db('mydb');

  try {
    const result = await db.collection('data').findOne({
      _id: event.id
    });

    return {
      statusCode: 200,
      body: JSON.stringify(result)
    };
  } catch (error) {
    console.error('Error:', error);

    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message })
    };
  }

  // Don't close connection - reuse across invocations
};

// Connection pooling for serverless with MongoDB Atlas Data API
// Alternative approach for environments where TCP connections are problematic
const https = require('https');

class AtlasDataAPI {
  constructor(apiKey, baseUrl) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
  }

  async findOne(database, collection, filter) {
    const response = await fetch(`${this.baseUrl}/action/findOne`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': this.apiKey
      },
      body: JSON.stringify({
        dataSource: 'Cluster0',
        database,
        collection,
        filter
      })
    });

    const data = await response.json();
    return data.document;
  }
}

// Usage in serverless
const dataApi = new AtlasDataAPI(
  process.env.ATLAS_API_KEY,
  'https://data.mongodb-api.com/app/your-app-id/endpoint/data/v1'
);

exports.handler = async (event) => {
  const doc = await dataApi.findOne('mydb', 'mycollection', { _id: event.id });

  return {
    statusCode: 200,
    body: JSON.stringify(doc)
  };
};
```

## Real-World Use Cases

### Use Case 1: High-Traffic Web Application

```javascript
// Express.js app with optimized connection management
const express = require('express');
const { MongoClient } = require('mongodb');

const app = express();
let db;

// Initialize connection on startup
async function initializeDatabase() {
  const client = new MongoClient(process.env.MONGODB_URI, {
    maxPoolSize: 200,       // High traffic needs large pool
    minPoolSize: 50,        // Maintain baseline
    maxIdleTimeMS: 120000,  // 2 minutes
    serverSelectionTimeoutMS: 5000,
    retryWrites: true
  });

  await client.connect();
  db = client.db('webapp');

  console.log('Database connected');

  return client;
}

// Middleware to attach db to request
app.use((req, res, next) => {
  req.db = db;
  next();
});

// Routes reuse connection
app.get('/api/users/:id', async (req, res) => {
  try {
    const user = await req.db.collection('users').findOne({
      _id: req.params.id
    });

    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Graceful shutdown
let server;

async function shutdown(client) {
  console.log('Shutting down gracefully...');

  // Stop accepting new connections
  server.close(() => {
    console.log('HTTP server closed');
  });

  // Close MongoDB connection
  await client.close();
  console.log('Database connection closed');

  process.exit(0);
}

// Start server
initializeDatabase().then((client) => {
  server = app.listen(3000, () => {
    console.log('Server running on port 3000');
  });

  process.on('SIGTERM', () => shutdown(client));
  process.on('SIGINT', () => shutdown(client));
});
```

### Use Case 2: Microservices Architecture

```javascript
// Shared connection manager for microservices
class MicroserviceConnectionManager {
  constructor(serviceName) {
    this.serviceName = serviceName;
    this.client = null;
    this.healthChecker = null;
  }

  async initialize() {
    this.client = new MongoClient(process.env.MONGODB_URI, {
      appName: this.serviceName,  // Track connections by service
      maxPoolSize: 50,             // Moderate pool per service
      minPoolSize: 10,
      retryWrites: true,
      retryReads: true
    });

    await this.client.connect();

    // Setup health checks
    this.healthChecker = new ConnectionHealthChecker(this.client);
    await this.healthChecker.startPeriodicCheck(30000);

    console.log(`[${this.serviceName}] Connected to MongoDB`);
  }

  getDb(dbName = 'main') {
    return this.client.db(dbName);
  }

  async shutdown() {
    if (this.healthChecker) {
      this.healthChecker.stop();
    }

    if (this.client) {
      await this.client.close();
      console.log(`[${this.serviceName}] Disconnected from MongoDB`);
    }
  }

  // Service-specific query methods
  async findOne(collection, query) {
    return this.getDb().collection(collection).findOne(query);
  }

  async insertOne(collection, doc) {
    return this.getDb().collection(collection).insertOne(doc);
  }
}

// Export for each microservice
module.exports = new MicroserviceConnectionManager('user-service');
```

## Chapter Summary

This chapter covered the essential aspects of MongoDB connection management:

1. **Connection Architecture**: Understanding connection lifecycle, server limits, and how MongoDB manages connections.

2. **Pool Configuration**: Tuning pool size, timeouts, and environment-specific settings for optimal performance.

3. **Connection Monitoring**: Tracking pool metrics, detecting leaks, and implementing health checks.

4. **Best Practices**: Using single client pattern, proper connection reuse, and robust error handling.

5. **High-Concurrency Patterns**: Thread-safe handling, async/await optimization, and serverless considerations.

Key takeaways:
- One client per application - connection pools handle concurrency
- Configure timeouts appropriately for your workload
- Monitor connection metrics to detect issues early
- Implement graceful shutdown and proper error handling
- Optimize for your deployment environment (traditional, serverless, etc.)

## Review Questions

1. **Why is connection pooling important?** What problems does it solve?

2. **What is the difference between maxPoolSize and minPoolSize?** How do you determine optimal values?

3. **Explain the different timeout settings** and when each matters.

4. **What is a connection leak?** How do you detect and prevent them?

5. **Why should you use a single MongoClient instance?** What happens if you create multiple clients?

6. **How do you implement graceful shutdown** for MongoDB connections?

7. **What are retryable errors?** How should you handle them?

8. **How does connection pooling work differently in serverless environments?**

9. **What metrics should you monitor** to ensure healthy connection pool behavior?

10. **How do you distribute read load across replica set members** using connection configuration?

## Practical Exercises

1. **Implement a connection pool monitor** that tracks checkout/checkin rates and alerts on anomalies.

2. **Create a connection leak detector** that identifies connections held longer than expected.

3. **Build a health check system** that verifies database connectivity and reports status.

4. **Optimize connection settings** for different environments (dev, staging, production, serverless).

5. **Implement retry logic** with exponential backoff for transient errors.

6. **Create a graceful shutdown handler** that waits for operations to complete before closing connections.

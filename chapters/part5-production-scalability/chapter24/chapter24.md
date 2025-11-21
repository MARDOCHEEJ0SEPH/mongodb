# Chapter 24: Multi-Tenancy and SaaS Patterns

## Overview

Multi-tenancy is a fundamental architectural pattern for SaaS (Software as a Service) applications, allowing multiple customers (tenants) to share the same infrastructure while maintaining data isolation and security. This chapter explores various multi-tenancy models, data segregation strategies, tenant lifecycle management, and scaling patterns specific to multi-tenant MongoDB applications.

## Learning Objectives

By the end of this chapter, you will be able to:

- Evaluate and implement different multi-tenancy models (database per tenant, collection per tenant, document per tenant)
- Design secure tenant isolation with appropriate access controls
- Implement efficient schema designs for multi-tenant applications
- Manage tenant lifecycle from onboarding to offboarding
- Scale multi-tenant applications while ensuring fair resource allocation
- Handle noisy neighbor problems and implement resource quotas
- Design tier-based resource management for different subscription levels

## 24.1 Multi-Tenancy Models

### 24.1.1 Database Per Tenant

The database-per-tenant model provides the highest level of isolation with dedicated databases for each tenant.

**Implementation:**

```javascript
// Database per tenant manager
class DatabasePerTenantManager {
  constructor(baseUri) {
    this.baseUri = baseUri;
    this.tenantConnections = new Map();
  }

  async getTenantConnection(tenantId) {
    // Return cached connection if exists
    if (this.tenantConnections.has(tenantId)) {
      return this.tenantConnections.get(tenantId);
    }

    // Create new connection for tenant
    const tenantDbName = `tenant_${tenantId}`;
    const client = await MongoClient.connect(this.baseUri);

    this.tenantConnections.set(tenantId, {
      client: client,
      db: client.db(tenantDbName)
    });

    return this.tenantConnections.get(tenantId);
  }

  async createTenant(tenantId, tenantConfig) {
    console.log(`Creating database for tenant: ${tenantId}`);

    const connection = await this.getTenantConnection(tenantId);
    const db = connection.db;

    // Create initial collections
    await db.createCollection('users');
    await db.createCollection('data');
    await db.createCollection('settings');

    // Create indexes
    await db.collection('users').createIndex({ email: 1 }, { unique: true });
    await db.collection('data').createIndex({ createdAt: -1 });
    await db.collection('data').createIndex({ userId: 1, createdAt: -1 });

    // Initialize tenant settings
    await db.collection('settings').insertOne({
      tenantId: tenantId,
      name: tenantConfig.name,
      plan: tenantConfig.plan,
      createdAt: new Date(),
      limits: this.getTenantLimits(tenantConfig.plan)
    });

    console.log(`Tenant ${tenantId} database created successfully`);
  }

  getTenantLimits(plan) {
    const limits = {
      free: {
        maxUsers: 5,
        maxStorage: 100 * 1024 * 1024, // 100 MB
        maxApiCalls: 1000
      },
      pro: {
        maxUsers: 50,
        maxStorage: 10 * 1024 * 1024 * 1024, // 10 GB
        maxApiCalls: 100000
      },
      enterprise: {
        maxUsers: -1, // Unlimited
        maxStorage: 100 * 1024 * 1024 * 1024, // 100 GB
        maxApiCalls: -1 // Unlimited
      }
    };

    return limits[plan] || limits.free;
  }

  async deleteTenant(tenantId) {
    console.log(`Deleting database for tenant: ${tenantId}`);

    const connection = this.tenantConnections.get(tenantId);

    if (connection) {
      const db = connection.db;

      // Backup before deletion (optional)
      await this.backupTenantData(tenantId);

      // Drop the database
      await db.dropDatabase();

      // Close connection
      await connection.client.close();

      // Remove from cache
      this.tenantConnections.delete(tenantId);

      console.log(`Tenant ${tenantId} database deleted successfully`);
    }
  }

  async backupTenantData(tenantId) {
    // Implementation for backing up tenant data
    console.log(`Backing up data for tenant: ${tenantId}`);
    // Use mongodump or custom backup logic
  }

  async getTenantStats(tenantId) {
    const connection = await this.getTenantConnection(tenantId);
    const db = connection.db;

    const stats = await db.stats();

    return {
      tenantId: tenantId,
      dataSize: stats.dataSize,
      indexSize: stats.indexSize,
      storageSize: stats.storageSize,
      collections: stats.collections,
      objects: stats.objects,
      avgObjSize: stats.avgObjSize
    };
  }

  async listTenants() {
    const client = await MongoClient.connect(this.baseUri);
    const admin = client.db('admin').admin();

    const dbs = await admin.listDatabases();
    const tenantDbs = dbs.databases
      .filter(db => db.name.startsWith('tenant_'))
      .map(db => ({
        tenantId: db.name.replace('tenant_', ''),
        sizeOnDisk: db.sizeOnDisk,
        empty: db.empty
      }));

    await client.close();

    return tenantDbs;
  }

  async closeAll() {
    for (const [tenantId, connection] of this.tenantConnections) {
      await connection.client.close();
      console.log(`Closed connection for tenant: ${tenantId}`);
    }
    this.tenantConnections.clear();
  }
}

// Usage example
const manager = new DatabasePerTenantManager('mongodb://localhost:27017');

// Create tenant
await manager.createTenant('acme_corp', {
  name: 'ACME Corporation',
  plan: 'enterprise'
});

// Get tenant connection
const connection = await manager.getTenantConnection('acme_corp');
const db = connection.db;

// Perform operations on tenant database
await db.collection('users').insertOne({
  email: 'user@acme.com',
  name: 'John Doe',
  role: 'admin'
});
```

**Advantages:**
- Complete isolation between tenants
- Easy to backup/restore individual tenants
- Simple to implement tenant-specific configurations
- Can use different MongoDB versions per tenant
- Easy to migrate tenants to different servers

**Disadvantages:**
- Higher resource overhead (connections per tenant)
- More complex connection management
- Difficult to run cross-tenant analytics
- Higher operational complexity

### 24.1.2 Collection Per Tenant

The collection-per-tenant model uses a shared database with separate collections for each tenant.

**Implementation:**

```javascript
// Collection per tenant manager
class CollectionPerTenantManager {
  constructor(mongoUri, databaseName) {
    this.mongoUri = mongoUri;
    this.databaseName = databaseName;
    this.client = null;
    this.db = null;
  }

  async connect() {
    this.client = await MongoClient.connect(this.mongoUri);
    this.db = this.client.db(this.databaseName);
  }

  getTenantCollection(tenantId, collectionName) {
    return this.db.collection(`${tenantId}_${collectionName}`);
  }

  async createTenant(tenantId, tenantConfig) {
    console.log(`Creating collections for tenant: ${tenantId}`);

    // Create collections
    const collections = ['users', 'data', 'settings'];

    for (const collName of collections) {
      const collection = this.getTenantCollection(tenantId, collName);

      // Create collection with validation schema
      await this.db.createCollection(`${tenantId}_${collName}`, {
        validator: {
          $jsonSchema: this.getCollectionSchema(collName, tenantId)
        }
      });

      // Create indexes
      await this.createIndexes(collection, collName, tenantId);
    }

    // Initialize settings
    await this.getTenantCollection(tenantId, 'settings').insertOne({
      tenantId: tenantId,
      name: tenantConfig.name,
      plan: tenantConfig.plan,
      createdAt: new Date()
    });

    console.log(`Collections created for tenant: ${tenantId}`);
  }

  getCollectionSchema(collectionName, tenantId) {
    const schemas = {
      users: {
        bsonType: 'object',
        required: ['tenantId', 'email', 'name'],
        properties: {
          tenantId: {
            bsonType: 'string',
            enum: [tenantId]
          },
          email: {
            bsonType: 'string',
            pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$'
          },
          name: {
            bsonType: 'string'
          },
          role: {
            enum: ['admin', 'user', 'viewer']
          },
          createdAt: {
            bsonType: 'date'
          }
        }
      },
      data: {
        bsonType: 'object',
        required: ['tenantId', 'userId'],
        properties: {
          tenantId: {
            bsonType: 'string',
            enum: [tenantId]
          },
          userId: {
            bsonType: 'string'
          },
          content: {
            bsonType: 'object'
          },
          createdAt: {
            bsonType: 'date'
          }
        }
      },
      settings: {
        bsonType: 'object',
        required: ['tenantId', 'name', 'plan'],
        properties: {
          tenantId: {
            bsonType: 'string',
            enum: [tenantId]
          },
          name: {
            bsonType: 'string'
          },
          plan: {
            enum: ['free', 'pro', 'enterprise']
          }
        }
      }
    };

    return schemas[collectionName] || {};
  }

  async createIndexes(collection, collectionName, tenantId) {
    const indexConfigs = {
      users: [
        { key: { email: 1 }, options: { unique: true } },
        { key: { tenantId: 1, email: 1 }, options: { unique: true } },
        { key: { createdAt: -1 }, options: {} }
      ],
      data: [
        { key: { tenantId: 1, userId: 1 }, options: {} },
        { key: { createdAt: -1 }, options: {} },
        { key: { tenantId: 1, createdAt: -1 }, options: {} }
      ],
      settings: [
        { key: { tenantId: 1 }, options: { unique: true } }
      ]
    };

    const indexes = indexConfigs[collectionName] || [];

    for (const index of indexes) {
      await collection.createIndex(index.key, index.options);
    }
  }

  async deleteTenant(tenantId) {
    console.log(`Deleting collections for tenant: ${tenantId}`);

    const collections = await this.db.listCollections({
      name: new RegExp(`^${tenantId}_`)
    }).toArray();

    for (const collInfo of collections) {
      await this.db.collection(collInfo.name).drop();
      console.log(`Dropped collection: ${collInfo.name}`);
    }

    console.log(`All collections deleted for tenant: ${tenantId}`);
  }

  async getTenantStats(tenantId) {
    const collections = await this.db.listCollections({
      name: new RegExp(`^${tenantId}_`)
    }).toArray();

    const stats = {
      tenantId: tenantId,
      collections: {},
      totalDocuments: 0,
      totalSize: 0
    };

    for (const collInfo of collections) {
      const collStats = await this.db.collection(collInfo.name).stats();
      const collName = collInfo.name.replace(`${tenantId}_`, '');

      stats.collections[collName] = {
        count: collStats.count,
        size: collStats.size,
        avgObjSize: collStats.avgObjSize
      };

      stats.totalDocuments += collStats.count;
      stats.totalSize += collStats.size;
    }

    return stats;
  }

  async close() {
    if (this.client) {
      await this.client.close();
    }
  }
}

// Usage
const manager = new CollectionPerTenantManager(
  'mongodb://localhost:27017',
  'saas_platform'
);

await manager.connect();

// Create tenant
await manager.createTenant('acme_corp', {
  name: 'ACME Corporation',
  plan: 'pro'
});

// Use tenant collections
const usersCollection = manager.getTenantCollection('acme_corp', 'users');
await usersCollection.insertOne({
  tenantId: 'acme_corp',
  email: 'user@acme.com',
  name: 'John Doe',
  role: 'admin',
  createdAt: new Date()
});
```

**Advantages:**
- Better resource utilization than database-per-tenant
- Easier to manage connections
- Simpler backup of entire application
- Can run cross-tenant analytics more easily

**Disadvantages:**
- More complex queries (must filter by tenant)
- Risk of data leakage if tenant filtering is missed
- Harder to restore individual tenants
- All tenants must use same MongoDB version

### 24.1.3 Document Per Tenant

The document-per-tenant model stores all tenant data in shared collections with a tenant identifier field.

**Implementation:**

```javascript
// Document per tenant manager
class DocumentPerTenantManager {
  constructor(mongoUri, databaseName) {
    this.mongoUri = mongoUri;
    this.databaseName = databaseName;
    this.client = null;
    this.db = null;
  }

  async connect() {
    this.client = await MongoClient.connect(this.mongoUri);
    this.db = this.client.db(this.databaseName);

    // Setup collections with indexes
    await this.setupCollections();
  }

  async setupCollections() {
    // Users collection
    await this.db.collection('users').createIndexes([
      { key: { tenantId: 1, email: 1 }, unique: true },
      { key: { tenantId: 1, role: 1 } },
      { key: { tenantId: 1, createdAt: -1 } }
    ]);

    // Data collection with compound shard key for multi-tenancy
    await this.db.collection('data').createIndexes([
      { key: { tenantId: 1, _id: 1 } },
      { key: { tenantId: 1, userId: 1 } },
      { key: { tenantId: 1, createdAt: -1 } }
    ]);

    // Tenants metadata collection
    await this.db.collection('tenants').createIndex(
      { tenantId: 1 },
      { unique: true }
    );

    console.log('Collections and indexes created');
  }

  async createTenant(tenantId, tenantConfig) {
    console.log(`Creating tenant: ${tenantId}`);

    // Insert tenant metadata
    await this.db.collection('tenants').insertOne({
      tenantId: tenantId,
      name: tenantConfig.name,
      plan: tenantConfig.plan,
      status: 'active',
      createdAt: new Date(),
      limits: this.getTenantLimits(tenantConfig.plan),
      usage: {
        users: 0,
        storage: 0,
        apiCalls: 0
      }
    });

    console.log(`Tenant ${tenantId} created successfully`);
  }

  getTenantLimits(plan) {
    const limits = {
      free: {
        maxUsers: 5,
        maxStorage: 100 * 1024 * 1024,
        maxApiCalls: 1000
      },
      pro: {
        maxUsers: 50,
        maxStorage: 10 * 1024 * 1024 * 1024,
        maxApiCalls: 100000
      },
      enterprise: {
        maxUsers: -1,
        maxStorage: 100 * 1024 * 1024 * 1024,
        maxApiCalls: -1
      }
    };

    return limits[plan] || limits.free;
  }

  // Tenant-aware CRUD operations with automatic tenant filtering
  async insertOne(tenantId, collectionName, document) {
    // Automatically add tenantId to document
    const doc = {
      ...document,
      tenantId: tenantId,
      createdAt: new Date()
    };

    return await this.db.collection(collectionName).insertOne(doc);
  }

  async findOne(tenantId, collectionName, query) {
    // Automatically add tenant filter
    const tenantQuery = {
      ...query,
      tenantId: tenantId
    };

    return await this.db.collection(collectionName).findOne(tenantQuery);
  }

  async find(tenantId, collectionName, query, options = {}) {
    // Automatically add tenant filter
    const tenantQuery = {
      ...query,
      tenantId: tenantId
    };

    let cursor = this.db.collection(collectionName).find(tenantQuery);

    if (options.sort) cursor = cursor.sort(options.sort);
    if (options.limit) cursor = cursor.limit(options.limit);
    if (options.skip) cursor = cursor.skip(options.skip);

    return await cursor.toArray();
  }

  async updateOne(tenantId, collectionName, query, update) {
    // Automatically add tenant filter
    const tenantQuery = {
      ...query,
      tenantId: tenantId
    };

    return await this.db.collection(collectionName).updateOne(
      tenantQuery,
      update
    );
  }

  async updateMany(tenantId, collectionName, query, update) {
    const tenantQuery = {
      ...query,
      tenantId: tenantId
    };

    return await this.db.collection(collectionName).updateMany(
      tenantQuery,
      update
    );
  }

  async deleteOne(tenantId, collectionName, query) {
    const tenantQuery = {
      ...query,
      tenantId: tenantId
    };

    return await this.db.collection(collectionName).deleteOne(tenantQuery);
  }

  async deleteMany(tenantId, collectionName, query) {
    const tenantQuery = {
      ...query,
      tenantId: tenantId
    };

    return await this.db.collection(collectionName).deleteMany(tenantQuery);
  }

  async deleteTenant(tenantId) {
    console.log(`Deleting all data for tenant: ${tenantId}`);

    const collections = ['users', 'data', 'tenants'];

    for (const collName of collections) {
      const result = await this.db.collection(collName).deleteMany({
        tenantId: tenantId
      });

      console.log(`Deleted ${result.deletedCount} documents from ${collName}`);
    }

    console.log(`Tenant ${tenantId} deleted successfully`);
  }

  async getTenantStats(tenantId) {
    const stats = {
      tenantId: tenantId,
      collections: {}
    };

    const collections = ['users', 'data'];

    for (const collName of collections) {
      const count = await this.db.collection(collName).countDocuments({
        tenantId: tenantId
      });

      // Get approximate size
      const sample = await this.db.collection(collName)
        .find({ tenantId: tenantId })
        .limit(100)
        .toArray();

      const avgSize = sample.length > 0 ?
        JSON.stringify(sample).length / sample.length : 0;

      stats.collections[collName] = {
        count: count,
        estimatedSize: Math.round(count * avgSize)
      };
    }

    return stats;
  }

  async close() {
    if (this.client) {
      await this.client.close();
    }
  }
}

// Usage with middleware for automatic tenant injection
class TenantAwareAPI {
  constructor(manager) {
    this.manager = manager;
  }

  // Middleware to extract tenant from request
  tenantMiddleware(req, res, next) {
    // Extract tenant from header, subdomain, or JWT
    const tenantId = req.headers['x-tenant-id'] ||
                     req.subdomain ||
                     req.user?.tenantId;

    if (!tenantId) {
      return res.status(400).json({ error: 'Tenant ID required' });
    }

    req.tenantId = tenantId;
    next();
  }

  // API endpoints automatically use tenant from request
  async createUser(req, res) {
    const { tenantId } = req;
    const userData = req.body;

    try {
      const result = await this.manager.insertOne(
        tenantId,
        'users',
        userData
      );

      res.json({ success: true, userId: result.insertedId });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  async getUsers(req, res) {
    const { tenantId } = req;

    try {
      const users = await this.manager.find(
        tenantId,
        'users',
        {},
        { sort: { createdAt: -1 }, limit: 100 }
      );

      res.json({ users });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
}
```

**Advantages:**
- Most efficient resource utilization
- Simplest infrastructure management
- Easy to implement cross-tenant analytics
- Best for applications with many small tenants

**Disadvantages:**
- Highest risk of data leakage
- Must enforce tenant filtering in all queries
- Difficult to provide tenant-specific configurations
- Harder to migrate individual tenants
- Index overhead (must include tenantId in compound indexes)

### 24.1.4 Hybrid Approaches

```javascript
// Hybrid multi-tenancy: Large tenants get dedicated databases,
// small tenants share collections
class HybridMultiTenancyManager {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
    this.dedicatedDbManager = new DatabasePerTenantManager(mongoUri);
    this.sharedDbManager = new DocumentPerTenantManager(
      mongoUri,
      'shared_tenants'
    );
    this.tenantRegistry = new Map();
  }

  async connect() {
    await this.sharedDbManager.connect();
  }

  async createTenant(tenantId, tenantConfig) {
    // Decision: Dedicated database for enterprise plans
    const useDedicatedDb = tenantConfig.plan === 'enterprise' ||
                           tenantConfig.expectedUsers > 100;

    if (useDedicatedDb) {
      await this.dedicatedDbManager.createTenant(tenantId, tenantConfig);
      this.tenantRegistry.set(tenantId, {
        type: 'dedicated',
        plan: tenantConfig.plan
      });
    } else {
      await this.sharedDbManager.createTenant(tenantId, tenantConfig);
      this.tenantRegistry.set(tenantId, {
        type: 'shared',
        plan: tenantConfig.plan
      });
    }

    console.log(`Tenant ${tenantId} created with ${useDedicatedDb ? 'dedicated' : 'shared'} model`);
  }

  async getTenantManager(tenantId) {
    const tenantInfo = this.tenantRegistry.get(tenantId);

    if (!tenantInfo) {
      throw new Error(`Tenant ${tenantId} not found`);
    }

    return tenantInfo.type === 'dedicated' ?
      this.dedicatedDbManager :
      this.sharedDbManager;
  }

  async migrateTenant(tenantId, toType) {
    console.log(`Migrating tenant ${tenantId} to ${toType} model`);

    const currentInfo = this.tenantRegistry.get(tenantId);

    if (currentInfo.type === toType) {
      console.log('Tenant already using target model');
      return;
    }

    // Export data from current model
    const data = await this.exportTenantData(tenantId, currentInfo.type);

    // Create tenant in new model
    if (toType === 'dedicated') {
      await this.dedicatedDbManager.createTenant(tenantId, {
        name: data.name,
        plan: data.plan
      });
    } else {
      await this.sharedDbManager.createTenant(tenantId, {
        name: data.name,
        plan: data.plan
      });
    }

    // Import data to new model
    await this.importTenantData(tenantId, toType, data);

    // Delete from old model
    if (currentInfo.type === 'dedicated') {
      await this.dedicatedDbManager.deleteTenant(tenantId);
    } else {
      await this.sharedDbManager.deleteTenant(tenantId);
    }

    // Update registry
    this.tenantRegistry.set(tenantId, {
      type: toType,
      plan: data.plan
    });

    console.log(`Migration completed for tenant ${tenantId}`);
  }

  async exportTenantData(tenantId, fromType) {
    // Implementation depends on the source type
    if (fromType === 'dedicated') {
      const connection = await this.dedicatedDbManager.getTenantConnection(tenantId);
      const db = connection.db;

      // Export all collections
      const collections = await db.listCollections().toArray();
      const data = { collections: {} };

      for (const collInfo of collections) {
        data.collections[collInfo.name] = await db.collection(collInfo.name)
          .find({})
          .toArray();
      }

      return data;
    } else {
      // Export from shared database
      const collections = ['users', 'data', 'tenants'];
      const data = { collections: {} };

      for (const collName of collections) {
        data.collections[collName] = await this.sharedDbManager.find(
          tenantId,
          collName,
          {}
        );
      }

      return data;
    }
  }

  async importTenantData(tenantId, toType, data) {
    // Import to target type
    if (toType === 'dedicated') {
      const connection = await this.dedicatedDbManager.getTenantConnection(tenantId);
      const db = connection.db;

      for (const [collName, documents] of Object.entries(data.collections)) {
        if (documents.length > 0) {
          await db.collection(collName).insertMany(documents);
        }
      }
    } else {
      for (const [collName, documents] of Object.entries(data.collections)) {
        for (const doc of documents) {
          // Remove _id to let MongoDB generate new ones
          const { _id, ...docData } = doc;
          await this.sharedDbManager.insertOne(tenantId, collName, docData);
        }
      }
    }
  }
}
```

## 24.2 Tenant Isolation

### 24.2.1 Data Segregation

```javascript
// Enforce tenant data segregation with schema validation
class TenantDataSegregation {
  constructor(db) {
    this.db = db;
  }

  async enforceSegregation(collectionName) {
    // Add validator to ensure tenantId is always present
    await this.db.command({
      collMod: collectionName,
      validator: {
        $jsonSchema: {
          bsonType: 'object',
          required: ['tenantId'],
          properties: {
            tenantId: {
              bsonType: 'string',
              description: 'Tenant ID is required and must be a string'
            }
          }
        }
      },
      validationLevel: 'strict',
      validationAction: 'error'
    });

    console.log(`Segregation enforced for collection: ${collectionName}`);
  }

  // Create view with tenant filter for read-only access
  async createTenantView(tenantId, sourceCollection, viewName) {
    await this.db.createCollection(viewName, {
      viewOn: sourceCollection,
      pipeline: [
        { $match: { tenantId: tenantId } }
      ]
    });

    console.log(`Created tenant view: ${viewName} for tenant: ${tenantId}`);
  }

  // Audit trail for tenant data access
  async logDataAccess(tenantId, userId, operation, collection, documentId) {
    await this.db.collection('audit_log').insertOne({
      tenantId: tenantId,
      userId: userId,
      operation: operation,
      collection: collection,
      documentId: documentId,
      timestamp: new Date(),
      ip: null // Add from request context
    });
  }
}
```

### 24.2.2 Security Boundaries

```javascript
// Tenant-specific authentication and authorization
class TenantSecurity {
  constructor(db) {
    this.db = db;
  }

  async createTenantUser(tenantId, username, password, roles) {
    // Create MongoDB user with tenant-specific privileges
    await this.db.admin().command({
      createUser: `${tenantId}_${username}`,
      pwd: password,
      roles: roles.map(role => ({
        role: role,
        db: `tenant_${tenantId}`
      }))
    });

    console.log(`Created user for tenant ${tenantId}: ${username}`);
  }

  async createCustomRole(tenantId, roleName, privileges) {
    // Create custom role for tenant
    await this.db.admin().command({
      createRole: `${tenantId}_${roleName}`,
      privileges: privileges.map(priv => ({
        resource: {
          db: `tenant_${tenantId}`,
          collection: priv.collection
        },
        actions: priv.actions
      })),
      roles: []
    });

    console.log(`Created custom role for tenant ${tenantId}: ${roleName}`);
  }

  async enforceRowLevelSecurity(collectionName, tenantId) {
    // Create partial index to enforce tenant boundary
    await this.db.collection(collectionName).createIndex(
      { tenantId: 1 },
      {
        partialFilterExpression: { tenantId: tenantId },
        name: `tenant_${tenantId}_security_index`
      }
    );
  }
}
```

### 24.2.3 Performance Isolation

```javascript
// Resource quotas and rate limiting per tenant
class TenantResourceManager {
  constructor(db, redisClient) {
    this.db = db;
    this.redis = redisClient;
  }

  async checkQuota(tenantId, resource) {
    const tenant = await this.db.collection('tenants')
      .findOne({ tenantId: tenantId });

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    const limit = tenant.limits[resource];
    const usage = tenant.usage[resource];

    if (limit === -1) {
      return { allowed: true, remaining: -1 };
    }

    if (usage >= limit) {
      return {
        allowed: false,
        remaining: 0,
        limit: limit,
        usage: usage
      };
    }

    return {
      allowed: true,
      remaining: limit - usage,
      limit: limit,
      usage: usage
    };
  }

  async incrementUsage(tenantId, resource, amount = 1) {
    await this.db.collection('tenants').updateOne(
      { tenantId: tenantId },
      { $inc: { [`usage.${resource}`]: amount } }
    );
  }

  async rateLimitCheck(tenantId, operation) {
    // Using Redis for rate limiting
    const key = `rate_limit:${tenantId}:${operation}`;
    const tenant = await this.db.collection('tenants')
      .findOne({ tenantId: tenantId });

    // Different rate limits based on plan
    const limits = {
      free: { requests: 100, window: 60 },      // 100 per minute
      pro: { requests: 1000, window: 60 },      // 1000 per minute
      enterprise: { requests: 10000, window: 60 } // 10000 per minute
    };

    const limit = limits[tenant.plan] || limits.free;

    // Increment counter
    const current = await this.redis.incr(key);

    if (current === 1) {
      // First request in window, set expiration
      await this.redis.expire(key, limit.window);
    }

    if (current > limit.requests) {
      return {
        allowed: false,
        limit: limit.requests,
        remaining: 0,
        resetIn: await this.redis.ttl(key)
      };
    }

    return {
      allowed: true,
      limit: limit.requests,
      remaining: limit.requests - current,
      resetIn: await this.redis.ttl(key)
    };
  }

  async enforceStorageQuota(tenantId, newDataSize) {
    const quota = await this.checkQuota(tenantId, 'maxStorage');

    if (!quota.allowed) {
      throw new Error('Storage quota exceeded');
    }

    const projectedUsage = quota.usage + newDataSize;

    if (quota.limit !== -1 && projectedUsage > quota.limit) {
      throw new Error(
        `Storage quota would be exceeded. ` +
        `Limit: ${quota.limit}, Projected: ${projectedUsage}`
      );
    }

    return true;
  }
}

// Usage in API endpoint
async function createDocument(req, res) {
  const { tenantId } = req;
  const resourceManager = new TenantResourceManager(db, redisClient);

  try {
    // Check rate limit
    const rateLimit = await resourceManager.rateLimitCheck(tenantId, 'create');

    if (!rateLimit.allowed) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        retryAfter: rateLimit.resetIn
      });
    }

    // Check storage quota
    const documentSize = JSON.stringify(req.body).length;
    await resourceManager.enforceStorageQuota(tenantId, documentSize);

    // Create document
    const result = await db.collection('data').insertOne({
      tenantId: tenantId,
      ...req.body,
      createdAt: new Date()
    });

    // Update usage
    await resourceManager.incrementUsage(tenantId, 'storage', documentSize);
    await resourceManager.incrementUsage(tenantId, 'apiCalls', 1);

    res.json({ success: true, id: result.insertedId });

  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}
```

## 24.3 Schema Design for Multi-Tenancy

### 24.3.1 Tenant Identifier Patterns

```javascript
// Best practices for tenant identifier design
class TenantIdentifierPattern {
  // Pattern 1: Simple string ID
  static generateSimpleId(companyName) {
    return companyName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  }

  // Pattern 2: UUID for guaranteed uniqueness
  static generateUuidId() {
    const { v4: uuidv4 } = require('uuid');
    return uuidv4();
  }

  // Pattern 3: Hierarchical ID for sub-tenants
  static generateHierarchicalId(parentId, subTenantName) {
    return `${parentId}.${subTenantName.toLowerCase()}`;
  }

  // Pattern 4: Prefixed ID with checksum
  static generatePrefixedId(prefix = 'tenant') {
    const crypto = require('crypto');
    const random = crypto.randomBytes(8).toString('hex');
    const checksum = crypto.createHash('md5')
      .update(random)
      .digest('hex')
      .substring(0, 4);

    return `${prefix}_${random}_${checksum}`;
  }

  // Validate tenant ID format
  static validate(tenantId, pattern = 'simple') {
    const patterns = {
      simple: /^[a-z0-9_]+$/,
      uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      hierarchical: /^[a-z0-9_]+(\.[a-z0-9_]+)*$/,
      prefixed: /^[a-z]+_[0-9a-f]+_[0-9a-f]{4}$/
    };

    return patterns[pattern].test(tenantId);
  }
}
```

### 24.3.2 Compound Indexes with Tenant ID

```javascript
// Optimal indexing strategy for multi-tenant collections
class MultiTenantIndexing {
  constructor(db) {
    this.db = db;
  }

  async createOptimalIndexes(collectionName, accessPatterns) {
    const collection = this.db.collection(collectionName);

    // Essential: Compound index starting with tenantId
    // This ensures efficient tenant isolation
    for (const pattern of accessPatterns) {
      const indexSpec = {
        tenantId: 1,
        ...pattern.fields
      };

      await collection.createIndex(indexSpec, {
        name: `tenant_${pattern.name}`,
        background: true
      });

      console.log(`Created index for pattern: ${pattern.name}`);
    }

    // Create partial indexes for tenant-specific queries
    await collection.createIndex(
      { tenantId: 1, status: 1, createdAt: -1 },
      {
        partialFilterExpression: { status: 'active' },
        name: 'tenant_active_items'
      }
    );
  }

  async analyzeTenantQueries(tenantId) {
    // Analyze slow queries for specific tenant
    const profile = this.db.collection('system.profile');

    const slowQueries = await profile.find({
      ns: /tenants/,
      'command.filter.tenantId': tenantId,
      millis: { $gt: 100 }
    }).sort({ millis: -1 }).limit(10).toArray();

    console.log(`Top 10 slow queries for tenant ${tenantId}:`);
    slowQueries.forEach(q => {
      console.log(`  ${q.millis}ms: ${JSON.stringify(q.command.filter)}`);
    });

    return slowQueries;
  }
}

// Usage
const indexing = new MultiTenantIndexing(db);

await indexing.createOptimalIndexes('orders', [
  {
    name: 'user_orders',
    fields: { userId: 1, createdAt: -1 }
  },
  {
    name: 'status_orders',
    fields: { status: 1, updatedAt: -1 }
  },
  {
    name: 'search_orders',
    fields: { searchText: 'text' }
  }
]);
```

### 24.3.3 Sharding by Tenant

```javascript
// Shard configuration for multi-tenant collections
async function setupMultiTenantSharding(adminDb) {
  const dbName = 'saas_platform';

  // Enable sharding on database
  await adminDb.command({ enableSharding: dbName });

  // Shard collection with tenantId as shard key
  await adminDb.command({
    shardCollection: `${dbName}.data`,
    key: { tenantId: 1, _id: 1 } // Compound shard key
  });

  // For better write distribution with hashed shard key
  await adminDb.command({
    shardCollection: `${dbName}.events`,
    key: { tenantId: 'hashed' }
  });

  // Create zones for large tenants (dedicated shards)
  const largeTenants = ['enterprise_tenant_1', 'enterprise_tenant_2'];

  for (const tenantId of largeTenants) {
    const zoneName = `zone_${tenantId}`;

    // Add shard to zone
    await adminDb.command({
      addShardToZone: 'shard0001',
      zone: zoneName
    });

    // Associate tenant range with zone
    await adminDb.command({
      updateZoneKeyRange: `${dbName}.data`,
      min: { tenantId: tenantId, _id: MinKey },
      max: { tenantId: tenantId, _id: MaxKey },
      zone: zoneName
    });

    console.log(`Dedicated shard zone created for tenant: ${tenantId}`);
  }
}
```

## 24.4 Tenant Lifecycle Management

### 24.4.1 Tenant Onboarding

```javascript
// Comprehensive tenant onboarding workflow
class TenantOnboarding {
  constructor(manager, emailService, billingService) {
    this.manager = manager;
    this.emailService = emailService;
    this.billingService = billingService;
  }

  async onboardTenant(signupData) {
    const onboardingId = this.generateOnboardingId();

    console.log(`Starting onboarding: ${onboardingId}`);

    try {
      // Step 1: Validate signup data
      await this.validateSignupData(signupData);

      // Step 2: Generate tenant ID
      const tenantId = TenantIdentifierPattern.generatePrefixedId('tenant');

      // Step 3: Create tenant in database
      await this.manager.createTenant(tenantId, {
        name: signupData.companyName,
        plan: signupData.plan || 'free'
      });

      // Step 4: Create admin user
      const adminUser = await this.createAdminUser(tenantId, signupData);

      // Step 5: Setup billing
      if (signupData.plan !== 'free') {
        await this.billingService.createSubscription(
          tenantId,
          signupData.plan,
          signupData.paymentMethod
        );
      }

      // Step 6: Send welcome email
      await this.emailService.sendWelcomeEmail(adminUser.email, {
        tenantId: tenantId,
        companyName: signupData.companyName,
        loginUrl: `https://app.example.com/login?tenant=${tenantId}`
      });

      // Step 7: Log onboarding completion
      await this.logOnboarding(tenantId, onboardingId, 'completed');

      console.log(`Onboarding completed: ${tenantId}`);

      return {
        success: true,
        tenantId: tenantId,
        adminUser: adminUser
      };

    } catch (error) {
      await this.logOnboarding(null, onboardingId, 'failed', error.message);
      throw error;
    }
  }

  generateOnboardingId() {
    return `onboard_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  }

  async validateSignupData(data) {
    const required = ['companyName', 'email', 'password'];

    for (const field of required) {
      if (!data[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.email)) {
      throw new Error('Invalid email format');
    }

    // Validate password strength
    if (data.password.length < 8) {
      throw new Error('Password must be at least 8 characters');
    }
  }

  async createAdminUser(tenantId, signupData) {
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(signupData.password, 10);

    const result = await this.manager.insertOne(tenantId, 'users', {
      email: signupData.email,
      name: signupData.name,
      password: hashedPassword,
      role: 'admin',
      status: 'active',
      emailVerified: false
    });

    return {
      id: result.insertedId,
      email: signupData.email,
      name: signupData.name
    };
  }

  async logOnboarding(tenantId, onboardingId, status, error = null) {
    // Log to analytics/audit system
    console.log({
      onboardingId,
      tenantId,
      status,
      error,
      timestamp: new Date()
    });
  }
}
```

### 24.4.2 Tenant Offboarding

```javascript
// Secure tenant offboarding and data cleanup
class TenantOffboarding {
  constructor(manager, billingService, storageService) {
    this.manager = manager;
    this.billingService = billingService;
    this.storageService = storageService;
  }

  async offboardTenant(tenantId, reason) {
    console.log(`Starting offboarding for tenant: ${tenantId}`);

    try {
      // Step 1: Verify tenant exists and can be offboarded
      await this.verifyOffboarding(tenantId);

      // Step 2: Suspend tenant access immediately
      await this.suspendTenant(tenantId);

      // Step 3: Cancel billing subscription
      await this.billingService.cancelSubscription(tenantId);

      // Step 4: Export tenant data (for compliance)
      const exportPath = await this.exportTenantData(tenantId);

      // Step 5: Schedule data deletion (after retention period)
      await this.scheduleDataDeletion(tenantId, 30); // 30 days

      // Step 6: Notify tenant admin
      await this.notifyOffboarding(tenantId, exportPath);

      // Step 7: Log offboarding
      await this.logOffboarding(tenantId, reason, 'initiated');

      console.log(`Offboarding initiated for tenant: ${tenantId}`);

      return {
        success: true,
        tenantId: tenantId,
        exportPath: exportPath,
        deletionScheduledFor: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      };

    } catch (error) {
      console.error(`Offboarding failed for tenant ${tenantId}:`, error);
      throw error;
    }
  }

  async verifyOffboarding(tenantId) {
    const tenant = await this.manager.findOne(tenantId, 'tenants', {});

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    if (tenant.status === 'offboarding') {
      throw new Error('Tenant is already being offboarded');
    }
  }

  async suspendTenant(tenantId) {
    await this.manager.updateOne(
      tenantId,
      'tenants',
      {},
      {
        $set: {
          status: 'suspended',
          suspendedAt: new Date(),
          suspendedReason: 'offboarding'
        }
      }
    );

    console.log(`Tenant ${tenantId} suspended`);
  }

  async exportTenantData(tenantId) {
    const exportPath = `/exports/tenant_${tenantId}_${Date.now()}`;

    // Export all tenant data
    const stats = await this.manager.getTenantStats(tenantId);
    const collections = Object.keys(stats.collections);

    for (const collName of collections) {
      const data = await this.manager.find(tenantId, collName, {});
      await this.storageService.saveExport(
        `${exportPath}/${collName}.json`,
        JSON.stringify(data, null, 2)
      );
    }

    console.log(`Tenant data exported to: ${exportPath}`);
    return exportPath;
  }

  async scheduleDataDeletion(tenantId, retentionDays) {
    const deletionDate = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);

    // Schedule in database
    await this.manager.insertOne('system', 'scheduled_deletions', {
      tenantId: tenantId,
      scheduledFor: deletionDate,
      status: 'pending'
    });

    console.log(`Data deletion scheduled for ${deletionDate}`);
  }

  async executeScheduledDeletions() {
    // Run this periodically (e.g., daily cron job)
    const now = new Date();

    const scheduled = await this.manager.find('system', 'scheduled_deletions', {
      scheduledFor: { $lte: now },
      status: 'pending'
    });

    for (const item of scheduled) {
      try {
        console.log(`Deleting data for tenant: ${item.tenantId}`);

        // Permanent deletion
        await this.manager.deleteTenant(item.tenantId);

        // Mark as completed
        await this.manager.updateOne(
          'system',
          'scheduled_deletions',
          { tenantId: item.tenantId },
          { $set: { status: 'completed', deletedAt: new Date() } }
        );

        console.log(`Data deleted for tenant: ${item.tenantId}`);

      } catch (error) {
        console.error(`Failed to delete tenant ${item.tenantId}:`, error);

        // Mark as failed
        await this.manager.updateOne(
          'system',
          'scheduled_deletions',
          { tenantId: item.tenantId },
          {
            $set: {
              status: 'failed',
              error: error.message,
              failedAt: new Date()
            }
          }
        );
      }
    }
  }

  async notifyOffboarding(tenantId, exportPath) {
    // Send notification to tenant admin
    console.log(`Sending offboarding notification to tenant: ${tenantId}`);
    // Email service integration
  }

  async logOffboarding(tenantId, reason, status) {
    console.log({
      event: 'tenant_offboarding',
      tenantId,
      reason,
      status,
      timestamp: new Date()
    });
  }
}
```

## 24.5 Scaling Multi-Tenant Applications

### 24.5.1 Noisy Neighbor Mitigation

```javascript
// Detect and mitigate noisy neighbor problems
class NoisyNeighborMitigation {
  constructor(db, alertService) {
    this.db = db;
    this.alertService = alertService;
    this.metrics = new Map();
  }

  async monitorTenantActivity() {
    // Collect metrics for all tenants
    const tenants = await this.db.collection('tenants')
      .find({ status: 'active' })
      .toArray();

    for (const tenant of tenants) {
      const metrics = await this.collectTenantMetrics(tenant.tenantId);
      this.metrics.set(tenant.tenantId, metrics);

      // Analyze for noisy neighbor behavior
      const analysis = this.analyzeMetrics(metrics, tenant.plan);

      if (analysis.isNoisy) {
        await this.handleNoisyNeighbor(tenant.tenantId, analysis);
      }
    }
  }

  async collectTenantMetrics(tenantId) {
    const now = Date.now();
    const oneHourAgo = now - (60 * 60 * 1000);

    // Count operations in last hour
    const operations = await this.db.collection('audit_log')
      .countDocuments({
        tenantId: tenantId,
        timestamp: { $gte: new Date(oneHourAgo) }
      });

    // Get current connections
    const serverStatus = await this.db.admin().command({ serverStatus: 1 });
    // In practice, you'd track per-tenant connections

    // Calculate data size
    const stats = await this.getTenantDataSize(tenantId);

    return {
      operations: operations,
      operationsPerSecond: operations / 3600,
      dataSize: stats.dataSize,
      connections: 0, // Placeholder
      timestamp: now
    };
  }

  async getTenantDataSize(tenantId) {
    const pipeline = [
      { $match: { tenantId: tenantId } },
      {
        $group: {
          _id: null,
          totalSize: { $sum: { $bsonSize: '$$ROOT' } },
          count: { $sum: 1 }
        }
      }
    ];

    const result = await this.db.collection('data')
      .aggregate(pipeline)
      .toArray();

    return result[0] || { totalSize: 0, count: 0 };
  }

  analyzeMetrics(metrics, plan) {
    // Define thresholds based on plan
    const thresholds = {
      free: { opsPerSec: 1, dataSize: 100 * 1024 * 1024 },
      pro: { opsPerSec: 10, dataSize: 10 * 1024 * 1024 * 1024 },
      enterprise: { opsPerSec: 100, dataSize: 100 * 1024 * 1024 * 1024 }
    };

    const threshold = thresholds[plan] || thresholds.free;

    const issues = [];

    if (metrics.operationsPerSecond > threshold.opsPerSec * 2) {
      issues.push({
        type: 'high_operations',
        severity: 'high',
        current: metrics.operationsPerSecond,
        threshold: threshold.opsPerSec
      });
    }

    if (metrics.dataSize > threshold.dataSize * 1.5) {
      issues.push({
        type: 'excessive_storage',
        severity: 'medium',
        current: metrics.dataSize,
        threshold: threshold.dataSize
      });
    }

    return {
      isNoisy: issues.length > 0,
      issues: issues
    };
  }

  async handleNoisyNeighbor(tenantId, analysis) {
    console.log(`Noisy neighbor detected: ${tenantId}`);

    for (const issue of analysis.issues) {
      switch (issue.type) {
        case 'high_operations':
          // Implement rate limiting
          await this.applyRateLimit(tenantId, issue);
          break;

        case 'excessive_storage':
          // Notify tenant to upgrade or clean up
          await this.notifyStorageLimit(tenantId, issue);
          break;
      }

      // Alert operations team
      await this.alertService.send({
        severity: issue.severity,
        message: `Noisy neighbor: ${tenantId} - ${issue.type}`,
        details: issue
      });
    }
  }

  async applyRateLimit(tenantId, issue) {
    // Temporarily reduce rate limit for noisy tenant
    const newLimit = Math.floor(issue.threshold);

    await this.db.collection('tenants').updateOne(
      { tenantId: tenantId },
      {
        $set: {
          'rateLimit.temporary': newLimit,
          'rateLimit.appliedAt': new Date(),
          'rateLimit.reason': 'noisy_neighbor'
        }
      }
    );

    console.log(`Applied rate limit to tenant ${tenantId}: ${newLimit} ops/sec`);
  }

  async notifyStorageLimit(tenantId, issue) {
    // Send notification to tenant
    console.log(`Notifying tenant ${tenantId} about storage usage`);
  }
}
```

### 24.5.2 Tier-Based Resource Management

```javascript
// Manage resources based on subscription tiers
class TierBasedResourceManager {
  constructor(db) {
    this.db = db;
    this.tiers = this.defineTiers();
  }

  defineTiers() {
    return {
      free: {
        name: 'Free',
        price: 0,
        limits: {
          users: 5,
          storage: 100 * 1024 * 1024, // 100 MB
          apiCalls: 1000,
          features: ['basic']
        },
        performance: {
          readPreference: 'secondaryPreferred',
          writeConcern: { w: 1 },
          priority: 'low'
        }
      },
      pro: {
        name: 'Professional',
        price: 29,
        limits: {
          users: 50,
          storage: 10 * 1024 * 1024 * 1024, // 10 GB
          apiCalls: 100000,
          features: ['basic', 'advanced', 'integrations']
        },
        performance: {
          readPreference: 'primaryPreferred',
          writeConcern: { w: 'majority' },
          priority: 'medium'
        }
      },
      enterprise: {
        name: 'Enterprise',
        price: 299,
        limits: {
          users: -1, // Unlimited
          storage: 100 * 1024 * 1024 * 1024, // 100 GB
          apiCalls: -1, // Unlimited
          features: ['basic', 'advanced', 'integrations', 'custom', 'dedicated_support']
        },
        performance: {
          readPreference: 'primary',
          writeConcern: { w: 'majority', j: true },
          priority: 'high',
          dedicatedResources: true
        }
      }
    };
  }

  async getTenantTier(tenantId) {
    const tenant = await this.db.collection('tenants')
      .findOne({ tenantId: tenantId });

    return this.tiers[tenant.plan] || this.tiers.free;
  }

  async applyTierPerformance(tenantId, operation) {
    const tier = await this.getTenantTier(tenantId);

    // Configure operation based on tier
    const options = {
      readPreference: tier.performance.readPreference,
      writeConcern: tier.performance.writeConcern
    };

    // For enterprise, use dedicated connection
    if (tier.performance.dedicatedResources) {
      // Route to dedicated replica set member
      options.readPreference = {
        mode: 'primary',
        tags: [{ tier: 'enterprise' }]
      };
    }

    return options;
  }

  async checkFeatureAccess(tenantId, feature) {
    const tier = await this.getTenantTier(tenantId);

    return {
      allowed: tier.limits.features.includes(feature),
      tier: tier.name,
      availableFeatures: tier.limits.features
    };
  }

  async suggestUpgrade(tenantId) {
    const tenant = await this.db.collection('tenants')
      .findOne({ tenantId: tenantId });

    const currentTier = this.tiers[tenant.plan];
    const usage = tenant.usage;

    const suggestions = [];

    // Check if approaching limits
    if (currentTier.limits.users !== -1 &&
        usage.users / currentTier.limits.users > 0.8) {
      suggestions.push({
        reason: 'Approaching user limit',
        current: usage.users,
        limit: currentTier.limits.users,
        recommendedTier: this.getNextTier(tenant.plan)
      });
    }

    if (currentTier.limits.storage !== -1 &&
        usage.storage / currentTier.limits.storage > 0.8) {
      suggestions.push({
        reason: 'Approaching storage limit',
        current: usage.storage,
        limit: currentTier.limits.storage,
        recommendedTier: this.getNextTier(tenant.plan)
      });
    }

    return suggestions;
  }

  getNextTier(currentPlan) {
    const progression = ['free', 'pro', 'enterprise'];
    const currentIndex = progression.indexOf(currentPlan);

    return currentIndex < progression.length - 1 ?
      progression[currentIndex + 1] : null;
  }
}
```

## Chapter Summary

In this chapter, we explored comprehensive multi-tenancy patterns for MongoDB SaaS applications:

- **Multi-Tenancy Models**: We implemented database-per-tenant for maximum isolation, collection-per-tenant for balanced resource utilization, document-per-tenant for efficiency, and hybrid approaches that combine models based on tenant size.

- **Tenant Isolation**: We designed secure data segregation with schema validation, implemented security boundaries with role-based access control, and enforced performance isolation with quotas and rate limiting.

- **Schema Design**: We established tenant identifier patterns, created optimal compound indexes, and configured sharding strategies for multi-tenant collections.

- **Lifecycle Management**: We built comprehensive onboarding workflows with validation and provisioning, and secure offboarding processes with data export and scheduled deletion.

- **Scaling Patterns**: We implemented noisy neighbor detection and mitigation, and tier-based resource management that aligns performance with subscription levels.

Multi-tenancy requires careful architectural decisions balancing isolation, resource efficiency, and operational complexity. The choice of model depends on your specific requirements, scale, and customer base.

## Review Questions

1. **Compare database-per-tenant vs document-per-tenant models.**
   - What are the trade-offs in terms of isolation, cost, and complexity?

2. **How do you prevent data leakage in a document-per-tenant model?**
   - What safeguards should be implemented?

3. **Design an indexing strategy for a multi-tenant collection.**
   - How does the shard key impact query performance?

4. **What are the key considerations for tenant onboarding?**
   - What could go wrong and how do you handle failures?

5. **Explain the noisy neighbor problem.**
   - How do you detect and mitigate it?

6. **How would you implement tier-based rate limiting?**
   - What metrics determine the limits?

7. **Design a tenant offboarding process that meets GDPR requirements.**
   - How do you handle data retention and deletion?

8. **What security measures are essential for multi-tenant applications?**
   - How do you ensure tenant isolation at the database level?

9. **How would you migrate a tenant from shared to dedicated infrastructure?**
   - What are the challenges and how do you minimize downtime?

10. **Design a resource quota system for a multi-tenant SaaS application.**
    - How do you enforce quotas without impacting user experience?

## Practical Exercise

Build a complete multi-tenant SaaS platform:

1. Implement all three multi-tenancy models
2. Create tenant management APIs (onboarding, offboarding)
3. Build resource quota and rate limiting systems
4. Implement tier-based feature access
5. Create noisy neighbor detection
6. Design comprehensive audit logging
7. Build tenant analytics dashboard
8. Implement data export functionality
9. Create billing integration
10. Test with multiple tenants under load

Practice scenarios:
- Onboard 100 tenants with different plans
- Simulate noisy neighbor and test mitigation
- Perform tenant migration between models
- Test quota enforcement
- Measure performance isolation
- Execute complete offboarding workflow

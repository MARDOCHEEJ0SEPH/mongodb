/**
 * Chapter 24 - Multi-Tenancy Patterns
 * Different approaches to multi-tenant architectures
 */

const { MongoClient } = require('mongodb');

async function multiTenancyPatterns() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter24_multitenancy');

    console.log('🏢 MULTI-TENANCY PATTERNS\n');

    // =========================
    // PATTERN 1: Database per Tenant
    // =========================
    console.log('1️⃣  Pattern 1: Database per Tenant');
    console.log('='.repeat(60));

    console.log('\n✓ Advantages:');
    console.log('  • Complete data isolation');
    console.log('  • Easy to backup/restore per tenant');
    console.log('  • Simple to scale (can move tenant to different server)');
    console.log('  • Regulatory compliance easier');

    console.log('\n✗ Disadvantages:');
    console.log('  • Management overhead (many databases)');
    console.log('  • Resource inefficiency for small tenants');
    console.log('  • Cross-tenant analytics complex');

    console.log('\n📝 Implementation:');
    const tenant1Db = client.db('tenant_acme');
    const tenant2Db = client.db('tenant_globex');

    await tenant1Db.collection('users').insertOne({
      userId: 'user1',
      name: 'John Doe',
      email: 'john@acme.com'
    });

    await tenant2Db.collection('users').insertOne({
      userId: 'user1',
      name: 'Jane Smith',
      email: 'jane@globex.com'
    });

    console.log('✅ Created separate databases for each tenant\n');

    // =========================
    // PATTERN 2: Collection per Tenant
    // =========================
    console.log('2️⃣  Pattern 2: Collection per Tenant');
    console.log('='.repeat(60));

    console.log('\n✓ Advantages:');
    console.log('  • Better resource utilization than DB per tenant');
    console.log('  • Good isolation');
    console.log('  • Easier to manage than DB per tenant');

    console.log('\n✗ Disadvantages:');
    console.log('  • Collection limit concerns (large number of tenants)');
    console.log('  • Index overhead across collections');

    console.log('\n📝 Implementation:');
    await db.collection('tenant_acme_users').insertOne({
      userId: 'user2',
      name: 'Alice Johnson',
      email: 'alice@acme.com'
    });

    await db.collection('tenant_globex_users').insertOne({
      userId: 'user2',
      name: 'Bob Williams',
      email: 'bob@globex.com'
    });

    console.log('✅ Created separate collections for each tenant\n');

    // =========================
    // PATTERN 3: Document per Tenant (Shared Collection)
    // =========================
    console.log('3️⃣  Pattern 3: Document per Tenant (Most Common)');
    console.log('='.repeat(60));

    console.log('\n✓ Advantages:');
    console.log('  • Most efficient resource usage');
    console.log('  • Simple to implement');
    console.log('  • Easy cross-tenant analytics');
    console.log('  • Scales to millions of tenants');

    console.log('\n✗ Disadvantages:');
    console.log('  • Requires careful query filtering');
    console.log('  • Potential for data leakage bugs');
    console.log('  • Noisy neighbor issues');

    console.log('\n📝 Implementation:');
    const sharedUsers = db.collection('users');

    await sharedUsers.deleteMany({});

    await sharedUsers.insertMany([
      {
        tenantId: 'acme',
        userId: 'user3',
        name: 'Charlie Brown',
        email: 'charlie@acme.com'
      },
      {
        tenantId: 'globex',
        userId: 'user3',
        name: 'Diana Prince',
        email: 'diana@globex.com'
      }
    ]);

    // Create compound index with tenantId
    await sharedUsers.createIndex({ tenantId: 1, userId: 1 });

    console.log('✅ Shared collection with tenantId field');
    console.log('✅ Compound index on {tenantId: 1, userId: 1}\n');

    // =========================
    // TENANT-AWARE QUERIES
    // =========================
    console.log('4️⃣  Tenant-Aware Query Helper');
    console.log('='.repeat(60));

    class TenantAwareCollection {
      constructor(collection, tenantId) {
        this.collection = collection;
        this.tenantId = tenantId;
      }

      // Add tenantId to all queries automatically
      find(query = {}) {
        return this.collection.find({ tenantId: this.tenantId, ...query });
      }

      findOne(query = {}) {
        return this.collection.findOne({ tenantId: this.tenantId, ...query });
      }

      insertOne(doc) {
        return this.collection.insertOne({ tenantId: this.tenantId, ...doc });
      }

      updateMany(filter, update) {
        return this.collection.updateMany(
          { tenantId: this.tenantId, ...filter },
          update
        );
      }

      deleteMany(filter) {
        return this.collection.deleteMany({ tenantId: this.tenantId, ...filter });
      }
    }

    // Usage
    const acmeUsers = new TenantAwareCollection(sharedUsers, 'acme');
    const globexUsers = new TenantAwareCollection(sharedUsers, 'globex');

    // Tenant isolation enforced automatically
    const acmeUserList = await acmeUsers.find({}).toArray();
    const globexUserList = await globexUsers.find({}).toArray();

    console.log(`\n✅ ACME users: ${acmeUserList.length}`);
    console.log(`✅ Globex users: ${globexUserList.length}`);
    console.log('✅ Automatic tenant isolation enforced\n');

    // =========================
    // SHARDING FOR MULTI-TENANCY
    // =========================
    console.log('5️⃣  Sharding Strategy for Multi-Tenancy');
    console.log('='.repeat(60));

    console.log('\n🔑 Recommended Shard Key:');
    console.log('   { tenantId: "hashed" }');
    console.log('   or');
    console.log('   { tenantId: 1, _id: 1 }');

    console.log('\n✓ Benefits:');
    console.log('  • Even distribution across shards');
    console.log('  • Targeted queries (single shard)');
    console.log('  • Horizontal scalability');

    console.log('\n📝 Example shard key command:');
    console.log('   sh.shardCollection("db.users", { tenantId: "hashed" })');
    console.log('');

    // =========================
    // TENANT ISOLATION
    // =========================
    console.log('6️⃣  Tenant Isolation Best Practices');
    console.log('='.repeat(60));

    console.log('\n🔒 Security Measures:');
    console.log('  • Always include tenantId in queries');
    console.log('  • Use compound indexes (tenantId first)');
    console.log('  • Implement middleware/ORM layer');
    console.log('  • Regular security audits');
    console.log('  • Row-level security testing');

    console.log('\n⚡ Performance Isolation:');
    console.log('  • Resource quotas per tenant');
    console.log('  • Rate limiting');
    console.log('  • Priority queues for premium tenants');
    console.log('  • Separate read replicas for large tenants');

    console.log('\n📊 Monitoring:');
    console.log('  • Track usage per tenant');
    console.log('  • Alert on abnormal patterns');
    console.log('  • Capacity planning per tenant');
    console.log('  • Identify noisy neighbors');

    // =========================
    // TENANT MANAGEMENT
    // =========================
    console.log('\n7️⃣  Tenant Lifecycle Management');
    console.log('='.repeat(60));

    const tenants = db.collection('tenants');
    await tenants.deleteMany({});

    await tenants.insertOne({
      tenantId: 'acme',
      name: 'ACME Corporation',
      plan: 'enterprise',
      createdAt: new Date(),
      status: 'active',
      limits: {
        maxUsers: 1000,
        maxStorage: 100 * 1024 * 1024 * 1024, // 100GB
        requestsPerMinute: 1000
      },
      features: ['advanced-analytics', 'priority-support', 'sso']
    });

    console.log('\n✅ Tenant metadata stored for management');
    console.log('✅ Plan limits enforced at application layer');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

multiTenancyPatterns()
  .then(() => console.log('\n🎉 Multi-tenancy patterns demonstration completed!'))
  .catch(console.error);

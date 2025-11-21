/**
 * Chapter 1 - Example 4: Working with Databases and Collections
 *
 * Demonstrates:
 * - Creating and listing databases
 * - Creating and managing collections
 * - Collection options and validation
 * - Database statistics
 */

const { MongoClient } = require('mongodb');

const url = 'mongodb://localhost:27017';
const client = new MongoClient(url);

async function databaseAndCollections() {
  try {
    await client.connect();
    console.log('✅ Connected to MongoDB\n');

    // =========================
    // DATABASE OPERATIONS
    // =========================
    console.log('🗄️  DATABASE OPERATIONS');
    console.log('='.repeat(60));

    // List all databases
    const adminDb = client.db().admin();
    const dbList = await adminDb.listDatabases();

    console.log('📚 Available Databases:');
    dbList.databases.forEach(db => {
      const sizeMB = (db.sizeOnDisk / (1024 * 1024)).toFixed(2);
      console.log(`   - ${db.name}: ${sizeMB} MB ${db.empty ? '(empty)' : ''}`);
    });
    console.log('');

    // Access a specific database
    const db = client.db('chapter01_databases');
    console.log(`🎯 Working with database: ${db.databaseName}\n`);

    // =========================
    // COLLECTION OPERATIONS
    // =========================
    console.log('📁 COLLECTION OPERATIONS');
    console.log('='.repeat(60));

    // Create a simple collection
    await db.createCollection('simple_collection');
    console.log('✅ Created simple_collection');

    // Create collection with options
    await db.createCollection('capped_collection', {
      capped: true,
      size: 1000000, // 1 MB
      max: 100 // Maximum 100 documents
    });
    console.log('✅ Created capped_collection (1 MB, max 100 docs)');

    // Create collection with validation
    await db.createCollection('validated_collection', {
      validator: {
        $jsonSchema: {
          bsonType: 'object',
          required: ['name', 'email', 'age'],
          properties: {
            name: {
              bsonType: 'string',
              description: 'must be a string and is required'
            },
            email: {
              bsonType: 'string',
              pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
              description: 'must be a valid email and is required'
            },
            age: {
              bsonType: 'int',
              minimum: 0,
              maximum: 150,
              description: 'must be an integer between 0 and 150'
            }
          }
        }
      },
      validationLevel: 'strict',
      validationAction: 'error'
    });
    console.log('✅ Created validated_collection with schema validation\n');

    // List all collections
    const collections = await db.listCollections().toArray();
    console.log('📂 Collections in database:');
    collections.forEach(coll => {
      const options = [];
      if (coll.options.capped) options.push('capped');
      if (coll.options.validator) options.push('validated');
      const optStr = options.length > 0 ? ` [${options.join(', ')}]` : '';
      console.log(`   - ${coll.name}${optStr}`);
    });
    console.log('');

    // =========================
    // WORKING WITH COLLECTIONS
    // =========================
    console.log('💾 INSERTING DATA');
    console.log('='.repeat(60));

    const simpleCollection = db.collection('simple_collection');

    // Insert sample data
    const sampleData = [
      { product: 'Laptop', price: 999.99, category: 'Electronics', inStock: true },
      { product: 'Mouse', price: 29.99, category: 'Electronics', inStock: true },
      { product: 'Keyboard', price: 79.99, category: 'Electronics', inStock: false },
      { product: 'Monitor', price: 299.99, category: 'Electronics', inStock: true }
    ];

    await simpleCollection.insertMany(sampleData);
    console.log(`✅ Inserted ${sampleData.length} products\n`);

    // Test validated collection
    const validatedCollection = db.collection('validated_collection');

    try {
      // This should succeed
      await validatedCollection.insertOne({
        name: 'John Doe',
        email: 'john@example.com',
        age: 30
      });
      console.log('✅ Successfully inserted valid document');
    } catch (error) {
      console.log('❌ Validation failed:', error.message);
    }

    try {
      // This should fail validation
      await validatedCollection.insertOne({
        name: 'Jane Doe',
        email: 'invalid-email',
        age: 25
      });
    } catch (error) {
      console.log('❌ Validation correctly rejected invalid email\n');
    }

    // =========================
    // COLLECTION STATISTICS
    // =========================
    console.log('📊 COLLECTION STATISTICS');
    console.log('='.repeat(60));

    const stats = await db.command({ collStats: 'simple_collection' });
    console.log('Statistics for simple_collection:');
    console.log(`   Documents: ${stats.count}`);
    console.log(`   Size: ${stats.size} bytes`);
    console.log(`   Storage Size: ${stats.storageSize} bytes`);
    console.log(`   Indexes: ${stats.nindexes}`);
    console.log(`   Total Index Size: ${stats.totalIndexSize} bytes`);
    console.log('');

    // Database stats
    const dbStats = await db.stats();
    console.log(`Database stats for ${db.databaseName}:`);
    console.log(`   Collections: ${dbStats.collections}`);
    console.log(`   Documents: ${dbStats.objects}`);
    console.log(`   Data Size: ${(dbStats.dataSize / 1024).toFixed(2)} KB`);
    console.log(`   Storage Size: ${(dbStats.storageSize / 1024).toFixed(2)} KB`);
    console.log('');

    // =========================
    // COLLECTION MANAGEMENT
    // =========================
    console.log('🔧 COLLECTION MANAGEMENT');
    console.log('='.repeat(60));

    // Rename a collection
    await simpleCollection.rename('products');
    console.log('✅ Renamed simple_collection to products');

    // Drop a collection
    await db.collection('capped_collection').drop();
    console.log('✅ Dropped capped_collection');

    // List collections again
    const updatedCollections = await db.listCollections().toArray();
    console.log('\n📂 Updated collections list:');
    updatedCollections.forEach(coll => {
      console.log(`   - ${coll.name}`);
    });
    console.log('');

    // =========================
    // CLEANUP
    // =========================
    console.log('🧹 CLEANUP');
    console.log('='.repeat(60));

    // Drop the entire database
    await db.dropDatabase();
    console.log('✅ Dropped database: chapter01_databases\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await client.close();
    console.log('👋 Connection closed');
  }
}

// Execute
databaseAndCollections()
  .then(() => {
    console.log('\n🎉 Database and collection operations completed!');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n💥 Example failed:', error);
    process.exit(1);
  });

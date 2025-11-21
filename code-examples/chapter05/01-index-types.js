/**
 * Chapter 5 - Index Types
 * Comprehensive guide to MongoDB index types
 */

const { MongoClient } = require('mongodb');

async function indexTypes() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter05_indexing');

    console.log('📇 MONGODB INDEX TYPES\n');

    // =========================
    // SINGLE FIELD INDEX
    // =========================
    console.log('1️⃣  SINGLE FIELD INDEX');
    console.log('='.repeat(60));

    const users = db.collection('users_single');
    await users.deleteMany({});
    await users.dropIndexes();

    // Insert sample data
    await users.insertMany(Array.from({ length: 10000 }, (_, i) => ({
      username: `user${i}`,
      email: `user${i}@example.com`,
      age: 20 + (i % 50),
      createdAt: new Date()
    })));

    // Create single field index
    await users.createIndex({ email: 1 });
    console.log('✅ Created index on email field');

    // Query with index
    console.time('Query with index');
    await users.findOne({ email: 'user5000@example.com' });
    console.timeEnd('Query with index');

    // Query without index
    console.time('Query without index (username)');
    await users.findOne({ username: 'user5000' });
    console.timeEnd('Query without index (username)');

    console.log('');

    // =========================
    // COMPOUND INDEX
    // =========================
    console.log('2️⃣  COMPOUND INDEX');
    console.log('='.repeat(60));

    const products = db.collection('products_compound');
    await products.deleteMany({});
    await products.dropIndexes();

    await products.insertMany(Array.from({ length: 5000 }, (_, i) => ({
      category: ['Electronics', 'Clothing', 'Books'][i % 3],
      price: Math.random() * 1000,
      inStock: i % 2 === 0,
      name: `Product ${i}`
    })));

    // Create compound index (category + price)
    await products.createIndex({ category: 1, price: -1 });
    console.log('✅ Created compound index on {category: 1, price: -1}');

    // ESR Rule: Equality, Sort, Range
    const result = await products.find({
      category: 'Electronics', // Equality
      price: { $gte: 100, $lte: 500 } // Range
    })
    .sort({ price: -1 }) // Sort
    .limit(10)
    .toArray();

    console.log(`✅ Found ${result.length} products using compound index`);
    console.log(`   Query uses ESR rule: Equality (category), Sort (price), Range (price)`);
    console.log('');

    // =========================
    // MULTIKEY INDEX (Arrays)
    // =========================
    console.log('3️⃣  MULTIKEY INDEX (Arrays)');
    console.log('='.repeat(60));

    const articles = db.collection('articles_multikey');
    await articles.deleteMany({});
    await articles.dropIndexes();

    await articles.insertMany([
      {
        title: 'MongoDB Basics',
        tags: ['mongodb', 'database', 'nosql'],
        categories: ['tutorial', 'database']
      },
      {
        title: 'Advanced Indexing',
        tags: ['mongodb', 'indexing', 'performance'],
        categories: ['advanced', 'database']
      },
      {
        title: 'Node.js Tutorial',
        tags: ['nodejs', 'javascript', 'backend'],
        categories: ['tutorial', 'programming']
      }
    ]);

    // Create multikey index on array field
    await articles.createIndex({ tags: 1 });
    console.log('✅ Created multikey index on tags array');

    // Query array field
    const tagged = await articles.find({ tags: 'mongodb' }).toArray();
    console.log(`✅ Found ${tagged.length} articles tagged with 'mongodb'`);

    // $all operator with multikey index
    const allTags = await articles.find({
      tags: { $all: ['mongodb', 'indexing'] }
    }).toArray();
    console.log(`✅ Found ${allTags.length} articles with both 'mongodb' and 'indexing' tags`);
    console.log('');

    // =========================
    // TEXT INDEX
    // =========================
    console.log('4️⃣  TEXT INDEX');
    console.log('='.repeat(60));

    const posts = db.collection('posts_text');
    await posts.deleteMany({});
    await posts.dropIndexes();

    await posts.insertMany([
      {
        title: 'Introduction to MongoDB',
        content: 'MongoDB is a popular NoSQL database that uses documents...'
      },
      {
        title: 'MongoDB Indexing Guide',
        content: 'Indexes are crucial for query performance in MongoDB...'
      },
      {
        title: 'SQL vs NoSQL',
        content: 'Comparing relational databases with NoSQL solutions...'
      }
    ]);

    // Create text index
    await posts.createIndex({ title: 'text', content: 'text' });
    console.log('✅ Created text index on title and content');

    // Text search
    const searchResults = await posts.find({
      $text: { $search: 'MongoDB indexing' }
    }).toArray();
    console.log(`✅ Text search found ${searchResults.length} matching documents`);
    console.log('');

    // =========================
    // GEOSPATIAL INDEX
    // =========================
    console.log('5️⃣  GEOSPATIAL INDEX (2dsphere)');
    console.log('='.repeat(60));

    const locations = db.collection('locations_geo');
    await locations.deleteMany({});
    await locations.dropIndexes();

    await locations.insertMany([
      {
        name: 'Central Park',
        location: { type: 'Point', coordinates: [-73.968285, 40.785091] }
      },
      {
        name: 'Times Square',
        location: { type: 'Point', coordinates: [-73.985130, 40.758896] }
      },
      {
        name: 'Statue of Liberty',
        location: { type: 'Point', coordinates: [-74.044500, 40.689247] }
      }
    ]);

    // Create 2dsphere index
    await locations.createIndex({ location: '2dsphere' });
    console.log('✅ Created 2dsphere geospatial index');

    // Find near query
    const nearbyLocations = await locations.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [-73.97, 40.77] // Near Times Square
          },
          $maxDistance: 5000 // 5km
        }
      }
    }).toArray();

    console.log(`✅ Found ${nearbyLocations.length} locations within 5km`);
    console.log('');

    // =========================
    // INDEX INFORMATION
    // =========================
    console.log('6️⃣  INDEX INFORMATION');
    console.log('='.repeat(60));

    const indexes = await products.indexes();
    console.log('Indexes on products collection:');
    indexes.forEach(idx => {
      console.log(`  - ${idx.name}: ${JSON.stringify(idx.key)}`);
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

indexTypes()
  .then(() => console.log('\n🎉 Index types demonstration completed!'))
  .catch(console.error);

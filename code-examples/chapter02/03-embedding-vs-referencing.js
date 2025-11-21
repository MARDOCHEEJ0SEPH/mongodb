/**
 * Chapter 2 - Example 3: Embedding vs Referencing
 *
 * Demonstrates when to embed documents vs when to use references.
 */

const { MongoClient, ObjectId } = require('mongodb');

const url = 'mongodb://localhost:27017';
const dbName = 'chapter02_modeling';

async function demonstrateEmbeddingVsReferencing() {
  const client = new MongoClient(url);

  try {
    await client.connect();
    const db = client.db(dbName);

    console.log('📊 EMBEDDING VS REFERENCING STRATEGIES\n');

    // =========================
    // EMBEDDING (One-to-Few)
    // =========================
    console.log('1️⃣  EMBEDDING - One-to-Few Relationship');
    console.log('='.repeat(70));
    console.log('✅ Use when: Related data is frequently accessed together');
    console.log('✅ Use when: Child documents are bounded (few items)');
    console.log('✅ Use when: Child documents don\'t need independent access\n');

    const blogPosts = db.collection('blog_posts_embedded');
    await blogPosts.deleteMany({});

    // Blog post with embedded comments (good for limited comments)
    await blogPosts.insertOne({
      title: 'Introduction to MongoDB',
      author: 'John Doe',
      content: 'MongoDB is a powerful NoSQL database...',
      publishDate: new Date(),
      comments: [ // Embedded documents
        {
          author: 'Jane',
          text: 'Great article!',
          date: new Date(),
          likes: 5
        },
        {
          author: 'Bob',
          text: 'Very helpful!',
          date: new Date(),
          likes: 3
        }
      ],
      tags: ['mongodb', 'nosql', 'database'],
      stats: {
        views: 1250,
        likes: 87,
        shares: 23
      }
    });

    console.log('✅ Embedded document example:');
    console.log('   - Single query retrieves post with all comments');
    console.log('   - Atomic updates to post and comments');
    console.log('   - No joins needed\n');

    // =========================
    // REFERENCING (One-to-Many)
    // =========================
    console.log('2️⃣  REFERENCING - One-to-Many Relationship');
    console.log('='.repeat(70));
    console.log('✅ Use when: Related data is large or unbounded');
    console.log('✅ Use when: Child documents need independent access');
    console.log('✅ Use when: Duplication would be excessive\n');

    const users = db.collection('users_ref');
    const orders = db.collection('orders_ref');
    await users.deleteMany({});
    await orders.deleteMany({});

    // User document
    const userId = new ObjectId();
    await users.insertOne({
      _id: userId,
      name: 'Alice Johnson',
      email: 'alice@example.com',
      joinDate: new Date()
    });

    // Orders reference the user (many orders per user)
    await orders.insertMany([
      {
        userId: userId, // Reference to user
        orderNumber: 'ORD-001',
        total: 99.99,
        date: new Date(),
        items: ['item1', 'item2']
      },
      {
        userId: userId,
        orderNumber: 'ORD-002',
        total: 149.99,
        date: new Date(),
        items: ['item3']
      }
    ]);

    console.log('✅ Referenced document example:');
    console.log('   - User document stays small');
    console.log('   - Unlimited orders possible');
    console.log('   - Can query orders independently\n');

    // Query with lookup
    const userWithOrders = await users.aggregate([
      { $match: { _id: userId } },
      {
        $lookup: {
          from: 'orders_ref',
          localField: '_id',
          foreignField: 'userId',
          as: 'orders'
        }
      }
    ]).toArray();

    console.log(`✅ User with ${userWithOrders[0].orders.length} orders retrieved via $lookup\n`);

    // =========================
    // HYBRID APPROACH (Extended Reference)
    // =========================
    console.log('3️⃣  HYBRID - Extended Reference Pattern');
    console.log('='.repeat(70));
    console.log('✅ Use when: Need frequent access to subset of data');
    console.log('✅ Use when: Want to avoid joins for common queries\n');

    const products = db.collection('products_hybrid');
    const reviews = db.collection('reviews_hybrid');
    await products.deleteMany({});
    await reviews.deleteMany({});

    const productId = new ObjectId();

    // Product with summary of reviews embedded
    await products.insertOne({
      _id: productId,
      name: 'Laptop Pro 15',
      price: 1299.99,
      // Embed summary information
      reviewSummary: {
        averageRating: 4.5,
        totalReviews: 245,
        recentReviews: [ // Latest 3 reviews embedded
          { author: 'User1', rating: 5, snippet: 'Excellent laptop!' },
          { author: 'User2', rating: 4, snippet: 'Good value' },
          { author: 'User3', rating: 5, snippet: 'Highly recommend' }
        ]
      }
    });

    // Full reviews stored separately
    await reviews.insertMany([
      {
        productId: productId,
        author: 'User1',
        rating: 5,
        title: 'Excellent laptop!',
        text: 'Full review text here...',
        date: new Date(),
        helpful: 15
      },
      // ... hundreds more reviews
    ]);

    console.log('✅ Hybrid approach example:');
    console.log('   - Product page loads fast with embedded summary');
    console.log('   - Full reviews available when needed');
    console.log('   - Best of both approaches\n');

    // =========================
    // DECISION MATRIX
    // =========================
    console.log('4️⃣  DECISION MATRIX');
    console.log('='.repeat(70) + '\n');

    console.log('EMBED when:');
    console.log('  ✓ One-to-few relationship (e.g., blog post → comments)');
    console.log('  ✓ Data accessed together frequently');
    console.log('  ✓ Child data doesn\'t need independent access');
    console.log('  ✓ Atomic operations required');
    console.log('  ✓ Documents won\'t exceed 16MB limit\n');

    console.log('REFERENCE when:');
    console.log('  ✓ One-to-many or many-to-many relationships');
    console.log('  ✓ Large or unbounded child data (e.g., user → orders)');
    console.log('  ✓ Child data accessed independently');
    console.log('  ✓ Duplication would be excessive');
    console.log('  ✓ Document size would be too large\n');

    console.log('USE HYBRID when:');
    console.log('  ✓ Need both fast access and complete data');
    console.log('  ✓ Can identify "hot" subset of data');
    console.log('  ✓ Want to minimize joins for common queries\n');

    // =========================
    // PERFORMANCE COMPARISON
    // =========================
    console.log('5️⃣  PERFORMANCE IMPLICATIONS');
    console.log('='.repeat(70) + '\n');

    // Embedding - single query
    console.time('Embedded query');
    await blogPosts.findOne({ title: 'Introduction to MongoDB' });
    console.timeEnd('Embedded query');

    // Referencing - requires lookup
    console.time('Referenced query with lookup');
    await users.aggregate([
      { $match: { _id: userId } },
      {
        $lookup: {
          from: 'orders_ref',
          localField: '_id',
          foreignField: 'userId',
          as: 'orders'
        }
      }
    ]).toArray();
    console.timeEnd('Referenced query with lookup');

    console.log('\n✅ Embedded documents: Faster reads (single query)');
    console.log('✅ Referenced documents: Better for large/unbounded data\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await client.close();
    console.log('👋 Connection closed\n');
  }
}

demonstrateEmbeddingVsReferencing()
  .then(() => {
    console.log('🎉 Embedding vs Referencing demonstration completed!\n');
    process.exit(0);
  })
  .catch(error => {
    console.error('💥 Example failed:', error);
    process.exit(1);
  });

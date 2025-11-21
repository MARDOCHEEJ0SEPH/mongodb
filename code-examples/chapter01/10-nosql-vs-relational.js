/**
 * Chapter 1 - Example 10: NoSQL vs Relational Database Comparison
 *
 * Demonstrates the advantages of MongoDB's document model over traditional relational databases.
 */

const { MongoClient } = require('mongodb');

const url = 'mongodb://localhost:27017';
const dbName = 'chapter01_nosql_demo';

async function demonstrateNoSQLAdvantages() {
  const client = new MongoClient(url);

  try {
    await client.connect();
    console.log('✅ Connected to MongoDB\n');

    const db = client.db(dbName);

    // =========================
    // 1. FLEXIBLE SCHEMA
    // =========================
    console.log('1️⃣  FLEXIBLE SCHEMA');
    console.log('='.repeat(70));
    console.log('MongoDB: Documents can have different structures\n');

    const users = db.collection('users_flexible');
    await users.deleteMany({});

    await users.insertMany([
      // Basic user
      {
        name: 'Alice',
        email: 'alice@example.com',
        role: 'user'
      },
      // User with additional fields
      {
        name: 'Bob',
        email: 'bob@example.com',
        role: 'admin',
        permissions: ['read', 'write', 'delete'],
        lastLogin: new Date()
      },
      // User with completely different structure
      {
        name: 'Carol',
        email: 'carol@example.com',
        role: 'premium',
        subscription: {
          plan: 'gold',
          startDate: new Date('2024-01-01'),
          features: ['analytics', 'priority-support']
        },
        metadata: {
          source: 'referral',
          campaign: 'spring2024'
        }
      }
    ]);

    console.log('✅ Inserted users with different schemas:');
    const allUsers = await users.find({}).toArray();
    allUsers.forEach(user => {
      console.log(`   - ${user.name}: ${Object.keys(user).length} fields`);
    });
    console.log('');
    console.log('💡 In SQL: Would require multiple tables or many NULL columns\n');

    // =========================
    // 2. EMBEDDED DOCUMENTS
    // =========================
    console.log('2️⃣  EMBEDDED DOCUMENTS (NO JOINS NEEDED)');
    console.log('='.repeat(70));

    const orders = db.collection('orders');
    await orders.deleteMany({});

    // Complete order with all related data embedded
    const orderDoc = {
      orderId: 'ORD-2024-001',
      orderDate: new Date(),
      status: 'shipped',
      customer: {
        customerId: 'CUST-123',
        name: 'John Doe',
        email: 'john@example.com',
        shippingAddress: {
          street: '123 Main St',
          city: 'New York',
          state: 'NY',
          zip: '10001',
          country: 'USA'
        },
        billingAddress: {
          street: '123 Main St',
          city: 'New York',
          state: 'NY',
          zip: '10001',
          country: 'USA'
        }
      },
      items: [
        {
          productId: 'PROD-001',
          name: 'Laptop',
          sku: 'LAP-15-256',
          quantity: 1,
          price: 999.99,
          tax: 80.00,
          total: 1079.99
        },
        {
          productId: 'PROD-002',
          name: 'Mouse',
          sku: 'MOU-WIRELESS',
          quantity: 2,
          price: 29.99,
          tax: 4.80,
          total: 64.78
        }
      ],
      totals: {
        subtotal: 1059.97,
        tax: 84.80,
        shipping: 15.00,
        grandTotal: 1159.77
      },
      payment: {
        method: 'credit_card',
        last4: '4242',
        transactionId: 'TXN-789456'
      },
      tracking: {
        carrier: 'UPS',
        trackingNumber: '1Z999AA10123456784',
        estimatedDelivery: new Date('2024-12-01')
      }
    };

    await orders.insertOne(orderDoc);
    console.log('✅ Inserted complete order with embedded data');

    // Retrieve complete order in single query
    const retrievedOrder = await orders.findOne({ orderId: 'ORD-2024-001' });
    console.log(`\n📦 Order ${retrievedOrder.orderId}:`);
    console.log(`   Customer: ${retrievedOrder.customer.name}`);
    console.log(`   Items: ${retrievedOrder.items.length}`);
    console.log(`   Total: $${retrievedOrder.totals.grandTotal}`);
    console.log(`   Status: ${retrievedOrder.status}`);
    console.log('');
    console.log('💡 In SQL: Would require 5+ table JOINs\n');

    // =========================
    // 3. ARRAYS AND NESTED STRUCTURES
    // =========================
    console.log('3️⃣  ARRAYS AND NESTED STRUCTURES');
    console.log('='.repeat(70));

    const blogPosts = db.collection('blog_posts');
    await blogPosts.deleteMany({});

    const postDoc = {
      title: 'Introduction to MongoDB',
      author: {
        id: 'USER-001',
        name: 'Jane Smith',
        bio: 'Database enthusiast'
      },
      content: 'MongoDB is a powerful NoSQL database...',
      publishDate: new Date(),
      tags: ['mongodb', 'nosql', 'database', 'tutorial'],
      categories: [
        { id: 'CAT-001', name: 'Databases' },
        { id: 'CAT-002', name: 'Tutorials' }
      ],
      comments: [
        {
          commentId: 'COMMENT-001',
          author: 'Bob',
          text: 'Great article!',
          date: new Date(),
          likes: 5,
          replies: [
            {
              author: 'Alice',
              text: 'I agree!',
              date: new Date()
            }
          ]
        },
        {
          commentId: 'COMMENT-002',
          author: 'Charlie',
          text: 'Very helpful, thanks!',
          date: new Date(),
          likes: 3,
          replies: []
        }
      ],
      stats: {
        views: 1250,
        likes: 87,
        shares: 23
      }
    };

    await blogPosts.insertOne(postDoc);
    console.log('✅ Inserted blog post with nested comments and arrays');

    // Query nested data
    const postsWithMongoDB = await blogPosts.find({ tags: 'mongodb' }).toArray();
    console.log(`\n📝 Posts tagged 'mongodb': ${postsWithMongoDB.length}`);

    // Query array elements
    const popularPosts = await blogPosts.find({ 'stats.views': { $gt: 1000 } }).toArray();
    console.log(`📈 Posts with >1000 views: ${popularPosts.length}`);
    console.log('');
    console.log('💡 In SQL: Arrays would require separate tables and complex queries\n');

    // =========================
    // 4. POLYMORPHIC DATA
    // =========================
    console.log('4️⃣  POLYMORPHIC DATA');
    console.log('='.repeat(70));

    const notifications = db.collection('notifications');
    await notifications.deleteMany({});

    await notifications.insertMany([
      // Email notification
      {
        type: 'email',
        userId: 'USER-001',
        timestamp: new Date(),
        subject: 'Welcome!',
        body: 'Thank you for signing up',
        from: 'noreply@example.com',
        to: 'user@example.com',
        status: 'sent'
      },
      // SMS notification
      {
        type: 'sms',
        userId: 'USER-001',
        timestamp: new Date(),
        message: 'Your code is 123456',
        phone: '+1234567890',
        carrier: 'Twilio',
        status: 'delivered'
      },
      // Push notification
      {
        type: 'push',
        userId: 'USER-001',
        timestamp: new Date(),
        title: 'New message',
        body: 'You have a new message',
        deviceToken: 'device-token-here',
        platform: 'iOS',
        badge: 1,
        status: 'sent'
      },
      // In-app notification
      {
        type: 'in_app',
        userId: 'USER-001',
        timestamp: new Date(),
        message: 'Check out our new features!',
        action: '/features',
        priority: 'high',
        read: false
      }
    ]);

    console.log('✅ Inserted different types of notifications in same collection');

    const userNotifications = await notifications.find({ userId: 'USER-001' }).toArray();
    console.log(`\n📬 Notifications for USER-001:`);
    userNotifications.forEach(notif => {
      console.log(`   - ${notif.type}: ${notif.status || 'pending'}`);
    });
    console.log('');
    console.log('💡 In SQL: Would require multiple tables or complex inheritance\n');

    // =========================
    // 5. PERFORMANCE COMPARISON
    // =========================
    console.log('5️⃣  PERFORMANCE: SINGLE QUERY VS MULTIPLE JOINS');
    console.log('='.repeat(70));

    console.log('\nMongoDB Approach:');
    console.log('   SELECT * FROM orders WHERE orderId = "ORD-2024-001"');
    console.log('   → Single query, complete data in one document');

    console.log('\nSQL Approach (equivalent):');
    console.log('   SELECT * FROM orders o');
    console.log('   JOIN customers c ON o.customer_id = c.id');
    console.log('   JOIN addresses sa ON c.shipping_address_id = sa.id');
    console.log('   JOIN addresses ba ON c.billing_address_id = ba.id');
    console.log('   JOIN order_items oi ON o.id = oi.order_id');
    console.log('   JOIN products p ON oi.product_id = p.id');
    console.log('   JOIN payments pm ON o.id = pm.order_id');
    console.log('   JOIN tracking t ON o.id = t.order_id');
    console.log('   WHERE o.order_id = "ORD-2024-001"');
    console.log('   → Multiple joins, slower performance\n');

    // =========================
    // 6. SCALABILITY
    // =========================
    console.log('6️⃣  HORIZONTAL SCALABILITY');
    console.log('='.repeat(70));

    console.log('MongoDB advantages:');
    console.log('   ✓ Easy horizontal scaling with sharding');
    console.log('   ✓ Automatic data distribution');
    console.log('   ✓ No need to redesign schema for sharding');
    console.log('   ✓ Built-in replication for high availability');
    console.log('   ✓ Geographic distribution support');
    console.log('');
    console.log('SQL limitations:');
    console.log('   ✗ Vertical scaling primarily');
    console.log('   ✗ Complex sharding implementations');
    console.log('   ✗ JOIN operations across shards are expensive');
    console.log('   ✗ Schema changes can be disruptive\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await client.close();
    console.log('👋 Connection closed\n');
  }
}

// Execute
demonstrateNoSQLAdvantages()
  .then(() => {
    console.log('🎉 NoSQL vs Relational comparison completed!');
    console.log('\n💡 Key Takeaways:');
    console.log('   • MongoDB excels at flexible, hierarchical data');
    console.log('   • Embedded documents eliminate expensive JOINs');
    console.log('   • Arrays and nested structures are first-class citizens');
    console.log('   • Horizontal scaling is built-in');
    console.log('   • Schema flexibility allows rapid iteration\n');
    process.exit(0);
  })
  .catch(error => {
    console.error('💥 Example failed:', error);
    process.exit(1);
  });

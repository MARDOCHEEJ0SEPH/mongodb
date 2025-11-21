/**
 * Chapter 1 - Example 8: MongoDB Atlas Connection
 *
 * Demonstrates connecting to MongoDB Atlas (cloud database).
 * Requires: export MONGODB_ATLAS_URI="your-atlas-connection-string"
 */

const { MongoClient } = require('mongodb');

// Get Atlas URI from environment variable
const atlasUri = process.env.MONGODB_ATLAS_URI || '';

async function connectToAtlas() {
  if (!atlasUri || atlasUri.length === 0) {
    console.log('⚠️  MongoDB Atlas Connection Example\n');
    console.log('This example requires a MongoDB Atlas connection string.');
    console.log('');
    console.log('📝 Setup Instructions:');
    console.log('');
    console.log('1. Sign up for MongoDB Atlas (free tier available):');
    console.log('   https://www.mongodb.com/cloud/atlas/register');
    console.log('');
    console.log('2. Create a cluster and get your connection string');
    console.log('');
    console.log('3. Set the environment variable:');
    console.log('   export MONGODB_ATLAS_URI="mongodb+srv://username:password@cluster.mongodb.net/dbname"');
    console.log('');
    console.log('4. Run this example again');
    console.log('');
    console.log('💡 Connection String Format:');
    console.log('   mongodb+srv://<username>:<password>@<cluster-url>/<database>?retryWrites=true&w=majority');
    console.log('');
    console.log('🔒 Security Best Practices:');
    console.log('   ✓ Use environment variables for credentials');
    console.log('   ✓ Enable IP whitelist in Atlas');
    console.log('   ✓ Use strong passwords');
    console.log('   ✓ Enable database authentication');
    console.log('   ✓ Use TLS/SSL (enabled by default with Atlas)');
    console.log('');
    return;
  }

  console.log('🌍 Connecting to MongoDB Atlas...\n');

  const client = new MongoClient(atlasUri, {
    // Recommended options for Atlas
    retryWrites: true,
    retryReads: true,
    w: 'majority',
    maxPoolSize: 50,
    serverSelectionTimeoutMS: 5000
  });

  try {
    // Connect to Atlas
    await client.connect();
    console.log('✅ Successfully connected to MongoDB Atlas!\n');

    // Get database from connection string or use default
    const db = client.db();
    console.log(`📊 Database: ${db.databaseName}\n`);

    // Verify connection with ping
    await db.admin().command({ ping: 1 });
    console.log('✅ Ping successful\n');

    // Get cluster information
    const serverStatus = await db.admin().command({ serverStatus: 1 });
    console.log('🌐 Cluster Information:');
    console.log(`   MongoDB Version: ${serverStatus.version}`);
    console.log(`   Host: ${serverStatus.host}`);
    console.log(`   Process: ${serverStatus.process}`);
    console.log(`   Uptime: ${Math.floor(serverStatus.uptime / 3600)} hours`);
    console.log('');

    // Insert a test document
    const testCollection = db.collection('atlas_test');
    const testDoc = {
      message: 'Hello from MongoDB Atlas!',
      timestamp: new Date(),
      source: 'Node.js driver'
    };

    const result = await testCollection.insertOne(testDoc);
    console.log(`✅ Inserted test document: ${result.insertedId}\n`);

    // Retrieve the document
    const retrieved = await testCollection.findOne({ _id: result.insertedId });
    console.log('📄 Retrieved document:');
    console.log(JSON.stringify(retrieved, null, 2));
    console.log('');

    // Get collection stats
    const stats = await db.command({ collStats: 'atlas_test' });
    console.log('📊 Collection Stats:');
    console.log(`   Documents: ${stats.count}`);
    console.log(`   Size: ${(stats.size / 1024).toFixed(2)} KB`);
    console.log('');

    // List all collections
    const collections = await db.listCollections().toArray();
    console.log('📂 Collections:');
    collections.forEach(coll => {
      console.log(`   - ${coll.name}`);
    });
    console.log('');

    console.log('💡 Atlas Features Available:');
    console.log('   ✓ Automatic backups');
    console.log('   ✓ Performance monitoring');
    console.log('   ✓ Global clusters');
    console.log('   ✓ Full-text search');
    console.log('   ✓ Charts and visualizations');
    console.log('   ✓ Realm sync for mobile apps');
    console.log('');

  } catch (error) {
    console.error('❌ Atlas connection error:', error.message);
    console.log('');
    console.log('🔍 Troubleshooting:');
    console.log('   1. Check your connection string format');
    console.log('   2. Verify username and password');
    console.log('   3. Ensure IP whitelist includes your IP');
    console.log('   4. Check network connectivity');
    console.log('   5. Verify cluster is running');
    console.log('');
    throw error;
  } finally {
    await client.close();
    console.log('👋 Connection closed\n');
  }
}

// Execute
connectToAtlas()
  .then(() => {
    console.log('🎉 Atlas connection example completed!\n');
    process.exit(0);
  })
  .catch(error => {
    // Error already logged
    process.exit(1);
  });

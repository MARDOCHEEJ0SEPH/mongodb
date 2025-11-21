/**
 * Chapter 1 - Example 1: Basic MongoDB Connection
 *
 * This example demonstrates:
 * - Connecting to a MongoDB instance
 * - Verifying the connection
 * - Listing databases
 * - Gracefully closing the connection
 */

const { MongoClient } = require('mongodb');

// Connection URL - connects to local MongoDB instance
const url = 'mongodb://localhost:27017';

// Database name
const dbName = 'chapter01_intro';

// Create a MongoClient with options
const client = new MongoClient(url, {
  // Connection pool settings
  maxPoolSize: 10,
  minPoolSize: 2,

  // Timeout settings
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
});

async function connectToMongoDB() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    console.log(`   URL: ${url}`);
    console.log('');

    // Connect to the MongoDB server
    await client.connect();
    console.log('✅ Successfully connected to MongoDB!');
    console.log('');

    // Access the admin database to run admin commands
    const adminDb = client.db('admin');

    // Get server information
    const serverInfo = await adminDb.command({ serverStatus: 1 });
    console.log('📊 Server Information:');
    console.log(`   MongoDB Version: ${serverInfo.version}`);
    console.log(`   Uptime: ${Math.floor(serverInfo.uptime / 60)} minutes`);
    console.log(`   Connections: ${serverInfo.connections.current} current, ${serverInfo.connections.available} available`);
    console.log('');

    // List all databases
    const databasesList = await client.db().admin().listDatabases();
    console.log('📚 Available Databases:');
    databasesList.databases.forEach(db => {
      const sizeInMB = (db.sizeOnDisk / (1024 * 1024)).toFixed(2);
      console.log(`   - ${db.name}: ${sizeInMB} MB`);
    });
    console.log('');

    // Access our specific database
    const database = client.db(dbName);
    console.log(`🎯 Working with database: ${dbName}`);

    // Create a test collection and insert a document
    const testCollection = database.collection('connection_test');
    const testDoc = {
      message: 'Hello MongoDB!',
      timestamp: new Date(),
      example: 'Chapter 1 - Connection Test'
    };

    const insertResult = await testCollection.insertOne(testDoc);
    console.log(`✅ Inserted test document with ID: ${insertResult.insertedId}`);

    // Retrieve the document
    const retrievedDoc = await testCollection.findOne({ _id: insertResult.insertedId });
    console.log('📄 Retrieved document:');
    console.log(JSON.stringify(retrievedDoc, null, 2));
    console.log('');

    // Get collection stats
    const stats = await database.command({ collStats: 'connection_test' });
    console.log('📈 Collection Statistics:');
    console.log(`   Documents: ${stats.count}`);
    console.log(`   Size: ${stats.size} bytes`);
    console.log(`   Storage: ${stats.storageSize} bytes`);
    console.log('');

  } catch (error) {
    console.error('❌ Error connecting to MongoDB:', error.message);
    throw error;
  } finally {
    // Close the connection
    await client.close();
    console.log('👋 Connection closed successfully');
  }
}

// Execute the connection function
connectToMongoDB()
  .then(() => {
    console.log('');
    console.log('🎉 Example completed successfully!');
    process.exit(0);
  })
  .catch(error => {
    console.error('💥 Example failed:', error);
    process.exit(1);
  });

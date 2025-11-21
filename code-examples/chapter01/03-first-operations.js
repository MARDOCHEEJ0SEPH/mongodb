/**
 * Chapter 1 - Example 3: First CRUD Operations
 *
 * A comprehensive walkthrough of basic CRUD operations:
 * - Create (Insert)
 * - Read (Find)
 * - Update
 * - Delete
 */

const { MongoClient, ObjectId } = require('mongodb');

const url = 'mongodb://localhost:27017';
const dbName = 'chapter01_intro';
const client = new MongoClient(url);

async function firstOperations() {
  try {
    await client.connect();
    console.log('✅ Connected to MongoDB\n');

    const db = client.db(dbName);
    const usersCollection = db.collection('users');

    // Clear any existing data for clean demo
    await usersCollection.deleteMany({});
    console.log('🧹 Cleared existing data\n');

    // =========================
    // CREATE (INSERT) OPERATIONS
    // =========================
    console.log('📝 CREATE OPERATIONS');
    console.log('=' .repeat(50));

    // Insert a single document
    const singleUser = {
      name: 'Alice Johnson',
      email: 'alice@example.com',
      age: 28,
      city: 'New York',
      interests: ['reading', 'travel', 'photography'],
      joinedDate: new Date(),
      isActive: true
    };

    const insertOneResult = await usersCollection.insertOne(singleUser);
    console.log(`✅ Inserted single user with ID: ${insertOneResult.insertedId}`);

    // Insert multiple documents
    const multipleUsers = [
      {
        name: 'Bob Smith',
        email: 'bob@example.com',
        age: 35,
        city: 'San Francisco',
        interests: ['coding', 'hiking', 'coffee'],
        joinedDate: new Date(),
        isActive: true
      },
      {
        name: 'Carol White',
        email: 'carol@example.com',
        age: 42,
        city: 'Seattle',
        interests: ['music', 'cooking', 'yoga'],
        joinedDate: new Date(),
        isActive: false
      },
      {
        name: 'David Brown',
        email: 'david@example.com',
        age: 31,
        city: 'Austin',
        interests: ['sports', 'gaming', 'travel'],
        joinedDate: new Date(),
        isActive: true
      }
    ];

    const insertManyResult = await usersCollection.insertMany(multipleUsers);
    console.log(`✅ Inserted ${insertManyResult.insertedCount} users`);
    console.log(`   IDs: ${Object.values(insertManyResult.insertedIds).join(', ')}\n`);

    // =========================
    // READ (FIND) OPERATIONS
    // =========================
    console.log('📖 READ OPERATIONS');
    console.log('='.repeat(50));

    // Find all documents
    const allUsers = await usersCollection.find({}).toArray();
    console.log(`✅ Found ${allUsers.length} total users`);

    // Find one specific document
    const oneUser = await usersCollection.findOne({ name: 'Alice Johnson' });
    console.log(`✅ Found user: ${oneUser.name} (${oneUser.email})`);

    // Find with query filters
    const activeUsers = await usersCollection.find({ isActive: true }).toArray();
    console.log(`✅ Found ${activeUsers.length} active users`);

    // Find with query operators
    const youngUsers = await usersCollection.find({ age: { $lt: 35 } }).toArray();
    console.log(`✅ Found ${youngUsers.length} users under 35 years old`);

    // Find with projection (selecting specific fields)
    const namesAndEmails = await usersCollection
      .find({}, { projection: { name: 1, email: 1, _id: 0 } })
      .toArray();
    console.log('✅ Names and emails only:');
    namesAndEmails.forEach(user => {
      console.log(`   - ${user.name}: ${user.email}`);
    });

    // Find with sorting
    const sortedByAge = await usersCollection
      .find({})
      .sort({ age: -1 })
      .toArray();
    console.log('✅ Users sorted by age (descending):');
    sortedByAge.forEach(user => {
      console.log(`   - ${user.name}: ${user.age} years old`);
    });

    // Find with limit
    const limitedUsers = await usersCollection
      .find({})
      .limit(2)
      .toArray();
    console.log(`✅ Limited to 2 users: ${limitedUsers.map(u => u.name).join(', ')}\n`);

    // =========================
    // UPDATE OPERATIONS
    // =========================
    console.log('✏️  UPDATE OPERATIONS');
    console.log('='.repeat(50));

    // Update one document
    const updateOneResult = await usersCollection.updateOne(
      { name: 'Alice Johnson' },
      { $set: { age: 29, city: 'Boston' } }
    );
    console.log(`✅ Modified ${updateOneResult.modifiedCount} document`);

    // Update with operators
    await usersCollection.updateOne(
      { name: 'Bob Smith' },
      {
        $set: { lastLogin: new Date() },
        $inc: { age: 1 },
        $push: { interests: 'reading' }
      }
    );
    console.log('✅ Updated Bob with $set, $inc, and $push operators');

    // Update multiple documents
    const updateManyResult = await usersCollection.updateMany(
      { isActive: true },
      { $set: { verified: true, lastUpdated: new Date() } }
    );
    console.log(`✅ Modified ${updateManyResult.modifiedCount} active users`);

    // Upsert (update or insert)
    const upsertResult = await usersCollection.updateOne(
      { email: 'eve@example.com' },
      {
        $set: {
          name: 'Eve Davis',
          email: 'eve@example.com',
          age: 27,
          city: 'Portland',
          joinedDate: new Date()
        }
      },
      { upsert: true }
    );
    console.log(`✅ Upserted document (upsertedId: ${upsertResult.upsertedId})\n`);

    // =========================
    // DELETE OPERATIONS
    // =========================
    console.log('🗑️  DELETE OPERATIONS');
    console.log('='.repeat(50));

    // Delete one document
    const deleteOneResult = await usersCollection.deleteOne({ name: 'Eve Davis' });
    console.log(`✅ Deleted ${deleteOneResult.deletedCount} document`);

    // Delete multiple documents
    const deleteManyResult = await usersCollection.deleteMany({ isActive: false });
    console.log(`✅ Deleted ${deleteManyResult.deletedCount} inactive users\n`);

    // =========================
    // FINAL COUNT
    // =========================
    console.log('📊 FINAL STATISTICS');
    console.log('='.repeat(50));

    const finalCount = await usersCollection.countDocuments({});
    console.log(`✅ Total users remaining: ${finalCount}`);

    const finalUsers = await usersCollection.find({}).toArray();
    console.log('\n📋 Remaining users:');
    finalUsers.forEach(user => {
      console.log(`   - ${user.name} (${user.age}) - ${user.city}`);
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await client.close();
    console.log('\n👋 Connection closed');
  }
}

// Execute
firstOperations()
  .then(() => {
    console.log('\n🎉 CRUD operations completed successfully!');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n💥 Example failed:', error);
    process.exit(1);
  });

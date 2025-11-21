/**
 * Chapter 3 - Update Operations
 * Comprehensive guide to updating documents with various operators
 */

const { MongoClient } = require('mongodb');

async function updateOperations() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter03_crud');
    const users = db.collection('users');

    await users.deleteMany({});

    // Insert sample data
    await users.insertMany([
      {
        username: 'alice',
        email: 'alice@example.com',
        age: 28,
        score: 100,
        tags: ['javascript', 'mongodb'],
        profile: { city: 'New York', verified: false }
      },
      {
        username: 'bob',
        email: 'bob@example.com',
        age: 35,
        score: 250,
        tags: ['python'],
        profile: { city: 'San Francisco', verified: true }
      }
    ]);

    console.log('✏️  UPDATE OPERATIONS\n');

    // =========================
    // $SET OPERATOR
    // =========================
    console.log('1️⃣  $set - Set field values');
    console.log('='.repeat(60));

    await users.updateOne(
      { username: 'alice' },
      { $set: { 'profile.verified': true, lastLogin: new Date() } }
    );
    console.log('✅ Updated alice: set verified=true and lastLogin\n');

    // =========================
    // $INC OPERATOR
    // =========================
    console.log('2️⃣  $inc - Increment numeric values');
    console.log('='.repeat(60));

    await users.updateOne(
      { username: 'alice' },
      { $inc: { score: 50, age: 1 } }
    );
    console.log('✅ Incremented alice: score +50, age +1\n');

    // =========================
    // ARRAY OPERATORS
    // =========================
    console.log('3️⃣  Array operators - $push, $pull, $addToSet');
    console.log('='.repeat(60));

    // $push - add to array
    await users.updateOne(
      { username: 'alice' },
      { $push: { tags: 'react' } }
    );
    console.log('✅ $push: Added "react" to tags');

    // $addToSet - add only if not exists
    await users.updateOne(
      { username: 'alice' },
      { $addToSet: { tags: 'mongodb' } } // Won't add (already exists)
    );
    console.log('✅ $addToSet: Tried to add duplicate (ignored)');

    // $pull - remove from array
    await users.updateOne(
      { username: 'alice' },
      { $pull: { tags: 'javascript' } }
    );
    console.log('✅ $pull: Removed "javascript" from tags\n');

    // =========================
    // UPDATE MANY
    // =========================
    console.log('4️⃣  updateMany - Update multiple documents');
    console.log('='.repeat(60));

    const result = await users.updateMany(
      { age: { $gte: 30 } },
      { $set: { category: 'senior', updatedAt: new Date() } }
    );
    console.log(`✅ Modified ${result.modifiedCount} documents\n`);

    // =========================
    // UPSERT
    // =========================
    console.log('5️⃣  Upsert - Update or Insert');
    console.log('='.repeat(60));

    const upsertResult = await users.updateOne(
      { username: 'charlie' },
      {
        $set: {
          email: 'charlie@example.com',
          age: 30,
          createdAt: new Date()
        }
      },
      { upsert: true }
    );
    console.log(`✅ Upserted: ${upsertResult.upsertedId ? 'Created new' : 'Updated existing'}\n`);

    // =========================
    // FIND AND MODIFY
    // =========================
    console.log('6️⃣  findOneAndUpdate - Atomic read and update');
    console.log('='.repeat(60));

    const updated = await users.findOneAndUpdate(
      { username: 'alice' },
      { $inc: { score: 25 } },
      { returnDocument: 'after' }
    );
    console.log(`✅ Alice's new score: ${updated.score}\n`);

    // =========================
    // COMPLEX UPDATE
    // =========================
    console.log('7️⃣  Complex update with multiple operators');
    console.log('='.repeat(60));

    await users.updateOne(
      { username: 'bob' },
      {
        $set: { 'profile.city': 'Seattle' },
        $inc: { score: 100 },
        $push: { tags: 'docker' },
        $currentDate: { lastModified: true }
      }
    );
    console.log('✅ Complex update applied to bob\n');

    // Show final state
    const allUsers = await users.find({}).toArray();
    console.log('📊 Final State:');
    allUsers.forEach(user => {
      console.log(`   ${user.username}: score=${user.score}, tags=[${user.tags.join(', ')}]`);
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

updateOperations()
  .then(() => console.log('\n🎉 Update operations completed!'))
  .catch(console.error);

/**
 * Chapter 8 - Multi-Document Transactions
 * ACID transactions in MongoDB
 */

const { MongoClient } = require('mongodb');

async function demonstrateTransactions() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter08_transactions');

    console.log('💳 MONGODB TRANSACTIONS\n');

    // =========================
    // BASIC TRANSACTION
    // =========================
    console.log('1️⃣  Basic Transaction - Bank Transfer');
    console.log('='.repeat(60));

    const accounts = db.collection('accounts');
    await accounts.deleteMany({});

    // Setup initial accounts
    await accounts.insertMany([
      { accountId: 'ACC001', owner: 'Alice', balance: 1000 },
      { accountId: 'ACC002', owner: 'Bob', balance: 500 }
    ]);

    // Start a transaction
    const session = client.startSession();

    try {
      await session.withTransaction(async () => {
        // Debit from Alice
        await accounts.updateOne(
          { accountId: 'ACC001' },
          { $inc: { balance: -200 } },
          { session }
        );

        // Credit to Bob
        await accounts.updateOne(
          { accountId: 'ACC002' },
          { $inc: { balance: 200 } },
          { session }
        );

        console.log('✅ Transaction committed: Transferred $200 from Alice to Bob');
      });
    } finally {
      await session.endSession();
    }

    // Verify balances
    const finalBalances = await accounts.find({}).toArray();
    finalBalances.forEach(acc => {
      console.log(`   ${acc.owner}: $${acc.balance}`);
    });
    console.log('');

    // =========================
    // TRANSACTION WITH ROLLBACK
    // =========================
    console.log('2️⃣  Transaction with Rollback');
    console.log('='.repeat(60));

    const session2 = client.startSession();

    try {
      await session2.withTransaction(async () => {
        // Try to debit more than available
        const result = await accounts.findOneAndUpdate(
          { accountId: 'ACC002', balance: { $gte: 1000 } },
          { $inc: { balance: -1000 } },
          { session: session2 }
        );

        if (!result) {
          throw new Error('Insufficient funds');
        }

        await accounts.updateOne(
          { accountId: 'ACC001' },
          { $inc: { balance: 1000 } },
          { session: session2 }
        );
      });
    } catch (error) {
      console.log(`❌ Transaction aborted: ${error.message}`);
      console.log('✅ Balances unchanged (rolled back)');
    } finally {
      await session2.endSession();
    }
    console.log('');

    // =========================
    // TRANSACTION OPTIONS
    // =========================
    console.log('3️⃣  Transaction with Options');
    console.log('='.repeat(60));

    const session3 = client.startSession();

    try {
      const transactionOptions = {
        readPreference: 'primary',
        readConcern: { level: 'majority' },
        writeConcern: { w: 'majority', wtimeout: 5000 }
      };

      await session3.withTransaction(async () => {
        const orders = db.collection('orders');
        const inventory = db.collection('inventory');

        // Insert order
        await orders.insertOne(
          {
            orderId: 'ORD001',
            product: 'Widget',
            quantity: 5,
            timestamp: new Date()
          },
          { session: session3 }
        );

        // Update inventory
        await inventory.updateOne(
          { product: 'Widget' },
          { $inc: { quantity: -5 } },
          { session: session3, upsert: true }
        );

        console.log('✅ Order placed and inventory updated atomically');
      }, transactionOptions);
    } finally {
      await session3.endSession();
    }
    console.log('');

    // =========================
    // MANUAL TRANSACTION CONTROL
    // =========================
    console.log('4️⃣  Manual Transaction Control');
    console.log('='.repeat(60));

    const session4 = client.startSession();

    try {
      // Start transaction manually
      session4.startTransaction({
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' }
      });

      // Perform operations
      await accounts.updateOne(
        { accountId: 'ACC001' },
        { $inc: { balance: -50 } },
        { session: session4 }
      );

      await accounts.updateOne(
        { accountId: 'ACC002' },
        { $inc: { balance: 50 } },
        { session: session4 }
      );

      // Commit manually
      await session4.commitTransaction();
      console.log('✅ Manual transaction committed');

    } catch (error) {
      await session4.abortTransaction();
      console.log('❌ Transaction aborted due to error');
    } finally {
      await session4.endSession();
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

demonstrateTransactions()
  .then(() => console.log('\n🎉 Transactions demonstration completed!'))
  .catch(console.error);

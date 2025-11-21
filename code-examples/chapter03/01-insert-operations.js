/**
 * Chapter 3 - Insert Operations
 * Comprehensive guide to inserting documents in MongoDB
 */

const { MongoClient } = require('mongodb');

async function insertOperations() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter03_crud');
    const products = db.collection('products');

    await products.deleteMany({});

    console.log('📝 INSERT OPERATIONS\n');

    // =========================
    // INSERT ONE
    // =========================
    console.log('1️⃣  INSERT ONE DOCUMENT');
    console.log('='.repeat(60));

    const singleProduct = {
      name: 'Laptop Pro 15',
      category: 'Electronics',
      price: 1299.99,
      inStock: true,
      specs: {
        cpu: 'Intel i7',
        ram: '16GB',
        storage: '512GB SSD'
      },
      tags: ['premium', 'business'],
      createdAt: new Date()
    };

    const result1 = await products.insertOne(singleProduct);
    console.log(`✅ Inserted ID: ${result1.insertedId}`);
    console.log(`   Acknowledged: ${result1.acknowledged}\n`);

    // =========================
    // INSERT MANY
    // =========================
    console.log('2️⃣  INSERT MANY DOCUMENTS');
    console.log('='.repeat(60));

    const multipleProducts = [
      {
        name: 'Wireless Mouse',
        category: 'Accessories',
        price: 29.99,
        inStock: true,
        tags: ['peripheral'],
        createdAt: new Date()
      },
      {
        name: 'USB-C Hub',
        category: 'Accessories',
        price: 49.99,
        inStock: false,
        tags: ['connectivity'],
        createdAt: new Date()
      },
      {
        name: 'Monitor 27"',
        category: 'Electronics',
        price: 399.99,
        inStock: true,
        tags: ['display', 'premium'],
        createdAt: new Date()
      }
    ];

    const result2 = await products.insertMany(multipleProducts);
    console.log(`✅ Inserted ${result2.insertedCount} documents`);
    console.log(`   IDs: ${Object.values(result2.insertedIds).join(', ')}\n`);

    // =========================
    // ORDERED VS UNORDERED
    // =========================
    console.log('3️⃣  ORDERED VS UNORDERED INSERTS');
    console.log('='.repeat(60));

    // Ordered insert (stops on first error)
    try {
      await products.insertMany([
        { _id: 1, name: 'Product 1' },
        { _id: 1, name: 'Duplicate ID' }, // Will fail
        { _id: 2, name: 'Product 2' } // Won't be inserted
      ], { ordered: true });
    } catch (error) {
      console.log('❌ Ordered insert stopped at first error');
    }

    // Unordered insert (continues despite errors)
    try {
      await products.insertMany([
        { _id: 3, name: 'Product 3' },
        { _id: 3, name: 'Duplicate ID' }, // Will fail
        { _id: 4, name: 'Product 4' } // Will still be inserted
      ], { ordered: false });
    } catch (error) {
      console.log('✅ Unordered insert continued after error');
    }

    console.log('');

    // =========================
    // BULK INSERT PERFORMANCE
    // =========================
    console.log('4️⃣  BULK INSERT PERFORMANCE');
    console.log('='.repeat(60));

    const bulkData = Array.from({ length: 1000 }, (_, i) => ({
      name: `Product ${i}`,
      price: Math.random() * 1000,
      createdAt: new Date()
    }));

    console.time('Bulk insert 1000 documents');
    await products.insertMany(bulkData, { ordered: false });
    console.timeEnd('Bulk insert 1000 documents');

    const count = await products.countDocuments({});
    console.log(`\n✅ Total documents: ${count}\n`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

insertOperations()
  .then(() => console.log('🎉 Insert operations completed!'))
  .catch(console.error);

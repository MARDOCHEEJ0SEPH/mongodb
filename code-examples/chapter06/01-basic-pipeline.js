/**
 * Chapter 6 - Basic Aggregation Pipeline
 * Essential aggregation stages with practical examples
 */

const { MongoClient } = require('mongodb');

async function basicPipeline() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter06_aggregation');
    const orders = db.collection('orders');

    await orders.deleteMany({});

    // Insert sample sales data
    await orders.insertMany([
      { customer: 'Alice', product: 'Laptop', quantity: 1, price: 1200, date: new Date('2024-01-15'), status: 'completed' },
      { customer: 'Bob', product: 'Mouse', quantity: 2, price: 25, date: new Date('2024-01-16'), status: 'completed' },
      { customer: 'Alice', product: 'Keyboard', quantity: 1, price: 75, date: new Date('2024-01-17'), status: 'completed' },
      { customer: 'Charlie', product: 'Monitor', quantity: 2, price: 300, date: new Date('2024-01-18'), status: 'pending' },
      { customer: 'Bob', product: 'Laptop', quantity: 1, price: 1200, date: new Date('2024-01-19'), status: 'completed' },
      { customer: 'Alice', product: 'Mouse', quantity: 3, price: 25, date: new Date('2024-01-20'), status: 'completed' },
      { customer: 'David', product: 'Webcam', quantity: 1, price: 80, date: new Date('2024-01-21'), status: 'cancelled' },
      { customer: 'Charlie', product: 'Keyboard', quantity: 2, price: 75, date: new Date('2024-01-22'), status: 'completed' }
    ]);

    console.log('📊 AGGREGATION PIPELINE EXAMPLES\n');

    // =========================
    // $MATCH - Filter documents
    // =========================
    console.log('1️⃣  $match - Filter Documents');
    console.log('='.repeat(60));

    const matchResult = await orders.aggregate([
      { $match: { status: 'completed' } }
    ]).toArray();

    console.log(`✅ Completed orders: ${matchResult.length}`);
    console.log('');

    // =========================
    // $GROUP - Aggregate Data
    // =========================
    console.log('2️⃣  $group - Aggregate Data');
    console.log('='.repeat(60));

    const groupResult = await orders.aggregate([
      {
        $group: {
          _id: '$customer',
          totalOrders: { $sum: 1 },
          totalSpent: { $sum: { $multiply: ['$quantity', '$price'] } },
          avgOrderValue: { $avg: { $multiply: ['$quantity', '$price'] } }
        }
      }
    ]).toArray();

    console.log('Sales by customer:');
    groupResult.forEach(customer => {
      console.log(`  ${customer._id}: ${customer.totalOrders} orders, $${customer.totalSpent.toFixed(2)} total`);
    });
    console.log('');

    // =========================
    // $SORT - Sort Results
    // =========================
    console.log('3️⃣  $sort - Sort Results');
    console.log('='.repeat(60));

    const sortedResult = await orders.aggregate([
      {
        $group: {
          _id: '$customer',
          totalSpent: { $sum: { $multiply: ['$quantity', '$price'] } }
        }
      },
      { $sort: { totalSpent: -1 } }
    ]).toArray();

    console.log('Top customers by spending:');
    sortedResult.forEach((customer, i) => {
      console.log(`  ${i + 1}. ${customer._id}: $${customer.totalSpent.toFixed(2)}`);
    });
    console.log('');

    // =========================
    // $PROJECT - Reshape Documents
    // =========================
    console.log('4️⃣  $project - Reshape Documents');
    console.log('='.repeat(60));

    const projectResult = await orders.aggregate([
      {
        $project: {
          _id: 0,
          customer: 1,
          product: 1,
          totalPrice: { $multiply: ['$quantity', '$price'] },
          year: { $year: '$date' },
          month: { $month: '$date' }
        }
      },
      { $limit: 3 }
    ]).toArray();

    console.log('Projected documents:');
    projectResult.forEach(doc => {
      console.log(`  ${doc.customer} - ${doc.product}: $${doc.totalPrice} (${doc.year}-${doc.month})`);
    });
    console.log('');

    // =========================
    // $LIMIT and $SKIP - Pagination
    // =========================
    console.log('5️⃣  $limit and $skip - Pagination');
    console.log('='.repeat(60));

    const page = 2;
    const pageSize = 3;

    const paginatedResult = await orders.aggregate([
      { $sort: { date: -1 } },
      { $skip: (page - 1) * pageSize },
      { $limit: pageSize },
      { $project: { customer: 1, product: 1, date: 1 } }
    ]).toArray();

    console.log(`Page ${page} (${pageSize} per page):`);
    paginatedResult.forEach(order => {
      console.log(`  ${order.customer} - ${order.product}`);
    });
    console.log('');

    // =========================
    // COMPLEX PIPELINE
    // =========================
    console.log('6️⃣  Complex Pipeline');
    console.log('='.repeat(60));

    const complexResult = await orders.aggregate([
      // Stage 1: Filter completed orders
      { $match: { status: 'completed' } },

      // Stage 2: Add calculated field
      {
        $addFields: {
          totalPrice: { $multiply: ['$quantity', '$price'] }
        }
      },

      // Stage 3: Group by product
      {
        $group: {
          _id: '$product',
          totalSold: { $sum: '$quantity' },
          revenue: { $sum: '$totalPrice' },
          avgPrice: { $avg: '$price' },
          orders: { $sum: 1 }
        }
      },

      // Stage 4: Sort by revenue
      { $sort: { revenue: -1 } },

      // Stage 5: Project final shape
      {
        $project: {
          product: '$_id',
          totalSold: 1,
          revenue: { $round: ['$revenue', 2] },
          avgPrice: { $round: ['$avgPrice', 2] },
          orders: 1,
          _id: 0
        }
      }
    ]).toArray();

    console.log('Product sales analysis:');
    complexResult.forEach(product => {
      console.log(`  ${product.product}:`);
      console.log(`    Sold: ${product.totalSold} units across ${product.orders} orders`);
      console.log(`    Revenue: $${product.revenue}`);
      console.log(`    Avg Price: $${product.avgPrice}`);
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

basicPipeline()
  .then(() => console.log('\n🎉 Basic pipeline demonstration completed!'))
  .catch(console.error);

/**
 * Chapter 6 - Advanced Aggregation Stages
 * $lookup, $unwind, $facet, and other advanced stages
 */

const { MongoClient, ObjectId } = require('mongodb');

async function advancedStages() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter06_aggregation');

    console.log('🚀 ADVANCED AGGREGATION STAGES\n');

    // Setup collections
    const customers = db.collection('customers');
    const orders = db.collection('customer_orders');
    const products = db.collection('products');

    await customers.deleteMany({});
    await orders.deleteMany({});
    await products.deleteMany({});

    // Insert customers
    const customerIds = [
      await customers.insertOne({ name: 'Alice', email: 'alice@example.com', city: 'New York' }).then(r => r.insertedId),
      await customers.insertOne({ name: 'Bob', email: 'bob@example.com', city: 'San Francisco' }).then(r => r.insertedId),
      await customers.insertOne({ name: 'Charlie', email: 'charlie@example.com', city: 'Seattle' }).then(r => r.insertedId)
    ];

    // Insert orders
    await orders.insertMany([
      { customerId: customerIds[0], total: 150, items: ['item1', 'item2'], date: new Date('2024-01-15') },
      { customerId: customerIds[0], total: 200, items: ['item3'], date: new Date('2024-01-20') },
      { customerId: customerIds[1], total: 300, items: ['item1', 'item3', 'item4'], date: new Date('2024-01-18') },
      { customerId: customerIds[2], total: 100, items: ['item2'], date: new Date('2024-01-22') }
    ]);

    // =========================
    // $LOOKUP - Join Collections
    // =========================
    console.log('1️⃣  $lookup - Join Collections');
    console.log('='.repeat(60));

    const lookupResult = await customers.aggregate([
      {
        $lookup: {
          from: 'customer_orders',
          localField: '_id',
          foreignField: 'customerId',
          as: 'orders'
        }
      },
      {
        $project: {
          name: 1,
          email: 1,
          orderCount: { $size: '$orders' },
          totalSpent: { $sum: '$orders.total' }
        }
      }
    ]).toArray();

    console.log('Customers with orders:');
    lookupResult.forEach(customer => {
      console.log(`  ${customer.name}: ${customer.orderCount} orders, $${customer.totalSpent} total`);
    });
    console.log('');

    // =========================
    // $UNWIND - Deconstruct Arrays
    // =========================
    console.log('2️⃣  $unwind - Deconstruct Arrays');
    console.log('='.repeat(60));

    const unwindResult = await orders.aggregate([
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items',
          timesSold: { $sum: 1 },
          totalOrders: { $addToSet: '$_id' }
        }
      },
      {
        $project: {
          item: '$_id',
          timesSold: 1,
          uniqueOrders: { $size: '$totalOrders' },
          _id: 0
        }
      },
      { $sort: { timesSold: -1 } }
    ]).toArray();

    console.log('Items sold:');
    unwindResult.forEach(item => {
      console.log(`  ${item.item}: ${item.timesSold} times in ${item.uniqueOrders} orders`);
    });
    console.log('');

    // =========================
    // $FACET - Multi-faceted Aggregation
    // =========================
    console.log('3️⃣  $facet - Multi-faceted Aggregation');
    console.log('='.repeat(60));

    const facetResult = await orders.aggregate([
      {
        $facet: {
          // Facet 1: Total statistics
          totals: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                totalRevenue: { $sum: '$total' },
                avgOrderValue: { $avg: '$total' }
              }
            }
          ],

          // Facet 2: Top orders
          topOrders: [
            { $sort: { total: -1 } },
            { $limit: 2 },
            { $project: { total: 1, date: 1 } }
          ],

          // Facet 3: Orders by month
          byMonth: [
            {
              $group: {
                _id: { $month: '$date' },
                count: { $sum: 1 },
                revenue: { $sum: '$total' }
              }
            },
            { $sort: { _id: 1 } }
          ]
        }
      }
    ]).toArray();

    const facets = facetResult[0];
    console.log('Multi-faceted analysis:');
    console.log(`  Total orders: ${facets.totals[0].totalOrders}`);
    console.log(`  Total revenue: $${facets.totals[0].totalRevenue}`);
    console.log(`  Average order: $${facets.totals[0].avgOrderValue.toFixed(2)}`);
    console.log(`  Top orders: ${facets.topOrders.length} found`);
    console.log(`  Monthly breakdown: ${facets.byMonth.length} months`);
    console.log('');

    // =========================
    // $BUCKET - Categorize
    // =========================
    console.log('4️⃣  $bucket - Categorize by Ranges');
    console.log('='.repeat(60));

    const bucketResult = await orders.aggregate([
      {
        $bucket: {
          groupBy: '$total',
          boundaries: [0, 100, 200, 300, 1000],
          default: 'Other',
          output: {
            count: { $sum: 1 },
            orders: { $push: { customerId: '$customerId', total: '$total' } }
          }
        }
      }
    ]).toArray();

    console.log('Orders by value range:');
    bucketResult.forEach(bucket => {
      console.log(`  $${bucket._id}+: ${bucket.count} orders`);
    });
    console.log('');

    // =========================
    // $GRAPHLOOKUP - Recursive Lookup
    // =========================
    console.log('5️⃣  $graphLookup - Recursive Lookup');
    console.log('='.repeat(60));

    const employees = db.collection('employees');
    await employees.deleteMany({});

    await employees.insertMany([
      { _id: 1, name: 'CEO', reportsTo: null },
      { _id: 2, name: 'VP Sales', reportsTo: 1 },
      { _id: 3, name: 'VP Engineering', reportsTo: 1 },
      { _id: 4, name: 'Sales Manager', reportsTo: 2 },
      { _id: 5, name: 'Engineer 1', reportsTo: 3 },
      { _id: 6, name: 'Engineer 2', reportsTo: 3 }
    ]);

    const hierarchyResult = await employees.aggregate([
      { $match: { _id: 1 } },
      {
        $graphLookup: {
          from: 'employees',
          startWith: '$_id',
          connectFromField: '_id',
          connectToField: 'reportsTo',
          as: 'subordinates',
          maxDepth: 10
        }
      }
    ]).toArray();

    console.log('Organizational hierarchy:');
    console.log(`  ${hierarchyResult[0].name} has ${hierarchyResult[0].subordinates.length} subordinates`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

advancedStages()
  .then(() => console.log('\n🎉 Advanced stages demonstration completed!'))
  .catch(console.error);

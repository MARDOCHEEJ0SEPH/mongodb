/**
 * Chapter 4 - Query Operators
 * Complete guide to MongoDB query operators
 */

const { MongoClient } = require('mongodb');

async function queryOperators() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter04_queries');
    const products = db.collection('products');

    await products.deleteMany({});

    // Insert sample data
    await products.insertMany([
      { name: 'Laptop', price: 1200, category: 'Electronics', rating: 4.5, inStock: true, tags: ['computers', 'premium'] },
      { name: 'Mouse', price: 25, category: 'Accessories', rating: 4.0, inStock: true, tags: ['accessories'] },
      { name: 'Keyboard', price: 75, category: 'Accessories', rating: 4.7, inStock: false, tags: ['accessories', 'gaming'] },
      { name: 'Monitor', price: 300, category: 'Electronics', rating: 4.3, inStock: true, tags: ['display'] },
      { name: 'Webcam', price: 80, category: 'Electronics', rating: 3.8, inStock: true, tags: ['video'] },
      { name: 'Headphones', price: 150, category: 'Audio', rating: 4.6, inStock: true, tags: ['audio', 'premium'] }
    ]);

    console.log('🔍 QUERY OPERATORS\n');

    // =========================
    // COMPARISON OPERATORS
    // =========================
    console.log('1️⃣  COMPARISON OPERATORS');
    console.log('='.repeat(60));

    // $eq - Equal
    const eq = await products.find({ category: { $eq: 'Electronics' } }).toArray();
    console.log(`$eq (Electronics): ${eq.length} products`);

    // $gt - Greater than
    const gt = await products.find({ price: { $gt: 100 } }).toArray();
    console.log(`$gt (price > 100): ${gt.length} products`);

    // $gte - Greater than or equal
    const gte = await products.find({ rating: { $gte: 4.5 } }).toArray();
    console.log(`$gte (rating >= 4.5): ${gte.length} products`);

    // $lt - Less than
    const lt = await products.find({ price: { $lt: 50 } }).toArray();
    console.log(`$lt (price < 50): ${lt.length} products`);

    // $lte - Less than or equal
    const lte = await products.find({ rating: { $lte: 4.0 } }).toArray();
    console.log(`$lte (rating <= 4.0): ${lte.length} products`);

    // $ne - Not equal
    const ne = await products.find({ category: { $ne: 'Electronics' } }).toArray();
    console.log(`$ne (not Electronics): ${ne.length} products`);

    // $in - In array
    const inOp = await products.find({ category: { $in: ['Electronics', 'Audio'] } }).toArray();
    console.log(`$in ([Electronics, Audio]): ${inOp.length} products`);

    // $nin - Not in array
    const nin = await products.find({ category: { $nin: ['Accessories'] } }).toArray();
    console.log(`$nin (not Accessories): ${nin.length} products\n`);

    // =========================
    // LOGICAL OPERATORS
    // =========================
    console.log('2️⃣  LOGICAL OPERATORS');
    console.log('='.repeat(60));

    // $and
    const and = await products.find({
      $and: [
        { price: { $lt: 200 } },
        { rating: { $gte: 4.5 } },
        { inStock: true }
      ]
    }).toArray();
    console.log(`$and (price<200 AND rating>=4.5 AND inStock): ${and.length} products`);

    // $or
    const or = await products.find({
      $or: [
        { category: 'Electronics' },
        { price: { $gt: 100 } }
      ]
    }).toArray();
    console.log(`$or (Electronics OR price>100): ${or.length} products`);

    // $nor - Neither condition is true
    const nor = await products.find({
      $nor: [
        { category: 'Electronics' },
        { price: { $lt: 50 } }
      ]
    }).toArray();
    console.log(`$nor (neither Electronics nor price<50): ${nor.length} products`);

    // $not
    const not = await products.find({
      price: { $not: { $gt: 100 } }
    }).toArray();
    console.log(`$not (NOT price>100): ${not.length} products\n`);

    // =========================
    // ELEMENT OPERATORS
    // =========================
    console.log('3️⃣  ELEMENT OPERATORS');
    console.log('='.repeat(60));

    // $exists
    const exists = await products.find({ tags: { $exists: true } }).toArray();
    console.log(`$exists (has tags field): ${exists.length} products`);

    // $type
    const type = await products.find({ price: { $type: 'double' } }).toArray();
    console.log(`$type (price is double): ${type.length} products\n`);

    // =========================
    // ARRAY OPERATORS
    // =========================
    console.log('4️⃣  ARRAY OPERATORS');
    console.log('='.repeat(60));

    // $all - All elements must be present
    const all = await products.find({ tags: { $all: ['accessories'] } }).toArray();
    console.log(`$all (has 'accessories' tag): ${all.length} products`);

    // $size - Array has exact size
    const size = await products.find({ tags: { $size: 2 } }).toArray();
    console.log(`$size (exactly 2 tags): ${size.length} products\n`);

    // =========================
    // COMPLEX QUERIES
    // =========================
    console.log('5️⃣  COMPLEX QUERIES');
    console.log('='.repeat(60));

    const complex = await products.find({
      $and: [
        {
          $or: [
            { category: 'Electronics' },
            { category: 'Audio' }
          ]
        },
        { price: { $gte: 100, $lte: 500 } },
        { rating: { $gte: 4.0 } },
        { inStock: true }
      ]
    }).toArray();

    console.log(`Complex query results: ${complex.length} products`);
    complex.forEach(p => {
      console.log(`  - ${p.name}: $${p.price}, rating ${p.rating}`);
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

queryOperators()
  .then(() => console.log('\n🎉 Query operators demonstration completed!'))
  .catch(console.error);

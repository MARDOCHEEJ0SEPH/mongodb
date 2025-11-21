/**
 * Chapter 2 - Example 1: BSON Data Types
 *
 * Comprehensive demonstration of all MongoDB BSON data types.
 */

const { MongoClient, ObjectId, Binary, Decimal128, Long, Timestamp, Code } = require('mongodb');

const url = 'mongodb://localhost:27017';
const dbName = 'chapter02_datatypes';

async function demonstrateDataTypes() {
  const client = new MongoClient(url);

  try {
    await client.connect();
    console.log('✅ Connected to MongoDB\n');

    const db = client.db(dbName);
    const collection = db.collection('datatype_examples');

    await collection.deleteMany({});

    // =========================
    // ALL BSON DATA TYPES
    // =========================
    console.log('📊 MONGODB BSON DATA TYPES');
    console.log('='.repeat(70));

    const comprehensiveDoc = {
      // 1. String
      stringField: 'Hello MongoDB',
      unicodeString: '你好世界 🚀',

      // 2. Number types
      int32Field: 42,
      int64Field: Long.fromString('9223372036854775807'),
      doubleField: 3.14159,
      decimal128Field: Decimal128.fromString('123.456789'),

      // 3. Boolean
      booleanField: true,
      anotherBool: false,

      // 4. Date
      dateField: new Date(),
      specificDate: new Date('2024-01-01T00:00:00Z'),

      // 5. Timestamp (internal MongoDB use)
      timestampField: new Timestamp(),

      // 6. ObjectId
      objectIdField: new ObjectId(),
      customObjectId: new ObjectId('507f1f77bcf86cd799439011'),

      // 7. Array
      simpleArray: [1, 2, 3, 4, 5],
      mixedArray: ['string', 42, true, new Date()],
      arrayOfObjects: [
        { name: 'Item 1', value: 100 },
        { name: 'Item 2', value: 200 }
      ],

      // 8. Embedded Document
      embeddedDoc: {
        field1: 'value1',
        field2: 42,
        nested: {
          deepField: 'deep value'
        }
      },

      // 9. Binary data
      binaryField: new Binary(Buffer.from('Binary data here')),
      uuidField: new Binary(Buffer.from('550e8400e29b41d4a716446655440000', 'hex'), Binary.SUBTYPE_UUID),

      // 10. Null
      nullField: null,

      // 11. Regular Expression
      regexField: /pattern/i,

      // 12. JavaScript Code
      codeField: new Code('function() { return true; }'),

      // 13. Min/Max Key (special types)
      // These are typically used internally

      // Metadata
      createdAt: new Date(),
      version: 1
    };

    const insertResult = await collection.insertOne(comprehensiveDoc);
    console.log(`✅ Inserted document with ID: ${insertResult.insertedId}\n`);

    // Retrieve and display
    const retrieved = await collection.findOne({ _id: insertResult.insertedId });

    console.log('📄 RETRIEVED DOCUMENT WITH DATA TYPES:\n');

    // Display each field with its type
    for (const [key, value] of Object.entries(retrieved)) {
      const bsonType = getBSONType(value);
      console.log(`${key.padEnd(20)} : ${bsonType.padEnd(15)} = ${formatValue(value)}`);
    }

    // =========================
    // STRING OPERATIONS
    // =========================
    console.log('\n' + '='.repeat(70));
    console.log('📝 STRING TYPE EXAMPLES');
    console.log('='.repeat(70) + '\n');

    await collection.insertOne({
      category: 'strings',
      ascii: 'Simple ASCII text',
      utf8: 'UTF-8: Ü, é, ñ, 中文',
      emoji: 'Emojis: 😀 🎉 🚀 ❤️',
      multiline: 'Line 1\nLine 2\nLine 3',
      escaped: 'Quotes: "double" and \'single\'',
      long: 'A'.repeat(1000) // Strings can be very long
    });

    console.log('✅ Inserted various string examples');

    // =========================
    // NUMBER TYPES
    // =========================
    console.log('\n' + '='.repeat(70));
    console.log('🔢 NUMBER TYPE EXAMPLES');
    console.log('='.repeat(70) + '\n');

    await collection.insertOne({
      category: 'numbers',
      // Integer32 (default for small numbers)
      smallInt: 100,
      maxInt32: 2147483647,
      minInt32: -2147483648,

      // Integer64 (Long)
      bigInt: Long.fromString('9223372036854775807'),

      // Double (default for decimals)
      pi: 3.141592653589793,
      scientific: 1.23e-4,

      // Decimal128 (for precision)
      price: Decimal128.fromString('19.99'),
      veryPrecise: Decimal128.fromString('0.123456789012345678901234567890')
    });

    console.log('✅ Int32: -2^31 to 2^31-1');
    console.log('✅ Int64 (Long): -2^63 to 2^63-1');
    console.log('✅ Double: 64-bit floating point');
    console.log('✅ Decimal128: 34 decimal digits of precision');

    // =========================
    // DATE AND TIME
    // =========================
    console.log('\n' + '='.repeat(70));
    console.log('📅 DATE AND TIMESTAMP EXAMPLES');
    console.log('='.repeat(70) + '\n');

    const now = new Date();
    await collection.insertOne({
      category: 'dates',
      current: now,
      past: new Date('2020-01-01'),
      future: new Date('2030-12-31'),
      timestamp: new Timestamp({ t: Math.floor(now.getTime() / 1000), i: 1 }),
      milliseconds: now.getTime(),
      isoString: now.toISOString()
    });

    console.log(`✅ Current time: ${now.toISOString()}`);
    console.log(`✅ Unix timestamp: ${now.getTime()}`);
    console.log(`✅ MongoDB stores dates as milliseconds since Unix epoch`);

    // =========================
    // OBJECTID DETAILS
    // =========================
    console.log('\n' + '='.repeat(70));
    console.log('🆔 OBJECTID EXAMPLES');
    console.log('='.repeat(70) + '\n');

    const oid = new ObjectId();
    console.log(`Generated ObjectId: ${oid.toHexString()}`);
    console.log(`Timestamp: ${oid.getTimestamp()}`);
    console.log(`Generation time: ${oid.generationTime}`);
    console.log(`\nObjectId structure (12 bytes):`);
    console.log(`  - 4 bytes: Unix timestamp`);
    console.log(`  - 5 bytes: Random value`);
    console.log(`  - 3 bytes: Counter`);

    // =========================
    // ARRAY EXAMPLES
    // =========================
    console.log('\n' + '='.repeat(70));
    console.log('📚 ARRAY EXAMPLES');
    console.log('='.repeat(70) + '\n');

    await collection.insertOne({
      category: 'arrays',
      numbers: [1, 2, 3, 4, 5],
      strings: ['apple', 'banana', 'cherry'],
      mixed: [1, 'two', true, new Date(), null],
      nested: [[1, 2], [3, 4], [5, 6]],
      objects: [
        { id: 1, name: 'First' },
        { id: 2, name: 'Second' }
      ],
      empty: [],
      sparse: [1, , 3, , 5] // Will be stored as [1, null, 3, null, 5]
    });

    console.log('✅ Arrays can contain any BSON type');
    console.log('✅ Arrays can be nested');
    console.log('✅ Arrays can contain mixed types');

    // =========================
    // TYPE CHECKING
    // =========================
    console.log('\n' + '='.repeat(70));
    console.log('🔍 TYPE CHECKING WITH $type OPERATOR');
    console.log('='.repeat(70) + '\n');

    // Find all string fields
    const stringDocs = await collection.find({
      stringField: { $type: 'string' }
    }).toArray();
    console.log(`✅ Documents with string fields: ${stringDocs.length}`);

    // Find all dates
    const dateDocs = await collection.find({
      dateField: { $type: 'date' }
    }).toArray();
    console.log(`✅ Documents with date fields: ${dateDocs.length}`);

    // Multiple types
    const multiType = await collection.find({
      objectIdField: { $type: ['objectId'] }
    }).toArray();
    console.log(`✅ Documents with ObjectId fields: ${multiType.length}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await client.close();
    console.log('\n👋 Connection closed\n');
  }
}

// Helper function to get BSON type name
function getBSONType(value) {
  if (value === null) return 'Null';
  if (value === undefined) return 'Undefined';
  if (value instanceof ObjectId) return 'ObjectId';
  if (value instanceof Date) return 'Date';
  if (value instanceof Decimal128) return 'Decimal128';
  if (value instanceof Long) return 'Long (Int64)';
  if (value instanceof Binary) return 'Binary';
  if (value instanceof Timestamp) return 'Timestamp';
  if (value instanceof Code) return 'Code';
  if (value instanceof RegExp) return 'RegExp';
  if (Array.isArray(value)) return 'Array';
  if (typeof value === 'object') return 'Object';
  if (typeof value === 'string') return 'String';
  if (typeof value === 'number') return Number.isInteger(value) ? 'Int32' : 'Double';
  if (typeof value === 'boolean') return 'Boolean';
  return 'Unknown';
}

// Helper function to format values for display
function formatValue(value) {
  if (value === null) return 'null';
  if (value instanceof ObjectId) return value.toHexString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Decimal128) return value.toString();
  if (value instanceof Long) return value.toString();
  if (value instanceof Binary) return `<Binary ${value.length()} bytes>`;
  if (value instanceof Timestamp) return `<Timestamp>`;
  if (value instanceof Code) return '<Code>';
  if (value instanceof RegExp) return value.toString();
  if (Array.isArray(value)) return `[Array ${value.length} items]`;
  if (typeof value === 'object') return '{Object}';
  if (typeof value === 'string') return value.length > 50 ? value.substring(0, 47) + '...' : value;
  return String(value);
}

// Execute
demonstrateDataTypes()
  .then(() => {
    console.log('🎉 BSON data types demonstration completed!\n');
    process.exit(0);
  })
  .catch(error => {
    console.error('💥 Example failed:', error);
    process.exit(1);
  });

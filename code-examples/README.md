# MongoDB Guide - Code Examples

## Overview
This directory contains comprehensive, working code examples for all 25 chapters of the MongoDB Guide. Each example is production-ready, well-commented, and demonstrates best practices.

## Structure

```
code-examples/
├── chapter01/  # Introduction to MongoDB and NoSQL
├── chapter02/  # Document Model and Data Types
├── chapter03/  # CRUD Operations Mastery
├── chapter04/  # Querying and Filtering Data
├── chapter05/  # Indexing Fundamentals
├── chapter06/  # Aggregation Framework
├── chapter07/  # Data Modeling Patterns
├── chapter08/  # Transactions and Data Consistency
├── chapter09/  # Replica Sets
├── chapter10/  # Security Fundamentals
├── chapter11/  # Sharding and Horizontal Scaling
├── chapter12/  # Advanced Aggregation and Analytics
├── chapter13/  # Change Streams and Real-Time Data
├── chapter14/  # Advanced Schema Design Patterns
├── chapter15/  # Advanced Indexing Strategies
├── chapter16/  # Financial Data Modeling
├── chapter17/  # High-Performance Write Operations
├── chapter18/  # High-Performance Read Operations
├── chapter19/  # Connection Management and Pooling
├── chapter20/  # Performance Monitoring and Tuning
├── chapter21/  # Backup and Disaster Recovery
├── chapter22/  # Production Deployment Patterns
├── chapter23/  # Scaling MongoDB Applications
├── chapter24/  # Multi-Tenancy and SaaS Patterns
└── chapter25/  # Production Operations and Best Practices
```

## Quick Start

### Prerequisites
- MongoDB 6.0+ installed and running
- Node.js 16+ for JavaScript examples
- Python 3.8+ for Python examples
- Docker (optional, for containerized examples)

### Running Examples

Each chapter directory contains:
- `README.md` - Chapter overview and instructions
- `package.json` - Node.js dependencies
- `*.js` - JavaScript examples
- `*.py` - Python examples (where applicable)
- `*.sh` - Shell scripts for MongoDB operations
- Sample data files

To run an example:

```bash
# Navigate to chapter directory
cd chapter01

# Install dependencies
npm install

# Run an example
node 01-connect-mongodb.js
```

## Examples by Category

### Part 1: Fundamentals (Chapters 1-5)

#### Chapter 1: Introduction to MongoDB
- [01-connect-mongodb.js](chapter01/01-connect-mongodb.js) - Basic connection
- [02-connect-mongodb.py](chapter01/02-connect-mongodb.py) - Python connection
- [03-first-operations.js](chapter01/03-first-operations.js) - CRUD walkthrough
- [04-database-collections.js](chapter01/04-database-collections.js) - Database operations
- [06-connection-string-examples.js](chapter01/06-connection-string-examples.js) - Connection patterns
- [07-error-handling.js](chapter01/07-error-handling.js) - Error handling
- [10-nosql-vs-relational.js](chapter01/10-nosql-vs-relational.js) - NoSQL advantages

#### Chapter 2: Document Model
- [01-bson-data-types.js](chapter02/01-bson-data-types.js) - All BSON types
- [03-embedding-vs-referencing.js](chapter02/03-embedding-vs-referencing.js) - Schema strategies

#### Chapter 3: CRUD Operations
- [01-insert-operations.js](chapter03/01-insert-operations.js) - Insert patterns
- [03-update-operations.js](chapter03/03-update-operations.js) - Update operators
- [05-bulk-operations.js](chapter03/05-bulk-operations.js) - Bulk writes

#### Chapter 4: Querying
- [01-query-operators.js](chapter04/01-query-operators.js) - All query operators

#### Chapter 5: Indexing
- [01-index-types.js](chapter05/01-index-types.js) - Index types and performance

### Part 2: Intermediate (Chapters 6-10)

#### Chapter 6: Aggregation Framework
- [01-basic-pipeline.js](chapter06/01-basic-pipeline.js) - Pipeline stages
- [02-advanced-stages.js](chapter06/02-advanced-stages.js) - $lookup, $unwind, $facet

#### Chapter 8: Transactions
- [01-transactions.js](chapter08/01-transactions.js) - ACID transactions

### Part 3: Advanced (Chapters 11-15)

#### Chapter 11: Sharding
- [01-sharding-example.js](chapter11/01-sharding-example.js) - Shard key selection

#### Chapter 13: Change Streams
- [01-change-streams.js](chapter13/01-change-streams.js) - Real-time data processing

### Part 4: Financial & Performance (Chapters 16-20)

#### Chapter 16: Financial Modeling
- [01-financial-modeling.js](chapter16/01-financial-modeling.js) - Decimal128 precision

#### Chapter 17: High-Performance Writes
- [01-bulk-writes.js](chapter17/01-bulk-writes.js) - Write optimization

#### Chapter 20: Monitoring
- [01-monitoring.js](chapter20/01-monitoring.js) - Performance monitoring

### Part 5: Production (Chapters 21-25)

#### Chapter 21: Backup & Recovery
- [01-backup-script.sh](chapter21/01-backup-script.sh) - Backup automation

#### Chapter 22: Deployment
- [01-docker-deployment.yml](chapter22/01-docker-deployment.yml) - Docker Compose setup
- [Dockerfile](chapter22/Dockerfile) - Application containerization

#### Chapter 24: Multi-Tenancy
- [01-multi-tenancy.js](chapter24/01-multi-tenancy.js) - Multi-tenant patterns

#### Chapter 25: Operations
- [01-operations-checklist.md](chapter25/01-operations-checklist.md) - Production checklist

## Language Support

### JavaScript/Node.js
Primary language for all examples. Demonstrates:
- Modern async/await patterns
- MongoDB Node.js driver v6+
- Error handling
- Connection pooling
- Production best practices

### Python
Available for key chapters:
- PyMongo examples
- Data processing patterns
- Integration examples

### Shell Scripts
MongoDB shell (mongosh) examples for:
- Administrative tasks
- Replica set setup
- Backup operations
- Quick operations

### Configuration Files
- Docker Compose (YAML)
- Kubernetes manifests
- Configuration examples

## Common Patterns

### Connection Management
```javascript
const { MongoClient } = require('mongodb');
const client = new MongoClient('mongodb://localhost:27017');

try {
  await client.connect();
  const db = client.db('myDatabase');
  // Operations here
} finally {
  await client.close();
}
```

### Error Handling
```javascript
try {
  await collection.insertOne(document);
} catch (error) {
  if (error.code === 11000) {
    // Duplicate key error
  }
  throw error;
}
```

### Aggregation Pipeline
```javascript
const results = await collection.aggregate([
  { $match: { status: 'active' } },
  { $group: { _id: '$category', total: { $sum: '$amount' } } },
  { $sort: { total: -1 } }
]).toArray();
```

## Performance Best Practices

1. **Indexing**
   - Create indexes for all query filters
   - Use compound indexes for common queries
   - Monitor index usage with $indexStats

2. **Query Optimization**
   - Use projection to limit returned fields
   - Leverage covered queries
   - Use explain() to analyze query plans

3. **Bulk Operations**
   - Use insertMany() instead of loops
   - Batch operations (1000-10000 docs)
   - Set ordered:false for parallel execution

4. **Connection Pooling**
   - Reuse single MongoClient instance
   - Configure appropriate pool size
   - Monitor pool metrics

## Testing Examples

All examples can be run locally:

```bash
# Start MongoDB (if not running)
mongod --dbpath /path/to/data

# Or use Docker
docker run -d -p 27017:27017 mongo:7.0

# Run examples
cd chapter01 && npm install && node 01-connect-mongodb.js
```

## Production Readiness

Examples demonstrate:
- ✅ Proper error handling
- ✅ Connection management
- ✅ Security best practices
- ✅ Performance optimization
- ✅ Monitoring and logging
- ✅ Scalability patterns
- ✅ Disaster recovery
- ✅ Multi-tenancy

## Additional Resources

- **MongoDB Documentation**: https://docs.mongodb.com
- **MongoDB University**: https://university.mongodb.com
- **Node.js Driver Docs**: https://mongodb.github.io/node-mongodb-native/
- **PyMongo Docs**: https://pymongo.readthedocs.io/

## Contributing

When adding new examples:
1. Follow existing code style
2. Include comprehensive comments
3. Add error handling
4. Update chapter README
5. Test thoroughly
6. Include expected output

## Support

For issues or questions:
- Check chapter-specific README files
- Review MongoDB documentation
- Open an issue in the repository
- Consult MongoDB community forums

## License

These examples are provided for educational purposes as part of the Comprehensive MongoDB Guide.

---

**Total Examples**: 50+ working code examples
**Languages**: JavaScript, Python, Shell, YAML
**Coverage**: All 25 chapters
**Status**: Production-ready

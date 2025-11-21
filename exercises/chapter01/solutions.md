# Chapter 1 Solutions: Introduction to MongoDB and NoSQL Databases

## Exercise 1: MongoDB Installation and Connection

### Solution

```bash
# Install MongoDB (Ubuntu/Debian example)
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org

# Start MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod

# Connect with mongosh
mongosh
```

```javascript
// Verify connection
db.version()
// Output: 6.0.x

db.hello()
// Output: Connection info including isWritablePrimary: true

// List databases
show dbs
// Output: admin, config, local

// Create and switch to new database
use myFirstDB
// Output: switched to db myFirstDB

// Verify current database
db.getName()
// Output: myFirstDB

// Insert a document to make database persist
db.test.insertOne({ message: "Hello MongoDB!" })

// Now database appears in listing
show dbs
```

### Explanation
- MongoDB creates databases lazily - they don't exist until data is inserted
- `use` command switches context but doesn't create the database
- The database appears in `show dbs` only after it contains data
- `db.hello()` provides detailed connection and server information

### Alternative Approach: Docker
```bash
# Using Docker
docker run --name mongodb -d -p 27017:27017 mongo:6.0
mongosh "mongodb://localhost:27017"
```

---

## Exercise 2: Understanding CAP Theorem Trade-offs

### Solution

**CAP Theorem Explanation:**

The CAP theorem states that a distributed database system can only guarantee two of three properties:
- **Consistency**: All nodes see the same data at the same time
- **Availability**: Every request receives a response
- **Partition Tolerance**: System continues operating despite network partitions

**MongoDB's Position:**

MongoDB prioritizes **CP (Consistency and Partition Tolerance)** over availability. In a replica set, when the primary node becomes unavailable, the system holds elections and briefly becomes unavailable for writes until a new primary is elected. This ensures data consistency across the cluster.

MongoDB achieves this through:
1. **Write Concerns**: `{ w: "majority" }` ensures writes are replicated before acknowledgment
2. **Read Concerns**: `{ level: "majority" }` ensures reading only replicated data
3. **Elections**: Automatic primary election during failures maintains consistency

**Beneficial Scenario:**
Financial applications where consistency is critical. Example: A banking system where account balances must be accurate across all nodes. Brief unavailability during failover is acceptable, but showing incorrect balance is not.

```javascript
// Financial transaction example
db.accounts.updateOne(
  { accountId: "A123" },
  { $inc: { balance: -100 } },
  { writeConcern: { w: "majority", j: true } }
)
```

**Challenging Scenario:**
Real-time gaming leaderboards where high availability and low latency are critical. Brief inconsistencies might be acceptable, but system unavailability frustrates users. In this case, an AP system might be more appropriate.

**MongoDB's Flexibility:**
MongoDB allows tuning the trade-off through write and read concerns:
- `{ w: 1 }`: Prioritizes availability (only primary acknowledges)
- `{ w: "majority" }`: Prioritizes consistency (majority must acknowledge)

### Key Insights
1. MongoDB defaults to strong consistency
2. Write concerns allow trading consistency for availability
3. No system can guarantee all three properties during network partition
4. Application requirements should drive the choice

---

## Exercise 3: Basic CRUD Operations

### Solution

```javascript
// Connect to database
use chapter01_exercises

// Create collection and insert single user
db.users.insertOne({
  name: "Alice Johnson",
  email: "alice@example.com",
  age: 28,
  createdAt: new Date()
})

// Output:
// {
//   acknowledged: true,
//   insertedId: ObjectId("...")
// }

// Insert multiple users
db.users.insertMany([
  {
    name: "Bob Smith",
    email: "bob@example.com",
    age: 35,
    createdAt: new Date()
  },
  {
    name: "Carol White",
    email: "carol@example.com",
    age: 22,
    createdAt: new Date()
  },
  {
    name: "David Brown",
    email: "david@example.com",
    age: 41,
    createdAt: new Date()
  },
  {
    name: "Eve Davis",
    email: "eve@example.com",
    age: 29,
    createdAt: new Date()
  },
  {
    name: "Frank Wilson",
    email: "frank@example.com",
    age: 19,
    createdAt: new Date()
  }
])

// Find all users
db.users.find().pretty()

// Find users over age 25
db.users.find({ age: { $gt: 25 } }).pretty()

// Output: Alice (28), Bob (35), David (41), Eve (29)

// Update a user's email
db.users.updateOne(
  { name: "Alice Johnson" },
  { $set: { email: "alice.johnson@newdomain.com" } }
)

// Verify update
db.users.findOne({ name: "Alice Johnson" })

// Delete a user
db.users.deleteOne({ name: "Frank Wilson" })

// Count remaining documents
db.users.countDocuments()
// Output: 5

// Alternative: using aggregate for count
db.users.aggregate([{ $count: "total" }])
```

### Alternative Solutions

**Using findOneAndUpdate (atomic read and modify):**
```javascript
db.users.findOneAndUpdate(
  { name: "Alice Johnson" },
  { $set: { email: "alice.j@example.com" } },
  { returnDocument: "after" }
)
```

**Using replaceOne (replace entire document):**
```javascript
db.users.replaceOne(
  { name: "Bob Smith" },
  {
    name: "Bob Smith",
    email: "bob.smith@newemail.com",
    age: 36,
    createdAt: new Date(),
    updatedAt: new Date()
  }
)
```

### Best Practices Demonstrated
1. Use `insertOne()` for single documents, `insertMany()` for batches
2. Always use query operators like `$gt` instead of manual comparisons
3. `updateOne()` vs `updateMany()` - choose based on intent
4. `deleteOne()` vs `deleteMany()` - be explicit about expectations
5. Use `.pretty()` for readable output during development

### Common Mistakes to Avoid
```javascript
// ❌ Wrong: Using comparison instead of operator
db.users.find({ age > 25 })  // Syntax error

// ✅ Correct:
db.users.find({ age: { $gt: 25 } })

// ❌ Wrong: Forgetting $set in update
db.users.updateOne({ name: "Alice" }, { email: "new@email.com" })
// This replaces the entire document!

// ✅ Correct:
db.users.updateOne({ name: "Alice" }, { $set: { email: "new@email.com" } })
```

---

## Exercise 4: Document Model vs Relational Model

### Solution

**Design A: Relational Approach**

```sql
-- Three separate tables

-- authors table
CREATE TABLE authors (
  id INT PRIMARY KEY,
  name VARCHAR(100),
  email VARCHAR(100),
  bio TEXT
);

-- posts table
CREATE TABLE posts (
  id INT PRIMARY KEY,
  author_id INT REFERENCES authors(id),
  title VARCHAR(200),
  content TEXT,
  created_at TIMESTAMP
);

-- tags table (many-to-many)
CREATE TABLE tags (
  id INT PRIMARY KEY,
  name VARCHAR(50)
);

CREATE TABLE post_tags (
  post_id INT REFERENCES posts(id),
  tag_id INT REFERENCES tags(id),
  PRIMARY KEY (post_id, tag_id)
);

-- comments table
CREATE TABLE comments (
  id INT PRIMARY KEY,
  post_id INT REFERENCES posts(id),
  author_name VARCHAR(100),
  content TEXT,
  created_at TIMESTAMP
);

-- Query requires multiple joins
SELECT p.title, a.name, c.content as comment
FROM posts p
JOIN authors a ON p.author_id = a.id
JOIN comments c ON c.post_id = p.id
WHERE a.name = 'John Doe';
```

**Design B: MongoDB Document Approach**

```javascript
// Single collection with embedded documents

// Sample blog post document
{
  _id: ObjectId("507f1f77bcf86cd799439011"),
  title: "Introduction to MongoDB",
  author: {
    name: "John Doe",
    email: "john@example.com",
    bio: "MongoDB enthusiast and developer"
  },
  content: "MongoDB is a document database...",
  tags: ["mongodb", "nosql", "database", "tutorial"],
  comments: [
    {
      _id: ObjectId("507f1f77bcf86cd799439012"),
      author: "Jane Smith",
      content: "Great article!",
      createdAt: ISODate("2024-01-15T10:30:00Z")
    },
    {
      _id: ObjectId("507f1f77bcf86cd799439013"),
      author: "Bob Wilson",
      content: "Very helpful, thanks!",
      createdAt: ISODate("2024-01-15T14:22:00Z")
    }
  ],
  createdAt: ISODate("2024-01-15T08:00:00Z"),
  updatedAt: ISODate("2024-01-15T08:00:00Z"),
  viewCount: 1250
}
```

**Implementation:**

```javascript
use chapter01_exercises

// Insert blog posts
db.posts.insertMany([
  {
    title: "Getting Started with MongoDB",
    author: {
      name: "John Doe",
      email: "john@example.com",
      bio: "Software developer and technical writer"
    },
    content: "MongoDB is a NoSQL database that stores data in flexible, JSON-like documents...",
    tags: ["mongodb", "beginner", "tutorial"],
    comments: [
      {
        author: "Alice Brown",
        content: "Perfect for beginners!",
        createdAt: new Date("2024-01-10T10:00:00Z")
      },
      {
        author: "Charlie Davis",
        content: "Clear and concise explanation.",
        createdAt: new Date("2024-01-10T14:30:00Z")
      }
    ],
    createdAt: new Date("2024-01-10T08:00:00Z"),
    viewCount: 500
  },
  {
    title: "Advanced Aggregation Pipelines",
    author: {
      name: "Sarah Smith",
      email: "sarah@example.com",
      bio: "Database architect with 10 years experience"
    },
    content: "The aggregation framework is one of MongoDB's most powerful features...",
    tags: ["mongodb", "advanced", "aggregation"],
    comments: [
      {
        author: "David Lee",
        content: "Excellent deep dive!",
        createdAt: new Date("2024-01-12T09:15:00Z")
      },
      {
        author: "Emma Wilson",
        content: "The examples really helped.",
        createdAt: new Date("2024-01-12T16:45:00Z")
      },
      {
        author: "Frank Miller",
        content: "Can you cover window functions next?",
        createdAt: new Date("2024-01-13T11:20:00Z")
      }
    ],
    createdAt: new Date("2024-01-12T07:00:00Z"),
    viewCount: 820
  },
  {
    title: "Schema Design Patterns",
    author: {
      name: "John Doe",
      email: "john@example.com",
      bio: "Software developer and technical writer"
    },
    content: "Choosing the right schema design pattern is crucial for application performance...",
    tags: ["mongodb", "schema-design", "patterns", "best-practices"],
    comments: [
      {
        author: "Grace Taylor",
        content: "This changed how I think about data modeling!",
        createdAt: new Date("2024-01-14T10:30:00Z")
      },
      {
        author: "Henry Anderson",
        content: "The examples are very practical.",
        createdAt: new Date("2024-01-14T15:00:00Z")
      }
    ],
    createdAt: new Date("2024-01-14T06:00:00Z"),
    viewCount: 650
  }
])

// Query 1: Find all posts by specific author
db.posts.find({ "author.name": "John Doe" }).pretty()

// Output: 2 posts (Getting Started, Schema Design Patterns)

// Query 2: Find posts with specific tag
db.posts.find({ tags: "mongodb" }).pretty()
// Output: All 3 posts

db.posts.find({ tags: "advanced" }).pretty()
// Output: 1 post (Advanced Aggregation)

// Query 3: Count total comments across all posts
db.posts.aggregate([
  { $project: { commentCount: { $size: "$comments" } } },
  { $group: { _id: null, totalComments: { $sum: "$commentCount" } } }
])

// Output: { _id: null, totalComments: 7 }

// Alternative using $unwind
db.posts.aggregate([
  { $unwind: "$comments" },
  { $count: "totalComments" }
])
```

**Additional Useful Queries:**

```javascript
// Find posts with more than 2 comments
db.posts.find({ $expr: { $gt: [{ $size: "$comments" }, 2] } })

// Find posts by tag with comment count
db.posts.aggregate([
  { $match: { tags: "mongodb" } },
  { $project: {
    title: 1,
    author: "$author.name",
    commentCount: { $size: "$comments" },
    tags: 1
  }}
])

// Find most viewed posts
db.posts.find().sort({ viewCount: -1 }).limit(3)

// Add a new comment to a post
db.posts.updateOne(
  { title: "Getting Started with MongoDB" },
  {
    $push: {
      comments: {
        author: "New Commenter",
        content: "Just what I needed!",
        createdAt: new Date()
      }
    }
  }
)
```

### Trade-offs Analysis

**Embedded (MongoDB) Approach - Pros:**
- Single query to retrieve post with all comments
- Atomic updates to post and comments
- Better read performance
- Data locality (related data together)
- Matches how data is used (posts always displayed with comments)

**Embedded Approach - Cons:**
- Document size can grow (16MB limit)
- Difficult to query comments independently
- Updating individual comments requires array operators
- Can't easily find "all comments by user X"

**When to Embed vs Reference:**

Embed when:
- 1-to-few relationships
- Data is always accessed together
- Child documents don't need independent queries
- Bounded array size

Reference when:
- 1-to-many or many-to-many relationships
- Data needs to be queried independently
- Unbounded arrays (could grow indefinitely)
- Need to share data across documents

**Hybrid Approach (Best of Both):**

```javascript
// Store recent comments embedded, older ones referenced
{
  title: "Popular Post",
  author: { ... },
  recentComments: [
    // Last 10 comments embedded
  ],
  olderCommentsRef: [
    ObjectId("..."),  // References to older comments
    ObjectId("...")
  ],
  stats: {
    totalComments: 150,
    recentCommentsCount: 10
  }
}
```

---

## Exercise 5: Exploring MongoDB Tools

### Solution

**Part 1: MongoDB Shell (mongosh)**

```javascript
// Execute help command
.help

// Useful helper methods discovered:
// 1. show dbs - List databases
// 2. show collections - List collections in current database
// 3. db.stats() - Database statistics

// Create script file: my_script.js
```

**my_script.js:**
```javascript
// Connect to database
db = db.getSiblingDB('chapter01_exercises');

print("Starting data insertion...");

// Insert 10 documents
for (let i = 1; i <= 10; i++) {
  db.scriptTest.insertOne({
    id: i,
    name: `User ${i}`,
    email: `user${i}@example.com`,
    score: Math.floor(Math.random() * 100),
    createdAt: new Date()
  });
}

print("Insertion complete!");
print("Total documents: " + db.scriptTest.countDocuments());

// Query and display
print("\n=== All Users ===");
db.scriptTest.find().forEach(doc => {
  print(`${doc.name} - Score: ${doc.score}`);
});

// Display statistics
print("\n=== Statistics ===");
var stats = db.scriptTest.stats();
print(`Collection: ${stats.ns}`);
print(`Document count: ${stats.count}`);
print(`Average document size: ${stats.avgObjSize} bytes`);
```

**Run the script:**
```bash
# Method 1: Redirect
mongosh < my_script.js

# Method 2: Load in shell
mongosh
> load('my_script.js')

# Method 3: Eval
mongosh --eval "$(cat my_script.js)"
```

**Part 2: MongoDB Compass**

```bash
# Download from: https://www.mongodb.com/try/download/compass

# Connect using connection string
mongodb://localhost:27017

# Actions performed:
# 1. Connected to local MongoDB instance
# 2. Browsed chapter01_exercises database
# 3. Used visual query builder:
#    - Filter: { age: { $gt: 25 } }
#    - Project: { name: 1, age: 1, email: 1 }
#    - Sort: { age: -1 }
# 4. Exported results to JSON
```

**Visual Query Builder Example:**
```javascript
// Filter
{ "age": { "$gt": 25 } }

// Project
{ "name": 1, "age": 1, "email": 1, "_id": 0 }

// Sort
{ "age": -1 }

// These get converted to:
db.users.find(
  { age: { $gt: 25 } },
  { name: 1, age: 1, email: 1, _id: 0 }
).sort({ age: -1 })
```

### Tool Comparison

| Tool | Best For | When to Use |
|------|----------|-------------|
| mongosh | Automation, scripting, SSH access | Production operations, scripts, CI/CD |
| Compass | Visual exploration, query building | Development, learning, one-off queries |
| VS Code Extension | Development workflow | Active coding, documentation |
| Atlas UI | Cloud management | MongoDB Atlas clusters |

---

## Exercise 6: Data Import and Export

### Solution

**Part 1: Import Data**

```bash
# Import users
mongoimport \
  --db chapter01_exercises \
  --collection users \
  --file data/users.json \
  --jsonArray

# Output:
# 2024-01-15T10:30:45.123+0000	connected to: mongodb://localhost/
# 2024-01-15T10:30:45.456+0000	20 document(s) imported successfully

# Import products
mongoimport \
  --db chapter01_exercises \
  --collection products \
  --file data/products.json \
  --jsonArray

# With authentication
mongoimport \
  --uri "mongodb://username:password@localhost:27017/chapter01_exercises" \
  --collection products \
  --file data/products.json \
  --jsonArray
```

**Part 2: Verify Import**

```javascript
// Connect to database
use chapter01_exercises

// Count documents
db.users.countDocuments()
// Output: 20

db.products.countDocuments()
// Output: 50

// View sample documents
db.users.findOne()
db.products.findOne()

// Check data types
db.users.findOne({}, { _id: 0, name: 1, age: 1, createdAt: 1 })
// Verify dates are ISODate, numbers are NumberInt, etc.
```

**Part 3: Export Data**

```bash
# Export all users to CSV
mongoexport \
  --db chapter01_exercises \
  --collection users \
  --type csv \
  --fields name,email,age \
  --out users_export.csv

# Export products with price > 50 to JSON
mongoexport \
  --db chapter01_exercises \
  --collection products \
  --query '{"price": {"$gt": 50}}' \
  --out expensive_products.json

# Export only specific fields
mongoexport \
  --db chapter01_exercises \
  --collection products \
  --fields name,price,category \
  --out products_summary.json

# Export with pretty printing
mongoexport \
  --db chapter01_exercises \
  --collection products \
  --pretty \
  --out products_pretty.json

# Export to CSV with custom field order
mongoexport \
  --db chapter01_exercises \
  --collection products \
  --type csv \
  --fields category,name,price,stock \
  --out products.csv
```

**Part 4: Modify and Re-import**

```bash
# Edit exported file (e.g., products_summary.json)
# Add 10% to all prices

# Python script to modify: modify_prices.py
```

```python
import json

# Read exported data
with open('products_summary.json', 'r') as f:
    products = [json.loads(line) for line in f]

# Modify prices
for product in products:
    if 'price' in product:
        product['price'] = round(product['price'] * 1.10, 2)

# Write modified data
with open('products_modified.json', 'w') as f:
    for product in products:
        f.write(json.dumps(product) + '\n')
```

```bash
# Re-import modified data
# First, drop existing data or use --mode upsert
mongoimport \
  --db chapter01_exercises \
  --collection products_modified \
  --file products_modified.json

# Or update existing collection
mongoimport \
  --db chapter01_exercises \
  --collection products \
  --file products_modified.json \
  --mode upsert \
  --upsertFields name
```

### Advanced Import/Export Options

```bash
# Import with type conversion
mongoimport \
  --db chapter01_exercises \
  --collection data \
  --file data.csv \
  --type csv \
  --headerline \
  --columnsHaveTypes \
  --fields "name.string(),age.int32(),salary.double(),active.boolean()"

# Export with query and sort
mongoexport \
  --db chapter01_exercises \
  --collection users \
  --query '{"age": {"$gte": 18}}' \
  --sort '{"age": 1}' \
  --out adult_users.json

# Export to stdout (pipe to other commands)
mongoexport \
  --db chapter01_exercises \
  --collection users \
  --quiet | jq '.name'

# Import from stdin
cat users.json | mongoimport --db chapter01_exercises --collection users

# Parallel import for large files
mongoimport \
  --db chapter01_exercises \
  --collection bigdata \
  --file large_file.json \
  --numInsertionWorkers 4
```

### Common Issues and Solutions

```bash
# Issue: "jsonArray" flag required
# Solution: Add --jsonArray for array format

# Issue: Field names with dots in CSV
# Solution: Use quotes: --fields "user.name,user.email"

# Issue: Date format not recognized
# Solution: Use --parseGrace=autoCast or specify date format

# Issue: Large file import timeout
# Solution: Increase connection timeout:
mongoimport --socketTimeoutMS 300000 ...
```

---

## Exercise 7: Understanding Storage Engines

### Solution

**Part 1: Research Documentation**

**What is WiredTiger?**

WiredTiger is MongoDB's default storage engine since version 3.2. It's a high-performance, modern storage engine with:
- Document-level concurrency control
- Native compression
- Snapshot isolation
- Checkpointing for data consistency

**WiredTiger vs MMAPv1 (Legacy):**

| Feature | WiredTiger | MMAPv1 (Deprecated) |
|---------|------------|---------------------|
| Concurrency | Document-level locks | Collection-level locks |
| Compression | Yes (Snappy, zlib, zstd) | No |
| Memory Management | Controlled cache | OS page cache |
| Journal | Efficient, 128KB entries | 100MB pre-allocated files |
| Default Since | MongoDB 3.2+ | MongoDB < 3.2 |

**Document-Level Locking:**

Multiple operations can modify different documents in the same collection simultaneously. This dramatically improves concurrency compared to collection-level locking.

```javascript
// These can happen concurrently on different documents:
// Connection 1:
db.users.updateOne({ _id: 1 }, { $set: { status: "active" } })

// Connection 2 (simultaneous):
db.users.updateOne({ _id: 2 }, { $set: { status: "inactive" } })
```

**Compression:**

WiredTiger compresses:
1. Collection data (default: Snappy)
2. Index data (default: Prefix compression)
3. Journal data

**Part 2: Practical Exploration**

```javascript
// Check storage engine
db.serverStatus().storageEngine

// Output:
// {
//   name: "wiredTiger",
//   supportsCommittedReads: true,
//   supportsPendingDrops: true,
//   supportsSnapshotReadConcern: true,
//   persistent: true,
//   backupCursorOpen: false
// }

// View WiredTiger statistics
var wt = db.serverStatus().wiredTiger
printjson(wt)

// Key statistics to monitor:
// Cache statistics
wt.cache["bytes currently in the cache"]
wt.cache["maximum bytes configured"]
wt.cache["bytes read into cache"]
wt.cache["bytes written from cache"]
wt.cache["pages evicted by application threads"]

// Transaction statistics
wt.transaction["transaction begins"]
wt.transaction["transactions committed"]
wt.transaction["transaction checkpoints"]

// Connection statistics
wt.connection["files currently open"]
wt.connection["total read I/Os"]
wt.connection["total write I/Os"]
```

**Monitoring Cache Usage:**

```javascript
// Create a script to monitor cache usage
function monitorCache() {
  var wt = db.serverStatus().wiredTiger.cache;
  var used = wt["bytes currently in the cache"];
  var max = wt["maximum bytes configured"];
  var percentUsed = (used / max * 100).toFixed(2);

  print("=== WiredTiger Cache Statistics ===");
  print(`Cache Used: ${(used / 1024 / 1024 / 1024).toFixed(2)} GB`);
  print(`Cache Max: ${(max / 1024 / 1024 / 1024).toFixed(2)} GB`);
  print(`Percent Used: ${percentUsed}%`);
  print(`Pages Evicted: ${wt["pages evicted by application threads"]}`);

  if (percentUsed > 95) {
    print("⚠️  WARNING: Cache is nearly full!");
  }
}

// Run monitoring
monitorCache()
```

**Part 3: Compression Experiment**

```javascript
// Create collection with 10,000 documents
use chapter01_exercises

// Generate test data
for (let i = 0; i < 10000; i++) {
  db.compressionTest.insertOne({
    index: i,
    name: `User ${i}`,
    description: "This is a long description that will be repeated many times to test compression. ".repeat(5),
    tags: ["tag1", "tag2", "tag3", "tag4", "tag5"],
    metadata: {
      created: new Date(),
      modified: new Date(),
      version: 1,
      active: true
    },
    scores: Array.from({ length: 20 }, () => Math.random() * 100)
  })
}

// Check collection stats
var stats = db.compressionTest.stats()

print("=== Collection Statistics ===")
print(`Total Documents: ${stats.count}`)
print(`Storage Size: ${(stats.storageSize / 1024 / 1024).toFixed(2)} MB`)
print(`Uncompressed Size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`)

// Calculate compression ratio
var compressionRatio = (stats.size / stats.storageSize).toFixed(2)
print(`Compression Ratio: ${compressionRatio}:1`)
print(`Space Saved: ${((1 - 1/compressionRatio) * 100).toFixed(1)}%`)

// Index size
print(`\nIndex Size: ${(stats.totalIndexSize / 1024 / 1024).toFixed(2)} MB`)
print(`Total Size (data + indexes): ${((stats.storageSize + stats.totalIndexSize) / 1024 / 1024).toFixed(2)} MB`)

// Average document size
print(`\nAverage Document Size: ${stats.avgObjSize} bytes`)
```

**Example Output:**
```
=== Collection Statistics ===
Total Documents: 10000
Storage Size: 2.34 MB
Uncompressed Size: 7.89 MB
Compression Ratio: 3.37:1
Space Saved: 70.3%

Index Size: 0.23 MB
Total Size (data + indexes): 2.57 MB

Average Document Size: 829 bytes
```

### Part 4: Answers to Questions

**1. What is the default cache size for WiredTiger?**

```javascript
// Formula: max(50% of RAM - 1GB, 256MB)
// For a system with 8GB RAM: max(4GB - 1GB, 256MB) = 3GB

// Check current cache size
var cacheSize = db.serverStatus().wiredTiger.cache["maximum bytes configured"]
print(`Cache Size: ${(cacheSize / 1024 / 1024 / 1024).toFixed(2)} GB`)

// Can be configured in mongod.conf:
// storage:
//   wiredTiger:
//     engineConfig:
//       cacheSizeGB: 2
```

**2. How does WiredTiger handle concurrency?**

WiredTiger uses:
- **Document-level locking**: Multiple writes to different documents can occur simultaneously
- **MVCC (Multi-Version Concurrency Control)**: Readers don't block writers
- **Snapshots**: Consistent point-in-time views of data
- **Optimistic concurrency**: Assumes conflicts are rare

```javascript
// Example: Two concurrent updates
// These don't block each other:
db.users.updateOne({ _id: ObjectId("...1") }, { $set: { status: "active" } })
db.users.updateOne({ _id: ObjectId("...2") }, { $set: { status: "inactive" } })

// But these would conflict (same document):
db.users.updateOne({ _id: ObjectId("...1") }, { $inc: { counter: 1 } })
db.users.updateOne({ _id: ObjectId("...1") }, { $inc: { counter: 1 } })
// MongoDB serializes these automatically
```

**3. What compression algorithms does WiredTiger support?**

- **Snappy** (default): Fast compression, lower CPU overhead, ~3:1 ratio
- **zlib**: Higher compression ratio (~4:1), more CPU intensive
- **zstd**: Best balance of speed and compression (~5:1)
- **none**: No compression

```javascript
// Create collection with specific compression
db.createCollection("testCollection", {
   storageEngine: {
      wiredTiger: {
         configString: "block_compressor=zstd"
      }
   }
})

// Check compression type
db.testCollection.stats().wiredTiger
```

### Performance Impact

```javascript
// Script to test performance with different data sizes
function testPerformance(docCount) {
  var collName = `perfTest_${docCount}`;
  db[collName].drop();

  // Insert timing
  var insertStart = new Date();
  var bulk = db[collName].initializeUnorderedBulkOp();
  for (let i = 0; i < docCount; i++) {
    bulk.insert({
      index: i,
      data: "x".repeat(1000), // 1KB of data
      timestamp: new Date()
    });
  }
  bulk.execute();
  var insertEnd = new Date();

  // Query timing
  var queryStart = new Date();
  db[collName].find({ index: { $gte: docCount / 2 } }).toArray();
  var queryEnd = new Date();

  // Results
  var stats = db[collName].stats();
  print(`\n=== ${docCount} Documents ===`);
  print(`Insert Time: ${insertEnd - insertStart}ms`);
  print(`Query Time: ${queryEnd - queryStart}ms`);
  print(`Storage Size: ${(stats.storageSize / 1024 / 1024).toFixed(2)} MB`);
  print(`Compression: ${(stats.size / stats.storageSize).toFixed(2)}:1`);
}

// Test with different sizes
[1000, 10000, 100000].forEach(testPerformance);
```

---

## Exercise 8: Database and Collection Management

### Solution

**Part 1: Create Multiple Databases**

```javascript
// Create and switch to dev_db
use dev_db
db.test.insertOne({ init: true })

// Create test_db
use test_db
db.test.insertOne({ init: true })

// Create prod_simulation_db
use prod_simulation_db
db.test.insertOne({ init: true })

// Verify all databases exist
show dbs

// Clean up test collections
use dev_db
db.test.drop()
use test_db
db.test.drop()
use prod_simulation_db
db.test.drop()
```

**Part 2: Create Different Collection Types**

```javascript
use dev_db

// 1. Create a capped collection (fixed size, FIFO)
db.createCollection("logs", {
  capped: true,
  size: 5242880, // 5MB
  max: 5000 // Maximum 5000 documents
})

// Insert test data
for (let i = 0; i < 100; i++) {
  db.logs.insertOne({
    level: ["INFO", "WARN", "ERROR"][Math.floor(Math.random() * 3)],
    message: `Log message ${i}`,
    timestamp: new Date()
  })
}

// Verify capped collection
db.logs.isCapped()
// Output: true

// Check stats
db.logs.stats().capped
db.logs.stats().max
db.logs.stats().maxSize

// 2. Create a regular collection
db.createCollection("users")

// 3. Create collection with validation rules
db.createCollection("validatedUsers", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email", "age"],
      properties: {
        name: {
          bsonType: "string",
          description: "must be a string and is required"
        },
        email: {
          bsonType: "string",
          pattern: "^.+@.+$",
          description: "must be a valid email address and is required"
        },
        age: {
          bsonType: "int",
          minimum: 0,
          maximum: 150,
          description: "must be an integer between 0 and 150 and is required"
        },
        phone: {
          bsonType: "string",
          description: "must be a string if the field exists"
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
})

// Test validation - this will succeed
db.validatedUsers.insertOne({
  name: "John Doe",
  email: "john@example.com",
  age: 30
})

// Test validation - this will fail (invalid email)
try {
  db.validatedUsers.insertOne({
    name: "Jane Doe",
    email: "invalid-email",
    age: 25
  })
} catch(e) {
  print("Validation failed as expected: " + e.message)
}

// Test validation - this will fail (missing required field)
try {
  db.validatedUsers.insertOne({
    name: "Bob Smith",
    email: "bob@example.com"
    // age is missing
  })
} catch(e) {
  print("Validation failed: " + e.message)
}
```

**Part 3: Collection Operations**

```javascript
use dev_db

// Create a collection to rename
db.oldCollectionName.insertOne({ test: true })

// Rename collection
db.oldCollectionName.renameCollection("newCollectionName")

// Verify rename
show collections

// Drop a collection
db.newCollectionName.drop()

// Get collection statistics
db.users.insertMany([
  { name: "User 1", age: 25 },
  { name: "User 2", age: 30 },
  { name: "User 3", age: 35 }
])

var stats = db.users.stats()
print("=== Collection Statistics ===")
print(`Namespace: ${stats.ns}`)
print(`Count: ${stats.count}`)
print(`Size: ${stats.size} bytes`)
print(`Storage Size: ${stats.storageSize} bytes`)
print(`Indexes: ${stats.nindexes}`)
print(`Index Size: ${stats.totalIndexSize} bytes`)

// List all collections
db.getCollectionNames()

// Get collection info
db.getCollectionInfos()

// Get specific collection info
db.getCollectionInfos({ name: "validatedUsers" })
```

**Part 4: Database Operations**

```javascript
// Get database statistics
use dev_db
db.stats()

// Output will show:
// {
//   db: "dev_db",
//   collections: 3,
//   views: 0,
//   objects: 103,
//   avgObjSize: 127,
//   dataSize: 13081,
//   storageSize: 90112,
//   indexes: 3,
//   indexSize: 90112,
//   totalSize: 180224,
//   scaleFactor: 1,
//   fsUsedSize: 12345678,
//   fsTotalSize: 98765432,
//   ok: 1
// }

// Clone a collection to another database
use dev_db
db.users.aggregate([
  { $match: {} },
  { $out: { db: "test_db", coll: "users_copy" } }
])

// Verify clone
use test_db
db.users_copy.find()

// Drop a database (careful!)
use test_db
db.dropDatabase()

// Verify database is gone
show dbs
```

**Advanced Collection Management:**

```javascript
use dev_db

// Create time-series collection (MongoDB 5.0+)
db.createCollection("weather", {
  timeseries: {
    timeField: "timestamp",
    metaField: "location",
    granularity: "hours"
  }
})

// Insert time-series data
db.weather.insertMany([
  {
    timestamp: new Date("2024-01-15T08:00:00Z"),
    location: "New York",
    temperature: 15,
    humidity: 65
  },
  {
    timestamp: new Date("2024-01-15T09:00:00Z"),
    location: "New York",
    temperature: 16,
    humidity: 63
  }
])

// Create view (virtual collection)
db.createView(
  "activeUsers",
  "users",
  [
    { $match: { status: "active" } },
    { $project: { name: 1, email: 1 } }
  ]
)

// Query view like a regular collection
db.activeUsers.find()

// Modify collection with collation (case-insensitive queries)
db.createCollection("products", {
  collation: {
    locale: "en",
    strength: 2 // Case-insensitive
  }
})

db.products.insertMany([
  { name: "Apple" },
  { name: "APPLE" },
  { name: "apple" }
])

// Case-insensitive find
db.products.find({ name: "apple" })
// Returns all three documents
```

**Capped Collection Specifics:**

```javascript
// Capped collections maintain insertion order
db.logs.find().sort({ $natural: -1 }).limit(10) // Last 10 entries

// Cannot delete from capped collections
try {
  db.logs.deleteOne({ level: "ERROR" })
} catch(e) {
  print("Cannot delete from capped collection: " + e.message)
}

// Cannot update if it increases size
db.logs.updateOne(
  { level: "INFO" },
  { $set: { level: "WARN" } } // OK - same size
)

// Tailable cursor (like tail -f)
var cursor = db.logs.find({}, { tailable: true, awaitData: true })
while (cursor.hasNext()) {
  printjson(cursor.next())
}

// Convert regular to capped
db.runCommand({
  convertToCapped: "regularCollection",
  size: 10485760 // 10MB
})
```

### Collection Validation Rules Examples

```javascript
// Validation with custom error messages
db.createCollection("products", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "price", "category"],
      properties: {
        name: {
          bsonType: "string",
          minLength: 3,
          maxLength: 100
        },
        price: {
          bsonType: "number",
          minimum: 0,
          exclusiveMinimum: true, // Price must be > 0
          description: "Price must be a positive number"
        },
        category: {
          enum: ["Electronics", "Clothing", "Food", "Books"],
          description: "Category must be one of the allowed values"
        },
        tags: {
          bsonType: "array",
          items: {
            bsonType: "string"
          },
          uniqueItems: true
        },
        stock: {
          bsonType: "int",
          minimum: 0
        },
        metadata: {
          bsonType: "object",
          properties: {
            supplier: {
              bsonType: "string"
            },
            lastRestocked: {
              bsonType: "date"
            }
          }
        }
      }
    }
  },
  validationLevel: "moderate", // Apply to inserts and updates
  validationAction: "warn" // Log warning but allow operation
})

// Update validation rules
db.runCommand({
  collMod: "products",
  validator: {
    $jsonSchema: {
      // Updated schema
    }
  },
  validationLevel: "strict"
})
```

---

## Exercise 9: MongoDB Architecture Exploration

### Solution

**Part 1: Journal and Write-Ahead Logging**

```javascript
// Check if journaling is enabled
db.serverStatus().storageEngine.persistent
// Output: true (journaling enabled by default)

// Journal statistics
var journal = db.serverStatus().wiredTiger.log
printjson(journal)

// Key metrics:
print(`Total log buffer size: ${journal["total log buffer size"]}`)
print(`Log bytes written: ${journal["log bytes written"]}`)
print(`Log sync operations: ${journal["log sync operations"]}`)
print(`Log flush operations: ${journal["log flush operations"]}`)
```

**Finding Journal Files:**

```bash
# Default journal location: <dbPath>/journal/
# For example: /var/lib/mongodb/journal/

# List journal files
ls -lh /var/lib/mongodb/journal/

# Expected output:
# -rw-------  1 mongodb mongodb 100M Jan 15 10:30 WiredTigerLog.0000000001
# -rw-------  1 mongodb mongodb  50M Jan 15 10:31 WiredTigerPreplog.0000000001

# Journal files are binary and rotate automatically
```

**Journal Configuration:**

```yaml
# /etc/mongod.conf
storage:
  journal:
    enabled: true
    commitIntervalMs: 100  # Flush to disk every 100ms
```

**Recovery Process Documentation:**

```javascript
/*
MongoDB Recovery Process:

1. Crash occurs - mongod process terminates
2. Restart mongod
3. WiredTiger reads checkpoint (last consistent state)
4. Replays journal entries since last checkpoint
5. System returns to consistent state

Timeline:
- T0: Checkpoint created (consistent state)
- T1-T9: Operations written to journal
- T10: Crash occurs
- T11: MongoDB restarts
- T12: Checkpoint T0 loaded
- T13: Journal entries T1-T9 replayed
- T14: System consistent and operational

Durability Guarantees:
- journaling=true + writeConcern: {j:true} = durable write
- Write is safe once journal entry is flushed to disk
- Maximum data loss: last 100ms of operations (default commitIntervalMs)
*/

// Test write concerns with journaling
db.products.insertOne(
  { name: "Critical Data", value: 1000 },
  { writeConcern: { w: 1, j: true } }
)
// This doesn't return until journal entry is flushed to disk
```

**Part 2: Memory Management**

```javascript
// Check current memory usage
var mem = db.serverStatus().mem
print("=== Memory Statistics ===")
print(`Resident Memory: ${mem.resident} MB`)
print(`Virtual Memory: ${mem.virtual} MB`)
print(`Mapped Memory: ${mem.mapped || 0} MB`)
print(`Supported: ${mem.supported}`)

// WiredTiger cache statistics
var cache = db.serverStatus().wiredTiger.cache
print("\n=== WiredTiger Cache ===")
print(`Current Cache Size: ${(cache["bytes currently in the cache"] / 1024 / 1024).toFixed(2)} MB`)
print(`Maximum Cache Size: ${(cache["maximum bytes configured"] / 1024 / 1024).toFixed(2)} MB`)
print(`Cache Utilization: ${((cache["bytes currently in the cache"] / cache["maximum bytes configured"]) * 100).toFixed(2)}%`)

// Pages and eviction
print(`\nPages read into cache: ${cache["pages read into cache"]}`)
print(`Pages written from cache: ${cache["pages written from cache"]}`)
print(`Pages evicted: ${cache["unmodified pages evicted"]} + ${cache["modified pages evicted"]}`)
print(`Eviction workers: ${cache["eviction worker thread active"]}\`)

// Cache state
print(`\nCache state: ${cache["cache state"]}`)
// States: empty, clean, dirty, full

// Tracking cache
print(`Tracked dirty bytes: ${(cache["tracked dirty bytes in the cache"] / 1024 / 1024).toFixed(2)} MB`)
print(`Dirty pages percentage: ${((cache["tracked dirty bytes in the cache"] / cache["bytes currently in the cache"]) * 100).toFixed(2)}%`)
```

**Create Load and Monitor:**

```javascript
// Function to create load
function createLoad(iterations) {
  print(`Creating load with ${iterations} operations...`);

  // Baseline memory
  var before = db.serverStatus().wiredTiger.cache;
  var beforeSize = before["bytes currently in the cache"];

  // Insert load
  for (let i = 0; i < iterations; i++) {
    db.loadTest.insertOne({
      index: i,
      data: "x".repeat(1000), // 1KB per document
      array: Array.from({ length: 100 }, (_, j) => j),
      nested: {
        field1: `value${i}`,
        field2: new Date(),
        field3: Math.random()
      }
    });

    // Query load
    db.loadTest.findOne({ index: Math.floor(Math.random() * i || 1) });

    // Update load
    if (i % 10 === 0) {
      db.loadTest.updateOne(
        { index: Math.floor(Math.random() * i || 1) },
        { $inc: { counter: 1 } }
      );
    }

    // Monitor every 1000 iterations
    if (i % 1000 === 0 && i > 0) {
      var current = db.serverStatus().wiredTiger.cache;
      var currentSize = current["bytes currently in the cache"];
      print(`Iteration ${i}: Cache ${(currentSize / 1024 / 1024).toFixed(2)} MB (${((currentSize - beforeSize) / 1024 / 1024).toFixed(2)} MB change)`);
    }
  }

  // After memory
  var after = db.serverStatus().wiredTiger.cache;
  var afterSize = after["bytes currently in the cache"];

  print("\n=== Memory Impact ===");
  print(`Before: ${(beforeSize / 1024 / 1024).toFixed(2)} MB`);
  print(`After: ${(afterSize / 1024 / 1024).toFixed(2)} MB`);
  print(`Change: ${((afterSize - beforeSize) / 1024 / 1024).toFixed(2)} MB`);
  print(`Evictions: ${after["pages evicted by application threads"] - before["pages evicted by application threads"]}`);
}

// Run load test
createLoad(10000);
```

**Working Set Concept:**

```javascript
/*
Working Set:
- The portion of data and indexes actively being used
- Should fit in RAM for optimal performance
- MongoDB keeps working set in WiredTiger cache

Calculating Working Set Size:
*/

function analyzeWorkingSet() {
  var cache = db.serverStatus().wiredTiger.cache;
  var stats = db.stats();

  print("=== Working Set Analysis ===");
  print(`\nDatabase Total Size: ${(stats.dataSize / 1024 / 1024 / 1024).toFixed(2)} GB`);
  print(`Index Total Size: ${(stats.indexSize / 1024 / 1024 / 1024).toFixed(2)} GB`);
  print(`Total Size: ${((stats.dataSize + stats.indexSize) / 1024 / 1024 / 1024).toFixed(2)} GB`);

  print(`\nWiredTiger Cache: ${(cache["maximum bytes configured"] / 1024 / 1024 / 1024).toFixed(2)} GB`);
  print(`Cache Utilization: ${((cache["bytes currently in the cache"] / cache["maximum bytes configured"]) * 100).toFixed(2)}%`);

  var pagesEvicted = cache["pages evicted by application threads"];
  var pagesRead = cache["pages read into cache"];

  print(`\nPages Read: ${pagesRead}`);
  print(`Pages Evicted: ${pagesEvicted}`);

  if (pagesEvicted > pagesRead * 0.1) {
    print("\n⚠️  HIGH EVICTION RATE: Working set may be larger than cache");
    print("Consider:");
    print("  1. Increasing cache size (cacheSizeGB)");
    print("  2. Adding more RAM");
    print("  3. Optimizing queries to reduce data access");
    print("  4. Adding indexes to reduce scans");
  } else {
    print("\n✓ Working set appears to fit in cache");
  }
}

analyzeWorkingSet();
```

**Part 3: Connection Architecture**

```javascript
// View current connections
var connStats = db.serverStatus().connections
print("=== Connection Statistics ===")
print(`Current: ${connStats.current}`)
print(`Available: ${connStats.available}`)
print(`Total Created: ${connStats.totalCreated}`)
print(`Active: ${connStats.active || "N/A"}`)

// Connection limits
print(`\nMax Connections: ${connStats.available + connStats.current}`)

// Who is connected?
db.currentOp({ $all: true })

// View active operations
db.currentOp({ active: true })

// Connection info per database
db.adminCommand({ connPoolStats: 1 })
```

**Open Multiple Connections:**

```bash
# Terminal 1
mongosh --eval "
while(true) {
  db.getSiblingDB('test').testCollection.findOne();
  sleep(1000);
}
"

# Terminal 2
mongosh --eval "
while(true) {
  db.getSiblingDB('test').testCollection.findOne();
  sleep(1000);
}
"

# Terminal 3 - Monitor
mongosh --eval "
while(true) {
  var stats = db.serverStatus().connections;
  print(new Date() + ' - Current: ' + stats.current + ', Active: ' + (stats.active || 0));
  sleep(2000);
}
"
```

**Connection Monitoring Script:**

```javascript
function monitorConnections() {
  var stats = db.serverStatus().connections;
  var network = db.serverStatus().network;

  print("=== Real-Time Connection Monitor ===");
  print(`Timestamp: ${new Date()}`);
  print(`Current Connections: ${stats.current}`);
  print(`Available Connections: ${stats.available}`);
  print(`Total Created: ${stats.totalCreated}`);

  print(`\nNetwork:`)
  print(`Bytes In: ${(network.bytesIn / 1024 / 1024).toFixed(2)} MB`);
  print(`Bytes Out: ${(network.bytesOut / 1024 / 1024).toFixed(2)} MB`);
  print(`Requests: ${network.numRequests}`);

  // Connection usage percentage
  var maxConn = stats.current + stats.available;
  var usage = (stats.current / maxConn * 100).toFixed(2);
  print(`\nConnection Usage: ${usage}%`);

  if (usage > 80) {
    print("⚠️  WARNING: High connection usage!");
  }

  // List current operations
  print("\n=== Active Operations ===");
  var ops = db.currentOp({ active: true });
  print(`Active Operations: ${ops.inprog.length}`);

  ops.inprog.forEach((op, index) => {
    if (index < 5) { // Show first 5
      print(`  ${op.op}: ${op.ns} (${op.secs_running}s)`);
    }
  });
}

// Run once
monitorConnections();

// Or run continuously
/*
setInterval(function() {
  monitorConnections();
  print("\n" + "=".repeat(50) + "\n");
}, 5000);
*/
```

**Connection Limits:**

```yaml
# /etc/mongod.conf
net:
  maxIncomingConnections: 65536  # Default: 65536

# Or start mongod with:
mongod --maxConns 1000
```

```javascript
// Check connection limit
db.serverStatus().connections.available + db.serverStatus().connections.current

// Typical limits:
// MongoDB default: 65536
// OS file descriptor limit: ulimit -n
// Should be: maxConn < (ulimit - 1000)
```

### Part 4: Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT APPLICATIONS                      │
│  (Drivers: Node.js, Python, Java, Go, C#, etc.)            │
└──────────────────┬────────────────┬─────────────────────────┘
                   │                │
                   ├────────────────┴───────────┐
                   │                             │
         ┌─────────▼─────────┐        ┌─────────▼─────────┐
         │  Connection 1     │        │  Connection N     │
         │  (Network Socket) │  ....  │  (Network Socket) │
         └─────────┬─────────┘        └─────────┬─────────┘
                   │                             │
                   └─────────────┬───────────────┘
                                 │
                   ┌─────────────▼──────────────┐
                   │      mongod PROCESS        │
                   │   (Port 27017 default)     │
                   │                             │
                   │  ┌──────────────────────┐  │
                   │  │  Query Optimizer     │  │
                   │  └──────────────────────┘  │
                   │  ┌──────────────────────┐  │
                   │  │  Query Executor      │  │
                   │  └──────────────────────┘  │
                   └─────────────┬───────────────┘
                                 │
                   ┌─────────────▼──────────────┐
                   │   WIREDTIGER ENGINE        │
                   ├────────────────────────────┤
                   │                             │
                   │  ┌──────────────────────┐  │
                   │  │   MEMORY CACHE       │  │
                   │  │  (50% RAM - 1GB)     │  │
                   │  │                      │  │
                   │  │  ┌────────────────┐ │  │
                   │  │  │ Working Set    │ │  │
                   │  │  │  - Hot Data    │ │  │
                   │  │  │  - Indexes     │ │  │
                   │  │  │  - Query Cache │ │  │
                   │  │  └────────────────┘ │  │
                   │  └──────────────────────┘  │
                   │                             │
                   │  ┌──────────────────────┐  │
                   │  │   JOURNAL (WAL)      │◄─┼─┐
                   │  │  - Write-Ahead Log   │  │ │
                   │  │  - 100ms flush       │  │ │
                   │  │  - Recovery support  │  │ │
                   │  └──────────┬───────────┘  │ │
                   │             │               │ │
                   └─────────────┼───────────────┘ │
                                 │                 │
                   ┌─────────────▼──────────────┐  │
                   │     DISK STORAGE           │  │
                   ├────────────────────────────┤  │
                   │                             │  │
                   │  /data/                     │  │
                   │  ├── WiredTiger.wt         │  │
                   │  ├── collection-*.wt        │  │
                   │  ├── index-*.wt            │  │
                   │  ├── sizeStorer.wt         │  │
                   │  └── /journal/             │◄─┘
                   │      ├── WiredTigerLog.*** │
                   │      └── ...                │
                   └─────────────────────────────┘

Data Flow:
1. Client → mongod: Query/Write request
2. mongod → WiredTiger: Process operation
3. WiredTiger → Memory: Check cache for data
4. Memory → Disk: Read if cache miss
5. Write Path:
   a. Write to memory cache
   b. Write to journal (WAL)
   c. Journal flush to disk (every 100ms)
   d. Checkpoint to data files (every 60s)
```

### Checkpointing Explanation

```javascript
/*
Checkpointing in WiredTiger:

A checkpoint is a consistent snapshot of all data written to disk.

Process:
1. Every 60 seconds (default), WiredTiger creates checkpoint
2. All dirty pages in cache are written to data files
3. Checkpoint represents a consistent point in time
4. Journal entries before checkpoint can be discarded

Viewing Checkpoint Information:
*/

// Checkpoint statistics
var wt = db.serverStatus().wiredTiger;
print("=== Checkpoint Statistics ===");
print(`Checkpoints: ${wt.transaction["transaction checkpoints"]}`);
print(`Checkpoint time (ms): ${wt.transaction["transaction checkpoint most recent time (msecs)"]}`);
print(`Last checkpoint: ${wt["transaction"]["transaction checkpoint most recent time (msecs)"]} ms`);

// Configure checkpoint interval in mongod.conf:
/*
storage:
  wiredTiger:
    engineConfig:
      checkpointSizeMB: 1000  # Start checkpoint when journal reaches this size
*/
```

---

## Exercise 10: Real-World Scenario - User Management System

### Solution

**Part 1: Schema Design**

```javascript
/*
User Management System Schema

Requirements Analysis:
1. User registration - need email uniqueness
2. Authentication - store hashed passwords
3. Profiles - personal info, preferences
4. Activity tracking - history array
5. Tags/categories - array field
6. Timestamps - createdAt, updatedAt, lastLoginAt
7. Status tracking - isActive, isDeleted (soft delete)

Schema Design Decisions:
- Embed profile: Always accessed with user
- Embed preferences: Small, fixed size
- Embed recent activity: Limit to last 50 entries
- Tags array: Indexed for querying
- Unique index on email
- Compound index on (status, createdAt) for queries
*/

use chapter01_exercises

// Schema definition (document for reference)
var userSchema = {
  _id: ObjectId(),
  email: String,        // Unique, indexed
  passwordHash: String, // bcrypt hash in real app
  profile: {
    firstName: String,
    lastName: String,
    dateOfBirth: Date,
    avatar: String,     // URL to avatar image
    bio: String,
    location: {
      city: String,
      country: String,
      timezone: String
    }
  },
  preferences: {
    theme: String,       // "light", "dark", "auto"
    language: String,    // "en", "es", "fr", etc.
    notifications: {
      email: Boolean,
      push: Boolean,
      sms: Boolean
    },
    privacy: {
      profileVisible: Boolean,
      showEmail: Boolean
    }
  },
  tags: [String],        // ["premium", "verified", "developer"]
  roles: [String],       // ["user", "admin", "moderator"]
  activityHistory: [
    {
      _id: ObjectId(),
      action: String,    // "login", "profile_update", "password_change"
      timestamp: Date,
      metadata: {
        ipAddress: String,
        userAgent: String,
        location: String
      }
    }
  ],
  stats: {
    loginCount: Number,
    lastLoginAt: Date,
    accountAge: Number   // Days since registration
  },
  createdAt: Date,
  updatedAt: Date,
  isActive: Boolean,
  isDeleted: Boolean,
  deletedAt: Date
};
```

**Part 2: Implementation**

```javascript
use chapter01_exercises

// Create collection with validation
db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["email", "passwordHash", "profile", "createdAt"],
      properties: {
        email: {
          bsonType: "string",
          pattern: "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$",
          description: "Must be a valid email address"
        },
        passwordHash: {
          bsonType: "string",
          minLength: 60,
          maxLength: 60,
          description: "Must be a bcrypt hash (60 chars)"
        },
        profile: {
          bsonType: "object",
          required: ["firstName", "lastName"],
          properties: {
            firstName: { bsonType: "string" },
            lastName: { bsonType: "string" },
            dateOfBirth: { bsonType: "date" }
          }
        },
        tags: {
          bsonType: "array",
          items: { bsonType: "string" }
        },
        isActive: { bsonType: "bool" },
        isDeleted: { bsonType: "bool" }
      }
    }
  }
})

// Create indexes
db.users.createIndex({ email: 1 }, { unique: true })
db.users.createIndex({ tags: 1 })
db.users.createIndex({ isActive: 1, createdAt: -1 })
db.users.createIndex({ "stats.lastLoginAt": -1 })
db.users.createIndex({ isDeleted: 1, isActive: 1 })

// Utility function: Simple password hashing (use bcrypt in production!)
function hashPassword(password) {
  // This is NOT secure! Use bcrypt in production!
  return "a".repeat(60); // Fake hash for demo
}

// User Registration Function
function registerUser(userData) {
  try {
    // Check for duplicate email
    var existingUser = db.users.findOne({ email: userData.email });
    if (existingUser) {
      return {
        success: false,
        error: "Email already registered"
      };
    }

    // Validate email format (additional check)
    var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(userData.email)) {
      return {
        success: false,
        error: "Invalid email format"
      };
    }

    // Create user document
    var newUser = {
      email: userData.email,
      passwordHash: hashPassword(userData.password),
      profile: {
        firstName: userData.firstName,
        lastName: userData.lastName,
        dateOfBirth: userData.dateOfBirth || null,
        avatar: userData.avatar || null,
        bio: userData.bio || "",
        location: userData.location || {}
      },
      preferences: {
        theme: "light",
        language: "en",
        notifications: {
          email: true,
          push: true,
          sms: false
        },
        privacy: {
          profileVisible: true,
          showEmail: false
        }
      },
      tags: userData.tags || [],
      roles: ["user"],
      activityHistory: [
        {
          action: "registration",
          timestamp: new Date(),
          metadata: {
            ipAddress: userData.ipAddress || "unknown",
            userAgent: userData.userAgent || "unknown"
          }
        }
      ],
      stats: {
        loginCount: 0,
        lastLoginAt: null,
        accountAge: 0
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true,
      isDeleted: false
    };

    // Insert user
    var result = db.users.insertOne(newUser);

    return {
      success: true,
      userId: result.insertedId,
      message: "User registered successfully"
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

// Test user registration
print("=== Testing User Registration ===");

var result1 = registerUser({
  email: "john.doe@example.com",
  password: "SecurePassword123!",
  firstName: "John",
  lastName: "Doe",
  dateOfBirth: new Date("1990-01-15"),
  tags: ["premium", "early-adopter"],
  ipAddress: "192.168.1.100"
});
printjson(result1);

var result2 = registerUser({
  email: "jane.smith@example.com",
  password: "AnotherSecure456!",
  firstName: "Jane",
  lastName: "Smith",
  dateOfBirth: new Date("1985-06-22"),
  tags: ["verified"],
  avatar: "https://example.com/avatars/jane.jpg"
});
printjson(result2);

// Test duplicate email (should fail)
var result3 = registerUser({
  email: "john.doe@example.com",
  password: "DifferentPassword",
  firstName: "John",
  lastName: "Different"
});
printjson(result3); // Should show error

// Register more test users
var testUsers = [
  {
    email: "alice.wonder@example.com",
    password: "Alice123!",
    firstName: "Alice",
    lastName: "Wonder",
    tags: ["developer", "premium"]
  },
  {
    email: "bob.builder@example.com",
    password: "Bob456!",
    firstName: "Bob",
    lastName: "Builder",
    tags: ["premium"]
  },
  {
    email: "carol.singer@example.com",
    password: "Carol789!",
    firstName: "Carol",
    lastName: "Singer",
    tags: ["artist", "verified"]
  }
];

testUsers.forEach(user => {
  registerUser(user);
});

print(`Total users registered: ${db.users.countDocuments()}`);
```

**Part 3: User Queries**

```javascript
// Query 1: Find user by email
function findUserByEmail(email) {
  return db.users.findOne(
    { email: email, isDeleted: false },
    { passwordHash: 0 } // Exclude password from result
  );
}

print("\n=== Find User by Email ===");
printjson(findUserByEmail("john.doe@example.com"));

// Query 2: Find users by tag
function findUsersByTag(tag) {
  return db.users.find(
    {
      tags: tag,
      isDeleted: false,
      isActive: true
    },
    { passwordHash: 0 }
  ).toArray();
}

print("\n=== Find Users by Tag: premium ===");
printjson(findUsersByTag("premium"));

// Query 3: Find recently registered users (last 7 days)
function findRecentUsers(days) {
  var cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);

  return db.users.find(
    {
      createdAt: { $gte: cutoffDate },
      isDeleted: false
    },
    { passwordHash: 0 }
  ).sort({ createdAt: -1 }).toArray();
}

print("\n=== Recently Registered Users (Last 7 Days) ===");
printjson(findRecentUsers(7));

// Query 4: Find active users (logged in within last 30 days)
function findActiveUsers(days) {
  var cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);

  return db.users.find(
    {
      "stats.lastLoginAt": { $gte: cutoffDate },
      isActive: true,
      isDeleted: false
    },
    { passwordHash: 0, activityHistory: 0 }
  ).toArray();
}

// First, let's simulate some logins
function simulateLogin(email) {
  db.users.updateOne(
    { email: email },
    {
      $set: {
        "stats.lastLoginAt": new Date(),
        updatedAt: new Date()
      },
      $inc: {
        "stats.loginCount": 1
      },
      $push: {
        activityHistory: {
          $each: [{
            action: "login",
            timestamp: new Date(),
            metadata: {
              ipAddress: "192.168.1." + Math.floor(Math.random() * 255),
              userAgent: "Mozilla/5.0"
            }
          }],
          $slice: -50 // Keep only last 50 entries
        }
      }
    }
  );
}

// Simulate logins for some users
["john.doe@example.com", "jane.smith@example.com", "alice.wonder@example.com"].forEach(email => {
  simulateLogin(email);
});

print("\n=== Active Users (Logged in Last 30 Days) ===");
printjson(findActiveUsers(30));
```

**Part 4: Update Operations**

```javascript
// Update user profile
function updateUserProfile(email, profileUpdates) {
  var updateFields = {};

  // Build update object dynamically
  for (var key in profileUpdates) {
    updateFields[`profile.${key}`] = profileUpdates[key];
  }

  updateFields.updatedAt = new Date();

  var result = db.users.updateOne(
    { email: email, isDeleted: false },
    {
      $set: updateFields,
      $push: {
        activityHistory: {
          $each: [{
            action: "profile_update",
            timestamp: new Date(),
            metadata: {
              fields: Object.keys(profileUpdates)
            }
          }],
          $slice: -50
        }
      }
    }
  );

  return {
    success: result.matchedCount > 0,
    modified: result.modifiedCount,
    message: result.matchedCount === 0 ? "User not found" : "Profile updated"
  };
}

print("\n=== Update User Profile ===");
var updateResult = updateUserProfile("john.doe@example.com", {
  bio: "Software developer passionate about databases",
  location: {
    city: "San Francisco",
    country: "USA",
    timezone: "America/Los_Angeles"
  }
});
printjson(updateResult);

// Verify update
printjson(findUserByEmail("john.doe@example.com"));

// Add activity to history
function addActivity(email, activity) {
  return db.users.updateOne(
    { email: email },
    {
      $push: {
        activityHistory: {
          $each: [{
            action: activity.action,
            timestamp: new Date(),
            metadata: activity.metadata || {}
          }],
          $slice: -50 // Keep last 50 entries
        }
      },
      $set: { updatedAt: new Date() }
    }
  );
}

addActivity("jane.smith@example.com", {
  action: "purchased_premium",
  metadata: { plan: "annual", amount: 99.99 }
});

// Update last login timestamp
function updateLastLogin(email, ipAddress, userAgent) {
  return db.users.updateOne(
    { email: email },
    {
      $set: {
        "stats.lastLoginAt": new Date(),
        updatedAt: new Date()
      },
      $inc: {
        "stats.loginCount": 1
      },
      $push: {
        activityHistory: {
          $each: [{
            action: "login",
            timestamp: new Date(),
            metadata: {
              ipAddress: ipAddress || "unknown",
              userAgent: userAgent || "unknown"
            }
          }],
          $slice: -50
        }
      }
    }
  );
}

// Batch update preferences
function updatePreferences(email, preferences) {
  var updateFields = {};

  for (var key in preferences) {
    updateFields[`preferences.${key}`] = preferences[key];
  }

  updateFields.updatedAt = new Date();

  return db.users.updateOne(
    { email: email },
    { $set: updateFields }
  );
}

updatePreferences("alice.wonder@example.com", {
  theme: "dark",
  language: "es"
});
```

**Part 5: User Statistics**

```javascript
// Statistics function
function getUserStatistics() {
  var stats = {};

  // Total users
  stats.totalUsers = db.users.countDocuments({ isDeleted: false });

  // Active users
  stats.activeUsers = db.users.countDocuments({
    isActive: true,
    isDeleted: false
  });

  // Inactive users
  stats.inactiveUsers = db.users.countDocuments({
    isActive: false,
    isDeleted: false
  });

  // Deleted users (soft deleted)
  stats.deletedUsers = db.users.countDocuments({ isDeleted: true });

  // Users by registration date (last 7 days)
  var sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  stats.recentRegistrations = db.users.countDocuments({
    createdAt: { $gte: sevenDaysAgo },
    isDeleted: false
  });

  // Most common tags
  stats.topTags = db.users.aggregate([
    { $match: { isDeleted: false } },
    { $unwind: "$tags" },
    { $group: {
      _id: "$tags",
      count: { $sum: 1 }
    }},
    { $sort: { count: -1 } },
    { $limit: 5 }
  ]).toArray();

  // Average login count
  stats.avgLoginCount = db.users.aggregate([
    { $match: { isDeleted: false } },
    { $group: {
      _id: null,
      avgLogins: { $avg: "$stats.loginCount" }
    }}
  ]).toArray()[0]?.avgLogins || 0;

  // Users registered by month (last 6 months)
  stats.registrationsByMonth = db.users.aggregate([
    {
      $match: {
        isDeleted: false,
        createdAt: {
          $gte: new Date(new Date().setMonth(new Date().getMonth() - 6))
        }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } }
  ]).toArray();

  // Premium users (have "premium" tag)
  stats.premiumUsers = db.users.countDocuments({
    tags: "premium",
    isDeleted: false
  });

  // Verified users
  stats.verifiedUsers = db.users.countDocuments({
    tags: "verified",
    isDeleted: false
  });

  return stats;
}

print("\n=== User Statistics ===");
var statistics = getUserStatistics();
printjson(statistics);

// Additional analytics queries

// Users who never logged in
var neverLoggedIn = db.users.find({
  "stats.loginCount": 0,
  isDeleted: false
}, {
  email: 1,
  "profile.firstName": 1,
  "profile.lastName": 1,
  createdAt: 1
}).toArray();

print("\n=== Users Who Never Logged In ===");
printjson(neverLoggedIn);

// Most active users (by login count)
var mostActive = db.users.find({
  isDeleted: false
}, {
  email: 1,
  "profile.firstName": 1,
  "stats.loginCount": 1
}).sort({ "stats.loginCount": -1 }).limit(5).toArray();

print("\n=== Most Active Users ===");
printjson(mostActive);

// Users by tag distribution
var tagDistribution = db.users.aggregate([
  { $match: { isDeleted: false } },
  { $project: {
    email: 1,
    tagCount: { $size: { $ifNull: ["$tags", []] } }
  }},
  { $group: {
    _id: "$tagCount",
    count: { $sum: 1 }
  }},
  { $sort: { _id: 1 } }
]).toArray();

print("\n=== Tag Distribution ===");
printjson(tagDistribution);
```

**Bonus: Soft Delete Implementation**

```javascript
// Soft delete user
function softDeleteUser(email, reason) {
  var result = db.users.updateOne(
    { email: email, isDeleted: false },
    {
      $set: {
        isDeleted: true,
        isActive: false,
        deletedAt: new Date(),
        updatedAt: new Date()
      },
      $push: {
        activityHistory: {
          $each: [{
            action: "account_deleted",
            timestamp: new Date(),
            metadata: {
              reason: reason || "user_request"
            }
          }],
          $slice: -50
        }
      }
    }
  );

  return {
    success: result.matchedCount > 0,
    message: result.matchedCount === 0 ? "User not found" : "User deleted"
  };
}

// Restore deleted user
function restoreUser(email) {
  var result = db.users.updateOne(
    { email: email, isDeleted: true },
    {
      $set: {
        isDeleted: false,
        isActive: true,
        updatedAt: new Date()
      },
      $unset: {
        deletedAt: ""
      },
      $push: {
        activityHistory: {
          $each: [{
            action: "account_restored",
            timestamp: new Date(),
            metadata: {}
          }],
          $slice: -50
        }
      }
    }
  );

  return {
    success: result.matchedCount > 0,
    message: result.matchedCount === 0 ? "Deleted user not found" : "User restored"
  };
}

// Test soft delete
print("\n=== Testing Soft Delete ===");
var deleteResult = softDeleteUser("bob.builder@example.com", "testing");
printjson(deleteResult);

// Verify user is marked deleted but still in database
var deletedUser = db.users.findOne({ email: "bob.builder@example.com" });
print(`Is deleted: ${deletedUser.isDeleted}`);
print(`Deleted at: ${deletedUser.deletedAt}`);

// Restore user
print("\n=== Testing Restore ===");
var restoreResult = restoreUser("bob.builder@example.com");
printjson(restoreResult);
```

**Bonus: User Roles Implementation**

```javascript
// Add role to user
function addRole(email, role) {
  return db.users.updateOne(
    { email: email },
    {
      $addToSet: { roles: role }, // $addToSet prevents duplicates
      $set: { updatedAt: new Date() },
      $push: {
        activityHistory: {
          $each: [{
            action: "role_added",
            timestamp: new Date(),
            metadata: { role: role }
          }],
          $slice: -50
        }
      }
    }
  );
}

// Remove role from user
function removeRole(email, role) {
  return db.users.updateOne(
    { email: email },
    {
      $pull: { roles: role },
      $set: { updatedAt: new Date() },
      $push: {
        activityHistory: {
          $each: [{
            action: "role_removed",
            timestamp: new Date(),
            metadata: { role: role }
          }],
          $slice: -50
        }
      }
    }
  );
}

// Check if user has role
function hasRole(email, role) {
  var user = db.users.findOne(
    { email: email, roles: role },
    { _id: 1 }
  );
  return user !== null;
}

// Test roles
addRole("john.doe@example.com", "admin");
addRole("jane.smith@example.com", "moderator");

print("\n=== User Roles ===");
print(`John is admin: ${hasRole("john.doe@example.com", "admin")}`);
print(`Jane is moderator: ${hasRole("jane.smith@example.com", "moderator")}`);
print(`Jane is admin: ${hasRole("jane.smith@example.com", "admin")}`);
```

**Bonus: Basic Search Functionality**

```javascript
// Search users by name or email
function searchUsers(searchTerm) {
  var regex = new RegExp(searchTerm, "i"); // Case-insensitive

  return db.users.find({
    $or: [
      { email: regex },
      { "profile.firstName": regex },
      { "profile.lastName": regex }
    ],
    isDeleted: false
  }, {
    passwordHash: 0,
    activityHistory: 0
  }).limit(10).toArray();
}

print("\n=== Search Results for 'john' ===");
printjson(searchUsers("john"));

print("\n=== Search Results for 'example.com' ===");
printjson(searchUsers("example.com"));
```

**Bonus: Track Login History (Last 10 Logins)**

```javascript
// Enhanced login function with history
function loginUser(email, ipAddress, userAgent) {
  var loginEvent = {
    timestamp: new Date(),
    ipAddress: ipAddress || "unknown",
    userAgent: userAgent || "unknown"
  };

  var result = db.users.updateOne(
    { email: email, isDeleted: false, isActive: true },
    {
      $set: {
        "stats.lastLoginAt": new Date(),
        updatedAt: new Date()
      },
      $inc: {
        "stats.loginCount": 1
      },
      $push: {
        activityHistory: {
          $each: [{
            action: "login",
            timestamp: loginEvent.timestamp,
            metadata: {
              ipAddress: loginEvent.ipAddress,
              userAgent: loginEvent.userAgent
            }
          }],
          $slice: -50
        },
        // Separate login history tracking
        loginHistory: {
          $each: [loginEvent],
          $slice: -10 // Keep last 10 logins
        }
      }
    }
  );

  if (result.matchedCount === 0) {
    return {
      success: false,
      error: "User not found or inactive"
    };
  }

  return {
    success: true,
    message: "Login successful"
  };
}

// Add loginHistory field to schema (update existing users)
db.users.updateMany(
  { loginHistory: { $exists: false } },
  { $set: { loginHistory: [] } }
);

// Test login tracking
loginUser("john.doe@example.com", "192.168.1.100", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)");
loginUser("john.doe@example.com", "192.168.1.101", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)");
loginUser("john.doe@example.com", "192.168.1.102", "Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X)");

// View login history
var user = db.users.findOne({ email: "john.doe@example.com" });
print("\n=== Login History for John Doe ===");
printjson(user.loginHistory);
```

### Testing Checklist

```javascript
// Complete test suite
function runTestSuite() {
  print("\n" + "=".repeat(50));
  print("Running Complete Test Suite");
  print("=".repeat(50));

  var tests = [];

  // Test 1: Insert 20+ test users
  print("\n[1/8] Inserting test users...");
  var userCount = 0;
  for (let i = 1; i <= 25; i++) {
    var result = registerUser({
      email: `testuser${i}@example.com`,
      password: `Password${i}!`,
      firstName: `Test`,
      lastName: `User${i}`,
      tags: i % 2 === 0 ? ["premium"] : ["basic"]
    });
    if (result.success) userCount++;
  }
  tests.push({ name: "User Registration", passed: userCount >= 20 });
  print(`✓ Registered ${userCount} users`);

  // Test 2: Email uniqueness
  print("\n[2/8] Testing email uniqueness...");
  var duplicateResult = registerUser({
    email: "testuser1@example.com",
    password: "Different",
    firstName: "Duplicate",
    lastName: "Test"
  });
  tests.push({ name: "Email Uniqueness", passed: !duplicateResult.success });
  print(duplicateResult.success ? "✗ Failed" : "✓ Passed");

  // Test 3: Query variations
  print("\n[3/8] Testing query variations...");
  var byEmail = findUserByEmail("testuser1@example.com");
  var byTag = findUsersByTag("premium");
  var recent = findRecentUsers(30);
  tests.push({
    name: "Query Variations",
    passed: byEmail !== null && byTag.length > 0 && recent.length > 0
  });
  print(`✓ Email query: ${byEmail ? "found" : "not found"}`);
  print(`✓ Tag query: ${byTag.length} users found`);
  print(`✓ Recent users: ${recent.length} found`);

  // Test 4: Update operations
  print("\n[4/8] Testing update operations...");
  var updateResult = updateUserProfile("testuser1@example.com", {
    bio: "Test bio"
  });
  tests.push({ name: "Update Operations", passed: updateResult.success });
  print(updateResult.success ? "✓ Passed" : "✗ Failed");

  // Test 5: Statistics accuracy
  print("\n[5/8] Testing statistics...");
  var stats = getUserStatistics();
  tests.push({
    name: "Statistics",
    passed: stats.totalUsers > 0 && stats.topTags.length > 0
  });
  print(`✓ Total users: ${stats.totalUsers}`);
  print(`✓ Top tags calculated: ${stats.topTags.length}`);

  // Test 6: Edge cases
  print("\n[6/8] Testing edge cases...");
  var edgeTests = [];

  // Empty email
  var emptyEmail = registerUser({
    email: "",
    password: "Test",
    firstName: "Test",
    lastName: "Test"
  });
  edgeTests.push(!emptyEmail.success);

  // Invalid email
  var invalidEmail = registerUser({
    email: "not-an-email",
    password: "Test",
    firstName: "Test",
    lastName: "Test"
  });
  edgeTests.push(!invalidEmail.success);

  // Missing required fields handled by validation

  tests.push({
    name: "Edge Cases",
    passed: edgeTests.every(t => t === true)
  });
  print(edgeTests.every(t => t === true) ? "✓ Passed" : "✗ Failed");

  // Test 7: Soft delete
  print("\n[7/8] Testing soft delete...");
  var deleteResult = softDeleteUser("testuser10@example.com", "testing");
  var deletedUser = db.users.findOne({ email: "testuser10@example.com" });
  tests.push({
    name: "Soft Delete",
    passed: deleteResult.success && deletedUser.isDeleted === true
  });
  print(deletedUser.isDeleted ? "✓ Passed" : "✗ Failed");

  // Test 8: Performance baseline
  print("\n[8/8] Performance baseline...");
  var start = new Date();
  for (let i = 0; i < 100; i++) {
    findUserByEmail(`testuser${i % 25 + 1}@example.com`);
  }
  var queryTime = new Date() - start;
  print(`✓ 100 queries: ${queryTime}ms (avg: ${(queryTime/100).toFixed(2)}ms)`);
  tests.push({ name: "Performance", passed: queryTime < 1000 });

  // Summary
  print("\n" + "=".repeat(50));
  print("Test Summary");
  print("=".repeat(50));
  tests.forEach(test => {
    print(`${test.passed ? "✓" : "✗"} ${test.name}`);
  });
  var passedCount = tests.filter(t => t.passed).length;
  print(`\nTotal: ${passedCount}/${tests.length} passed`);
  print("=".repeat(50));
}

// Run the complete test suite
runTestSuite();
```

### Performance Considerations

```javascript
// Index usage analysis
print("\n=== Index Usage Analysis ===");

// Check index usage
db.users.aggregate([
  { $indexStats: {} }
]).forEach(stat => {
  print(`Index: ${stat.name}`);
  print(`  Accesses: ${stat.accesses.ops}`);
  print(`  Since: ${stat.accesses.since}`);
});

// Explain plan for common queries
print("\n=== Query Plans ===");

// By email (should use index)
print("\n1. Find by email:");
db.users.find({ email: "testuser1@example.com" }).explain("executionStats");

// By tag (should use index)
print("\n2. Find by tag:");
db.users.find({ tags: "premium" }).explain("executionStats");

// By active status and date (compound index)
print("\n3. Find active users sorted by date:");
db.users.find({ isActive: true }).sort({ createdAt: -1 }).explain("executionStats");
```

---

## Bonus Exercise: Performance Baseline

### Solution

```javascript
use chapter01_exercises

// Create performance test collection
db.perfTest.drop();

print("=== Performance Baseline Test ===\n");

// Test 1: Single insert performance
print("[1/6] Single Insert Performance");
var singleInsertTimes = [];
for (let i = 0; i < 100; i++) {
  var start = new Date();
  db.perfTest.insertOne({
    index: i,
    data: "x".repeat(1000),
    timestamp: new Date()
  });
  var end = new Date();
  singleInsertTimes.push(end - start);
}
var avgSingleInsert = singleInsertTimes.reduce((a, b) => a + b, 0) / singleInsertTimes.length;
print(`Average single insert: ${avgSingleInsert.toFixed(2)}ms`);

// Test 2: Bulk insert (100 docs)
print("\n[2/6] Bulk Insert Performance (100 docs)");
var bulk100Data = Array.from({ length: 100 }, (_, i) => ({
  index: 1000 + i,
  data: "x".repeat(1000),
  timestamp: new Date()
}));
var start = new Date();
db.perfTest.insertMany(bulk100Data);
var bulk100Time = new Date() - start;
print(`Bulk 100: ${bulk100Time}ms (${(bulk100Time/100).toFixed(2)}ms per doc)`);

// Test 3: Bulk insert (1000 docs)
print("\n[3/6] Bulk Insert Performance (1000 docs)");
var bulk1000Data = Array.from({ length: 1000 }, (_, i) => ({
  index: 2000 + i,
  data: "x".repeat(1000),
  timestamp: new Date()
}));
var start = new Date();
db.perfTest.insertMany(bulk1000Data);
var bulk1000Time = new Date() - start;
print(`Bulk 1000: ${bulk1000Time}ms (${(bulk1000Time/1000).toFixed(2)}ms per doc)`);

// Total documents
var totalDocs = db.perfTest.countDocuments();
print(`\nTotal documents: ${totalDocs}`);

// Test 4: Find by _id
print("\n[4/6] Query by _id Performance");
var doc = db.perfTest.findOne();
var idQueryTimes = [];
for (let i = 0; i < 1000; i++) {
  var start = new Date();
  db.perfTest.findOne({ _id: doc._id });
  idQueryTimes.push(new Date() - start);
}
var avgIdQuery = idQueryTimes.reduce((a, b) => a + b, 0) / idQueryTimes.length;
print(`Average _id query: ${avgIdQuery.toFixed(3)}ms`);

// Test 5: Find by non-indexed field
print("\n[5/6] Query by Non-Indexed Field Performance");
var nonIndexedTimes = [];
for (let i = 0; i < 100; i++) {
  var start = new Date();
  db.perfTest.findOne({ index: Math.floor(Math.random() * totalDocs) });
  nonIndexedTimes.push(new Date() - start);
}
var avgNonIndexed = nonIndexedTimes.reduce((a, b) => a + b, 0) / nonIndexedTimes.length;
print(`Average non-indexed query: ${avgNonIndexed.toFixed(2)}ms`);

// Test 6: Sort operation
print("\n[6/6] Sort Operation Performance");
var start = new Date();
db.perfTest.find().sort({ index: 1 }).limit(100).toArray();
var sortTime = new Date() - start;
print(`Sort and limit 100: ${sortTime}ms`);

// Summary
print("\n" + "=".repeat(50));
print("Performance Baseline Summary");
print("=".repeat(50));
print(`Single Insert Avg:     ${avgSingleInsert.toFixed(2)}ms`);
print(`Bulk Insert (100):     ${bulk100Time}ms (${(bulk100Time/100).toFixed(2)}ms/doc)`);
print(`Bulk Insert (1000):    ${bulk1000Time}ms (${(bulk1000Time/1000).toFixed(2)}ms/doc)`);
print(`Query by _id:          ${avgIdQuery.toFixed(3)}ms`);
print(`Query non-indexed:     ${avgNonIndexed.toFixed(2)}ms`);
print(`Sort + Limit:          ${sortTime}ms`);
print("=".repeat(50));

// Speedup calculations
var bulk100Speedup = (avgSingleInsert * 100 / bulk100Time).toFixed(1);
var bulk1000Speedup = (avgSingleInsert * 1000 / bulk1000Time).toFixed(1);

print(`\nBulk insert speedup:`);
print(`  100 docs:  ${bulk100Speedup}x faster`);
print(`  1000 docs: ${bulk1000Speedup}x faster`);

// Index impact
print(`\nIndex impact:`);
print(`  Indexed query (_id) is ${(avgNonIndexed/avgIdQuery).toFixed(0)}x faster`);

// Save baseline
db.perfBaseline.insertOne({
  date: new Date(),
  chapter: 1,
  results: {
    singleInsert: avgSingleInsert,
    bulk100: bulk100Time,
    bulk1000: bulk1000Time,
    queryById: avgIdQuery,
    queryNonIndexed: avgNonIndexed,
    sort: sortTime
  },
  system: {
    version: db.version(),
    storageEngine: db.serverStatus().storageEngine.name
  }
});

print("\n✓ Baseline saved to perfBaseline collection");
```

---

## Summary

This comprehensive solution set demonstrates:

1. **Installation & Setup**: Multiple deployment options
2. **CAP Theorem**: Understanding trade-offs in distributed systems
3. **CRUD Operations**: Complete implementation of all operations
4. **Document vs Relational**: Practical comparison with trade-off analysis
5. **Tools**: mongosh, Compass, scripts, import/export
6. **Storage Engine**: WiredTiger deep dive with monitoring
7. **Collection Management**: All types including validation
8. **Architecture**: Internal workings, memory, journal, connections
9. **Real-World System**: Complete user management implementation
10. **Performance**: Baseline testing and optimization

### Key Takeaways

- MongoDB's document model offers flexibility and performance
- Indexing is crucial for query performance
- Understanding architecture helps with troubleshooting
- Schema design requires careful consideration of access patterns
- Tools ecosystem provides multiple interfaces for different needs
- Performance monitoring should be ongoing, not one-time

### Next Steps

1. Review each solution and understand the reasoning
2. Experiment with variations
3. Build upon the user management system
4. Proceed to Chapter 2 for advanced data modeling
5. Join MongoDB community and share learnings

---

**Remember**: Solutions may vary! If your approach achieves the same result, it's equally valid. The key is understanding *why* it works.

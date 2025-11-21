# Chapter 2: Document Model and Data Types

## Overview

MongoDB's document model is fundamentally different from the relational table-based approach. Documents in MongoDB are JSON-like structures stored as BSON (Binary JSON), offering flexibility, rich data types, and the ability to represent complex hierarchical relationships naturally. This chapter explores how MongoDB stores data, the various data types available, and best practices for designing effective document schemas.

Understanding the document model is critical to successful MongoDB application development. Unlike relational databases where data is normalized across multiple tables, MongoDB encourages denormalization and embedding related data within documents. This design philosophy impacts everything from query performance to application complexity.

## Learning Objectives

By the end of this chapter, you will be able to:

- Explain the differences between JSON and BSON and their implications
- Work with all MongoDB data types effectively
- Design document schemas following best practices
- Implement common relationship patterns (one-to-one, one-to-many, many-to-many)
- Make informed decisions about embedding vs referencing data
- Apply data modeling patterns to real-world scenarios

---

## 2.1 JSON and BSON Deep Dive

### JSON vs BSON: Differences and Advantages

**JSON (JavaScript Object Notation)** is a text-based data interchange format that's human-readable and language-independent. MongoDB uses JSON as the external representation of documents, but internally stores data in BSON.

**BSON (Binary JSON)** is a binary-encoded serialization of JSON-like documents. MongoDB chose BSON for several important reasons:

**Key Differences:**

| Aspect | JSON | BSON |
|--------|------|------|
| Format | Text-based | Binary-encoded |
| Size | Compact for simple data | Larger but includes metadata |
| Speed | Slower to parse | Faster to parse and traverse |
| Data Types | Limited (string, number, boolean, array, object, null) | Extended types (Date, Binary, ObjectId, etc.) |
| Traversability | Must parse sequentially | Can skip to specific fields |

**BSON Advantages:**

1. **Speed**: Binary format is faster to encode/decode than text parsing
2. **Rich Data Types**: Supports dates, binary data, integers of different sizes
3. **Traversability**: Includes length prefixes for faster navigation
4. **Space Efficiency**: Numbers stored in binary are more compact

**Example Comparison:**

```javascript
// JSON representation (what you write)
{
  "name": "Alice Johnson",
  "age": 30,
  "created": "2024-01-15T10:30:00Z"
}

// BSON storage (internal - simplified representation)
{
  "name": <String, length:13, value:"Alice Johnson">,
  "age": <Int32, value:30>,
  "created": <Date, value:1705317000000>
}
```

### BSON Data Types and Their Usage

BSON extends JSON with additional types crucial for database operations:

**Core BSON Types:**

```javascript
// Double (64-bit floating point)
{ price: 19.99 }

// String (UTF-8)
{ name: "MongoDB" }

// Object (embedded document)
{ address: { street: "123 Main St", city: "Boston" } }

// Array
{ tags: ["database", "nosql", "document"] }

// Binary data
{ profileImage: BinData(0, "base64encodeddata...") }

// ObjectId (12-byte unique identifier)
{ _id: ObjectId("507f1f77bcf86cd799439011") }

// Boolean
{ isActive: true }

// Date (UTC milliseconds since epoch)
{ createdAt: ISODate("2024-01-15T10:30:00Z") }

// Null
{ middleName: null }

// 32-bit integer
{ count: NumberInt(42) }

// 64-bit integer
{ population: NumberLong(7800000000) }

// Decimal128 (high precision)
{ accountBalance: NumberDecimal("12345.67") }

// Regular Expression
{ pattern: /^admin/i }

// JavaScript code
{ validate: function() { return this.age > 0; } }

// Timestamp (internal use, replication)
{ ts: Timestamp(1234567890, 1) }

// Min/Max keys (comparison)
{ min: MinKey(), max: MaxKey() }
```

### Binary Data Handling

MongoDB can store binary data directly using the BinData type:

```javascript
// Store a file as binary
db.files.insertOne({
  filename: "logo.png",
  contentType: "image/png",
  data: BinData(0, "iVBORw0KGgoAAAANSUhEUgA..."),
  uploadDate: new Date()
})

// Binary data subtypes
// 0x00: Generic binary
// 0x01: Function
// 0x02: Binary (old)
// 0x03: UUID (old)
// 0x04: UUID
// 0x05: MD5
// 0x80: User defined

// Store UUID
db.users.insertOne({
  userId: UUID("550e8400-e29b-41d4-a716-446655440000"),
  username: "alice"
})

// GridFS for large files (>16MB)
// GridFS splits files into chunks and stores them across two collections
const bucket = new GridFSBucket(db);
const uploadStream = bucket.openUploadStream("large_video.mp4");
fs.createReadStream("./video.mp4").pipe(uploadStream);
```

**Binary Data Best Practices:**

- Use BinData for small files (<16MB document limit)
- Use GridFS for files >16MB
- Consider storing large files in object storage (S3, Azure Blob) and storing URLs in MongoDB
- Always include metadata (filename, content type, size, upload date)

---

## 2.2 Document Structure Best Practices

### Schema Flexibility vs Schema Design

One of MongoDB's key features is flexible schema - collections don't enforce document structure. However, this doesn't mean you should skip schema design.

**Flexible Schema Benefits:**

```javascript
// Different documents in the same collection
db.products.insertMany([
  {
    // Physical product
    sku: "BOOK-001",
    type: "book",
    title: "MongoDB Guide",
    isbn: "978-1234567890",
    weight: 1.5,
    dimensions: { length: 9, width: 6, height: 1 }
  },
  {
    // Digital product
    sku: "EBOOK-001",
    type: "ebook",
    title: "MongoDB Guide",
    isbn: "978-1234567890",
    fileFormat: "PDF",
    fileSize: 5242880
  },
  {
    // Service product
    sku: "CONSULT-001",
    type: "service",
    title: "MongoDB Consultation",
    duration: 60,
    deliveryMethod: "video-call"
  }
])
```

**Schema Design Principles:**

1. **Design for your access patterns**: How you query data should drive your schema
2. **Keep documents together that are accessed together**: Embed related data
3. **Avoid unbounded arrays**: Arrays that grow indefinitely cause performance issues
4. **Consider document size limits**: 16MB maximum document size
5. **Plan for schema evolution**: Documents can evolve but plan for migrations

**Schema Validation (Optional but Recommended):**

```javascript
// Create collection with validation rules
db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["email", "name", "createdAt"],
      properties: {
        email: {
          bsonType: "string",
          pattern: "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$",
          description: "must be a valid email"
        },
        name: {
          bsonType: "string",
          minLength: 1,
          maxLength: 100,
          description: "must be a string between 1-100 characters"
        },
        age: {
          bsonType: "int",
          minimum: 0,
          maximum: 150,
          description: "must be an integer between 0 and 150"
        },
        createdAt: {
          bsonType: "date",
          description: "must be a date"
        }
      }
    }
  },
  validationLevel: "moderate", // strict or moderate
  validationAction: "error" // error or warn
})
```

### Embedding vs Referencing Strategies

The most important schema design decision is whether to embed related data or reference it.

**Embedding (Denormalization):**

```javascript
// User with embedded addresses
{
  _id: ObjectId("..."),
  name: "Alice Johnson",
  email: "alice@example.com",
  addresses: [
    {
      type: "home",
      street: "123 Main St",
      city: "Boston",
      state: "MA",
      zip: "02101"
    },
    {
      type: "work",
      street: "456 Tech Ave",
      city: "Cambridge",
      state: "MA",
      zip: "02139"
    }
  ]
}
```

**Embedding Advantages:**
- ✅ Better read performance (single query)
- ✅ Atomic updates (single document transaction)
- ✅ Data locality (related data together)

**Embedding Disadvantages:**
- ❌ Document size limits (16MB)
- ❌ Data duplication
- ❌ Difficult to query embedded data independently

**Referencing (Normalization):**

```javascript
// User document
{
  _id: ObjectId("507f1f77bcf86cd799439011"),
  name: "Alice Johnson",
  email: "alice@example.com"
}

// Address documents (separate collection)
{
  _id: ObjectId("507f1f77bcf86cd799439012"),
  userId: ObjectId("507f1f77bcf86cd799439011"),
  type: "home",
  street: "123 Main St",
  city: "Boston",
  state: "MA",
  zip: "02101"
}
```

**Referencing Advantages:**
- ✅ No duplication
- ✅ No document size limits
- ✅ Easy to query referenced data independently

**Referencing Disadvantages:**
- ❌ Multiple queries or $lookup (slower)
- ❌ No atomic updates across documents (requires transactions)

**Decision Matrix:**

| Use Embedding When | Use Referencing When |
|-------------------|---------------------|
| One-to-one or one-to-few | One-to-many or many-to-many |
| Data doesn't change often | Data changes frequently |
| Read performance is critical | Write performance is critical |
| Need atomic updates | Data accessed independently |
| Bounded data size | Unbounded data size |

### Document Size Limitations and Considerations

MongoDB has a 16MB maximum document size limit. This impacts schema design:

**Why 16MB?**
- Prevents excessive RAM usage
- Ensures reasonable network transfer times
- Encourages proper schema design
- Maintains index efficiency

**Handling Large Data:**

```javascript
// BAD: Unbounded array growth
{
  _id: ObjectId("..."),
  username: "popular_user",
  posts: [
    // Could grow to thousands or millions!
    { title: "Post 1", body: "..." },
    { title: "Post 2", body: "..." },
    // ... thousands more
  ]
}

// GOOD: Reference pattern
// User document
{
  _id: ObjectId("user123"),
  username: "popular_user",
  postCount: 5000
}

// Post documents (separate collection)
{
  _id: ObjectId("..."),
  userId: ObjectId("user123"),
  title: "Post 1",
  body: "...",
  createdAt: ISODate("2024-01-15")
}

// GOOD: Subset pattern (most recent N items)
{
  _id: ObjectId("user123"),
  username: "popular_user",
  postCount: 5000,
  recentPosts: [
    // Only last 10 posts embedded
    { title: "Latest Post", body: "...", createdAt: ISODate("2024-01-20") },
    { title: "Previous Post", body: "...", createdAt: ISODate("2024-01-19") }
  ]
}
```

**Document Size Monitoring:**

```javascript
// Check document size
Object.bsonsize(db.collection.findOne({ _id: ObjectId("...") }))

// Find large documents
db.collection.find({
  $where: "Object.bsonsize(this) > 1048576" // > 1MB
})
```

---

## 2.3 MongoDB Data Types in Detail

### Numeric Types

MongoDB supports multiple numeric types for different use cases:

```javascript
// Double (default for numbers)
db.products.insertOne({
  name: "Widget",
  price: 19.99, // 64-bit floating point
  weight: 0.5
})

// Int32 (32-bit integer: -2,147,483,648 to 2,147,483,647)
db.inventory.insertOne({
  item: "pencil",
  quantity: NumberInt(100),
  reorderLevel: NumberInt(25)
})

// Int64 (64-bit integer: -9,223,372,036,854,775,808 to 9,223,372,036,854,775,807)
db.statistics.insertOne({
  views: NumberLong(5000000000),
  timestamp: NumberLong(Date.now())
})

// Decimal128 (high precision, 34 decimal digits)
// CRITICAL for financial calculations
db.accounts.insertOne({
  accountNumber: "ACC-001",
  balance: NumberDecimal("12345.67"),
  interestRate: NumberDecimal("0.0325")
})

// Why Decimal128 matters
// WRONG - Floating point error
0.1 + 0.2 // = 0.30000000000000004

// RIGHT - Exact precision with Decimal128
NumberDecimal("0.1").add(NumberDecimal("0.2")) // = 0.3
```

**Numeric Type Selection Guide:**

- **Double**: General-purpose numbers, measurements, scientific data
- **Int32**: Counters, quantities, small integers
- **Int64**: Large counters, timestamps, big integers
- **Decimal128**: Financial data, currency, exact decimal calculations

### ObjectId: Generation and Structure

ObjectId is MongoDB's default unique identifier type:

```javascript
// ObjectId structure (12 bytes, 24 hex characters)
ObjectId("507f1f77bcf86cd799439011")
//        |-------||-|--|------|
//        timestamp|M|P|counter
//        (4 bytes) 5  3 (3 bytes)
//
// timestamp: Unix timestamp (4 bytes)
// machine id: Machine identifier (5 bytes) - deprecated in 4.0+
// process id: Process identifier (2 bytes)
// counter: Random value (3 bytes) - MongoDB 4.0+

// Creating ObjectIds
const id1 = new ObjectId() // Generate new
const id2 = ObjectId("507f1f77bcf86cd799439011") // From string
const id3 = ObjectId.createFromHexString("507f1f77bcf86cd799439011")

// Extract timestamp
const timestamp = ObjectId("507f1f77bcf86cd799439011").getTimestamp()
console.log(timestamp) // Returns Date object

// Compare ObjectIds
ObjectId("507f1f77bcf86cd799439011").equals(ObjectId("507f1f77bcf86cd799439011"))

// Use in queries
db.users.findOne({ _id: ObjectId("507f1f77bcf86cd799439011") })

// Sort by _id effectively sorts by creation time
db.posts.find().sort({ _id: 1 })
```

**ObjectId Best Practices:**

- Let MongoDB generate _id automatically
- Use ObjectId for foreign key references
- Don't rely on ObjectId for distributed uniqueness across clusters
- Extract creation timestamp when needed (no need for separate createdAt field)

### Date and Timestamp Types

MongoDB provides two temporal types:

```javascript
// Date (for application timestamps)
db.events.insertOne({
  name: "User Login",
  timestamp: new Date(), // Current time
  scheduledFor: ISODate("2024-12-31T23:59:59Z"), // Specific time
  createdAt: new Date("2024-01-15") // Parsed from string
})

// Date methods
const now = new Date()
const yesterday = new Date(now.getTime() - 86400000)
const tomorrow = new Date(now.getTime() + 86400000)

// Query by date range
db.orders.find({
  orderDate: {
    $gte: ISODate("2024-01-01"),
    $lt: ISODate("2024-02-01")
  }
})

// Timestamp (for internal MongoDB use - replication, sharding)
// Format: Timestamp(seconds, incrementing ordinal)
{ ts: Timestamp(1234567890, 1) }

// Typically only seen in oplog
db.oplog.rs.find().limit(1)
```

**Date Handling Best Practices:**

- Store dates in UTC always
- Use ISODate() for readability
- Include timezone information in application layer if needed
- For timezone-aware applications, store UTC in MongoDB and convert in application
- Consider storing date components separately for complex queries

### Arrays and Embedded Documents

Arrays and embedded documents are powerful features of the document model:

```javascript
// Simple arrays
{
  _id: ObjectId("..."),
  title: "MongoDB Guide",
  tags: ["database", "nosql", "mongodb", "tutorial"],
  ratings: [5, 4, 5, 4, 5]
}

// Array of embedded documents
{
  _id: ObjectId("..."),
  orderId: "ORD-001",
  customer: "Alice Johnson",
  items: [
    {
      sku: "WIDGET-001",
      name: "Blue Widget",
      quantity: 2,
      price: 19.99
    },
    {
      sku: "GADGET-005",
      name: "Red Gadget",
      quantity: 1,
      price: 29.99
    }
  ],
  total: 69.97
}

// Nested embedded documents
{
  _id: ObjectId("..."),
  name: "Alice Johnson",
  contact: {
    email: "alice@example.com",
    phone: {
      home: "555-1234",
      mobile: "555-5678"
    },
    address: {
      street: "123 Main St",
      city: "Boston",
      state: "MA",
      zip: "02101",
      coordinates: {
        lat: 42.3601,
        lng: -71.0589
      }
    }
  }
}

// Query array elements
db.products.find({ tags: "mongodb" }) // Has "mongodb" in array
db.products.find({ tags: { $all: ["mongodb", "tutorial"] } }) // Has both
db.products.find({ "tags.0": "database" }) // First element is "database"

// Query embedded documents
db.users.find({ "contact.email": "alice@example.com" })
db.users.find({ "contact.address.city": "Boston" })

// Query array of embedded documents
db.orders.find({ "items.sku": "WIDGET-001" })
db.orders.find({
  items: {
    $elemMatch: { sku: "WIDGET-001", quantity: { $gte: 2 } }
  }
})
```

**Array Limitations:**

- Avoid unbounded arrays (growth without limit)
- Large arrays impact document size (16MB limit)
- Updating arrays requires care to avoid performance issues
- Multikey indexes (on arrays) have different performance characteristics

### Binary Data and UUID Handling

```javascript
// UUID (Universally Unique Identifier)
// Standard UUID
db.users.insertOne({
  _id: UUID("550e8400-e29b-41d4-a716-446655440000"),
  username: "alice",
  email: "alice@example.com"
})

// Generate UUID in application
const { v4: uuidv4 } = require('uuid');
const userId = uuidv4();

// Binary data for files
db.images.insertOne({
  filename: "profile.jpg",
  contentType: "image/jpeg",
  size: 245760,
  data: BinData(0, binaryDataString),
  uploadDate: new Date(),
  metadata: {
    width: 800,
    height: 600,
    camera: "iPhone 12"
  }
})

// MD5 hash storage
db.files.insertOne({
  filename: "document.pdf",
  md5: BinData(5, "1B2M2Y8AsgTpgAmY7PhCfg=="),
  sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
})
```

---

## 2.4 Schema Design Patterns - Basics

### One-to-One Relationships

**Embedded Approach (Preferred):**

```javascript
// User with profile (always accessed together)
{
  _id: ObjectId("user1"),
  username: "alice",
  email: "alice@example.com",
  profile: {
    firstName: "Alice",
    lastName: "Johnson",
    bio: "MongoDB enthusiast",
    avatarUrl: "/avatars/alice.jpg",
    socialLinks: {
      twitter: "@alice",
      linkedin: "alice-johnson"
    }
  },
  settings: {
    theme: "dark",
    notifications: true,
    language: "en"
  }
}
```

**Referenced Approach (When data accessed independently):**

```javascript
// User document
{
  _id: ObjectId("user1"),
  username: "alice",
  email: "alice@example.com",
  profileId: ObjectId("profile1")
}

// Profile document (large, rarely accessed)
{
  _id: ObjectId("profile1"),
  userId: ObjectId("user1"),
  fullBio: "... 5000 words ...",
  publicationHistory: [...],
  detailedStatistics: {...}
}
```

### One-to-Many Relationships

**Embedded (One-to-Few):**

```javascript
// Blog post with comments (limited number)
{
  _id: ObjectId("post1"),
  title: "Introduction to MongoDB",
  content: "MongoDB is a document database...",
  author: "Alice Johnson",
  publishedDate: ISODate("2024-01-15"),
  comments: [
    {
      author: "Bob Smith",
      text: "Great article!",
      date: ISODate("2024-01-16")
    },
    {
      author: "Carol White",
      text: "Very helpful, thanks!",
      date: ISODate("2024-01-17")
    }
  ]
}
```

**Referenced: Child Referencing (One-to-Many):**

```javascript
// Product document
{
  _id: ObjectId("product1"),
  sku: "WIDGET-001",
  name: "Blue Widget",
  price: 19.99
}

// Review documents (potentially many)
{
  _id: ObjectId("review1"),
  productId: ObjectId("product1"),
  userId: ObjectId("user1"),
  rating: 5,
  text: "Excellent product!",
  date: ISODate("2024-01-15")
}

// Query: Get all reviews for a product
db.reviews.find({ productId: ObjectId("product1") })
```

**Referenced: Parent Referencing (Many-to-One):**

```javascript
// Log entry documents
{
  _id: ObjectId("log1"),
  userId: ObjectId("user1"),
  action: "login",
  timestamp: ISODate("2024-01-15T10:30:00Z"),
  ipAddress: "192.168.1.1"
}

// Query: Get all logs for a user
db.logs.find({ userId: ObjectId("user1") }).sort({ timestamp: -1 })
```

**Two-Way Referencing (Many-to-Many foundation):**

```javascript
// User document
{
  _id: ObjectId("user1"),
  username: "alice",
  taskIds: [
    ObjectId("task1"),
    ObjectId("task2"),
    ObjectId("task3")
  ]
}

// Task document
{
  _id: ObjectId("task1"),
  title: "Write documentation",
  assignedUserIds: [
    ObjectId("user1"),
    ObjectId("user2")
  ]
}
```

### Many-to-Many Relationships

**Embedded Array of References:**

```javascript
// Student document
{
  _id: ObjectId("student1"),
  name: "Alice Johnson",
  enrolledCourses: [
    ObjectId("course1"),
    ObjectId("course2"),
    ObjectId("course3")
  ]
}

// Course document
{
  _id: ObjectId("course1"),
  name: "MongoDB Fundamentals",
  code: "CS-101",
  enrolledStudents: [
    ObjectId("student1"),
    ObjectId("student2"),
    ObjectId("student3")
  ]
}

// Query: Get all courses for a student
const student = db.students.findOne({ _id: ObjectId("student1") })
db.courses.find({ _id: { $in: student.enrolledCourses } })
```

**Junction Collection (Complex Many-to-Many):**

```javascript
// User document
{
  _id: ObjectId("user1"),
  username: "alice",
  email: "alice@example.com"
}

// Book document
{
  _id: ObjectId("book1"),
  title: "MongoDB Guide",
  isbn: "978-1234567890"
}

// UserBooks junction collection (with additional metadata)
{
  _id: ObjectId("..."),
  userId: ObjectId("user1"),
  bookId: ObjectId("book1"),
  status: "reading",
  progress: 45, // percentage
  rating: 5,
  startedDate: ISODate("2024-01-10"),
  notes: "Excellent resource for beginners"
}

// Query: Get all books a user is reading
db.userBooks.find({
  userId: ObjectId("user1"),
  status: "reading"
})

// Query: Get all users reading a specific book
db.userBooks.find({ bookId: ObjectId("book1") })
```

### Polymorphic Pattern

Handle multiple entity types in a single collection:

```javascript
// E-commerce products (different types, different fields)
db.products.insertMany([
  {
    _id: ObjectId("..."),
    type: "book",
    sku: "BOOK-001",
    title: "MongoDB Guide",
    author: "Jane Smith",
    isbn: "978-1234567890",
    pages: 450,
    format: "hardcover"
  },
  {
    _id: ObjectId("..."),
    type: "electronics",
    sku: "ELEC-001",
    title: "Laptop Computer",
    brand: "TechCorp",
    model: "X1000",
    specs: {
      cpu: "Intel i7",
      ram: "16GB",
      storage: "512GB SSD"
    },
    warranty: 24 // months
  },
  {
    _id: ObjectId("..."),
    type: "clothing",
    sku: "CLTH-001",
    title: "Cotton T-Shirt",
    brand: "FashionCo",
    sizes: ["S", "M", "L", "XL"],
    colors: ["red", "blue", "green"],
    material: "100% cotton"
  }
])

// Query by type
db.products.find({ type: "electronics" })

// Create index with type for efficient queries
db.products.createIndex({ type: 1, sku: 1 })

// Polymorphic with discriminator field
{
  _id: ObjectId("..."),
  entityType: "individual_customer",
  name: "Alice Johnson",
  email: "alice@example.com",
  phone: "555-1234"
}

{
  _id: ObjectId("..."),
  entityType: "corporate_customer",
  companyName: "TechCorp Inc",
  taxId: "12-3456789",
  contactPerson: "Bob Smith",
  email: "bob@techcorp.com"
}
```

---

## 2.5 Data Modeling Exercise

Let's apply what we've learned to real-world scenarios:

### E-commerce Product Catalog

```javascript
// Category document (referenced)
{
  _id: ObjectId("cat1"),
  name: "Electronics",
  slug: "electronics",
  description: "Electronic devices and accessories",
  parentCategory: null,
  path: "/electronics"
}

// Product document
{
  _id: ObjectId("prod1"),
  sku: "LAPTOP-X1000",
  name: "TechCorp Laptop X1000",

  // Embedded category info (denormalized for performance)
  categoryId: ObjectId("cat1"),
  categoryName: "Electronics",
  categoryPath: "/electronics/computers/laptops",

  // Product details
  description: "High-performance laptop for professionals",
  price: NumberDecimal("1299.99"),
  compareAtPrice: NumberDecimal("1499.99"),
  currency: "USD",

  // Inventory
  inventory: {
    quantity: 150,
    warehouse: "WH-001",
    reorderLevel: 25,
    reorderQuantity: 50
  },

  // Specifications (polymorphic)
  specs: {
    brand: "TechCorp",
    model: "X1000",
    processor: "Intel i7-12700H",
    ram: "16GB DDR4",
    storage: "512GB NVMe SSD",
    display: "15.6\" FHD",
    graphics: "NVIDIA RTX 3050",
    weight: "1.8kg"
  },

  // Images
  images: [
    {
      url: "/images/products/laptop-x1000-front.jpg",
      alt: "Front view",
      isPrimary: true,
      order: 1
    },
    {
      url: "/images/products/laptop-x1000-side.jpg",
      alt: "Side view",
      isPrimary: false,
      order: 2
    }
  ],

  // Embedded recent reviews (subset pattern)
  reviewSummary: {
    averageRating: 4.5,
    totalReviews: 127,
    ratingDistribution: {
      5: 80,
      4: 30,
      3: 10,
      2: 5,
      1: 2
    }
  },

  recentReviews: [
    {
      userId: ObjectId("user1"),
      username: "Alice J.",
      rating: 5,
      title: "Excellent laptop!",
      comment: "Fast and reliable",
      date: ISODate("2024-01-18"),
      helpful: 15
    }
    // Only 3-5 most recent reviews embedded
  ],

  // Metadata
  tags: ["laptop", "gaming", "professional", "thin"],
  status: "active",
  createdAt: ISODate("2023-11-01"),
  updatedAt: ISODate("2024-01-15")
}

// Review document (separate collection for all reviews)
{
  _id: ObjectId("review1"),
  productId: ObjectId("prod1"),
  userId: ObjectId("user1"),
  username: "Alice J.",
  rating: 5,
  title: "Excellent laptop!",
  comment: "Fast and reliable. Perfect for development work.",
  helpful: 15,
  notHelpful: 1,
  verified: true,
  createdAt: ISODate("2024-01-18")
}
```

### Blog System with Posts and Comments

```javascript
// User document
{
  _id: ObjectId("user1"),
  username: "alice",
  email: "alice@example.com",
  profile: {
    displayName: "Alice Johnson",
    bio: "Tech writer and MongoDB enthusiast",
    avatarUrl: "/avatars/alice.jpg"
  },
  stats: {
    postCount: 45,
    followerCount: 1250
  },
  createdAt: ISODate("2023-06-01")
}

// Blog post document
{
  _id: ObjectId("post1"),

  // Author info (denormalized)
  authorId: ObjectId("user1"),
  authorUsername: "alice",
  authorDisplayName: "Alice Johnson",

  // Content
  title: "Getting Started with MongoDB",
  slug: "getting-started-with-mongodb",
  excerpt: "A comprehensive guide to MongoDB basics",
  content: "MongoDB is a powerful document database...",

  // Organization
  tags: ["mongodb", "database", "tutorial", "nosql"],
  categoryId: ObjectId("cat1"),
  categoryName: "Tutorials",

  // Status
  status: "published",
  publishedAt: ISODate("2024-01-15T10:00:00Z"),

  // Engagement metrics
  stats: {
    views: 5430,
    likes: 234,
    commentCount: 18,
    shares: 45
  },

  // Embedded comments (subset pattern - recent 10)
  recentComments: [
    {
      _id: ObjectId("comment1"),
      userId: ObjectId("user2"),
      username: "bob",
      displayName: "Bob Smith",
      text: "Great tutorial! Very helpful.",
      likes: 5,
      createdAt: ISODate("2024-01-16T14:30:00Z")
    },
    {
      _id: ObjectId("comment2"),
      userId: ObjectId("user3"),
      username: "carol",
      displayName: "Carol White",
      text: "Thanks for sharing!",
      likes: 3,
      createdAt: ISODate("2024-01-16T15:45:00Z")
    }
  ],

  // SEO
  seo: {
    metaTitle: "Getting Started with MongoDB - Complete Guide",
    metaDescription: "Learn MongoDB from scratch...",
    keywords: ["mongodb tutorial", "nosql database"]
  },

  createdAt: ISODate("2024-01-15T09:00:00Z"),
  updatedAt: ISODate("2024-01-15T10:00:00Z")
}

// Comment document (separate collection for all comments)
{
  _id: ObjectId("comment1"),
  postId: ObjectId("post1"),

  // Author
  userId: ObjectId("user2"),
  username: "bob",
  displayName: "Bob Smith",

  // Comment content
  text: "Great tutorial! Very helpful for beginners.",

  // Threading (for nested replies)
  parentCommentId: null, // null for top-level
  depth: 0,

  // Engagement
  likes: 5,

  // Metadata
  edited: false,
  createdAt: ISODate("2024-01-16T14:30:00Z"),
  updatedAt: ISODate("2024-01-16T14:30:00Z")
}

// Reply to comment (nested)
{
  _id: ObjectId("comment3"),
  postId: ObjectId("post1"),
  userId: ObjectId("user1"),
  username: "alice",
  displayName: "Alice Johnson",
  text: "Thank you! Glad it was helpful.",
  parentCommentId: ObjectId("comment1"),
  depth: 1,
  likes: 2,
  edited: false,
  createdAt: ISODate("2024-01-16T16:00:00Z"),
  updatedAt: ISODate("2024-01-16T16:00:00Z")
}
```

### User Profiles with Preferences

```javascript
{
  _id: ObjectId("user1"),

  // Basic info
  username: "alice",
  email: "alice@example.com",
  passwordHash: "$2b$10$...", // bcrypt hash

  // Profile
  profile: {
    firstName: "Alice",
    lastName: "Johnson",
    displayName: "Alice J.",
    bio: "Software developer and tech enthusiast",
    avatarUrl: "/avatars/alice.jpg",
    website: "https://alice.dev",
    location: {
      city: "Boston",
      state: "MA",
      country: "USA",
      coordinates: {
        type: "Point",
        coordinates: [-71.0589, 42.3601]
      }
    },
    dateOfBirth: ISODate("1990-05-15"),
    joinedDate: ISODate("2023-06-01")
  },

  // Preferences (embedded)
  preferences: {
    theme: "dark",
    language: "en",
    timezone: "America/New_York",

    notifications: {
      email: {
        enabled: true,
        frequency: "daily",
        types: ["mentions", "comments", "follows"]
      },
      push: {
        enabled: true,
        types: ["mentions", "messages"]
      },
      inApp: {
        enabled: true,
        types: ["all"]
      }
    },

    privacy: {
      profileVisibility: "public",
      showEmail: false,
      showLocation: true,
      allowMessages: "followers",
      allowComments: "everyone"
    },

    display: {
      postsPerPage: 20,
      compactMode: false,
      showAvatars: true
    }
  },

  // Social connections
  social: {
    followerCount: 1250,
    followingCount: 450,
    twitter: "@alice",
    linkedin: "alice-johnson",
    github: "alice"
  },

  // Activity summary
  stats: {
    postCount: 45,
    commentCount: 230,
    likesReceived: 3400,
    lastActiveAt: ISODate("2024-01-20T15:30:00Z")
  },

  // Security
  security: {
    twoFactorEnabled: true,
    twoFactorMethod: "totp",
    lastPasswordChange: ISODate("2024-01-01"),
    loginHistory: [
      {
        timestamp: ISODate("2024-01-20T15:30:00Z"),
        ipAddress: "192.168.1.1",
        userAgent: "Mozilla/5.0...",
        success: true
      }
      // Keep last 10 login attempts
    ]
  },

  // Roles and permissions
  roles: ["user", "contributor"],
  permissions: ["post.create", "comment.create"],

  // Account status
  status: "active",
  emailVerified: true,
  emailVerifiedAt: ISODate("2023-06-01T10:15:00Z"),

  // Timestamps
  createdAt: ISODate("2023-06-01T10:00:00Z"),
  updatedAt: ISODate("2024-01-20T15:30:00Z")
}
```

---

## Chapter 2 Summary

In this chapter, you've learned:

- **BSON vs JSON**: How MongoDB's binary format provides performance and type advantages
- **Data types**: MongoDB's rich type system including numeric types, ObjectId, dates, arrays, and embedded documents
- **Document structure**: Best practices for flexible yet well-designed schemas
- **Embedding vs referencing**: When to denormalize and when to normalize
- **Relationship patterns**: Implementing one-to-one, one-to-many, and many-to-many relationships
- **Real-world modeling**: Practical examples of e-commerce, blogging, and user profile schemas

### Key Takeaways

1. MongoDB stores documents in BSON format for performance and extended type support
2. Use Decimal128 for financial calculations to avoid floating-point errors
3. ObjectId automatically provides timestamps and uniqueness
4. Embed data that is accessed together; reference data that is accessed independently
5. Design schemas based on access patterns, not just data relationships
6. Document size is limited to 16MB - plan for unbounded growth
7. Polymorphic patterns allow different entity types in one collection
8. Denormalization (embedding) trades storage for query performance

---

## What's Next?

In Chapter 3, we'll master CRUD operations in depth, exploring create, read, update, and delete operations with all their options and nuances. You'll learn about write concerns, bulk operations, and advanced update operators.

---

## Review Questions

1. What are the key differences between JSON and BSON?
2. When should you use Decimal128 instead of Double?
3. What information is encoded in an ObjectId?
4. What is the maximum document size in MongoDB?
5. When should you embed data vs reference it?
6. How would you model a one-to-many relationship with potentially millions of related documents?
7. What is the purpose of the polymorphic pattern?
8. How can you prevent unbounded array growth?
9. What are the advantages of denormalization in MongoDB?
10. How would you model a many-to-many relationship with additional attributes?

---

## Hands-On Exercises

See the exercises directory for practical labs including:
- Working with different BSON data types
- Implementing embedding vs referencing patterns
- Building an e-commerce product schema
- Creating a blog system data model
- Handling polymorphic data
- Optimizing document structures for common queries

Continue to [Chapter 3: CRUD Operations Mastery](../chapter03/chapter03.md)

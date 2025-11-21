# Chapter 14: Advanced Schema Design Patterns

## Overview

Schema design patterns are proven solutions to common data modeling challenges in MongoDB. This chapter explores advanced patterns that address complex scenarios like polymorphic data, sparse attributes, outliers, hierarchical structures, and statistical approximations. Understanding and applying these patterns will help you design scalable, performant MongoDB schemas for sophisticated applications.

## Learning Objectives

By the end of this chapter, you will be able to:

- Implement polymorphic patterns for multiple entity types in a single collection
- Design attribute patterns for sparse and dynamic fields
- Handle outlier cases with hybrid embedding/referencing strategies
- Model hierarchical data using various tree patterns
- Apply approximation patterns for scalable analytics
- Choose the right pattern for specific use cases
- Combine multiple patterns for complex requirements
- Optimize pattern implementations for performance

## 14.1 Polymorphic Pattern Advanced

### Single Collection for Multiple Entity Types

Store different but related types in one collection with a discriminator field.

```javascript
// Product catalog with different product types
// All products share common fields but have type-specific attributes

// Electronics product
{
  _id: ObjectId("..."),
  type: "electronics",  // Discriminator field
  name: "MacBook Pro 16",
  price: 2499.99,
  brand: "Apple",
  category: "Laptops",

  // Electronics-specific fields
  specifications: {
    processor: "M3 Pro",
    ram: "32GB",
    storage: "1TB SSD",
    screenSize: 16.2,
    batteryLife: "22 hours"
  },
  warranty: {
    duration: 12,
    type: "manufacturer"
  }
}

// Clothing product
{
  _id: ObjectId("..."),
  type: "clothing",  // Same collection, different type
  name: "Cotton T-Shirt",
  price: 29.99,
  brand: "Nike",
  category: "Apparel",

  // Clothing-specific fields
  sizes: ["S", "M", "L", "XL"],
  colors: ["Black", "White", "Navy"],
  material: "100% Cotton",
  careInstructions: ["Machine wash cold", "Tumble dry low"]
}

// Book product
{
  _id: ObjectId("..."),
  type: "book",
  name: "The MongoDB Handbook",
  price: 49.99,
  category: "Books",

  // Book-specific fields
  author: "Jane Smith",
  isbn: "978-1234567890",
  publisher: "Tech Press",
  publicationDate: ISODate("2025-01-15"),
  pageCount: 450,
  format: "Hardcover"
}

// Benefits:
// 1. Single query to search across all products
// 2. Shared indexing strategies
// 3. Simplified application logic
// 4. Easy to add new product types
```

### Discriminator Fields

Use discriminator fields to identify entity types.

```javascript
// Payment methods polymorphic collection
db.paymentMethods.insertMany([
  {
    _id: ObjectId("..."),
    userId: "USER123",
    type: "credit_card",  // Discriminator
    isDefault: true,
    createdAt: ISODate("2025-01-01"),

    // Credit card specific
    cardNumber: "****1234",
    cardType: "Visa",
    expiryMonth: 12,
    expiryYear: 2028,
    billingAddress: {
      street: "123 Main St",
      city: "New York",
      state: "NY",
      zip: "10001"
    }
  },
  {
    _id: ObjectId("..."),
    userId: "USER123",
    type: "paypal",  // Different type
    isDefault: false,
    createdAt: ISODate("2025-02-01"),

    // PayPal specific
    email: "user@example.com",
    paypalId: "PAYPAL_USER_123"
  },
  {
    _id: ObjectId("..."),
    userId: "USER123",
    type: "bank_account",
    isDefault: false,
    createdAt: ISODate("2025-03-01"),

    // Bank account specific
    accountNumber: "****5678",
    routingNumber: "123456789",
    accountType: "checking",
    bankName: "Chase Bank"
  }
])

// Query all payment methods for user
db.paymentMethods.find({ userId: "USER123" })

// Query specific type
db.paymentMethods.find({
  userId: "USER123",
  type: "credit_card"
})

// Update type-specific field
db.paymentMethods.updateOne(
  {
    userId: "USER123",
    type: "credit_card",
    isDefault: true
  },
  {
    $set: {
      expiryMonth: 11,
      expiryYear: 2029
    }
  }
)
```

### Indexing Strategies for Polymorphic Data

Create efficient indexes for polymorphic collections.

```javascript
// Compound index with discriminator
db.products.createIndex({ type: 1, category: 1, price: 1 })

// Query optimization
db.products.find({
  type: "electronics",
  category: "Laptops",
  price: { $gte: 1000, $lte: 3000 }
})

// Type-specific indexes using partial indexes
db.products.createIndex(
  { "specifications.processor": 1, price: 1 },
  {
    partialFilterExpression: { type: "electronics" },
    name: "electronics_processor_price"
  }
)

db.products.createIndex(
  { author: 1, publicationDate: -1 },
  {
    partialFilterExpression: { type: "book" },
    name: "books_author_date"
  }
)

db.products.createIndex(
  { material: 1, "sizes": 1 },
  {
    partialFilterExpression: { type: "clothing" },
    name: "clothing_material_sizes"
  }
)

// Text index across all types
db.products.createIndex({
  name: "text",
  description: "text",
  "specifications.processor": "text",
  author: "text"
})

// Sparse index for optional fields
db.products.createIndex(
  { isbn: 1 },
  { sparse: true }  // Only books have ISBN
)
```

### Application-Level Type Handling

Implement type-specific logic in application code.

```javascript
// TypeScript example with discriminated unions
interface BaseProduct {
  _id: string
  type: string
  name: string
  price: number
  category: string
}

interface ElectronicsProduct extends BaseProduct {
  type: 'electronics'
  specifications: {
    processor: string
    ram: string
    storage: string
  }
  warranty: {
    duration: number
    type: string
  }
}

interface ClothingProduct extends BaseProduct {
  type: 'clothing'
  sizes: string[]
  colors: string[]
  material: string
}

interface BookProduct extends BaseProduct {
  type: 'book'
  author: string
  isbn: string
  pageCount: number
}

type Product = ElectronicsProduct | ClothingProduct | BookProduct

// Type-safe processing
function processProduct(product: Product) {
  switch (product.type) {
    case 'electronics':
      return {
        ...product,
        displaySpecs: `${product.specifications.processor}, ${product.specifications.ram}`
      }
    case 'clothing':
      return {
        ...product,
        availableSizes: product.sizes.join(', ')
      }
    case 'book':
      return {
        ...product,
        displayAuthor: `by ${product.author}`
      }
  }
}

// Aggregation with type-specific logic
db.products.aggregate([
  {
    $facet: {
      electronics: [
        { $match: { type: "electronics" } },
        {
          $project: {
            name: 1,
            price: 1,
            processor: "$specifications.processor"
          }
        }
      ],
      clothing: [
        { $match: { type: "clothing" } },
        {
          $project: {
            name: 1,
            price: 1,
            availableSizes: { $size: "$sizes" }
          }
        }
      ],
      books: [
        { $match: { type: "book" } },
        {
          $project: {
            name: 1,
            price: 1,
            author: 1
          }
        }
      ]
    }
  }
])
```

## 14.2 Attribute Pattern

### Handling Sparse Attributes

Efficiently model data with many optional or dynamic fields.

```javascript
// Problem: Product with varying attributes
// ❌ POOR: Many fields, mostly null
{
  _id: ObjectId("..."),
  name: "Product A",
  color: "Red",
  size: null,
  weight: null,
  voltage: null,
  wattage: null,
  // hundreds of mostly null fields...
}

// ✅ GOOD: Attribute pattern
{
  _id: ObjectId("..."),
  name: "Laptop Bag",
  price: 79.99,
  category: "Accessories",
  attributes: [
    { key: "color", value: "Black" },
    { key: "material", value: "Leather" },
    { key: "dimensions", value: "15.6 inch" },
    { key: "weight", value: "1.2 kg" }
  ]
}

{
  _id: ObjectId("..."),
  name: "USB Cable",
  price: 12.99,
  category: "Cables",
  attributes: [
    { key: "length", value: "2 meters" },
    { key: "connector_type", value: "USB-C to USB-C" },
    { key: "color", value: "White" },
    { key: "max_power", value: "100W" }
  ]
}

// Query by attribute
db.products.find({
  "attributes": {
    $elemMatch: {
      key: "color",
      value: "Black"
    }
  }
})

// Query multiple attributes
db.products.find({
  $and: [
    { "attributes.key": "material", "attributes.value": "Leather" },
    { "attributes.key": "color", "attributes.value": "Black" }
  ]
})
```

### Product Catalogs with Varying Attributes

Real-world product catalog implementation.

```javascript
// Enhanced attribute pattern with types
{
  _id: ObjectId("..."),
  sku: "LAP-001",
  name: "MacBook Pro 16",
  price: 2499.99,
  category: "Electronics",
  subcategory: "Laptops",

  // Core attributes (always present)
  brand: "Apple",
  inStock: true,

  // Variable attributes
  attributes: [
    {
      key: "processor",
      value: "M3 Pro",
      type: "string",
      searchable: true,
      displayOrder: 1
    },
    {
      key: "ram",
      value: 32,
      unit: "GB",
      type: "number",
      searchable: true,
      displayOrder: 2
    },
    {
      key: "storage",
      value: 1024,
      unit: "GB",
      type: "number",
      searchable: true,
      displayOrder: 3
    },
    {
      key: "screen_size",
      value: 16.2,
      unit: "inches",
      type: "number",
      searchable: true,
      displayOrder: 4
    },
    {
      key: "color",
      value: "Space Gray",
      type: "string",
      searchable: true,
      displayOrder: 5
    },
    {
      key: "release_year",
      value: 2024,
      type: "number",
      searchable: false,
      displayOrder: 6
    }
  ],

  // Metadata
  createdAt: ISODate("2025-01-01"),
  updatedAt: ISODate("2025-11-21")
}

// Faceted search aggregation
db.products.aggregate([
  {
    $match: {
      category: "Electronics",
      subcategory: "Laptops"
    }
  },
  { $unwind: "$attributes" },
  {
    $group: {
      _id: "$attributes.key",
      values: { $addToSet: "$attributes.value" },
      count: { $sum: 1 }
    }
  },
  {
    $project: {
      attribute: "$_id",
      uniqueValues: "$values",
      productsWithAttribute: "$count"
    }
  }
])

// Result: Available filter options
/*
[
  {
    attribute: "processor",
    uniqueValues: ["M3 Pro", "M3 Max", "Intel i9"],
    productsWithAttribute: 25
  },
  {
    attribute: "ram",
    uniqueValues: [16, 32, 64],
    productsWithAttribute: 25
  }
]
*/
```

### Query Optimization for Attributes

Create indexes for efficient attribute queries.

```javascript
// Multikey index on attributes array
db.products.createIndex({
  "attributes.key": 1,
  "attributes.value": 1
})

// Compound index with category
db.products.createIndex({
  category: 1,
  "attributes.key": 1,
  "attributes.value": 1
})

// Query using index
db.products.find({
  category: "Electronics",
  attributes: {
    $elemMatch: {
      key: "ram",
      value: { $gte: 32 }
    }
  }
})

// Text index for searchable attributes
db.products.createIndex({
  name: "text",
  "attributes.value": "text"
})

// Range queries on numeric attributes
db.products.aggregate([
  { $unwind: "$attributes" },
  {
    $match: {
      "attributes.key": "price",
      "attributes.type": "number",
      "attributes.value": { $gte: 1000, $lte: 2000 }
    }
  },
  {
    $group: {
      _id: "$_id",
      product: { $first: "$$ROOT" }
    }
  }
])

// Optimized multi-attribute search
db.products.find({
  $and: [
    {
      attributes: {
        $elemMatch: {
          key: "brand",
          value: "Apple"
        }
      }
    },
    {
      attributes: {
        $elemMatch: {
          key: "ram",
          value: { $gte: 16 }
        }
      }
    },
    {
      attributes: {
        $elemMatch: {
          key: "storage",
          value: { $gte: 512 }
        }
      }
    }
  ]
}).hint({ "attributes.key": 1, "attributes.value": 1 })
```

## 14.3 Outlier Pattern

### Handling Exceptional Cases

Deal with documents that don't fit the normal pattern.

```javascript
// Normal customer: moderate order count
{
  _id: "CUST_123",
  name: "John Doe",
  email: "john@example.com",

  // Embedded orders (typical case: < 100 orders)
  orders: [
    { orderId: "ORD_001", date: ISODate("2025-01-15"), total: 99.99 },
    { orderId: "ORD_002", date: ISODate("2025-02-20"), total: 149.99 },
    // ... ~50 orders
  ],

  orderCount: 52,
  totalSpent: 5000.00
}

// Outlier customer: thousands of orders
{
  _id: "CUST_ENTERPRISE_999",
  name: "Enterprise Corp",
  email: "purchasing@enterprise.com",

  // Too many orders to embed!
  // Use reference instead
  hasOverflowOrders: true,
  orderCount: 15000,
  totalSpent: 2500000.00,

  // Keep most recent orders embedded for quick access
  recentOrders: [
    { orderId: "ORD_15000", date: ISODate("2025-11-21"), total: 25000.00 },
    { orderId: "ORD_14999", date: ISODate("2025-11-20"), total: 18000.00 },
    { orderId: "ORD_14998", date: ISODate("2025-11-19"), total: 32000.00 }
    // Last 10 orders
  ]
}

// Overflow orders in separate collection
db.customerOrders.insertMany([
  { customerId: "CUST_ENTERPRISE_999", orderId: "ORD_001", date: ISODate("2020-01-01"), total: 5000 },
  { customerId: "CUST_ENTERPRISE_999", orderId: "ORD_002", date: ISODate("2020-01-05"), total: 7500 },
  // ... 14,990 more orders
])

// Application logic handles both cases
async function getCustomerOrders(customerId) {
  const customer = await db.customers.findOne({ _id: customerId })

  if (customer.hasOverflowOrders) {
    // Outlier: fetch from separate collection
    return await db.customerOrders
      .find({ customerId })
      .sort({ date: -1 })
      .toArray()
  } else {
    // Normal: return embedded orders
    return customer.orders
  }
}
```

### Overflow Documents

Implement overflow strategy for growing arrays.

```javascript
// Social media post with comments
// Normal post: few comments
{
  _id: ObjectId("..."),
  postId: "POST_123",
  author: "user123",
  content: "Check out this cool photo!",
  createdAt: ISODate("2025-11-21T10:00:00Z"),

  comments: [
    {
      commentId: "CMT_001",
      author: "user456",
      text: "Great photo!",
      timestamp: ISODate("2025-11-21T10:05:00Z")
    },
    {
      commentId: "CMT_002",
      author: "user789",
      text: "Love it!",
      timestamp: ISODate("2025-11-21T10:10:00Z")
    }
    // ~20 comments
  ],

  commentCount: 22,
  likesCount: 150
}

// Viral post: thousands of comments (outlier)
{
  _id: ObjectId("..."),
  postId: "POST_VIRAL_999",
  author: "celebrity",
  content: "Big announcement!",
  createdAt: ISODate("2025-11-20T12:00:00Z"),

  // Keep first N comments for display
  comments: [
    {
      commentId: "CMT_001",
      author: "fan1",
      text: "First!",
      timestamp: ISODate("2025-11-20T12:00:01Z")
    }
    // First 50 comments
  ],

  hasOverflowComments: true,
  commentCount: 25000,
  likesCount: 500000,

  // Pagination metadata
  commentPages: 250,  // 100 comments per page
  lastCommentPage: "POST_VIRAL_999_PAGE_250"
}

// Overflow comment pages
db.commentPages.insertMany([
  {
    _id: "POST_VIRAL_999_PAGE_001",
    postId: "POST_VIRAL_999",
    pageNumber: 1,
    comments: [
      // Comments 51-150
    ]
  },
  {
    _id: "POST_VIRAL_999_PAGE_002",
    postId: "POST_VIRAL_999",
    pageNumber: 2,
    comments: [
      // Comments 151-250
    ]
  }
  // ... 248 more pages
])

// Fetch comments with pagination
async function getComments(postId, page = 1, limit = 100) {
  const post = await db.posts.findOne({ postId })

  if (page === 1) {
    // First page from main document
    return post.comments
  } else if (post.hasOverflowComments) {
    // Subsequent pages from overflow
    const pageDoc = await db.commentPages.findOne({
      postId,
      pageNumber: page
    })
    return pageDoc ? pageDoc.comments : []
  }

  return []
}
```

### Hybrid Embedding/Referencing

Combine embedding and referencing based on size.

```javascript
// Dynamic threshold-based approach
const EMBED_THRESHOLD = 100

async function addOrder(customerId, orderData) {
  const customer = await db.customers.findOne({ _id: customerId })

  if (customer.orderCount < EMBED_THRESHOLD) {
    // Still below threshold, embed
    await db.customers.updateOne(
      { _id: customerId },
      {
        $push: { orders: orderData },
        $inc: { orderCount: 1 }
      }
    )
  } else if (customer.orderCount === EMBED_THRESHOLD) {
    // Hit threshold, migrate to references
    const session = client.startSession()

    await session.withTransaction(async () => {
      // Move existing orders to separate collection
      const ordersToMove = customer.orders.map(order => ({
        ...order,
        customerId
      }))

      await db.customerOrders.insertMany(ordersToMove, { session })

      // Update customer document
      await db.customers.updateOne(
        { _id: customerId },
        {
          $set: {
            hasOverflowOrders: true,
            recentOrders: customer.orders.slice(-10)
          },
          $unset: { orders: "" },
          $inc: { orderCount: 1 }
        },
        { session }
      )

      // Add new order
      await db.customerOrders.insertOne(
        { ...orderData, customerId },
        { session }
      )
    })
  } else {
    // Already using references
    await db.customerOrders.insertOne({ ...orderData, customerId })
    await db.customers.updateOne(
      { _id: customerId },
      {
        $inc: { orderCount: 1 },
        $push: {
          recentOrders: {
            $each: [orderData],
            $slice: -10  // Keep only last 10
          }
        }
      }
    )
  }
}
```

## 14.4 Tree Patterns

### Parent References

Each node stores reference to its parent.

```javascript
// Organization hierarchy with parent references
db.employees.insertMany([
  {
    _id: "EMP_001",
    name: "Alice CEO",
    title: "CEO",
    parentId: null  // Root node
  },
  {
    _id: "EMP_002",
    name: "Bob CTO",
    title: "CTO",
    parentId: "EMP_001"  // Reports to CEO
  },
  {
    _id: "EMP_003",
    name: "Charlie CFO",
    title: "CFO",
    parentId: "EMP_001"  // Reports to CEO
  },
  {
    _id: "EMP_004",
    name: "Dave Developer",
    title: "Senior Developer",
    parentId: "EMP_002"  // Reports to CTO
  },
  {
    _id: "EMP_005",
    name: "Eve Engineer",
    title: "Software Engineer",
    parentId: "EMP_002"  // Reports to CTO
  }
])

// Create index for parent lookups
db.employees.createIndex({ parentId: 1 })

// Find direct reports
db.employees.find({ parentId: "EMP_002" })
// Returns: Dave, Eve

// Find parent
db.employees.findOne({ _id: "EMP_004" })
  .then(emp => db.employees.findOne({ _id: emp.parentId }))
// Returns: Bob CTO

// Find path to root (recursive)
async function getPathToRoot(employeeId) {
  const path = []
  let currentId = employeeId

  while (currentId) {
    const emp = await db.employees.findOne({ _id: currentId })
    path.push(emp)
    currentId = emp.parentId
  }

  return path.reverse()
}

// Usage
await getPathToRoot("EMP_005")
// Returns: [Alice CEO, Bob CTO, Eve Engineer]
```

### Child References

Each node stores references to its children.

```javascript
// Category hierarchy with child references
db.categories.insertMany([
  {
    _id: "CAT_001",
    name: "Electronics",
    children: ["CAT_002", "CAT_003", "CAT_004"]
  },
  {
    _id: "CAT_002",
    name: "Computers",
    parentId: "CAT_001",
    children: ["CAT_005", "CAT_006"]
  },
  {
    _id: "CAT_003",
    name: "Mobile Devices",
    parentId: "CAT_001",
    children: ["CAT_007", "CAT_008"]
  },
  {
    _id: "CAT_004",
    name: "Audio",
    parentId: "CAT_001",
    children: []
  },
  {
    _id: "CAT_005",
    name: "Laptops",
    parentId: "CAT_002",
    children: []
  },
  {
    _id: "CAT_006",
    name: "Desktops",
    parentId: "CAT_002",
    children: []
  }
])

// Find all children
db.categories.findOne({ _id: "CAT_001" })
  .then(cat => db.categories.find({ _id: { $in: cat.children } }))

// Find all descendants (recursive)
async function getAllDescendants(categoryId) {
  const descendants = []
  const queue = [categoryId]

  while (queue.length > 0) {
    const currentId = queue.shift()
    const category = await db.categories.findOne({ _id: currentId })

    if (category.children.length > 0) {
      descendants.push(...category.children)
      queue.push(...category.children)
    }
  }

  return descendants
}

// Add child
db.categories.updateOne(
  { _id: "CAT_002" },
  { $push: { children: "CAT_009" } }
)

db.categories.insertOne({
  _id: "CAT_009",
  name: "Tablets",
  parentId: "CAT_002",
  children: []
})
```

### Array of Ancestors

Store all ancestors in an array for efficient queries.

```javascript
// Category hierarchy with ancestor array
db.categories.insertMany([
  {
    _id: "CAT_001",
    name: "Electronics",
    ancestors: [],  // Root has no ancestors
    parent: null
  },
  {
    _id: "CAT_002",
    name: "Computers",
    ancestors: ["CAT_001"],  // Path from root
    parent: "CAT_001"
  },
  {
    _id: "CAT_005",
    name: "Laptops",
    ancestors: ["CAT_001", "CAT_002"],  // Full ancestry
    parent: "CAT_002"
  },
  {
    _id: "CAT_010",
    name: "Gaming Laptops",
    ancestors: ["CAT_001", "CAT_002", "CAT_005"],
    parent: "CAT_005"
  }
])

// Create index for ancestor queries
db.categories.createIndex({ ancestors: 1 })

// Find all descendants of Electronics
db.categories.find({ ancestors: "CAT_001" })
// Returns: Computers, Laptops, Gaming Laptops

// Find immediate children
db.categories.find({ parent: "CAT_002" })

// Find depth in hierarchy
db.categories.aggregate([
  {
    $project: {
      name: 1,
      depth: { $size: "$ancestors" }
    }
  },
  { $sort: { depth: 1 } }
])

// Find categories at specific level
db.categories.find({
  $expr: { $eq: [{ $size: "$ancestors" }, 2] }
})
// Returns all categories at level 3

// Get breadcrumb trail
async function getBreadcrumb(categoryId) {
  const category = await db.categories.findOne({ _id: categoryId })
  const ancestorIds = [...category.ancestors, categoryId]

  return await db.categories
    .find({ _id: { $in: ancestorIds } })
    .sort({ "ancestors": 1 })  // Order by depth
    .toArray()
}

await getBreadcrumb("CAT_010")
// Returns: [Electronics, Computers, Laptops, Gaming Laptops]
```

### Materialized Paths

Store the full path as a string.

```javascript
// File system hierarchy with materialized paths
db.files.insertMany([
  {
    _id: ObjectId("..."),
    name: "root",
    path: "/",
    type: "folder"
  },
  {
    _id: ObjectId("..."),
    name: "home",
    path: "/home/",
    type: "folder"
  },
  {
    _id: ObjectId("..."),
    name: "user",
    path: "/home/user/",
    type: "folder"
  },
  {
    _id: ObjectId("..."),
    name: "documents",
    path: "/home/user/documents/",
    type: "folder"
  },
  {
    _id: ObjectId("..."),
    name: "report.pdf",
    path: "/home/user/documents/report.pdf",
    type: "file",
    size: 1024000
  }
])

// Create index for path queries
db.files.createIndex({ path: 1 })

// Find all files/folders under a path
db.files.find({
  path: { $regex: "^/home/user/" }
})

// Find immediate children
db.files.find({
  path: { $regex: "^/home/user/[^/]+/?$" }
})

// Move a file/folder
db.files.updateMany(
  { path: { $regex: "^/home/user/documents/" } },
  [{
    $set: {
      path: {
        $concat: [
          "/home/user/archive/",
          { $substr: ["$path", 19, -1] }  // Remove old prefix
        ]
      }
    }
  }]
)

// Get depth of path
db.files.aggregate([
  {
    $project: {
      name: 1,
      path: 1,
      depth: {
        $size: {
          $split: [
            { $trim: { input: "$path", chars: "/" } },
            "/"
          ]
        }
      }
    }
  }
])
```

### Nested Sets

Use left and right values for efficient subtree queries.

```javascript
// Category hierarchy with nested sets
db.categories.insertMany([
  {
    _id: "CAT_001",
    name: "Electronics",
    left: 1,
    right: 20
  },
  {
    _id: "CAT_002",
    name: "Computers",
    left: 2,
    right: 11
  },
  {
    _id: "CAT_005",
    name: "Laptops",
    left: 3,
    right: 6
  },
  {
    _id: "CAT_010",
    name: "Gaming Laptops",
    left: 4,
    right: 5
  },
  {
    _id: "CAT_006",
    name: "Desktops",
    left: 7,
    right: 10
  },
  {
    _id: "CAT_003",
    name: "Mobile Devices",
    left: 12,
    right: 19
  }
])

// Create compound index
db.categories.createIndex({ left: 1, right: 1 })

// Find all descendants (single query!)
const parent = await db.categories.findOne({ _id: "CAT_002" })
db.categories.find({
  left: { $gt: parent.left },
  right: { $lt: parent.right }
})
// Returns: Laptops, Gaming Laptops, Desktops

// Find all ancestors
const node = await db.categories.findOne({ _id: "CAT_010" })
db.categories.find({
  left: { $lt: node.left },
  right: { $gt: node.right }
})
// Returns: Electronics, Computers, Laptops

// Check if node is leaf
const category = await db.categories.findOne({ _id: "CAT_010" })
const isLeaf = (category.right - category.left) === 1
// true for Gaming Laptops

// Count descendants
const descendants = (category.right - category.left - 1) / 2
```

## 14.5 Approximation Pattern

### Statistical Approximations

Trade precision for scalability.

```javascript
// Page view counter with approximation
// ❌ POOR: Exact counter (high write load)
{
  _id: "PAGE_001",
  url: "/products/laptop",
  viewCount: 1523849  // Updated on every view!
}

// ✅ GOOD: Approximate counter
{
  _id: "PAGE_001",
  url: "/products/laptop",

  // Approximate count (updated periodically)
  approximateViews: 1520000,
  lastApproximation: ISODate("2025-11-21T10:00:00Z"),

  // Exact count for recent period
  recentViews: 3849,
  recentViewsStart: ISODate("2025-11-21T10:00:00Z"),

  // Historical snapshots
  snapshots: [
    { date: ISODate("2025-11-20"), views: 1500000 },
    { date: ISODate("2025-11-19"), views: 1480000 }
  ]
}

// Update logic
async function recordPageView(pageId) {
  await db.pages.updateOne(
    { _id: pageId },
    { $inc: { recentViews: 1 } }
  )
}

// Periodic approximation job (runs every hour)
async function approximateCounts() {
  const pages = await db.pages.find({}).toArray()

  for (const page of pages) {
    const totalViews = page.approximateViews + page.recentViews

    await db.pages.updateOne(
      { _id: page._id },
      {
        $set: {
          approximateViews: totalViews,
          recentViews: 0,
          lastApproximation: new Date()
        },
        $push: {
          snapshots: {
            $each: [{ date: new Date(), views: totalViews }],
            $slice: -30  // Keep last 30 days
          }
        }
      }
    )
  }
}

// Query current count (approximate)
function getViewCount(page) {
  return page.approximateViews + page.recentViews
}
```

### Reducing Precision for Scale

Round values to reduce unique value count.

```javascript
// User location tracking
// ❌ POOR: Exact coordinates (too many unique values)
{
  userId: "USER_123",
  lastLocation: {
    lat: 40.7589218,
    lon: -73.9851846
  }
}

// ✅ GOOD: Rounded coordinates (better indexing)
{
  userId: "USER_123",
  lastLocation: {
    lat: 40.76,  // Rounded to 2 decimal places (~1.1km precision)
    lon: -73.99
  },
  preciseLocation: {  // Optional: keep exact if needed
    lat: 40.7589218,
    lon: -73.9851846
  }
}

// Geohash approximation
{
  userId: "USER_123",
  locationHash: "dr5ru7",  // Geohash (~610m precision)
  preciseLocation: {
    lat: 40.7589218,
    lon: -73.9851846
  }
}

// Create index on approximation
db.users.createIndex({ locationHash: 1 })

// Find nearby users (fast)
db.users.find({
  locationHash: { $in: ["dr5ru7", "dr5ru6", "dr5ru4"] }  // Adjacent geohashes
})
```

### Counter Approximations

Implement probabilistic counting for high-volume metrics.

```javascript
// Social media likes counter
// Threshold-based precision
{
  _id: "POST_001",
  content: "Check out my photo!",

  // Exact count for lower values
  likesExact: 150,

  // Approximate for higher values
  likesApproximate: null,

  // Threshold for switching to approximation
  approximationThreshold: 1000
}

{
  _id: "POST_VIRAL",
  content: "Viral content!",

  // No longer exact
  likesExact: null,

  // Approximate count (updated in batches)
  likesApproximate: 125000,

  // Pending likes buffer
  pendingLikes: 347,

  lastAggregation: ISODate("2025-11-21T10:55:00Z")
}

// Like handler
async function addLike(postId, userId) {
  const post = await db.posts.findOne({ _id: postId })

  if (post.likesExact !== null && post.likesExact < 1000) {
    // Still using exact count
    await db.posts.updateOne(
      { _id: postId },
      { $inc: { likesExact: 1 } }
    )
  } else if (post.likesExact === 1000) {
    // Switch to approximation
    await db.posts.updateOne(
      { _id: postId },
      {
        $set: {
          likesApproximate: 1000,
          likesExact: null,
          pendingLikes: 1
        }
      }
    )
  } else {
    // Increment pending
    await db.posts.updateOne(
      { _id: postId },
      { $inc: { pendingLikes: 1 } }
    )
  }

  // Store individual like
  await db.likes.insertOne({
    postId,
    userId,
    timestamp: new Date()
  })
}

// Periodic aggregation (every 5 minutes for viral posts)
async function aggregatePendingLikes() {
  const viralPosts = await db.posts.find({
    likesApproximate: { $exists: true },
    pendingLikes: { $gt: 0 }
  }).toArray()

  for (const post of viralPosts) {
    await db.posts.updateOne(
      { _id: post._id },
      {
        $inc: { likesApproximate: post.pendingLikes },
        $set: { pendingLikes: 0, lastAggregation: new Date() }
      }
    )
  }
}

// Display likes (handles both exact and approximate)
function displayLikeCount(post) {
  if (post.likesExact !== null) {
    return post.likesExact.toString()
  } else {
    const total = post.likesApproximate + post.pendingLikes

    // Format large numbers
    if (total >= 1000000) {
      return `${(total / 1000000).toFixed(1)}M`
    } else if (total >= 1000) {
      return `${(total / 1000).toFixed(1)}K`
    }
    return total.toString()
  }
}
```

### Use Cases in Analytics

Apply approximation for large-scale analytics.

```javascript
// Daily active users (DAU) approximation using HyperLogLog concept
{
  _id: "DAU_2025-11-21",
  date: ISODate("2025-11-21"),

  // Approximate unique users
  approximateDAU: 1250000,

  // Bitmap/bloom filter representation (simplified)
  userBuckets: {
    bucket0: 15234,
    bucket1: 14892,
    // ... 256 buckets for HyperLogLog
  },

  // Sample of actual users (for verification)
  userSample: ["USER_1", "USER_42", "USER_999"]  // Random 0.1% sample
}

// Record user activity
async function recordActivity(userId, date) {
  const hash = hashUserId(userId)
  const bucket = hash % 256
  const bucketValue = Math.floor(hash / 256)

  await db.dailyStats.updateOne(
    { _id: `DAU_${date}` },
    {
      $max: { [`userBuckets.bucket${bucket}`]: bucketValue },
      $setOnInsert: { date: new Date(date) }
    },
    { upsert: true }
  )

  // Random sampling
  if (Math.random() < 0.001) {  // 0.1% sample
    await db.dailyStats.updateOne(
      { _id: `DAU_${date}` },
      { $addToSet: { userSample: userId } }
    )
  }
}

// Calculate approximate DAU
function estimateDAU(stats) {
  const bucketCount = Object.keys(stats.userBuckets).length
  const sum = Object.values(stats.userBuckets).reduce((a, b) => a + b, 0)
  const avg = sum / bucketCount

  // HyperLogLog estimation formula (simplified)
  return Math.round(bucketCount * Math.pow(2, avg))
}
```

## Real-World Use Cases

### E-Commerce Product Catalog

```javascript
// Combine multiple patterns
{
  _id: ObjectId("..."),
  sku: "PROD-12345",

  // Core fields
  name: "Wireless Headphones",
  price: 199.99,
  brand: "AudioTech",

  // Polymorphic pattern
  type: "electronics",
  category: "Audio",
  subcategory: "Headphones",

  // Attribute pattern for varying specs
  attributes: [
    { key: "color", value: "Black", type: "string" },
    { key: "battery_life", value: 30, unit: "hours", type: "number" },
    { key: "bluetooth_version", value: "5.2", type: "string" },
    { key: "noise_cancellation", value: true, type: "boolean" }
  ],

  // Approximation pattern for metrics
  views: {
    approximate: 125000,
    pending: 247,
    lastUpdate: ISODate("2025-11-21T10:55:00Z")
  },

  // Outlier pattern for reviews
  reviewCount: 5847,
  hasOverflowReviews: true,
  recentReviews: [
    // Last 10 reviews embedded
  ],

  // Tree pattern for categories
  categoryPath: "/Electronics/Audio/Headphones/",
  categoryAncestors: ["Electronics", "Audio", "Headphones"]
}
```

## Chapter Summary

Advanced schema design patterns provide proven solutions to complex modeling challenges:

1. **Polymorphic Pattern**: Store related but different entity types in one collection with discriminator fields.

2. **Attribute Pattern**: Handle sparse or dynamic attributes efficiently using key-value arrays.

3. **Outlier Pattern**: Use hybrid embedding/referencing to handle exceptional cases that don't fit the normal pattern.

4. **Tree Patterns**: Model hierarchical data using parent references, child references, ancestor arrays, materialized paths, or nested sets.

5. **Approximation Pattern**: Trade precision for scalability using statistical approximations and probabilistic counting.

Choosing and combining the right patterns depends on your specific access patterns, data characteristics, and scale requirements.

## Review Questions

1. **What is a discriminator field in the polymorphic pattern?**
   - A field that identifies the type of entity in a multi-type collection

2. **When should you use the attribute pattern?**
   - When dealing with sparse or dynamic fields that vary significantly between documents

3. **What is the outlier pattern used for?**
   - Handling exceptional cases where some documents don't fit the normal embedding/referencing strategy

4. **What are the five main tree patterns?**
   - Parent references, child references, array of ancestors, materialized paths, nested sets

5. **What is the main advantage of materialized paths?**
   - Efficient substring queries for finding all descendants or ancestors

6. **What does the approximation pattern trade for scalability?**
   - Precision for reduced write load and better performance

7. **When should you use nested sets pattern?**
   - When you need efficient subtree queries and the tree structure is relatively stable

8. **How does the attribute pattern help with indexing?**
   - Creates multikey index on key-value pairs enabling queries on dynamic attributes

9. **What triggers switching from exact to approximate counting?**
   - A predefined threshold based on volume and performance requirements

10. **Can you combine multiple patterns in one collection?**
    - Yes, combining patterns is common for complex real-world requirements

## Hands-On Exercises

1. Design a polymorphic product catalog with 3+ product types
2. Implement the attribute pattern for a customizable form system
3. Build an outlier-handling system for social media posts
4. Model an organizational hierarchy using array of ancestors
5. Create a file system using materialized paths
6. Implement approximate counters for page views
7. Design a category tree with nested sets
8. Build a multi-pattern e-commerce schema

# Chapter 6: Aggregation Framework

## Overview

The MongoDB Aggregation Framework is one of the most powerful tools for data processing and analysis within MongoDB. It provides a flexible pipeline-based approach to transforming and analyzing data, similar to SQL's GROUP BY operations but far more versatile. This chapter explores the aggregation pipeline in depth, from fundamental concepts to advanced optimization techniques.

The aggregation framework allows you to process data records and return computed results. It's designed to efficiently handle large datasets and complex transformations, making it essential for analytics, reporting, and data transformation tasks.

## Learning Objectives

By the end of this chapter, you will be able to:

- Understand the aggregation pipeline architecture and how data flows through stages
- Master essential pipeline stages including $match, $group, $project, and $sort
- Implement advanced stages like $lookup, $facet, and $graphLookup for complex operations
- Use aggregation operators for arithmetic, string, date, and array manipulations
- Optimize aggregation pipelines for performance and scalability
- Design efficient aggregations for real-world analytics scenarios
- Understand memory management and limitations in aggregation operations

## 6.1 Aggregation Pipeline Concepts

### Pipeline Architecture and Stages

The aggregation pipeline processes documents in stages, where each stage transforms the documents as they pass through. Think of it as an assembly line where documents flow through multiple transformation stations.

```javascript
// Basic pipeline structure
db.collection.aggregate([
  { $stage1: { /* stage 1 operations */ } },
  { $stage2: { /* stage 2 operations */ } },
  { $stage3: { /* stage 3 operations */ } }
]);
```

**Key Characteristics:**
- Stages execute sequentially
- Output of one stage becomes input for the next
- Some stages can appear multiple times in a pipeline
- Order matters significantly for performance

### Document Flow Through Pipeline

Let's visualize how documents transform through a pipeline with a practical example:

```javascript
// Sample collection: sales
db.sales.insertMany([
  { product: "laptop", quantity: 2, price: 1200, date: new Date("2024-01-15") },
  { product: "mouse", quantity: 5, price: 25, date: new Date("2024-01-15") },
  { product: "laptop", quantity: 1, price: 1200, date: new Date("2024-01-16") },
  { product: "keyboard", quantity: 3, price: 75, date: new Date("2024-01-16") }
]);

// Aggregation pipeline to calculate total revenue by product
db.sales.aggregate([
  // Stage 1: Add a computed field for total
  {
    $addFields: {
      totalAmount: { $multiply: ["$quantity", "$price"] }
    }
  },
  // Stage 2: Group by product
  {
    $group: {
      _id: "$product",
      totalRevenue: { $sum: "$totalAmount" },
      totalQuantity: { $sum: "$quantity" }
    }
  },
  // Stage 3: Sort by revenue descending
  {
    $sort: { totalRevenue: -1 }
  },
  // Stage 4: Reshape the output
  {
    $project: {
      _id: 0,
      product: "$_id",
      totalRevenue: 1,
      totalQuantity: 1,
      averagePrice: { $divide: ["$totalRevenue", "$totalQuantity"] }
    }
  }
]);

/* Output:
[
  { product: "laptop", totalRevenue: 3600, totalQuantity: 3, averagePrice: 1200 },
  { product: "keyboard", totalRevenue: 225, totalQuantity: 3, averagePrice: 75 },
  { product: "mouse", totalRevenue: 125, totalQuantity: 5, averagePrice: 25 }
]
*/
```

### Memory Usage and Limitations

Aggregation pipelines have important memory constraints:

**Default Limits:**
- Each stage is limited to 100MB of RAM
- Pipelines that exceed this limit will fail unless `allowDiskUse` is enabled

```javascript
// Enable disk usage for large datasets
db.largeCollection.aggregate(
  [
    { $group: { _id: "$category", count: { $sum: 1 } } }
  ],
  { allowDiskUse: true }
);
```

**Performance Considerations:**
- Disk operations are significantly slower than in-memory processing
- Use `allowDiskUse` only when necessary
- Optimize pipelines to reduce memory footprint

### $match Early, $project Late Principle

One of the most important optimization principles:

```javascript
// ❌ BAD: Project first, then filter
db.orders.aggregate([
  {
    $project: {
      customer: 1,
      orderDate: 1,
      totalAmount: 1,
      items: 1
    }
  },
  {
    $match: {
      totalAmount: { $gt: 1000 },
      orderDate: { $gte: new Date("2024-01-01") }
    }
  }
]);

// ✅ GOOD: Filter first, then project
db.orders.aggregate([
  {
    $match: {
      totalAmount: { $gt: 1000 },
      orderDate: { $gte: new Date("2024-01-01") }
    }
  },
  {
    $project: {
      customer: 1,
      orderDate: 1,
      totalAmount: 1,
      items: 1
    }
  }
]);
```

**Why This Matters:**
- $match early reduces documents flowing through pipeline
- Can leverage indexes when placed first
- Reduces memory consumption
- Improves overall pipeline performance

## 6.2 Essential Pipeline Stages

### $match: Filtering Documents

The `$match` stage filters documents, similar to the `find()` query syntax.

```javascript
// Filter orders from 2024 with high value
db.orders.aggregate([
  {
    $match: {
      orderDate: {
        $gte: new Date("2024-01-01"),
        $lt: new Date("2025-01-01")
      },
      totalAmount: { $gt: 500 },
      status: { $in: ["completed", "shipped"] }
    }
  }
]);

// Complex matching with $expr
db.products.aggregate([
  {
    $match: {
      $expr: {
        $gt: ["$price", { $multiply: ["$cost", 1.5] }]
      }
    }
  }
]);
```

**Best Practices:**
- Place `$match` as early as possible
- Use indexes by matching on indexed fields
- Combine multiple conditions efficiently

### $project: Reshaping Documents

The `$project` stage reshapes documents by including, excluding, or computing fields.

```javascript
// Include and exclude fields
db.users.aggregate([
  {
    $project: {
      _id: 0,                    // Exclude _id
      username: 1,                // Include username
      email: 1,                   // Include email
      fullName: {                 // Computed field
        $concat: ["$firstName", " ", "$lastName"]
      },
      accountAge: {              // Date calculation
        $divide: [
          { $subtract: [new Date(), "$createdAt"] },
          1000 * 60 * 60 * 24 * 365
        ]
      }
    }
  }
]);

// Nested field projection
db.orders.aggregate([
  {
    $project: {
      orderId: "$_id",
      customer: "$customer.name",
      shippingCity: "$shipping.address.city",
      itemCount: { $size: "$items" }
    }
  }
]);
```

### $group: Aggregating Data

The `$group` stage groups documents by a specified expression and applies accumulator expressions.

```javascript
// Basic grouping with sum and average
db.sales.aggregate([
  {
    $group: {
      _id: "$product",
      totalSales: { $sum: "$quantity" },
      averagePrice: { $avg: "$price" },
      maxPrice: { $max: "$price" },
      minPrice: { $min: "$price" }
    }
  }
]);

// Group by multiple fields
db.orders.aggregate([
  {
    $group: {
      _id: {
        year: { $year: "$orderDate" },
        month: { $month: "$orderDate" },
        category: "$category"
      },
      totalRevenue: { $sum: "$totalAmount" },
      orderCount: { $sum: 1 },
      averageOrderValue: { $avg: "$totalAmount" }
    }
  }
]);

// Accumulate arrays
db.students.aggregate([
  {
    $group: {
      _id: "$class",
      students: { $push: "$name" },
      grades: { $push: "$grade" },
      topGrade: { $max: "$grade" }
    }
  }
]);

// Using $addToSet to collect unique values
db.purchases.aggregate([
  {
    $group: {
      _id: "$customerId",
      uniqueProducts: { $addToSet: "$productId" },
      purchaseCount: { $sum: 1 }
    }
  }
]);
```

### $sort: Ordering Results

The `$sort` stage orders documents by specified fields.

```javascript
// Single field sort
db.products.aggregate([
  { $sort: { price: -1 } }  // Descending order
]);

// Multiple field sort
db.users.aggregate([
  {
    $sort: {
      registrationDate: -1,  // Primary sort: newest first
      username: 1             // Secondary sort: alphabetical
    }
  }
]);

// Sort after grouping
db.sales.aggregate([
  {
    $group: {
      _id: "$region",
      totalSales: { $sum: "$amount" }
    }
  },
  {
    $sort: { totalSales: -1 }
  }
]);
```

**Performance Note:** Sorting large result sets without an index can be memory-intensive. Place $match before $sort when possible.

### $limit and $skip: Pagination

```javascript
// Basic pagination: Get page 2 with 10 items per page
db.articles.aggregate([
  { $match: { published: true } },
  { $sort: { publishDate: -1 } },
  { $skip: 10 },   // Skip first page (page 1)
  { $limit: 10 }   // Return 10 items
]);

// Get top 5 products by sales
db.products.aggregate([
  {
    $group: {
      _id: "$productId",
      totalSales: { $sum: "$quantity" }
    }
  },
  { $sort: { totalSales: -1 } },
  { $limit: 5 }
]);
```

### $unwind: Array Deconstruction

The `$unwind` stage deconstructs an array field, creating a separate document for each array element.

```javascript
// Sample document
db.orders.insertOne({
  orderId: "ORD001",
  customer: "John Doe",
  items: [
    { product: "laptop", quantity: 1, price: 1200 },
    { product: "mouse", quantity: 2, price: 25 }
  ]
});

// Unwind items array
db.orders.aggregate([
  { $unwind: "$items" }
]);

/* Output:
[
  {
    orderId: "ORD001",
    customer: "John Doe",
    items: { product: "laptop", quantity: 1, price: 1200 }
  },
  {
    orderId: "ORD001",
    customer: "John Doe",
    items: { product: "mouse", quantity: 2, price: 25 }
  }
]
*/

// Unwind with options
db.orders.aggregate([
  {
    $unwind: {
      path: "$items",
      includeArrayIndex: "itemIndex",
      preserveNullAndEmptyArrays: true
    }
  }
]);

// Practical use: Calculate per-product sales
db.orders.aggregate([
  { $unwind: "$items" },
  {
    $group: {
      _id: "$items.product",
      totalQuantity: { $sum: "$items.quantity" },
      totalRevenue: {
        $sum: { $multiply: ["$items.quantity", "$items.price"] }
      }
    }
  },
  { $sort: { totalRevenue: -1 } }
]);
```

## 6.3 Advanced Pipeline Stages

### $lookup: Joining Collections

The `$lookup` stage performs left outer joins with other collections.

```javascript
// Basic lookup
db.orders.aggregate([
  {
    $lookup: {
      from: "customers",           // Collection to join
      localField: "customerId",    // Field from orders
      foreignField: "_id",         // Field from customers
      as: "customerDetails"        // Output array field
    }
  }
]);

// Lookup with pipeline for advanced join
db.orders.aggregate([
  {
    $lookup: {
      from: "customers",
      let: { customerId: "$customerId", orderAmount: "$totalAmount" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$_id", "$$customerId"] },
                { $eq: ["$status", "active"] }
              ]
            }
          }
        },
        {
          $project: {
            name: 1,
            email: 1,
            tier: 1
          }
        }
      ],
      as: "customerInfo"
    }
  },
  {
    $unwind: "$customerInfo"
  }
]);

// Multiple lookups
db.orders.aggregate([
  // Lookup customer information
  {
    $lookup: {
      from: "customers",
      localField: "customerId",
      foreignField: "_id",
      as: "customer"
    }
  },
  { $unwind: "$customer" },
  // Lookup product information for each item
  {
    $unwind: "$items"
  },
  {
    $lookup: {
      from: "products",
      localField: "items.productId",
      foreignField: "_id",
      as: "items.productDetails"
    }
  },
  { $unwind: "$items.productDetails" }
]);
```

### $graphLookup: Recursive Lookups

The `$graphLookup` stage performs recursive searches, perfect for hierarchical data like organizational charts or category trees.

```javascript
// Sample: Employee hierarchy
db.employees.insertMany([
  { _id: 1, name: "CEO", reportsTo: null },
  { _id: 2, name: "VP Engineering", reportsTo: 1 },
  { _id: 3, name: "VP Sales", reportsTo: 1 },
  { _id: 4, name: "Engineering Manager", reportsTo: 2 },
  { _id: 5, name: "Developer 1", reportsTo: 4 },
  { _id: 6, name: "Developer 2", reportsTo: 4 }
]);

// Find all reports under VP Engineering
db.employees.aggregate([
  {
    $match: { name: "VP Engineering" }
  },
  {
    $graphLookup: {
      from: "employees",
      startWith: "$_id",
      connectFromField: "_id",
      connectToField: "reportsTo",
      as: "allReports",
      maxDepth: 10,
      depthField: "level"
    }
  }
]);

// Category tree traversal
db.categories.aggregate([
  {
    $match: { slug: "electronics" }
  },
  {
    $graphLookup: {
      from: "categories",
      startWith: "$_id",
      connectFromField: "_id",
      connectToField: "parentId",
      as: "subcategories",
      depthField: "depth"
    }
  }
]);
```

### $facet: Multi-Pipeline Aggregation

The `$facet` stage allows running multiple aggregation pipelines within a single stage.

```javascript
// Comprehensive analytics in one query
db.products.aggregate([
  {
    $facet: {
      // Facet 1: Price distribution
      priceRanges: [
        {
          $bucket: {
            groupBy: "$price",
            boundaries: [0, 50, 100, 500, 1000, 5000],
            default: "5000+",
            output: {
              count: { $sum: 1 },
              products: { $push: "$name" }
            }
          }
        }
      ],

      // Facet 2: Category breakdown
      categoryStats: [
        {
          $group: {
            _id: "$category",
            count: { $sum: 1 },
            avgPrice: { $avg: "$price" }
          }
        },
        { $sort: { count: -1 } }
      ],

      // Facet 3: Top rated products
      topRated: [
        { $sort: { rating: -1 } },
        { $limit: 10 },
        {
          $project: {
            name: 1,
            rating: 1,
            price: 1
          }
        }
      ],

      // Facet 4: Overall statistics
      overallStats: [
        {
          $group: {
            _id: null,
            totalProducts: { $sum: 1 },
            avgPrice: { $avg: "$price" },
            minPrice: { $min: "$price" },
            maxPrice: { $max: "$price" }
          }
        }
      ]
    }
  }
]);
```

### $bucket and $bucketAuto: Categorization

```javascript
// Manual bucket boundaries
db.customers.aggregate([
  {
    $bucket: {
      groupBy: "$age",
      boundaries: [0, 18, 25, 35, 50, 65, 100],
      default: "Other",
      output: {
        count: { $sum: 1 },
        averageSpending: { $avg: "$totalSpending" }
      }
    }
  }
]);

// Automatic bucketing
db.sales.aggregate([
  {
    $bucketAuto: {
      groupBy: "$amount",
      buckets: 5,
      output: {
        count: { $sum: 1 },
        total: { $sum: "$amount" }
      }
    }
  }
]);

// Granular bucketing with labels
db.products.aggregate([
  {
    $bucket: {
      groupBy: "$price",
      boundaries: [0, 25, 50, 100, 200],
      default: "Premium",
      output: {
        count: { $sum: 1 },
        products: {
          $push: {
            name: "$name",
            price: "$price"
          }
        }
      }
    }
  },
  {
    $addFields: {
      priceCategory: {
        $switch: {
          branches: [
            { case: { $eq: ["$_id", 0] }, then: "Budget" },
            { case: { $eq: ["$_id", 25] }, then: "Economy" },
            { case: { $eq: ["$_id", 50] }, then: "Standard" },
            { case: { $eq: ["$_id", 100] }, then: "Premium" }
          ],
          default: "Luxury"
        }
      }
    }
  }
]);
```

### $addFields and $set: Computed Fields

```javascript
// Add computed fields without removing existing fields
db.orders.aggregate([
  {
    $addFields: {
      totalWithTax: {
        $multiply: ["$totalAmount", 1.1]
      },
      orderYear: { $year: "$orderDate" },
      itemCount: { $size: "$items" },
      isPriority: {
        $cond: {
          if: { $gte: ["$totalAmount", 1000] },
          then: true,
          else: false
        }
      }
    }
  }
]);

// $set is an alias for $addFields
db.products.aggregate([
  {
    $set: {
      discountedPrice: {
        $multiply: ["$price", { $subtract: [1, "$discountPercentage"] }]
      },
      savings: {
        $multiply: ["$price", "$discountPercentage"]
      }
    }
  }
]);
```

### $replaceRoot and $replaceWith

```javascript
// Promote nested document to root
db.orders.aggregate([
  {
    $replaceRoot: {
      newRoot: "$customer"
    }
  }
]);

// $replaceWith with computed root
db.products.aggregate([
  {
    $replaceWith: {
      productName: "$name",
      pricing: {
        original: "$price",
        discounted: { $multiply: ["$price", 0.8] }
      },
      inStock: { $gte: ["$quantity", 1] }
    }
  }
]);
```

## 6.4 Aggregation Operators

### Arithmetic Operators

```javascript
db.sales.aggregate([
  {
    $project: {
      product: 1,
      // Basic arithmetic
      subtotal: { $multiply: ["$quantity", "$price"] },
      tax: { $multiply: [{ $multiply: ["$quantity", "$price"] }, 0.1] },
      discount: { $divide: ["$discountAmount", 100] },

      // Complex calculations
      finalAmount: {
        $subtract: [
          { $add: [
            { $multiply: ["$quantity", "$price"] },
            { $multiply: [{ $multiply: ["$quantity", "$price"] }, 0.1] }
          ]},
          "$discountAmount"
        ]
      },

      // Modulo operation
      remainder: { $mod: ["$quantity", 3] },

      // Absolute value and power
      absValue: { $abs: "$profitLoss" },
      squared: { $pow: ["$value", 2] },
      squareRoot: { $sqrt: "$area" }
    }
  }
]);
```

### String Operators

```javascript
db.users.aggregate([
  {
    $project: {
      // Concatenation
      fullName: { $concat: ["$firstName", " ", "$lastName"] },

      // Case conversion
      upperUsername: { $toUpper: "$username" },
      lowerEmail: { $toLower: "$email" },

      // Substring extraction
      firstInitial: { $substr: ["$firstName", 0, 1] },

      // String length
      nameLength: { $strLenCP: "$firstName" },

      // Split and array manipulation
      emailParts: { $split: ["$email", "@"] },

      // Regular expression
      containsAdmin: {
        $regexMatch: {
          input: "$username",
          regex: /admin/i
        }
      },

      // Trim whitespace
      trimmedBio: { $trim: { input: "$bio" } }
    }
  }
]);

// Advanced string manipulation
db.products.aggregate([
  {
    $project: {
      productCode: {
        $concat: [
          { $toUpper: { $substr: ["$category", 0, 3] } },
          "-",
          { $toString: "$_id" }
        ]
      },
      slug: {
        $toLower: {
          $replaceAll: {
            input: "$name",
            find: " ",
            replacement: "-"
          }
        }
      }
    }
  }
]);
```

### Date Operators

```javascript
db.orders.aggregate([
  {
    $project: {
      orderId: 1,
      // Extract date components
      year: { $year: "$orderDate" },
      month: { $month: "$orderDate" },
      day: { $dayOfMonth: "$orderDate" },
      dayOfWeek: { $dayOfWeek: "$orderDate" },
      hour: { $hour: "$orderDate" },

      // Format date as string
      formattedDate: {
        $dateToString: {
          format: "%Y-%m-%d %H:%M:%S",
          date: "$orderDate",
          timezone: "America/New_York"
        }
      },

      // Date arithmetic
      daysOld: {
        $divide: [
          { $subtract: [new Date(), "$orderDate"] },
          1000 * 60 * 60 * 24
        ]
      },

      // Add/subtract from date
      estimatedDelivery: {
        $dateAdd: {
          startDate: "$orderDate",
          unit: "day",
          amount: 7
        }
      },

      // Date from parts
      customDate: {
        $dateFromParts: {
          year: 2024,
          month: 6,
          day: 15
        }
      }
    }
  }
]);

// Date range grouping
db.events.aggregate([
  {
    $group: {
      _id: {
        year: { $year: "$eventDate" },
        month: { $month: "$eventDate" },
        week: { $week: "$eventDate" }
      },
      eventCount: { $sum: 1 }
    }
  }
]);
```

### Array Operators

```javascript
db.products.aggregate([
  {
    $project: {
      name: 1,
      tags: 1,

      // Array size
      tagCount: { $size: "$tags" },

      // Filter array
      premiumTags: {
        $filter: {
          input: "$tags",
          as: "tag",
          cond: { $eq: ["$$tag.type", "premium"] }
        }
      },

      // Map array (transform elements)
      upperTags: {
        $map: {
          input: "$tags",
          as: "tag",
          in: { $toUpper: "$$tag" }
        }
      },

      // Reduce array (accumulate)
      totalInventory: {
        $reduce: {
          input: "$variants",
          initialValue: 0,
          in: { $add: ["$$value", "$$this.quantity"] }
        }
      },

      // Array slice
      firstThreeTags: { $slice: ["$tags", 3] },
      lastTwoTags: { $slice: ["$tags", -2] },

      // Array element at index
      firstTag: { $arrayElemAt: ["$tags", 0] },

      // Check array membership
      hasElectronicsTag: { $in: ["electronics", "$tags"] },

      // Concatenate arrays
      allAttributes: { $concatArrays: ["$tags", "$categories"] },

      // Zip arrays
      variantPairs: {
        $zip: {
          inputs: ["$sizes", "$colors"],
          useLongestLength: false
        }
      }
    }
  }
]);
```

### Conditional Operators

```javascript
db.orders.aggregate([
  {
    $project: {
      orderId: 1,
      totalAmount: 1,

      // Simple condition
      status: {
        $cond: {
          if: { $gte: ["$totalAmount", 1000] },
          then: "High Value",
          else: "Standard"
        }
      },

      // Ternary shorthand
      isPremium: {
        $cond: [{ $gte: ["$totalAmount", 1000] }, true, false]
      },

      // Multiple conditions with $switch
      category: {
        $switch: {
          branches: [
            { case: { $lte: ["$totalAmount", 50] }, then: "Small" },
            { case: { $lte: ["$totalAmount", 200] }, then: "Medium" },
            { case: { $lte: ["$totalAmount", 1000] }, then: "Large" }
          ],
          default: "Enterprise"
        }
      },

      // Handle null values
      customerName: { $ifNull: ["$customer.name", "Guest"] },

      // Coalesce (first non-null value)
      displayName: {
        $ifNull: [
          "$preferredName",
          "$firstName",
          "$username",
          "Anonymous"
        ]
      }
    }
  }
]);
```

## 6.5 Aggregation Optimization

### Pipeline Optimization Techniques

```javascript
// ❌ Inefficient: Project before match
db.orders.aggregate([
  {
    $project: {
      customer: 1,
      items: 1,
      totalAmount: 1,
      date: 1
    }
  },
  {
    $match: { totalAmount: { $gt: 100 } }
  }
]);

// ✅ Efficient: Match before project
db.orders.aggregate([
  {
    $match: { totalAmount: { $gt: 100 } }
  },
  {
    $project: {
      customer: 1,
      items: 1,
      totalAmount: 1,
      date: 1
    }
  }
]);

// ❌ Inefficient: Sort before limit
db.products.aggregate([
  {
    $match: { category: "electronics" }
  },
  {
    $sort: { price: -1 }
  },
  {
    $limit: 10
  }
]);

// ✅ Efficient: MongoDB automatically optimizes $sort + $limit
// But you can help by adding $match first
db.products.aggregate([
  {
    $match: {
      category: "electronics",
      inStock: true
    }
  },
  {
    $sort: { price: -1 }
  },
  {
    $limit: 10
  }
]);
```

### Index Usage in Aggregation

```javascript
// Create indexes for aggregation optimization
db.orders.createIndex({ orderDate: -1, totalAmount: -1 });
db.orders.createIndex({ customerId: 1, orderDate: -1 });

// This pipeline can use the index
db.orders.aggregate([
  {
    $match: {
      orderDate: { $gte: new Date("2024-01-01") }
    }
  },
  {
    $sort: { orderDate: -1, totalAmount: -1 }
  },
  {
    $limit: 100
  }
]);

// Check index usage with explain
db.orders.explain("executionStats").aggregate([
  {
    $match: {
      orderDate: { $gte: new Date("2024-01-01") }
    }
  },
  {
    $group: {
      _id: "$customerId",
      totalSpent: { $sum: "$totalAmount" }
    }
  }
]);

// Covered query in aggregation
db.products.createIndex({ category: 1, price: 1, name: 1 });

db.products.aggregate([
  {
    $match: { category: "electronics" }
  },
  {
    $project: {
      _id: 0,
      name: 1,
      price: 1
    }
  },
  {
    $sort: { price: 1 }
  }
]);
```

### allowDiskUse for Large Datasets

```javascript
// For aggregations that exceed 100MB memory limit
db.largeCollection.aggregate(
  [
    {
      $group: {
        _id: "$category",
        items: { $push: "$$ROOT" },
        count: { $sum: 1 }
      }
    },
    {
      $unwind: "$items"
    },
    {
      $sort: { "items.date": -1 }
    }
  ],
  {
    allowDiskUse: true,
    maxTimeMS: 30000  // 30 second timeout
  }
);

// Monitor memory usage
db.orders.aggregate([
  { $match: { year: 2024 } },
  { $group: { _id: "$product", total: { $sum: "$quantity" } } }
], {
  allowDiskUse: true,
  cursor: { batchSize: 100 }
});
```

### Aggregation Performance Tuning

```javascript
// 1. Limit fields early
db.orders.aggregate([
  {
    $project: {
      customerId: 1,
      totalAmount: 1,
      orderDate: 1
      // Don't include items array if not needed
    }
  },
  {
    $match: { totalAmount: { $gt: 100 } }
  }
]);

// 2. Use $limit after $match
db.products.aggregate([
  { $match: { inStock: true } },
  { $limit: 1000 },  // Process only 1000 documents
  { $group: { _id: "$category", count: { $sum: 1 } } }
]);

// 3. Avoid unnecessary $unwind
// ❌ Bad
db.orders.aggregate([
  { $unwind: "$items" },
  { $group: { _id: "$orderId", itemCount: { $sum: 1 } } }
]);

// ✅ Good
db.orders.aggregate([
  {
    $project: {
      itemCount: { $size: "$items" }
    }
  }
]);

// 4. Use $addFields instead of $project when possible
db.orders.aggregate([
  {
    $addFields: {
      total: { $sum: "$items.price" }
    }
    // Keeps all existing fields
  }
]);

// 5. Optimize $lookup with pipeline
db.orders.aggregate([
  {
    $lookup: {
      from: "customers",
      let: { cust_id: "$customerId" },
      pipeline: [
        {
          $match: {
            $expr: { $eq: ["$_id", "$$cust_id"] }
          }
        },
        {
          $project: { name: 1, email: 1 }  // Only get needed fields
        }
      ],
      as: "customer"
    }
  }
]);
```

## Real-World Use Cases

### E-Commerce Analytics Dashboard

```javascript
// Comprehensive sales analytics
db.orders.aggregate([
  // Match orders from last 30 days
  {
    $match: {
      orderDate: {
        $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      },
      status: "completed"
    }
  },

  // Multiple analytics facets
  {
    $facet: {
      // Daily revenue trend
      dailyRevenue: [
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$orderDate" }
            },
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ],

      // Top products
      topProducts: [
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            quantity: { $sum: "$items.quantity" },
            revenue: {
              $sum: {
                $multiply: ["$items.quantity", "$items.price"]
              }
            }
          }
        },
        { $sort: { revenue: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: "products",
            localField: "_id",
            foreignField: "_id",
            as: "product"
          }
        },
        { $unwind: "$product" }
      ],

      // Customer segments
      customerSegments: [
        {
          $group: {
            _id: "$customerId",
            totalSpent: { $sum: "$totalAmount" },
            orderCount: { $sum: 1 }
          }
        },
        {
          $bucket: {
            groupBy: "$totalSpent",
            boundaries: [0, 100, 500, 1000, 5000],
            default: "VIP",
            output: {
              customers: { $sum: 1 },
              avgOrders: { $avg: "$orderCount" }
            }
          }
        }
      ],

      // Regional performance
      regionalStats: [
        {
          $group: {
            _id: "$shippingAddress.region",
            orders: { $sum: 1 },
            revenue: { $sum: "$totalAmount" },
            avgOrderValue: { $avg: "$totalAmount" }
          }
        },
        { $sort: { revenue: -1 } }
      ]
    }
  }
]);
```

### User Behavior Analytics

```javascript
// Track user engagement patterns
db.events.aggregate([
  {
    $match: {
      eventType: { $in: ["page_view", "click", "purchase"] },
      timestamp: {
        $gte: new Date("2024-01-01")
      }
    }
  },
  {
    $group: {
      _id: {
        userId: "$userId",
        date: {
          $dateToString: { format: "%Y-%m-%d", date: "$timestamp" }
        }
      },
      sessions: { $addToSet: "$sessionId" },
      pageViews: {
        $sum: {
          $cond: [{ $eq: ["$eventType", "page_view"] }, 1, 0]
        }
      },
      clicks: {
        $sum: {
          $cond: [{ $eq: ["$eventType", "click"] }, 1, 0]
        }
      },
      purchases: {
        $sum: {
          $cond: [{ $eq: ["$eventType", "purchase"] }, 1, 0]
        }
      }
    }
  },
  {
    $addFields: {
      sessionCount: { $size: "$sessions" },
      engagementScore: {
        $add: [
          { $multiply: ["$pageViews", 1] },
          { $multiply: ["$clicks", 2] },
          { $multiply: ["$purchases", 10] }
        ]
      }
    }
  },
  {
    $group: {
      _id: "$_id.userId",
      avgEngagement: { $avg: "$engagementScore" },
      totalSessions: { $sum: "$sessionCount" },
      activeDays: { $sum: 1 }
    }
  },
  {
    $sort: { avgEngagement: -1 }
  }
]);
```

### Financial Reporting

```javascript
// Monthly financial summary with year-over-year comparison
db.transactions.aggregate([
  {
    $match: {
      date: {
        $gte: new Date("2023-01-01"),
        $lt: new Date("2025-01-01")
      }
    }
  },
  {
    $group: {
      _id: {
        year: { $year: "$date" },
        month: { $month: "$date" },
        category: "$category"
      },
      revenue: {
        $sum: {
          $cond: [{ $eq: ["$type", "income"] }, "$amount", 0]
        }
      },
      expenses: {
        $sum: {
          $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0]
        }
      }
    }
  },
  {
    $addFields: {
      netIncome: { $subtract: ["$revenue", "$expenses"] }
    }
  },
  {
    $sort: {
      "_id.year": 1,
      "_id.month": 1
    }
  },
  {
    $group: {
      _id: {
        month: "$_id.month",
        category: "$_id.category"
      },
      years: {
        $push: {
          year: "$_id.year",
          revenue: "$revenue",
          expenses: "$expenses",
          netIncome: "$netIncome"
        }
      }
    }
  }
]);
```

## Best Practices

1. **Start with $match**: Always filter documents as early as possible to reduce the working set.

2. **Index Your Queries**: Create indexes that support your $match and $sort stages.

3. **Limit Field Selection**: Use $project to reduce document size flowing through the pipeline.

4. **Avoid Large Arrays**: Be cautious with $group operations that accumulate large arrays with $push.

5. **Use $limit Strategically**: Apply $limit after $sort to reduce sorting overhead.

6. **Monitor Memory Usage**: Enable `allowDiskUse` for large aggregations, but optimize to avoid it when possible.

7. **Test Performance**: Use `explain()` to understand pipeline execution and identify bottlenecks.

8. **Break Complex Pipelines**: For very complex operations, consider breaking into multiple queries or using intermediate collections.

## Chapter Summary

The MongoDB Aggregation Framework is a powerful tool for data processing and analysis:

- **Pipeline Architecture**: Sequential stages transform documents, with each stage's output feeding into the next
- **Essential Stages**: $match, $project, $group, $sort, $limit, $skip, and $unwind form the foundation
- **Advanced Stages**: $lookup enables joins, $facet allows multi-pipeline aggregation, $graphLookup handles hierarchical data
- **Rich Operators**: Arithmetic, string, date, array, and conditional operators enable complex transformations
- **Optimization**: Proper stage ordering, index usage, and memory management are critical for performance
- **Real-World Applications**: Analytics dashboards, reporting systems, and data transformations leverage aggregation pipelines

Mastering the aggregation framework enables you to perform sophisticated data analysis directly in MongoDB, reducing the need for external processing and improving application performance.

## Review Questions

1. **What is the main advantage of placing $match stages early in an aggregation pipeline?**
   - Reduces documents flowing through pipeline
   - Can leverage indexes
   - Reduces memory consumption
   - All of the above

2. **When should you use `allowDiskUse: true`?**
   - For all aggregation queries
   - When pipeline stages exceed 100MB memory limit
   - Only on sharded clusters
   - Never, it's deprecated

3. **What does the $unwind stage do?**
   - Combines multiple documents into one
   - Deconstructs an array field into separate documents
   - Sorts documents in reverse order
   - Removes duplicate documents

4. **How does $lookup differ from $graphLookup?**
   - $lookup performs simple joins, $graphLookup performs recursive joins
   - $lookup is faster than $graphLookup
   - $lookup only works on sharded collections
   - There is no difference

5. **What is the purpose of the $facet stage?**
   - To filter documents based on multiple criteria
   - To run multiple aggregation pipelines within a single stage
   - To create indexes during aggregation
   - To optimize query performance

6. **Which operator would you use to calculate the number of days between two dates?**
   - $dateDiff
   - $subtract combined with division
   - $dateToString
   - $dateAdd

7. **What is a covered query in the context of aggregation?**
   - A query that returns all documents
   - A query satisfied entirely from index data
   - A query that uses multiple indexes
   - A query with encryption

8. **When should you avoid using $unwind?**
   - When you need to count array elements (use $size instead)
   - When working with small arrays
   - When followed by $group
   - Never, always use $unwind for arrays

9. **What does the ESR rule stand for in index optimization?**
   - Equality, Sort, Range
   - Execute, Sort, Return
   - Efficient, Secure, Reliable
   - Equal, Similar, Related

10. **How can you paginate aggregation results efficiently?**
    - Using $skip and $limit together
    - Using $slice on the output
    - Using $limit only
    - Aggregation doesn't support pagination

**Answers**: 1-All of the above, 2-When exceeds 100MB, 3-Deconstructs array, 4-Recursive vs simple joins, 5-Multiple pipelines, 6-$subtract with division, 7-Satisfied from index, 8-When counting elements, 9-Equality/Sort/Range, 10-$skip and $limit together

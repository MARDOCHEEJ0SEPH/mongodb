# Chapter 7: Data Modeling Patterns - Intermediate

## Overview

Data modeling in MongoDB goes far beyond simple embedding and referencing decisions. As applications grow in complexity and scale, sophisticated data modeling patterns become essential for maintaining performance, managing data growth, and ensuring application responsiveness. This chapter explores intermediate-level data modeling patterns that address common challenges in production MongoDB deployments.

These patterns, developed by MongoDB experts and the community, represent proven solutions to recurring data modeling problems. Understanding when and how to apply these patterns is crucial for building scalable, performant MongoDB applications.

## Learning Objectives

By the end of this chapter, you will be able to:

- Implement the Extended Reference pattern to optimize frequent queries
- Apply the Subset pattern to manage large embedded arrays
- Use the Computed pattern for pre-calculated values and analytics
- Design time-series data storage using the Bucket pattern
- Manage schema evolution with the Schema Versioning pattern
- Choose the appropriate pattern based on access patterns and requirements
- Combine multiple patterns for complex data modeling scenarios
- Understand trade-offs between different modeling approaches

## 7.1 Extended Reference Pattern

### Concept and Use Cases

The Extended Reference pattern involves duplicating frequently accessed data from referenced documents into the referencing document. This reduces the need for joins ($lookup operations) while maintaining a reference to the full document for less frequent access.

**When to Use:**
- Frequent access to a small subset of fields from referenced documents
- Read-heavy workloads where join overhead is significant
- Displaying summary information without full document details

### Basic Implementation

```javascript
// Traditional reference-only approach
// Orders collection
{
  _id: ObjectId("..."),
  orderDate: ISODate("2024-01-15"),
  customerId: ObjectId("507f1f77bcf86cd799439011"),
  items: [...],
  totalAmount: 1250.00
}

// Customers collection
{
  _id: ObjectId("507f1f77bcf86cd799439011"),
  name: "John Doe",
  email: "john@example.com",
  phone: "+1-555-0123",
  address: { /* full address */ },
  preferences: { /* preferences */ },
  loyaltyPoints: 5000
}

// Problem: Every order display requires a $lookup to get customer name
db.orders.aggregate([
  {
    $lookup: {
      from: "customers",
      localField: "customerId",
      foreignField: "_id",
      as: "customer"
    }
  }
]);
```

```javascript
// Extended Reference pattern
// Orders collection with extended reference
{
  _id: ObjectId("..."),
  orderDate: ISODate("2024-01-15"),
  customerId: ObjectId("507f1f77bcf86cd799439011"),

  // Extended reference - frequently accessed customer data
  customerInfo: {
    name: "John Doe",
    email: "john@example.com",
    loyaltyTier: "Gold"
  },

  items: [...],
  totalAmount: 1250.00
}

// Now you can query orders with customer info without joins
db.orders.find({ orderDate: { $gte: ISODate("2024-01-01") } });
// Returns all order data including customer name and email
```

### Advanced Extended Reference

```javascript
// E-commerce product catalog with extended references
// Products collection
{
  _id: ObjectId("..."),
  name: "Premium Laptop",
  sku: "LAP-001",
  categoryId: ObjectId("cat123"),

  // Extended reference to category
  category: {
    id: ObjectId("cat123"),
    name: "Electronics",
    path: "Electronics > Computers > Laptops"
  },

  manufacturerId: ObjectId("mfg456"),

  // Extended reference to manufacturer
  manufacturer: {
    id: ObjectId("mfg456"),
    name: "TechCorp",
    country: "USA",
    warranty: "2 years"
  },

  price: 1299.99,
  specifications: { /* full specs */ }
}

// Shopping cart with extended product references
{
  _id: ObjectId("..."),
  userId: ObjectId("user789"),
  items: [
    {
      productId: ObjectId("..."),

      // Extended reference - data needed for cart display
      productSnapshot: {
        name: "Premium Laptop",
        sku: "LAP-001",
        price: 1299.99,
        imageUrl: "https://cdn.example.com/laptop.jpg",
        inStock: true
      },

      quantity: 1,
      addedAt: ISODate("2024-01-15T10:30:00Z")
    }
  ],
  lastModified: ISODate("2024-01-15T10:30:00Z")
}
```

### Maintaining Extended References

```javascript
// Update pattern: When source data changes, update extended references
async function updateCustomerInfo(customerId, updates) {
  // Update the customer document
  await db.customers.updateOne(
    { _id: customerId },
    { $set: updates }
  );

  // Update extended references in orders
  const extendedUpdates = {};
  if (updates.name) extendedUpdates["customerInfo.name"] = updates.name;
  if (updates.email) extendedUpdates["customerInfo.email"] = updates.email;
  if (updates.loyaltyTier) {
    extendedUpdates["customerInfo.loyaltyTier"] = updates.loyaltyTier;
  }

  if (Object.keys(extendedUpdates).length > 0) {
    await db.orders.updateMany(
      { customerId: customerId },
      { $set: extendedUpdates }
    );
  }
}

// Example usage
await updateCustomerInfo(
  ObjectId("507f1f77bcf86cd799439011"),
  {
    name: "John A. Doe",
    email: "john.doe@example.com",
    loyaltyTier: "Platinum"
  }
);
```

### Trade-offs and Considerations

```javascript
// Pros:
// - Faster reads (no joins required)
// - Reduced query complexity
// - Better performance for read-heavy workloads

// Cons:
// - Data duplication
// - Update complexity (must update multiple locations)
// - Potential for stale data if updates aren't properly synchronized

// Best practices:
// 1. Only duplicate data that changes infrequently
// 2. Keep extended references minimal (only what's needed)
// 3. Implement update logic carefully to maintain consistency
// 4. Consider using change streams for synchronization

// Example: Detecting stale extended references
db.orders.aggregate([
  {
    $lookup: {
      from: "customers",
      localField: "customerId",
      foreignField: "_id",
      as: "actualCustomer"
    }
  },
  {
    $unwind: "$actualCustomer"
  },
  {
    $match: {
      $expr: {
        $ne: ["$customerInfo.name", "$actualCustomer.name"]
      }
    }
  },
  {
    $project: {
      _id: 1,
      storedName: "$customerInfo.name",
      actualName: "$actualCustomer.name"
    }
  }
]);
```

## 7.2 Subset Pattern

### Concept and Use Cases

The Subset pattern addresses the challenge of large arrays within documents by storing only a subset of the data in the main document and maintaining the full dataset separately.

**When to Use:**
- Documents with large arrays that exceed size limits
- Need to access only recent or most relevant items
- Working set fits in RAM when using subsets but not with full data

### Basic Subset Pattern

```javascript
// Problem: Product with thousands of reviews
{
  _id: ObjectId("prod123"),
  name: "Popular Gadget",
  reviews: [
    // Thousands of reviews...
    // Document size exceeds 16MB limit
    // Performance degrades
  ]
}

// Solution: Store only recent reviews in product document
// Products collection
{
  _id: ObjectId("prod123"),
  name: "Popular Gadget",
  price: 299.99,

  // Subset: Only 10 most recent reviews
  recentReviews: [
    {
      _id: ObjectId("rev1"),
      userId: ObjectId("user1"),
      rating: 5,
      comment: "Excellent product!",
      date: ISODate("2024-01-15"),
      helpful: 45
    },
    // ... 9 more recent reviews
  ],

  // Metadata about full review set
  reviewStats: {
    total: 5847,
    averageRating: 4.3,
    distribution: {
      5: 3250,
      4: 1842,
      3: 498,
      2: 187,
      1: 70
    }
  }
}

// Separate collection for all reviews
// Reviews collection
{
  _id: ObjectId("rev1"),
  productId: ObjectId("prod123"),
  userId: ObjectId("user1"),
  rating: 5,
  comment: "Excellent product!",
  date: ISODate("2024-01-15"),
  helpful: 45,
  images: [...]
}
```

### Time-Based Subset Pattern

```javascript
// User activity log with recent activity subset
// Users collection
{
  _id: ObjectId("user123"),
  username: "johndoe",
  email: "john@example.com",

  // Subset: Last 30 days of activity
  recentActivity: [
    {
      type: "login",
      timestamp: ISODate("2024-01-15T08:30:00Z"),
      ipAddress: "192.168.1.1"
    },
    {
      type: "purchase",
      timestamp: ISODate("2024-01-14T14:20:00Z"),
      orderId: ObjectId("order456")
    }
    // ... more recent activities
  ],

  activityStats: {
    totalLogins: 342,
    totalPurchases: 28,
    lastActive: ISODate("2024-01-15T08:30:00Z"),
    memberSince: ISODate("2022-03-15")
  }
}

// Full activity log in separate collection
// ActivityLog collection
{
  _id: ObjectId("..."),
  userId: ObjectId("user123"),
  type: "login",
  timestamp: ISODate("2024-01-15T08:30:00Z"),
  ipAddress: "192.168.1.1",
  userAgent: "Mozilla/5.0...",
  metadata: { /* additional details */ }
}

// Create TTL index to auto-delete old activity logs
db.activityLog.createIndex(
  { timestamp: 1 },
  { expireAfterSeconds: 7776000 }  // 90 days
);
```

### Implementing Subset Maintenance

```javascript
// Add new review and maintain subset
async function addReview(productId, reviewData) {
  const review = {
    _id: new ObjectId(),
    productId: productId,
    ...reviewData,
    date: new Date()
  };

  // Insert into full reviews collection
  await db.reviews.insertOne(review);

  // Update product with subset and stats
  await db.products.updateOne(
    { _id: productId },
    {
      $push: {
        recentReviews: {
          $each: [{
            _id: review._id,
            userId: review.userId,
            rating: review.rating,
            comment: review.comment,
            date: review.date,
            helpful: 0
          }],
          $sort: { date: -1 },
          $slice: 10  // Keep only 10 most recent
        }
      },
      $inc: {
        "reviewStats.total": 1,
        [`reviewStats.distribution.${review.rating}`]: 1
      }
    }
  );

  // Recalculate average rating
  const stats = await db.reviews.aggregate([
    { $match: { productId: productId } },
    {
      $group: {
        _id: null,
        avgRating: { $avg: "$rating" }
      }
    }
  ]).toArray();

  await db.products.updateOne(
    { _id: productId },
    { $set: { "reviewStats.averageRating": stats[0].avgRating } }
  );
}
```

### Pagination with Subset Pattern

```javascript
// Query recent reviews from subset
db.products.findOne(
  { _id: ObjectId("prod123") },
  { recentReviews: 1, reviewStats: 1 }
);

// Query older reviews from full collection
db.reviews.find(
  { productId: ObjectId("prod123") }
)
.sort({ date: -1 })
.skip(10)
.limit(10);

// Combined query for review page
async function getProductReviews(productId, page = 1, pageSize = 10) {
  if (page === 1) {
    // First page: use subset from product document
    const product = await db.products.findOne(
      { _id: productId },
      { recentReviews: 1, reviewStats: 1 }
    );

    return {
      reviews: product.recentReviews,
      total: product.reviewStats.total,
      averageRating: product.reviewStats.averageRating,
      page: 1
    };
  } else {
    // Other pages: query full reviews collection
    const skip = (page - 1) * pageSize;
    const reviews = await db.reviews
      .find({ productId: productId })
      .sort({ date: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    const product = await db.products.findOne(
      { _id: productId },
      { reviewStats: 1 }
    );

    return {
      reviews: reviews,
      total: product.reviewStats.total,
      averageRating: product.reviewStats.averageRating,
      page: page
    };
  }
}
```

## 7.3 Computed Pattern

### Concept and Use Cases

The Computed pattern involves pre-calculating and storing values that would otherwise require expensive computations at query time. This is particularly useful for aggregations, summaries, and derived data.

**When to Use:**
- Expensive calculations performed frequently
- Aggregation queries run repeatedly on same data
- Real-time performance requirements for complex calculations
- Analytics and reporting dashboards

### Basic Computed Pattern

```javascript
// Without computed pattern: Calculate on every query
db.orders.aggregate([
  {
    $match: { customerId: ObjectId("user123") }
  },
  {
    $group: {
      _id: "$customerId",
      totalSpent: { $sum: "$totalAmount" },
      orderCount: { $sum: 1 },
      averageOrderValue: { $avg: "$totalAmount" }
    }
  }
]);

// With computed pattern: Store pre-calculated values
// Customers collection with computed fields
{
  _id: ObjectId("user123"),
  name: "John Doe",
  email: "john@example.com",

  // Computed statistics
  stats: {
    totalSpent: 3567.89,
    orderCount: 12,
    averageOrderValue: 297.32,
    lastOrderDate: ISODate("2024-01-15"),
    lifetimeValue: 3567.89,

    // Last computed timestamp
    computedAt: ISODate("2024-01-15T14:30:00Z")
  }
}

// Now queries are simple and fast
db.customers.find(
  { "stats.totalSpent": { $gt: 1000 } }
).sort({ "stats.lifetimeValue": -1 });
```

### Update Strategies for Computed Data

```javascript
// Strategy 1: Update on write (immediate consistency)
async function createOrder(orderData) {
  const order = await db.orders.insertOne(orderData);

  // Update customer computed stats immediately
  await db.customers.updateOne(
    { _id: orderData.customerId },
    {
      $inc: {
        "stats.totalSpent": orderData.totalAmount,
        "stats.orderCount": 1
      },
      $set: {
        "stats.lastOrderDate": orderData.orderDate,
        "stats.computedAt": new Date()
      }
    }
  );

  // Recalculate average
  const customer = await db.customers.findOne(
    { _id: orderData.customerId }
  );

  const avgOrderValue = customer.stats.totalSpent / customer.stats.orderCount;

  await db.customers.updateOne(
    { _id: orderData.customerId },
    {
      $set: {
        "stats.averageOrderValue": avgOrderValue
      }
    }
  );

  return order;
}

// Strategy 2: Batch computation (eventual consistency)
async function recomputeCustomerStats() {
  const cursor = db.customers.find({});

  for await (const customer of cursor) {
    const stats = await db.orders.aggregate([
      {
        $match: { customerId: customer._id }
      },
      {
        $group: {
          _id: null,
          totalSpent: { $sum: "$totalAmount" },
          orderCount: { $sum: 1 },
          averageOrderValue: { $avg: "$totalAmount" },
          lastOrderDate: { $max: "$orderDate" }
        }
      }
    ]).toArray();

    if (stats.length > 0) {
      await db.customers.updateOne(
        { _id: customer._id },
        {
          $set: {
            stats: {
              ...stats[0],
              computedAt: new Date()
            }
          }
        }
      );
    }
  }
}

// Strategy 3: Hybrid - compute on read if stale
async function getCustomerStats(customerId, maxAge = 3600000) {
  const customer = await db.customers.findOne({ _id: customerId });

  // Check if stats are stale
  const now = new Date();
  const statsAge = now - customer.stats.computedAt;

  if (statsAge > maxAge) {
    // Recompute stats
    const stats = await db.orders.aggregate([
      { $match: { customerId: customerId } },
      {
        $group: {
          _id: null,
          totalSpent: { $sum: "$totalAmount" },
          orderCount: { $sum: 1 },
          averageOrderValue: { $avg: "$totalAmount" }
        }
      }
    ]).toArray();

    // Update customer
    await db.customers.updateOne(
      { _id: customerId },
      {
        $set: {
          stats: { ...stats[0], computedAt: now }
        }
      }
    );

    return stats[0];
  }

  return customer.stats;
}
```

### Materialized Views Pattern

```javascript
// Create a materialized view collection for complex analytics
// Daily sales summary (computed daily)
{
  _id: "2024-01-15",
  date: ISODate("2024-01-15"),

  metrics: {
    totalRevenue: 45678.90,
    totalOrders: 342,
    averageOrderValue: 133.56,
    uniqueCustomers: 289
  },

  byCategory: [
    {
      category: "Electronics",
      revenue: 23450.00,
      orders: 145,
      avgOrderValue: 161.72
    },
    {
      category: "Clothing",
      revenue: 15678.90,
      orders: 156,
      avgOrderValue: 100.51
    }
    // ... more categories
  ],

  byRegion: [
    {
      region: "North",
      revenue: 18900.00,
      orders: 123
    }
    // ... more regions
  ],

  computedAt: ISODate("2024-01-16T00:05:00Z")
}

// Function to build daily summary
async function buildDailySummary(date) {
  const startOfDay = new Date(date.setHours(0, 0, 0, 0));
  const endOfDay = new Date(date.setHours(23, 59, 59, 999));

  const summary = await db.orders.aggregate([
    {
      $match: {
        orderDate: { $gte: startOfDay, $lte: endOfDay },
        status: "completed"
      }
    },
    {
      $facet: {
        overall: [
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: "$totalAmount" },
              totalOrders: { $sum: 1 },
              averageOrderValue: { $avg: "$totalAmount" },
              uniqueCustomers: { $addToSet: "$customerId" }
            }
          },
          {
            $addFields: {
              uniqueCustomers: { $size: "$uniqueCustomers" }
            }
          }
        ],
        byCategory: [
          { $unwind: "$items" },
          {
            $group: {
              _id: "$items.category",
              revenue: {
                $sum: {
                  $multiply: ["$items.quantity", "$items.price"]
                }
              },
              orders: { $sum: 1 }
            }
          },
          {
            $addFields: {
              avgOrderValue: { $divide: ["$revenue", "$orders"] }
            }
          }
        ],
        byRegion: [
          {
            $group: {
              _id: "$shippingAddress.region",
              revenue: { $sum: "$totalAmount" },
              orders: { $sum: 1 }
            }
          }
        ]
      }
    }
  ]).toArray();

  // Store in materialized view collection
  await db.dailySummaries.replaceOne(
    { _id: startOfDay.toISOString().split('T')[0] },
    {
      _id: startOfDay.toISOString().split('T')[0],
      date: startOfDay,
      metrics: summary[0].overall[0],
      byCategory: summary[0].byCategory,
      byRegion: summary[0].byRegion,
      computedAt: new Date()
    },
    { upsert: true }
  );
}

// Schedule daily computation
// Run this as a cron job or scheduled task
buildDailySummary(new Date());
```

## 7.4 Bucket Pattern

### Concept and Use Cases

The Bucket pattern groups related documents together into "buckets" to optimize storage and query performance, particularly for time-series and IoT data.

**When to Use:**
- Time-series data (sensor readings, metrics, logs)
- High-volume insert workloads
- Data that naturally groups by time periods
- Need to reduce number of documents and indexes

### Time-Series Data Bucketing

```javascript
// Without bucketing: One document per reading
// Sensor readings (millions of documents)
{
  _id: ObjectId("..."),
  sensorId: "sensor_001",
  timestamp: ISODate("2024-01-15T10:00:00Z"),
  temperature: 72.5,
  humidity: 45.2,
  pressure: 1013.25
}
// Problem: Millions of tiny documents, high index overhead

// With bucketing: Group readings by hour
{
  _id: ObjectId("..."),
  sensorId: "sensor_001",
  bucketDate: ISODate("2024-01-15T10:00:00Z"),  // Start of hour

  // Array of measurements within the hour
  measurements: [
    {
      timestamp: ISODate("2024-01-15T10:00:00Z"),
      temperature: 72.5,
      humidity: 45.2,
      pressure: 1013.25
    },
    {
      timestamp: ISODate("2024-01-15T10:01:00Z"),
      temperature: 72.6,
      humidity: 45.1,
      pressure: 1013.27
    }
    // ... up to 60 measurements (one per minute)
  ],

  // Pre-calculated statistics for the bucket
  stats: {
    count: 60,
    temperature: {
      min: 72.1,
      max: 73.2,
      avg: 72.65
    },
    humidity: {
      min: 44.8,
      max: 45.9,
      avg: 45.3
    }
  }
}
```

### Implementing Bucket Pattern

```javascript
// Insert measurement with bucketing
async function recordMeasurement(sensorId, measurement) {
  // Determine bucket (round down to nearest hour)
  const bucketDate = new Date(measurement.timestamp);
  bucketDate.setMinutes(0, 0, 0);

  // Attempt to add to existing bucket
  const result = await db.sensorData.updateOne(
    {
      sensorId: sensorId,
      bucketDate: bucketDate,
      "stats.count": { $lt: 60 }  // Limit bucket size
    },
    {
      $push: {
        measurements: {
          timestamp: measurement.timestamp,
          temperature: measurement.temperature,
          humidity: measurement.humidity,
          pressure: measurement.pressure
        }
      },
      $inc: { "stats.count": 1 },
      $min: {
        "stats.temperature.min": measurement.temperature,
        "stats.humidity.min": measurement.humidity
      },
      $max: {
        "stats.temperature.max": measurement.temperature,
        "stats.humidity.max": measurement.humidity
      }
    }
  );

  // If no bucket was updated, create new bucket
  if (result.matchedCount === 0) {
    await db.sensorData.insertOne({
      sensorId: sensorId,
      bucketDate: bucketDate,
      measurements: [{
        timestamp: measurement.timestamp,
        temperature: measurement.temperature,
        humidity: measurement.humidity,
        pressure: measurement.pressure
      }],
      stats: {
        count: 1,
        temperature: {
          min: measurement.temperature,
          max: measurement.temperature,
          avg: measurement.temperature
        },
        humidity: {
          min: measurement.humidity,
          max: measurement.humidity,
          avg: measurement.humidity
        }
      }
    });
  }
}

// Query bucketed data
async function getSensorData(sensorId, startDate, endDate) {
  return await db.sensorData.aggregate([
    {
      $match: {
        sensorId: sensorId,
        bucketDate: { $gte: startDate, $lte: endDate }
      }
    },
    { $unwind: "$measurements" },
    {
      $match: {
        "measurements.timestamp": { $gte: startDate, $lte: endDate }
      }
    },
    {
      $replaceRoot: { newRoot: "$measurements" }
    },
    { $sort: { timestamp: 1 } }
  ]).toArray();
}
```

### Advanced Bucketing Strategies

```javascript
// Dynamic bucket sizing based on data volume
async function recordMeasurementDynamic(sensorId, measurement) {
  const bucketDate = new Date(measurement.timestamp);
  bucketDate.setMinutes(0, 0, 0);

  // Determine bucket size limit based on sensor type
  const sensor = await db.sensors.findOne({ _id: sensorId });
  const bucketLimit = sensor.frequency === "high" ? 3600 : 60;

  const result = await db.sensorData.updateOne(
    {
      sensorId: sensorId,
      bucketDate: bucketDate,
      "stats.count": { $lt: bucketLimit }
    },
    {
      $push: { measurements: measurement },
      $inc: { "stats.count": 1 }
    }
  );

  if (result.matchedCount === 0) {
    await db.sensorData.insertOne({
      sensorId: sensorId,
      bucketDate: bucketDate,
      measurements: [measurement],
      stats: { count: 1 }
    });
  }
}

// IoT event bucketing with overflow handling
{
  _id: ObjectId("..."),
  deviceId: "device_001",
  bucketDate: ISODate("2024-01-15T00:00:00Z"),  // Daily bucket

  events: [
    {
      timestamp: ISODate("2024-01-15T08:30:00Z"),
      eventType: "motion_detected",
      metadata: { location: "entry", confidence: 0.95 }
    }
    // ... more events
  ],

  stats: {
    count: 1247,
    eventTypes: {
      motion_detected: 842,
      door_opened: 245,
      alarm_triggered: 3
    }
  },

  // Overflow indicator
  overflow: false,
  overflowBuckets: []  // References to overflow buckets if needed
}
```

## 7.5 Schema Versioning Pattern

### Concept and Use Cases

The Schema Versioning pattern enables schema evolution while maintaining backward compatibility. It allows gradual migration of documents to new schemas without breaking existing functionality.

**When to Use:**
- Production systems that can't afford downtime for migrations
- Applications with evolving data requirements
- Need to support multiple schema versions simultaneously
- Gradual rollout of schema changes

### Basic Schema Versioning

```javascript
// Version 1: Original schema
{
  _id: ObjectId("..."),
  schemaVersion: 1,
  username: "johndoe",
  fullName: "John Doe",
  email: "john@example.com",
  createdAt: ISODate("2022-01-15")
}

// Version 2: Split name into first and last
{
  _id: ObjectId("..."),
  schemaVersion: 2,
  username: "janedoe",
  firstName: "Jane",
  lastName: "Doe",
  email: "jane@example.com",
  emailVerified: false,  // New field
  createdAt: ISODate("2023-06-20"),
  updatedAt: ISODate("2023-06-20")
}

// Version 3: Add user preferences
{
  _id: ObjectId("..."),
  schemaVersion: 3,
  username: "bobsmith",
  firstName: "Bob",
  lastName: "Smith",
  email: "bob@example.com",
  emailVerified: true,
  preferences: {
    theme: "dark",
    notifications: true,
    language: "en"
  },
  createdAt: ISODate("2024-01-10"),
  updatedAt: ISODate("2024-01-10")
}
```

### Migration Strategies

```javascript
// Strategy 1: Lazy migration (migrate on access)
async function getUser(userId) {
  let user = await db.users.findOne({ _id: userId });

  // Check schema version and migrate if needed
  if (!user.schemaVersion || user.schemaVersion < 3) {
    user = await migrateUser(user);
    await db.users.replaceOne({ _id: userId }, user);
  }

  return user;
}

function migrateUser(user) {
  const currentVersion = user.schemaVersion || 1;
  let migratedUser = { ...user };

  // Apply migrations sequentially
  if (currentVersion < 2) {
    // Migration 1 -> 2: Split name
    const nameParts = (migratedUser.fullName || "").split(" ");
    migratedUser = {
      ...migratedUser,
      firstName: nameParts[0] || "",
      lastName: nameParts.slice(1).join(" ") || "",
      emailVerified: false,
      updatedAt: new Date(),
      schemaVersion: 2
    };
    delete migratedUser.fullName;
  }

  if (currentVersion < 3) {
    // Migration 2 -> 3: Add preferences
    migratedUser = {
      ...migratedUser,
      preferences: {
        theme: "light",
        notifications: true,
        language: "en"
      },
      schemaVersion: 3
    };
  }

  return migratedUser;
}

// Strategy 2: Batch migration
async function migrateBatchToV3(batchSize = 100) {
  let migratedCount = 0;

  while (true) {
    // Find users with old schema
    const users = await db.users
      .find({ schemaVersion: { $lt: 3 } })
      .limit(batchSize)
      .toArray();

    if (users.length === 0) break;

    // Migrate each user
    const bulkOps = users.map(user => {
      const migrated = migrateUser(user);
      return {
        replaceOne: {
          filter: { _id: user._id },
          replacement: migrated
        }
      };
    });

    await db.users.bulkWrite(bulkOps);
    migratedCount += users.length;

    console.log(`Migrated ${migratedCount} users...`);
  }

  console.log(`Migration complete. Total migrated: ${migratedCount}`);
}

// Strategy 3: Application-level handling
class User {
  constructor(data) {
    this.data = data;
    this.schemaVersion = data.schemaVersion || 1;
  }

  getFirstName() {
    if (this.schemaVersion >= 2) {
      return this.data.firstName;
    }
    // Handle v1 schema
    return (this.data.fullName || "").split(" ")[0];
  }

  getLastName() {
    if (this.schemaVersion >= 2) {
      return this.data.lastName;
    }
    // Handle v1 schema
    const parts = (this.data.fullName || "").split(" ");
    return parts.slice(1).join(" ");
  }

  getPreferences() {
    if (this.schemaVersion >= 3) {
      return this.data.preferences;
    }
    // Return defaults for older versions
    return {
      theme: "light",
      notifications: true,
      language: "en"
    };
  }
}
```

### Backward Compatibility

```javascript
// Maintain backward compatibility with views
db.createView(
  "usersCompatV1",
  "users",
  [
    {
      $project: {
        _id: 1,
        username: 1,
        email: 1,
        // Combine firstName and lastName for v1 clients
        fullName: {
          $concat: [
            { $ifNull: ["$firstName", ""] },
            " ",
            { $ifNull: ["$lastName", ""] }
          ]
        },
        createdAt: 1
      }
    }
  ]
);

// Track schema versions
db.schemaVersions.insertOne({
  collection: "users",
  versions: [
    {
      version: 1,
      description: "Original schema with fullName",
      createdAt: ISODate("2022-01-01"),
      deprecated: true,
      migrationPath: "Split fullName into firstName and lastName"
    },
    {
      version: 2,
      description: "Separated name fields, added emailVerified",
      createdAt: ISODate("2023-01-01"),
      deprecated: false,
      changes: [
        "Split fullName into firstName and lastName",
        "Added emailVerified boolean",
        "Added updatedAt timestamp"
      ]
    },
    {
      version: 3,
      description: "Added user preferences",
      createdAt: ISODate("2024-01-01"),
      deprecated: false,
      current: true,
      changes: [
        "Added preferences object with theme, notifications, and language"
      ]
    }
  ]
});
```

## Real-World Use Cases

### Social Media Platform

```javascript
// Combining multiple patterns for a social media post
{
  _id: ObjectId("..."),
  schemaVersion: 2,  // Schema versioning

  authorId: ObjectId("user123"),
  // Extended reference pattern
  authorInfo: {
    username: "johndoe",
    displayName: "John Doe",
    avatar: "https://cdn.example.com/avatars/johndoe.jpg",
    verified: true
  },

  content: "Check out this amazing sunset!",
  media: [...],
  createdAt: ISODate("2024-01-15T18:30:00Z"),

  // Subset pattern for comments
  recentComments: [
    {
      _id: ObjectId("..."),
      userId: ObjectId("user456"),
      username: "janedoe",
      text: "Beautiful!",
      createdAt: ISODate("2024-01-15T18:35:00Z")
    }
    // ... up to 10 most recent comments
  ],

  // Computed pattern for engagement metrics
  stats: {
    likes: 1547,
    comments: 89,
    shares: 23,
    views: 12453,
    engagementRate: 13.2,  // Computed
    lastUpdated: ISODate("2024-01-15T19:00:00Z")
  }
}
```

### E-Commerce Order Management

```javascript
// Order document combining patterns
{
  _id: ObjectId("..."),
  schemaVersion: 3,
  orderNumber: "ORD-2024-001234",

  customerId: ObjectId("cust789"),
  // Extended reference for customer
  customer: {
    name: "Alice Johnson",
    email: "alice@example.com",
    tier: "Gold",
    phone: "+1-555-0199"
  },

  items: [
    {
      productId: ObjectId("prod001"),
      // Extended reference for product
      product: {
        name: "Wireless Headphones",
        sku: "WH-001",
        image: "https://cdn.example.com/products/wh001.jpg"
      },
      quantity: 2,
      price: 89.99,
      subtotal: 179.98
    }
  ],

  // Computed fields
  totals: {
    subtotal: 179.98,
    tax: 14.40,
    shipping: 9.99,
    discount: 0.00,
    total: 204.37
  },

  status: "processing",
  createdAt: ISODate("2024-01-15"),

  // Subset pattern for status history
  recentStatusChanges: [
    {
      status: "processing",
      timestamp: ISODate("2024-01-15T10:30:00Z"),
      note: "Payment confirmed"
    },
    {
      status: "pending",
      timestamp: ISODate("2024-01-15T10:15:00Z"),
      note: "Order placed"
    }
  ]
}
```

## Best Practices

1. **Choose Patterns Based on Access Patterns**: Analyze how your application queries and updates data before selecting patterns.

2. **Combine Patterns Judiciously**: Multiple patterns can work together, but avoid over-complicating your schema.

3. **Monitor Data Growth**: Regularly check document sizes and collection growth to ensure patterns are working as intended.

4. **Plan for Migration**: Always include schema versioning when you anticipate schema evolution.

5. **Balance Consistency and Performance**: Extended references improve read performance but require careful update management.

6. **Document Your Patterns**: Clearly document which patterns are used and why, for team knowledge sharing.

7. **Test at Scale**: Validate pattern effectiveness with production-like data volumes.

8. **Consider Maintenance Cost**: Some patterns (like extended references) require more complex update logic.

## Chapter Summary

Intermediate data modeling patterns provide powerful tools for optimizing MongoDB applications:

- **Extended Reference Pattern**: Duplicates frequently accessed data to avoid joins, trading storage for query performance
- **Subset Pattern**: Manages large arrays by storing only relevant subsets in main documents, improving document size and query efficiency
- **Computed Pattern**: Pre-calculates expensive computations, offering multiple strategies from on-write to batch processing
- **Bucket Pattern**: Groups related documents for time-series and high-volume data, reducing document count and index overhead
- **Schema Versioning Pattern**: Enables graceful schema evolution with backward compatibility, supporting lazy or batch migration strategies

These patterns address common challenges in production MongoDB deployments and can be combined to create sophisticated, performant data models.

## Review Questions

1. **When is the Extended Reference pattern most beneficial?**
   - When data changes frequently
   - When you need real-time consistency
   - For read-heavy workloads with frequent joins
   - For write-heavy workloads

2. **What is the main advantage of the Subset pattern?**
   - Reduces document size and improves query performance
   - Eliminates the need for indexes
   - Guarantees ACID compliance
   - Simplifies update operations

3. **Which computed pattern strategy provides immediate consistency?**
   - Batch computation
   - Compute on read
   - Update on write
   - Scheduled recomputation

4. **What type of data is best suited for the Bucket pattern?**
   - User profiles
   - Time-series sensor data
   - Product catalogs
   - Shopping carts

5. **Why is schema versioning important?**
   - To improve query performance
   - To enable zero-downtime schema migrations
   - To reduce storage costs
   - To enforce data validation

6. **What is a drawback of the Extended Reference pattern?**
   - Slower read performance
   - Update complexity and potential data staleness
   - Higher storage costs only
   - Cannot be used with indexes

7. **How does the Bucket pattern reduce overhead?**
   - By compressing data
   - By reducing number of documents and indexes
   - By eliminating duplicate data
   - By using special storage engines

8. **What should you include in every document when using schema versioning?**
   - A timestamp
   - A version number or identifier
   - A backup copy
   - An index reference

9. **Which migration strategy processes documents as they are accessed?**
   - Batch migration
   - Lazy migration
   - Immediate migration
   - Scheduled migration

10. **Can multiple modeling patterns be combined in a single collection?**
    - No, only one pattern per collection
    - Yes, patterns can be combined based on requirements
    - Only if using sharding
    - Only in replica sets

**Answers**: 1-Read-heavy workloads, 2-Reduces document size, 3-Update on write, 4-Time-series data, 5-Zero-downtime migrations, 6-Update complexity, 7-Reduces document/index count, 8-Version number, 9-Lazy migration, 10-Yes, can combine patterns

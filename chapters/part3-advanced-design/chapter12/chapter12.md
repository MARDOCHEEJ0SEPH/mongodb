# Chapter 12: Advanced Aggregation and Analytics

## Overview

The MongoDB Aggregation Framework is a powerful tool for data analysis and transformation. This chapter dives deep into advanced aggregation techniques, including window functions, time-series collections, complex joins, and real-time analytics patterns. You'll learn how to build sophisticated data processing pipelines that can handle complex analytical workloads at scale.

## Learning Objectives

By the end of this chapter, you will be able to:

- Implement window functions for running calculations and analytics
- Work with time-series collections for optimized temporal data processing
- Create complex multi-collection joins with advanced $lookup patterns
- Optimize aggregation pipelines for performance
- Build real-time analytics solutions using incremental aggregation
- Design materialized views and pre-aggregated reports
- Handle distributed aggregation in sharded environments

## 12.1 Window Functions

Window functions allow you to perform calculations across sets of documents related to the current document, similar to SQL window functions.

### $setWindowFields Operator

The `$setWindowFields` stage adds computed fields based on related documents.

```javascript
// Sample sales data
db.sales.insertMany([
  { product: "Laptop", category: "Electronics", month: "2025-01", amount: 1200, quantity: 2 },
  { product: "Phone", category: "Electronics", month: "2025-01", amount: 800, quantity: 1 },
  { product: "Desk", category: "Furniture", month: "2025-01", amount: 350, quantity: 1 },
  { product: "Laptop", category: "Electronics", month: "2025-02", amount: 1500, quantity: 3 },
  { product: "Phone", category: "Electronics", month: "2025-02", amount: 850, quantity: 2 },
  { product: "Desk", category: "Furniture", month: "2025-02", amount: 400, quantity: 2 },
  { product: "Laptop", category: "Electronics", month: "2025-03", amount: 1800, quantity: 4 },
  { product: "Phone", category: "Electronics", month: "2025-03", amount: 900, quantity: 3 },
  { product: "Desk", category: "Furniture", month: "2025-03", amount: 450, quantity: 3 }
])

// Calculate running total by category
db.sales.aggregate([
  {
    $setWindowFields: {
      partitionBy: "$category",      // Separate window for each category
      sortBy: { month: 1 },          // Order within each partition
      output: {
        runningTotal: {
          $sum: "$amount",           // Accumulate amount
          window: {
            documents: ["unbounded", "current"]  // From start to current
          }
        }
      }
    }
  },
  { $sort: { category: 1, month: 1 } }
])

// Result shows running totals within each category:
/*
{ product: "Laptop", category: "Electronics", month: "2025-01",
  amount: 1200, runningTotal: 1200 }
{ product: "Phone", category: "Electronics", month: "2025-01",
  amount: 800, runningTotal: 2000 }
{ product: "Laptop", category: "Electronics", month: "2025-02",
  amount: 1500, runningTotal: 3500 }
...
{ product: "Desk", category: "Furniture", month: "2025-01",
  amount: 350, runningTotal: 350 }
{ product: "Desk", category: "Furniture", month: "2025-02",
  amount: 400, runningTotal: 750 }
...
*/
```

### Partitioning and Sorting

Control how documents are grouped and ordered for window calculations.

```javascript
// Rank products by sales within each category
db.sales.aggregate([
  {
    $setWindowFields: {
      partitionBy: "$category",
      sortBy: { amount: -1 },  // Highest sales first
      output: {
        categoryRank: {
          $rank: {}  // Assigns rank within partition
        }
      }
    }
  },
  { $match: { categoryRank: { $lte: 3 } } },  // Top 3 per category
  { $sort: { category: 1, categoryRank: 1 } }
])

// Dense rank (no gaps in ranking)
db.sales.aggregate([
  {
    $setWindowFields: {
      partitionBy: "$category",
      sortBy: { amount: -1 },
      output: {
        denseRank: {
          $denseRank: {}
        }
      }
    }
  }
])

// Document number (sequential numbering)
db.sales.aggregate([
  {
    $setWindowFields: {
      partitionBy: "$category",
      sortBy: { month: 1 },
      output: {
        monthNumber: {
          $documentNumber: {}
        }
      }
    }
  }
])
```

### Cumulative Calculations

Build cumulative metrics over ordered data.

```javascript
// Cumulative sum with percentage of total
db.sales.aggregate([
  {
    $group: {
      _id: "$month",
      totalSales: { $sum: "$amount" }
    }
  },
  { $sort: { _id: 1 } },
  {
    $setWindowFields: {
      sortBy: { _id: 1 },
      output: {
        cumulativeSales: {
          $sum: "$totalSales",
          window: { documents: ["unbounded", "current"] }
        },
        totalAllMonths: {
          $sum: "$totalSales",
          window: { documents: ["unbounded", "unbounded"] }
        }
      }
    }
  },
  {
    $project: {
      month: "$_id",
      monthSales: "$totalSales",
      cumulativeSales: 1,
      percentageOfTotal: {
        $multiply: [
          { $divide: ["$cumulativeSales", "$totalAllMonths"] },
          100
        ]
      }
    }
  }
])

// Result:
/*
{ month: "2025-01", monthSales: 2350, cumulativeSales: 2350,
  percentageOfTotal: 28.5 }
{ month: "2025-02", monthSales: 2750, cumulativeSales: 5100,
  percentageOfTotal: 61.9 }
{ month: "2025-03", monthSales: 3150, cumulativeSales: 8250,
  percentageOfTotal: 100 }
*/
```

### Moving Averages and Running Totals

Calculate metrics over sliding windows.

```javascript
// 3-month moving average
db.monthlySales.aggregate([
  { $sort: { month: 1 } },
  {
    $setWindowFields: {
      sortBy: { month: 1 },
      output: {
        movingAvg3Month: {
          $avg: "$totalSales",
          window: {
            documents: [-2, 0]  // Previous 2 months + current
          }
        }
      }
    }
  }
])

// Range-based window (last 30 days)
db.dailySales.aggregate([
  { $sort: { date: 1 } },
  {
    $setWindowFields: {
      sortBy: { date: 1 },
      output: {
        last30DaysTotal: {
          $sum: "$amount",
          window: {
            range: [-30, 0],      // 30 days back to current
            unit: "day"
          }
        }
      }
    }
  }
])

// Moving standard deviation for volatility analysis
db.stockPrices.aggregate([
  { $sort: { date: 1 } },
  {
    $setWindowFields: {
      partitionBy: "$symbol",
      sortBy: { date: 1 },
      output: {
        price20DayAvg: {
          $avg: "$closingPrice",
          window: { documents: [-19, 0] }
        },
        price20DayStdDev: {
          $stdDevPop: "$closingPrice",
          window: { documents: [-19, 0] }
        }
      }
    }
  },
  {
    $addFields: {
      volatility: {
        $divide: ["$price20DayStdDev", "$price20DayAvg"]
      }
    }
  }
])
```

### Advanced Window Patterns

Combine multiple window functions for complex analytics.

```javascript
// Sales performance analysis with multiple metrics
db.salesPeople.aggregate([
  {
    $setWindowFields: {
      partitionBy: "$region",
      sortBy: { totalSales: -1 },
      output: {
        // Ranking
        regionalRank: { $rank: {} },

        // Percentile calculation
        percentileRank: { $denseRank: {} },

        // Comparison to regional average
        regionalAverage: {
          $avg: "$totalSales",
          window: { documents: ["unbounded", "unbounded"] }
        },

        // Top performer indicator
        topPerformer: {
          $first: "$totalSales",
          window: { documents: ["unbounded", "unbounded"] }
        },

        // Distance from leader
        gapToLeader: {
          $subtract: [
            { $first: "$totalSales" },
            "$totalSales"
          ]
        }
      }
    }
  },
  {
    $addFields: {
      performanceVsAvg: {
        $subtract: [
          { $divide: ["$totalSales", "$regionalAverage"] },
          1
        ]
      },
      isTopQuartile: { $lte: ["$regionalRank", { $divide: ["$totalTeamSize", 4] }] }
    }
  }
])
```

## 12.2 Time-Series Collections

MongoDB 5.0+ provides optimized time-series collections for temporal data.

### Time-Series Collection Type

Create collections optimized for time-series workloads.

```javascript
// Create time-series collection
db.createCollection("weatherData", {
  timeseries: {
    timeField: "timestamp",        // Required: timestamp field
    metaField: "sensorId",         // Optional: metadata field
    granularity: "minutes"         // seconds, minutes, or hours
  }
})

// Insert time-series data
db.weatherData.insertMany([
  {
    sensorId: "SENSOR_001",
    location: { lat: 40.7128, lon: -74.0060 },
    timestamp: ISODate("2025-11-21T10:00:00Z"),
    temperature: 22.5,
    humidity: 65,
    pressure: 1013.25
  },
  {
    sensorId: "SENSOR_001",
    location: { lat: 40.7128, lon: -74.0060 },
    timestamp: ISODate("2025-11-21T10:01:00Z"),
    temperature: 22.6,
    humidity: 64,
    pressure: 1013.20
  },
  {
    sensorId: "SENSOR_002",
    location: { lat: 34.0522, lon: -118.2437 },
    timestamp: ISODate("2025-11-21T10:00:00Z"),
    temperature: 28.3,
    humidity: 45,
    pressure: 1015.50
  }
])

// Time-series collections automatically optimize storage
// Documents are stored in compressed buckets
```

### Automatic Bucketing

MongoDB automatically buckets time-series data for efficiency.

```javascript
// View bucket structure (internal representation)
db.system.buckets.weatherData.findOne()

// Output (simplified):
{
  "_id": ObjectId("..."),
  "control": {
    "version": 1,
    "min": {
      "timestamp": ISODate("2025-11-21T10:00:00Z"),
      "temperature": 22.5
    },
    "max": {
      "timestamp": ISODate("2025-11-21T10:59:59Z"),
      "temperature": 28.3
    }
  },
  "meta": "SENSOR_001",
  "data": {
    "timestamp": {
      "0": ISODate("2025-11-21T10:00:00Z"),
      "1": ISODate("2025-11-21T10:01:00Z")
      // ... compressed time values
    },
    "temperature": {
      "0": 22.5,
      "1": 22.6
      // ... compressed values
    }
  }
}

// Bucket span is determined by granularity:
// seconds: max 1 hour per bucket
// minutes: max 1 day per bucket
// hours: max 30 days per bucket
```

### Optimized Queries for Time-Series

Query patterns optimized for time-series collections.

```javascript
// Query recent data for a sensor
db.weatherData.find({
  sensorId: "SENSOR_001",
  timestamp: {
    $gte: ISODate("2025-11-21T10:00:00Z"),
    $lt: ISODate("2025-11-21T11:00:00Z")
  }
})

// Aggregation on time-series data
db.weatherData.aggregate([
  {
    $match: {
      timestamp: {
        $gte: ISODate("2025-11-21T00:00:00Z"),
        $lt: ISODate("2025-11-22T00:00:00Z")
      }
    }
  },
  {
    $group: {
      _id: {
        sensor: "$sensorId",
        hour: { $dateTrunc: { date: "$timestamp", unit: "hour" } }
      },
      avgTemp: { $avg: "$temperature" },
      minTemp: { $min: "$temperature" },
      maxTemp: { $max: "$temperature" },
      readings: { $sum: 1 }
    }
  },
  { $sort: { "_id.hour": 1 } }
])

// Downsampling: Reduce data resolution
db.weatherData.aggregate([
  {
    $match: {
      timestamp: {
        $gte: ISODate("2025-11-01T00:00:00Z"),
        $lt: ISODate("2025-12-01T00:00:00Z")
      }
    }
  },
  {
    $group: {
      _id: {
        sensor: "$sensorId",
        day: { $dateTrunc: { date: "$timestamp", unit: "day" } }
      },
      avgTemp: { $avg: "$temperature" },
      avgHumidity: { $avg: "$humidity" },
      samples: { $sum: 1 }
    }
  },
  { $sort: { "_id.day": 1 } }
])
```

### Granularity Settings

Choose appropriate granularity for your data pattern.

```javascript
// High-frequency financial data
db.createCollection("stockTicks", {
  timeseries: {
    timeField: "timestamp",
    metaField: "symbol",
    granularity: "seconds"  // Sub-second to minute intervals
  }
})

// IoT sensor readings
db.createCollection("sensorReadings", {
  timeseries: {
    timeField: "timestamp",
    metaField: "deviceId",
    granularity: "minutes"  // Readings every few minutes
  }
})

// Application metrics
db.createCollection("appMetrics", {
  timeseries: {
    timeField: "timestamp",
    metaField: "serverName",
    granularity: "hours"  // Hourly aggregates
  },
  expireAfterSeconds: 2592000  // Auto-delete after 30 days
})

// Expire old data automatically
db.runCommand({
  collMod: "weatherData",
  expireAfterSeconds: 7776000  // 90 days
})
```

### Time-Series with Secondary Indexes

Add indexes for optimal query performance.

```javascript
// Create indexes on time-series collections
db.weatherData.createIndex({ "sensorId": 1, "timestamp": 1 })
db.weatherData.createIndex({ "location": "2dsphere" })

// Query using indexed fields
db.weatherData.find({
  sensorId: "SENSOR_001",
  timestamp: { $gte: ISODate("2025-11-21T00:00:00Z") },
  temperature: { $gt: 25 }
}).hint({ sensorId: 1, timestamp: 1 })

// Geospatial queries on time-series data
db.weatherData.find({
  location: {
    $near: {
      $geometry: { type: "Point", coordinates: [-74.0060, 40.7128] },
      $maxDistance: 50000  // 50km
    }
  },
  timestamp: { $gte: ISODate("2025-11-21T00:00:00Z") }
})
```

## 12.3 Advanced $lookup Patterns

### Uncorrelated vs Correlated Subqueries

Different $lookup patterns for various join scenarios.

```javascript
// Sample data
db.customers.insertMany([
  { _id: 1, name: "Alice", country: "US" },
  { _id: 2, name: "Bob", country: "UK" },
  { _id: 3, name: "Charlie", country: "US" }
])

db.orders.insertMany([
  { orderId: 101, customerId: 1, amount: 250, date: ISODate("2025-11-01") },
  { orderId: 102, customerId: 1, amount: 400, date: ISODate("2025-11-15") },
  { orderId: 103, customerId: 2, amount: 150, date: ISODate("2025-11-10") },
  { orderId: 104, customerId: 3, amount: 300, date: ISODate("2025-11-20") }
])

// Uncorrelated subquery: Simple join
db.customers.aggregate([
  {
    $lookup: {
      from: "orders",
      localField: "_id",
      foreignField: "customerId",
      as: "customerOrders"
    }
  }
])

// Correlated subquery: Join with conditions
db.customers.aggregate([
  {
    $lookup: {
      from: "orders",
      let: { custId: "$_id", custCountry: "$country" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$customerId", "$$custId"] },
                { $gte: ["$amount", 200] }  // Filter in subquery
              ]
            }
          }
        },
        { $sort: { date: -1 } },
        { $limit: 5 }
      ],
      as: "largeOrders"
    }
  }
])
```

### Multiple Collection Joins

Join more than two collections together.

```javascript
// Three-way join: customers -> orders -> products
db.customers.aggregate([
  {
    $lookup: {
      from: "orders",
      localField: "_id",
      foreignField: "customerId",
      as: "orders"
    }
  },
  { $unwind: "$orders" },
  {
    $lookup: {
      from: "orderItems",
      localField: "orders._id",
      foreignField: "orderId",
      as: "orders.items"
    }
  },
  { $unwind: "$orders.items" },
  {
    $lookup: {
      from: "products",
      localField: "orders.items.productId",
      foreignField: "_id",
      as: "orders.items.productDetails"
    }
  },
  { $unwind: "$orders.items.productDetails" },
  {
    $group: {
      _id: "$_id",
      customerName: { $first: "$name" },
      orders: { $push: "$orders" },
      totalSpent: { $sum: "$orders.items.price" }
    }
  }
])

// Self-join: Employee hierarchy
db.employees.insertMany([
  { _id: 1, name: "Alice", managerId: null },
  { _id: 2, name: "Bob", managerId: 1 },
  { _id: 3, name: "Charlie", managerId: 1 },
  { _id: 4, name: "Dave", managerId: 2 }
])

db.employees.aggregate([
  {
    $lookup: {
      from: "employees",
      localField: "managerId",
      foreignField: "_id",
      as: "manager"
    }
  },
  {
    $lookup: {
      from: "employees",
      localField: "_id",
      foreignField: "managerId",
      as: "directReports"
    }
  },
  {
    $project: {
      name: 1,
      managerName: { $arrayElemAt: ["$manager.name", 0] },
      reportCount: { $size: "$directReports" },
      reportNames: "$directReports.name"
    }
  }
])
```

### Pipeline within $lookup

Execute complex aggregations within joins.

```javascript
// Customer analytics with order statistics
db.customers.aggregate([
  {
    $lookup: {
      from: "orders",
      let: { customerId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: { $eq: ["$customerId", "$$customerId"] }
          }
        },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalSpent: { $sum: "$amount" },
            avgOrderValue: { $avg: "$amount" },
            maxOrder: { $max: "$amount" },
            firstOrderDate: { $min: "$date" },
            lastOrderDate: { $max: "$date" }
          }
        }
      ],
      as: "orderStats"
    }
  },
  {
    $unwind: {
      path: "$orderStats",
      preserveNullAndEmptyArrays: true  // Keep customers with no orders
    }
  },
  {
    $addFields: {
      customerSegment: {
        $switch: {
          branches: [
            {
              case: { $gte: ["$orderStats.totalSpent", 1000] },
              then: "VIP"
            },
            {
              case: { $gte: ["$orderStats.totalSpent", 500] },
              then: "Regular"
            }
          ],
          default: "New"
        }
      }
    }
  }
])

// Product recommendations based on co-purchases
db.orders.aggregate([
  { $unwind: "$items" },
  {
    $lookup: {
      from: "orders",
      let: {
        currentProductId: "$items.productId",
        currentOrderId: "$_id"
      },
      pipeline: [
        { $unwind: "$items" },
        {
          $match: {
            $expr: {
              $and: [
                { $ne: ["$_id", "$$currentOrderId"] },
                { $eq: ["$items.productId", "$$currentProductId"] }
              ]
            }
          }
        },
        { $unwind: "$items" },
        {
          $match: {
            $expr: { $ne: ["$items.productId", "$$currentProductId"] }
          }
        },
        {
          $group: {
            _id: "$items.productId",
            frequency: { $sum: 1 }
          }
        },
        { $sort: { frequency: -1 } },
        { $limit: 5 }
      ],
      as: "frequentlyBoughtWith"
    }
  }
])
```

### Performance Optimization

Optimize $lookup operations for better performance.

```javascript
// ❌ POOR: No filtering before join
db.customers.aggregate([
  {
    $lookup: {
      from: "orders",
      localField: "_id",
      foreignField: "customerId",
      as: "orders"
    }
  }
])

// ✅ GOOD: Filter before expensive join
db.customers.aggregate([
  {
    $match: {
      country: "US",
      registrationDate: { $gte: ISODate("2025-01-01") }
    }
  },
  {
    $lookup: {
      from: "orders",
      let: { custId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$customerId", "$$custId"] },
                { $gte: ["$date", ISODate("2025-11-01")] }
              ]
            }
          }
        }
      ],
      as: "recentOrders"
    }
  }
])

// Create indexes to support joins
db.orders.createIndex({ customerId: 1, date: -1 })
db.customers.createIndex({ country: 1, registrationDate: -1 })

// Use $match early in pipeline
db.customers.aggregate([
  { $match: { country: "US" } },  // Filter early
  {
    $lookup: {
      from: "orders",
      localField: "_id",
      foreignField: "customerId",
      as: "orders"
    }
  },
  { $match: { "orders.0": { $exists: true } } }  // Only customers with orders
])

// Limit lookup results
db.customers.aggregate([
  {
    $lookup: {
      from: "orders",
      let: { custId: "$_id" },
      pipeline: [
        { $match: { $expr: { $eq: ["$customerId", "$$custId"] } } },
        { $sort: { date: -1 } },
        { $limit: 10 }  // Only get recent orders
      ],
      as: "recentOrders"
    }
  }
])
```

## 12.4 Aggregation Pipeline Optimization

### Pipeline Stage Ordering

Order stages for optimal performance.

```javascript
// ❌ POOR: Expensive operations early
db.orders.aggregate([
  { $unwind: "$items" },              // Multiplies documents
  { $lookup: { ... } },                // Expensive join
  { $match: { status: "completed" } }  // Filter should be first!
])

// ✅ GOOD: Filter early, expensive operations late
db.orders.aggregate([
  { $match: { status: "completed" } }, // Reduce dataset first
  { $match: { date: { $gte: ISODate("2025-11-01") } } },
  { $lookup: { ... } },                // Join fewer documents
  { $unwind: "$items" }                // Unwind only what's needed
])

// MongoDB's automatic optimization
db.orders.aggregate([
  { $sort: { date: -1 } },
  { $match: { status: "completed" } },
  { $limit: 100 }
])
// MongoDB automatically reorders to:
// 1. $match (uses index)
// 2. $sort (fewer documents)
// 3. $limit
```

### Index Utilization

Ensure aggregation pipelines use indexes.

```javascript
// Create supporting indexes
db.orders.createIndex({ status: 1, date: -1 })
db.orders.createIndex({ customerId: 1, date: -1 })

// Check if pipeline uses indexes
db.orders.explain("executionStats").aggregate([
  { $match: { status: "completed", date: { $gte: ISODate("2025-11-01") } } },
  { $sort: { date: -1 } },
  { $limit: 100 }
])

// Look for IXSCAN in explain output
/*
{
  "stages": [
    {
      "$cursor": {
        "queryPlanner": {
          "winningPlan": {
            "stage": "LIMIT",
            "inputStage": {
              "stage": "IXSCAN",  // ✅ Using index
              "indexName": "status_1_date_-1"
            }
          }
        }
      }
    }
  ]
}
*/

// Covered query in aggregation
db.orders.createIndex({ status: 1, date: 1, customerId: 1 })

db.orders.aggregate([
  { $match: { status: "completed" } },
  { $project: { _id: 0, customerId: 1, date: 1 } },  // Only indexed fields
  { $sort: { date: -1 } }
])
// Entire query served from index (IXSCAN + PROJECTION_COVERED)
```

### Memory Management

Handle large datasets with memory-efficient techniques.

```javascript
// Enable disk use for large aggregations
db.orders.aggregate(
  [
    { $match: { date: { $gte: ISODate("2020-01-01") } } },
    { $group: { _id: "$customerId", total: { $sum: "$amount" } } },
    { $sort: { total: -1 } }
  ],
  { allowDiskUse: true }  // Allows spilling to disk if exceeds memory
)

// Batch processing with $limit and $skip
const batchSize = 10000
let skip = 0

while (true) {
  const batch = db.orders.aggregate([
    { $match: { status: "pending" } },
    { $skip: skip },
    { $limit: batchSize },
    { $lookup: { ... } }
  ]).toArray()

  if (batch.length === 0) break

  // Process batch
  processBatch(batch)

  skip += batchSize
}

// Use $merge to output to collection instead of returning results
db.orders.aggregate([
  { $match: { date: { $gte: ISODate("2025-11-01") } } },
  {
    $group: {
      _id: { customerId: "$customerId", month: { $month: "$date" } },
      totalAmount: { $sum: "$amount" },
      orderCount: { $sum: 1 }
    }
  },
  {
    $merge: {
      into: "monthlyCustomerSummary",
      whenMatched: "replace",
      whenNotMatched: "insert"
    }
  }
])

// Pipeline stays under memory limit, results written to collection
```

### Distributed Aggregation in Sharded Clusters

Optimize aggregations for sharded environments.

```javascript
// Sharded collection
sh.shardCollection("sales.transactions", { customerId: 1 })

// ✅ GOOD: Targeted aggregation (runs on single shard)
db.transactions.aggregate([
  { $match: { customerId: "CUST123456" } },  // Includes shard key
  { $group: { _id: "$productId", total: { $sum: "$amount" } } }
])

// ❌ POOR: Scatter-gather (runs on all shards)
db.transactions.aggregate([
  { $match: { amount: { $gt: 1000 } } },  // No shard key
  { $group: { _id: "$productId", total: { $sum: "$amount" } } }
])

// Pipeline optimization in sharded clusters
db.transactions.aggregate([
  { $match: { customerId: "CUST123456" } },  // Shard targeting
  { $group: { _id: "$productId", total: { $sum: "$amount" } } }  // Runs on shard
  // Mongos merges results from shards
])

// Use $merge for sharded output
db.transactions.aggregate([
  {
    $group: {
      _id: { customerId: "$customerId", month: "$month" },
      total: { $sum: "$amount" }
    }
  },
  {
    $merge: {
      into: "customerMonthlyTotals",  // Can be sharded
      on: "_id",
      whenMatched: "replace"
    }
  }
])

// Analyze pipeline distribution
db.transactions.explain("executionStats").aggregate([
  { $match: { date: { $gte: ISODate("2025-11-01") } } },
  { $group: { _id: "$customerId", total: { $sum: "$amount" } } }
])

// Check shards involved:
// executionStats.nReturned from each shard
```

## 12.5 Real-Time Analytics Patterns

### Incremental Aggregation

Update aggregations incrementally instead of recalculating.

```javascript
// Materialized view pattern
// Collection: rawEvents
// Aggregated: dailyMetrics

// Initial aggregation
db.rawEvents.aggregate([
  {
    $match: {
      timestamp: {
        $gte: ISODate("2025-11-21T00:00:00Z"),
        $lt: ISODate("2025-11-22T00:00:00Z")
      }
    }
  },
  {
    $group: {
      _id: {
        userId: "$userId",
        eventType: "$eventType"
      },
      count: { $sum: 1 },
      lastUpdate: { $max: "$timestamp" }
    }
  },
  {
    $merge: {
      into: "dailyMetrics",
      whenMatched: "replace",
      whenNotMatched: "insert"
    }
  }
])

// Incremental update (only process new data)
const lastProcessed = db.dailyMetrics.findOne({}, { sort: { lastUpdate: -1 } }).lastUpdate

db.rawEvents.aggregate([
  {
    $match: {
      timestamp: { $gt: lastProcessed }
    }
  },
  {
    $group: {
      _id: {
        userId: "$userId",
        eventType: "$eventType"
      },
      count: { $sum: 1 },
      lastUpdate: { $max: "$timestamp" }
    }
  },
  {
    $merge: {
      into: "dailyMetrics",
      on: "_id",
      whenMatched: [
        {
          $set: {
            count: { $add: ["$count", "$$new.count"] },
            lastUpdate: "$$new.lastUpdate"
          }
        }
      ],
      whenNotMatched: "insert"
    }
  }
])
```

### On-Write Summarization

Update summaries as data is written.

```javascript
// Transaction hook pattern using change streams
const changeStream = db.orders.watch()

changeStream.on("change", async (change) => {
  if (change.operationType === "insert") {
    const order = change.fullDocument

    // Update customer summary
    await db.customerSummaries.updateOne(
      { customerId: order.customerId },
      {
        $inc: {
          totalOrders: 1,
          totalSpent: order.amount
        },
        $set: {
          lastOrderDate: order.orderDate
        }
      },
      { upsert: true }
    )

    // Update product summary
    for (const item of order.items) {
      await db.productSummaries.updateOne(
        { productId: item.productId },
        {
          $inc: {
            unitsSold: item.quantity,
            revenue: item.price * item.quantity
          }
        },
        { upsert: true }
      )
    }
  }
})

// Application-level on-write summarization
async function createOrder(orderData) {
  const session = client.startSession()

  try {
    await session.withTransaction(async () => {
      // Insert order
      await db.orders.insertOne(orderData, { session })

      // Update summaries in same transaction
      await db.dailySummary.updateOne(
        { date: orderData.date },
        {
          $inc: {
            totalOrders: 1,
            totalRevenue: orderData.amount
          }
        },
        { session, upsert: true }
      )
    })
  } finally {
    await session.endSession()
  }
}
```

### Pre-Aggregated Reports

Maintain pre-computed reports for fast access.

```javascript
// Scheduled aggregation job (runs hourly)
function updateHourlyReports() {
  const currentHour = new Date()
  currentHour.setMinutes(0, 0, 0)

  const prevHour = new Date(currentHour)
  prevHour.setHours(prevHour.getHours() - 1)

  db.events.aggregate([
    {
      $match: {
        timestamp: {
          $gte: prevHour,
          $lt: currentHour
        }
      }
    },
    {
      $facet: {
        // Multiple reports in one pass
        byUser: [
          { $group: { _id: "$userId", eventCount: { $sum: 1 } } }
        ],
        byEventType: [
          { $group: { _id: "$eventType", count: { $sum: 1 } } }
        ],
        byRegion: [
          { $group: { _id: "$region", revenue: { $sum: "$amount" } } }
        ]
      }
    },
    {
      $project: {
        hour: currentHour,
        userStats: "$byUser",
        eventStats: "$byEventType",
        regionStats: "$byRegion"
      }
    },
    {
      $merge: {
        into: "hourlyReports",
        whenMatched: "replace",
        whenNotMatched: "insert"
      }
    }
  ])
}

// Query pre-aggregated report (fast)
db.hourlyReports.find({
  hour: { $gte: ISODate("2025-11-21T00:00:00Z") }
}).sort({ hour: 1 })
```

### Change Streams for Real-Time Processing

Process data changes in real-time for analytics.

```javascript
// Real-time dashboard updates
const pipeline = [
  {
    $match: {
      operationType: { $in: ["insert", "update"] },
      "fullDocument.status": "completed"
    }
  }
]

const changeStream = db.orders.watch(pipeline)

changeStream.on("change", (change) => {
  const order = change.fullDocument

  // Update real-time metrics
  updateDashboard({
    totalRevenue: order.amount,
    orderCount: 1,
    timestamp: new Date()
  })

  // Trigger alerts
  if (order.amount > 10000) {
    sendAlert("Large order detected", order)
  }
})

// Aggregated change stream processing
const aggregatedChanges = db.orders.watch([
  { $match: { operationType: "insert" } },
  {
    $group: {
      _id: {
        $dateTrunc: {
          date: "$clusterTime",
          unit: "minute"
        }
      },
      orders: { $sum: 1 },
      revenue: { $sum: "$fullDocument.amount" }
    }
  }
])

aggregatedChanges.on("change", (minuteStats) => {
  // Update real-time metrics every minute
  console.log(`Last minute: ${minuteStats.orders} orders, $${minuteStats.revenue} revenue`)
})
```

## Real-World Use Cases

### E-Commerce Analytics Dashboard

```javascript
// Real-time sales dashboard
db.orders.aggregate([
  {
    $match: {
      orderDate: {
        $gte: ISODate("2025-11-21T00:00:00Z"),
        $lt: ISODate("2025-11-22T00:00:00Z")
      }
    }
  },
  {
    $facet: {
      // Sales over time
      hourlySales: [
        {
          $group: {
            _id: { $dateTrunc: { date: "$orderDate", unit: "hour" } },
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
            units: { $sum: "$items.quantity" },
            revenue: { $sum: "$items.totalPrice" }
          }
        },
        { $sort: { revenue: -1 } },
        { $limit: 10 }
      ],

      // Customer segments
      customerSegments: [
        {
          $group: {
            _id: "$customerId",
            orderValue: { $sum: "$totalAmount" }
          }
        },
        {
          $bucket: {
            groupBy: "$orderValue",
            boundaries: [0, 100, 500, 1000, 10000],
            default: "VIP",
            output: {
              customers: { $sum: 1 },
              totalRevenue: { $sum: "$orderValue" }
            }
          }
        }
      ]
    }
  }
])
```

### Financial Time-Series Analysis

```javascript
// Stock price analysis with technical indicators
db.stockPrices.aggregate([
  { $match: { symbol: "AAPL" } },
  { $sort: { date: 1 } },
  {
    $setWindowFields: {
      sortBy: { date: 1 },
      output: {
        // Simple Moving Averages
        sma20: {
          $avg: "$close",
          window: { documents: [-19, 0] }
        },
        sma50: {
          $avg: "$close",
          window: { documents: [-49, 0] }
        },

        // Bollinger Bands
        stdDev20: {
          $stdDevPop: "$close",
          window: { documents: [-19, 0] }
        },

        // Rate of Change
        priceChange: {
          $subtract: [
            "$close",
            {
              $first: "$close",
              window: { documents: [-20, -20] }
            }
          ]
        }
      }
    }
  },
  {
    $addFields: {
      upperBand: { $add: ["$sma20", { $multiply: ["$stdDev20", 2] }] },
      lowerBand: { $subtract: ["$sma20", { $multiply: ["$stdDev20", 2] }] },
      goldenCross: { $gt: ["$sma20", "$sma50"] }
    }
  }
])
```

## Chapter Summary

Advanced aggregation and analytics in MongoDB provide powerful capabilities for data processing and analysis:

1. **Window Functions**: Enable running calculations, rankings, and cumulative metrics with $setWindowFields.

2. **Time-Series Collections**: Optimized storage and queries for temporal data with automatic bucketing.

3. **Advanced $lookup**: Perform complex multi-collection joins with correlated subqueries and pipeline processing.

4. **Pipeline Optimization**: Order stages strategically, use indexes, and manage memory for optimal performance.

5. **Real-Time Analytics**: Implement incremental aggregation, on-write summarization, and change streams for live data processing.

6. **Distributed Aggregation**: Understand how pipelines execute in sharded clusters for scalability.

Mastering these techniques enables you to build sophisticated analytics solutions that scale with your data.

## Review Questions

1. **What is the purpose of the $setWindowFields operator?**
   - Performs calculations across sets of related documents (window functions)

2. **What are the three granularity options for time-series collections?**
   - seconds, minutes, and hours

3. **What is the difference between uncorrelated and correlated $lookup?**
   - Uncorrelated uses simple field matching; correlated uses pipeline with variables

4. **Why should $match appear early in aggregation pipelines?**
   - Reduces dataset size early, improving performance of subsequent stages

5. **What does allowDiskUse do in aggregations?**
   - Allows pipeline to spill to disk when exceeding memory limit (100MB default)

6. **How do time-series collections optimize storage?**
   - Automatically bucket and compress data based on time granularity

7. **What is incremental aggregation?**
   - Processing only new data since last aggregation instead of full recalculation

8. **How can you ensure aggregation pipeline uses indexes?**
   - Use $match early, check explain() output for IXSCAN, create supporting indexes

9. **What is the benefit of on-write summarization?**
   - Maintains pre-computed summaries in real-time as data is written

10. **How do window functions differ from regular $group?**
    - Window functions preserve individual documents while adding computed fields; $group collapses documents

## Hands-On Exercises

1. Build a sales analytics pipeline with window functions for running totals
2. Create a time-series collection for IoT data and analyze patterns
3. Implement a multi-collection join with product recommendations
4. Optimize a slow aggregation pipeline using explain()
5. Build an incremental aggregation system for real-time metrics
6. Create a financial analysis pipeline with moving averages
7. Implement change stream processing for live dashboard updates
8. Design pre-aggregated reports with scheduled updates

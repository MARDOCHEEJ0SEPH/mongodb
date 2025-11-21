# Chapter 13: Change Streams and Real-Time Data

## Overview

Change streams provide a powerful mechanism for applications to react to data changes in real-time. Built on MongoDB's replication oplog, change streams allow you to watch for changes to documents, collections, or entire databases and respond immediately. This chapter explores how to implement change streams for real-time notifications, data synchronization, audit trails, cache invalidation, and event-driven architectures.

## Learning Objectives

By the end of this chapter, you will be able to:

- Understand change stream architecture and how it leverages the oplog
- Implement change streams for collections, databases, and clusters
- Filter change events using aggregation pipelines
- Handle resume tokens for fault-tolerant change stream processing
- Build real-time notification systems
- Implement data synchronization across systems
- Create audit trails with change streams
- Design event-driven microservices architectures
- Optimize change stream performance and scalability

## 13.1 Change Streams Architecture

### Oplog-Based Change Detection

Change streams are built on top of MongoDB's replication oplog, providing a reliable stream of data changes.

```javascript
// The oplog is a capped collection that records all write operations
// Located in: local.oplog.rs

// View recent oplog entries (on replica set member)
use local
db.oplog.rs.find().sort({ $natural: -1 }).limit(5).pretty()

// Example oplog entry:
{
  "ts": Timestamp(1700567890, 1),
  "t": NumberLong(1),
  "h": NumberLong("-1234567890"),
  "v": 2,
  "op": "i",  // Insert operation
  "ns": "ecommerce.orders",
  "o": {  // The actual document
    "_id": ObjectId("..."),
    "customerId": "CUST123",
    "total": 99.99
  }
}

// Change streams provide a higher-level abstraction:
// - Filters out internal operations
// - Provides structured change events
// - Supports resume tokens
// - Works across sharded clusters
```

### Change Stream Pipeline

Change streams return a stream of change events in a structured format.

```javascript
// Open a change stream
const changeStream = db.orders.watch()

// Change event structure
changeStream.on("change", (change) => {
  console.log(JSON.stringify(change, null, 2))
})

// Example change event for insert:
{
  "_id": {
    "_data": "8264B5C3F2000000012B022C0100296..."  // Resume token
  },
  "operationType": "insert",
  "clusterTime": Timestamp(1700567890, 1),
  "fullDocument": {
    "_id": ObjectId("655c3f2a1234567890abcdef"),
    "customerId": "CUST123",
    "items": [...],
    "total": 99.99,
    "status": "pending"
  },
  "ns": {
    "db": "ecommerce",
    "coll": "orders"
  },
  "documentKey": {
    "_id": ObjectId("655c3f2a1234567890abcdef")
  }
}

// Example change event for update:
{
  "_id": { "_data": "..." },
  "operationType": "update",
  "clusterTime": Timestamp(1700567900, 1),
  "ns": { "db": "ecommerce", "coll": "orders" },
  "documentKey": { "_id": ObjectId("655c3f2a1234567890abcdef") },
  "updateDescription": {
    "updatedFields": {
      "status": "completed",
      "completedAt": ISODate("2025-11-21T10:30:00Z")
    },
    "removedFields": [],
    "truncatedArrays": []
  }
}

// Example change event for delete:
{
  "_id": { "_data": "..." },
  "operationType": "delete",
  "clusterTime": Timestamp(1700567910, 1),
  "ns": { "db": "ecommerce", "coll": "orders" },
  "documentKey": { "_id": ObjectId("655c3f2a1234567890abcdef") }
}
```

### Resume Tokens

Resume tokens allow change streams to continue from where they left off after interruptions.

```javascript
// Save resume token for fault tolerance
let resumeToken = null

const changeStream = db.orders.watch()

changeStream.on("change", (change) => {
  // Save resume token
  resumeToken = change._id

  // Process change
  processChange(change)

  // Persist resume token to storage
  saveResumeToken(resumeToken)
})

changeStream.on("error", (error) => {
  console.error("Change stream error:", error)
  // Restart from last known position
  restartChangeStream(resumeToken)
})

// Restart change stream from resume token
function restartChangeStream(token) {
  const options = token ? { resumeAfter: token } : {}
  const newStream = db.orders.watch([], options)

  newStream.on("change", (change) => {
    resumeToken = change._id
    processChange(change)
    saveResumeToken(resumeToken)
  })

  return newStream
}

// Alternative: Start from specific timestamp
const changeStream = db.orders.watch([], {
  startAtOperationTime: Timestamp(1700567890, 1)
})

// Alternative: Start after specific change (MongoDB 4.2+)
const changeStream = db.orders.watch([], {
  startAfter: lastKnownResumeToken
})
```

### Change Event Structure

Understanding the complete change event schema.

```javascript
// Full change event structure
{
  // Unique identifier and resume token
  "_id": {
    "_data": "82655C3F2A00000001..."
  },

  // Type of operation
  "operationType": "insert" | "update" | "replace" | "delete" | "invalidate" | "drop" | "rename" | "dropDatabase",

  // Cluster timestamp
  "clusterTime": Timestamp(1700567890, 1),

  // Transaction info (if part of transaction)
  "txnNumber": NumberLong(1),
  "lsid": {
    "id": UUID("..."),
    "uid": BinData(...)
  },

  // Namespace
  "ns": {
    "db": "ecommerce",
    "coll": "orders"
  },

  // Document identifier
  "documentKey": {
    "_id": ObjectId("..."),
    // Includes shard key fields in sharded clusters
    "customerId": "CUST123"
  },

  // For insert/replace: full document
  "fullDocument": { ... },

  // For update: changed fields
  "updateDescription": {
    "updatedFields": { ... },
    "removedFields": [...],
    "truncatedArrays": [...]
  },

  // For pre-images (MongoDB 6.0+)
  "fullDocumentBeforeChange": { ... }
}
```

## 13.2 Implementing Change Streams

### Opening Change Streams

Watch changes at different levels of granularity.

```javascript
// 1. Watch a single collection
const collectionStream = db.orders.watch()

collectionStream.on("change", (change) => {
  console.log("Order changed:", change.documentKey._id)
})

// 2. Watch an entire database
const databaseStream = db.watch()

databaseStream.on("change", (change) => {
  console.log(`Change in ${change.ns.coll}:`, change.operationType)
})

// 3. Watch entire cluster (MongoDB 4.0+)
const client = new MongoClient(uri)
const clusterStream = client.watch()

clusterStream.on("change", (change) => {
  console.log(`Change in ${change.ns.db}.${change.ns.coll}`)
})

// 4. Watch with options
const stream = db.orders.watch([], {
  fullDocument: "updateLookup",  // Include full document on updates
  fullDocumentBeforeChange: "whenAvailable",  // Include pre-image (6.0+)
  maxAwaitTimeMS: 1000,  // Max time to wait for changes
  batchSize: 100  // Number of changes per batch
})
```

### Filtering Change Events

Use aggregation pipelines to filter change events.

```javascript
// Filter by operation type
const insertStream = db.orders.watch([
  {
    $match: {
      operationType: "insert"
    }
  }
])

// Filter by field values
const highValueOrderStream = db.orders.watch([
  {
    $match: {
      operationType: "insert",
      "fullDocument.total": { $gt: 1000 }
    }
  }
])

// Filter by multiple conditions
const completedOrderStream = db.orders.watch([
  {
    $match: {
      $or: [
        { operationType: "insert" },
        {
          operationType: "update",
          "updateDescription.updatedFields.status": "completed"
        }
      ]
    }
  }
])

// Complex filtering with nested fields
const premiumCustomerStream = db.orders.watch([
  {
    $match: {
      operationType: "insert",
      "fullDocument.customer.tier": "premium",
      "fullDocument.total": { $gt: 500 }
    }
  },
  {
    $project: {
      _id: 1,
      orderId: "$fullDocument._id",
      customerId: "$fullDocument.customerId",
      total: "$fullDocument.total",
      timestamp: "$clusterTime"
    }
  }
])

// Filter updates to specific fields
const statusChangeStream = db.orders.watch([
  {
    $match: {
      operationType: "update",
      "updateDescription.updatedFields.status": { $exists: true }
    }
  }
])

statusChangeStream.on("change", (change) => {
  const newStatus = change.updateDescription.updatedFields.status
  console.log(`Order ${change.documentKey._id} status changed to: ${newStatus}`)
})
```

### Watching Collections, Databases, and Clusters

Different scopes for change streams.

```javascript
// Collection-level change stream
const collStream = db.products.watch([
  {
    $match: {
      $or: [
        { operationType: "insert" },
        { operationType: "delete" },
        {
          operationType: "update",
          "updateDescription.updatedFields.price": { $exists: true }
        }
      ]
    }
  }
])

collStream.on("change", (change) => {
  if (change.operationType === "update") {
    invalidateProductCache(change.documentKey._id)
  }
})

// Database-level change stream (watch all collections)
const dbStream = db.watch([
  {
    $match: {
      "ns.coll": { $in: ["orders", "payments", "shipments"] }
    }
  }
])

dbStream.on("change", (change) => {
  const collection = change.ns.coll
  console.log(`Change in ${collection}:`, change.operationType)

  // Route to appropriate handler
  switch (collection) {
    case "orders":
      handleOrderChange(change)
      break
    case "payments":
      handlePaymentChange(change)
      break
    case "shipments":
      handleShipmentChange(change)
      break
  }
})

// Cluster-level change stream (watch all databases)
const client = new MongoClient(uri)
const clusterStream = client.watch([
  {
    $match: {
      "ns.db": { $in: ["ecommerce", "analytics"] }
    }
  }
])

clusterStream.on("change", (change) => {
  console.log(`Cluster change: ${change.ns.db}.${change.ns.coll}`)

  // Replicate to data warehouse
  replicateToWarehouse(change)
})
```

### Change Stream Cursors

Work with change stream cursors programmatically.

```javascript
// Using Node.js driver
const { MongoClient } = require('mongodb')

async function watchOrders() {
  const client = new MongoClient(uri)

  try {
    await client.connect()
    const db = client.db('ecommerce')
    const collection = db.collection('orders')

    // Open change stream
    const changeStream = collection.watch()

    // Iterate cursor
    while (await changeStream.hasNext()) {
      const change = await changeStream.next()
      console.log('Change detected:', change)

      // Process change
      await processChange(change)
    }
  } finally {
    await client.close()
  }
}

// With async iteration
async function watchOrdersAsync() {
  const client = new MongoClient(uri)

  try {
    await client.connect()
    const changeStream = client.db('ecommerce').collection('orders').watch()

    for await (const change of changeStream) {
      console.log('Change:', change.operationType)
      await processChange(change)
    }
  } finally {
    await client.close()
  }
}

// Manual cursor control
async function watchWithManualControl() {
  const client = new MongoClient(uri)
  await client.connect()

  const changeStream = client.db('ecommerce').collection('orders').watch()

  // Check if stream is closed
  console.log('Stream closed:', changeStream.closed)

  // Close stream manually
  setTimeout(() => {
    changeStream.close()
    console.log('Stream closed after timeout')
  }, 60000)  // Close after 1 minute

  try {
    for await (const change of changeStream) {
      await processChange(change)
    }
  } catch (error) {
    if (error.code === 280) {  // Change stream closed
      console.log('Change stream was closed')
    }
  }
}
```

## 13.3 Change Stream Use Cases

### Real-Time Notifications

Send notifications when data changes.

```javascript
// Email notification system
const orderStream = db.orders.watch([
  {
    $match: {
      operationType: "update",
      "updateDescription.updatedFields.status": { $exists: true }
    }
  }
])

orderStream.on("change", async (change) => {
  const orderId = change.documentKey._id
  const newStatus = change.updateDescription.updatedFields.status

  // Get full order details
  const order = await db.orders.findOne({ _id: orderId })

  // Send notification based on status
  switch (newStatus) {
    case "shipped":
      await sendEmail(order.customerEmail, {
        subject: `Order ${orderId} has been shipped!`,
        body: `Your order is on the way. Tracking: ${order.trackingNumber}`
      })
      break

    case "delivered":
      await sendEmail(order.customerEmail, {
        subject: `Order ${orderId} delivered`,
        body: "Your order has been delivered. Thank you for your purchase!"
      })
      break

    case "cancelled":
      await sendEmail(order.customerEmail, {
        subject: `Order ${orderId} cancelled`,
        body: "Your order has been cancelled. Refund will be processed within 3-5 days."
      })
      break
  }
})

// Push notification system
const userActivityStream = db.posts.watch([
  {
    $match: {
      $or: [
        { operationType: "insert" },
        {
          operationType: "update",
          "updateDescription.updatedFields.likes": { $exists: true }
        }
      ]
    }
  }
])

userActivityStream.on("change", async (change) => {
  if (change.operationType === "insert") {
    const post = change.fullDocument

    // Notify followers of new post
    const followers = await db.followers.find({ userId: post.authorId }).toArray()

    for (const follower of followers) {
      await sendPushNotification(follower.userId, {
        title: "New post from someone you follow",
        body: post.content.substring(0, 100),
        data: { postId: post._id }
      })
    }
  }
})
```

### Data Synchronization

Sync data across different systems.

```javascript
// Sync to search index (Elasticsearch)
const productStream = db.products.watch()

productStream.on("change", async (change) => {
  const { operationType, documentKey, fullDocument } = change

  switch (operationType) {
    case "insert":
    case "replace":
      // Index new/replaced document
      await elasticsearchClient.index({
        index: 'products',
        id: documentKey._id.toString(),
        body: {
          name: fullDocument.name,
          description: fullDocument.description,
          price: fullDocument.price,
          category: fullDocument.category,
          tags: fullDocument.tags
        }
      })
      break

    case "update":
      // Update existing document
      await elasticsearchClient.update({
        index: 'products',
        id: documentKey._id.toString(),
        body: {
          doc: change.updateDescription.updatedFields
        }
      })
      break

    case "delete":
      // Remove from index
      await elasticsearchClient.delete({
        index: 'products',
        id: documentKey._id.toString()
      })
      break
  }
})

// Sync to cache (Redis)
const userStream = db.users.watch([
  {
    $match: {
      operationType: { $in: ["insert", "update", "replace", "delete"] }
    }
  }
])

userStream.on("change", async (change) => {
  const userId = change.documentKey._id.toString()

  if (change.operationType === "delete") {
    // Remove from cache
    await redisClient.del(`user:${userId}`)
  } else {
    // Update cache
    const user = change.fullDocument ||
                 await db.users.findOne({ _id: change.documentKey._id })

    await redisClient.setex(
      `user:${userId}`,
      3600,  // 1 hour TTL
      JSON.stringify(user)
    )
  }
})

// Cross-region data replication
const sourceStream = sourceDb.orders.watch()

sourceStream.on("change", async (change) => {
  const { operationType, documentKey, fullDocument, updateDescription } = change

  try {
    switch (operationType) {
      case "insert":
        await targetDb.orders.insertOne({
          ...fullDocument,
          _replicatedFrom: "region-us-east",
          _replicatedAt: new Date()
        })
        break

      case "update":
        await targetDb.orders.updateOne(
          { _id: documentKey._id },
          { $set: updateDescription.updatedFields }
        )
        break

      case "replace":
        await targetDb.orders.replaceOne(
          { _id: documentKey._id },
          fullDocument
        )
        break

      case "delete":
        await targetDb.orders.deleteOne({ _id: documentKey._id })
        break
    }
  } catch (error) {
    console.error("Replication error:", error)
    // Log for manual reconciliation
    await db.replicationErrors.insertOne({
      change,
      error: error.message,
      timestamp: new Date()
    })
  }
})
```

### Audit Trails

Track all changes for compliance and auditing.

```javascript
// Comprehensive audit trail
const auditStream = db.watch([
  {
    $match: {
      "ns.db": "finance",
      operationType: { $in: ["insert", "update", "delete", "replace"] }
    }
  }
])

auditStream.on("change", async (change) => {
  const auditEntry = {
    timestamp: new Date(),
    clusterTime: change.clusterTime,
    operationType: change.operationType,
    database: change.ns.db,
    collection: change.ns.coll,
    documentId: change.documentKey._id,
    userId: getCurrentUserId(),  // From application context
    ipAddress: getCurrentIpAddress(),
    changes: null
  }

  // Capture change details
  if (change.operationType === "insert" || change.operationType === "replace") {
    auditEntry.newDocument = change.fullDocument
  } else if (change.operationType === "update") {
    auditEntry.changes = {
      updated: change.updateDescription.updatedFields,
      removed: change.updateDescription.removedFields
    }
  }

  // Store in audit collection
  await db.auditLog.insertOne(auditEntry)

  // Alert on sensitive operations
  if (change.ns.coll === "accounts" && change.operationType === "delete") {
    await sendSecurityAlert({
      severity: "HIGH",
      message: `Account ${change.documentKey._id} was deleted`,
      user: auditEntry.userId,
      timestamp: auditEntry.timestamp
    })
  }
})

// Financial transaction audit with pre/post images
db.runCommand({
  collMod: "transactions",
  changeStreamPreAndPostImages: { enabled: true }
})

const txnStream = db.transactions.watch([], {
  fullDocument: "updateLookup",
  fullDocumentBeforeChange: "whenAvailable"
})

txnStream.on("change", async (change) => {
  if (change.operationType === "update") {
    const auditRecord = {
      transactionId: change.documentKey._id,
      timestamp: new Date(),
      before: change.fullDocumentBeforeChange,
      after: change.fullDocument,
      fieldChanges: change.updateDescription.updatedFields,
      performedBy: getCurrentUserId()
    }

    // Store complete audit trail
    await db.transactionAudit.insertOne(auditRecord)

    // Check for suspicious changes
    if (auditRecord.before.amount !== auditRecord.after.amount) {
      await flagForReview({
        transactionId: change.documentKey._id,
        reason: "Amount modified",
        before: auditRecord.before.amount,
        after: auditRecord.after.amount
      })
    }
  }
})
```

### Cache Invalidation

Automatically invalidate caches when data changes.

```javascript
// Selective cache invalidation
const productStream = db.products.watch([
  {
    $match: {
      operationType: { $in: ["update", "delete", "replace"] }
    }
  }
])

productStream.on("change", async (change) => {
  const productId = change.documentKey._id.toString()

  // Invalidate specific cache entries
  await cache.del(`product:${productId}`)
  await cache.del(`product:${productId}:details`)

  // Invalidate related caches
  if (change.operationType === "update" &&
      change.updateDescription.updatedFields.category) {
    const oldCategory = await getOldCategory(productId)
    const newCategory = change.updateDescription.updatedFields.category

    await cache.del(`category:${oldCategory}:products`)
    await cache.del(`category:${newCategory}:products`)
  }

  // Invalidate search results
  if (change.operationType === "delete") {
    await cache.del("search:*")  // Clear all search caches
  }
})

// Smart cache warming
const popularProductStream = db.products.watch([
  {
    $match: {
      "fullDocument.popularity": { $gt: 0.8 },
      operationType: { $in: ["insert", "update", "replace"] }
    }
  }
])

popularProductStream.on("change", async (change) => {
  const product = change.fullDocument ||
                  await db.products.findOne({ _id: change.documentKey._id })

  // Pre-warm cache with updated data
  await cache.setex(
    `product:${product._id}`,
    3600,
    JSON.stringify(product)
  )

  // Pre-warm related queries
  await cache.setex(
    `category:${product.category}:featured`,
    3600,
    JSON.stringify(await getFeaturedProducts(product.category))
  )
})
```

### Microservices Event Propagation

Implement event-driven architecture across microservices.

```javascript
// Order service publishes events via change streams
class OrderEventPublisher {
  constructor(mongoClient, messageBroker) {
    this.db = mongoClient.db('orders')
    this.broker = messageBroker
    this.startWatching()
  }

  startWatching() {
    const changeStream = this.db.collection('orders').watch([
      {
        $match: {
          operationType: { $in: ["insert", "update"] }
        }
      }
    ])

    changeStream.on("change", async (change) => {
      await this.publishEvent(change)
    })
  }

  async publishEvent(change) {
    const { operationType, fullDocument, updateDescription, documentKey } = change

    let event = {
      eventId: change._id._data,
      timestamp: new Date(),
      orderId: documentKey._id
    }

    if (operationType === "insert") {
      event.type = "OrderCreated"
      event.data = fullDocument
    } else if (operationType === "update") {
      if (updateDescription.updatedFields.status) {
        event.type = `OrderStatus${capitalize(updateDescription.updatedFields.status)}`
        event.data = {
          orderId: documentKey._id,
          newStatus: updateDescription.updatedFields.status,
          previousStatus: await this.getPreviousStatus(documentKey._id)
        }
      }
    }

    // Publish to message broker
    await this.broker.publish('order.events', event)
  }
}

// Inventory service subscribes to order events
class InventoryService {
  constructor(mongoClient) {
    this.db = mongoClient.db('inventory')
    this.setupOrderListener()
  }

  setupOrderListener() {
    // Listen to external orders database
    const ordersDb = this.db.client.db('orders')

    const orderStream = ordersDb.collection('orders').watch([
      {
        $match: {
          operationType: "insert"
        }
      }
    ])

    orderStream.on("change", async (change) => {
      await this.reserveInventory(change.fullDocument)
    })
  }

  async reserveInventory(order) {
    for (const item of order.items) {
      await this.db.collection('products').updateOne(
        {
          _id: item.productId,
          quantityAvailable: { $gte: item.quantity }
        },
        {
          $inc: {
            quantityAvailable: -item.quantity,
            quantityReserved: item.quantity
          }
        }
      )
    }
  }
}

// Notification service subscribes to multiple event streams
class NotificationService {
  constructor(mongoClient) {
    this.setupListeners(mongoClient)
  }

  setupListeners(client) {
    // Watch orders
    client.db('orders').collection('orders').watch([
      {
        $match: {
          "updateDescription.updatedFields.status": { $exists: true }
        }
      }
    ]).on("change", (change) => this.handleOrderStatusChange(change))

    // Watch payments
    client.db('payments').collection('transactions').watch([
      {
        $match: {
          operationType: "insert",
          "fullDocument.status": "completed"
        }
      }
    ]).on("change", (change) => this.handlePaymentCompleted(change))

    // Watch shipments
    client.db('logistics').collection('shipments').watch([
      {
        $match: {
          operationType: "insert"
        }
      }
    ]).on("change", (change) => this.handleShipmentCreated(change))
  }

  async handleOrderStatusChange(change) {
    // Send appropriate notification
  }

  async handlePaymentCompleted(change) {
    // Send payment confirmation
  }

  async handleShipmentCreated(change) {
    // Send shipping notification
  }
}
```

## 13.4 Error Handling and Resilience

### Resume Token Management

Implement robust resume token handling.

```javascript
// Resume token storage and recovery
class ResilientChangeStreamProcessor {
  constructor(collection, handler) {
    this.collection = collection
    this.handler = handler
    this.resumeToken = this.loadResumeToken()
    this.start()
  }

  loadResumeToken() {
    try {
      const stored = fs.readFileSync('resume-token.json', 'utf8')
      return JSON.parse(stored).token
    } catch (error) {
      return null
    }
  }

  saveResumeToken(token) {
    fs.writeFileSync('resume-token.json', JSON.stringify({
      token,
      savedAt: new Date()
    }))
  }

  start() {
    const options = {}

    if (this.resumeToken) {
      options.startAfter = this.resumeToken
      console.log('Resuming from saved token')
    } else {
      console.log('Starting fresh change stream')
    }

    this.changeStream = this.collection.watch([], options)

    this.changeStream.on("change", async (change) => {
      try {
        await this.handler(change)
        this.resumeToken = change._id
        this.saveResumeToken(this.resumeToken)
      } catch (error) {
        console.error('Error processing change:', error)
        // Don't save token if processing failed
        // Will retry on restart
      }
    })

    this.changeStream.on("error", (error) => {
      console.error('Change stream error:', error)
      this.handleError(error)
    })
  }

  handleError(error) {
    // Restart with backoff
    setTimeout(() => {
      console.log('Restarting change stream...')
      this.start()
    }, 5000)
  }

  async close() {
    if (this.changeStream) {
      await this.changeStream.close()
    }
  }
}

// Usage
const processor = new ResilientChangeStreamProcessor(
  db.collection('orders'),
  async (change) => {
    console.log('Processing:', change.operationType)
    await processOrder(change)
  }
)
```

### Handling Network Interruptions

Implement retry logic and exponential backoff.

```javascript
// Robust change stream with automatic reconnection
class RobustChangeStream {
  constructor(collection, pipeline, handler, options = {}) {
    this.collection = collection
    this.pipeline = pipeline
    this.handler = handler
    this.options = options
    this.maxRetries = options.maxRetries || 10
    this.retryCount = 0
    this.resumeToken = null
    this.start()
  }

  start() {
    try {
      const watchOptions = {
        ...this.options,
        ...(this.resumeToken && { startAfter: this.resumeToken })
      }

      this.stream = this.collection.watch(this.pipeline, watchOptions)
      this.retryCount = 0  // Reset on successful start

      this.stream.on("change", async (change) => {
        this.resumeToken = change._id

        try {
          await this.handler(change)
        } catch (error) {
          console.error('Handler error:', error)
          // Continue stream, log error
          await this.logError(change, error)
        }
      })

      this.stream.on("error", (error) => {
        this.handleStreamError(error)
      })

      this.stream.on("end", () => {
        console.log('Stream ended, restarting...')
        this.restart()
      })

      console.log('Change stream started successfully')
    } catch (error) {
      console.error('Failed to start change stream:', error)
      this.restart()
    }
  }

  handleStreamError(error) {
    console.error('Stream error:', error.message)

    if (error.code === 280) {
      // Invalid resume token - start fresh
      console.log('Invalid resume token, starting fresh')
      this.resumeToken = null
      this.restart()
    } else if (error.code === 133) {
      // FailedToParse - pipeline issue
      console.error('Pipeline parsing error, not retrying')
    } else {
      // Network or other transient error
      this.restart()
    }
  }

  restart() {
    if (this.retryCount >= this.maxRetries) {
      console.error('Max retries reached, giving up')
      return
    }

    this.retryCount++
    const delay = Math.min(1000 * Math.pow(2, this.retryCount), 30000)

    console.log(`Restarting in ${delay}ms (attempt ${this.retryCount})`)

    setTimeout(() => {
      this.start()
    }, delay)
  }

  async logError(change, error) {
    await this.collection.db.collection('changeStreamErrors').insertOne({
      change,
      error: error.message,
      stack: error.stack,
      timestamp: new Date()
    })
  }

  close() {
    if (this.stream) {
      this.stream.close()
    }
  }
}
```

### Change Stream Timeout Configuration

Configure timeouts appropriately.

```javascript
// Configure timeout settings
const changeStream = db.orders.watch([], {
  maxAwaitTimeMS: 1000,  // Max time to wait for changes (default: infinite)
  batchSize: 100         // Documents per batch
})

// Heartbeat monitoring
class HeartbeatChangeStream {
  constructor(collection) {
    this.collection = collection
    this.lastHeartbeat = Date.now()
    this.heartbeatInterval = 30000  // 30 seconds
    this.start()
    this.startHeartbeatMonitor()
  }

  start() {
    this.stream = this.collection.watch()

    this.stream.on("change", (change) => {
      this.lastHeartbeat = Date.now()
      this.processChange(change)
    })
  }

  startHeartbeatMonitor() {
    this.monitor = setInterval(() => {
      const timeSinceLastbeat = Date.now() - this.lastHeartbeat

      if (timeSinceLastbeat > this.heartbeatInterval * 2) {
        console.warn('No heartbeat received, stream may be dead')
        this.restart()
      }
    }, this.heartbeatInterval)
  }

  restart() {
    if (this.stream) {
      this.stream.close()
    }
    this.start()
  }

  close() {
    if (this.monitor) {
      clearInterval(this.monitor)
    }
    if (this.stream) {
      this.stream.close()
    }
  }
}
```

### Backup and Recovery Considerations

Plan for disaster recovery scenarios.

```javascript
// Track processing with checkpoint collection
class CheckpointedChangeStream {
  constructor(collection, processorId) {
    this.collection = collection
    this.processorId = processorId
    this.checkpointCollection = collection.db.collection('changeStreamCheckpoints')
  }

  async start() {
    // Load checkpoint
    const checkpoint = await this.checkpointCollection.findOne({
      processorId: this.processorId
    })

    const options = checkpoint?.resumeToken
      ? { startAfter: checkpoint.resumeToken }
      : {}

    this.stream = this.collection.watch([], options)

    this.stream.on("change", async (change) => {
      await this.processWithCheckpoint(change)
    })
  }

  async processWithCheckpoint(change) {
    // Process change
    await this.processChange(change)

    // Save checkpoint every N changes
    if (this.changeCount++ % 100 === 0) {
      await this.checkpointCollection.updateOne(
        { processorId: this.processorId },
        {
          $set: {
            resumeToken: change._id,
            lastProcessed: new Date(),
            changeCount: this.changeCount
          }
        },
        { upsert: true }
      )
    }
  }

  async processChange(change) {
    // Your processing logic
  }
}
```

## 13.5 Performance and Scalability

### Change Stream Overhead

Understand and minimize performance impact.

```javascript
// Monitor change stream performance
db.serverStatus().changeStreams

// Output:
{
  "changeStreams": {
    "running": 5,
    "totalOpened": 127,
    "totalClosed": 122
  }
}

// Check current operations
db.currentOp({
  "command.aggregate": { $exists: true },
  "cursor.originatingCommand.$changeStream": { $exists: true }
})

// Minimize overhead with targeted filters
// ❌ POOR: Watch everything
const inefficientStream = db.orders.watch()

// ✅ GOOD: Filter at source
const efficientStream = db.orders.watch([
  {
    $match: {
      operationType: "insert",
      "fullDocument.status": "pending",
      "fullDocument.total": { $gt: 1000 }
    }
  },
  {
    $project: {
      _id: 1,
      orderId: "$fullDocument._id",
      total: "$fullDocument.total"
    }
  }
])
```

### Filtering at the Database Level

Push filtering to MongoDB for efficiency.

```javascript
// ❌ POOR: Filter in application
const stream = db.orders.watch()
stream.on("change", (change) => {
  if (change.operationType === "insert" &&
      change.fullDocument.total > 1000) {
    // Process
  }
})

// ✅ GOOD: Filter in database
const stream = db.orders.watch([
  {
    $match: {
      operationType: "insert",
      "fullDocument.total": { $gt: 1000 }
    }
  }
])

stream.on("change", (change) => {
  // Only high-value orders reach here
})

// Complex filtering example
const stream = db.users.watch([
  {
    $match: {
      $or: [
        // New user registrations
        { operationType: "insert" },
        // Premium upgrades
        {
          operationType: "update",
          "updateDescription.updatedFields.tier": "premium"
        },
        // Deletions
        { operationType: "delete" }
      ]
    }
  },
  {
    $addFields: {
      eventType: {
        $switch: {
          branches: [
            { case: { $eq: ["$operationType", "insert"] }, then: "registration" },
            { case: { $eq: ["$operationType", "delete"] }, then: "deletion" },
            {
              case: {
                $eq: ["$updateDescription.updatedFields.tier", "premium"]
              },
              then: "upgrade"
            }
          ],
          default: "other"
        }
      }
    }
  }
])
```

### Distributing Change Stream Consumers

Scale change stream processing horizontally.

```javascript
// Partition change streams by shard key ranges
class PartitionedChangeStreamConsumer {
  constructor(collection, partitionCount, partitionIndex) {
    this.collection = collection
    this.partitionCount = partitionCount
    this.partitionIndex = partitionIndex
    this.start()
  }

  start() {
    // Each consumer handles a subset of shard key values
    const pipeline = [
      {
        $match: {
          $expr: {
            $eq: [
              {
                $mod: [
                  { $toLong: "$documentKey._id" },
                  this.partitionCount
                ]
              },
              this.partitionIndex
            ]
          }
        }
      }
    ]

    this.stream = this.collection.watch(pipeline)
    this.stream.on("change", (change) => this.process(change))
  }

  process(change) {
    console.log(`Partition ${this.partitionIndex} processing:`, change.documentKey._id)
  }
}

// Run multiple consumers
const consumers = []
for (let i = 0; i < 4; i++) {
  consumers.push(new PartitionedChangeStreamConsumer(db.orders, 4, i))
}

// Alternative: Partition by field value
class FieldBasedPartitionedConsumer {
  constructor(collection, field, values) {
    this.collection = collection
    this.field = field
    this.values = values
    this.start()
  }

  start() {
    const pipeline = [
      {
        $match: {
          [`fullDocument.${this.field}`]: { $in: this.values }
        }
      }
    ]

    this.stream = this.collection.watch(pipeline)
    this.stream.on("change", (change) => this.process(change))
  }
}

// Consumer 1: handles regions A-M
const consumer1 = new FieldBasedPartitionedConsumer(
  db.orders,
  'region',
  ['US-EAST', 'US-WEST', 'EU-WEST']
)

// Consumer 2: handles regions N-Z
const consumer2 = new FieldBasedPartitionedConsumer(
  db.orders,
  'region',
  ['APAC', 'EU-EAST', 'LATAM']
)
```

### Batching Change Events

Process changes in batches for efficiency.

```javascript
// Batch change processor
class BatchedChangeStreamProcessor {
  constructor(collection, batchSize, batchTimeoutMs) {
    this.collection = collection
    this.batchSize = batchSize
    this.batchTimeoutMs = batchTimeoutMs
    this.batch = []
    this.start()
  }

  start() {
    this.stream = this.collection.watch()

    this.stream.on("change", (change) => {
      this.batch.push(change)

      if (this.batch.length >= this.batchSize) {
        this.processBatch()
      }
    })

    // Process batch on timeout even if not full
    this.timer = setInterval(() => {
      if (this.batch.length > 0) {
        this.processBatch()
      }
    }, this.batchTimeoutMs)
  }

  async processBatch() {
    const currentBatch = this.batch
    this.batch = []

    try {
      // Process all changes in batch
      await this.handleBatch(currentBatch)

      // Save last resume token
      const lastChange = currentBatch[currentBatch.length - 1]
      await this.saveResumeToken(lastChange._id)
    } catch (error) {
      console.error('Batch processing error:', error)
      // Re-add to batch or log for retry
    }
  }

  async handleBatch(changes) {
    // Bulk operations example
    const bulkOps = changes.map(change => {
      if (change.operationType === "insert") {
        return {
          insertOne: {
            document: {
              originalId: change.documentKey._id,
              data: change.fullDocument,
              processedAt: new Date()
            }
          }
        }
      }
    }).filter(Boolean)

    if (bulkOps.length > 0) {
      await this.collection.db.collection('processed').bulkWrite(bulkOps)
    }

    console.log(`Processed batch of ${changes.length} changes`)
  }

  close() {
    if (this.timer) {
      clearInterval(this.timer)
    }
    if (this.stream) {
      this.stream.close()
    }
  }
}

// Usage
const processor = new BatchedChangeStreamProcessor(
  db.orders,
  100,      // Process in batches of 100
  5000      // Or every 5 seconds
)
```

## Real-World Use Cases

### Real-Time Analytics Dashboard

```javascript
// Live dashboard with change streams
class RealTimeDashboard {
  constructor(db, io) {  // io = Socket.IO instance
    this.db = db
    this.io = io
    this.metrics = {
      ordersToday: 0,
      revenueToday: 0,
      activeUsers: new Set()
    }
    this.startWatching()
  }

  startWatching() {
    // Watch orders
    this.db.collection('orders').watch([
      {
        $match: {
          operationType: "insert",
          "fullDocument.createdAt": {
            $gte: this.getTodayStart()
          }
        }
      }
    ]).on("change", (change) => {
      this.metrics.ordersToday++
      this.metrics.revenueToday += change.fullDocument.total
      this.broadcastUpdate()
    })

    // Watch user sessions
    this.db.collection('sessions').watch([
      {
        $match: {
          operationType: { $in: ["insert", "delete"] }
        }
      }
    ]).on("change", (change) => {
      if (change.operationType === "insert") {
        this.metrics.activeUsers.add(change.fullDocument.userId)
      } else {
        this.metrics.activeUsers.delete(change.documentKey.userId)
      }
      this.broadcastUpdate()
    })
  }

  broadcastUpdate() {
    this.io.emit('dashboard:update', {
      ordersToday: this.metrics.ordersToday,
      revenueToday: this.metrics.revenueToday,
      activeUsers: this.metrics.activeUsers.size,
      timestamp: new Date()
    })
  }

  getTodayStart() {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return today
  }
}
```

## Chapter Summary

Change streams provide a powerful foundation for real-time, event-driven applications:

1. **Architecture**: Built on the oplog, change streams provide reliable, ordered change events with resume tokens for fault tolerance.

2. **Implementation**: Watch collections, databases, or entire clusters with flexible filtering using aggregation pipelines.

3. **Use Cases**: Real-time notifications, data synchronization, audit trails, cache invalidation, and microservices event propagation.

4. **Error Handling**: Implement robust resume token management, network interruption handling, and exponential backoff retry logic.

5. **Performance**: Filter at the database level, distribute consumers for horizontal scaling, and batch events for efficiency.

6. **Scalability**: Partition consumers by shard key ranges or field values to handle high-volume change streams.

Change streams enable reactive architectures that respond immediately to data changes, making them essential for modern real-time applications.

## Review Questions

1. **What is the underlying technology that powers change streams?**
   - The replication oplog (operations log)

2. **What is a resume token and why is it important?**
   - An identifier that allows change streams to resume from a specific point after interruption

3. **What are the different levels at which you can open change streams?**
   - Collection, database, and cluster levels

4. **How do you filter change events to specific operation types?**
   - Use $match in the change stream aggregation pipeline

5. **What is the difference between fullDocument and fullDocumentBeforeChange?**
   - fullDocument shows the current state; fullDocumentBeforeChange shows the pre-update state

6. **How can change streams help with cache invalidation?**
   - Watch for updates/deletes and invalidate affected cache entries automatically

7. **What happens if a change stream encounters a network error?**
   - The stream closes; use resume tokens to restart from the last processed change

8. **How do you handle high-volume change streams?**
   - Filter at database level, partition consumers, and batch event processing

9. **What is the benefit of pre and post images in change streams?**
   - Provides complete before/after state for compliance and detailed audit trails

10. **How do change streams work in sharded clusters?**
    - Mongos coordinates change streams across all shards, providing a unified view

## Hands-On Exercises

1. Build a real-time notification system using change streams
2. Implement cross-region data replication with change streams
3. Create a comprehensive audit trail system
4. Build a cache invalidation service with selective updates
5. Implement event-driven microservices communication
6. Create a batched change stream processor with resume tokens
7. Build a real-time analytics dashboard with Socket.IO
8. Implement partitioned change stream consumers for scaling

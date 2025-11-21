# Advanced Use Case 1: Real-Time Financial Trading System

## Overview

A high-performance, real-time trading system that handles millions of trades per day with strict accuracy requirements, regulatory compliance, and sub-second latency for market data processing.

## Business Requirements

- Process 10,000+ trades per second during peak hours
- Maintain precise financial calculations (no floating-point errors)
- Real-time portfolio valuation and risk assessment
- Audit trail for all transactions (regulatory compliance)
- Multi-currency support with real-time exchange rates
- Transaction ledger with double-entry bookkeeping
- Real-time market data streaming
- Sub-100ms query response time for portfolio queries

## Technical Challenges

1. **Precision**: Financial calculations require exact decimal precision
2. **Throughput**: Handle high-volume concurrent writes
3. **Consistency**: ACID guarantees for money transfers
4. **Real-time**: Change streams for live updates
5. **Compliance**: Immutable audit logs
6. **Scalability**: Shard by user ID for horizontal scaling

## Architecture

```
┌─────────────────────────────────────────────────────┐
│              Trading Application Layer               │
│  (Order Processing, Risk Management, Reporting)      │
└──────────────────┬──────────────────────────────────┘
                   │
┌──────────────────┴──────────────────────────────────┐
│           MongoDB Sharded Cluster                    │
│                                                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │
│  │   Shard 1   │  │   Shard 2   │  │   Shard 3   │ │
│  │ (Users A-H) │  │ (Users I-P) │  │ (Users Q-Z) │ │
│  └─────────────┘  └─────────────┘  └─────────────┘ │
│                                                       │
│  Collections:                                         │
│  - accounts (user portfolios)                        │
│  - transactions (immutable ledger)                   │
│  - orders (buy/sell orders)                          │
│  - market_data (time-series)                         │
│  - positions (current holdings)                      │
└───────────────────────────────────────────────────────┘
                   │
┌──────────────────┴──────────────────────────────────┐
│         Change Streams (Real-time Updates)           │
│  - Portfolio updates                                 │
│  - Order status changes                              │
│  - Market data feeds                                 │
└──────────────────────────────────────────────────────┘
```

## Schema Design

### 1. Accounts Collection (User Portfolios)

```javascript
{
  _id: ObjectId("..."),
  userId: "user123",
  accountNumber: "ACC-2024-00123",
  accountType: "MARGIN", // CASH, MARGIN, IRA
  currency: "USD",

  // Balances using Decimal128 for precision
  balances: {
    cash: NumberDecimal("50000.00"),
    marginAvailable: NumberDecimal("100000.00"),
    totalEquity: NumberDecimal("150000.00"),
    unrealizedPnL: NumberDecimal("5000.00")
  },

  // Current positions
  positions: [
    {
      symbol: "AAPL",
      quantity: NumberDecimal("100"),
      averagePrice: NumberDecimal("175.50"),
      currentPrice: NumberDecimal("180.25"),
      marketValue: NumberDecimal("18025.00"),
      unrealizedPnL: NumberDecimal("475.00"),
      costBasis: NumberDecimal("17550.00")
    }
  ],

  // Risk metrics
  riskMetrics: {
    portfolioValue: NumberDecimal("150000.00"),
    leverage: NumberDecimal("1.5"),
    marginUsed: NumberDecimal("50000.00"),
    buyingPower: NumberDecimal("100000.00"),
    maintenanceMargin: NumberDecimal("30000.00")
  },

  status: "ACTIVE",
  createdAt: ISODate("2024-01-15T10:00:00Z"),
  updatedAt: ISODate("2024-11-21T14:30:00Z"),
  version: 45 // Optimistic locking
}
```

### 2. Transactions Collection (Immutable Ledger)

```javascript
{
  _id: ObjectId("..."),
  transactionId: "TXN-2024-11-21-0001234",
  userId: "user123",
  accountNumber: "ACC-2024-00123",

  type: "TRADE", // TRADE, DEPOSIT, WITHDRAWAL, DIVIDEND, FEE

  // Trade details
  trade: {
    orderId: "ORD-2024-11-21-5678",
    symbol: "AAPL",
    side: "BUY", // BUY, SELL
    quantity: NumberDecimal("100"),
    price: NumberDecimal("180.25"),
    amount: NumberDecimal("18025.00"),
    commission: NumberDecimal("1.00"),
    totalCost: NumberDecimal("18026.00")
  },

  // Double-entry bookkeeping
  entries: [
    {
      account: "CASH",
      debit: NumberDecimal("0.00"),
      credit: NumberDecimal("18026.00")
    },
    {
      account: "EQUITY_AAPL",
      debit: NumberDecimal("18025.00"),
      credit: NumberDecimal("0.00")
    },
    {
      account: "COMMISSION_EXPENSE",
      debit: NumberDecimal("1.00"),
      credit: NumberDecimal("0.00")
    }
  ],

  // Balances after transaction
  balancesBefore: {
    cash: NumberDecimal("68026.00")
  },
  balancesAfter: {
    cash: NumberDecimal("50000.00")
  },

  timestamp: ISODate("2024-11-21T14:30:15.123Z"),
  status: "SETTLED",

  // Audit trail
  metadata: {
    ip: "192.168.1.100",
    userAgent: "TradingApp/2.0",
    executionVenue: "NASDAQ",
    clearingHouse: "DTCC"
  }
}
```

### 3. Orders Collection

```javascript
{
  _id: ObjectId("..."),
  orderId: "ORD-2024-11-21-5678",
  userId: "user123",
  accountNumber: "ACC-2024-00123",

  symbol: "AAPL",
  side: "BUY",
  orderType: "LIMIT", // MARKET, LIMIT, STOP, STOP_LIMIT

  quantity: NumberDecimal("100"),
  limitPrice: NumberDecimal("180.00"),
  stopPrice: null,

  // Order status
  status: "FILLED", // PENDING, PARTIAL, FILLED, CANCELLED, REJECTED
  filledQuantity: NumberDecimal("100"),
  averageFillPrice: NumberDecimal("180.25"),

  // Timestamps
  createdAt: ISODate("2024-11-21T14:30:00Z"),
  submittedAt: ISODate("2024-11-21T14:30:01Z"),
  filledAt: ISODate("2024-11-21T14:30:15Z"),

  // Executions
  executions: [
    {
      executionId: "EXEC-001",
      quantity: NumberDecimal("100"),
      price: NumberDecimal("180.25"),
      timestamp: ISODate("2024-11-21T14:30:15.123Z"),
      venue: "NASDAQ",
      commission: NumberDecimal("1.00")
    }
  ],

  // Time in force
  timeInForce: "DAY", // DAY, GTC, IOC, FOK
  expiresAt: ISODate("2024-11-21T20:00:00Z")
}
```

### 4. Market Data Collection (Time-Series)

```javascript
{
  _id: ObjectId("..."),
  symbol: "AAPL",
  timestamp: ISODate("2024-11-21T14:30:00Z"),

  // OHLCV data
  open: NumberDecimal("179.50"),
  high: NumberDecimal("181.00"),
  low: NumberDecimal("179.00"),
  close: NumberDecimal("180.25"),
  volume: NumberLong("1500000"),

  // Additional metrics
  bid: NumberDecimal("180.24"),
  ask: NumberDecimal("180.26"),
  bidSize: 500,
  askSize: 300,
  spread: NumberDecimal("0.02"),

  // Calculated indicators
  indicators: {
    sma_20: NumberDecimal("178.50"),
    ema_12: NumberDecimal("179.80"),
    rsi_14: NumberDecimal("62.5"),
    macd: NumberDecimal("1.25")
  }
}
```

## Implementation

### Complete Trading System Implementation

See `trading-system.js` for the full implementation including:
- Account management
- Order processing
- Transaction ledger
- Real-time portfolio updates
- Multi-document ACID transactions
- Change streams for live updates
- Risk management calculations
- Performance optimization

### Key Features Implemented

1. **Decimal128 Precision**: All financial calculations use Decimal128
2. **ACID Transactions**: Multi-document transactions for order execution
3. **Immutable Ledger**: All transactions are immutable with audit trail
4. **Real-time Updates**: Change streams push updates to clients
5. **Sharding Strategy**: Shard by userId for horizontal scaling
6. **Optimistic Locking**: Version field prevents concurrent updates
7. **Compound Indexes**: Optimized for common query patterns

## Performance Optimizations

### Indexes

```javascript
// Accounts - userId is shard key
db.accounts.createIndex({ userId: 1 }, { unique: true })
db.accounts.createIndex({ accountNumber: 1 }, { unique: true })
db.accounts.createIndex({ "positions.symbol": 1 })
db.accounts.createIndex({ status: 1, updatedAt: -1 })

// Transactions - immutable, append-only
db.transactions.createIndex({ userId: 1, timestamp: -1 })
db.transactions.createIndex({ transactionId: 1 }, { unique: true })
db.transactions.createIndex({ "trade.symbol": 1, timestamp: -1 })
db.transactions.createIndex({ type: 1, timestamp: -1 })

// Orders - frequently queried
db.orders.createIndex({ userId: 1, createdAt: -1 })
db.orders.createIndex({ orderId: 1 }, { unique: true })
db.orders.createIndex({ symbol: 1, status: 1 })
db.orders.createIndex({ status: 1, createdAt: -1 })

// Market Data - time-series collection
db.market_data.createIndex({ symbol: 1, timestamp: -1 })
db.createCollection("market_data", {
  timeseries: {
    timeField: "timestamp",
    metaField: "symbol",
    granularity: "seconds"
  }
})
```

### Sharding Configuration

```javascript
// Enable sharding on database
sh.enableSharding("trading")

// Shard accounts by userId (hashed for even distribution)
sh.shardCollection("trading.accounts", { userId: "hashed" })

// Shard transactions by userId and timestamp (compound)
sh.shardCollection("trading.transactions", {
  userId: "hashed",
  timestamp: 1
})

// Shard orders by userId
sh.shardCollection("trading.orders", { userId: "hashed" })

// Shard market_data by symbol (zone-based for hot symbols)
sh.shardCollection("trading.market_data", { symbol: "hashed" })
```

## Running the System

### Prerequisites

```bash
npm install mongodb decimal.js
```

### Setup

```bash
# Start MongoDB (replica set required for transactions)
mongod --replSet rs0

# Initialize replica set
mongosh --eval "rs.initiate()"

# Run the trading system
node trading-system.js
```

## Monitoring and Observability

### Key Metrics to Monitor

1. **Transaction Throughput**: Trades per second
2. **Latency**: p50, p95, p99 for order execution
3. **Account Balance Accuracy**: Sum of all cash balances
4. **Failed Transactions**: Error rate
5. **Replication Lag**: For read replicas
6. **Shard Distribution**: Ensure even data distribution

### Sample Monitoring Query

```javascript
// Daily trading volume by symbol
db.transactions.aggregate([
  {
    $match: {
      type: "TRADE",
      timestamp: {
        $gte: ISODate("2024-11-21T00:00:00Z"),
        $lt: ISODate("2024-11-22T00:00:00Z")
      }
    }
  },
  {
    $group: {
      _id: "$trade.symbol",
      totalVolume: { $sum: "$trade.quantity" },
      totalValue: { $sum: "$trade.amount" },
      tradeCount: { $sum: 1 },
      avgPrice: { $avg: "$trade.price" }
    }
  },
  { $sort: { totalValue: -1 } },
  { $limit: 10 }
])
```

## Compliance and Auditing

### Audit Trail Query

```javascript
// Get complete audit trail for a user
db.transactions.find({
  userId: "user123",
  timestamp: {
    $gte: ISODate("2024-01-01T00:00:00Z"),
    $lte: ISODate("2024-12-31T23:59:59Z")
  }
}).sort({ timestamp: 1 })

// Verify double-entry bookkeeping (debits = credits)
db.transactions.aggregate([
  { $unwind: "$entries" },
  {
    $group: {
      _id: "$transactionId",
      totalDebits: { $sum: "$entries.debit" },
      totalCredits: { $sum: "$entries.credit" }
    }
  },
  {
    $match: {
      $expr: { $ne: ["$totalDebits", "$totalCredits"] }
    }
  }
])
```

## Disaster Recovery

### Backup Strategy

```javascript
// Continuous backup with point-in-time recovery
// Use MongoDB Atlas or Ops Manager

// Manual backup script
mongodump --uri="mongodb://localhost:27017/trading" \
  --out=/backups/trading-$(date +%Y%m%d-%H%M%S)

// Restore to point in time
mongorestore --uri="mongodb://localhost:27017" \
  --oplogReplay \
  --oplogLimit 1700000000:1 \
  /backups/trading-20241121-143000
```

## Production Checklist

- [x] Use Decimal128 for all monetary values
- [x] Implement multi-document transactions
- [x] Create immutable transaction ledger
- [x] Set up compound indexes for query optimization
- [x] Configure sharding for horizontal scalability
- [x] Enable change streams for real-time updates
- [x] Implement optimistic locking (version field)
- [x] Set up monitoring and alerting
- [x] Configure automated backups
- [x] Implement rate limiting for API endpoints
- [x] Add comprehensive error handling
- [x] Set up audit logging
- [x] Test disaster recovery procedures
- [x] Perform load testing (10,000 TPS target)
- [x] Security: TLS, authentication, encryption at rest

## Expected Performance

- **Order Processing**: < 50ms per order
- **Portfolio Query**: < 100ms
- **Transaction Insert**: < 10ms
- **Balance Calculation**: < 200ms
- **Throughput**: 10,000+ transactions/second
- **Availability**: 99.99% uptime

## Next Steps

1. Review `trading-system.js` for complete implementation
2. Test with sample data in `sample-data.js`
3. Run performance benchmarks in `benchmark.js`
4. Deploy to production with monitoring

## Related Documentation

- MongoDB Decimal128: https://docs.mongodb.com/manual/core/shell-types/#decimal
- Multi-Document Transactions: https://docs.mongodb.com/manual/core/transactions/
- Change Streams: https://docs.mongodb.com/manual/changeStreams/
- Sharding: https://docs.mongodb.com/manual/sharding/

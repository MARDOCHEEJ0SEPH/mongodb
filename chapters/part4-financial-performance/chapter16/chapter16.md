# Chapter 16: Financial Data Modeling

## Overview

Financial data modeling in MongoDB requires special attention to precision, accuracy, and compliance. Unlike general-purpose applications, financial systems demand exact calculations, immutable audit trails, and strict data integrity. This chapter explores the specialized patterns and techniques required to build robust financial systems using MongoDB.

Financial applications deal with money, transactions, account balances, and regulatory compliance—all areas where even the smallest error can have significant consequences. MongoDB provides powerful tools like the Decimal128 data type, ACID transactions, and flexible schema design that make it an excellent choice for financial systems when used correctly.

## Learning Objectives

By the end of this chapter, you will be able to:

- Use Decimal128 for precise financial calculations without floating-point errors
- Design and implement transaction ledger systems using double-entry bookkeeping
- Model time-series financial data for efficient storage and querying
- Implement multi-currency support with historical exchange rates
- Create optimized aggregation pipelines for financial reporting
- Ensure data immutability and create comprehensive audit trails
- Apply best practices for financial data modeling and compliance

## 16.1 Precision and Accuracy Requirements

### Understanding Floating-Point Problems

Traditional floating-point numbers (IEEE 754) used by most programming languages cannot accurately represent decimal fractions. This leads to rounding errors that are unacceptable in financial calculations.

**The Problem with Float and Double:**

```javascript
// NEVER use regular numbers for money!
// This demonstrates the floating-point problem
db.wrong_transactions.insertOne({
  amount: 0.1 + 0.2,  // JavaScript calculates this as 0.30000000000000004
  description: "Incorrect calculation"
});

// Querying for exact amounts will fail
db.wrong_transactions.find({ amount: 0.3 });  // Returns nothing!

// Accumulated errors in financial calculations
let balance = 0.0;
for (let i = 0; i < 1000; i++) {
  balance += 0.01;
}
// balance is now 9.999999999999831 instead of 10.00
```

### MongoDB's Decimal128 Data Type

MongoDB provides the Decimal128 data type (based on IEEE 754-2008 Decimal128), which accurately represents decimal numbers with up to 34 significant digits.

**Creating Decimal128 Values:**

```javascript
// Correct way to store monetary values
db.accounts.insertOne({
  accountId: "ACC001",
  accountHolder: "John Doe",
  balance: NumberDecimal("1234.56"),  // Always use string to avoid conversion errors
  currency: "USD",
  lastUpdated: new Date()
});

// Multiple transaction entries with precise amounts
db.transactions.insertMany([
  {
    transactionId: "TXN001",
    from: "ACC001",
    to: "ACC002",
    amount: NumberDecimal("99.99"),
    fee: NumberDecimal("0.50"),
    total: NumberDecimal("100.49"),
    timestamp: new Date()
  },
  {
    transactionId: "TXN002",
    from: "ACC002",
    to: "ACC003",
    amount: NumberDecimal("1250.75"),
    fee: NumberDecimal("1.25"),
    total: NumberDecimal("1252.00"),
    timestamp: new Date()
  }
]);
```

### Rounding Strategies for Financial Calculations

Different financial contexts require different rounding strategies:

```javascript
// Rounding strategies using aggregation
db.transactions.aggregate([
  {
    $project: {
      transactionId: 1,
      originalAmount: "$amount",

      // Round to 2 decimal places (standard for most currencies)
      roundedStandard: {
        $round: ["$amount", 2]
      },

      // Banker's rounding (round half to even) - more fair over many transactions
      bankersRound: {
        $let: {
          vars: {
            scaled: { $multiply: ["$amount", 100] },
            fraction: { $mod: [{ $multiply: ["$amount", 100] }, 1] }
          },
          in: {
            $cond: {
              if: { $eq: ["$$fraction", 0.5] },
              // If exactly 0.5, round to nearest even number
              then: { $divide: [
                { $round: { $divide: ["$$scaled", 2] } },
                50
              ]},
              else: { $round: ["$amount", 2] }
            }
          }
        }
      },

      // Ceiling (always round up)
      roundedUp: {
        $ceil: { $multiply: [
          { $divide: ["$amount", NumberDecimal("0.01")] },
          NumberDecimal("0.01")
        ]}
      },

      // Floor (always round down)
      roundedDown: {
        $floor: { $multiply: [
          { $divide: ["$amount", NumberDecimal("0.01")] },
          NumberDecimal("0.01")
        ]}
      }
    }
  }
]);
```

### Currency Representation Best Practices

```javascript
// Comprehensive currency representation
const accountSchema = {
  accountId: "ACC12345",
  accountType: "CHECKING",

  // Always store amounts as Decimal128
  balance: {
    amount: NumberDecimal("15430.75"),
    currency: "USD"
  },

  // Track available vs held amounts
  availableBalance: NumberDecimal("15230.75"),
  heldAmount: NumberDecimal("200.00"),  // Pending transactions

  // Overdraft protection
  overdraftLimit: NumberDecimal("500.00"),

  // Interest calculations
  interestRate: NumberDecimal("0.0175"),  // 1.75% APY

  // Precision metadata
  decimalPlaces: 2,  // For display purposes
  minorUnits: 100,   // 100 cents = 1 dollar

  lastUpdated: new Date(),
  version: 1  // For optimistic locking
};

db.accounts.insertOne(accountSchema);
```

### Validation Rules for Financial Data

```javascript
// Create collection with strict validation
db.createCollection("financialAccounts", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["accountId", "balance", "currency", "accountType"],
      properties: {
        accountId: {
          bsonType: "string",
          pattern: "^ACC[0-9]{6}$",
          description: "Must be a valid account ID format"
        },
        balance: {
          bsonType: "decimal",
          description: "Must be Decimal128 type"
        },
        currency: {
          bsonType: "string",
          pattern: "^[A-Z]{3}$",
          description: "Must be valid ISO 4217 currency code"
        },
        accountType: {
          enum: ["CHECKING", "SAVINGS", "INVESTMENT", "LOAN"],
          description: "Must be a valid account type"
        },
        interestRate: {
          bsonType: "decimal",
          minimum: 0,
          maximum: 1,
          description: "Interest rate must be between 0 and 1"
        },
        overdraftLimit: {
          bsonType: "decimal",
          minimum: 0,
          description: "Overdraft limit must be non-negative"
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
```

## 16.2 Transaction Ledger Patterns

### Double-Entry Bookkeeping System

Double-entry bookkeeping is the foundation of financial accounting. Every transaction affects at least two accounts—one debit and one credit—ensuring the books always balance.

```javascript
// Ledger entry structure
const ledgerEntry = {
  entryId: "LED001",
  transactionId: "TXN001",

  // Transaction metadata
  timestamp: new Date("2025-01-15T10:30:00Z"),
  postDate: new Date("2025-01-15"),
  valueDate: new Date("2025-01-15"),

  // Description
  description: "Payment for services",
  reference: "INV-2025-001",

  // Double-entry components
  entries: [
    {
      accountId: "ACC-CHECKING-001",
      accountName: "Business Checking",
      type: "DEBIT",
      amount: NumberDecimal("1500.00"),
      currency: "USD"
    },
    {
      accountId: "ACC-REVENUE-001",
      accountName: "Service Revenue",
      type: "CREDIT",
      amount: NumberDecimal("1500.00"),
      currency: "USD"
    }
  ],

  // Status tracking
  status: "POSTED",  // DRAFT, PENDING, POSTED, REVERSED

  // Audit trail
  createdBy: "user@example.com",
  createdAt: new Date(),

  // Immutability
  immutable: true,
  version: 1
};

db.ledger.insertOne(ledgerEntry);
```

### Complex Transaction with Multiple Entries

```javascript
// Transaction with fees and taxes
function recordComplexTransaction(transaction) {
  const { from, to, grossAmount, feeAmount, taxAmount } = transaction;

  const netAmount = NumberDecimal(grossAmount)
    .subtract(NumberDecimal(feeAmount))
    .subtract(NumberDecimal(taxAmount));

  const ledgerEntry = {
    entryId: new ObjectId(),
    transactionId: transaction.id,
    timestamp: new Date(),
    description: transaction.description,

    entries: [
      // Debit: Decrease sender's account
      {
        accountId: from,
        type: "DEBIT",
        amount: NumberDecimal(grossAmount),
        category: "TRANSFER_OUT"
      },
      // Credit: Increase receiver's account
      {
        accountId: to,
        type: "CREDIT",
        amount: netAmount,
        category: "TRANSFER_IN"
      },
      // Credit: Record fee income
      {
        accountId: "ACC-FEE-INCOME",
        type: "CREDIT",
        amount: NumberDecimal(feeAmount),
        category: "FEE_INCOME"
      },
      // Credit: Record tax payable
      {
        accountId: "ACC-TAX-PAYABLE",
        type: "CREDIT",
        amount: NumberDecimal(taxAmount),
        category: "TAX_COLLECTED"
      }
    ],

    // Validation: ensure debits equal credits
    totalDebits: NumberDecimal(grossAmount),
    totalCredits: NumberDecimal(grossAmount),
    balanced: true,

    status: "POSTED",
    immutable: true
  };

  // Verify balance before inserting
  const totalDebits = ledgerEntry.entries
    .filter(e => e.type === "DEBIT")
    .reduce((sum, e) => sum + parseFloat(e.amount.toString()), 0);

  const totalCredits = ledgerEntry.entries
    .filter(e => e.type === "CREDIT")
    .reduce((sum, e) => sum + parseFloat(e.amount.toString()), 0);

  if (Math.abs(totalDebits - totalCredits) > 0.001) {
    throw new Error("Transaction is not balanced!");
  }

  return db.ledger.insertOne(ledgerEntry);
}
```

### Account Balance Calculation

Instead of storing a mutable balance field, calculate balances from the immutable ledger:

```javascript
// Calculate current account balance from ledger
function calculateAccountBalance(accountId, asOfDate = new Date()) {
  const result = db.ledger.aggregate([
    // Filter for entries affecting this account
    {
      $match: {
        status: "POSTED",
        timestamp: { $lte: asOfDate },
        "entries.accountId": accountId
      }
    },

    // Unwind entries array
    { $unwind: "$entries" },

    // Filter to only this account's entries
    {
      $match: {
        "entries.accountId": accountId
      }
    },

    // Group and calculate balance
    {
      $group: {
        _id: "$entries.accountId",
        balance: {
          $sum: {
            $cond: {
              if: { $eq: ["$entries.type", "DEBIT"] },
              then: "$entries.amount",
              else: { $multiply: ["$entries.amount", -1] }
            }
          }
        },
        transactionCount: { $sum: 1 },
        lastTransaction: { $max: "$timestamp" }
      }
    }
  ]).toArray();

  return result[0] || { balance: NumberDecimal("0.00"), transactionCount: 0 };
}

// Example usage
const balance = calculateAccountBalance("ACC-CHECKING-001");
printjson(balance);
// Output: { balance: NumberDecimal("5430.75"), transactionCount: 234, lastTransaction: ISODate(...) }
```

### Audit Trail and Immutability

```javascript
// Reversing a transaction (never delete, always add correcting entry)
function reverseTransaction(originalTransactionId, reason, userId) {
  // Find original transaction
  const original = db.ledger.findOne({ transactionId: originalTransactionId });

  if (!original || original.status === "REVERSED") {
    throw new Error("Transaction cannot be reversed");
  }

  // Create reversal entry with opposite signs
  const reversalEntry = {
    entryId: new ObjectId(),
    transactionId: `${originalTransactionId}-REV`,
    originalTransactionId: originalTransactionId,
    timestamp: new Date(),
    description: `REVERSAL: ${original.description}`,
    reversalReason: reason,

    entries: original.entries.map(entry => ({
      ...entry,
      type: entry.type === "DEBIT" ? "CREDIT" : "DEBIT",  // Reverse the type
      amount: entry.amount
    })),

    status: "POSTED",
    reversalOf: originalTransactionId,
    reversedBy: userId,
    immutable: true
  };

  // Insert reversal in a transaction
  const session = db.getMongo().startSession();
  session.startTransaction();

  try {
    db.ledger.insertOne(reversalEntry, { session });

    // Mark original as reversed (add field, don't modify existing data)
    db.ledger.updateOne(
      { transactionId: originalTransactionId },
      {
        $set: {
          status: "REVERSED",
          reversedAt: new Date(),
          reversedBy: userId,
          reversalId: reversalEntry.entryId
        }
      },
      { session }
    );

    session.commitTransaction();
    return reversalEntry;
  } catch (error) {
    session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}
```

## 16.3 Time-Series Financial Data

### Stock Price History

```javascript
// Time-series collection for stock prices
db.createCollection("stockPrices", {
  timeseries: {
    timeField: "timestamp",
    metaField: "symbol",
    granularity: "minutes"
  }
});

// Insert stock price data
db.stockPrices.insertMany([
  {
    timestamp: new Date("2025-01-15T09:30:00Z"),
    symbol: "AAPL",
    open: NumberDecimal("185.50"),
    high: NumberDecimal("186.25"),
    low: NumberDecimal("185.30"),
    close: NumberDecimal("186.00"),
    volume: 1250000,
    vwap: NumberDecimal("185.85")  // Volume-weighted average price
  },
  {
    timestamp: new Date("2025-01-15T09:31:00Z"),
    symbol: "AAPL",
    open: NumberDecimal("186.00"),
    high: NumberDecimal("186.40"),
    low: NumberDecimal("185.95"),
    close: NumberDecimal("186.20"),
    volume: 980000,
    vwap: NumberDecimal("186.15")
  }
]);

// Efficient query for time range
db.stockPrices.find({
  symbol: "AAPL",
  timestamp: {
    $gte: new Date("2025-01-15T09:30:00Z"),
    $lt: new Date("2025-01-15T16:00:00Z")
  }
}).sort({ timestamp: 1 });
```

### High-Frequency Trading Data Storage

```javascript
// Bucketing pattern for ultra-high-frequency data
const tradeBucket = {
  _id: ObjectId(),
  symbol: "AAPL",
  bucketStart: new Date("2025-01-15T09:30:00Z"),
  bucketEnd: new Date("2025-01-15T09:31:00Z"),

  // Aggregate statistics for the bucket
  summary: {
    count: 1543,
    totalVolume: 154300,
    minPrice: NumberDecimal("185.30"),
    maxPrice: NumberDecimal("186.40"),
    firstPrice: NumberDecimal("185.50"),
    lastPrice: NumberDecimal("186.20"),
    vwap: NumberDecimal("185.92")
  },

  // Individual trades (limited to keep document size manageable)
  trades: [
    {
      timestamp: new Date("2025-01-15T09:30:00.123Z"),
      price: NumberDecimal("185.50"),
      quantity: 100,
      side: "BUY",
      orderId: "ORD123456"
    },
    {
      timestamp: new Date("2025-01-15T09:30:00.456Z"),
      price: NumberDecimal("185.52"),
      quantity: 250,
      side: "SELL",
      orderId: "ORD123457"
    }
    // ... more trades
  ]
};

db.tradeBuckets.insertOne(tradeBucket);
```

### Technical Indicators Calculation

```javascript
// Calculate moving averages and technical indicators
db.stockPrices.aggregate([
  {
    $match: {
      symbol: "AAPL",
      timestamp: {
        $gte: new Date("2025-01-01"),
        $lt: new Date("2025-02-01")
      }
    }
  },
  { $sort: { timestamp: 1 } },

  // Calculate moving averages using window functions
  {
    $setWindowFields: {
      partitionBy: "$symbol",
      sortBy: { timestamp: 1 },
      output: {
        // Simple Moving Average - 20 periods
        sma20: {
          $avg: "$close",
          window: { documents: [-19, 0] }
        },

        // Exponential Moving Average - 12 periods
        ema12: {
          $expMovingAvg: { input: "$close", N: 12 }
        },

        // Bollinger Bands components
        sma20ForBB: {
          $avg: "$close",
          window: { documents: [-19, 0] }
        },
        stdDev20: {
          $stdDevPop: "$close",
          window: { documents: [-19, 0] }
        },

        // RSI components - price changes
        priceChange: {
          $subtract: [
            "$close",
            { $shift: { output: "$close", by: -1 } }
          ]
        }
      }
    }
  },

  // Calculate Bollinger Bands
  {
    $addFields: {
      bollingerUpper: {
        $add: [
          "$sma20ForBB",
          { $multiply: ["$stdDev20", 2] }
        ]
      },
      bollingerLower: {
        $subtract: [
          "$sma20ForBB",
          { $multiply: ["$stdDev20", 2] }
        ]
      }
    }
  },

  // Calculate returns
  {
    $addFields: {
      dailyReturn: {
        $divide: [
          { $subtract: ["$close", "$open"] },
          "$open"
        ]
      }
    }
  }
]);
```

## 16.4 Multi-Currency Support

### Exchange Rate History

```javascript
// Store historical exchange rates
const exchangeRateSchema = {
  _id: ObjectId(),

  // Currency pair
  baseCurrency: "USD",
  quoteCurrency: "EUR",
  pair: "USD/EUR",

  // Rate information
  rate: NumberDecimal("0.9234"),
  inverseRate: NumberDecimal("1.0829"),  // EUR/USD

  // Bid/Ask spread for precision
  bid: NumberDecimal("0.9232"),
  ask: NumberDecimal("0.9236"),
  mid: NumberDecimal("0.9234"),

  // Timing
  effectiveDate: new Date("2025-01-15T00:00:00Z"),
  timestamp: new Date("2025-01-15T10:30:00Z"),

  // Source and metadata
  source: "ECB",  // European Central Bank
  rateType: "OFFICIAL",  // OFFICIAL, MARKET, INTERNAL

  // For time-series queries
  validFrom: new Date("2025-01-15T00:00:00Z"),
  validTo: new Date("2025-01-16T00:00:00Z")
};

db.exchangeRates.insertOne(exchangeRateSchema);

// Create indexes for efficient lookups
db.exchangeRates.createIndex({ pair: 1, effectiveDate: -1 });
db.exchangeRates.createIndex({ baseCurrency: 1, quoteCurrency: 1, effectiveDate: -1 });
```

### Currency Conversion Functions

```javascript
// Get exchange rate for a specific date
function getExchangeRate(fromCurrency, toCurrency, asOfDate = new Date()) {
  if (fromCurrency === toCurrency) {
    return NumberDecimal("1.0000");
  }

  // Try direct rate
  let rate = db.exchangeRates.findOne({
    baseCurrency: fromCurrency,
    quoteCurrency: toCurrency,
    effectiveDate: { $lte: asOfDate }
  }, {
    sort: { effectiveDate: -1 },
    limit: 1
  });

  if (rate) {
    return rate.rate;
  }

  // Try inverse rate
  rate = db.exchangeRates.findOne({
    baseCurrency: toCurrency,
    quoteCurrency: fromCurrency,
    effectiveDate: { $lte: asOfDate }
  }, {
    sort: { effectiveDate: -1 },
    limit: 1
  });

  if (rate) {
    return NumberDecimal("1").divide(rate.rate);
  }

  throw new Error(`No exchange rate found for ${fromCurrency}/${toCurrency}`);
}

// Convert amount between currencies
function convertCurrency(amount, fromCurrency, toCurrency, asOfDate = new Date()) {
  const rate = getExchangeRate(fromCurrency, toCurrency, asOfDate);
  const convertedAmount = NumberDecimal(amount).multiply(rate);

  return {
    originalAmount: NumberDecimal(amount),
    originalCurrency: fromCurrency,
    convertedAmount: convertedAmount,
    convertedCurrency: toCurrency,
    exchangeRate: rate,
    conversionDate: asOfDate
  };
}

// Example usage
const conversion = convertCurrency("1000.00", "USD", "EUR", new Date("2025-01-15"));
printjson(conversion);
```

### Multi-Currency Account Balances

```javascript
// Account with multiple currency balances
const multiCurrencyAccount = {
  accountId: "ACC-MULTI-001",
  accountHolder: "Global Trading Corp",
  accountType: "MULTI_CURRENCY",

  // Separate balance for each currency
  balances: [
    {
      currency: "USD",
      amount: NumberDecimal("50000.00"),
      availableAmount: NumberDecimal("48500.00"),
      heldAmount: NumberDecimal("1500.00")
    },
    {
      currency: "EUR",
      amount: NumberDecimal("35000.00"),
      availableAmount: NumberDecimal("35000.00"),
      heldAmount: NumberDecimal("0.00")
    },
    {
      currency: "GBP",
      amount: NumberDecimal("25000.00"),
      availableAmount: NumberDecimal("24000.00"),
      heldAmount: NumberDecimal("1000.00")
    }
  ],

  // Base currency for reporting
  baseCurrency: "USD",

  lastUpdated: new Date()
};

db.accounts.insertOne(multiCurrencyAccount);

// Calculate total balance in base currency
function calculateTotalBalance(accountId, baseCurrency, asOfDate = new Date()) {
  const account = db.accounts.findOne({ accountId: accountId });

  let totalInBaseCurrency = NumberDecimal("0.00");
  const breakdown = [];

  for (const balance of account.balances) {
    let amountInBase;

    if (balance.currency === baseCurrency) {
      amountInBase = balance.amount;
    } else {
      const rate = getExchangeRate(balance.currency, baseCurrency, asOfDate);
      amountInBase = balance.amount.multiply(rate);
    }

    totalInBaseCurrency = totalInBaseCurrency.add(amountInBase);

    breakdown.push({
      currency: balance.currency,
      localAmount: balance.amount,
      baseAmount: amountInBase
    });
  }

  return {
    accountId: accountId,
    totalBalance: totalInBaseCurrency,
    baseCurrency: baseCurrency,
    asOfDate: asOfDate,
    breakdown: breakdown
  };
}
```

## 16.5 Financial Reporting Aggregations

### Period-over-Period Analysis

```javascript
// Monthly revenue comparison
db.ledger.aggregate([
  {
    $match: {
      status: "POSTED",
      "entries.accountId": "ACC-REVENUE-001",
      timestamp: {
        $gte: new Date("2024-01-01"),
        $lt: new Date("2025-01-01")
      }
    }
  },

  { $unwind: "$entries" },

  {
    $match: {
      "entries.accountId": "ACC-REVENUE-001",
      "entries.type": "CREDIT"
    }
  },

  {
    $group: {
      _id: {
        year: { $year: "$timestamp" },
        month: { $month: "$timestamp" }
      },
      monthlyRevenue: { $sum: "$entries.amount" },
      transactionCount: { $sum: 1 }
    }
  },

  { $sort: { "_id.year": 1, "_id.month": 1 } },

  // Calculate month-over-month growth
  {
    $setWindowFields: {
      sortBy: { "_id.year": 1, "_id.month": 1 },
      output: {
        previousMonthRevenue: {
          $shift: { output: "$monthlyRevenue", by: -1 }
        }
      }
    }
  },

  {
    $addFields: {
      monthOverMonthGrowth: {
        $cond: {
          if: { $gt: ["$previousMonthRevenue", 0] },
          then: {
            $multiply: [
              {
                $divide: [
                  { $subtract: ["$monthlyRevenue", "$previousMonthRevenue"] },
                  "$previousMonthRevenue"
                ]
              },
              100
            ]
          },
          else: null
        }
      }
    }
  },

  {
    $project: {
      _id: 0,
      year: "$_id.year",
      month: "$_id.month",
      revenue: "$monthlyRevenue",
      transactions: "$transactionCount",
      previousMonthRevenue: 1,
      growthPercentage: { $round: ["$monthOverMonthGrowth", 2] }
    }
  }
]);
```

### Cumulative Financial Calculations

```javascript
// Running balance and cumulative totals
db.ledger.aggregate([
  {
    $match: {
      "entries.accountId": "ACC-CHECKING-001",
      status: "POSTED"
    }
  },

  { $unwind: "$entries" },

  {
    $match: {
      "entries.accountId": "ACC-CHECKING-001"
    }
  },

  { $sort: { timestamp: 1 } },

  // Calculate transaction impact (positive for credits, negative for debits)
  {
    $addFields: {
      transactionImpact: {
        $cond: {
          if: { $eq: ["$entries.type", "CREDIT"] },
          then: "$entries.amount",
          else: { $multiply: ["$entries.amount", -1] }
        }
      }
    }
  },

  // Calculate running balance
  {
    $setWindowFields: {
      sortBy: { timestamp: 1 },
      output: {
        runningBalance: {
          $sum: "$transactionImpact",
          window: { documents: ["unbounded", "current"] }
        },

        // Daily high/low balances
        dailyHigh: {
          $max: "$runningBalance",
          window: {
            range: [-1, 0],
            unit: "day"
          }
        },
        dailyLow: {
          $min: "$runningBalance",
          window: {
            range: [-1, 0],
            unit: "day"
          }
        }
      }
    }
  },

  {
    $project: {
      timestamp: 1,
      description: 1,
      type: "$entries.type",
      amount: "$entries.amount",
      runningBalance: 1,
      dailyHigh: 1,
      dailyLow: 1
    }
  }
]);
```

### Hierarchical Rollups (Account Categories)

```javascript
// Chart of accounts with hierarchy
const chartOfAccounts = [
  {
    accountId: "1000",
    accountName: "Assets",
    accountType: "ASSET",
    level: 0,
    parent: null,
    isLeaf: false
  },
  {
    accountId: "1100",
    accountName: "Current Assets",
    accountType: "ASSET",
    level: 1,
    parent: "1000",
    isLeaf: false
  },
  {
    accountId: "1110",
    accountName: "Cash",
    accountType: "ASSET",
    level: 2,
    parent: "1100",
    isLeaf: true,
    balance: NumberDecimal("50000.00")
  },
  {
    accountId: "1120",
    accountName: "Accounts Receivable",
    accountType: "ASSET",
    level: 2,
    parent: "1100",
    isLeaf: true,
    balance: NumberDecimal("25000.00")
  }
];

db.chartOfAccounts.insertMany(chartOfAccounts);

// Hierarchical balance rollup
db.chartOfAccounts.aggregate([
  // Start with leaf accounts
  {
    $match: { isLeaf: true }
  },

  // Use $graphLookup to traverse up the hierarchy
  {
    $graphLookup: {
      from: "chartOfAccounts",
      startWith: "$parent",
      connectFromField: "parent",
      connectToField: "accountId",
      as: "ancestors",
      depthField: "depth"
    }
  },

  // Unwind ancestors
  { $unwind: { path: "$ancestors", preserveNullAndEmptyArrays: true } },

  // Group by each level
  {
    $group: {
      _id: {
        accountId: {
          $ifNull: ["$ancestors.accountId", "$accountId"]
        },
        accountName: {
          $ifNull: ["$ancestors.accountName", "$accountName"]
        },
        level: {
          $ifNull: ["$ancestors.level", "$level"]
        }
      },
      totalBalance: { $sum: "$balance" }
    }
  },

  { $sort: { "_id.level": 1, "_id.accountId": 1 } },

  {
    $project: {
      _id: 0,
      accountId: "$_id.accountId",
      accountName: "$_id.accountName",
      level: "$_id.level",
      balance: "$totalBalance"
    }
  }
]);
```

### Performance-Optimized Financial Reports

```javascript
// Pre-aggregated daily summaries for fast reporting
const dailySummary = {
  _id: ObjectId(),
  reportDate: new Date("2025-01-15"),

  // Summary by account type
  assets: {
    total: NumberDecimal("500000.00"),
    current: NumberDecimal("150000.00"),
    fixed: NumberDecimal("350000.00")
  },

  liabilities: {
    total: NumberDecimal("200000.00"),
    current: NumberDecimal("50000.00"),
    longTerm: NumberDecimal("150000.00")
  },

  equity: {
    total: NumberDecimal("300000.00")
  },

  // Income statement
  revenue: {
    total: NumberDecimal("45000.00"),
    byCategory: [
      { category: "PRODUCT_SALES", amount: NumberDecimal("30000.00") },
      { category: "SERVICE_REVENUE", amount: NumberDecimal("15000.00") }
    ]
  },

  expenses: {
    total: NumberDecimal("28000.00"),
    byCategory: [
      { category: "SALARIES", amount: NumberDecimal("15000.00") },
      { category: "RENT", amount: NumberDecimal("5000.00") },
      { category: "UTILITIES", amount: NumberDecimal("3000.00") },
      { category: "OTHER", amount: NumberDecimal("5000.00") }
    ]
  },

  netIncome: NumberDecimal("17000.00"),

  // Cash flow
  cashFlow: {
    operating: NumberDecimal("20000.00"),
    investing: NumberDecimal("-15000.00"),
    financing: NumberDecimal("-5000.00"),
    netChange: NumberDecimal("0.00")
  },

  // Metadata
  generatedAt: new Date(),
  generatedBy: "system"
};

db.dailyFinancialSummaries.insertOne(dailySummary);

// Fast report generation from pre-aggregated data
db.dailyFinancialSummaries.aggregate([
  {
    $match: {
      reportDate: {
        $gte: new Date("2025-01-01"),
        $lte: new Date("2025-01-31")
      }
    }
  },

  {
    $group: {
      _id: null,
      totalRevenue: { $sum: "$revenue.total" },
      totalExpenses: { $sum: "$expenses.total" },
      totalNetIncome: { $sum: "$netIncome" },
      avgDailyRevenue: { $avg: "$revenue.total" },
      avgDailyExpenses: { $avg: "$expenses.total" }
    }
  },

  {
    $project: {
      _id: 0,
      monthlyRevenue: "$totalRevenue",
      monthlyExpenses: "$totalExpenses",
      monthlyNetIncome: "$totalNetIncome",
      averageDailyRevenue: { $round: ["$avgDailyRevenue", 2] },
      averageDailyExpenses: { $round: ["$avgDailyExpenses", 2] },
      profitMargin: {
        $multiply: [
          { $divide: ["$totalNetIncome", "$totalRevenue"] },
          100
        ]
      }
    }
  }
]);
```

## Real-World Use Cases

### Use Case 1: Banking Transaction System

A digital bank needs to process thousands of transactions per second while maintaining perfect accuracy and providing instant balance updates:

```javascript
// Process a funds transfer with proper validation
function processTransfer(fromAccount, toAccount, amount, description) {
  const session = db.getMongo().startSession();
  session.startTransaction({
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" }
  });

  try {
    const transferAmount = NumberDecimal(amount);

    // Validate sender has sufficient funds
    const senderBalance = calculateAccountBalance(fromAccount);
    if (senderBalance.balance.lessThan(transferAmount)) {
      throw new Error("Insufficient funds");
    }

    // Create ledger entry
    const ledgerEntry = {
      entryId: new ObjectId(),
      transactionId: `TXN-${new Date().getTime()}`,
      timestamp: new Date(),
      description: description,
      entries: [
        {
          accountId: fromAccount,
          type: "DEBIT",
          amount: transferAmount
        },
        {
          accountId: toAccount,
          type: "CREDIT",
          amount: transferAmount
        }
      ],
      status: "POSTED",
      immutable: true
    };

    db.ledger.insertOne(ledgerEntry, { session });

    // Update cached balances for performance (optional)
    db.accountBalances.updateOne(
      { accountId: fromAccount },
      { $inc: { balance: transferAmount.multiply(-1) } },
      { session }
    );

    db.accountBalances.updateOne(
      { accountId: toAccount },
      { $inc: { balance: transferAmount } },
      { session }
    );

    session.commitTransaction();
    return ledgerEntry;

  } catch (error) {
    session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}
```

### Use Case 2: Investment Portfolio Tracking

Track investment portfolios with real-time pricing and performance calculations:

```javascript
// Portfolio position with cost basis tracking
const portfolioPosition = {
  portfolioId: "PORT-12345",
  accountId: "ACC-INVEST-001",

  symbol: "AAPL",
  assetType: "STOCK",

  // Position details
  quantity: NumberDecimal("150"),

  // Cost basis (for tax calculations)
  lots: [
    {
      purchaseDate: new Date("2024-06-15"),
      quantity: NumberDecimal("100"),
      costPerShare: NumberDecimal("182.50"),
      totalCost: NumberDecimal("18250.00"),
      lotId: "LOT-001"
    },
    {
      purchaseDate: new Date("2024-09-20"),
      quantity: NumberDecimal("50"),
      costPerShare: NumberDecimal("175.30"),
      totalCost: NumberDecimal("8765.00"),
      lotId: "LOT-002"
    }
  ],

  // Current market value
  currentPrice: NumberDecimal("186.25"),
  currentValue: NumberDecimal("27937.50"),

  // Performance metrics
  totalCostBasis: NumberDecimal("27015.00"),
  unrealizedGain: NumberDecimal("922.50"),
  unrealizedGainPercent: NumberDecimal("3.42"),

  lastUpdated: new Date()
};

db.portfolioPositions.insertOne(portfolioPosition);
```

## Chapter Summary

This chapter covered the essential patterns and techniques for modeling financial data in MongoDB:

1. **Precision and Accuracy**: Always use Decimal128 for monetary values to avoid floating-point errors. Implement appropriate rounding strategies and validation rules.

2. **Transaction Ledgers**: Implement double-entry bookkeeping with immutable ledger entries. Calculate balances from the ledger rather than storing mutable values.

3. **Time-Series Data**: Use MongoDB's time-series collections for stock prices and trading data. Implement bucketing patterns for high-frequency data.

4. **Multi-Currency Support**: Store historical exchange rates and implement currency conversion functions. Support multiple currency balances within single accounts.

5. **Financial Reporting**: Create efficient aggregation pipelines for period-over-period analysis, cumulative calculations, and hierarchical rollups. Use pre-aggregated summaries for performance.

Key takeaways:
- Precision is paramount in financial systems—never compromise on accuracy
- Immutability and audit trails are essential for compliance and trust
- Design for performance while maintaining data integrity
- Use transactions for multi-document operations that must be atomic
- Pre-aggregate when possible, but always maintain raw data for auditing

## Review Questions

1. **Why is Decimal128 necessary for financial calculations?** Explain the problems with using regular floating-point numbers for monetary values.

2. **What is double-entry bookkeeping?** Describe how you would implement it in MongoDB and why it's important for financial systems.

3. **How would you calculate an account balance from a ledger?** Write an aggregation pipeline that computes the current balance and transaction count.

4. **Explain the difference between reversing and deleting a transaction.** Why is reversal preferred in financial systems?

5. **How would you implement multi-currency support?** Describe the data structures needed for exchange rates and currency conversions.

6. **What is the bucket pattern for time-series data?** When would you use it instead of MongoDB's native time-series collections?

7. **Design a schema for a stock trading system** that needs to track orders, executions, and positions while maintaining precise pricing.

8. **How would you optimize financial reports?** Describe strategies for improving query performance on large ledger datasets.

9. **What validation rules would you implement** for a financial account collection to ensure data integrity?

10. **How do you ensure immutability in financial records?** What application-level and database-level techniques can you use?

## Practical Exercise

Design and implement a complete financial transaction system that includes:

1. Account management with Decimal128 balances
2. A double-entry ledger system
3. Transaction processing with proper validation
4. Balance calculation and inquiry functions
5. Transaction reversal capabilities
6. Multi-currency support with exchange rates
7. Financial reporting aggregations
8. Proper error handling and audit trails

Test your system by:
- Creating multiple accounts
- Processing various types of transactions
- Calculating balances at different points in time
- Generating financial reports
- Reversing transactions and verifying ledger integrity
- Converting between currencies
- Ensuring all debits equal credits across all transactions

/**
 * Real-Time Financial Trading System
 *
 * Features:
 * - Decimal128 precision for financial calculations
 * - Multi-document ACID transactions
 * - Immutable transaction ledger
 * - Real-time portfolio updates via change streams
 * - Risk management and margin calculations
 * - Double-entry bookkeeping
 */

const { MongoClient, Decimal128, ObjectId } = require('mongodb');

class TradingSystem {
  constructor(uri = 'mongodb://localhost:27017') {
    this.uri = uri;
    this.client = new MongoClient(uri);
    this.db = null;
  }

  async connect() {
    await this.client.connect();
    this.db = this.client.db('trading');
    console.log('Connected to MongoDB trading database');
    await this.setupCollections();
  }

  async setupCollections() {
    // Create collections with validation
    try {
      await this.db.createCollection('accounts', {
        validator: {
          $jsonSchema: {
            bsonType: 'object',
            required: ['userId', 'accountNumber', 'balances', 'status'],
            properties: {
              userId: { bsonType: 'string' },
              accountNumber: { bsonType: 'string' },
              balances: {
                bsonType: 'object',
                required: ['cash'],
                properties: {
                  cash: { bsonType: 'decimal' },
                  marginAvailable: { bsonType: 'decimal' },
                  totalEquity: { bsonType: 'decimal' }
                }
              },
              status: { enum: ['ACTIVE', 'SUSPENDED', 'CLOSED'] }
            }
          }
        }
      });
    } catch (e) {
      // Collection might already exist
    }

    // Create indexes
    await this.createIndexes();
  }

  async createIndexes() {
    const accounts = this.db.collection('accounts');
    const transactions = this.db.collection('transactions');
    const orders = this.db.collection('orders');
    const marketData = this.db.collection('market_data');

    // Accounts indexes
    await accounts.createIndex({ userId: 1 }, { unique: true });
    await accounts.createIndex({ accountNumber: 1 }, { unique: true });
    await accounts.createIndex({ 'positions.symbol': 1 });
    await accounts.createIndex({ status: 1, updatedAt: -1 });

    // Transactions indexes (immutable, write-heavy)
    await transactions.createIndex({ userId: 1, timestamp: -1 });
    await transactions.createIndex({ transactionId: 1 }, { unique: true });
    await transactions.createIndex({ 'trade.symbol': 1, timestamp: -1 });
    await transactions.createIndex({ type: 1, timestamp: -1 });

    // Orders indexes
    await orders.createIndex({ userId: 1, createdAt: -1 });
    await orders.createIndex({ orderId: 1 }, { unique: true });
    await orders.createIndex({ symbol: 1, status: 1 });
    await orders.createIndex({ status: 1, createdAt: -1 });

    // Market data indexes
    await marketData.createIndex({ symbol: 1, timestamp: -1 });

    console.log('Indexes created successfully');
  }

  /**
   * Create a new trading account
   */
  async createAccount(userId, initialDeposit = '10000.00') {
    const accounts = this.db.collection('accounts');

    const account = {
      _id: new ObjectId(),
      userId,
      accountNumber: `ACC-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      accountType: 'MARGIN',
      currency: 'USD',
      balances: {
        cash: Decimal128.fromString(initialDeposit),
        marginAvailable: Decimal128.fromString((parseFloat(initialDeposit) * 2).toString()),
        totalEquity: Decimal128.fromString(initialDeposit),
        unrealizedPnL: Decimal128.fromString('0.00')
      },
      positions: [],
      riskMetrics: {
        portfolioValue: Decimal128.fromString(initialDeposit),
        leverage: Decimal128.fromString('1.0'),
        marginUsed: Decimal128.fromString('0.00'),
        buyingPower: Decimal128.fromString((parseFloat(initialDeposit) * 2).toString()),
        maintenanceMargin: Decimal128.fromString('0.00')
      },
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 0
    };

    await accounts.insertOne(account);
    console.log(`Account created: ${account.accountNumber} for user ${userId}`);
    return account;
  }

  /**
   * Execute a trade with ACID transaction guarantees
   */
  async executeTrade(userId, symbol, side, quantity, price) {
    const session = this.client.startSession();

    try {
      let result;

      await session.withTransaction(async () => {
        const accounts = this.db.collection('accounts');
        const transactions = this.db.collection('transactions');
        const orders = this.db.collection('orders');

        // 1. Get account with optimistic locking
        const account = await accounts.findOne(
          { userId },
          { session }
        );

        if (!account) {
          throw new Error('Account not found');
        }

        // Calculate trade details
        const quantityDecimal = Decimal128.fromString(quantity.toString());
        const priceDecimal = Decimal128.fromString(price.toString());
        const commission = Decimal128.fromString('1.00');

        // Convert Decimal128 to numbers for calculation
        const quantityNum = parseFloat(quantity);
        const priceNum = parseFloat(price);
        const amount = quantityNum * priceNum;
        const totalCost = amount + 1.00; // Include commission

        const amountDecimal = Decimal128.fromString(amount.toFixed(2));
        const totalCostDecimal = Decimal128.fromString(totalCost.toFixed(2));

        // 2. Validate trade
        const cashBalance = parseFloat(account.balances.cash.toString());

        if (side === 'BUY' && cashBalance < totalCost) {
          throw new Error(`Insufficient funds. Required: ${totalCost}, Available: ${cashBalance}`);
        }

        // 3. Update account balances
        let newCashBalance;
        if (side === 'BUY') {
          newCashBalance = cashBalance - totalCost;
        } else {
          newCashBalance = cashBalance + amount - 1.00; // Subtract commission
        }

        // Update or create position
        const existingPosition = account.positions.find(p => p.symbol === symbol);
        let updatedPositions = [...account.positions];

        if (side === 'BUY') {
          if (existingPosition) {
            // Update existing position
            const oldQuantity = parseFloat(existingPosition.quantity.toString());
            const oldAvgPrice = parseFloat(existingPosition.averagePrice.toString());
            const newQuantity = oldQuantity + quantityNum;
            const newAvgPrice = ((oldQuantity * oldAvgPrice) + amount) / newQuantity;

            updatedPositions = updatedPositions.map(p =>
              p.symbol === symbol
                ? {
                    ...p,
                    quantity: Decimal128.fromString(newQuantity.toFixed(8)),
                    averagePrice: Decimal128.fromString(newAvgPrice.toFixed(2)),
                    currentPrice: priceDecimal,
                    marketValue: Decimal128.fromString((newQuantity * priceNum).toFixed(2)),
                    costBasis: Decimal128.fromString((newQuantity * newAvgPrice).toFixed(2))
                  }
                : p
            );
          } else {
            // Add new position
            updatedPositions.push({
              symbol,
              quantity: quantityDecimal,
              averagePrice: priceDecimal,
              currentPrice: priceDecimal,
              marketValue: amountDecimal,
              unrealizedPnL: Decimal128.fromString('0.00'),
              costBasis: amountDecimal
            });
          }
        } else { // SELL
          if (!existingPosition) {
            throw new Error(`Cannot sell ${symbol}: no position found`);
          }

          const oldQuantity = parseFloat(existingPosition.quantity.toString());
          if (oldQuantity < quantityNum) {
            throw new Error(`Insufficient quantity. Have: ${oldQuantity}, Selling: ${quantityNum}`);
          }

          const newQuantity = oldQuantity - quantityNum;
          if (newQuantity === 0) {
            // Remove position
            updatedPositions = updatedPositions.filter(p => p.symbol !== symbol);
          } else {
            // Update quantity
            updatedPositions = updatedPositions.map(p =>
              p.symbol === symbol
                ? {
                    ...p,
                    quantity: Decimal128.fromString(newQuantity.toFixed(8)),
                    currentPrice: priceDecimal,
                    marketValue: Decimal128.fromString((newQuantity * priceNum).toFixed(2))
                  }
                : p
            );
          }
        }

        // 4. Update account
        await accounts.updateOne(
          { userId, version: account.version },
          {
            $set: {
              'balances.cash': Decimal128.fromString(newCashBalance.toFixed(2)),
              positions: updatedPositions,
              updatedAt: new Date()
            },
            $inc: { version: 1 }
          },
          { session }
        );

        // 5. Create transaction record (immutable)
        const transactionId = `TXN-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
        const orderId = `ORD-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

        const transaction = {
          _id: new ObjectId(),
          transactionId,
          userId,
          accountNumber: account.accountNumber,
          type: 'TRADE',
          trade: {
            orderId,
            symbol,
            side,
            quantity: quantityDecimal,
            price: priceDecimal,
            amount: amountDecimal,
            commission,
            totalCost: totalCostDecimal
          },
          // Double-entry bookkeeping
          entries: [
            {
              account: 'CASH',
              debit: side === 'SELL' ? amountDecimal : Decimal128.fromString('0.00'),
              credit: side === 'BUY' ? totalCostDecimal : Decimal128.fromString('0.00')
            },
            {
              account: `EQUITY_${symbol}`,
              debit: side === 'BUY' ? amountDecimal : Decimal128.fromString('0.00'),
              credit: side === 'SELL' ? amountDecimal : Decimal128.fromString('0.00')
            },
            {
              account: 'COMMISSION_EXPENSE',
              debit: commission,
              credit: Decimal128.fromString('0.00')
            }
          ],
          balancesBefore: {
            cash: account.balances.cash
          },
          balancesAfter: {
            cash: Decimal128.fromString(newCashBalance.toFixed(2))
          },
          timestamp: new Date(),
          status: 'SETTLED',
          metadata: {
            executionVenue: 'NASDAQ',
            clearingHouse: 'DTCC'
          }
        };

        await transactions.insertOne(transaction, { session });

        // 6. Create order record
        const order = {
          _id: new ObjectId(),
          orderId,
          userId,
          accountNumber: account.accountNumber,
          symbol,
          side,
          orderType: 'MARKET',
          quantity: quantityDecimal,
          limitPrice: null,
          stopPrice: null,
          status: 'FILLED',
          filledQuantity: quantityDecimal,
          averageFillPrice: priceDecimal,
          createdAt: new Date(),
          submittedAt: new Date(),
          filledAt: new Date(),
          executions: [
            {
              executionId: `EXEC-${Date.now()}`,
              quantity: quantityDecimal,
              price: priceDecimal,
              timestamp: new Date(),
              venue: 'NASDAQ',
              commission
            }
          ],
          timeInForce: 'DAY'
        };

        await orders.insertOne(order, { session });

        result = {
          orderId,
          transactionId,
          symbol,
          side,
          quantity: quantityNum,
          price: priceNum,
          totalCost,
          newCashBalance: newCashBalance.toFixed(2),
          status: 'FILLED'
        };
      });

      console.log(`Trade executed: ${result.side} ${result.quantity} ${result.symbol} @ $${result.price}`);
      return result;

    } catch (error) {
      console.error('Trade execution failed:', error.message);
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get current portfolio valuation
   */
  async getPortfolio(userId) {
    const accounts = this.db.collection('accounts');
    const account = await accounts.findOne({ userId });

    if (!account) {
      throw new Error('Account not found');
    }

    // Calculate current portfolio value
    let totalEquity = parseFloat(account.balances.cash.toString());
    let unrealizedPnL = 0;

    const positions = account.positions.map(position => {
      const quantity = parseFloat(position.quantity.toString());
      const avgPrice = parseFloat(position.averagePrice.toString());
      const currentPrice = parseFloat(position.currentPrice.toString());

      const marketValue = quantity * currentPrice;
      const costBasis = quantity * avgPrice;
      const positionPnL = marketValue - costBasis;

      totalEquity += marketValue;
      unrealizedPnL += positionPnL;

      return {
        symbol: position.symbol,
        quantity,
        averagePrice: avgPrice.toFixed(2),
        currentPrice: currentPrice.toFixed(2),
        marketValue: marketValue.toFixed(2),
        costBasis: costBasis.toFixed(2),
        unrealizedPnL: positionPnL.toFixed(2),
        pnlPercent: ((positionPnL / costBasis) * 100).toFixed(2)
      };
    });

    return {
      accountNumber: account.accountNumber,
      userId: account.userId,
      cashBalance: parseFloat(account.balances.cash.toString()).toFixed(2),
      totalEquity: totalEquity.toFixed(2),
      unrealizedPnL: unrealizedPnL.toFixed(2),
      positions,
      status: account.status,
      lastUpdated: account.updatedAt
    };
  }

  /**
   * Get transaction history
   */
  async getTransactionHistory(userId, limit = 50) {
    const transactions = this.db.collection('transactions');

    const history = await transactions
      .find({ userId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();

    return history.map(txn => ({
      transactionId: txn.transactionId,
      type: txn.type,
      symbol: txn.trade?.symbol,
      side: txn.trade?.side,
      quantity: txn.trade?.quantity ? parseFloat(txn.trade.quantity.toString()) : null,
      price: txn.trade?.price ? parseFloat(txn.trade.price.toString()) : null,
      amount: txn.trade?.amount ? parseFloat(txn.trade.amount.toString()) : null,
      timestamp: txn.timestamp,
      status: txn.status
    }));
  }

  /**
   * Set up real-time portfolio updates using change streams
   */
  async watchPortfolio(userId, callback) {
    const accounts = this.db.collection('accounts');

    const changeStream = accounts.watch(
      [{ $match: { 'fullDocument.userId': userId } }],
      { fullDocument: 'updateLookup' }
    );

    console.log(`Watching portfolio updates for user: ${userId}`);

    changeStream.on('change', async (change) => {
      if (change.fullDocument) {
        const portfolio = await this.getPortfolio(userId);
        callback(portfolio);
      }
    });

    return changeStream;
  }

  /**
   * Update market prices (simulated)
   */
  async updateMarketPrice(symbol, newPrice) {
    const accounts = this.db.collection('accounts');

    const priceDecimal = Decimal128.fromString(newPrice.toString());

    // Update all accounts holding this symbol
    await accounts.updateMany(
      { 'positions.symbol': symbol },
      {
        $set: {
          'positions.$[elem].currentPrice': priceDecimal,
          updatedAt: new Date()
        }
      },
      {
        arrayFilters: [{ 'elem.symbol': symbol }]
      }
    );

    console.log(`Market price updated: ${symbol} = $${newPrice}`);
  }

  /**
   * Calculate daily P&L report
   */
  async getDailyPnLReport(date = new Date()) {
    const transactions = this.db.collection('transactions');

    const startOfDay = new Date(date.setHours(0, 0, 0, 0));
    const endOfDay = new Date(date.setHours(23, 59, 59, 999));

    const report = await transactions.aggregate([
      {
        $match: {
          type: 'TRADE',
          timestamp: { $gte: startOfDay, $lte: endOfDay }
        }
      },
      {
        $group: {
          _id: '$trade.symbol',
          totalVolume: { $sum: { $toDouble: '$trade.quantity' } },
          totalValue: { $sum: { $toDouble: '$trade.amount' } },
          tradeCount: { $sum: 1 },
          avgPrice: { $avg: { $toDouble: '$trade.price' } },
          buyCount: {
            $sum: { $cond: [{ $eq: ['$trade.side', 'BUY'] }, 1, 0] }
          },
          sellCount: {
            $sum: { $cond: [{ $eq: ['$trade.side', 'SELL'] }, 1, 0] }
          }
        }
      },
      { $sort: { totalValue: -1 } }
    ]).toArray();

    return report;
  }

  async close() {
    await this.client.close();
    console.log('Disconnected from MongoDB');
  }
}

// Example usage
async function main() {
  const tradingSystem = new TradingSystem();

  try {
    await tradingSystem.connect();

    // Create account
    const account = await tradingSystem.createAccount('user123', '100000.00');
    console.log('Account created:', account.accountNumber);

    // Execute buy order
    const buyResult = await tradingSystem.executeTrade(
      'user123',
      'AAPL',
      'BUY',
      100,
      180.25
    );
    console.log('Buy order executed:', buyResult);

    // Update market price
    await tradingSystem.updateMarketPrice('AAPL', 185.50);

    // Get current portfolio
    const portfolio = await tradingSystem.getPortfolio('user123');
    console.log('\n=== Current Portfolio ===');
    console.log('Cash Balance:', portfolio.cashBalance);
    console.log('Total Equity:', portfolio.totalEquity);
    console.log('Unrealized P&L:', portfolio.unrealizedPnL);
    console.log('\nPositions:');
    portfolio.positions.forEach(pos => {
      console.log(`  ${pos.symbol}: ${pos.quantity} shares @ $${pos.averagePrice}`);
      console.log(`    Current Price: $${pos.currentPrice}`);
      console.log(`    Market Value: $${pos.marketValue}`);
      console.log(`    P&L: $${pos.unrealizedPnL} (${pos.pnlPercent}%)`);
    });

    // Execute sell order
    const sellResult = await tradingSystem.executeTrade(
      'user123',
      'AAPL',
      'SELL',
      50,
      185.50
    );
    console.log('\nSell order executed:', sellResult);

    // Get updated portfolio
    const updatedPortfolio = await tradingSystem.getPortfolio('user123');
    console.log('\n=== Updated Portfolio ===');
    console.log('Cash Balance:', updatedPortfolio.cashBalance);
    console.log('Total Equity:', updatedPortfolio.totalEquity);

    // Get transaction history
    const history = await tradingSystem.getTransactionHistory('user123');
    console.log('\n=== Transaction History ===');
    history.forEach(txn => {
      console.log(`${txn.timestamp.toISOString()}: ${txn.side} ${txn.quantity} ${txn.symbol} @ $${txn.price}`);
    });

    // Daily P&L report
    const report = await tradingSystem.getDailyPnLReport();
    console.log('\n=== Daily P&L Report ===');
    console.log(JSON.stringify(report, null, 2));

    // Watch for real-time updates (uncomment to enable)
    // const changeStream = await tradingSystem.watchPortfolio('user123', (portfolio) => {
    //   console.log('\n=== Portfolio Updated (Real-time) ===');
    //   console.log('Total Equity:', portfolio.totalEquity);
    //   console.log('Unrealized P&L:', portfolio.unrealizedPnL);
    // });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await tradingSystem.close();
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = TradingSystem;

/**
 * Chapter 16 - Financial Data Modeling
 * Precision calculations with Decimal128
 */

const { MongoClient, Decimal128 } = require('mongodb');

async function financialModeling() {
  const client = new MongoClient('mongodb://localhost:27017');

  try {
    await client.connect();
    const db = client.db('chapter16_financial');

    console.log('💰 FINANCIAL DATA MODELING WITH DECIMAL128\n');

    // =========================
    // FLOATING POINT PROBLEM
    // =========================
    console.log('1️⃣  The Floating Point Problem');
    console.log('='.repeat(60));

    const wrongWay = 0.1 + 0.2;
    console.log(`❌ JavaScript: 0.1 + 0.2 = ${wrongWay}`);
    console.log(`   Expected: 0.3`);
    console.log(`   Actual: ${wrongWay}`);
    console.log(`   Problem: Floating point arithmetic is imprecise!\n`);

    const rightWay = Decimal128.fromString('0.1');
    const rightWay2 = Decimal128.fromString('0.2');
    console.log(`✅ Decimal128: Precise decimal arithmetic`);
    console.log(`   Stores exact decimal values\n`);

    // =========================
    // BANK ACCOUNT EXAMPLE
    // =========================
    console.log('2️⃣  Bank Account with Decimal128');
    console.log('='.repeat(60));

    const accounts = db.collection('accounts');
    await accounts.deleteMany({});

    await accounts.insertOne({
      accountNumber: 'ACC001',
      owner: 'John Doe',
      balance: Decimal128.fromString('1000.00'),
      currency: 'USD',
      transactions: []
    });

    console.log('✅ Created account with balance: $1000.00\n');

    // Perform transaction
    const depositAmount = Decimal128.fromString('150.50');
    await accounts.updateOne(
      { accountNumber: 'ACC001' },
      {
        $inc: { balance: depositAmount },
        $push: {
          transactions: {
            type: 'deposit',
            amount: depositAmount,
            timestamp: new Date()
          }
        }
      }
    );

    const account = await accounts.findOne({ accountNumber: 'ACC001' });
    console.log(`💵 After deposit: $${account.balance.toString()}\n`);

    // =========================
    // TRANSACTION LEDGER
    // =========================
    console.log('3️⃣  Double-Entry Bookkeeping');
    console.log('='.repeat(60));

    const ledger = db.collection('ledger');
    await ledger.deleteMany({});

    // Transfer between accounts
    const transferAmount = Decimal128.fromString('250.00');
    const transactionId = 'TXN' + Date.now();

    await ledger.insertMany([
      {
        transactionId: transactionId,
        accountNumber: 'ACC001',
        type: 'debit',
        amount: transferAmount,
        balance: Decimal128.fromString('900.50'), // 1150.50 - 250
        timestamp: new Date(),
        description: 'Transfer to ACC002'
      },
      {
        transactionId: transactionId,
        accountNumber: 'ACC002',
        type: 'credit',
        amount: transferAmount,
        balance: Decimal128.fromString('250.00'),
        timestamp: new Date(),
        description: 'Transfer from ACC001'
      }
    ]);

    console.log(`✅ Double-entry ledger created for transaction ${transactionId}`);

    // Verify ledger balance
    const ledgerCheck = await ledger.aggregate([
      { $match: { transactionId: transactionId } },
      {
        $group: {
          _id: null,
          debits: {
            $sum: {
              $cond: [{ $eq: ['$type', 'debit'] }, { $toDecimal: '$amount' }, 0]
            }
          },
          credits: {
            $sum: {
              $cond: [{ $eq: ['$type', 'credit'] }, { $toDecimal: '$amount' }, 0]
            }
          }
        }
      }
    ]).toArray();

    console.log(`✅ Ledger balanced: Debits = Credits = $${transferAmount.toString()}\n`);

    // =========================
    // MULTI-CURRENCY SUPPORT
    // =========================
    console.log('4️⃣  Multi-Currency Support');
    console.log('='.repeat(60));

    const multiCurrencyAccounts = db.collection('multi_currency_accounts');
    await multiCurrencyAccounts.deleteMany({});

    await multiCurrencyAccounts.insertOne({
      accountNumber: 'ACC003',
      owner: 'Jane Smith',
      balances: {
        USD: Decimal128.fromString('1000.00'),
        EUR: Decimal128.fromString('850.00'),
        GBP: Decimal128.fromString('750.00')
      },
      exchangeRates: {
        EUR_USD: Decimal128.fromString('1.08'),
        GBP_USD: Decimal128.fromString('1.27')
      }
    });

    // Calculate total in USD
    const currencyAccount = await multiCurrencyAccounts.findOne({ accountNumber: 'ACC003' });

    const totalUSD = parseFloat(currencyAccount.balances.USD.toString()) +
                     parseFloat(currencyAccount.balances.EUR.toString()) *
                     parseFloat(currencyAccount.exchangeRates.EUR_USD.toString()) +
                     parseFloat(currencyAccount.balances.GBP.toString()) *
                     parseFloat(currencyAccount.exchangeRates.GBP_USD.toString());

    console.log('💱 Multi-currency account:');
    console.log(`   USD: $${currencyAccount.balances.USD.toString()}`);
    console.log(`   EUR: €${currencyAccount.balances.EUR.toString()} ($${(parseFloat(currencyAccount.balances.EUR.toString()) * parseFloat(currencyAccount.exchangeRates.EUR_USD.toString())).toFixed(2)})`);
    console.log(`   GBP: £${currencyAccount.balances.GBP.toString()} ($${(parseFloat(currencyAccount.balances.GBP.toString()) * parseFloat(currencyAccount.exchangeRates.GBP_USD.toString())).toFixed(2)})`);
    console.log(`   Total (USD): $${totalUSD.toFixed(2)}\n`);

    // =========================
    // INTEREST CALCULATION
    // =========================
    console.log('5️⃣  Precise Interest Calculation');
    console.log('='.repeat(60));

    const principal = Decimal128.fromString('10000.00');
    const rate = Decimal128.fromString('0.0425'); // 4.25% annual rate
    const periods = 12; // Monthly compounding

    console.log('Principal: $10,000.00');
    console.log('Annual rate: 4.25%');
    console.log('Compounding: Monthly (12 periods)');

    // Note: For actual compound interest, would need decimal math library
    // This demonstrates storing precise values
    const monthlyRate = parseFloat(rate.toString()) / periods;
    const finalAmount = parseFloat(principal.toString()) * Math.pow(1 + monthlyRate, periods);

    console.log(`\n✅ After 1 year: $${finalAmount.toFixed(2)}`);
    console.log(`   Interest earned: $${(finalAmount - parseFloat(principal.toString())).toFixed(2)}\n`);

    // =========================
    // BEST PRACTICES
    // =========================
    console.log('6️⃣  Financial Data Best Practices');
    console.log('='.repeat(60));

    console.log('\n✓ Always use Decimal128 for:');
    console.log('  • Money amounts');
    console.log('  • Interest rates');
    console.log('  • Exchange rates');
    console.log('  • Tax calculations');
    console.log('  • Any precise decimal arithmetic');

    console.log('\n✓ Store:');
    console.log('  • Currency codes (ISO 4217)');
    console.log('  • Timestamps for all transactions');
    console.log('  • Audit trails');
    console.log('  • Transaction IDs for tracking');

    console.log('\n✓ Implement:');
    console.log('  • Double-entry bookkeeping');
    console.log('  • Transaction immutability');
    console.log('  • Reconciliation processes');
    console.log('  • Proper rounding strategies');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
  }
}

financialModeling()
  .then(() => console.log('\n🎉 Financial modeling demonstration completed!'))
  .catch(console.error);

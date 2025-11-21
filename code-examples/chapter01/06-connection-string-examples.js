/**
 * Chapter 1 - Example 6: Connection String Examples
 *
 * Demonstrates various MongoDB connection string formats and options.
 * Note: Some examples may not work without proper MongoDB setup.
 */

const { MongoClient } = require('mongodb');

// Collection of connection string examples with explanations
const connectionExamples = {
  // Basic local connection
  local: {
    uri: 'mongodb://localhost:27017',
    description: 'Basic connection to local MongoDB instance',
    options: {}
  },

  // Connection with database name
  localWithDb: {
    uri: 'mongodb://localhost:27017/myDatabase',
    description: 'Connection with specific database',
    options: {}
  },

  // Connection with authentication
  authenticated: {
    uri: 'mongodb://username:password@localhost:27017',
    description: 'Connection with username and password',
    options: {
      authSource: 'admin'
    }
  },

  // Replica set connection
  replicaSet: {
    uri: 'mongodb://host1:27017,host2:27017,host3:27017',
    description: 'Connection to replica set',
    options: {
      replicaSet: 'myReplicaSet',
      readPreference: 'secondaryPreferred'
    }
  },

  // MongoDB Atlas (cloud) connection
  atlas: {
    uri: 'mongodb+srv://username:password@cluster0.mongodb.net',
    description: 'MongoDB Atlas cloud connection (SRV record)',
    options: {
      retryWrites: true,
      w: 'majority'
    }
  },

  // Connection with all common options
  fullOptions: {
    uri: 'mongodb://localhost:27017',
    description: 'Connection with comprehensive options',
    options: {
      maxPoolSize: 50,
      minPoolSize: 10,
      maxIdleTimeMS: 30000,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      family: 4, // Use IPv4
      connectTimeoutMS: 10000,
      retryWrites: true,
      retryReads: true,
      compressors: ['zstd', 'snappy', 'zlib']
    }
  },

  // Connection with write concern
  writeConcern: {
    uri: 'mongodb://localhost:27017',
    description: 'Connection with write concern options',
    options: {
      writeConcern: {
        w: 'majority',
        j: true,
        wtimeout: 5000
      }
    }
  },

  // Connection with read preference
  readPreference: {
    uri: 'mongodb://localhost:27017',
    description: 'Connection with read preference',
    options: {
      readPreference: 'primaryPreferred',
      readConcernLevel: 'majority'
    }
  },

  // TLS/SSL connection
  tls: {
    uri: 'mongodb://localhost:27017',
    description: 'Secure connection with TLS/SSL',
    options: {
      tls: true,
      tlsCertificateKeyFile: '/path/to/client.pem',
      tlsCAFile: '/path/to/ca.pem',
      tlsAllowInvalidCertificates: false
    }
  }
};

async function demonstrateConnection(name, config) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`📌 ${name.toUpperCase()}`);
  console.log('='.repeat(70));
  console.log(`Description: ${config.description}`);
  console.log(`URI: ${config.uri.replace(/:[^:@]+@/, ':****@')}`); // Hide password
  console.log('\nOptions:');
  console.log(JSON.stringify(config.options, null, 2));

  // Only actually connect to local instance
  if (name === 'local' || name === 'localWithDb') {
    try {
      const client = new MongoClient(config.uri, config.options);
      await client.connect();

      const db = client.db();
      await db.command({ ping: 1 });

      console.log('\n✅ Connection successful!');
      console.log(`   Connected to: ${db.databaseName || 'test'}`);

      // Get connection stats
      const adminDb = client.db('admin');
      const serverStatus = await adminDb.command({ serverStatus: 1 });

      console.log('\n📊 Connection Info:');
      console.log(`   MongoDB Version: ${serverStatus.version}`);
      console.log(`   Current Connections: ${serverStatus.connections.current}`);
      console.log(`   Available Connections: ${serverStatus.connections.available}`);

      await client.close();
      console.log('\n👋 Connection closed');

    } catch (error) {
      console.log('\n❌ Connection failed:', error.message);
    }
  } else {
    console.log('\n💡 Example shown for reference (not executed)');
  }
}

async function buildConnectionString() {
  console.log('\n' + '='.repeat(70));
  console.log('🔧 BUILDING CONNECTION STRINGS PROGRAMMATICALLY');
  console.log('='.repeat(70));

  // Build connection string from components
  const components = {
    protocol: 'mongodb',
    username: 'myUser',
    password: 'myPassword',
    hosts: ['host1:27017', 'host2:27017'],
    database: 'myDatabase',
    options: {
      replicaSet: 'myReplicaSet',
      authSource: 'admin',
      retryWrites: true,
      w: 'majority'
    }
  };

  // Construct the URI
  const credentials = `${components.username}:${components.password}`;
  const hosts = components.hosts.join(',');
  const optionsStr = Object.entries(components.options)
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

  const uri = `${components.protocol}://${credentials}@${hosts}/${components.database}?${optionsStr}`;

  console.log('\nComponents:');
  console.log(JSON.stringify(components, null, 2));

  console.log('\n📝 Generated Connection String:');
  console.log(uri.replace(/:[^:@]+@/, ':****@')); // Hide password

  console.log('\n💡 Best Practices:');
  console.log('   ✓ Store connection strings in environment variables');
  console.log('   ✓ Never commit credentials to version control');
  console.log('   ✓ Use connection pooling for production applications');
  console.log('   ✓ Set appropriate timeouts for your use case');
  console.log('   ✓ Enable retryable writes for resilience');
  console.log('   ✓ Use TLS/SSL for secure connections');
}

async function environmentVariables() {
  console.log('\n' + '='.repeat(70));
  console.log('🌍 CONNECTION STRING FROM ENVIRONMENT VARIABLES');
  console.log('='.repeat(70));

  // Example of reading from environment variables
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
  const mongoDatabase = process.env.MONGODB_DATABASE || 'test';

  console.log('\n💡 Using environment variables:');
  console.log('   MONGODB_URI: ' + mongoUri.replace(/:[^:@]+@/, ':****@'));
  console.log('   MONGODB_DATABASE: ' + mongoDatabase);

  console.log('\n📝 Example .env file:');
  console.log('   MONGODB_URI=mongodb://localhost:27017');
  console.log('   MONGODB_DATABASE=myapp');
  console.log('   MONGODB_MAX_POOL_SIZE=50');
  console.log('   MONGODB_MIN_POOL_SIZE=10');

  console.log('\n💻 Usage in code:');
  console.log('   const client = new MongoClient(process.env.MONGODB_URI);');
  console.log('   const db = client.db(process.env.MONGODB_DATABASE);');
}

async function main() {
  console.log('\n' + '='.repeat(70));
  console.log('MongoDB Connection String Examples');
  console.log('='.repeat(70));

  // Demonstrate each connection type
  for (const [name, config] of Object.entries(connectionExamples)) {
    await demonstrateConnection(name, config);
    await new Promise(resolve => setTimeout(resolve, 500)); // Small delay for readability
  }

  // Show how to build connection strings
  await buildConnectionString();

  // Show environment variable usage
  await environmentVariables();

  console.log('\n' + '='.repeat(70));
  console.log('✅ Connection string examples completed!');
  console.log('='.repeat(70));
}

// Execute
main()
  .then(() => {
    console.log('\n🎉 All examples completed successfully!\n');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n💥 Example failed:', error);
    process.exit(1);
  });

# Chapter 10: Security Fundamentals

## Overview

Security is paramount in any database system, and MongoDB provides comprehensive security features to protect your data at rest, in transit, and in use. This chapter covers the fundamental security mechanisms in MongoDB, including authentication, authorization, encryption, auditing, and network security. Understanding these concepts is essential for deploying secure MongoDB systems in production environments.

A well-secured MongoDB deployment implements defense-in-depth, using multiple layers of security controls to protect against various threat vectors. This chapter will guide you through implementing robust security practices for your MongoDB infrastructure.

## Learning Objectives

By the end of this chapter, you will be able to:

- Configure and use different authentication mechanisms
- Implement role-based access control (RBAC)
- Create custom roles with specific privileges
- Enable encryption at rest and in transit
- Configure and analyze audit logs
- Implement network security controls
- Follow security best practices and hardening guidelines
- Understand MongoDB Atlas security features
- Perform security assessments and compliance checks

## 10.1 Authentication Mechanisms

### SCRAM (Salted Challenge Response Authentication Mechanism)

SCRAM is the default authentication mechanism in MongoDB.

```javascript
// Enable authentication in mongod.conf
security:
  authorization: enabled

// Or via command line
// mongod --auth --dbpath /data/db

// Create initial admin user
use admin
db.createUser({
  user: "admin",
  pwd: "SecurePassword123!",
  roles: [
    { role: "userAdminAnyDatabase", db: "admin" },
    { role: "readWriteAnyDatabase", db: "admin" },
    { role: "dbAdminAnyDatabase", db: "admin" }
  ]
})

// Authenticate
db.auth("admin", "SecurePassword123!")

// Or connect with authentication
mongosh "mongodb://admin:SecurePassword123!@localhost:27017/admin"

// Create application user
use myapp
db.createUser({
  user: "appUser",
  pwd: passwordPrompt(),  // Prompt for password (more secure)
  roles: [
    { role: "readWrite", db: "myapp" }
  ]
})

// SCRAM-SHA-256 (default in MongoDB 4.0+)
// More secure than SCRAM-SHA-1
db.createUser({
  user: "secureUser",
  pwd: "VerySecurePassword456!",
  roles: [ { role: "readWrite", db: "myapp" } ],
  mechanisms: [ "SCRAM-SHA-256" ]
})

// Check authentication mechanisms
db.system.users.findOne({ user: "secureUser" })
```

### X.509 Certificate Authentication

X.509 certificates provide certificate-based authentication without passwords.

```javascript
// Generate certificates (production should use proper CA)
// 1. Create CA certificate
openssl req -new -x509 -days 3650 -out ca.pem -keyout ca-key.pem

// 2. Create server certificate
openssl req -new -out mongodb-server.csr -keyout mongodb-server-key.pem
openssl x509 -req -in mongodb-server.csr -CA ca.pem -CAkey ca-key.pem \
  -CAcreateserial -out mongodb-server.pem -days 3650

// 3. Combine key and certificate
cat mongodb-server-key.pem mongodb-server.pem > mongodb-server-combined.pem

// Configure mongod for X.509
security:
  authorization: enabled
  clusterAuthMode: x509
net:
  ssl:
    mode: requireSSL
    PEMKeyFile: /path/to/mongodb-server-combined.pem
    CAFile: /path/to/ca.pem
    allowConnectionsWithoutCertificates: false

// Create user with X.509 certificate
use $external
db.createUser({
  user: "CN=myapp,OU=Engineering,O=MyCompany,L=NewYork,ST=NY,C=US",
  roles: [
    { role: "readWrite", db: "myapp" }
  ]
})

// Connect with X.509 certificate
mongosh "mongodb://localhost:27017/myapp?authMechanism=MONGODB-X509" \
  --tls \
  --tlsCAFile ca.pem \
  --tlsCertificateKeyFile client-combined.pem
```

### LDAP Integration

```javascript
// Configure LDAP authentication in mongod.conf
security:
  authorization: enabled
  ldap:
    servers: "ldap.example.com"
    bind:
      method: "simple"
      queryUser: "cn=admin,dc=example,dc=com"
      queryPassword: "adminPassword"
    userToDNMapping:
      '[
        {
          match: "(.+)",
          substitution: "uid={0},ou=users,dc=example,dc=com"
        }
      ]'
setParameter:
  authenticationMechanisms: PLAIN,SCRAM-SHA-256

// Create LDAP-authenticated user
use $external
db.createUser({
  user: "john.doe",
  roles: [
    { role: "readWrite", db: "myapp" }
  ]
})

// Connect with LDAP credentials
mongosh "mongodb://john.doe:ldapPassword@localhost:27017/myapp?authMechanism=PLAIN"

// LDAP authorization (map LDAP groups to MongoDB roles)
security:
  ldap:
    authz:
      queryTemplate: "(&(objectClass=groupOfNames)(member=uid={USER},ou=users,dc=example,dc=com))"
```

### Kerberos Authentication

```javascript
// Configure Kerberos in mongod.conf
security:
  authorization: enabled
setParameter:
  authenticationMechanisms: GSSAPI

// Set Kerberos service principal
security:
  ldap:
    servers: "kdc.example.com"
setParameter:
  saslServiceName: "mongodb"

// Create Kerberos user
use $external
db.createUser({
  user: "user@EXAMPLE.COM",
  roles: [
    { role: "readWrite", db: "myapp" }
  ]
})

// Connect with Kerberos
mongosh "mongodb://user%40EXAMPLE.COM@mongodb.example.com/myapp?authMechanism=GSSAPI"
```

## 10.2 Authorization and Access Control

### Role-Based Access Control (RBAC)

```javascript
// Enable authorization
use admin
db.createUser({
  user: "admin",
  pwd: "adminPassword",
  roles: [ "root" ]
})

// Restart mongod with --auth

// Built-in database roles
const databaseRoles = {
  // Read roles
  read: "Read data from all non-system collections",
  readWrite: "Read and write data to all non-system collections",

  // Database admin roles
  dbAdmin: "Database administration tasks",
  dbOwner: "Combines readWrite, dbAdmin, userAdmin",
  userAdmin: "Create and modify roles and users",

  // Cluster admin roles
  clusterAdmin: "Full cluster administration",
  clusterManager: "Management and monitoring",
  clusterMonitor: "Read-only access to monitoring tools",
  hostManager: "Monitor and manage servers",

  // Backup and restore roles
  backup: "Backup data",
  restore: "Restore data",

  // Super user role
  root: "Unrestricted access to all resources"
};

// Create read-only user
use myapp
db.createUser({
  user: "readonly",
  pwd: "readonlyPassword",
  roles: [ { role: "read", db: "myapp" } ]
})

// Create read-write user
db.createUser({
  user: "appuser",
  pwd: "appuserPassword",
  roles: [
    { role: "readWrite", db: "myapp" },
    { role: "read", db: "reporting" }
  ]
})

// Create database admin
db.createUser({
  user: "dbadmin",
  pwd: "dbadminPassword",
  roles: [
    { role: "dbAdmin", db: "myapp" },
    { role: "readWrite", db: "myapp" }
  ]
})
```

### Built-in Roles

```javascript
// User administration across all databases
use admin
db.createUser({
  user: "userManager",
  pwd: "password",
  roles: [ "userAdminAnyDatabase" ]
})

// Read access to all databases
db.createUser({
  user: "globalReader",
  pwd: "password",
  roles: [ "readAnyDatabase" ]
})

// Read-write access to all databases
db.createUser({
  user: "globalWriter",
  pwd: "password",
  roles: [ "readWriteAnyDatabase" ]
})

// Database administration across all databases
db.createUser({
  user: "globalDbAdmin",
  pwd: "password",
  roles: [ "dbAdminAnyDatabase" ]
})

// Backup and restore
db.createUser({
  user: "backupUser",
  pwd: "password",
  roles: [ "backup", "restore" ]
})

// Cluster monitoring
db.createUser({
  user: "monitoringUser",
  pwd: "password",
  roles: [ "clusterMonitor" ]
})

// Check user roles
db.getUser("appuser")

// Grant additional role
db.grantRolesToUser("appuser", [
  { role: "dbAdmin", db: "myapp" }
])

// Revoke role
db.revokeRolesFromUser("appuser", [
  { role: "dbAdmin", db: "myapp" }
])
```

### Custom Role Creation

```javascript
// Create custom role for specific privileges
use myapp
db.createRole({
  role: "analyticsReader",
  privileges: [
    {
      resource: { db: "myapp", collection: "orders" },
      actions: [ "find", "listIndexes", "listCollections" ]
    },
    {
      resource: { db: "myapp", collection: "customers" },
      actions: [ "find", "listIndexes" ]
    },
    {
      resource: { db: "myapp", collection: "products" },
      actions: [ "find" ]
    }
  ],
  roles: []  // No inherited roles
})

// Create role with aggregation pipeline access
db.createRole({
  role: "reportGenerator",
  privileges: [
    {
      resource: { db: "myapp", collection: "sales" },
      actions: [
        "find",
        "listIndexes",
        "listCollections",
        "bypassDocumentValidation"  // For aggregation
      ]
    }
  ],
  roles: []
})

// Create role with limited write access
db.createRole({
  role: "dataImporter",
  privileges: [
    {
      resource: { db: "myapp", collection: "imports" },
      actions: [ "insert", "update", "remove" ]
    },
    {
      resource: { db: "myapp", collection: "imports" },
      actions: [ "createIndex", "dropIndex" ]
    }
  ],
  roles: []
})

// Create role with collection-level access
db.createRole({
  role: "customerServiceRep",
  privileges: [
    {
      resource: { db: "myapp", collection: "customers" },
      actions: [ "find", "update" ]
    },
    {
      resource: { db: "myapp", collection: "orders" },
      actions: [ "find" ]
    },
    {
      resource: { db: "myapp", collection: "tickets" },
      actions: [ "find", "insert", "update" ]
    }
  ],
  roles: []
})

// Grant custom role to user
db.createUser({
  user: "analyst",
  pwd: "analystPassword",
  roles: [ "analyticsReader" ]
})

// Update role privileges
db.updateRole("analyticsReader", {
  privileges: [
    {
      resource: { db: "myapp", collection: "orders" },
      actions: [ "find", "listIndexes", "listCollections" ]
    },
    {
      resource: { db: "myapp", collection: "revenue" },
      actions: [ "find" ]  // Added new collection
    }
  ]
})

// View role details
db.getRole("analyticsReader", { showPrivileges: true })

// Delete role
db.dropRole("analyticsReader")
```

### Database-Level vs Collection-Level Privileges

```javascript
// Database-level privilege (all collections)
db.createRole({
  role: "dbReadWrite",
  privileges: [
    {
      resource: { db: "myapp", collection: "" },  // Empty = all collections
      actions: [ "find", "insert", "update", "remove" ]
    }
  ],
  roles: []
})

// Collection-specific privileges
db.createRole({
  role: "ordersManager",
  privileges: [
    {
      resource: { db: "myapp", collection: "orders" },
      actions: [
        "find",
        "insert",
        "update",
        "remove",
        "createIndex",
        "dropIndex"
      ]
    },
    {
      resource: { db: "myapp", collection: "customers" },
      actions: [ "find" ]  // Read-only access to customers
    }
  ],
  roles: []
})

// System collections access
db.createRole({
  role: "systemCollectionsReader",
  privileges: [
    {
      resource: { db: "myapp", collection: "system.profile" },
      actions: [ "find" ]
    },
    {
      resource: { db: "myapp", collection: "system.indexes" },
      actions: [ "find" ]
    }
  ],
  roles: []
})

// Multiple database access
db.createRole({
  role: "multiDbUser",
  privileges: [
    {
      resource: { db: "myapp", collection: "" },
      actions: [ "find", "insert", "update" ]
    },
    {
      resource: { db: "reporting", collection: "" },
      actions: [ "find" ]
    },
    {
      resource: { db: "analytics", collection: "" },
      actions: [ "find" ]
    }
  ],
  roles: []
})

// Cluster-wide privileges
db.createRole({
  role: "clusterWideReader",
  privileges: [
    {
      resource: { cluster: true },
      actions: [ "listDatabases" ]
    },
    {
      resource: { db: "", collection: "" },  // All databases
      actions: [ "find" ]
    }
  ],
  roles: []
})
```

## 10.3 Encryption

### Encryption at Rest

```javascript
// Configure encryption at rest in mongod.conf
security:
  enableEncryption: true
  encryptionKeyFile: /path/to/keyfile

// Generate encryption key
openssl rand -base64 32 > /path/to/keyfile
chmod 600 /path/to/keyfile

// Using KMIP (Key Management Interoperability Protocol)
security:
  enableEncryption: true
  kmip:
    serverName: kmip.example.com
    port: 5696
    clientCertificateFile: /path/to/client.pem
    serverCAFile: /path/to/ca.pem

// Using AWS KMS
security:
  enableEncryption: true
  kmip:
    serverName: kms.us-east-1.amazonaws.com
    port: 443
    clientCertificateFile: /path/to/client.pem

// Verify encryption
use admin
db.serverStatus().security
// Should show: { "encryptionAtRest": "enabled" }

// Rotate encryption keys
db.adminCommand({
  rotateCertificates: 1,
  message: "Rotating encryption key"
})
```

### Encryption in Transit (TLS/SSL)

```javascript
// Configure TLS in mongod.conf
net:
  tls:
    mode: requireTLS
    certificateKeyFile: /path/to/server.pem
    CAFile: /path/to/ca.pem
    allowConnectionsWithoutCertificates: false
    allowInvalidCertificates: false

// Generate self-signed certificate (for testing only)
openssl req -newkey rsa:2048 -new -x509 -days 365 -nodes \
  -out server.pem -keyout server-key.pem
cat server-key.pem server.pem > server-combined.pem

// Connect with TLS
mongosh "mongodb://localhost:27017/myapp" \
  --tls \
  --tlsCAFile /path/to/ca.pem \
  --tlsCertificateKeyFile /path/to/client.pem

// Application connection with TLS
const { MongoClient } = require('mongodb');

const client = new MongoClient('mongodb://localhost:27017/myapp', {
  tls: true,
  tlsCAFile: '/path/to/ca.pem',
  tlsCertificateKeyFile: '/path/to/client.pem',
  tlsAllowInvalidCertificates: false,
  tlsAllowInvalidHostnames: false
});

// TLS with hostname validation
net:
  tls:
    mode: requireTLS
    certificateKeyFile: /path/to/server.pem
    CAFile: /path/to/ca.pem
    allowConnectionsWithoutCertificates: false
    allowInvalidHostnames: false  // Validate hostname

// Check TLS status
db.serverStatus().security.SSLServerSubjectName
db.serverStatus().security.SSLServerHasCertificateAuthority
```

### Client-Side Field Level Encryption (CSFLE)

```javascript
// Configure client-side encryption
const { MongoClient, ClientEncryption } = require('mongodb');
const { Binary } = require('mongodb');

// 1. Create data encryption key
const kmsProviders = {
  local: {
    key: Buffer.from(
      'abcdefghijklmnopqrstuvwxyz123456789012345678901234',
      'base64'
    )
  }
};

const keyVaultNamespace = 'encryption.__keyVault';

async function createDataKey() {
  const client = new MongoClient('mongodb://localhost:27017');
  await client.connect();

  const encryption = new ClientEncryption(client, {
    keyVaultNamespace,
    kmsProviders
  });

  const dataKeyId = await encryption.createDataKey('local', {
    keyAltNames: ['my-data-key']
  });

  console.log('Data Key ID:', dataKeyId);
  await client.close();
  return dataKeyId;
}

// 2. Configure automatic encryption
const schemaMap = {
  'myapp.users': {
    bsonType: 'object',
    properties: {
      ssn: {
        encrypt: {
          keyId: [dataKeyId],
          bsonType: 'string',
          algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Deterministic'
        }
      },
      creditCard: {
        encrypt: {
          keyId: [dataKeyId],
          bsonType: 'string',
          algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Random'
        }
      }
    }
  }
};

const client = new MongoClient('mongodb://localhost:27017', {
  autoEncryption: {
    keyVaultNamespace,
    kmsProviders,
    schemaMap
  }
});

// 3. Insert encrypted data (automatic)
await client.connect();
const db = client.db('myapp');
await db.collection('users').insertOne({
  name: 'John Doe',
  ssn: '123-45-6789',        // Automatically encrypted
  creditCard: '4111-1111-1111-1111'  // Automatically encrypted
});

// 4. Query encrypted data
const user = await db.collection('users').findOne({ name: 'John Doe' });
console.log(user.ssn);  // Automatically decrypted if authorized

// Manual encryption/decryption
const encryption = new ClientEncryption(client, {
  keyVaultNamespace,
  kmsProviders
});

const encryptedValue = await encryption.encrypt(
  'sensitive-data',
  {
    keyId: dataKeyId,
    algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Random'
  }
);

const decryptedValue = await encryption.decrypt(encryptedValue);
```

### Key Management Strategies

```javascript
// Key rotation strategy
async function rotateEncryptionKey() {
  const client = new MongoClient('mongodb://localhost:27017');
  await client.connect();

  const encryption = new ClientEncryption(client, {
    keyVaultNamespace: 'encryption.__keyVault',
    kmsProviders: {
      local: { key: newMasterKey }
    }
  });

  // Create new data key
  const newDataKeyId = await encryption.createDataKey('local');

  // Re-encrypt documents with new key
  const db = client.db('myapp');
  const users = await db.collection('users').find({}).toArray();

  for (const user of users) {
    if (user.ssn && user.ssn._bsontype === 'Binary') {
      // Decrypt with old key
      const decrypted = await encryption.decrypt(user.ssn);

      // Encrypt with new key
      const reencrypted = await encryption.encrypt(decrypted, {
        keyId: newDataKeyId,
        algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Deterministic'
      });

      // Update document
      await db.collection('users').updateOne(
        { _id: user._id },
        { $set: { ssn: reencrypted } }
      );
    }
  }

  await client.close();
}

// Use AWS KMS for key management
const kmsProviders = {
  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
};

const encryption = new ClientEncryption(client, {
  keyVaultNamespace: 'encryption.__keyVault',
  kmsProviders
});

const dataKeyId = await encryption.createDataKey('aws', {
  masterKey: {
    region: 'us-east-1',
    key: 'arn:aws:kms:us-east-1:123456789:key/12345678-1234-1234-1234-123456789012'
  }
});
```

## 10.4 Auditing

### Audit Log Configuration

```javascript
// Configure auditing in mongod.conf
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
  filter: '{ atype: { $in: [ "authenticate", "authCheck" ] } }'

// Audit all events
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json

// Audit to syslog
auditLog:
  destination: syslog
  format: JSON

// Audit filter for specific operations
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
  filter: |
    {
      atype: "authCheck",
      "param.command": { $in: ["find", "insert", "update", "delete"] }
    }

// Audit specific database operations
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
  filter: |
    {
      atype: "authCheck",
      "param.ns": { $regex: "^myapp\\." }
    }
```

### Tracking Database Operations

```javascript
// Audit authentication attempts
{
  filter: '{ atype: "authenticate" }'
}

// Sample audit log entry for authentication
{
  "atype": "authenticate",
  "ts": {"$date": "2024-01-15T10:30:45.123Z"},
  "local": {"ip": "127.0.0.1", "port": 27017},
  "remote": {"ip": "192.168.1.100", "port": 52134},
  "users": [{"user": "appuser", "db": "myapp"}],
  "roles": [{"role": "readWrite", "db": "myapp"}],
  "param": {
    "mechanism": "SCRAM-SHA-256"
  },
  "result": 0  // 0 = success
}

// Audit authorization checks
{
  filter: '{ atype: "authCheck" }'
}

// Sample audit log for authorization
{
  "atype": "authCheck",
  "ts": {"$date": "2024-01-15T10:31:00.456Z"},
  "local": {"ip": "127.0.0.1", "port": 27017},
  "remote": {"ip": "192.168.1.100", "port": 52134},
  "users": [{"user": "appuser", "db": "myapp"}],
  "roles": [{"role": "readWrite", "db": "myapp"}],
  "param": {
    "command": "insert",
    "ns": "myapp.orders",
    "args": {"documents": [...]}
  },
  "result": 0  // 0 = authorized
}

// Audit DDL operations
{
  filter: |
    {
      atype: "authCheck",
      "param.command": {
        $in: [
          "createCollection",
          "dropCollection",
          "createIndex",
          "dropIndex",
          "renameCollection"
        ]
      }
    }
}

// Audit failed operations
{
  filter: '{ result: { $ne: 0 } }'
}

// Audit user management
{
  filter: |
    {
      atype: "authCheck",
      "param.command": {
        $in: [
          "createUser",
          "dropUser",
          "updateUser",
          "grantRolesToUser",
          "revokeRolesFromUser"
        ]
      }
    }
}
```

### Compliance Requirements

```javascript
// PCI-DSS compliance audit configuration
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
  filter: |
    {
      $or: [
        { atype: "authenticate" },
        { atype: "authCheck" },
        {
          atype: "createUser",
          "param.roles": { $exists: true }
        },
        {
          atype: "authCheck",
          "param.ns": { $regex: "^creditcards\\." }
        }
      ]
    }

// HIPAA compliance - track PHI access
auditLog:
  filter: |
    {
      $or: [
        {
          atype: "authCheck",
          "param.ns": { $regex: "^medical\\." }
        },
        {
          atype: "authCheck",
          "param.command": "find",
          "param.args.filter.ssn": { $exists: true }
        }
      ]
    }

// GDPR compliance - track personal data access
auditLog:
  filter: |
    {
      atype: "authCheck",
      "param.ns": { $in: ["users.profile", "users.contacts"] }
    }
```

### Log Analysis and Monitoring

```javascript
// Parse and analyze audit logs
const fs = require('fs');
const readline = require('readline');

async function analyzeAuditLog(filePath) {
  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  const stats = {
    totalEvents: 0,
    authSuccess: 0,
    authFailure: 0,
    unauthorizedAccess: 0,
    byUser: {},
    byCommand: {}
  };

  for await (const line of rl) {
    try {
      const event = JSON.parse(line);
      stats.totalEvents++;

      // Track authentication
      if (event.atype === 'authenticate') {
        if (event.result === 0) {
          stats.authSuccess++;
        } else {
          stats.authFailure++;
        }
      }

      // Track authorization failures
      if (event.atype === 'authCheck' && event.result !== 0) {
        stats.unauthorizedAccess++;
      }

      // Track by user
      if (event.users && event.users.length > 0) {
        const user = event.users[0].user;
        stats.byUser[user] = (stats.byUser[user] || 0) + 1;
      }

      // Track by command
      if (event.param && event.param.command) {
        const cmd = event.param.command;
        stats.byCommand[cmd] = (stats.byCommand[cmd] || 0) + 1;
      }

    } catch (error) {
      console.error('Error parsing line:', error);
    }
  }

  return stats;
}

// Alert on suspicious activity
function detectSuspiciousActivity(event) {
  const alerts = [];

  // Multiple failed authentication attempts
  if (event.atype === 'authenticate' && event.result !== 0) {
    alerts.push({
      severity: 'high',
      message: `Failed authentication for user ${event.users[0].user}`,
      timestamp: event.ts
    });
  }

  // Unauthorized access attempts
  if (event.atype === 'authCheck' && event.result !== 0) {
    alerts.push({
      severity: 'medium',
      message: `Unauthorized ${event.param.command} attempt on ${event.param.ns}`,
      user: event.users[0].user,
      timestamp: event.ts
    });
  }

  // After-hours access
  const hour = new Date(event.ts.$date).getHours();
  if (hour < 6 || hour > 22) {
    alerts.push({
      severity: 'low',
      message: `After-hours access by ${event.users[0].user}`,
      timestamp: event.ts
    });
  }

  return alerts;
}
```

## 10.5 Network Security

### IP Whitelisting

```javascript
// Configure IP binding in mongod.conf
net:
  bindIp: 127.0.0.1,192.168.1.100,10.0.0.5
  port: 27017

// Allow connections from specific subnets
net:
  bindIp: 0.0.0.0
  port: 27017

// Use firewall rules (iptables on Linux)
// Allow only specific IPs
sudo iptables -A INPUT -p tcp --dport 27017 -s 192.168.1.0/24 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 27017 -j DROP

// AWS Security Group rules
// Allow MongoDB port only from application servers
{
  "IpProtocol": "tcp",
  "FromPort": 27017,
  "ToPort": 27017,
  "IpRanges": [
    {"CidrIp": "10.0.1.0/24", "Description": "App servers subnet"}
  ]
}
```

### VPC and Private Endpoints

```javascript
// MongoDB Atlas VPC Peering
// 1. Create VPC peering connection in Atlas
// 2. Accept peering connection in AWS VPC
// 3. Update route tables

// AWS VPC Configuration
{
  "VpcId": "vpc-12345678",
  "PeeringConnectionId": "pcx-abcdef12",
  "DestinationCidrBlock": "10.0.0.0/16"  // Atlas VPC CIDR
}

// Private endpoint configuration (AWS PrivateLink)
// MongoDB Atlas automatically creates endpoint service
// Connect via private endpoint
mongodb+srv://cluster0-pl-0.mongodb.net/myapp

// Azure Private Link
// Similar configuration for Azure environments
// Google Cloud Private Service Connect
// Available for GCP deployments
```

### Firewall Configuration

```javascript
// UFW (Uncomplicated Firewall) on Ubuntu
sudo ufw allow from 192.168.1.0/24 to any port 27017
sudo ufw enable

// FirewallD on CentOS/RHEL
sudo firewall-cmd --permanent --add-rich-rule='
  rule family="ipv4"
  source address="192.168.1.0/24"
  port protocol="tcp" port="27017" accept'
sudo firewall-cmd --reload

// Windows Firewall
New-NetFirewallRule -DisplayName "MongoDB" `
  -Direction Inbound `
  -Protocol TCP `
  -LocalPort 27017 `
  -Action Allow `
  -RemoteAddress 192.168.1.0/24

// Network segmentation
// Place MongoDB in private subnet
// Use bastion host for administrative access
// Application servers in separate subnet with controlled access
```

### MongoDB Atlas Security Features

```javascript
// Atlas security features:
// 1. Network access control
//    - IP whitelist
//    - VPC peering
//    - Private endpoints

// 2. Authentication
//    - SCRAM-SHA-256 (default)
//    - X.509 certificates
//    - AWS IAM authentication
//    - LDAP integration (Enterprise)

// 3. Authorization
//    - Built-in and custom roles
//    - Database-specific access
//    - Project-level access control

// 4. Encryption
//    - Encryption at rest (enabled by default)
//    - Encryption in transit (TLS/SSL required)
//    - Client-side field level encryption

// 5. Auditing (MongoDB 4.0+)
//    - System event auditing
//    - Configurable filters
//    - Export to AWS CloudWatch, Azure Monitor

// 6. Compliance certifications
//    - SOC 2 Type II
//    - PCI-DSS
//    - HIPAA (with BAA)
//    - GDPR
//    - ISO 27001

// Connection string with all security features
const uri = `mongodb+srv://username:password@cluster0.example.mongodb.net/myapp
  ?retryWrites=true
  &w=majority
  &readPreference=secondaryPreferred
  &tls=true
  &authSource=admin
  &authMechanism=SCRAM-SHA-256`;

// Atlas API for security automation
const axios = require('axios');

async function configureAtlasSecurity() {
  const apiKey = process.env.ATLAS_API_KEY;
  const apiSecret = process.env.ATLAS_API_SECRET;

  // Add IP whitelist entry
  await axios.post(
    'https://cloud.mongodb.com/api/atlas/v1.0/groups/{projectId}/whitelist',
    {
      ipAddress: '203.0.113.0',
      comment: 'Production app server'
    },
    {
      auth: { username: apiKey, password: apiSecret }
    }
  );

  // Create database user
  await axios.post(
    'https://cloud.mongodb.com/api/atlas/v1.0/groups/{projectId}/databaseUsers',
    {
      username: 'appuser',
      password: 'securePassword',
      roles: [
        { databaseName: 'myapp', roleName: 'readWrite' }
      ]
    },
    {
      auth: { username: apiKey, password: apiSecret }
    }
  );
}
```

## Real-World Use Cases

### Multi-Tier Application Security

```javascript
// Production security architecture

// 1. Application tier - read-write access
use myapp
db.createUser({
  user: "app_readwrite",
  pwd: passwordPrompt(),
  roles: [
    {
      role: "readWrite",
      db: "myapp"
    }
  ]
})

// 2. Reporting tier - read-only access
db.createUser({
  user: "reporting_readonly",
  pwd: passwordPrompt(),
  roles: [
    {
      role: "read",
      db: "myapp"
    }
  ]
})

// 3. Analytics tier - specific collections
db.createRole({
  role: "analyticsAccess",
  privileges: [
    {
      resource: { db: "myapp", collection: "analytics_summary" },
      actions: [ "find", "listIndexes" ]
    }
  ],
  roles: []
})

db.createUser({
  user: "analytics_user",
  pwd: passwordPrompt(),
  roles: [ "analyticsAccess" ]
})

// 4. Admin tier - full access
db.createUser({
  user: "db_admin",
  pwd: passwordPrompt(),
  roles: [
    { role: "dbOwner", db: "myapp" },
    { role: "clusterMonitor", db: "admin" }
  ]
})

// 5. Backup tier
use admin
db.createUser({
  user: "backup_user",
  pwd: passwordPrompt(),
  roles: [ "backup" ]
})
```

### Healthcare Application (HIPAA Compliance)

```javascript
// HIPAA-compliant configuration

// 1. Enable encryption at rest
security:
  enableEncryption: true
  encryptionKeyFile: /secure/path/keyfile

// 2. Enable TLS
net:
  tls:
    mode: requireTLS
    certificateKeyFile: /secure/path/server.pem
    CAFile: /secure/path/ca.pem

// 3. Enable auditing
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
  filter: |
    {
      $or: [
        { atype: "authenticate" },
        { atype: "authCheck" },
        {
          "param.ns": {
            $regex: "^medical\\.(patients|records|prescriptions)"
          }
        }
      ]
    }

// 4. Create role for healthcare provider
use medical
db.createRole({
  role: "healthcareProvider",
  privileges: [
    {
      resource: { db: "medical", collection: "patients" },
      actions: [ "find", "update" ]
    },
    {
      resource: { db: "medical", collection: "records" },
      actions: [ "find", "insert" ]
    }
  ],
  roles: []
})

// 5. Implement field-level encryption for PHI
const schemaMap = {
  'medical.patients': {
    bsonType: 'object',
    properties: {
      ssn: {
        encrypt: {
          keyId: [dataKeyId],
          bsonType: 'string',
          algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Deterministic'
        }
      },
      medicalHistory: {
        encrypt: {
          keyId: [dataKeyId],
          bsonType: 'string',
          algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Random'
        }
      }
    }
  }
};
```

## Best Practices

1. **Enable Authentication**: Always run MongoDB with `--auth` in production
2. **Use Strong Passwords**: Minimum 12 characters with complexity requirements
3. **Principle of Least Privilege**: Grant only necessary permissions
4. **Enable Encryption**: Use TLS for transit and encryption at rest
5. **Regular Auditing**: Review audit logs for suspicious activity
6. **Network Isolation**: Place MongoDB in private networks
7. **Keep MongoDB Updated**: Apply security patches promptly
8. **Rotate Credentials**: Regularly rotate passwords and keys
9. **Monitor Access**: Track who accesses what and when
10. **Backup Security**: Secure backup files with encryption

## Chapter Summary

MongoDB provides comprehensive security features for protecting data:

- **Authentication**: Multiple mechanisms including SCRAM, X.509, LDAP, and Kerberos
- **Authorization**: Role-based access control with built-in and custom roles
- **Encryption**: Support for encryption at rest, in transit, and field-level encryption
- **Auditing**: Comprehensive audit logging for compliance and security monitoring
- **Network Security**: IP whitelisting, VPC peering, and private endpoints

Implementing these security measures is essential for protecting sensitive data and meeting compliance requirements in production MongoDB deployments.

## Review Questions

1. **What is the default authentication mechanism in MongoDB?**
   - LDAP
   - SCRAM-SHA-256
   - X.509
   - Kerberos

2. **Which role provides complete database administration capabilities?**
   - read
   - readWrite
   - dbOwner
   - userAdmin

3. **What does encryption at rest protect?**
   - Data on disk
   - Data in transit
   - Data in memory
   - Network connections

4. **Which write concern should be used with encryption at rest?**
   - w: 0
   - w: 1
   - w: "majority" with j: true
   - Any write concern works

5. **What is the purpose of audit logs?**
   - Improve performance
   - Track database operations for compliance and security
   - Store user data
   - Manage connections

6. **How many voting members can a replica set have?**
   - Up to 5
   - Up to 7
   - Up to 12
   - Unlimited

7. **What does TLS/SSL encryption protect?**
   - Data at rest
   - Data in transit
   - Both
   - Neither

8. **Which authentication mechanism uses certificates?**
   - SCRAM
   - X.509
   - LDAP
   - Username/password

9. **What is client-side field level encryption (CSFLE)?**
   - Server-side encryption
   - Encryption of specific fields before sending to MongoDB
   - Network encryption
   - Disk encryption

10. **What should you do first when securing a MongoDB deployment?**
    - Enable encryption at rest
    - Enable authentication
    - Configure auditing
    - Set up backups

**Answers**: 1-SCRAM-SHA-256, 2-dbOwner, 3-Data on disk, 4-w:"majority" with j:true, 5-Track operations for compliance, 6-Up to 7, 7-Data in transit, 8-X.509, 9-Encryption of specific fields, 10-Enable authentication

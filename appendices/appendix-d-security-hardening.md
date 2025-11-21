# Appendix D: Security Hardening and Compliance Guide

## Table of Contents
- [Security Configuration Checklist](#security-configuration-checklist)
- [Authentication and Authorization](#authentication-and-authorization)
- [Network Security](#network-security)
- [Encryption](#encryption)
- [Auditing](#auditing)
- [HIPAA Compliance](#hipaa-compliance)
- [PCI DSS Compliance](#pci-dss-compliance)
- [SOC 2 Compliance](#soc-2-compliance)
- [GDPR Compliance](#gdpr-compliance)
- [Security Best Practices](#security-best-practices)
- [Penetration Testing](#penetration-testing)
- [Incident Response](#incident-response)

---

## Security Configuration Checklist

### Essential Security Controls

#### ✅ Authentication & Access Control

- [ ] **Enable authentication**
  ```yaml
  # mongod.conf
  security:
    authorization: enabled
  ```

- [ ] **Use strong passwords**
  - Minimum 12 characters
  - Mix of uppercase, lowercase, numbers, symbols
  - Change default passwords immediately

- [ ] **Implement role-based access control (RBAC)**
  ```javascript
  db.createUser({
    user: "appUser",
    pwd: passwordPrompt(),
    roles: [
      { role: "readWrite", db: "myDatabase" },
      { role: "read", db: "reporting" }
    ]
  })
  ```

- [ ] **Use separate accounts for different applications**
  - One account per application
  - Principle of least privilege

- [ ] **Enable keyfile authentication for replica sets**
  ```yaml
  security:
    keyFile: /etc/mongodb-keyfile
  ```

- [ ] **Use x.509 certificates for internal authentication**
  ```yaml
  security:
    clusterAuthMode: x509
  ```

#### ✅ Network Security

- [ ] **Bind to specific IP addresses**
  ```yaml
  net:
    bindIp: 127.0.0.1,<private-ip>
    # Never use 0.0.0.0 in production
  ```

- [ ] **Use firewalls**
  ```bash
  # UFW example
  sudo ufw allow from <app-server-ip> to any port 27017
  sudo ufw deny 27017
  ```

- [ ] **Enable TLS/SSL**
  ```yaml
  net:
    tls:
      mode: requireTLS
      certificateKeyFile: /etc/mongodb/ssl/server.pem
      CAFile: /etc/mongodb/ssl/ca.pem
  ```

- [ ] **Use VPN or private networks**
  - Never expose MongoDB to public internet
  - Use VPC or VPN for connections

#### ✅ Encryption

- [ ] **Enable encryption at rest**
  ```yaml
  security:
    enableEncryption: true
    encryptionKeyFile: /etc/mongodb-keyfile
  ```

- [ ] **Enable encryption in transit (TLS)**
  ```yaml
  net:
    tls:
      mode: requireTLS
  ```

- [ ] **Implement client-side field level encryption (CSFLE)**
  ```javascript
  // For sensitive fields like SSN, credit cards
  ```

#### ✅ Auditing

- [ ] **Enable auditing (Enterprise)**
  ```yaml
  auditLog:
    destination: file
    format: JSON
    path: /var/log/mongodb/audit.json
    filter: '{ atype: { $in: ["authenticate", "createUser", "dropUser"] } }'
  ```

- [ ] **Monitor authentication attempts**
- [ ] **Track privileged operations**
- [ ] **Retain audit logs for compliance period**

#### ✅ System Hardening

- [ ] **Disable server-side JavaScript execution**
  ```yaml
  security:
    javascriptEnabled: false
  ```

- [ ] **Run MongoDB as dedicated user**
  ```bash
  useradd -r -M -s /bin/false mongodb
  ```

- [ ] **Set appropriate file permissions**
  ```bash
  chmod 600 /etc/mongodb-keyfile
  chown mongodb:mongodb /etc/mongodb-keyfile
  ```

- [ ] **Keep MongoDB updated**
  ```bash
  # Regular security patches
  sudo apt-get update
  sudo apt-get upgrade mongodb-org
  ```

- [ ] **Disable HTTP interface (deprecated but check)**
  ```yaml
  net:
    http:
      enabled: false
  ```

#### ✅ Backup Security

- [ ] **Encrypt backups**
- [ ] **Store backups in secure location**
- [ ] **Test backup restoration regularly**
- [ ] **Implement backup retention policy**

---

## Authentication and Authorization

### Enable Authentication

```bash
# 1. Start MongoDB without authentication
mongod --config /etc/mongod.conf

# 2. Create admin user
mongosh
use admin
db.createUser({
  user: "admin",
  pwd: passwordPrompt(),
  roles: [
    { role: "userAdminAnyDatabase", db: "admin" },
    { role: "readWriteAnyDatabase", db: "admin" }
  ]
})

# 3. Enable authentication in config
# Edit /etc/mongod.conf
security:
  authorization: enabled

# 4. Restart MongoDB
sudo systemctl restart mongod

# 5. Connect with authentication
mongosh -u admin -p --authenticationDatabase admin
```

### Authentication Mechanisms

#### SCRAM (Default)
```javascript
// Create user with SCRAM-SHA-256
db.createUser({
  user: "appUser",
  pwd: passwordPrompt(),
  roles: [{ role: "readWrite", db: "myDatabase" }],
  mechanisms: ["SCRAM-SHA-256"]
})
```

#### x.509 Certificate Authentication
```yaml
# mongod.conf
security:
  clusterAuthMode: x509

net:
  tls:
    mode: requireTLS
    certificateKeyFile: /etc/ssl/mongodb.pem
    CAFile: /etc/ssl/ca.pem
```

```javascript
// Create user from certificate
db.getSiblingDB("$external").runCommand({
  createUser: "CN=myUser,OU=IT,O=MyCompany,L=NYC,ST=NY,C=US",
  roles: [
    { role: "readWrite", db: "myDatabase" }
  ]
})
```

#### LDAP Authentication (Enterprise)
```yaml
security:
  authorization: enabled
  ldap:
    servers: "ldap.example.com"
    bind:
      queryUser: "cn=admin,dc=example,dc=com"
      queryPassword: "password"
    userToDNMapping: '[{match: "(.+)", substitution: "cn={0},ou=users,dc=example,dc=com"}]'
```

### Role-Based Access Control

#### Built-in Roles

```javascript
// Database User Roles
"read"              // Read data on all non-system collections
"readWrite"         // Read and write data

// Database Admin Roles
"dbAdmin"           // Perform admin tasks
"userAdmin"         // Create and modify users and roles
"dbOwner"           // Full database access

// Cluster Admin Roles
"clusterAdmin"      // Full cluster admin access
"clusterManager"    // Manage and monitor cluster
"clusterMonitor"    // Read-only access to monitoring tools
"hostManager"       // Monitor and manage servers

// Backup/Restore Roles
"backup"            // Backup data
"restore"           // Restore data

// All-Database Roles
"readAnyDatabase"
"readWriteAnyDatabase"
"userAdminAnyDatabase"
"dbAdminAnyDatabase"

// Superuser Role
"root"              // Full access (use sparingly)
```

#### Custom Roles

```javascript
// Create custom role
db.createRole({
  role: "readOrders",
  privileges: [
    {
      resource: { db: "sales", collection: "orders" },
      actions: ["find", "listIndexes", "listCollections"]
    },
    {
      resource: { db: "sales", collection: "customers" },
      actions: ["find"]
    }
  ],
  roles: []
})

// Create role with inherited roles
db.createRole({
  role: "dataAnalyst",
  privileges: [
    {
      resource: { db: "analytics", collection: "" },
      actions: ["find", "listCollections"]
    }
  ],
  roles: [
    { role: "read", db: "reporting" }
  ]
})

// Grant role to user
db.grantRolesToUser("analyst", ["dataAnalyst"])
```

### Privilege Actions

```javascript
// Query and Write Actions
"find", "insert", "update", "remove"

// Database Management
"createCollection", "dropCollection"
"createIndex", "dropIndex"
"collStats", "dbStats"

// Deployment Management
"replSetConfigure", "replSetGetStatus"
"shardingState", "addShard"

// Change Streams
"changeStream", "find"

// Server Administration
"serverStatus", "connPoolStats"
"shutdown", "fsync"
```

---

## Network Security

### Firewall Configuration

#### iptables
```bash
# Allow from specific IP
sudo iptables -A INPUT -p tcp -s 192.168.1.100 --dport 27017 -j ACCEPT

# Drop all other connections to MongoDB
sudo iptables -A INPUT -p tcp --dport 27017 -j DROP

# Save rules
sudo iptables-save > /etc/iptables/rules.v4
```

#### UFW (Ubuntu)
```bash
# Allow from specific IP
sudo ufw allow from 192.168.1.100 to any port 27017

# Deny all other
sudo ufw deny 27017

# Enable firewall
sudo ufw enable

# Check status
sudo ufw status
```

#### firewalld (RHEL/CentOS)
```bash
# Add rich rule
sudo firewall-cmd --permanent --add-rich-rule='
  rule family="ipv4"
  source address="192.168.1.100"
  port protocol="tcp" port="27017"
  accept'

# Reload
sudo firewall-cmd --reload
```

### TLS/SSL Configuration

#### Generate Certificates

```bash
# 1. Generate CA key and certificate
openssl genrsa -out ca-key.pem 4096
openssl req -new -x509 -days 3650 -key ca-key.pem -out ca-cert.pem

# 2. Generate server key and certificate signing request
openssl genrsa -out server-key.pem 4096
openssl req -new -key server-key.pem -out server-csr.pem

# 3. Sign server certificate with CA
openssl x509 -req -in server-csr.pem -CA ca-cert.pem -CAkey ca-key.pem \
  -CAcreateserial -out server-cert.pem -days 365

# 4. Combine server key and certificate
cat server-key.pem server-cert.pem > server.pem

# 5. Set permissions
chmod 600 server.pem
chown mongodb:mongodb server.pem
```

#### Configure MongoDB for TLS

```yaml
# mongod.conf
net:
  tls:
    mode: requireTLS
    certificateKeyFile: /etc/mongodb/ssl/server.pem
    CAFile: /etc/mongodb/ssl/ca-cert.pem
    allowConnectionsWithoutCertificates: false
    allowInvalidCertificates: false
    allowInvalidHostnames: false
```

#### Connect with TLS

```bash
mongosh --tls \
  --tlsCAFile /etc/mongodb/ssl/ca-cert.pem \
  --tlsCertificateKeyFile /etc/mongodb/ssl/client.pem \
  --host mongodb.example.com
```

### IP Whitelisting

```yaml
# mongod.conf
net:
  bindIp: 127.0.0.1,10.0.0.5
  # Only listen on localhost and private IP
```

```javascript
// MongoDB Atlas IP Whitelist (via Atlas UI or API)
// Add allowed IP addresses
// Use VPC peering for better security
```

---

## Encryption

### Encryption at Rest

#### Enable Encryption at Rest (Enterprise)

```yaml
# mongod.conf
security:
  enableEncryption: true
  encryptionCipherMode: AES256-CBC
  encryptionKeyFile: /etc/mongodb/encryption-keyfile
```

```bash
# Generate encryption key
openssl rand -base64 32 > /etc/mongodb/encryption-keyfile
chmod 600 /etc/mongodb/encryption-keyfile
chown mongodb:mongodb /etc/mongodb/encryption-keyfile
```

#### KMIP Integration (Enterprise)

```yaml
security:
  enableEncryption: true
  kmip:
    serverName: kmip.example.com
    port: 5696
    clientCertificateFile: /etc/mongodb/kmip-client.pem
    serverCAFile: /etc/mongodb/kmip-ca.pem
```

#### Cloud Provider KMS Integration

```yaml
# AWS KMS
security:
  enableEncryption: true
  encryptionCipherMode: AES256-GCM
  awsKMS:
    accessKeyId: <access-key>
    secretAccessKey: <secret-key>
    region: us-east-1
    keyId: <kms-key-id>
```

### Encryption in Transit

Already covered in [Network Security](#network-security) section with TLS/SSL configuration.

### Client-Side Field Level Encryption (CSFLE)

```javascript
const { MongoClient, ClientEncryption } = require('mongodb');

// 1. Generate data encryption key
const kmsProviders = {
  local: {
    key: Buffer.from(process.env.LOCAL_MASTER_KEY, 'base64')
  }
};

const keyVaultNamespace = 'encryption.__keyVault';

const client = new MongoClient(uri);
await client.connect();

const encryption = new ClientEncryption(client, {
  keyVaultNamespace,
  kmsProviders
});

const dataKeyId = await encryption.createDataKey('local');

// 2. Configure auto encryption
const autoEncryptionOpts = {
  keyVaultNamespace,
  kmsProviders,
  schemaMap: {
    'myDatabase.users': {
      bsonType: 'object',
      encryptMetadata: {
        keyId: [dataKeyId]
      },
      properties: {
        ssn: {
          encrypt: {
            bsonType: 'string',
            algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Deterministic'
          }
        },
        creditCard: {
          encrypt: {
            bsonType: 'string',
            algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Random'
          }
        }
      }
    }
  }
};

const encryptedClient = new MongoClient(uri, { autoEncryption: autoEncryptionOpts });
await encryptedClient.connect();

// 3. Insert encrypted data (automatic)
await encryptedClient.db('myDatabase').collection('users').insertOne({
  name: 'John Doe',
  ssn: '123-45-6789',           // Automatically encrypted
  creditCard: '4111111111111111' // Automatically encrypted
});
```

---

## Auditing

### Enable Auditing (Enterprise)

```yaml
# mongod.conf
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
  filter: '{ atype: { $in: ["authenticate", "createUser", "dropUser", "dropDatabase"] } }'
```

### Audit Event Filters

```javascript
// Audit authentication events
{
  atype: "authenticate"
}

// Audit user management
{
  atype: { $in: ["createUser", "updateUser", "dropUser"] }
}

// Audit data access
{
  "atype": "authCheck",
  "param.command": { $in: ["find", "insert", "update", "delete"] }
}

// Audit administrative actions
{
  atype: { $in: ["createCollection", "dropCollection", "dropDatabase", "shutdown"] }
}

// Audit specific database
{
  "param.ns": /^myDatabase\./
}

// Audit failed operations
{
  "result": { $ne: 0 }
}

// Combined filter
{
  $or: [
    { atype: "authenticate" },
    { atype: { $in: ["createUser", "dropUser"] } },
    {
      atype: "authCheck",
      "param.command": "find",
      "param.ns": "sensitive.collection"
    }
  ]
}
```

### Analyzing Audit Logs

```javascript
// Read audit log (it's JSON lines)
const fs = require('fs');
const readline = require('readline');

const stream = fs.createReadStream('/var/log/mongodb/audit.json');
const rl = readline.createInterface({ input: stream });

rl.on('line', (line) => {
  const event = JSON.parse(line);

  // Filter failed authentication attempts
  if (event.atype === 'authenticate' && event.result !== 0) {
    console.log('Failed login:', event);
  }
});
```

---

## HIPAA Compliance

### HIPAA Requirements for MongoDB

#### Technical Safeguards

- [ ] **Access Control**
  - Unique user identification
  - Emergency access procedure
  - Automatic logoff
  - Encryption and decryption

- [ ] **Audit Controls**
  - Enable comprehensive auditing
  - Log all access to PHI
  - Retain logs for 6 years

- [ ] **Integrity**
  - Mechanisms to authenticate ePHI
  - Prevent improper alteration

- [ ] **Transmission Security**
  - Encrypt data in transit (TLS)
  - Network communications security

#### HIPAA-Compliant Configuration

```yaml
# mongod.conf for HIPAA compliance
security:
  authorization: enabled
  enableEncryption: true
  encryptionCipherMode: AES256-CBC
  encryptionKeyFile: /etc/mongodb/encryption-keyfile

net:
  tls:
    mode: requireTLS
    certificateKeyFile: /etc/mongodb/ssl/server.pem
    CAFile: /etc/mongodb/ssl/ca-cert.pem

auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
  filter: |
    {
      $or: [
        { atype: "authenticate" },
        { atype: { $in: ["createUser", "updateUser", "dropUser"] } },
        {
          atype: "authCheck",
          "param.ns": /^healthcare\./
        }
      ]
    }

systemLog:
  destination: file
  path: /var/log/mongodb/mongod.log
  logAppend: true
```

#### Data Handling

```javascript
// 1. Use CSFLE for PHI fields
const encryptedFields = {
  ssn: 'encrypted',
  dateOfBirth: 'encrypted',
  medicalRecordNumber: 'encrypted',
  diagnosisCodes: 'encrypted'
};

// 2. Implement access logging
async function accessPHI(userId, patientId) {
  // Log access
  await db.collection('auditLog').insertOne({
    userId,
    patientId,
    action: 'access',
    timestamp: new Date(),
    ip: req.ip
  });

  // Retrieve data
  const patient = await db.collection('patients').findOne({ _id: patientId });

  return patient;
}

// 3. Implement data retention
// Retain audit logs for 6 years
db.auditLog.createIndex(
  { timestamp: 1 },
  { expireAfterSeconds: 189216000 } // 6 years in seconds
);

// 4. Implement minimum necessary access
db.createRole({
  role: "nurseRole",
  privileges: [
    {
      resource: { db: "healthcare", collection: "patients" },
      actions: ["find", "update"]
    }
  ],
  roles: []
});
```

---

## PCI DSS Compliance

### PCI DSS Requirements for MongoDB

#### Requirement 2: Do not use vendor-supplied defaults

```javascript
// Change default admin password
db.changeUserPassword("admin", passwordPrompt())

// Remove or disable default accounts
db.dropUser("test")
```

#### Requirement 3: Protect stored cardholder data

```javascript
// Use CSFLE for credit card numbers
const cardSchema = {
  encryptMetadata: {
    keyId: [dataKeyId]
  },
  properties: {
    cardNumber: {
      encrypt: {
        bsonType: 'string',
        algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Deterministic'
      }
    },
    cvv: {
      encrypt: {
        bsonType: 'string',
        algorithm: 'AEAD_AES_256_CBC_HMAC_SHA_512-Random'
      }
    }
  }
};

// Mask PAN in logs and displays
function maskPAN(cardNumber) {
  return cardNumber.replace(/^(\d{6})\d{6}(\d{4})$/, '$1******$2');
}
```

#### Requirement 8: Identify and authenticate access

```javascript
// Strong password policy
db.createUser({
  user: "pciUser",
  pwd: passwordPrompt(), // Minimum 7 characters, alphanumeric
  roles: [{ role: "readWrite", db: "payments" }]
});

// MFA (use with external authentication)
// Configure with LDAP/Active Directory that enforces MFA
```

#### Requirement 10: Track and monitor all access

```yaml
# Enable comprehensive audit logging
auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json
  filter: |
    {
      $or: [
        { atype: "authenticate" },
        { atype: "authCheck", "param.ns": /^payments\./ },
        { atype: { $in: ["createUser", "dropUser", "dropDatabase"] } }
      ]
    }
```

### PCI DSS Data Retention

```javascript
// Retain audit logs for at least 1 year
// Keep 3 months readily available

// Create capped collection for recent logs
db.createCollection("auditRecent", {
  capped: true,
  size: 10737418240, // 10GB
  max: 10000000
});

// Archive older logs
// Use mongodump or backup to long-term storage
```

---

## SOC 2 Compliance

### SOC 2 Trust Service Criteria

#### Security
- [ ] Access controls (authentication, authorization)
- [ ] Network security (firewalls, TLS)
- [ ] Change management (version control, testing)

#### Availability
- [ ] High availability (replica sets)
- [ ] Monitoring and alerting
- [ ] Incident response

#### Confidentiality
- [ ] Encryption at rest and in transit
- [ ] Access restrictions
- [ ] Data classification

#### Processing Integrity
- [ ] Data validation
- [ ] Error handling
- [ ] Quality monitoring

#### Privacy
- [ ] Data collection practices
- [ ] Data retention and disposal
- [ ] Notice and choice

### SOC 2 Configuration Example

```yaml
# mongod.conf for SOC 2 compliance
security:
  authorization: enabled
  enableEncryption: true

net:
  tls:
    mode: requireTLS
    certificateKeyFile: /etc/mongodb/ssl/server.pem

auditLog:
  destination: file
  format: JSON
  path: /var/log/mongodb/audit.json

replication:
  replSetName: myReplicaSet

setParameter:
  auditAuthorizationSuccess: true
```

---

## GDPR Compliance

### GDPR Requirements

#### Right to Access
```javascript
// Provide user data upon request
async function getUserData(userId) {
  const user = await db.users.findOne({ _id: userId });
  const orders = await db.orders.find({ userId }).toArray();
  const activities = await db.activities.find({ userId }).toArray();

  return {
    user,
    orders,
    activities
  };
}
```

#### Right to Erasure (Right to be Forgotten)
```javascript
// Delete user data
async function deleteUserData(userId) {
  // Start transaction for atomicity
  const session = client.startSession();

  try {
    await session.withTransaction(async () => {
      await db.users.deleteOne({ _id: userId }, { session });
      await db.orders.updateMany(
        { userId },
        { $set: { userId: null, userDeleted: true } },
        { session }
      );
      await db.activities.deleteMany({ userId }, { session });

      // Log deletion for compliance
      await db.dataSubjectRequests.insertOne({
        userId,
        type: 'deletion',
        timestamp: new Date(),
        status: 'completed'
      }, { session });
    });
  } finally {
    await session.endSession();
  }
}
```

#### Data Portability
```javascript
// Export user data in machine-readable format
async function exportUserData(userId) {
  const data = await getUserData(userId);
  return JSON.stringify(data, null, 2);
}
```

#### Pseudonymization
```javascript
// Pseudonymize personal data
const crypto = require('crypto');

function pseudonymize(value, key) {
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(value, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
}
```

---

## Security Best Practices

### 1. Password Management
```javascript
// Use bcrypt for password hashing (application level)
const bcrypt = require('bcrypt');

async function hashPassword(password) {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
}

// Use MongoDB passwordPrompt() for shell
db.createUser({
  user: "user",
  pwd: passwordPrompt(),  // Prompts without showing password
  roles: [...]
});
```

### 2. Principle of Least Privilege
```javascript
// Grant minimum required permissions
db.createRole({
  role: "reportViewer",
  privileges: [
    {
      resource: { db: "analytics", collection: "reports" },
      actions: ["find"]  // Only read, no write
    }
  ],
  roles: []
});
```

### 3. Regular Security Audits
```bash
# Run security checklist
# - Review user accounts and roles
# - Check for default passwords
# - Verify firewall rules
# - Review audit logs
# - Check for security updates
```

### 4. Monitoring and Alerting
```javascript
// Monitor failed authentication attempts
db.system.profile.find({
  op: "command",
  "command.authenticate": { $exists: true },
  "result": { $ne: 0 }
})

// Alert on suspicious activity
// - Multiple failed logins
// - Access from unusual IPs
// - Privilege escalation attempts
// - Data exfiltration patterns
```

---

## Penetration Testing

### Penetration Testing Guidelines

#### Pre-Testing Checklist

- [ ] Get written authorization
- [ ] Define scope clearly
- [ ] Schedule during maintenance window
- [ ] Notify relevant teams
- [ ] Prepare rollback plan
- [ ] Backup data before testing

#### Testing Areas

**1. Authentication**
```bash
# Test weak passwords
# Test brute force protection
# Test account lockout
# Test default credentials
```

**2. Authorization**
```bash
# Test privilege escalation
# Test role separation
# Test access controls
# Test RBAC implementation
```

**3. Network Security**
```bash
# Port scanning
nmap -p 27017 <mongodb-host>

# Check for exposed instances
shodan search "mongodb"

# Test firewall rules
telnet <mongodb-host> 27017
```

**4. Injection Attacks**
```javascript
// Test NoSQL injection
// Malicious input: { $ne: null }
// Always use parameterized queries

// BAD:
db.users.find({ username: userInput })

// GOOD:
db.users.find({ username: sanitize(userInput) })
```

**5. Denial of Service**
```bash
# Test resource limits
# Test connection limits
# Test query timeouts
```

### Security Tools

```bash
# 1. mongoldap (test LDAP configuration)
mongoldap --config /etc/mongod.conf --user testuser --password testpass

# 2. mongoaudit (security audit tool)
pip install mongoaudit
mongoaudit <mongodb-uri>

# 3. MongoDB Security Checklist
# https://docs.mongodb.com/manual/administration/security-checklist/
```

---

## Incident Response

### Incident Response Plan

#### 1. Preparation
- Incident response team
- Contact information
- Escalation procedures
- Communication templates

#### 2. Detection and Analysis
```javascript
// Monitor for security incidents
// - Unauthorized access attempts
// - Data breaches
// - Malware infection
// - DDoS attacks

// Check audit logs
db.auditLog.find({
  timestamp: { $gte: suspiciousTime },
  result: { $ne: 0 }
})
```

#### 3. Containment
```javascript
// Isolate affected systems
// Change compromised credentials
db.changeUserPassword("compromisedUser", newPassword)

// Revoke access
db.revokeRolesFromUser("compromisedUser", ["readWrite"])

// Block IP addresses
// Update firewall rules
```

#### 4. Eradication
- Remove malware
- Patch vulnerabilities
- Fix security gaps
- Update configurations

#### 5. Recovery
```javascript
// Restore from backup if needed
mongorestore --db myDatabase /backup/path/

// Verify data integrity
db.collection.validate({ full: true })

// Resume normal operations
```

#### 6. Post-Incident
- Document incident
- Lessons learned
- Update procedures
- Improve defenses

### Emergency Procedures

```bash
# Emergency: Suspected breach

# 1. Disconnect from network
sudo ufw deny 27017

# 2. Stop MongoDB
sudo systemctl stop mongod

# 3. Preserve evidence
sudo cp -r /var/log/mongodb /evidence/mongodb-logs-$(date +%Y%m%d)
sudo cp -r /var/lib/mongodb /evidence/mongodb-data-$(date +%Y%m%d)

# 4. Analyze and contain
# (detailed analysis required)

# 5. Restore and recover
# (after threat is eliminated)
```

---

## Security Checklist Summary

### Quick Security Audit

- [ ] Authentication enabled
- [ ] Strong passwords enforced
- [ ] RBAC implemented
- [ ] Network access restricted (firewall)
- [ ] TLS/SSL enabled
- [ ] Encryption at rest enabled
- [ ] Encryption in transit enabled
- [ ] Auditing enabled
- [ ] Audit logs reviewed regularly
- [ ] Security updates applied
- [ ] Backup and recovery tested
- [ ] Monitoring and alerting configured
- [ ] Incident response plan in place
- [ ] Regular security assessments
- [ ] Compliance requirements met

---

*For more detailed information, refer to the MongoDB Security Documentation and consult with security professionals for your specific compliance requirements.*

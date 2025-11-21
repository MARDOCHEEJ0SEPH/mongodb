# Chapter 1: Introduction to MongoDB and NoSQL Databases

## Overview
This directory contains working code examples for Chapter 1, covering MongoDB fundamentals, NoSQL concepts, and getting started with MongoDB.

## Prerequisites
- MongoDB 6.0+ installed and running locally on `mongodb://localhost:27017`
- Node.js 16+ for JavaScript examples
- Python 3.8+ for Python examples
- MongoDB shell (mongosh) for shell examples

## Setup Instructions

### Install Node.js Dependencies
```bash
npm install
```

### Install Python Dependencies
```bash
pip install -r requirements.txt
```

### Start MongoDB (if not running)
```bash
# Using MongoDB service
sudo systemctl start mongod

# Or using Docker
docker run -d -p 27017:27017 --name mongodb mongo:7.0
```

## Examples

### 1. Basic Connection (`01-connect-mongodb.js`)
Demonstrates how to connect to MongoDB using the Node.js driver.
```bash
node 01-connect-mongodb.js
```

### 2. Python Connection (`02-connect-mongodb.py`)
Shows MongoDB connection using PyMongo.
```bash
python 02-connect-mongodb.py
```

### 3. First Operations (`03-first-operations.js`)
Complete walkthrough of basic CRUD operations.
```bash
node 03-first-operations.js
```

### 4. Database & Collections (`04-database-collections.js`)
Working with databases and collections programmatically.
```bash
node 04-database-collections.js
```

### 5. MongoDB Shell Commands (`05-mongodb-shell-commands.sh`)
Interactive shell commands for MongoDB.
```bash
mongosh < 05-mongodb-shell-commands.sh
```

### 6. Connection String Examples (`06-connection-string-examples.js`)
Different MongoDB connection patterns and options.
```bash
node 06-connection-string-examples.js
```

### 7. Error Handling (`07-error-handling.js`)
Proper error handling for MongoDB operations.
```bash
node 07-error-handling.js
```

### 8. MongoDB Atlas Connection (`08-atlas-connection.js`)
Connecting to MongoDB Atlas cloud database.
```bash
# Set your Atlas connection string
export MONGODB_ATLAS_URI="mongodb+srv://username:password@cluster.mongodb.net/test"
node 08-atlas-connection.js
```

### 9. Java Connection Example (`09-java-connection/MongoDBConnection.java`)
Java driver connection example.
```bash
cd 09-java-connection
javac -cp ".:mongodb-driver-sync-4.11.0.jar" MongoDBConnection.java
java -cp ".:mongodb-driver-sync-4.11.0.jar" MongoDBConnection
```

### 10. Performance Comparison (`10-nosql-vs-relational.js`)
Demonstrates NoSQL advantages with practical examples.
```bash
node 10-nosql-vs-relational.js
```

## Expected Output

Each example includes console output showing:
- Successful connection messages
- Operation results
- Sample data inserted/retrieved
- Error messages (if applicable)

## Key Concepts Covered

- **NoSQL Paradigms**: Document-oriented database benefits
- **CAP Theorem**: Understanding consistency, availability, and partition tolerance
- **MongoDB Architecture**: Storage engine, collections, documents
- **Connection Management**: Connection strings, drivers, connection pooling
- **Basic Operations**: Insert, find, update, delete
- **Error Handling**: Graceful error management

## Troubleshooting

### Connection Refused
```bash
# Check if MongoDB is running
sudo systemctl status mongod

# Check MongoDB logs
tail -f /var/log/mongodb/mongod.log
```

### Authentication Errors
Ensure your connection string includes correct credentials:
```
mongodb://username:password@localhost:27017/database
```

### Module Not Found
```bash
# Reinstall dependencies
npm install
pip install -r requirements.txt
```

## Additional Resources

- [MongoDB Documentation](https://docs.mongodb.com)
- [MongoDB University](https://university.mongodb.com)
- [Node.js Driver Docs](https://mongodb.github.io/node-mongodb-native/)
- [PyMongo Documentation](https://pymongo.readthedocs.io/)

## Next Steps

After completing these examples, proceed to Chapter 2 to learn about document modeling and BSON data types.

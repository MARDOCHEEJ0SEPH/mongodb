#!/usr/bin/env python3
"""
Chapter 1 - Example 2: Basic MongoDB Connection (Python)

This example demonstrates:
- Connecting to MongoDB using PyMongo
- Verifying the connection
- Listing databases
- Basic operations
- Proper connection cleanup
"""

from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError
from datetime import datetime
import sys

# Connection URL
MONGODB_URL = 'mongodb://localhost:27017'
DATABASE_NAME = 'chapter01_intro_python'

def connect_to_mongodb():
    """Connect to MongoDB and demonstrate basic operations"""

    client = None

    try:
        print('🔌 Connecting to MongoDB...')
        print(f'   URL: {MONGODB_URL}')
        print()

        # Create MongoClient with timeout settings
        client = MongoClient(
            MONGODB_URL,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=10000,
            socketTimeoutMS=45000,
            maxPoolSize=10
        )

        # Verify connection by running a command
        client.admin.command('ping')
        print('✅ Successfully connected to MongoDB!')
        print()

        # Get server information
        server_info = client.server_info()
        print('📊 Server Information:')
        print(f"   MongoDB Version: {server_info['version']}")
        print(f"   Max BSON Object Size: {server_info['maxBsonObjectSize'] / (1024*1024):.2f} MB")
        print()

        # List all databases
        database_list = client.list_database_names()
        print('📚 Available Databases:')
        for db_name in database_list:
            db_stats = client[db_name].command('dbStats')
            size_mb = db_stats['dataSize'] / (1024 * 1024)
            print(f"   - {db_name}: {size_mb:.2f} MB")
        print()

        # Access our specific database
        db = client[DATABASE_NAME]
        print(f'🎯 Working with database: {DATABASE_NAME}')

        # Create a test collection and insert a document
        test_collection = db['connection_test']
        test_doc = {
            'message': 'Hello from Python!',
            'timestamp': datetime.now(),
            'example': 'Chapter 1 - Python Connection Test',
            'language': 'Python',
            'driver': 'PyMongo'
        }

        insert_result = test_collection.insert_one(test_doc)
        print(f"✅ Inserted test document with ID: {insert_result.inserted_id}")

        # Retrieve the document
        retrieved_doc = test_collection.find_one({'_id': insert_result.inserted_id})
        print('📄 Retrieved document:')
        for key, value in retrieved_doc.items():
            print(f"   {key}: {value}")
        print()

        # Get collection stats
        stats = db.command('collStats', 'connection_test')
        print('📈 Collection Statistics:')
        print(f"   Documents: {stats['count']}")
        print(f"   Size: {stats['size']} bytes")
        print(f"   Storage: {stats['storageSize']} bytes")
        print()

        # List all collections in the database
        collections = db.list_collection_names()
        print('📂 Collections in database:')
        for coll_name in collections:
            count = db[coll_name].count_documents({})
            print(f"   - {coll_name}: {count} document(s)")
        print()

        return True

    except ServerSelectionTimeoutError:
        print('❌ Error: Could not connect to MongoDB server')
        print('   Make sure MongoDB is running on localhost:27017')
        return False

    except ConnectionFailure as e:
        print(f'❌ Connection failed: {e}')
        return False

    except Exception as e:
        print(f'❌ Unexpected error: {e}')
        return False

    finally:
        # Close the connection
        if client:
            client.close()
            print('👋 Connection closed successfully')

def main():
    """Main function"""
    print('='*60)
    print('Chapter 1: MongoDB Connection Example (Python)')
    print('='*60)
    print()

    success = connect_to_mongodb()

    print()
    if success:
        print('🎉 Example completed successfully!')
        sys.exit(0)
    else:
        print('💥 Example failed!')
        sys.exit(1)

if __name__ == '__main__':
    main()

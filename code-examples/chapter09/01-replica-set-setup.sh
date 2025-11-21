#!/bin/bash
# Chapter 9 - Replica Set Setup Script
# This script demonstrates how to set up a MongoDB replica set locally

echo "📦 MongoDB Replica Set Setup"
echo "=============================="
echo ""

# Check if MongoDB is installed
if ! command -v mongod &> /dev/null; then
    echo "❌ MongoDB is not installed"
    exit 1
fi

echo "✅ MongoDB found"
echo ""

# Create data directories
echo "Creating data directories..."
mkdir -p /tmp/mongodb/rs0-0 /tmp/mongodb/rs0-1 /tmp/mongodb/rs0-2

# Start three mongod instances
echo "Starting replica set members..."

# Primary
mongod --replSet rs0 --port 27017 --dbpath /tmp/mongodb/rs0-0 --bind_ip localhost --fork --logpath /tmp/mongodb/rs0-0.log

# Secondary 1
mongod --replSet rs0 --port 27018 --dbpath /tmp/mongodb/rs0-1 --bind_ip localhost --fork --logpath /tmp/mongodb/rs0-1.log

# Secondary 2
mongod --replSet rs0 --port 27019 --dbpath /tmp/mongodb/rs0-2 --bind_ip localhost --fork --logpath /tmp/mongodb/rs0-2.log

sleep 2

echo "✅ All replica set members started"
echo ""

# Initialize replica set
echo "Initializing replica set..."

mongosh --port 27017 --quiet << 'EOF'
rs.initiate({
  _id: "rs0",
  members: [
    { _id: 0, host: "localhost:27017" },
    { _id: 1, host: "localhost:27018" },
    { _id: 2, host: "localhost:27019" }
  ]
});

print("\n✅ Replica set initialized!");
print("\nWaiting for election...");
sleep(3000);

var status = rs.status();
print("\n📊 Replica Set Status:");
print("  Name: " + status.set);
print("  Members: " + status.members.length);
status.members.forEach(function(member) {
  print("    - " + member.name + ": " + member.stateStr);
});

print("\n💡 Connect to replica set:");
print("  mongosh 'mongodb://localhost:27017,localhost:27018,localhost:27019/?replicaSet=rs0'");
print("");
print("To stop the replica set:");
print("  ./stop-replica-set.sh");
EOF

echo ""
echo "🎉 Replica set setup complete!"

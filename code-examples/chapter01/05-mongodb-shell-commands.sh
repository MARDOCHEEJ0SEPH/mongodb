#!/usr/bin/env mongosh
/**
 * Chapter 1 - Example 5: MongoDB Shell Commands
 *
 * This script demonstrates common MongoDB shell (mongosh) commands.
 * Run with: mongosh < 05-mongodb-shell-commands.sh
 * Or copy and paste commands into mongosh interactive shell.
 */

// Display current database
print("\n📍 Current database:");
db;

// Switch to a specific database
print("\n🔀 Switching to chapter01_shell database:");
use chapter01_shell;

// Show all databases
print("\n📚 All databases:");
show dbs;

// Create a collection and insert documents
print("\n📝 Inserting sample documents:");
db.books.insertMany([
  {
    title: "MongoDB in Action",
    author: "Kyle Banker",
    year: 2016,
    pages: 480,
    categories: ["Database", "NoSQL"]
  },
  {
    title: "Designing Data-Intensive Applications",
    author: "Martin Kleppmann",
    year: 2017,
    pages: 616,
    categories: ["Database", "Systems Design"]
  },
  {
    title: "Database Internals",
    author: "Alex Petrov",
    year: 2019,
    pages: 373,
    categories: ["Database", "Theory"]
  }
]);

// Show all collections in current database
print("\n📂 Collections in current database:");
show collections;

// Count documents in a collection
print("\n🔢 Total books:");
db.books.countDocuments();

// Find all documents
print("\n📖 All books:");
db.books.find();

// Find with pretty printing
print("\n✨ Pretty printed query:");
db.books.find().pretty();

// Find with filter
print("\n🔍 Books published after 2016:");
db.books.find({ year: { $gt: 2016 } });

// Find one document
print("\n📄 Find one book:");
db.books.findOne({ author: "Martin Kleppmann" });

// Find with projection (specific fields)
print("\n📋 Titles and authors only:");
db.books.find({}, { title: 1, author: 1, _id: 0 });

// Count with filter
print("\n🔢 Count of books with 'Database' category:");
db.books.countDocuments({ categories: "Database" });

// Update a document
print("\n✏️ Updating a book:");
db.books.updateOne(
  { title: "MongoDB in Action" },
  { $set: { edition: 2, updated: new Date() } }
);

// Update multiple documents
print("\n✏️ Adding field to all documents:");
db.books.updateMany(
  {},
  { $set: { available: true } }
);

// Delete a document
print("\n🗑️ Deleting a book:");
db.books.deleteOne({ title: "Database Internals" });

// Show updated collection
print("\n📚 Books after deletion:");
db.books.find().pretty();

// Get collection stats
print("\n📊 Collection statistics:");
db.books.stats();

// Create an index
print("\n🔍 Creating index on title:");
db.books.createIndex({ title: 1 });

// Show indexes
print("\n📇 Indexes on books collection:");
db.books.getIndexes();

// Explain a query
print("\n📈 Query execution plan:");
db.books.find({ title: "MongoDB in Action" }).explain("executionStats");

// Get database stats
print("\n📊 Database statistics:");
db.stats();

// Get server status (limited output)
print("\n🖥️ Server information:");
var status = db.serverStatus();
printjson({
  version: status.version,
  uptime: status.uptime,
  connections: status.connections
});

// Aggregate example
print("\n📊 Books grouped by year:");
db.books.aggregate([
  {
    $group: {
      _id: "$year",
      count: { $sum: 1 },
      titles: { $push: "$title" }
    }
  },
  { $sort: { _id: -1 } }
]);

// Cleanup
print("\n🧹 Dropping collection:");
db.books.drop();

print("\n✅ Shell commands demonstration completed!");
print("💡 Tip: You can run these commands interactively in mongosh\n");

# Chapter 1 Exercises: Introduction to MongoDB and NoSQL Databases

## Exercise 1: MongoDB Installation and Connection
**Difficulty**: Basic
**Estimated Time**: 20 minutes
**Objective**: Successfully install and connect to MongoDB

### Tasks
1. Install MongoDB Community Edition on your system
2. Start the MongoDB server
3. Connect using mongosh
4. Verify the connection by running:
   ```javascript
   db.version()
   db.hello()
   ```
5. List all databases using `show dbs`
6. Create a new database called `myFirstDB` and switch to it

### Success Criteria
- [ ] MongoDB server is running
- [ ] mongosh connects successfully
- [ ] You can see the version number
- [ ] `myFirstDB` is your current database

### Hints
<details>
<summary>Click to reveal hint 1</summary>
Use `use myFirstDB` to switch to a new database. The database won't appear in `show dbs` until it contains data.
</details>

<details>
<summary>Click to reveal hint 2</summary>
To verify your current database, use `db.getName()`
</details>

---

## Exercise 2: Understanding CAP Theorem Trade-offs
**Difficulty**: Intermediate
**Estimated Time**: 30 minutes
**Objective**: Understand CAP theorem and MongoDB's positioning

### Tasks
1. Research the CAP theorem (Consistency, Availability, Partition Tolerance)
2. Write a brief explanation (150-200 words) of what MongoDB prioritizes
3. Create a document that demonstrates:
   - Why MongoDB chose CP over CA
   - What this means for application design
   - A scenario where MongoDB's choice is beneficial
   - A scenario where it might be challenging

### Success Criteria
- [ ] Clear explanation of CAP theorem
- [ ] Understanding of MongoDB's trade-offs
- [ ] Real-world examples provided

### Discussion Questions
1. How does MongoDB handle network partitions?
2. What happens when a primary node fails in a replica set?
3. How do write concerns relate to the CAP theorem?

---

## Exercise 3: Basic CRUD Operations
**Difficulty**: Basic
**Estimated Time**: 30 minutes
**Objective**: Perform create, read, update, and delete operations

### Tasks
1. Create a collection called `users`
2. Insert a single user document with fields:
   - name (string)
   - email (string)
   - age (number)
   - createdAt (date)

3. Insert multiple users (at least 5) using `insertMany()`
4. Find all users
5. Find users over age 25
6. Update a user's email address
7. Delete a user by name
8. Count remaining documents

### Success Criteria
- [ ] Collection contains multiple documents
- [ ] All CRUD operations work correctly
- [ ] You understand the difference between insertOne and insertMany
- [ ] Queries return expected results

### Starter Code
```javascript
// Connect to database
use chapter01_exercises

// Your code here
```

### Hints
<details>
<summary>Click to reveal hint</summary>
Use `new Date()` for the createdAt field. Use `db.users.find().pretty()` for readable output.
</details>

---

## Exercise 4: Document Model vs Relational Model
**Difficulty**: Intermediate
**Estimated Time**: 45 minutes
**Objective**: Compare document and relational data models

### Tasks
1. Design a simple blog system with the following requirements:
   - Authors who write posts
   - Posts that have comments
   - Tags on posts

2. Create two designs:
   - Design A: Relational approach (describe table structure)
   - Design B: MongoDB document approach (create sample documents)

3. Implement Design B in MongoDB:
   - Create at least 3 blog posts with embedded comments
   - Each post should have 2-4 comments
   - Include tags array in each post

4. Write queries to:
   - Find all posts by a specific author
   - Find posts with a specific tag
   - Count total comments across all posts

### Success Criteria
- [ ] Both designs are documented
- [ ] MongoDB implementation is complete
- [ ] All queries work correctly
- [ ] You can explain trade-offs of each approach

### Questions to Consider
1. When would you embed comments vs reference them?
2. How does document size affect your decision?
3. What are the query implications of each approach?

---

## Exercise 5: Exploring MongoDB Tools
**Difficulty**: Basic
**Estimated Time**: 30 minutes
**Objective**: Familiarize yourself with MongoDB tools ecosystem

### Tasks
1. **MongoDB Shell (mongosh)**:
   - Execute `.help` command
   - Find and use 3 helper methods
   - Create a script file `my_script.js` that:
     - Connects to a database
     - Inserts 10 documents
     - Queries and displays them
   - Run the script: `mongosh < my_script.js`

2. **MongoDB Compass** (if available):
   - Download and install MongoDB Compass
   - Connect to your MongoDB instance
   - Browse the databases you created
   - Try the visual query builder
   - Export data to JSON

### Success Criteria
- [ ] Comfortable with mongosh help system
- [ ] Script file runs successfully
- [ ] Compass connection works (if installed)
- [ ] Understand when to use each tool

---

## Exercise 6: Data Import and Export
**Difficulty**: Intermediate
**Estimated Time**: 30 minutes
**Objective**: Master data import/export operations

### Tasks
1. Import the provided sample data:
   ```bash
   mongoimport --db chapter01_exercises --collection users --file data/users.json --jsonArray
   mongoimport --db chapter01_exercises --collection products --file data/products.json --jsonArray
   ```

2. Verify the import:
   - Count documents in each collection
   - View sample documents
   - Check data types

3. Export data:
   - Export all users to CSV format
   - Export products with price > 50 to JSON
   - Export only specific fields (name, price) from products

4. Modify exported data and re-import

### Success Criteria
- [ ] All data imports successfully
- [ ] Exports work in both JSON and CSV formats
- [ ] You understand import/export options
- [ ] Can selectively export data

### Hints
<details>
<summary>Click to reveal hint</summary>
Use `mongoexport --help` to see all options. For CSV, you must specify fields with `--fields`.
</details>

---

## Exercise 7: Understanding Storage Engines
**Difficulty**: Advanced
**Estimated Time**: 45 minutes
**Objective**: Understand WiredTiger storage engine

### Tasks
1. Research and document:
   - What is WiredTiger?
   - How does it differ from MMAPv1 (legacy)?
   - What is document-level locking?
   - What is compression in WiredTiger?

2. Practical exploration:
   - Check your MongoDB storage engine: `db.serverStatus().storageEngine`
   - View WiredTiger statistics: `db.serverStatus().wiredTiger`
   - Monitor cache usage

3. Experiment with compression:
   - Create a collection with 10,000 documents
   - Check collection stats: `db.collection.stats()`
   - Note the storage size and compression ratio

### Success Criteria
- [ ] Clear understanding of storage engine concepts
- [ ] Can view and interpret storage statistics
- [ ] Understand impact on performance

### Questions to Answer
1. What is the default cache size for WiredTiger?
2. How does WiredTiger handle concurrency?
3. What compression algorithms does WiredTiger support?

---

## Exercise 8: Database and Collection Management
**Difficulty**: Intermediate
**Estimated Time**: 30 minutes
**Objective**: Master database and collection operations

### Tasks
1. Create multiple databases:
   - `dev_db`
   - `test_db`
   - `prod_simulation_db`

2. In each database, create collections:
   - Create a capped collection (fixed size)
   - Create a regular collection
   - Create a collection with validation rules

3. Collection operations:
   - Rename a collection
   - Drop a collection
   - Get collection statistics
   - List all collections

4. Database operations:
   - Get database statistics
   - Clone a collection to another database
   - Drop a database

### Success Criteria
- [ ] Multiple databases created
- [ ] Different collection types created
- [ ] Understand capped collections
- [ ] Comfortable with management commands

### Example Validation Rule
```javascript
db.createCollection("users", {
   validator: {
      $jsonSchema: {
         required: ["name", "email"],
         properties: {
            email: {
               bsonType: "string",
               pattern: "^.+@.+$"
            }
         }
      }
   }
})
```

---

## Exercise 9: MongoDB Architecture Exploration
**Difficulty**: Advanced
**Estimated Time**: 60 minutes
**Objective**: Understand MongoDB's internal architecture

### Tasks
1. Journal and Write-Ahead Logging:
   - Research what the journal is
   - Find journal files in your MongoDB data directory
   - Understand journal's role in durability
   - Document recovery process

2. Memory Management:
   - Check current memory usage: `db.serverStatus().mem`
   - Monitor WiredTiger cache: `db.serverStatus().wiredTiger.cache`
   - Create load and observe memory changes
   - Document working set concept

3. Connection Architecture:
   - View current connections: `db.serverStatus().connections`
   - Open multiple mongosh connections
   - Monitor connection count
   - Understand connection limits

### Success Criteria
- [ ] Journal files located and understood
- [ ] Memory statistics can be interpreted
- [ ] Connection management understood
- [ ] Architecture diagram created

### Deliverable
Create a diagram showing:
- Client connections
- mongod process
- WiredTiger engine
- Journal
- Data files
- Memory cache

---

## Exercise 10: Real-World Scenario - User Management System
**Difficulty**: Advanced
**Estimated Time**: 90 minutes
**Objective**: Build a complete user management system

### Requirements
Build a user management system with:
1. User registration
2. User authentication simulation (store hashed passwords)
3. User profiles with:
   - Personal information
   - Preferences
   - Activity history
   - Tags/categories

### Tasks
1. Design the document schema
2. Implement user registration:
   - Validate email format
   - Check for duplicate emails
   - Store user with timestamp

3. Implement user queries:
   - Find user by email
   - Find users by tag
   - Find recently registered users (last 7 days)
   - Find active users (last login within 30 days)

4. Implement updates:
   - Update user profile
   - Add activity to history
   - Update last login timestamp

5. Implement user statistics:
   - Total users
   - Users by registration date
   - Most common tags

### Success Criteria
- [ ] Schema design is documented
- [ ] All operations implemented
- [ ] Data validation works
- [ ] Queries are efficient
- [ ] Statistics are accurate

### Bonus Challenges
1. Implement soft delete (mark as deleted, don't remove)
2. Add user roles (admin, user, guest)
3. Implement basic search functionality
4. Track login history (last 10 logins)

### Starter Schema
```javascript
{
  _id: ObjectId,
  email: String,
  passwordHash: String, // In real app, use bcrypt
  profile: {
    firstName: String,
    lastName: String,
    dateOfBirth: Date,
    avatar: String
  },
  preferences: {
    theme: String,
    language: String,
    notifications: Boolean
  },
  tags: [String],
  activityHistory: [
    {
      action: String,
      timestamp: Date,
      metadata: Object
    }
  ],
  createdAt: Date,
  updatedAt: Date,
  lastLoginAt: Date,
  isActive: Boolean
}
```

### Testing Checklist
- [ ] Insert 20+ test users
- [ ] Verify email uniqueness constraint
- [ ] Test all query variations
- [ ] Verify update operations
- [ ] Confirm statistics accuracy
- [ ] Test edge cases (empty fields, missing data)

---

## Bonus Exercise: Performance Baseline
**Difficulty**: Advanced
**Estimated Time**: 45 minutes

### Objective
Establish a performance baseline for future comparison

### Tasks
1. Create a collection with 100,000 documents
2. Measure insert performance:
   - Single inserts
   - Bulk inserts (100 at a time)
   - Bulk inserts (1000 at a time)

3. Measure query performance:
   - Find by _id
   - Find by non-indexed field
   - Count documents
   - Sort operations

4. Document all timings

### Benchmark Script Template
```javascript
// Benchmark insert performance
var startTime = new Date();
// ... insert operations ...
var endTime = new Date();
print("Time elapsed: " + (endTime - startTime) + "ms");
```

### Success Criteria
- [ ] All benchmarks completed
- [ ] Results documented
- [ ] Understand performance implications
- [ ] Baseline established for later comparison

---

## Reflection Questions

After completing all exercises, reflect on:

1. What surprised you most about MongoDB's document model?
2. How does MongoDB differ from databases you've used before?
3. What use cases seem ideal for MongoDB?
4. What concerns or questions do you still have?
5. How would you explain MongoDB to a colleague?

## Next Steps

1. Review your solutions against provided answers
2. Explore variations of exercises
3. Build a small personal project using concepts learned
4. Proceed to Chapter 2: Document Model and Data Types
5. Join MongoDB community forums and share your learning

---

**Remember**: The goal is understanding, not just completion. Take time to experiment and explore beyond the exercises!

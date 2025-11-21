# Chapter 2 Exercises: Document Model and Data Types

## Exercise 1: BSON Data Types Exploration
**Difficulty**: Basic
**Estimated Time**: 30 minutes
**Objective**: Understand and use all major BSON data types

### Tasks
1. Create documents demonstrating each BSON type:
   - String, Int32, Int64, Double, Decimal128
   - Boolean, Date, Timestamp
   - ObjectId, Binary, Array, Object
   - Null, RegEx, Code

2. Create a "type_examples" collection with documents showing:
```javascript
{
  stringField: "text",
  int32Field: NumberInt(42),
  int64Field: NumberLong(9223372036854775807),
  doubleField: 3.14159,
  decimal128Field: NumberDecimal("99.99"),
  boolField: true,
  dateField: ISODate(),
  objectIdField: ObjectId(),
  arrayField: [1, 2, 3],
  embeddedDoc: { nested: "value" },
  nullField: null
}
```

3. Query and verify types using $type operator
4. Demonstrate precision differences between Double and Decimal128

### Success Criteria
- [ ] All data types correctly inserted
- [ ] Type queries work correctly
- [ ] Understand when to use each type
- [ ] Can explain Decimal128 importance for financial data

---

## Exercise 2: ObjectId Deep Dive
**Difficulty**: Basic
**Estimated Time**: 30 minutes
**Objective**: Master ObjectId generation and structure

### Tasks
1. Generate 10 ObjectIds and analyze their structure
2. Extract timestamp from ObjectId
3. Create custom ObjectIds with specific timestamps
4. Compare ObjectIds created on different machines
5. Use ObjectId in queries for time-range searches

```javascript
// Example: Extract timestamp
var id = ObjectId()
var timestamp = id.getTimestamp()
print(timestamp)

// Find documents created in last hour
var hourAgo = new Date()
hourAgo.setHours(hourAgo.getHours() - 1)
var minId = ObjectId(Math.floor(hourAgo.getTime() / 1000).toString(16) + "0000000000000000")
```

### Success Criteria
- [ ] Understand ObjectId components (timestamp, machine, process, counter)
- [ ] Can extract creation time from ObjectId
- [ ] Can query by ObjectId time ranges

---

## Exercise 3: Working with Arrays and Embedded Documents
**Difficulty**: Intermediate
**Estimated Time**: 45 minutes
**Objective**: Master array and embedded document manipulation

### Tasks
1. Create a product catalog with varying attributes:
```javascript
{
  name: "Laptop",
  specs: {
    cpu: "Intel i7",
    ram: 16,
    storage: 512
  },
  tags: ["electronics", "computers", "portable"],
  reviews: [
    {
      user: "john",
      rating: 5,
      comment: "Excellent!",
      date: ISODate()
    }
  ],
  variants: [
    { color: "silver", price: 999 },
    { color: "black", price: 1099 }
  ]
}
```

2. Perform operations:
   - Add new tags
   - Add new reviews
   - Update nested spec values
   - Query by embedded document fields
   - Find products with specific tags

### Success Criteria
- [ ] Can embed documents effectively
- [ ] Understand dot notation for nested fields
- [ ] Can manipulate arrays with $push, $pull
- [ ] Query embedded documents and arrays

---

## Exercise 4: One-to-Many Relationship Design
**Difficulty**: Intermediate
**Estimated Time**: 60 minutes
**Objective**: Design effective one-to-many relationships

### Scenario
Design a blog system with posts and comments

### Tasks
1. **Design A: Embedding (Comments in Posts)**
```javascript
{
  _id: ObjectId(),
  title: "My Blog Post",
  content: "...",
  author: "john",
  comments: [
    { user: "jane", text: "Great post!", date: ISODate() },
    { user: "bob", text: "Thanks for sharing", date: ISODate() }
  ],
  stats: { views: 100, commentCount: 2 }
}
```

2. **Design B: Referencing (Separate Comments Collection)**
```javascript
// Posts collection
{
  _id: ObjectId("post1"),
  title: "My Blog Post",
  content: "...",
  author: "john"
}

// Comments collection
{
  _id: ObjectId(),
  postId: ObjectId("post1"),
  user: "jane",
  text: "Great post!",
  date: ISODate()
}
```

3. Implement both designs
4. Compare query patterns for:
   - Get post with all comments
   - Get comments by user
   - Add new comment
   - Count comments per post

5. Analyze trade-offs:
   - Performance
   - Flexibility
   - Document size limits
   - Query complexity

### Success Criteria
- [ ] Both designs implemented
- [ ] All queries work for both approaches
- [ ] Trade-off analysis documented
- [ ] Can recommend approach for different scenarios

---

## Exercise 5: Many-to-Many Relationships
**Difficulty**: Advanced
**Estimated Time**: 60 minutes
**Objective**: Model many-to-many relationships effectively

### Scenario
Design a course enrollment system (students ↔ courses)

### Tasks
1. **Design A: Array of References**
```javascript
// Students
{
  _id: ObjectId(),
  name: "John Doe",
  enrolledCourses: [
    ObjectId("course1"),
    ObjectId("course2")
  ]
}

// Courses
{
  _id: ObjectId("course1"),
  name: "MongoDB Basics",
  enrolledStudents: [
    ObjectId("student1"),
    ObjectId("student2")
  ]
}
```

2. **Design B: Join Collection**
```javascript
// Students
{ _id: ObjectId("student1"), name: "John Doe" }

// Courses
{ _id: ObjectId("course1"), name: "MongoDB Basics" }

// Enrollments
{
  studentId: ObjectId("student1"),
  courseId: ObjectId("course1"),
  enrolledDate: ISODate(),
  grade: null
}
```

3. Implement both designs
4. Query patterns:
   - Get all courses for a student
   - Get all students in a course
   - Enroll student in course
   - Drop student from course
   - Find students in multiple courses

5. Add enrollment metadata (grade, enrollment date)
6. Handle the bi-directional update problem in Design A

### Success Criteria
- [ ] Both designs implemented correctly
- [ ] All queries performant
- [ ] Metadata handled appropriately
- [ ] Understand when to use each pattern

---

## Exercise 6: Polymorphic Pattern
**Difficulty**: Advanced
**Estimated Time**: 60 minutes
**Objective**: Store different entity types in one collection

### Scenario
Create a content management system storing different content types

### Tasks
1. Design a single "content" collection storing:
   - Articles (title, body, author, publishDate)
   - Videos (title, url, duration, author, publishDate)
   - Images (title, url, dimensions, photographer, uploadDate)

```javascript
// Article
{
  _id: ObjectId(),
  type: "article",
  title: "Introduction to MongoDB",
  body: "...",
  author: "John Doe",
  publishDate: ISODate(),
  wordCount: 1500,
  tags: ["database", "tutorial"]
}

// Video
{
  _id: ObjectId(),
  type: "video",
  title: "MongoDB Tutorial",
  url: "https://...",
  duration: 600,
  author: "Jane Smith",
  publishDate: ISODate(),
  resolution: "1080p",
  tags: ["database", "tutorial"]
}
```

2. Create indexes for polymorphic queries
3. Query patterns:
   - All content by author
   - All content by type
   - All content with specific tag
   - Type-specific queries (articles by word count)

4. Implement type-specific validation

### Success Criteria
- [ ] All content types stored correctly
- [ ] Common fields accessible across types
- [ ] Type-specific queries work
- [ ] Appropriate indexes created

---

## Exercise 7: Document Size and Growth Considerations
**Difficulty**: Advanced
**Estimated Time**: 45 minutes
**Objective**: Understand document size limits and design accordingly

### Tasks
1. Create documents approaching the 16MB limit
2. Measure document sizes:
```javascript
Object.bsonsize(document)
```

3. Design a social media post with:
   - Unlimited comments
   - Unlimited likes
   - Share history

4. Implement strategies to handle growth:
   - Subset pattern (only recent N items)
   - Separate collection with references
   - Bucketing pattern

5. Benchmark queries for each approach

### Success Criteria
- [ ] Understand 16MB document limit
- [ ] Can measure document sizes
- [ ] Multiple strategies implemented
- [ ] Performance compared

---

## Exercise 8: Schema Versioning
**Difficulty**: Advanced
**Estimated Time**: 60 minutes
**Objective**: Handle schema evolution gracefully

### Scenario
User profile schema needs to evolve over time

### Tasks
1. Version 1 Schema:
```javascript
{
  _id: ObjectId(),
  name: "John Doe",
  email: "john@example.com"
}
```

2. Version 2 Schema (split name):
```javascript
{
  _id: ObjectId(),
  schemaVersion: 2,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com"
}
```

3. Version 3 Schema (add preferences):
```javascript
{
  _id: ObjectId(),
  schemaVersion: 3,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  preferences: {
    theme: "dark",
    notifications: true
  }
}
```

4. Implement:
   - Migration script for each version
   - Read function handling all versions
   - Write function using latest version
   - Lazy migration on read

### Success Criteria
- [ ] Multiple schema versions coexist
- [ ] Queries work across versions
- [ ] Migration strategy documented
- [ ] Backward compatibility maintained

---

## Exercise 9: Complex E-commerce Schema
**Difficulty**: Advanced
**Estimated Time**: 90 minutes
**Objective**: Design a complete e-commerce product catalog

### Requirements
- Products with variants (size, color)
- Hierarchical categories
- Product specifications (varying by category)
- Inventory tracking
- Pricing (base price, discounts, currency)
- Reviews and ratings
- Related products

### Tasks
1. Design the schema considering:
   - Product variants (don't duplicate common data)
   - Category hierarchy (electronics → computers → laptops)
   - Varying specifications per category
   - Inventory per variant
   - Price history for analytics

2. Implement queries for:
   - Products in category and subcategories
   - Products with specific specifications
   - Products in stock
   - Products by price range
   - Best-rated products

3. Handle:
   - Out of stock variants
   - Discontinued products
   - Product bundles
   - Dynamic pricing

### Sample Schema
```javascript
{
  _id: ObjectId(),
  sku: "LAPTOP-001",
  name: "Professional Laptop",
  category: {
    main: "Electronics",
    sub: "Computers",
    specific: "Laptops"
  },
  basePrice: 999.99,
  currency: "USD",
  specifications: {
    brand: "TechPro",
    cpu: "Intel i7",
    ram: 16,
    storage: 512,
    screen: "15.6 inch"
  },
  variants: [
    {
      variantId: "v1",
      attributes: { color: "silver" },
      price: 999.99,
      inventory: {
        quantity: 50,
        warehouse: "NYC"
      },
      sku: "LAPTOP-001-SIL"
    }
  ],
  reviews: [
    {
      userId: ObjectId(),
      rating: 5,
      title: "Excellent laptop",
      comment: "...",
      date: ISODate(),
      helpful: 15
    }
  ],
  stats: {
    avgRating: 4.7,
    reviewCount: 143,
    salesCount: 532
  },
  relatedProducts: [ObjectId(), ObjectId()],
  tags: ["laptop", "business", "portable"],
  status: "active",
  createdAt: ISODate(),
  updatedAt: ISODate()
}
```

### Success Criteria
- [ ] Complete schema designed
- [ ] All queries implemented
- [ ] Variants handled correctly
- [ ] Can explain all design decisions

---

## Exercise 10: Real-World Data Modeling Challenge
**Difficulty**: Advanced
**Estimated Time**: 120 minutes
**Objective**: Apply all learning to a complex system

### Scenario
Design a project management system

### Requirements
1. **Organizations** with multiple **Teams**
2. **Teams** have multiple **Members** (users)
3. **Projects** belong to Teams
4. **Tasks** belong to Projects
5. Tasks have:
   - Assignees (team members)
   - Subtasks
   - Comments with threads
   - Attachments
   - Time tracking
   - Custom fields
6. Activity/audit log for all changes

### Constraints
- Must support 10,000 users
- 100,000 projects
- 1,000,000 tasks
- Real-time collaboration
- Complex queries (tasks by assignee, overdue tasks, etc.)
- Permission system (organization/team/project levels)

### Tasks
1. Design complete schema
2. Identify all relationships
3. Choose embedding vs referencing for each
4. Design indexes for common queries
5. Plan for scale
6. Document all decisions

### Deliverables
1. Schema designs (all collections)
2. Sample documents
3. Common queries with explain plans
4. Index strategy
5. Scaling considerations
6. Trade-off analysis document

### Success Criteria
- [ ] Comprehensive schema designed
- [ ] All relationships properly modeled
- [ ] Queries are efficient
- [ ] Scales to requirements
- [ ] Design decisions documented

---

## Bonus Challenge: Schema Design Patterns Application

Apply MongoDB schema design patterns to your Exercise 10 solution:

1. **Extended Reference Pattern**: For user references, embed frequently accessed fields
2. **Subset Pattern**: For comments, store only recent ones in task document
3. **Computed Pattern**: Pre-calculate task counts, progress percentages
4. **Bucket Pattern**: Group time tracking entries by day/week
5. **Schema Versioning**: Handle schema evolution

Document where and why each pattern is applied.

---

## Reflection Questions

1. When would you choose embedding over referencing?
2. How do you decide on the level of nesting in documents?
3. What are the trade-offs of denormalization in MongoDB?
4. How does access pattern influence schema design?
5. When is it appropriate to have large arrays in documents?
6. How do you handle schema migrations in production?
7. What are the implications of the 16MB document size limit?
8. How do you balance query performance with update complexity?

## Next Steps

1. Review solutions and compare with your approaches
2. Experiment with alternative designs
3. Read MongoDB's Building with Patterns series
4. Proceed to Chapter 3: CRUD Operations Mastery

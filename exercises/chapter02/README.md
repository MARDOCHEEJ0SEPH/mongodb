# Chapter 2: Document Model and Data Types - Exercises

## Overview
These exercises focus on mastering MongoDB's document model, BSON data types, and schema design patterns.

## Prerequisites
- Completed Chapter 1 exercises
- MongoDB 6.0+ installed
- Understanding of JSON format
- Basic JavaScript knowledge

## Setup Instructions

### Import Sample Data
```bash
cd data
./import_data.sh
```

Or manually:
```bash
mongoimport --db chapter02_exercises --collection products --file data/products_extended.json --jsonArray
mongoimport --db chapter02_exercises --collection blog_posts --file data/blog_posts.json --jsonArray
mongoimport --db chapter02_exercises --collection users_extended --file data/users_extended.json --jsonArray
```

## Learning Objectives

By completing these exercises, you will:
1. Master all BSON data types
2. Understand document structure best practices
3. Design effective schemas for different relationships
4. Apply appropriate schema design patterns
5. Handle complex data modeling scenarios

## Exercise Complexity

- **Basic** (Exercises 1-3): Data types and basic document structure
- **Intermediate** (Exercises 4-6): Schema design patterns
- **Advanced** (Exercises 7-10): Complex modeling scenarios

## Tips

1. **Experiment with Data Types**: Use typeof and bsonType to inspect types
2. **Think About Access Patterns**: Design schemas based on how data will be queried
3. **Consider Document Growth**: Plan for arrays that might grow large
4. **Balance Embedding vs Referencing**: No single right answer
5. **Validate Your Schema**: Use JSON Schema validation

## Resources

- [BSON Specification](http://bsonspec.org/)
- [MongoDB Data Types](https://docs.mongodb.com/manual/reference/bson-types/)
- [Schema Design Patterns](https://www.mongodb.com/blog/post/building-with-patterns-a-summary)
- [Data Modeling Guide](https://docs.mongodb.com/manual/core/data-modeling-introduction/)

## Next Steps

After completing these exercises:
1. Compare your solutions with provided answers
2. Experiment with alternative schema designs
3. Proceed to Chapter 3: CRUD Operations Mastery

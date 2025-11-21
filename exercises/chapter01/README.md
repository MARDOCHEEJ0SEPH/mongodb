# Chapter 1: Introduction to MongoDB and NoSQL Databases - Exercises

## Overview
This directory contains hands-on exercises for Chapter 1, designed to help you understand MongoDB fundamentals, NoSQL concepts, and basic operations.

## Prerequisites
- MongoDB installed (Community Edition 6.0+) or MongoDB Atlas account
- MongoDB Shell (mongosh) installed
- Basic command-line familiarity
- Text editor of choice

## Setup Instructions

### Option 1: Local MongoDB
1. Start your local MongoDB instance:
   ```bash
   mongod --dbpath /path/to/data --port 27017
   ```

2. Connect with mongosh:
   ```bash
   mongosh "mongodb://localhost:27017"
   ```

### Option 2: MongoDB Atlas
1. Create a free cluster at https://www.mongodb.com/cloud/atlas
2. Get your connection string
3. Connect:
   ```bash
   mongosh "your-connection-string"
   ```

## Exercise Structure

Each exercise includes:
- **Objective**: What you'll learn
- **Difficulty**: Basic, Intermediate, or Advanced
- **Estimated Time**: How long it should take
- **Tasks**: Step-by-step instructions
- **Success Criteria**: How to verify completion

## Working with the Exercises

1. Start with `exercises.md` - read through all exercises first
2. Attempt each exercise independently
3. Use hints if you get stuck
4. Check `solutions.md` only after attempting the exercise
5. Compare your solution with provided alternatives

## Sample Data

The `data/` directory contains:
- `users.json` - Sample user data for exercises
- `products.json` - E-commerce product catalog
- `orders.json` - Sample order data
- `import_data.sh` - Script to import all sample data

### Importing Sample Data
```bash
cd data
./import_data.sh
```

Or manually:
```bash
mongoimport --db chapter01_exercises --collection users --file data/users.json --jsonArray
mongoimport --db chapter01_exercises --collection products --file data/products.json --jsonArray
mongoimport --db chapter01_exercises --collection orders --file data/orders.json --jsonArray
```

## Tips for Success

1. **Read Error Messages**: MongoDB provides helpful error messages
2. **Use Documentation**: Keep the MongoDB docs handy
3. **Experiment**: Try variations of commands
4. **Take Notes**: Document what you learn
5. **Ask Questions**: Join MongoDB community forums if stuck

## Verification

After completing exercises, verify your understanding by:
1. Explaining each concept in your own words
2. Completing all exercises without looking at solutions
3. Modifying exercises to explore edge cases
4. Teaching concepts to someone else

## Additional Resources

- [MongoDB Manual](https://docs.mongodb.com/manual/)
- [MongoDB University](https://university.mongodb.com/)
- [MongoDB Community Forums](https://www.mongodb.com/community/forums/)

## Troubleshooting

### Common Issues

**Cannot connect to MongoDB:**
- Check if MongoDB is running: `ps aux | grep mongod`
- Verify port: MongoDB default is 27017
- Check firewall settings

**Import fails:**
- Verify JSON format (use jsonlint)
- Check file paths
- Ensure database is accessible

**Command not found:**
- Verify mongosh installation
- Check PATH environment variable

## Next Steps

After completing these exercises:
1. Review the solutions and compare approaches
2. Try creating your own variations
3. Move on to Chapter 2 exercises
4. Build a small project using these concepts

## Feedback

If you find issues or have suggestions for improvements, please contribute to the repository.

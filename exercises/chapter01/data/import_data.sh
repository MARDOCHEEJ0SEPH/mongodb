#!/bin/bash

# MongoDB Data Import Script for Chapter 1 Exercises
# This script imports all sample data for the exercises

# Configuration
DB_NAME="chapter01_exercises"
HOST="localhost"
PORT="27017"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}MongoDB Chapter 1 - Data Import${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Check if mongoimport is available
if ! command -v mongoimport &> /dev/null; then
    echo -e "${RED}Error: mongoimport command not found${NC}"
    echo "Please install MongoDB Database Tools"
    echo "Visit: https://www.mongodb.com/try/download/database-tools"
    exit 1
fi

# Get script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

echo -e "${BLUE}Importing to database: ${NC}${DB_NAME}"
echo -e "${BLUE}MongoDB host: ${NC}${HOST}:${PORT}"
echo ""

# Import users
echo -e "${GREEN}[1/3] Importing users...${NC}"
mongoimport \
    --host ${HOST} \
    --port ${PORT} \
    --db ${DB_NAME} \
    --collection users \
    --file "${SCRIPT_DIR}/users.json" \
    --jsonArray \
    --drop

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Users imported successfully${NC}"
else
    echo -e "${RED}✗ Failed to import users${NC}"
    exit 1
fi
echo ""

# Import products
echo -e "${GREEN}[2/3] Importing products...${NC}"
mongoimport \
    --host ${HOST} \
    --port ${PORT} \
    --db ${DB_NAME} \
    --collection products \
    --file "${SCRIPT_DIR}/products.json" \
    --jsonArray \
    --drop

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Products imported successfully${NC}"
else
    echo -e "${RED}✗ Failed to import products${NC}"
    exit 1
fi
echo ""

# Import orders
echo -e "${GREEN}[3/3] Importing orders...${NC}"
mongoimport \
    --host ${HOST} \
    --port ${PORT} \
    --db ${DB_NAME} \
    --collection orders \
    --file "${SCRIPT_DIR}/orders.json" \
    --jsonArray \
    --drop

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Orders imported successfully${NC}"
else
    echo -e "${RED}✗ Failed to import orders${NC}"
    exit 1
fi
echo ""

# Summary
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Import Summary${NC}"
echo -e "${BLUE}========================================${NC}"

# Connect to MongoDB and get counts
mongosh --quiet --host ${HOST} --port ${PORT} ${DB_NAME} --eval "
print('Users:    ' + db.users.countDocuments());
print('Products: ' + db.products.countDocuments());
print('Orders:   ' + db.orders.countDocuments());
"

echo ""
echo -e "${GREEN}✓ All data imported successfully!${NC}"
echo ""
echo -e "${BLUE}To verify the import:${NC}"
echo "  mongosh ${DB_NAME}"
echo "  db.users.find().limit(3)"
echo ""
echo -e "${BLUE}To start exercises:${NC}"
echo "  cd .."
echo "  cat exercises.md"
echo ""

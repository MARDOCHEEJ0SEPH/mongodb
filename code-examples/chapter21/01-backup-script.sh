#!/bin/bash
# Chapter 21 - Backup and Disaster Recovery
# MongoDB backup script with mongodump

set -e

echo "💾 MongoDB Backup Script"
echo "========================"
echo ""

# Configuration
BACKUP_DIR="/tmp/mongodb-backups"
MONGO_URI="mongodb://localhost:27017"
DATE=$(date +%Y%m%d-%H%M%S)
BACKUP_PATH="$BACKUP_DIR/$DATE"

# Check if mongodump is installed
if ! command -v mongodump &> /dev/null; then
    echo "❌ mongodump is not installed"
    echo "Install MongoDB Database Tools: https://www.mongodb.com/try/download/database-tools"
    exit 1
fi

echo "✅ mongodump found"
echo ""

# Create backup directory
mkdir -p "$BACKUP_PATH"
echo "📁 Backup directory: $BACKUP_PATH"
echo ""

# =========================
# FULL DATABASE BACKUP
# =========================
echo "1️⃣  Full Database Backup"
echo "========================"
echo ""

mongodump \
  --uri="$MONGO_URI" \
  --out="$BACKUP_PATH/full" \
  --gzip

echo "✅ Full backup completed"
echo ""

# =========================
# SPECIFIC DATABASE BACKUP
# =========================
echo "2️⃣  Specific Database Backup"
echo "============================="
echo ""

mongodump \
  --uri="$MONGO_URI" \
  --db="chapter01_intro" \
  --out="$BACKUP_PATH/chapter01" \
  --gzip

echo "✅ Database backup completed"
echo ""

# =========================
# SPECIFIC COLLECTION BACKUP
# =========================
echo "3️⃣  Specific Collection Backup"
echo "================================"
echo ""

mongodump \
  --uri="$MONGO_URI" \
  --db="chapter01_intro" \
  --collection="users" \
  --out="$BACKUP_PATH/users_collection" \
  --gzip

echo "✅ Collection backup completed"
echo ""

# =========================
# QUERY-BASED BACKUP
# =========================
echo "4️⃣  Query-Based Backup"
echo "======================"
echo ""

mongodump \
  --uri="$MONGO_URI" \
  --db="chapter01_intro" \
  --collection="users" \
  --query='{"isActive": true}' \
  --out="$BACKUP_PATH/active_users" \
  --gzip

echo "✅ Query-based backup completed"
echo ""

# =========================
# BACKUP VERIFICATION
# =========================
echo "5️⃣  Backup Verification"
echo "========================"
echo ""

BACKUP_SIZE=$(du -sh "$BACKUP_PATH" | cut -f1)
FILE_COUNT=$(find "$BACKUP_PATH" -type f | wc -l)

echo "Backup statistics:"
echo "  Path: $BACKUP_PATH"
echo "  Size: $BACKUP_SIZE"
echo "  Files: $FILE_COUNT"
echo ""

# List backup contents
echo "Backup contents:"
find "$BACKUP_PATH" -type f -name "*.bson.gz" | while read file; do
    size=$(ls -lh "$file" | awk '{print $5}')
    echo "  - $(basename "$file"): $size"
done
echo ""

# =========================
# RESTORE EXAMPLE
# =========================
cat > "$BACKUP_PATH/restore.sh" << 'RESTORE_SCRIPT'
#!/bin/bash
# Restore script

echo "📦 MongoDB Restore Script"
echo "=========================="
echo ""

if ! command -v mongorestore &> /dev/null; then
    echo "❌ mongorestore is not installed"
    exit 1
fi

# Full restore
echo "Restoring full backup..."
mongorestore \
  --uri="mongodb://localhost:27017" \
  --gzip \
  --dir="./full"

echo "✅ Restore completed"
RESTORE_SCRIPT

chmod +x "$BACKUP_PATH/restore.sh"

echo "✅ Restore script created: $BACKUP_PATH/restore.sh"
echo ""

# =========================
# CLEANUP OLD BACKUPS
# =========================
echo "6️⃣  Cleanup Old Backups"
echo "========================"
echo ""

# Keep last 7 days of backups
find "$BACKUP_DIR" -type d -name "20*" -mtime +7 -exec rm -rf {} + 2>/dev/null || true

echo "✅ Cleaned up backups older than 7 days"
echo ""

# =========================
# BACKUP BEST PRACTICES
# =========================
cat << 'EOF'
7️⃣  Backup Best Practices
==========================

✓ Regular Schedule:
  • Daily incremental backups
  • Weekly full backups
  • Monthly archive backups

✓ Retention Policy:
  • Daily: Keep 7 days
  • Weekly: Keep 4 weeks
  • Monthly: Keep 12 months

✓ Testing:
  • Test restore monthly
  • Verify backup integrity
  • Document restore procedures

✓ Storage:
  • Off-site storage (S3, GCS, Azure)
  • Multiple geographic locations
  • Encrypted backups
  • Immutable storage

✓ Monitoring:
  • Alert on backup failures
  • Track backup size growth
  • Monitor backup duration

💡 Production Setup:
  • Use MongoDB Atlas automated backups
  • Or MongoDB Ops Manager
  • Or Cloud provider snapshots
  • Enable point-in-time recovery

⚠️  Important:
  • Never backup from primary in production
  • Use secondary for backups
  • Consider using filesystem snapshots
  • Test your disaster recovery plan

EOF

echo "🎉 Backup completed successfully!"
echo ""
echo "Backup location: $BACKUP_PATH"
echo "To restore: cd $BACKUP_PATH && ./restore.sh"

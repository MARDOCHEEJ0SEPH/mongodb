# Social Media Platform - Setup Guide

## Quick Start

### Prerequisites

1. **MongoDB** (version 4.4 or later) with replica set
   - Change streams and transactions require a replica set
2. **Node.js** (version 14 or later)
3. **npm** or **yarn**

### Installation

```bash
# Navigate to the project directory
cd advanced-use-cases/use-case-3-social-media

# Install dependencies
npm install
```

### MongoDB Setup

#### Option 1: Local MongoDB Replica Set

```bash
# Start MongoDB with replica set
mongod --replSet rs0 --port 27017 --dbpath /data/db

# In another terminal, initialize the replica set
mongosh --eval "rs.initiate()"

# Verify replica set status
mongosh --eval "rs.status()"
```

#### Option 2: MongoDB Atlas (Recommended for Production)

1. Create a free cluster at https://www.mongodb.com/cloud/atlas
2. Get your connection string
3. Set environment variable:
   ```bash
   export MONGODB_URI="mongodb+srv://username:password@cluster.mongodb.net/social_media"
   ```

### Running the Application

#### 1. Run with Demo Data

```bash
npm run demo
```

This will:
- Connect to MongoDB
- Create indexes
- Set up change streams
- Start the API server on port 3000
- Start WebSocket server
- Run a complete demo with sample users, posts, comments, and likes

#### 2. Run Tests

```bash
npm test
```

Runs a comprehensive test suite covering:
- User creation and profiles
- Follow/unfollow functionality
- Post creation with fan-out strategies
- Celebrity post handling
- Comment threading
- Likes and notifications
- Trending topics
- Feed pagination
- MongoDB patterns (Extended Reference, Subset, Outlier)

#### 3. Run Production Mode

```bash
npm start
```

Starts the server without demo data.

### API Endpoints

Once the server is running, you can interact with these endpoints:

#### Users

```bash
# Create a user
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{
    "username": "johndoe",
    "email": "john@example.com",
    "displayName": "John Doe",
    "bio": "Software engineer"
  }'

# Follow a user
curl -X POST http://localhost:3000/api/users/USER_ID/follow \
  -H "Content-Type: application/json" \
  -d '{"followingId": "OTHER_USER_ID"}'

# Unfollow a user
curl -X POST http://localhost:3000/api/users/USER_ID/unfollow \
  -H "Content-Type: application/json" \
  -d '{"followingId": "OTHER_USER_ID"}'
```

#### Posts

```bash
# Create a post
curl -X POST http://localhost:3000/api/posts \
  -H "Content-Type: application/json" \
  -d '{
    "authorId": "USER_ID",
    "text": "Hello world! #mongodb #nodejs",
    "media": [
      {
        "type": "IMAGE",
        "url": "https://example.com/image.jpg",
        "thumbnailUrl": "https://example.com/thumb.jpg",
        "width": 1200,
        "height": 800
      }
    ],
    "visibility": "PUBLIC"
  }'

# Get user feed (with pagination)
curl "http://localhost:3000/api/users/USER_ID/feed?limit=20"

# Get next page
curl "http://localhost:3000/api/users/USER_ID/feed?limit=20&cursor=CURSOR_VALUE"
```

#### Comments

```bash
# Create a comment
curl -X POST http://localhost:3000/api/posts/POST_ID/comments \
  -H "Content-Type: application/json" \
  -d '{
    "authorId": "USER_ID",
    "text": "Great post!"
  }'

# Reply to a comment
curl -X POST http://localhost:3000/api/posts/POST_ID/comments \
  -H "Content-Type: application/json" \
  -d '{
    "authorId": "USER_ID",
    "text": "I agree!",
    "parentCommentId": "COMMENT_ID"
  }'

# Get comments for a post
curl "http://localhost:3000/api/posts/POST_ID/comments?limit=20"
```

#### Likes

```bash
# Like a post
curl -X POST http://localhost:3000/api/likes \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "USER_ID",
    "targetType": "POST",
    "targetId": "POST_ID"
  }'

# Unlike a post
curl -X DELETE http://localhost:3000/api/likes \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "USER_ID",
    "targetType": "POST",
    "targetId": "POST_ID"
  }'
```

#### Notifications

```bash
# Get notifications
curl "http://localhost:3000/api/users/USER_ID/notifications?limit=20"

# Get unread notifications only
curl "http://localhost:3000/api/users/USER_ID/notifications?unreadOnly=true"

# Mark notifications as read
curl -X POST http://localhost:3000/api/users/USER_ID/notifications/read \
  -H "Content-Type: application/json" \
  -d '{
    "notificationIds": ["NOTIFICATION_ID_1", "NOTIFICATION_ID_2"]
  }'

# Mark all as read
curl -X POST http://localhost:3000/api/users/USER_ID/notifications/read \
  -H "Content-Type: application/json" \
  -d '{}'
```

#### Trending

```bash
# Get trending topics (1 hour window)
curl "http://localhost:3000/api/trending?window=1h&limit=10"

# Get trending topics (24 hour window)
curl "http://localhost:3000/api/trending?window=24h&limit=10"

# Calculate trending topics (admin endpoint)
curl -X POST http://localhost:3000/api/trending/calculate \
  -H "Content-Type: application/json" \
  -d '{"window": "1h"}'
```

### WebSocket Connection

For real-time updates:

```javascript
// Client-side code
const socket = io('http://localhost:3000');

// Authenticate
socket.emit('authenticate', { userId: 'USER_ID' });

// Listen for real-time notifications
socket.on('notification', (notification) => {
  console.log('New notification:', notification);
});

// Listen for new posts from followed users
socket.on('new-post', (data) => {
  console.log('New post:', data.post);
});
```

### Health Check

```bash
curl http://localhost:3000/health
```

Returns:
```json
{
  "status": "healthy",
  "timestamp": "2024-11-21T14:30:00.000Z",
  "connectedUsers": 5
}
```

## Architecture Overview

### Fan-Out Strategies

#### Regular Users (< 5,000 followers)
- **Strategy**: Fan-out on Write (Push)
- **Process**: When user creates a post, feed items are pre-computed and written to all followers' feeds
- **Pros**: Fast read (feed is ready)
- **Cons**: Slower write for popular users

#### Celebrity Users (≥ 5,000 followers)
- **Strategy**: Fan-out on Read (Pull)
- **Process**: When user creates a post, no fan-out occurs. Posts are queried on-demand when followers request their feed
- **Pros**: Fast write, scalable for mega-influencers
- **Cons**: Slower read (requires query + cache)

#### Hybrid Feed Generation
Combines both strategies:
1. Pre-computed feed items (regular users)
2. On-demand celebrity posts
3. Merged and ranked by algorithm
4. Cached in Redis for performance

### MongoDB Patterns Demonstrated

1. **Extended Reference Pattern**
   - Embed frequently accessed user info in posts
   - Reduces joins, improves read performance

2. **Outlier Pattern**
   - Special handling for celebrity users
   - Prevents write bottlenecks

3. **Subset Pattern**
   - Store only recent comments in post document
   - Full comments in separate collection
   - Reduces document size

4. **Computed Pattern**
   - Pre-calculate trending scores
   - Update periodically (every 5 minutes)

### Collections

- **users**: User profiles and statistics
- **posts**: Post content with embedded author info
- **feeds**: Pre-computed timeline items (fan-out on write)
- **comments**: Threaded comments with parent references
- **likes**: User interactions (unique index prevents duplicates)
- **followers**: Social graph relationships
- **notifications**: Real-time alerts with aggregation
- **trending**: Calculated trending topics

### Indexes

All indexes are created automatically. Key indexes:
- Compound indexes for timeline queries
- Unique indexes for preventing duplicates
- TTL indexes for automatic cleanup
- Geospatial indexes for location features
- Text indexes for search (optional)

### Change Streams

Real-time updates powered by MongoDB change streams:
- Watch posts collection for new content
- Watch notifications collection for alerts
- Broadcast to connected WebSocket clients
- Handles reconnection and resumability

## Performance Tips

### 1. Enable Caching

Install and configure Redis:

```bash
# Install Redis
brew install redis  # macOS
sudo apt install redis  # Ubuntu

# Start Redis
redis-server

# Set Redis environment variables
export REDIS_HOST=localhost
export REDIS_PORT=6379
```

### 2. Configure Sharding (Production)

For production deployments with high scale:

```javascript
// Enable sharding
sh.enableSharding("social_media")

// Shard collections
sh.shardCollection("social_media.users", { _id: "hashed" })
sh.shardCollection("social_media.posts", { "author.userId": "hashed" })
sh.shardCollection("social_media.feeds", { userId: "hashed" })
sh.shardCollection("social_media.followers", { followerId: "hashed" })
```

### 3. Monitor Performance

```bash
# MongoDB performance stats
mongosh --eval "db.serverStatus()"

# Collection stats
mongosh social_media --eval "db.posts.stats()"

# Index usage
mongosh social_media --eval "db.posts.aggregate([{\$indexStats: {}}])"

# Slow query log
mongosh --eval "db.setProfilingLevel(1, { slowms: 100 })"
mongosh social_media --eval "db.system.profile.find().sort({ts: -1}).limit(10)"
```

### 4. Optimize Queries

Use `explain()` to analyze queries:

```javascript
db.feeds.find({ userId: ObjectId("...") })
  .sort({ addedToFeedAt: -1 })
  .limit(20)
  .explain("executionStats")
```

## Troubleshooting

### Issue: "Change streams require replica set"

**Solution**: Ensure MongoDB is running as a replica set:
```bash
mongod --replSet rs0
mongosh --eval "rs.initiate()"
```

### Issue: "Fan-out is slow"

**Solution**:
- Check follower count (should use pull for celebrities)
- Increase batch size in config
- Enable async fan-out processing

### Issue: "Feed is empty"

**Solution**:
- Verify user is following other users
- Check if posts exist
- Ensure fan-out completed (check feeds collection)

### Issue: "High memory usage"

**Solution**:
- Enable TTL indexes for old data
- Implement archival strategy
- Adjust working set size
- Use projection to limit returned fields

## Production Deployment

### Environment Variables

```bash
# MongoDB
export MONGODB_URI="mongodb+srv://..."
export MONGODB_DATABASE="social_media"

# Redis (optional but recommended)
export REDIS_HOST="localhost"
export REDIS_PORT="6379"

# Server
export PORT="3000"
export NODE_ENV="production"

# Feature flags
export CELEBRITY_THRESHOLD="5000"
export FEED_MAX_AGE_DAYS="30"
export MAX_COMMENT_DEPTH="5"
```

### Security Checklist

- [ ] Enable MongoDB authentication
- [ ] Use TLS/SSL for connections
- [ ] Enable encryption at rest
- [ ] Implement rate limiting
- [ ] Add input validation
- [ ] Sanitize user content
- [ ] Enable CORS properly
- [ ] Add API authentication (JWT)
- [ ] Monitor for suspicious activity

### Scaling Checklist

- [ ] Configure sharding
- [ ] Set up read replicas
- [ ] Enable caching (Redis)
- [ ] Use CDN for media files
- [ ] Implement load balancing
- [ ] Add connection pooling
- [ ] Monitor query performance
- [ ] Set up alerting

## Support

For questions or issues:
1. Review the README.md for architecture details
2. Check the test suite for usage examples
3. Run the demo to see the system in action
4. Review MongoDB documentation for advanced features

## License

MIT

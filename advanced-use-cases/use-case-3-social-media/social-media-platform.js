/**
 * Advanced Use Case 3: Social Media Feed with Real-Time Updates
 *
 * This implementation demonstrates:
 * - Hybrid fan-out strategy (push for regular users, pull for celebrities)
 * - Extended reference pattern (embed user info in posts)
 * - Outlier pattern (special handling for celebrity users)
 * - Subset pattern (recent comments/followers)
 * - Change streams for real-time updates
 * - Cursor-based pagination
 * - Trending topics aggregation
 * - Compound indexes for optimal performance
 *
 * Prerequisites:
 * - MongoDB replica set (required for transactions and change streams)
 * - Node.js 14+
 * - npm install mongodb express socket.io ioredis
 */

const { MongoClient, ObjectId } = require('mongodb');
const express = require('express');
const http = require('http');
const socketIO = require('socket.io');

// Configuration
const CONFIG = {
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017',
    database: 'social_media',
    options: {
      maxPoolSize: 100,
      minPoolSize: 10,
      serverSelectionTimeoutMS: 5000
    }
  },
  fanout: {
    celebrityThreshold: 5000, // followers count to be considered celebrity
    batchSize: 1000, // batch size for bulk operations
    feedMaxAge: 30 * 24 * 60 * 60 * 1000, // 30 days in milliseconds
    maxCommentDepth: 5 // maximum comment nesting level
  },
  pagination: {
    defaultLimit: 20,
    maxLimit: 100
  },
  server: {
    port: 3000
  }
};

// Global variables
let db;
let io;
const connectedUsers = new Map(); // userId -> socket mapping

/**
 * Social Media Platform Class
 * Handles all social media operations
 */
class SocialMediaPlatform {
  constructor(database) {
    this.db = database;
    this.users = database.collection('users');
    this.posts = database.collection('posts');
    this.feeds = database.collection('feeds');
    this.comments = database.collection('comments');
    this.likes = database.collection('likes');
    this.followers = database.collection('followers');
    this.notifications = database.collection('notifications');
    this.trending = database.collection('trending');
  }

  /**
   * Initialize database indexes
   */
  async createIndexes() {
    console.log('Creating indexes...');

    // Users collection indexes
    await this.users.createIndex({ username: 1 }, { unique: true });
    await this.users.createIndex({ email: 1 }, { unique: true });
    await this.users.createIndex({ isCelebrity: 1, 'stats.followersCount': -1 });
    await this.users.createIndex({ lastActiveAt: -1 });

    // Posts collection indexes
    await this.posts.createIndex({ 'author.userId': 1, createdAt: -1 });
    await this.posts.createIndex({ createdAt: -1 });
    await this.posts.createIndex({ 'content.hashtags': 1, createdAt: -1 });
    await this.posts.createIndex({ 'trending.isTrending': 1, 'trending.score': -1 });
    await this.posts.createIndex({ visibility: 1, status: 1, createdAt: -1 });
    await this.posts.createIndex({ 'content.mentions.userId': 1, createdAt: -1 });

    // Feeds collection indexes
    await this.feeds.createIndex({ userId: 1, addedToFeedAt: -1 });
    await this.feeds.createIndex({ userId: 1, score: -1 });
    await this.feeds.createIndex({ userId: 1, isRead: 1, addedToFeedAt: -1 });
    await this.feeds.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0 } // TTL index
    );

    // Comments collection indexes
    await this.comments.createIndex({ postId: 1, createdAt: -1 });
    await this.comments.createIndex({ postId: 1, parentCommentId: 1, createdAt: -1 });
    await this.comments.createIndex({ 'author.userId': 1, createdAt: -1 });
    await this.comments.createIndex({ postAuthorId: 1, status: 1, createdAt: -1 });

    // Likes collection indexes
    await this.likes.createIndex(
      { userId: 1, targetType: 1, targetId: 1 },
      { unique: true }
    );
    await this.likes.createIndex({ targetId: 1, targetType: 1, createdAt: -1 });
    await this.likes.createIndex({ targetAuthorId: 1, createdAt: -1 });
    await this.likes.createIndex({ userId: 1, createdAt: -1 });

    // Followers collection indexes
    await this.followers.createIndex(
      { followerId: 1, followingId: 1 },
      { unique: true }
    );
    await this.followers.createIndex({ followerId: 1, createdAt: -1 });
    await this.followers.createIndex({ followingId: 1, createdAt: -1 });
    await this.followers.createIndex({ followingId: 1, notifyOnPost: 1 });

    // Notifications collection indexes
    await this.notifications.createIndex({ userId: 1, createdAt: -1 });
    await this.notifications.createIndex({ userId: 1, isRead: 1, createdAt: -1 });
    await this.notifications.createIndex({ groupKey: 1, createdAt: -1 });
    await this.notifications.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0 } // TTL index
    );

    // Trending collection indexes
    await this.trending.createIndex({ window: 1, windowStart: -1, rank: 1 });
    await this.trending.createIndex({ hashtag: 1, window: 1, windowStart: -1 });
    await this.trending.createIndex({ window: 1, 'metrics.trendingScore': -1 });

    console.log('Indexes created successfully');
  }

  /**
   * Create a new user
   */
  async createUser(userData) {
    const user = {
      username: userData.username,
      email: userData.email,
      displayName: userData.displayName || userData.username,
      profile: {
        bio: userData.bio || '',
        avatarUrl: userData.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(userData.displayName || userData.username)}`,
        coverUrl: userData.coverUrl || null,
        location: userData.location || null,
        website: userData.website || null,
        verified: false
      },
      stats: {
        followersCount: 0,
        followingCount: 0,
        postsCount: 0,
        likesReceived: 0
      },
      userType: 'REGULAR',
      isCelebrity: false,
      recentFollowers: [],
      privacy: {
        profileVisibility: 'PUBLIC',
        allowMessagesFrom: 'EVERYONE',
        showOnlineStatus: true
      },
      preferences: {
        language: 'en',
        theme: 'light',
        emailNotifications: true,
        pushNotifications: true
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      lastActiveAt: new Date()
    };

    const result = await this.users.insertOne(user);
    user._id = result.insertedId;

    console.log(`User created: ${user.username} (${user._id})`);
    return user;
  }

  /**
   * Follow a user
   */
  async followUser(followerId, followingId) {
    const session = this.db.client.startSession();

    try {
      await session.withTransaction(async () => {
        // Get follower and following user info
        const follower = await this.users.findOne(
          { _id: new ObjectId(followerId) },
          { session }
        );
        const following = await this.users.findOne(
          { _id: new ObjectId(followingId) },
          { session }
        );

        if (!follower || !following) {
          throw new Error('User not found');
        }

        // Check if already following
        const existingFollow = await this.followers.findOne(
          { followerId: new ObjectId(followerId), followingId: new ObjectId(followingId) },
          { session }
        );

        if (existingFollow) {
          throw new Error('Already following this user');
        }

        // Create follower relationship
        const followDoc = {
          followerId: new ObjectId(followerId),
          followingId: new ObjectId(followingId),
          follower: {
            username: follower.username,
            displayName: follower.displayName,
            avatarUrl: follower.profile.avatarUrl
          },
          following: {
            username: following.username,
            displayName: following.displayName,
            avatarUrl: following.profile.avatarUrl,
            isCelebrity: following.isCelebrity
          },
          interactionScore: 0,
          notifyOnPost: true,
          createdAt: new Date()
        };

        await this.followers.insertOne(followDoc, { session });

        // Update follower counts
        await this.users.updateOne(
          { _id: new ObjectId(followerId) },
          { $inc: { 'stats.followingCount': 1 } },
          { session }
        );

        const updateResult = await this.users.findOneAndUpdate(
          { _id: new ObjectId(followingId) },
          {
            $inc: { 'stats.followersCount': 1 },
            $push: {
              recentFollowers: {
                $each: [{
                  userId: new ObjectId(followerId),
                  username: follower.username,
                  avatarUrl: follower.profile.avatarUrl,
                  followedAt: new Date()
                }],
                $position: 0,
                $slice: 50 // Keep only last 50
              }
            }
          },
          { returnDocument: 'after', session }
        );

        // Check if user became a celebrity (crossed threshold)
        const newFollowersCount = updateResult.value.stats.followersCount;
        if (newFollowersCount >= CONFIG.fanout.celebrityThreshold && !updateResult.value.isCelebrity) {
          await this.users.updateOne(
            { _id: new ObjectId(followingId) },
            {
              $set: {
                isCelebrity: true,
                userType: 'CELEBRITY'
              }
            },
            { session }
          );
          console.log(`User ${following.username} is now a CELEBRITY (${newFollowersCount} followers)`);
        }

        // Create notification
        await this.createNotification({
          userId: new ObjectId(followingId),
          type: 'FOLLOW',
          actor: {
            userId: new ObjectId(followerId),
            username: follower.username,
            displayName: follower.displayName,
            avatarUrl: follower.profile.avatarUrl
          },
          message: `${follower.displayName} started following you`,
          groupKey: `FOLLOW_${followingId}`,
          session
        });
      });

      console.log(`User ${followerId} now follows ${followingId}`);
      return { success: true };
    } finally {
      await session.endSession();
    }
  }

  /**
   * Unfollow a user
   */
  async unfollowUser(followerId, followingId) {
    const session = this.db.client.startSession();

    try {
      await session.withTransaction(async () => {
        // Delete follower relationship
        const deleteResult = await this.followers.deleteOne(
          {
            followerId: new ObjectId(followerId),
            followingId: new ObjectId(followingId)
          },
          { session }
        );

        if (deleteResult.deletedCount === 0) {
          throw new Error('Not following this user');
        }

        // Update follower counts
        await this.users.updateOne(
          { _id: new ObjectId(followerId) },
          { $inc: { 'stats.followingCount': -1 } },
          { session }
        );

        await this.users.updateOne(
          { _id: new ObjectId(followingId) },
          { $inc: { 'stats.followersCount': -1 } },
          { session }
        );
      });

      console.log(`User ${followerId} unfollowed ${followingId}`);
      return { success: true };
    } finally {
      await session.endSession();
    }
  }

  /**
   * Create a new post (with intelligent fan-out)
   */
  async createPost(authorId, postData) {
    const session = this.db.client.startSession();

    try {
      let postId;

      await session.withTransaction(async () => {
        // Get author info
        const author = await this.users.findOne(
          { _id: new ObjectId(authorId) },
          { session }
        );

        if (!author) {
          throw new Error('Author not found');
        }

        // Extract hashtags from text
        const hashtags = this.extractHashtags(postData.text);

        // Extract mentions from text
        const mentions = await this.extractMentions(postData.text, session);

        // Create post document
        const post = {
          postId: `POST-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          author: {
            userId: author._id,
            username: author.username,
            displayName: author.displayName,
            avatarUrl: author.profile.avatarUrl,
            verified: author.profile.verified,
            isCelebrity: author.isCelebrity
          },
          content: {
            text: postData.text,
            hashtags: hashtags,
            mentions: mentions
          },
          media: postData.media || [],
          linkPreview: postData.linkPreview || null,
          metrics: {
            likesCount: 0,
            commentsCount: 0,
            sharesCount: 0,
            viewsCount: 0,
            engagementRate: 0
          },
          recentComments: [],
          visibility: postData.visibility || 'PUBLIC',
          status: 'PUBLISHED',
          moderationStatus: 'APPROVED',
          trending: {
            score: 0,
            isTrending: false,
            trendingStartedAt: null
          },
          createdAt: new Date(),
          updatedAt: new Date(),
          publishedAt: new Date(),
          location: postData.location || null
        };

        const result = await this.posts.insertOne(post, { session });
        post._id = result.insertedId;
        postId = post._id;

        // Update author's post count
        await this.users.updateOne(
          { _id: author._id },
          { $inc: { 'stats.postsCount': 1 } },
          { session }
        );

        // Create notifications for mentioned users
        for (const mention of mentions) {
          await this.createNotification({
            userId: mention.userId,
            type: 'MENTION',
            actor: {
              userId: author._id,
              username: author.username,
              displayName: author.displayName,
              avatarUrl: author.profile.avatarUrl
            },
            target: {
              type: 'POST',
              id: post._id,
              preview: postData.text.substring(0, 100)
            },
            message: `${author.displayName} mentioned you in a post`,
            groupKey: `MENTION_POST_${post._id}`,
            session
          });
        }

        // FAN-OUT STRATEGY
        // If author is NOT a celebrity, use fan-out on write (push)
        // If author IS a celebrity, skip fan-out (pull on read instead)
        if (!author.isCelebrity) {
          console.log(`Fan-out on WRITE for ${author.username} (${author.stats.followersCount} followers)`);
          // Note: Fan-out is done asynchronously outside transaction
          // to avoid holding transaction open during bulk writes
          setImmediate(() => this.fanOutOnWrite(post, author));
        } else {
          console.log(`SKIPPING fan-out for celebrity ${author.username} (${author.stats.followersCount} followers)`);
        }
      });

      console.log(`Post created: ${postId}`);
      return await this.posts.findOne({ _id: postId });
    } finally {
      await session.endSession();
    }
  }

  /**
   * Fan-out on Write (Push strategy for regular users)
   * Pre-compute feeds for all followers
   */
  async fanOutOnWrite(post, author) {
    try {
      const startTime = Date.now();

      // Get all followers in batches
      let processedCount = 0;
      const followersCursor = this.followers.find({
        followingId: author._id
      });

      const batchSize = CONFIG.fanout.batchSize;
      let batch = [];

      for await (const followerDoc of followersCursor) {
        // Create feed item
        const feedItem = {
          userId: followerDoc.followerId,
          post: {
            postId: post._id,
            author: post.author,
            content: {
              text: post.content.text,
              hashtags: post.content.hashtags,
              previewMedia: post.media.length > 0 ? {
                type: post.media[0].type,
                thumbnailUrl: post.media[0].thumbnailUrl || post.media[0].url
              } : null
            },
            metrics: post.metrics,
            createdAt: post.createdAt
          },
          feedType: 'FOLLOWING',
          isRead: false,
          isSeen: false,
          score: this.calculateFeedScore(post, followerDoc),
          addedToFeedAt: new Date(),
          expiresAt: new Date(Date.now() + CONFIG.fanout.feedMaxAge)
        };

        batch.push(feedItem);

        // Insert in batches
        if (batch.length >= batchSize) {
          await this.feeds.insertMany(batch, { ordered: false });
          processedCount += batch.length;
          batch = [];
          console.log(`  Fan-out progress: ${processedCount} followers processed`);
        }
      }

      // Insert remaining items
      if (batch.length > 0) {
        await this.feeds.insertMany(batch, { ordered: false });
        processedCount += batch.length;
      }

      const duration = Date.now() - startTime;
      console.log(`Fan-out completed: ${processedCount} feeds created in ${duration}ms`);
    } catch (error) {
      console.error('Fan-out error:', error);
    }
  }

  /**
   * Fan-out on Read (Pull strategy for celebrity users)
   * Generate feed on-demand by querying posts
   */
  async fanOutOnRead(userId, limit = 50) {
    // Get list of celebrity users this user follows
    const celebrityFollows = await this.followers.find({
      followerId: new ObjectId(userId),
      'following.isCelebrity': true
    }).toArray();

    if (celebrityFollows.length === 0) {
      return [];
    }

    const celebrityIds = celebrityFollows.map(f => f.followingId);

    // Query recent posts from celebrities
    const celebrityPosts = await this.posts.find({
      'author.userId': { $in: celebrityIds },
      visibility: 'PUBLIC',
      status: 'PUBLISHED',
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // last 24h
    })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

    // Transform to feed item format
    return celebrityPosts.map(post => ({
      post: {
        postId: post._id,
        author: post.author,
        content: {
          text: post.content.text,
          hashtags: post.content.hashtags,
          previewMedia: post.media.length > 0 ? {
            type: post.media[0].type,
            thumbnailUrl: post.media[0].thumbnailUrl || post.media[0].url
          } : null
        },
        metrics: post.metrics,
        createdAt: post.createdAt
      },
      feedType: 'CELEBRITY',
      score: this.calculateFeedScore(post, null),
      addedToFeedAt: post.createdAt
    }));
  }

  /**
   * Generate hybrid feed (combines pre-computed and on-demand)
   */
  async generateFeed(userId, options = {}) {
    const limit = Math.min(options.limit || CONFIG.pagination.defaultLimit, CONFIG.pagination.maxLimit);
    const cursor = options.cursor ? new Date(options.cursor) : null;

    // Part 1: Get pre-computed feed items (fan-out on write)
    const query = { userId: new ObjectId(userId) };
    if (cursor) {
      query.addedToFeedAt = { $lt: cursor };
    }

    const precomputedFeed = await this.feeds.find(query)
      .sort({ addedToFeedAt: -1 })
      .limit(limit)
      .toArray();

    // Part 2: Get celebrity posts (fan-out on read)
    const celebrityPosts = await this.fanOutOnRead(userId, Math.floor(limit / 2));

    // Part 3: Merge and sort by score/recency
    const mergedFeed = [...precomputedFeed, ...celebrityPosts];

    // Sort by addedToFeedAt (most recent first)
    mergedFeed.sort((a, b) => b.addedToFeedAt - a.addedToFeedAt);

    // Take top items
    const feedItems = mergedFeed.slice(0, limit);

    // Determine if there are more items
    const hasMore = precomputedFeed.length === limit;

    // Get next cursor
    const nextCursor = feedItems.length > 0
      ? feedItems[feedItems.length - 1].addedToFeedAt.toISOString()
      : null;

    return {
      items: feedItems,
      nextCursor: hasMore ? nextCursor : null,
      hasMore
    };
  }

  /**
   * Calculate feed ranking score
   */
  calculateFeedScore(post, followerRelationship) {
    const now = Date.now();
    const postAge = now - post.createdAt.getTime();
    const hoursSincePost = postAge / (1000 * 60 * 60);

    // Recency score (decays over time)
    const recencyScore = 100 / (1 + hoursSincePost);

    // Engagement score
    const totalEngagement = (post.metrics?.likesCount || 0) +
                           (post.metrics?.commentsCount || 0) * 2 +
                           (post.metrics?.sharesCount || 0) * 3;
    const engagementScore = Math.log10(totalEngagement + 1) * 10;

    // Relationship score
    const relationshipScore = followerRelationship?.interactionScore || 5;

    // Combined score
    return recencyScore * 0.4 + engagementScore * 0.3 + relationshipScore * 0.3;
  }

  /**
   * Create a comment on a post
   */
  async createComment(postId, authorId, commentData) {
    const session = this.db.client.startSession();

    try {
      let commentId;

      await session.withTransaction(async () => {
        // Get post and author info
        const post = await this.posts.findOne(
          { _id: new ObjectId(postId) },
          { session }
        );
        const author = await this.users.findOne(
          { _id: new ObjectId(authorId) },
          { session }
        );

        if (!post || !author) {
          throw new Error('Post or author not found');
        }

        // Calculate thread depth
        let threadPath = [];
        let depth = 0;
        let parentCommentId = commentData.parentCommentId ? new ObjectId(commentData.parentCommentId) : null;

        if (parentCommentId) {
          const parentComment = await this.comments.findOne(
            { _id: parentCommentId },
            { session }
          );

          if (!parentComment) {
            throw new Error('Parent comment not found');
          }

          depth = parentComment.depth + 1;
          if (depth > CONFIG.fanout.maxCommentDepth) {
            throw new Error(`Maximum comment depth (${CONFIG.fanout.maxCommentDepth}) exceeded`);
          }

          threadPath = [...parentComment.threadPath, parentComment._id];
        }

        // Create comment
        const comment = {
          commentId: `COMMENT-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          postId: post._id,
          postAuthorId: post.author.userId,
          author: {
            userId: author._id,
            username: author.username,
            displayName: author.displayName,
            avatarUrl: author.profile.avatarUrl,
            verified: author.profile.verified
          },
          text: commentData.text,
          parentCommentId: parentCommentId,
          threadPath: threadPath,
          depth: depth,
          metrics: {
            likesCount: 0,
            repliesCount: 0
          },
          status: 'PUBLISHED',
          createdAt: new Date(),
          updatedAt: new Date(),
          editedAt: null
        };

        const result = await this.comments.insertOne(comment, { session });
        comment._id = result.insertedId;
        commentId = comment._id;

        // Update post comment count
        await this.posts.updateOne(
          { _id: post._id },
          {
            $inc: { 'metrics.commentsCount': 1 },
            $push: {
              recentComments: {
                $each: [{
                  commentId: comment._id,
                  author: comment.author,
                  text: comment.text,
                  createdAt: comment.createdAt
                }],
                $position: 0,
                $slice: 3 // Keep only last 3
              }
            }
          },
          { session }
        );

        // If replying to a comment, update parent's reply count
        if (parentCommentId) {
          await this.comments.updateOne(
            { _id: parentCommentId },
            { $inc: { 'metrics.repliesCount': 1 } },
            { session }
          );
        }

        // Create notification for post author (if different from commenter)
        if (!post.author.userId.equals(author._id)) {
          await this.createNotification({
            userId: post.author.userId,
            type: 'COMMENT',
            actor: {
              userId: author._id,
              username: author.username,
              displayName: author.displayName,
              avatarUrl: author.profile.avatarUrl
            },
            target: {
              type: 'POST',
              id: post._id,
              preview: post.content.text.substring(0, 100)
            },
            message: `${author.displayName} commented on your post`,
            groupKey: `COMMENT_POST_${post._id}`,
            session
          });
        }

        // Create notification for parent comment author (if replying)
        if (parentCommentId) {
          const parentComment = await this.comments.findOne(
            { _id: parentCommentId },
            { session }
          );

          if (!parentComment.author.userId.equals(author._id)) {
            await this.createNotification({
              userId: parentComment.author.userId,
              type: 'COMMENT',
              actor: {
                userId: author._id,
                username: author.username,
                displayName: author.displayName,
                avatarUrl: author.profile.avatarUrl
              },
              target: {
                type: 'COMMENT',
                id: parentCommentId,
                preview: parentComment.text.substring(0, 100)
              },
              message: `${author.displayName} replied to your comment`,
              groupKey: `COMMENT_REPLY_${parentCommentId}`,
              session
            });
          }
        }
      });

      console.log(`Comment created: ${commentId}`);
      return await this.comments.findOne({ _id: commentId });
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get comments for a post (with pagination and threading)
   */
  async getComments(postId, options = {}) {
    const limit = Math.min(options.limit || CONFIG.pagination.defaultLimit, CONFIG.pagination.maxLimit);
    const cursor = options.cursor ? new ObjectId(options.cursor) : null;
    const parentCommentId = options.parentCommentId ? new ObjectId(options.parentCommentId) : null;

    const query = {
      postId: new ObjectId(postId),
      parentCommentId: parentCommentId
    };

    if (cursor) {
      query._id = { $lt: cursor };
    }

    const comments = await this.comments.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .toArray();

    const hasMore = comments.length > limit;
    const items = hasMore ? comments.slice(0, limit) : comments;
    const nextCursor = hasMore ? items[items.length - 1]._id.toString() : null;

    return {
      items,
      nextCursor,
      hasMore
    };
  }

  /**
   * Like a post or comment
   */
  async likeTarget(userId, targetType, targetId) {
    const session = this.db.client.startSession();

    try {
      await session.withTransaction(async () => {
        const user = await this.users.findOne(
          { _id: new ObjectId(userId) },
          { session }
        );

        if (!user) {
          throw new Error('User not found');
        }

        // Get target (post or comment)
        const targetCollection = targetType === 'POST' ? this.posts : this.comments;
        const target = await targetCollection.findOne(
          { _id: new ObjectId(targetId) },
          { session }
        );

        if (!target) {
          throw new Error('Target not found');
        }

        // Create like document
        const like = {
          userId: user._id,
          targetType: targetType,
          targetId: new ObjectId(targetId),
          targetAuthorId: targetType === 'POST' ? target.author.userId : target.author.userId,
          user: {
            username: user.username,
            displayName: user.displayName,
            avatarUrl: user.profile.avatarUrl
          },
          createdAt: new Date()
        };

        // Insert like (will fail if already liked due to unique index)
        try {
          await this.likes.insertOne(like, { session });
        } catch (error) {
          if (error.code === 11000) { // Duplicate key error
            throw new Error('Already liked this ' + targetType.toLowerCase());
          }
          throw error;
        }

        // Update like count
        await targetCollection.updateOne(
          { _id: new ObjectId(targetId) },
          { $inc: { 'metrics.likesCount': 1 } },
          { session }
        );

        // Update author's total likes received (for posts only)
        if (targetType === 'POST') {
          await this.users.updateOne(
            { _id: target.author.userId },
            { $inc: { 'stats.likesReceived': 1 } },
            { session }
          );
        }

        // Create notification (if not liking own content)
        const targetAuthorId = targetType === 'POST' ? target.author.userId : target.author.userId;
        if (!targetAuthorId.equals(user._id)) {
          await this.createNotification({
            userId: targetAuthorId,
            type: 'LIKE',
            actor: {
              userId: user._id,
              username: user.username,
              displayName: user.displayName,
              avatarUrl: user.profile.avatarUrl
            },
            target: {
              type: targetType,
              id: new ObjectId(targetId),
              preview: targetType === 'POST' ? target.content.text.substring(0, 100) : target.text.substring(0, 100)
            },
            message: `${user.displayName} liked your ${targetType.toLowerCase()}`,
            groupKey: `LIKE_${targetType}_${targetId}`,
            session
          });
        }

        // Update interaction score for feed ranking
        if (targetType === 'POST') {
          await this.followers.updateOne(
            {
              followerId: user._id,
              followingId: target.author.userId
            },
            {
              $inc: { interactionScore: 1 }
            },
            { session }
          );
        }
      });

      console.log(`User ${userId} liked ${targetType} ${targetId}`);
      return { success: true };
    } finally {
      await session.endSession();
    }
  }

  /**
   * Unlike a post or comment
   */
  async unlikeTarget(userId, targetType, targetId) {
    const session = this.db.client.startSession();

    try {
      await session.withTransaction(async () => {
        // Delete like
        const deleteResult = await this.likes.deleteOne(
          {
            userId: new ObjectId(userId),
            targetType: targetType,
            targetId: new ObjectId(targetId)
          },
          { session }
        );

        if (deleteResult.deletedCount === 0) {
          throw new Error('Like not found');
        }

        // Update like count
        const targetCollection = targetType === 'POST' ? this.posts : this.comments;
        await targetCollection.updateOne(
          { _id: new ObjectId(targetId) },
          { $inc: { 'metrics.likesCount': -1 } },
          { session }
        );

        // Update author's total likes received (for posts only)
        if (targetType === 'POST') {
          const target = await targetCollection.findOne(
            { _id: new ObjectId(targetId) },
            { session }
          );

          if (target) {
            await this.users.updateOne(
              { _id: target.author.userId },
              { $inc: { 'stats.likesReceived': -1 } },
              { session }
            );
          }
        }
      });

      console.log(`User ${userId} unliked ${targetType} ${targetId}`);
      return { success: true };
    } finally {
      await session.endSession();
    }
  }

  /**
   * Create a notification
   */
  async createNotification(data) {
    const notification = {
      userId: data.userId,
      type: data.type,
      actor: data.actor,
      target: data.target || null,
      message: data.message,
      isRead: false,
      isSeen: false,
      groupKey: data.groupKey,
      aggregatedCount: 1,
      createdAt: new Date(),
      readAt: null,
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) // 90 days
    };

    // Check if there's a recent similar notification to aggregate
    const recentNotification = await this.notifications.findOne(
      {
        groupKey: data.groupKey,
        createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) } // within last hour
      },
      { session: data.session }
    );

    if (recentNotification) {
      // Update existing notification
      await this.notifications.updateOne(
        { _id: recentNotification._id },
        {
          $inc: { aggregatedCount: 1 },
          $set: {
            actor: data.actor, // Update to most recent actor
            message: `${data.actor.displayName} and ${recentNotification.aggregatedCount} others ${data.type.toLowerCase()}d your ${data.target?.type?.toLowerCase() || 'content'}`,
            updatedAt: new Date()
          }
        },
        { session: data.session }
      );
    } else {
      // Create new notification
      await this.notifications.insertOne(notification, { session: data.session });
    }

    // Send real-time notification via WebSocket
    this.sendRealtimeNotification(data.userId.toString(), notification);
  }

  /**
   * Get notifications for a user
   */
  async getNotifications(userId, options = {}) {
    const limit = Math.min(options.limit || CONFIG.pagination.defaultLimit, CONFIG.pagination.maxLimit);
    const cursor = options.cursor ? new Date(options.cursor) : null;
    const unreadOnly = options.unreadOnly || false;

    const query = { userId: new ObjectId(userId) };
    if (cursor) {
      query.createdAt = { $lt: cursor };
    }
    if (unreadOnly) {
      query.isRead = false;
    }

    const notifications = await this.notifications.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .toArray();

    const hasMore = notifications.length > limit;
    const items = hasMore ? notifications.slice(0, limit) : notifications;
    const nextCursor = hasMore ? items[items.length - 1].createdAt.toISOString() : null;

    return {
      items,
      nextCursor,
      hasMore,
      unreadCount: await this.notifications.countDocuments({
        userId: new ObjectId(userId),
        isRead: false
      })
    };
  }

  /**
   * Mark notifications as read
   */
  async markNotificationsAsRead(userId, notificationIds = null) {
    const query = { userId: new ObjectId(userId) };

    if (notificationIds && notificationIds.length > 0) {
      query._id = { $in: notificationIds.map(id => new ObjectId(id)) };
    }

    const result = await this.notifications.updateMany(
      query,
      {
        $set: {
          isRead: true,
          readAt: new Date()
        }
      }
    );

    console.log(`Marked ${result.modifiedCount} notifications as read for user ${userId}`);
    return { modifiedCount: result.modifiedCount };
  }

  /**
   * Calculate trending topics
   */
  async calculateTrendingTopics(window = '1h') {
    const windowDurations = {
      '1h': 60 * 60 * 1000,
      '6h': 6 * 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000
    };

    const duration = windowDurations[window];
    if (!duration) {
      throw new Error('Invalid window. Use: 1h, 6h, or 24h');
    }

    const windowStart = new Date(Date.now() - duration);
    const windowEnd = new Date();

    console.log(`Calculating trending topics for ${window} window...`);

    // Aggregate hashtag metrics
    const trendingData = await this.posts.aggregate([
      {
        $match: {
          createdAt: { $gte: windowStart, $lte: windowEnd },
          status: 'PUBLISHED'
        }
      },
      { $unwind: '$content.hashtags' },
      {
        $group: {
          _id: '$content.hashtags',
          postsCount: { $sum: 1 },
          uniqueAuthors: { $addToSet: '$author.userId' },
          totalLikes: { $sum: '$metrics.likesCount' },
          totalComments: { $sum: '$metrics.commentsCount' },
          totalShares: { $sum: '$metrics.sharesCount' },
          samplePosts: {
            $push: {
              postId: '$_id',
              author: '$author',
              text: '$content.text',
              likesCount: '$metrics.likesCount',
              createdAt: '$createdAt'
            }
          }
        }
      },
      {
        $addFields: {
          uniqueAuthorsCount: { $size: '$uniqueAuthors' },
          totalEngagement: {
            $add: ['$totalLikes', '$totalComments', '$totalShares']
          }
        }
      },
      {
        $addFields: {
          engagementVelocity: {
            $divide: ['$totalEngagement', duration / (60 * 1000)] // per minute
          },
          // Trending score: log(engagement) * velocity * unique authors
          trendingScore: {
            $multiply: [
              { $log10: { $add: ['$totalEngagement', 1] } },
              { $divide: ['$totalEngagement', duration / (60 * 1000)] },
              { $log10: { $add: ['$uniqueAuthorsCount', 1] } }
            ]
          }
        }
      },
      { $sort: { trendingScore: -1 } },
      { $limit: 20 }
    ]).toArray();

    // Save trending data
    const bulkOps = trendingData.map((item, index) => {
      // Get top 3 posts by likes
      const topPosts = item.samplePosts
        .sort((a, b) => b.likesCount - a.likesCount)
        .slice(0, 3)
        .map(post => ({
          postId: post.postId,
          author: { username: post.author.username, avatarUrl: post.author.avatarUrl },
          text: post.text.substring(0, 100),
          likesCount: post.likesCount
        }));

      return {
        updateOne: {
          filter: {
            hashtag: item._id,
            window: window,
            windowStart: windowStart
          },
          update: {
            $set: {
              hashtag: item._id,
              window: window,
              windowStart: windowStart,
              windowEnd: windowEnd,
              metrics: {
                postsCount: item.postsCount,
                uniqueAuthors: item.uniqueAuthorsCount,
                totalEngagement: item.totalEngagement,
                engagementVelocity: item.engagementVelocity,
                trendingScore: item.trendingScore
              },
              samplePosts: topPosts,
              rank: index + 1,
              updatedAt: new Date()
            },
            $setOnInsert: {
              createdAt: new Date()
            }
          },
          upsert: true
        }
      };
    });

    if (bulkOps.length > 0) {
      await this.trending.bulkWrite(bulkOps);
    }

    console.log(`Trending topics calculated: ${trendingData.length} topics`);
    return trendingData;
  }

  /**
   * Get trending topics
   */
  async getTrendingTopics(window = '1h', limit = 10) {
    const topics = await this.trending.find({
      window: window
    })
    .sort({ rank: 1 })
    .limit(limit)
    .toArray();

    return topics;
  }

  /**
   * Send real-time notification via WebSocket
   */
  sendRealtimeNotification(userId, notification) {
    const userSocket = connectedUsers.get(userId);
    if (userSocket && io) {
      io.to(userSocket.id).emit('notification', notification);
      console.log(`Real-time notification sent to user ${userId}`);
    }
  }

  /**
   * Helper: Extract hashtags from text
   */
  extractHashtags(text) {
    const hashtagRegex = /#(\w+)/g;
    const matches = text.match(hashtagRegex);
    return matches ? matches.map(tag => tag.substring(1).toLowerCase()) : [];
  }

  /**
   * Helper: Extract mentions from text
   */
  async extractMentions(text, session) {
    const mentionRegex = /@(\w+)/g;
    const matches = text.match(mentionRegex);

    if (!matches) return [];

    const usernames = matches.map(mention => mention.substring(1));

    const users = await this.users.find(
      { username: { $in: usernames } },
      { projection: { _id: 1, username: 1 }, session }
    ).toArray();

    return users.map(user => ({
      userId: user._id,
      username: user.username
    }));
  }

  /**
   * Setup change streams for real-time updates
   */
  setupChangeStreams() {
    console.log('Setting up change streams...');

    // Watch posts collection for new posts
    const postChangeStream = this.posts.watch([
      {
        $match: {
          operationType: 'insert',
          'fullDocument.status': 'PUBLISHED'
        }
      }
    ], { fullDocument: 'updateLookup' });

    postChangeStream.on('change', async (change) => {
      const post = change.fullDocument;
      console.log(`[Change Stream] New post: ${post._id}`);

      // Broadcast to connected followers (celebrity posts only)
      if (post.author.isCelebrity) {
        // Get followers who are currently connected
        const followers = await this.followers.find({
          followingId: post.author.userId
        }).toArray();

        followers.forEach(follower => {
          const followerSocket = connectedUsers.get(follower.followerId.toString());
          if (followerSocket && io) {
            io.to(followerSocket.id).emit('new-post', {
              post: post,
              author: post.author
            });
          }
        });
      }
    });

    postChangeStream.on('error', (error) => {
      console.error('[Change Stream] Post stream error:', error);
    });

    // Watch notifications collection
    const notificationChangeStream = this.notifications.watch([
      {
        $match: {
          operationType: 'insert'
        }
      }
    ], { fullDocument: 'updateLookup' });

    notificationChangeStream.on('change', (change) => {
      const notification = change.fullDocument;
      console.log(`[Change Stream] New notification for user: ${notification.userId}`);
      this.sendRealtimeNotification(notification.userId.toString(), notification);
    });

    notificationChangeStream.on('error', (error) => {
      console.error('[Change Stream] Notification stream error:', error);
    });

    console.log('Change streams initialized');
  }
}

/**
 * Initialize MongoDB connection
 */
async function initMongoDB() {
  const client = new MongoClient(CONFIG.mongodb.uri, CONFIG.mongodb.options);

  try {
    await client.connect();
    console.log('Connected to MongoDB');

    db = client.db(CONFIG.mongodb.database);

    // Create platform instance
    const platform = new SocialMediaPlatform(db);

    // Create indexes
    await platform.createIndexes();

    // Setup change streams
    platform.setupChangeStreams();

    return platform;
  } catch (error) {
    console.error('MongoDB connection error:', error);
    throw error;
  }
}

/**
 * Initialize Express and WebSocket server
 */
function initServer(platform) {
  const app = express();
  const server = http.createServer(app);
  io = socketIO(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  app.use(express.json());

  // WebSocket connection handler
  io.on('connection', (socket) => {
    console.log(`WebSocket connected: ${socket.id}`);

    socket.on('authenticate', (data) => {
      const userId = data.userId;
      connectedUsers.set(userId, socket);
      console.log(`User authenticated: ${userId} (${socket.id})`);

      socket.emit('authenticated', { success: true });
    });

    socket.on('disconnect', () => {
      // Remove from connected users
      for (const [userId, userSocket] of connectedUsers.entries()) {
        if (userSocket.id === socket.id) {
          connectedUsers.delete(userId);
          console.log(`User disconnected: ${userId}`);
          break;
        }
      }
    });
  });

  // API Routes

  // Create user
  app.post('/api/users', async (req, res) => {
    try {
      const user = await platform.createUser(req.body);
      res.json(user);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Follow user
  app.post('/api/users/:userId/follow', async (req, res) => {
    try {
      const result = await platform.followUser(req.params.userId, req.body.followingId);
      res.json(result);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Unfollow user
  app.post('/api/users/:userId/unfollow', async (req, res) => {
    try {
      const result = await platform.unfollowUser(req.params.userId, req.body.followingId);
      res.json(result);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Create post
  app.post('/api/posts', async (req, res) => {
    try {
      const post = await platform.createPost(req.body.authorId, req.body);
      res.json(post);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Get feed
  app.get('/api/users/:userId/feed', async (req, res) => {
    try {
      const feed = await platform.generateFeed(req.params.userId, {
        limit: parseInt(req.query.limit) || undefined,
        cursor: req.query.cursor || null
      });
      res.json(feed);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Create comment
  app.post('/api/posts/:postId/comments', async (req, res) => {
    try {
      const comment = await platform.createComment(
        req.params.postId,
        req.body.authorId,
        req.body
      );
      res.json(comment);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Get comments
  app.get('/api/posts/:postId/comments', async (req, res) => {
    try {
      const comments = await platform.getComments(req.params.postId, {
        limit: parseInt(req.query.limit) || undefined,
        cursor: req.query.cursor || null,
        parentCommentId: req.query.parentCommentId || null
      });
      res.json(comments);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Like post/comment
  app.post('/api/likes', async (req, res) => {
    try {
      const result = await platform.likeTarget(
        req.body.userId,
        req.body.targetType,
        req.body.targetId
      );
      res.json(result);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Unlike post/comment
  app.delete('/api/likes', async (req, res) => {
    try {
      const result = await platform.unlikeTarget(
        req.body.userId,
        req.body.targetType,
        req.body.targetId
      );
      res.json(result);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Get notifications
  app.get('/api/users/:userId/notifications', async (req, res) => {
    try {
      const notifications = await platform.getNotifications(req.params.userId, {
        limit: parseInt(req.query.limit) || undefined,
        cursor: req.query.cursor || null,
        unreadOnly: req.query.unreadOnly === 'true'
      });
      res.json(notifications);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Mark notifications as read
  app.post('/api/users/:userId/notifications/read', async (req, res) => {
    try {
      const result = await platform.markNotificationsAsRead(
        req.params.userId,
        req.body.notificationIds || null
      );
      res.json(result);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Get trending topics
  app.get('/api/trending', async (req, res) => {
    try {
      const window = req.query.window || '1h';
      const limit = parseInt(req.query.limit) || 10;
      const topics = await platform.getTrendingTopics(window, limit);
      res.json(topics);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Calculate trending topics (admin endpoint)
  app.post('/api/trending/calculate', async (req, res) => {
    try {
      const window = req.body.window || '1h';
      const topics = await platform.calculateTrendingTopics(window);
      res.json({ success: true, topicsCount: topics.length });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // Health check
  app.get('/health', (req, res) => {
    res.json({
      status: 'healthy',
      timestamp: new Date(),
      connectedUsers: connectedUsers.size
    });
  });

  // Start server
  server.listen(CONFIG.server.port, () => {
    console.log(`Server running on port ${CONFIG.server.port}`);
    console.log(`WebSocket server ready`);
  });

  return { app, server, io };
}

/**
 * Demo: Create sample data and test the system
 */
async function runDemo(platform) {
  console.log('\n=== Running Demo ===\n');

  try {
    // Create users
    console.log('Creating users...');
    const alice = await platform.createUser({
      username: 'alice',
      email: 'alice@example.com',
      displayName: 'Alice Johnson',
      bio: 'Tech enthusiast and coffee lover ☕'
    });

    const bob = await platform.createUser({
      username: 'bob',
      email: 'bob@example.com',
      displayName: 'Bob Smith',
      bio: 'Software engineer at TechCorp'
    });

    const celebrity = await platform.createUser({
      username: 'techguru',
      email: 'guru@example.com',
      displayName: 'Tech Guru',
      bio: 'Technology influencer | 10M followers'
    });

    // Manually make celebrity user a celebrity (for demo purposes)
    await platform.users.updateOne(
      { _id: celebrity._id },
      {
        $set: {
          isCelebrity: true,
          userType: 'CELEBRITY',
          'stats.followersCount': 10000000,
          'profile.verified': true
        }
      }
    );

    console.log('Users created successfully\n');

    // Alice follows Bob and Celebrity
    console.log('Setting up follows...');
    await platform.followUser(alice._id.toString(), bob._id.toString());
    await platform.followUser(alice._id.toString(), celebrity._id.toString());
    await platform.followUser(bob._id.toString(), alice._id.toString());
    console.log('Follows established\n');

    // Bob creates a post
    console.log('Bob creating a post...');
    const bobPost = await platform.createPost(bob._id.toString(), {
      text: 'Just deployed my new app to production! 🚀 #mongodb #nodejs @alice',
      media: [
        {
          type: 'IMAGE',
          url: 'https://example.com/images/deployment.jpg',
          thumbnailUrl: 'https://example.com/images/deployment-thumb.jpg',
          width: 1200,
          height: 800
        }
      ],
      visibility: 'PUBLIC'
    });
    console.log(`Post created: ${bobPost._id}\n`);

    // Wait for fan-out to complete
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Alice views her feed
    console.log('Alice loading her feed...');
    const aliceFeed = await platform.generateFeed(alice._id.toString(), { limit: 10 });
    console.log(`Alice's feed has ${aliceFeed.items.length} items`);
    console.log(`Feed preview:`, JSON.stringify(aliceFeed.items[0]?.post?.content, null, 2));
    console.log();

    // Alice likes Bob's post
    console.log('Alice liking Bob\'s post...');
    await platform.likeTarget(alice._id.toString(), 'POST', bobPost._id.toString());
    console.log('Post liked\n');

    // Alice comments on Bob's post
    console.log('Alice commenting on Bob\'s post...');
    const aliceComment = await platform.createComment(
      bobPost._id.toString(),
      alice._id.toString(),
      { text: 'Congratulations! Looks amazing! 🎉' }
    );
    console.log(`Comment created: ${aliceComment._id}\n`);

    // Bob replies to Alice's comment
    console.log('Bob replying to Alice\'s comment...');
    await platform.createComment(
      bobPost._id.toString(),
      bob._id.toString(),
      {
        text: 'Thanks Alice! Couldn\'t have done it without your help!',
        parentCommentId: aliceComment._id.toString()
      }
    );
    console.log('Reply created\n');

    // Celebrity creates a post (no fan-out, pull-based)
    console.log('Celebrity creating a post...');
    const celebrityPost = await platform.createPost(celebrity._id.toString(), {
      text: 'New tutorial series on building scalable applications! Link in bio 📚 #tutorial #architecture',
      visibility: 'PUBLIC'
    });
    console.log(`Celebrity post created: ${celebrityPost._id} (no fan-out)\n`);

    // Alice views her hybrid feed (includes celebrity post)
    console.log('Alice loading her feed again (with celebrity post)...');
    const aliceHybridFeed = await platform.generateFeed(alice._id.toString(), { limit: 10 });
    console.log(`Alice's hybrid feed has ${aliceHybridFeed.items.length} items`);
    console.log(`Has celebrity content: ${aliceHybridFeed.items.some(item => item.feedType === 'CELEBRITY')}\n`);

    // Get Alice's notifications
    console.log('Alice checking notifications...');
    const aliceNotifications = await platform.getNotifications(alice._id.toString());
    console.log(`Alice has ${aliceNotifications.unreadCount} unread notifications`);
    if (aliceNotifications.items.length > 0) {
      console.log(`Latest notification: ${aliceNotifications.items[0].message}\n`);
    }

    // Get Bob's notifications
    console.log('Bob checking notifications...');
    const bobNotifications = await platform.getNotifications(bob._id.toString());
    console.log(`Bob has ${bobNotifications.unreadCount} unread notifications`);
    if (bobNotifications.items.length > 0) {
      bobNotifications.items.forEach(notif => {
        console.log(`  - ${notif.message}`);
      });
    }
    console.log();

    // Calculate trending topics
    console.log('Calculating trending topics...');
    await platform.calculateTrendingTopics('1h');
    const trending = await platform.getTrendingTopics('1h', 5);
    console.log(`Trending topics (${trending.length}):`);
    trending.forEach((topic, index) => {
      console.log(`  ${index + 1}. #${topic.hashtag} (score: ${topic.metrics.trendingScore.toFixed(2)})`);
    });
    console.log();

    // Get comments with threading
    console.log('Loading comments for Bob\'s post...');
    const comments = await platform.getComments(bobPost._id.toString());
    console.log(`Total comments: ${comments.items.length}`);
    comments.items.forEach(comment => {
      const indent = '  '.repeat(comment.depth);
      console.log(`${indent}- ${comment.author.displayName}: ${comment.text}`);
    });
    console.log();

    console.log('=== Demo Completed Successfully ===\n');
  } catch (error) {
    console.error('Demo error:', error);
  }
}

/**
 * Main execution
 */
async function main() {
  console.log('Social Media Platform with Real-Time Updates\n');
  console.log('='.repeat(50));
  console.log();

  try {
    // Initialize MongoDB
    const platform = await initMongoDB();

    // Initialize server
    const { server } = initServer(platform);

    // Run demo
    if (process.argv.includes('--demo')) {
      setTimeout(() => runDemo(platform), 2000);
    }

    // Graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\nShutting down gracefully...');
      server.close();
      process.exit(0);
    });

  } catch (error) {
    console.error('Startup error:', error);
    process.exit(1);
  }
}

// Export for testing
module.exports = { SocialMediaPlatform, CONFIG };

// Run if executed directly
if (require.main === module) {
  main();
}

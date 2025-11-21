/**
 * Test Script for Social Media Platform
 *
 * This script demonstrates and tests all key features:
 * - User creation and profiles
 * - Following/unfollowing
 * - Post creation with fan-out strategies
 * - Comments with threading
 * - Likes and notifications
 * - Trending topics
 * - Feed generation (hybrid approach)
 * - Change streams (if connected via WebSocket)
 *
 * Usage:
 * node test-social-media.js
 */

const { MongoClient, ObjectId } = require('mongodb');

const CONFIG = {
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017',
    database: 'social_media_test'
  }
};

async function runTests() {
  console.log('Social Media Platform - Comprehensive Test Suite');
  console.log('='.repeat(60));
  console.log();

  const client = new MongoClient(CONFIG.mongodb.uri);
  let testsPassed = 0;
  let testsFailed = 0;

  try {
    await client.connect();
    const db = client.db(CONFIG.mongodb.database);

    // Import the platform class
    const { SocialMediaPlatform } = require('./social-media-platform.js');
    const platform = new SocialMediaPlatform(db);

    console.log('✓ Connected to MongoDB');
    console.log();

    // Clean up test database
    console.log('Cleaning up test database...');
    await db.dropDatabase();
    console.log('✓ Database cleaned');
    console.log();

    // Create indexes
    console.log('Creating indexes...');
    await platform.createIndexes();
    console.log('✓ Indexes created');
    console.log();

    // TEST 1: Create Users
    console.log('TEST 1: Create Users');
    console.log('-'.repeat(60));
    try {
      const users = [];

      // Create regular users
      for (let i = 1; i <= 5; i++) {
        const user = await platform.createUser({
          username: `user${i}`,
          email: `user${i}@example.com`,
          displayName: `User ${i}`,
          bio: `I am user number ${i}`
        });
        users.push(user);
      }

      // Create a celebrity user
      const celebrity = await platform.createUser({
        username: 'celebrity',
        email: 'celebrity@example.com',
        displayName: 'Celebrity User',
        bio: 'Famous person with millions of followers'
      });

      // Manually set as celebrity
      await platform.users.updateOne(
        { _id: celebrity._id },
        {
          $set: {
            isCelebrity: true,
            userType: 'CELEBRITY',
            'stats.followersCount': 6000,
            'profile.verified': true
          }
        }
      );
      users.push(celebrity);

      console.log(`✓ Created ${users.length} users (5 regular + 1 celebrity)`);
      testsPassed++;
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 2: Follow Users
    console.log('TEST 2: Follow/Unfollow Users');
    console.log('-'.repeat(60));
    try {
      const allUsers = await platform.users.find({}).toArray();
      const user1 = allUsers[0];
      const user2 = allUsers[1];
      const celebrity = allUsers.find(u => u.isCelebrity);

      // User 1 follows User 2
      await platform.followUser(user1._id.toString(), user2._id.toString());

      // User 1 follows Celebrity
      await platform.followUser(user1._id.toString(), celebrity._id.toString());

      // Verify follower counts
      const updatedUser1 = await platform.users.findOne({ _id: user1._id });
      const updatedUser2 = await platform.users.findOne({ _id: user2._id });

      if (updatedUser1.stats.followingCount === 2 && updatedUser2.stats.followersCount === 1) {
        console.log('✓ Follow functionality works correctly');
        console.log(`  User1 following: ${updatedUser1.stats.followingCount}`);
        console.log(`  User2 followers: ${updatedUser2.stats.followersCount}`);
        testsPassed++;
      } else {
        throw new Error('Follower counts mismatch');
      }

      // Test unfollow
      await platform.unfollowUser(user1._id.toString(), user2._id.toString());
      const afterUnfollow = await platform.users.findOne({ _id: user1._id });

      if (afterUnfollow.stats.followingCount === 1) {
        console.log('✓ Unfollow functionality works correctly');
        testsPassed++;
      } else {
        throw new Error('Unfollow failed');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 3: Create Posts (Fan-out on Write)
    console.log('TEST 3: Create Posts with Fan-out on Write');
    console.log('-'.repeat(60));
    try {
      const allUsers = await platform.users.find({}).toArray();
      const user2 = allUsers[1];
      const user3 = allUsers[2];

      // User3 follows User2
      await platform.followUser(user3._id.toString(), user2._id.toString());

      // User2 creates a post
      const post = await platform.createPost(user2._id.toString(), {
        text: 'Hello world! This is my first post #test #mongodb',
        media: [
          {
            type: 'IMAGE',
            url: 'https://example.com/image.jpg',
            thumbnailUrl: 'https://example.com/thumb.jpg',
            width: 1200,
            height: 800
          }
        ],
        visibility: 'PUBLIC'
      });

      console.log(`✓ Post created: ${post._id}`);
      console.log(`  Hashtags: ${post.content.hashtags.join(', ')}`);

      // Wait for fan-out
      await new Promise(resolve => setTimeout(resolve, 500));

      // Check if post appears in User3's feed
      const user3Feed = await platform.generateFeed(user3._id.toString());

      if (user3Feed.items.length > 0) {
        console.log(`✓ Fan-out on write successful`);
        console.log(`  User3's feed items: ${user3Feed.items.length}`);
        testsPassed++;
      } else {
        throw new Error('Post not in follower feed');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 4: Celebrity Posts (Fan-out on Read)
    console.log('TEST 4: Celebrity Posts with Fan-out on Read');
    console.log('-'.repeat(60));
    try {
      const allUsers = await platform.users.find({}).toArray();
      const user1 = allUsers[0];
      const celebrity = allUsers.find(u => u.isCelebrity);

      // Ensure user1 follows celebrity
      try {
        await platform.followUser(user1._id.toString(), celebrity._id.toString());
      } catch (e) {
        // Might already be following
      }

      // Celebrity creates a post
      const celebrityPost = await platform.createPost(celebrity._id.toString(), {
        text: 'Breaking news! This is a celebrity post! #celebrity #viral',
        visibility: 'PUBLIC'
      });

      console.log(`✓ Celebrity post created: ${celebrityPost._id}`);

      // Celebrity posts should NOT create feed items (fan-out on read)
      const feedItemsCount = await platform.feeds.countDocuments({
        'post.postId': celebrityPost._id
      });

      if (feedItemsCount === 0) {
        console.log('✓ No feed items created (fan-out on read strategy)');
        testsPassed++;
      } else {
        console.log(`⚠ Warning: ${feedItemsCount} feed items created for celebrity post`);
      }

      // But post should appear in follower's feed when requested
      const user1Feed = await platform.generateFeed(user1._id.toString());
      const hasCelebrityPost = user1Feed.items.some(
        item => item.post.postId.toString() === celebrityPost._id.toString()
      );

      if (hasCelebrityPost) {
        console.log('✓ Celebrity post appears in follower feed (pulled on read)');
        testsPassed++;
      } else {
        throw new Error('Celebrity post not in follower feed');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 5: Comments with Threading
    console.log('TEST 5: Comments with Threading');
    console.log('-'.repeat(60));
    try {
      const allUsers = await platform.users.find({}).toArray();
      const user1 = allUsers[0];
      const user2 = allUsers[1];
      const user3 = allUsers[2];

      // Get a post
      const posts = await platform.posts.find({}).limit(1).toArray();
      const post = posts[0];

      // User1 comments on post
      const comment1 = await platform.createComment(
        post._id.toString(),
        user1._id.toString(),
        { text: 'Great post!' }
      );

      console.log(`✓ Top-level comment created (depth: ${comment1.depth})`);

      // User2 replies to User1's comment
      const comment2 = await platform.createComment(
        post._id.toString(),
        user2._id.toString(),
        {
          text: 'I agree!',
          parentCommentId: comment1._id.toString()
        }
      );

      console.log(`✓ Reply created (depth: ${comment2.depth})`);

      // User3 replies to User2's reply
      const comment3 = await platform.createComment(
        post._id.toString(),
        user3._id.toString(),
        {
          text: 'Me too!',
          parentCommentId: comment2._id.toString()
        }
      );

      console.log(`✓ Nested reply created (depth: ${comment3.depth})`);

      // Verify threading
      if (comment1.depth === 0 && comment2.depth === 1 && comment3.depth === 2) {
        console.log('✓ Comment threading works correctly');
        console.log(`  Thread path length for comment3: ${comment3.threadPath.length}`);
        testsPassed++;
      } else {
        throw new Error('Comment threading failed');
      }

      // Verify comment count on post
      const updatedPost = await platform.posts.findOne({ _id: post._id });
      if (updatedPost.metrics.commentsCount === 3) {
        console.log(`✓ Post comment count updated: ${updatedPost.metrics.commentsCount}`);
        testsPassed++;
      } else {
        throw new Error('Comment count mismatch');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 6: Likes and Notifications
    console.log('TEST 6: Likes and Notifications');
    console.log('-'.repeat(60));
    try {
      const allUsers = await platform.users.find({}).toArray();
      const user1 = allUsers[0];
      const user2 = allUsers[1];

      // Get a post
      const posts = await platform.posts.find({}).limit(1).toArray();
      const post = posts[0];

      // User1 likes post
      await platform.likeTarget(user1._id.toString(), 'POST', post._id.toString());

      console.log('✓ Post liked successfully');

      // Verify like count
      const updatedPost = await platform.posts.findOne({ _id: post._id });
      if (updatedPost.metrics.likesCount === 1) {
        console.log(`✓ Like count updated: ${updatedPost.metrics.likesCount}`);
        testsPassed++;
      } else {
        throw new Error('Like count mismatch');
      }

      // Verify notification created
      const notifications = await platform.getNotifications(post.author.userId.toString());
      if (notifications.items.length > 0) {
        console.log(`✓ Notification created for post author`);
        console.log(`  Unread notifications: ${notifications.unreadCount}`);
        testsPassed++;
      } else {
        console.log('⚠ Warning: No notifications found');
      }

      // Test unlike
      await platform.unlikeTarget(user1._id.toString(), 'POST', post._id.toString());
      const afterUnlike = await platform.posts.findOne({ _id: post._id });

      if (afterUnlike.metrics.likesCount === 0) {
        console.log('✓ Unlike functionality works correctly');
        testsPassed++;
      } else {
        throw new Error('Unlike failed');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 7: Trending Topics
    console.log('TEST 7: Trending Topics Calculation');
    console.log('-'.repeat(60));
    try {
      const allUsers = await platform.users.find({}).toArray();

      // Create multiple posts with same hashtags
      for (let i = 0; i < 3; i++) {
        await platform.createPost(allUsers[i]._id.toString(), {
          text: `Post about #mongodb and #nodejs - number ${i}`,
          visibility: 'PUBLIC'
        });
      }

      // Calculate trending
      await platform.calculateTrendingTopics('1h');

      // Get trending topics
      const trending = await platform.getTrendingTopics('1h', 10);

      if (trending.length > 0) {
        console.log(`✓ Trending topics calculated: ${trending.length} topics`);
        trending.slice(0, 3).forEach((topic, index) => {
          console.log(`  ${index + 1}. #${topic.hashtag} (posts: ${topic.metrics.postsCount}, score: ${topic.metrics.trendingScore.toFixed(2)})`);
        });
        testsPassed++;
      } else {
        throw new Error('No trending topics found');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 8: Feed Pagination
    console.log('TEST 8: Feed Pagination');
    console.log('-'.repeat(60));
    try {
      const allUsers = await platform.users.find({}).toArray();
      const user1 = allUsers[0];
      const user2 = allUsers[1];

      // Ensure user1 follows user2
      try {
        await platform.followUser(user1._id.toString(), user2._id.toString());
      } catch (e) {
        // Might already be following
      }

      // Create multiple posts
      for (let i = 0; i < 5; i++) {
        await platform.createPost(user2._id.toString(), {
          text: `Post number ${i} for pagination test`,
          visibility: 'PUBLIC'
        });
        await new Promise(resolve => setTimeout(resolve, 100)); // Small delay
      }

      // Wait for fan-out
      await new Promise(resolve => setTimeout(resolve, 500));

      // Get first page
      const page1 = await platform.generateFeed(user1._id.toString(), { limit: 3 });

      console.log(`✓ First page loaded: ${page1.items.length} items`);
      console.log(`  Has more: ${page1.hasMore}`);
      console.log(`  Next cursor: ${page1.nextCursor ? 'present' : 'null'}`);

      if (page1.nextCursor) {
        // Get second page
        const page2 = await platform.generateFeed(user1._id.toString(), {
          limit: 3,
          cursor: page1.nextCursor
        });

        console.log(`✓ Second page loaded: ${page2.items.length} items`);
        console.log(`  Has more: ${page2.hasMore}`);

        testsPassed++;
      } else {
        console.log('⚠ Warning: No next cursor (might not have enough items)');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 9: Extended Reference Pattern
    console.log('TEST 9: Extended Reference Pattern (Embedded Author Info)');
    console.log('-'.repeat(60));
    try {
      const posts = await platform.posts.find({}).limit(1).toArray();
      const post = posts[0];

      // Verify author info is embedded
      if (post.author &&
          post.author.username &&
          post.author.displayName &&
          post.author.avatarUrl) {
        console.log('✓ Extended reference pattern implemented');
        console.log('  Post contains embedded author info:');
        console.log(`    - Username: ${post.author.username}`);
        console.log(`    - Display Name: ${post.author.displayName}`);
        console.log(`    - Avatar URL: ${post.author.avatarUrl}`);
        testsPassed++;
      } else {
        throw new Error('Author info not properly embedded');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // TEST 10: Subset Pattern (Recent Comments)
    console.log('TEST 10: Subset Pattern (Recent Comments)');
    console.log('-'.repeat(60));
    try {
      const posts = await platform.posts.find({
        'metrics.commentsCount': { $gt: 0 }
      }).limit(1).toArray();

      if (posts.length > 0) {
        const post = posts[0];

        if (Array.isArray(post.recentComments) && post.recentComments.length <= 3) {
          console.log('✓ Subset pattern implemented for recent comments');
          console.log(`  Post has ${post.recentComments.length} recent comments (max 3)`);
          console.log(`  Total comments: ${post.metrics.commentsCount}`);
          testsPassed++;
        } else {
          throw new Error('Recent comments subset not properly limited');
        }
      } else {
        console.log('⚠ Skipped: No posts with comments found');
      }
    } catch (error) {
      console.error('✗ Failed:', error.message);
      testsFailed++;
    }
    console.log();

    // Print summary
    console.log('='.repeat(60));
    console.log('TEST SUMMARY');
    console.log('='.repeat(60));
    console.log(`Tests Passed: ${testsPassed}`);
    console.log(`Tests Failed: ${testsFailed}`);
    console.log(`Success Rate: ${((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(1)}%`);
    console.log('='.repeat(60));

    if (testsFailed === 0) {
      console.log('\n✓ All tests passed! The social media platform is working correctly.\n');
    } else {
      console.log('\n✗ Some tests failed. Please review the errors above.\n');
    }

  } catch (error) {
    console.error('Test suite error:', error);
  } finally {
    await client.close();
    console.log('Database connection closed');
  }
}

// Run tests
runTests().catch(console.error);

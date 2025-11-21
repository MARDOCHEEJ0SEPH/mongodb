/**
 * E-commerce Recommendation Engine
 *
 * A production-ready recommendation system demonstrating:
 * - Attribute Pattern for flexible product schemas
 * - Polymorphic Pattern for different product types
 * - Computed Pattern for pre-calculated recommendations
 * - Graph queries using $graphLookup
 * - Text search with weighted fields
 * - Aggregation for analytics
 * - Change streams for real-time updates
 * - Multi-document transactions for orders
 */

const { MongoClient, ObjectId, Decimal128 } = require('mongodb');

// Configuration
const CONFIG = {
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017',
  dbName: 'ecommerce',
  collections: {
    products: 'products',
    users: 'users',
    userBehavior: 'user_behavior',
    orders: 'orders',
    reviews: 'reviews',
    recommendations: 'recommendations',
    inventory: 'inventory',
    productGraph: 'product_graph',
    abTests: 'ab_tests'
  },
  recommendation: {
    cacheTTL: 24 * 60 * 60 * 1000, // 24 hours
    maxCandidates: 500,
    finalCount: 20
  }
};

class EcommerceRecommendationEngine {
  constructor() {
    this.client = null;
    this.db = null;
    this.collections = {};
    this.changeStreams = [];
  }

  /**
   * Initialize MongoDB connection and collections
   */
  async initialize() {
    console.log('Initializing E-commerce Recommendation Engine...');

    this.client = new MongoClient(CONFIG.mongoUri);
    await this.client.connect();
    console.log('Connected to MongoDB');

    this.db = this.client.db(CONFIG.dbName);

    // Initialize collections
    for (const [key, name] of Object.entries(CONFIG.collections)) {
      this.collections[key] = this.db.collection(name);
    }

    // Create indexes
    await this.createIndexes();

    // Initialize sample data
    await this.initializeSampleData();

    console.log('Initialization complete!');
  }

  /**
   * Create all necessary indexes for optimal performance
   */
  async createIndexes() {
    console.log('Creating indexes...');

    // Products indexes
    await this.collections.products.createIndex({ productId: 1 }, { unique: true });
    await this.collections.products.createIndex({ sku: 1 }, { unique: true });
    await this.collections.products.createIndex({ category: 1, subcategory: 1, status: 1 });
    await this.collections.products.createIndex({ brand: 1, status: 1 });
    await this.collections.products.createIndex({ 'pricing.currentPrice': 1, status: 1 });
    await this.collections.products.createIndex({ tags: 1 });
    await this.collections.products.createIndex({ status: 1, 'ratings.average': -1 });
    await this.collections.products.createIndex({ status: 1, 'salesMetrics.totalSold': -1 });
    await this.collections.products.createIndex({ 'attributes.name': 1, 'attributes.value': 1 });

    // Text search index with weights
    await this.collections.products.createIndex({
      name: 'text',
      description: 'text',
      'attributes.value': 'text',
      tags: 'text',
      searchKeywords: 'text'
    }, {
      weights: {
        name: 10,
        tags: 5,
        searchKeywords: 5,
        'attributes.value': 3,
        description: 1
      },
      name: 'product_text_search'
    });

    // Users indexes
    await this.collections.users.createIndex({ userId: 1 }, { unique: true });
    await this.collections.users.createIndex({ email: 1 }, { unique: true });

    // User behavior indexes
    await this.collections.userBehavior.createIndex({ userId: 1, timestamp: -1 });
    await this.collections.userBehavior.createIndex({ productId: 1, eventType: 1, timestamp: -1 });
    await this.collections.userBehavior.createIndex({ eventType: 1, date: -1 });
    await this.collections.userBehavior.createIndex({ sessionId: 1, timestamp: 1 });

    // Orders indexes
    await this.collections.orders.createIndex({ orderId: 1 }, { unique: true });
    await this.collections.orders.createIndex({ userId: 1, createdAt: -1 });
    await this.collections.orders.createIndex({ status: 1, createdAt: -1 });

    // Reviews indexes
    await this.collections.reviews.createIndex({ productId: 1, status: 1, createdAt: -1 });
    await this.collections.reviews.createIndex({ userId: 1, createdAt: -1 });

    // Recommendations indexes
    await this.collections.recommendations.createIndex({ userId: 1 }, { unique: true });
    await this.collections.recommendations.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0 }
    );

    // Product graph indexes
    await this.collections.productGraph.createIndex({ productId: 1 }, { unique: true });
    await this.collections.productGraph.createIndex({ 'relationships.relatedProductId': 1 });

    // Inventory indexes
    await this.collections.inventory.createIndex({ productId: 1 }, { unique: true });
    await this.collections.inventory.createIndex({ quantity: 1, lowStockThreshold: 1 });

    console.log('Indexes created successfully');
  }

  /**
   * Initialize sample data for demonstration
   */
  async initializeSampleData() {
    console.log('Initializing sample data...');

    // Check if data already exists
    const productCount = await this.collections.products.countDocuments();
    if (productCount > 0) {
      console.log('Sample data already exists, skipping initialization');
      return;
    }

    // Create sample products
    const products = this.generateSampleProducts();
    await this.collections.products.insertMany(products);

    // Create sample users
    const users = this.generateSampleUsers();
    await this.collections.users.insertMany(users);

    // Create sample user behavior
    const behaviors = this.generateSampleBehavior(users, products);
    await this.collections.userBehavior.insertMany(behaviors);

    // Create product graph relationships
    await this.buildProductGraph(products);

    // Initialize inventory
    await this.initializeInventory(products);

    // Create sample reviews
    const reviews = this.generateSampleReviews(users, products);
    await this.collections.reviews.insertMany(reviews);

    // Create A/B test configuration
    await this.createABTest();

    console.log('Sample data initialized successfully');
  }

  /**
   * Generate sample products with varying attributes (Attribute Pattern)
   */
  generateSampleProducts() {
    const products = [];

    // Electronics - Laptops
    const laptops = [
      {
        name: 'Dell XPS 15',
        brand: 'Dell',
        price: 1399.99,
        attributes: [
          { name: 'processor', value: 'Intel Core i7-13700H', searchable: true },
          { name: 'ram', value: '16GB DDR5', searchable: true },
          { name: 'storage', value: '512GB SSD', searchable: true },
          { name: 'screen_size', value: '15.6 inches', searchable: true },
          { name: 'graphics', value: 'NVIDIA RTX 4050', searchable: true }
        ],
        tags: ['laptop', 'gaming', 'professional', 'portable']
      },
      {
        name: 'MacBook Pro 16',
        brand: 'Apple',
        price: 2499.99,
        attributes: [
          { name: 'processor', value: 'M3 Pro', searchable: true },
          { name: 'ram', value: '32GB Unified', searchable: true },
          { name: 'storage', value: '1TB SSD', searchable: true },
          { name: 'screen_size', value: '16 inches', searchable: true },
          { name: 'graphics', value: 'Integrated M3 Pro GPU', searchable: true }
        ],
        tags: ['laptop', 'professional', 'creative', 'premium']
      },
      {
        name: 'HP Pavilion 15',
        brand: 'HP',
        price: 799.99,
        attributes: [
          { name: 'processor', value: 'AMD Ryzen 5', searchable: true },
          { name: 'ram', value: '8GB DDR4', searchable: true },
          { name: 'storage', value: '256GB SSD', searchable: true },
          { name: 'screen_size', value: '15.6 inches', searchable: true }
        ],
        tags: ['laptop', 'budget', 'student', 'everyday']
      }
    ];

    // Add laptops to products
    laptops.forEach((laptop, index) => {
      products.push({
        _id: new ObjectId(),
        productId: `PROD-LAPTOP-2024-${String(index + 1).padStart(3, '0')}`,
        sku: `${laptop.brand.toUpperCase()}-${laptop.name.replace(/\s+/g, '-').toUpperCase()}-${index}`,
        name: laptop.name,
        productType: 'electronics',
        category: 'computers',
        subcategory: 'laptops',
        brand: laptop.brand,
        description: `High-performance ${laptop.name} with cutting-edge features for professionals and enthusiasts.`,
        shortDescription: `Professional laptop for ${laptop.tags.includes('gaming') ? 'gaming and' : ''} productivity`,
        pricing: {
          basePrice: Decimal128.fromString(laptop.price.toString()),
          currentPrice: Decimal128.fromString(laptop.price.toString()),
          discountPercent: Decimal128.fromString('0'),
          currency: 'USD'
        },
        attributes: laptop.attributes,
        tags: laptop.tags,
        searchKeywords: [laptop.name.toLowerCase(), laptop.brand.toLowerCase(), 'laptop', ...laptop.tags],
        images: [
          {
            url: `https://cdn.example.com/${laptop.name.replace(/\s+/g, '-').toLowerCase()}-front.jpg`,
            alt: `${laptop.name} front view`,
            isPrimary: true,
            order: 1
          }
        ],
        inventory: {
          stockLevel: 25 + Math.floor(Math.random() * 50),
          lowStockThreshold: 10,
          reorderPoint: 15
        },
        ratings: {
          average: Decimal128.fromString((4.0 + Math.random() * 1.0).toFixed(1)),
          count: Math.floor(Math.random() * 1000) + 100,
          distribution: {
            '5': Math.floor(Math.random() * 500) + 200,
            '4': Math.floor(Math.random() * 300) + 100,
            '3': Math.floor(Math.random() * 100) + 20,
            '2': Math.floor(Math.random() * 30) + 5,
            '1': Math.floor(Math.random() * 10) + 2
          }
        },
        salesMetrics: {
          totalSold: Math.floor(Math.random() * 3000) + 500,
          viewCount: Math.floor(Math.random() * 50000) + 10000,
          clickThroughRate: Decimal128.fromString((2 + Math.random() * 3).toFixed(2)),
          conversionRate: Decimal128.fromString((5 + Math.random() * 5).toFixed(2))
        },
        status: 'active',
        isActive: true,
        isFeatured: index === 0,
        createdAt: new Date(Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000),
        updatedAt: new Date()
      });
    });

    // Electronics - Accessories
    const accessories = [
      {
        name: 'Logitech MX Master 3S',
        brand: 'Logitech',
        category: 'peripherals',
        subcategory: 'mice',
        price: 99.99,
        attributes: [
          { name: 'connectivity', value: 'Wireless Bluetooth', searchable: true },
          { name: 'battery_life', value: '70 days', searchable: false },
          { name: 'dpi', value: '8000', searchable: true },
          { name: 'buttons', value: '7', searchable: false }
        ],
        tags: ['mouse', 'wireless', 'productivity', 'ergonomic']
      },
      {
        name: 'Sony WH-1000XM5',
        brand: 'Sony',
        category: 'audio',
        subcategory: 'headphones',
        price: 399.99,
        attributes: [
          { name: 'type', value: 'Over-ear', searchable: true },
          { name: 'connectivity', value: 'Wireless Bluetooth', searchable: true },
          { name: 'noise_cancelling', value: 'Active', searchable: true },
          { name: 'battery_life', value: '30 hours', searchable: false }
        ],
        tags: ['headphones', 'wireless', 'noise-cancelling', 'premium']
      },
      {
        name: 'Samsung T7 Portable SSD',
        brand: 'Samsung',
        category: 'storage',
        subcategory: 'external-drives',
        price: 129.99,
        attributes: [
          { name: 'capacity', value: '1TB', searchable: true },
          { name: 'interface', value: 'USB 3.2 Gen 2', searchable: true },
          { name: 'speed', value: '1050 MB/s', searchable: false },
          { name: 'encryption', value: 'AES 256-bit', searchable: true }
        ],
        tags: ['ssd', 'portable', 'storage', 'fast']
      }
    ];

    accessories.forEach((accessory, index) => {
      products.push({
        _id: new ObjectId(),
        productId: `PROD-${accessory.subcategory.toUpperCase()}-2024-${String(index + 1).padStart(3, '0')}`,
        sku: `${accessory.brand.toUpperCase()}-${accessory.name.replace(/\s+/g, '-').toUpperCase()}-${index}`,
        name: accessory.name,
        productType: 'electronics',
        category: accessory.category,
        subcategory: accessory.subcategory,
        brand: accessory.brand,
        description: `Premium ${accessory.name} with exceptional quality and performance.`,
        pricing: {
          basePrice: Decimal128.fromString(accessory.price.toString()),
          currentPrice: Decimal128.fromString(accessory.price.toString()),
          currency: 'USD'
        },
        attributes: accessory.attributes,
        tags: accessory.tags,
        searchKeywords: [accessory.name.toLowerCase(), accessory.brand.toLowerCase(), ...accessory.tags],
        images: [
          {
            url: `https://cdn.example.com/${accessory.name.replace(/\s+/g, '-').toLowerCase()}.jpg`,
            isPrimary: true,
            order: 1
          }
        ],
        inventory: {
          stockLevel: 50 + Math.floor(Math.random() * 100),
          lowStockThreshold: 20
        },
        ratings: {
          average: Decimal128.fromString((4.2 + Math.random() * 0.8).toFixed(1)),
          count: Math.floor(Math.random() * 800) + 200
        },
        salesMetrics: {
          totalSold: Math.floor(Math.random() * 2000) + 300,
          viewCount: Math.floor(Math.random() * 30000) + 5000
        },
        status: 'active',
        isActive: true,
        createdAt: new Date(Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000),
        updatedAt: new Date()
      });
    });

    // Apparel - Different attribute pattern
    const apparel = [
      {
        name: 'Nike Dri-FIT Running Shirt',
        brand: 'Nike',
        price: 35.00,
        attributes: [
          { name: 'size', value: 'M', searchable: true },
          { name: 'color', value: 'Black', searchable: true },
          { name: 'material', value: '100% Polyester', searchable: true },
          { name: 'fit', value: 'Athletic', searchable: true }
        ],
        variants: [
          { size: 'S', price: 35.00, stock: 23 },
          { size: 'M', price: 35.00, stock: 45 },
          { size: 'L', price: 35.00, stock: 31 },
          { size: 'XL', price: 35.00, stock: 18 }
        ],
        tags: ['athletic', 'running', 'moisture-wicking']
      },
      {
        name: 'Levi\'s 501 Original Jeans',
        brand: 'Levis',
        price: 69.99,
        attributes: [
          { name: 'size', value: '32x32', searchable: true },
          { name: 'color', value: 'Dark Blue', searchable: true },
          { name: 'material', value: '100% Cotton', searchable: true },
          { name: 'fit', value: 'Regular', searchable: true }
        ],
        variants: [
          { size: '30x30', price: 69.99, stock: 15 },
          { size: '32x32', price: 69.99, stock: 28 },
          { size: '34x32', price: 69.99, stock: 22 },
          { size: '36x32', price: 69.99, stock: 12 }
        ],
        tags: ['jeans', 'casual', 'denim', 'classic']
      }
    ];

    apparel.forEach((item, index) => {
      products.push({
        _id: new ObjectId(),
        productId: `PROD-APPAREL-2024-${String(index + 1).padStart(3, '0')}`,
        sku: `${item.brand.toUpperCase()}-${item.name.replace(/\s+/g, '-').toUpperCase()}-${index}`,
        name: item.name,
        productType: 'apparel',
        category: 'clothing',
        subcategory: item.name.includes('Shirt') ? 'athletic-wear' : 'jeans',
        brand: item.brand,
        description: `Comfortable and stylish ${item.name}.`,
        pricing: {
          basePrice: Decimal128.fromString(item.price.toString()),
          currentPrice: Decimal128.fromString(item.price.toString()),
          currency: 'USD'
        },
        attributes: item.attributes,
        variants: item.variants,
        tags: item.tags,
        searchKeywords: [item.name.toLowerCase(), item.brand.toLowerCase(), ...item.tags],
        images: [
          {
            url: `https://cdn.example.com/${item.name.replace(/\s+/g, '-').toLowerCase()}.jpg`,
            isPrimary: true,
            order: 1
          }
        ],
        inventory: {
          totalStock: item.variants.reduce((sum, v) => sum + v.stock, 0),
          lowStockThreshold: 20
        },
        ratings: {
          average: Decimal128.fromString((4.3 + Math.random() * 0.7).toFixed(1)),
          count: Math.floor(Math.random() * 600) + 150
        },
        salesMetrics: {
          totalSold: Math.floor(Math.random() * 1500) + 200,
          viewCount: Math.floor(Math.random() * 20000) + 3000
        },
        status: 'active',
        isActive: true,
        createdAt: new Date(Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000),
        updatedAt: new Date()
      });
    });

    return products;
  }

  /**
   * Generate sample users
   */
  generateSampleUsers() {
    const users = [];
    const firstNames = ['John', 'Jane', 'Michael', 'Sarah', 'David', 'Emily', 'Robert', 'Lisa'];
    const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis'];

    for (let i = 0; i < 20; i++) {
      const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
      const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];

      users.push({
        _id: new ObjectId(),
        userId: `USER-2024-${String(i + 1).padStart(6, '0')}`,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${i}@example.com`,
        profile: {
          firstName,
          lastName,
          dateOfBirth: new Date(1980 + Math.floor(Math.random() * 25), Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)),
          gender: Math.random() > 0.5 ? 'male' : 'female',
          location: {
            city: 'San Francisco',
            state: 'CA',
            country: 'USA',
            zipCode: '94102'
          }
        },
        preferences: {
          favoriteCategories: ['electronics', 'books', 'sports'].slice(0, Math.floor(Math.random() * 3) + 1),
          favoriteBrands: ['Apple', 'Nike', 'Sony'].slice(0, Math.floor(Math.random() * 3) + 1),
          priceRange: {
            min: Decimal128.fromString('0.00'),
            max: Decimal128.fromString('2000.00')
          }
        },
        behaviorProfile: {
          totalOrders: Math.floor(Math.random() * 50),
          totalSpent: Decimal128.fromString((Math.random() * 10000).toFixed(2)),
          lastPurchaseDate: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000)
        },
        recommendationProfile: {
          collaborativeScore: Decimal128.fromString((Math.random()).toFixed(2)),
          contentBasedScore: Decimal128.fromString((Math.random()).toFixed(2)),
          hybridWeights: {
            collaborative: Decimal128.fromString('0.6'),
            contentBased: Decimal128.fromString('0.3'),
            trending: Decimal128.fromString('0.1')
          }
        },
        wishlist: [],
        recentlyViewed: [],
        accountStatus: 'active',
        membershipTier: ['bronze', 'silver', 'gold'][Math.floor(Math.random() * 3)],
        loyaltyPoints: Math.floor(Math.random() * 5000),
        createdAt: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000),
        updatedAt: new Date(),
        lastLoginAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000)
      });
    }

    return users;
  }

  /**
   * Generate sample user behavior events
   */
  generateSampleBehavior(users, products) {
    const behaviors = [];
    const eventTypes = ['product_view', 'search', 'add_to_cart', 'purchase', 'click'];

    // Generate behavior for last 30 days
    for (let day = 0; day < 30; day++) {
      const date = new Date(Date.now() - day * 24 * 60 * 60 * 1000);

      // 50-100 events per day
      const eventsPerDay = 50 + Math.floor(Math.random() * 50);

      for (let i = 0; i < eventsPerDay; i++) {
        const user = users[Math.floor(Math.random() * users.length)];
        const product = products[Math.floor(Math.random() * products.length)];
        const eventType = eventTypes[Math.floor(Math.random() * eventTypes.length)];

        const timestamp = new Date(date.getTime() + Math.random() * 24 * 60 * 60 * 1000);

        const behavior = {
          _id: new ObjectId(),
          behaviorId: `BEH-${timestamp.toISOString().split('T')[0]}-${String(i).padStart(6, '0')}`,
          userId: user.userId,
          sessionId: `SESSION-${timestamp.toISOString().split('T')[0]}-${Math.floor(Math.random() * 1000)}`,
          eventType,
          productId: product.productId,
          productCategory: product.category,
          productType: product.subcategory,
          productPrice: product.pricing.currentPrice,
          details: {
            source: ['search', 'home', 'category', 'recommendation'][Math.floor(Math.random() * 4)],
            position: Math.floor(Math.random() * 20) + 1,
            duration: Math.floor(Math.random() * 300) + 10
          },
          timestamp,
          date: new Date(date.setHours(0, 0, 0, 0)),
          hour: timestamp.getHours(),
          dayOfWeek: timestamp.getDay()
        };

        behaviors.push(behavior);
      }
    }

    return behaviors;
  }

  /**
   * Generate sample reviews
   */
  generateSampleReviews(users, products) {
    const reviews = [];

    // Generate 50 reviews
    for (let i = 0; i < 50; i++) {
      const user = users[Math.floor(Math.random() * users.length)];
      const product = products[Math.floor(Math.random() * products.length)];
      const rating = Math.floor(Math.random() * 3) + 3; // 3-5 stars

      reviews.push({
        _id: new ObjectId(),
        reviewId: `REV-2024-11-${String(i + 1).padStart(6, '0')}`,
        productId: product.productId,
        userId: user.userId,
        rating,
        title: rating >= 4 ? 'Great product!' : 'Good value',
        content: rating >= 4 ?
          'This product exceeded my expectations. Highly recommended!' :
          'Decent product for the price. Does what it says.',
        isVerifiedPurchase: Math.random() > 0.3,
        helpfulVotes: Math.floor(Math.random() * 50),
        notHelpfulVotes: Math.floor(Math.random() * 5),
        status: 'approved',
        createdAt: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000),
        updatedAt: new Date()
      });
    }

    return reviews;
  }

  /**
   * Build product graph relationships
   */
  async buildProductGraph(products) {
    console.log('Building product graph...');

    const graphDocs = [];

    for (const product of products) {
      const relationships = [];

      // Find related products in same category
      const relatedProducts = products
        .filter(p =>
          p.productId !== product.productId &&
          (p.category === product.category || p.brand === product.brand)
        )
        .slice(0, 3);

      relatedProducts.forEach(related => {
        relationships.push({
          type: 'alternative_to',
          relatedProductId: related.productId,
          weight: Decimal128.fromString((0.7 + Math.random() * 0.3).toFixed(2)),
          similarityScore: Decimal128.fromString((0.7 + Math.random() * 0.3).toFixed(2))
        });
      });

      // Add accessory relationships for laptops
      if (product.subcategory === 'laptops') {
        const accessories = products.filter(p =>
          ['mice', 'headphones', 'external-drives'].includes(p.subcategory)
        );

        accessories.forEach(accessory => {
          relationships.push({
            type: 'frequently_bought_with',
            relatedProductId: accessory.productId,
            weight: Decimal128.fromString((0.6 + Math.random() * 0.4).toFixed(2)),
            coOccurrences: Math.floor(Math.random() * 200) + 50
          });
        });
      }

      graphDocs.push({
        _id: new ObjectId(),
        productId: product.productId,
        relationships,
        categoryPath: [product.productType, product.category, product.subcategory],
        updatedAt: new Date()
      });
    }

    if (graphDocs.length > 0) {
      await this.collections.productGraph.insertMany(graphDocs);
    }

    console.log('Product graph built successfully');
  }

  /**
   * Initialize inventory for products
   */
  async initializeInventory(products) {
    console.log('Initializing inventory...');

    const inventoryDocs = products.map(product => ({
      _id: new ObjectId(),
      productId: product.productId,
      sku: product.sku,
      quantity: product.inventory.stockLevel,
      reserved: 0,
      available: product.inventory.stockLevel,
      lowStockThreshold: product.inventory.lowStockThreshold || 10,
      reorderPoint: product.inventory.reorderPoint || 15,
      reorderQuantity: 50,
      locations: [
        {
          warehouseId: 'WH-EAST-001',
          quantity: Math.floor(product.inventory.stockLevel * 0.6),
          aisle: 'A',
          shelf: String(Math.floor(Math.random() * 20) + 1),
          bin: String.fromCharCode(65 + Math.floor(Math.random() * 10))
        },
        {
          warehouseId: 'WH-WEST-002',
          quantity: Math.floor(product.inventory.stockLevel * 0.4),
          aisle: 'B',
          shelf: String(Math.floor(Math.random() * 20) + 1),
          bin: String.fromCharCode(65 + Math.floor(Math.random() * 10))
        }
      ],
      lastRestocked: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      version: 1
    }));

    await this.collections.inventory.insertMany(inventoryDocs);

    console.log('Inventory initialized successfully');
  }

  /**
   * Create A/B test configuration
   */
  async createABTest() {
    const abTest = {
      _id: new ObjectId(),
      testId: 'REC-ALGO-V2',
      name: 'Recommendation Algorithm V2',
      description: 'Testing new hybrid recommendation algorithm',
      status: 'active',
      startDate: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      variants: [
        {
          variant: 'A',
          name: 'Control - Current Algorithm',
          allocation: Decimal128.fromString('0.5'),
          config: {
            algorithm: 'hybrid_v1',
            weights: {
              collaborative: Decimal128.fromString('0.5'),
              contentBased: Decimal128.fromString('0.4'),
              trending: Decimal128.fromString('0.1')
            }
          }
        },
        {
          variant: 'B',
          name: 'New Algorithm',
          allocation: Decimal128.fromString('0.5'),
          config: {
            algorithm: 'hybrid_v2',
            weights: {
              collaborative: Decimal128.fromString('0.6'),
              contentBased: Decimal128.fromString('0.3'),
              trending: Decimal128.fromString('0.1')
            }
          }
        }
      ],
      metrics: {
        primary: 'click_through_rate',
        secondary: ['conversion_rate', 'revenue_per_user']
      },
      results: {
        variantA: {
          users: 0,
          clicks: 0,
          purchases: 0,
          revenue: Decimal128.fromString('0.00')
        },
        variantB: {
          users: 0,
          clicks: 0,
          purchases: 0,
          revenue: Decimal128.fromString('0.00')
        }
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await this.collections.abTests.insertOne(abTest);
  }

  /**
   * Search products with text search and filters
   */
  async searchProducts(query, filters = {}, options = {}) {
    console.log(`\nSearching products: "${query}"`);

    const pipeline = [];

    // Text search
    if (query) {
      pipeline.push({
        $match: {
          $text: { $search: query }
        }
      });

      // Add relevance score
      pipeline.push({
        $addFields: {
          searchScore: { $meta: 'textScore' }
        }
      });
    }

    // Build filter conditions
    const matchConditions = { status: 'active' };

    if (filters.category) {
      matchConditions.category = filters.category;
    }

    if (filters.brands && filters.brands.length > 0) {
      matchConditions.brand = { $in: filters.brands };
    }

    if (filters.priceRange) {
      matchConditions['pricing.currentPrice'] = {};
      if (filters.priceRange.min !== undefined) {
        matchConditions['pricing.currentPrice'].$gte = Decimal128.fromString(filters.priceRange.min.toString());
      }
      if (filters.priceRange.max !== undefined) {
        matchConditions['pricing.currentPrice'].$lte = Decimal128.fromString(filters.priceRange.max.toString());
      }
    }

    if (filters.minRating) {
      matchConditions['ratings.average'] = {
        $gte: Decimal128.fromString(filters.minRating.toString())
      };
    }

    if (filters.attributes) {
      for (const [attrName, attrValue] of Object.entries(filters.attributes)) {
        matchConditions['attributes'] = {
          $elemMatch: {
            name: attrName,
            value: attrValue
          }
        };
      }
    }

    pipeline.push({ $match: matchConditions });

    // Sorting
    const sort = {};
    switch (options.sort) {
      case 'price_asc':
        sort['pricing.currentPrice'] = 1;
        break;
      case 'price_desc':
        sort['pricing.currentPrice'] = -1;
        break;
      case 'rating':
        sort['ratings.average'] = -1;
        break;
      case 'popular':
        sort['salesMetrics.totalSold'] = -1;
        break;
      case 'relevance':
      default:
        if (query) {
          sort.searchScore = { $meta: 'textScore' };
        } else {
          sort['salesMetrics.totalSold'] = -1;
        }
    }

    pipeline.push({ $sort: sort });

    // Pagination
    const limit = options.limit || 20;
    const page = options.page || 1;
    const skip = (page - 1) * limit;

    pipeline.push({ $skip: skip });
    pipeline.push({ $limit: limit });

    // Execute search
    const results = await this.collections.products.aggregate(pipeline).toArray();

    // Get total count
    const countPipeline = pipeline.slice(0, -2); // Remove skip and limit
    countPipeline.push({ $count: 'total' });
    const countResult = await this.collections.products.aggregate(countPipeline).toArray();
    const total = countResult.length > 0 ? countResult[0].total : 0;

    console.log(`Found ${results.length} products (${total} total)`);

    return {
      results: results.map(p => ({
        productId: p.productId,
        name: p.name,
        brand: p.brand,
        price: p.pricing.currentPrice.toString(),
        rating: p.ratings.average.toString(),
        category: p.category,
        searchScore: p.searchScore
      })),
      total,
      page,
      pages: Math.ceil(total / limit)
    };
  }

  /**
   * Get personalized recommendations for a user
   */
  async getRecommendations(userId, options = {}) {
    console.log(`\nGenerating recommendations for user: ${userId}`);

    // Check for cached recommendations
    const cached = await this.collections.recommendations.findOne({
      userId,
      expiresAt: { $gt: new Date() }
    });

    if (cached && !options.forceRefresh) {
      console.log('Using cached recommendations');
      return this.formatRecommendations(cached);
    }

    // Get user profile
    const user = await this.collections.users.findOne({ userId });
    if (!user) {
      throw new Error('User not found');
    }

    // Get A/B test variant
    const abTest = await this.collections.abTests.findOne({
      testId: 'REC-ALGO-V2',
      status: 'active'
    });

    const variant = abTest ? (Math.random() > 0.5 ? 'A' : 'B') : 'A';
    const weights = abTest ?
      abTest.variants.find(v => v.variant === variant).config.weights :
      { collaborative: 0.6, contentBased: 0.3, trending: 0.1 };

    // Generate recommendations using different algorithms
    const startTime = Date.now();

    const [collaborative, contentBased, trending] = await Promise.all([
      this.getCollaborativeRecommendations(userId),
      this.getContentBasedRecommendations(userId),
      this.getTrendingRecommendations(user)
    ]);

    // Combine recommendations with weighted scoring
    const combined = this.combineRecommendations(
      collaborative,
      contentBased,
      trending,
      weights
    );

    // Filter out viewed/purchased products
    const filtered = await this.filterRecommendations(userId, combined);

    // Get top N recommendations
    const finalRecommendations = filtered
      .sort((a, b) => parseFloat(b.score) - parseFloat(a.score))
      .slice(0, options.limit || 20);

    const computeTime = Date.now() - startTime;

    // Cache recommendations
    const recommendationDoc = {
      userId,
      recommendations: {
        collaborative,
        contentBased,
        trending,
        personalized: finalRecommendations
      },
      generatedAt: new Date(),
      expiresAt: new Date(Date.now() + CONFIG.recommendation.cacheTTL),
      version: 'v2.1',
      abTestVariant: variant,
      metrics: {
        computeTimeMs: computeTime,
        totalCandidates: collaborative.length + contentBased.length + trending.length,
        filteredCandidates: filtered.length,
        finalRecommendations: finalRecommendations.length
      }
    };

    await this.collections.recommendations.updateOne(
      { userId },
      { $set: recommendationDoc },
      { upsert: true }
    );

    console.log(`Generated ${finalRecommendations.length} recommendations in ${computeTime}ms`);

    return this.formatRecommendations(recommendationDoc);
  }

  /**
   * Collaborative filtering: Users who bought X also bought Y
   */
  async getCollaborativeRecommendations(userId) {
    // Find similar users based on purchase history
    const userPurchases = await this.collections.userBehavior
      .find({
        userId,
        eventType: 'purchase'
      })
      .limit(50)
      .toArray();

    const purchasedProductIds = userPurchases.map(b => b.productId);

    if (purchasedProductIds.length === 0) {
      return [];
    }

    // Find other users who purchased the same products
    const similarUsersPipeline = [
      {
        $match: {
          eventType: 'purchase',
          productId: { $in: purchasedProductIds },
          userId: { $ne: userId }
        }
      },
      {
        $group: {
          _id: '$userId',
          commonProducts: { $addToSet: '$productId' },
          count: { $sum: 1 }
        }
      },
      {
        $addFields: {
          similarity: {
            $divide: ['$count', purchasedProductIds.length]
          }
        }
      },
      { $sort: { similarity: -1 } },
      { $limit: 10 }
    ];

    const similarUsers = await this.collections.userBehavior
      .aggregate(similarUsersPipeline)
      .toArray();

    if (similarUsers.length === 0) {
      return [];
    }

    // Get products purchased by similar users
    const similarUserIds = similarUsers.map(u => u._id);

    const recommendedProductsPipeline = [
      {
        $match: {
          eventType: 'purchase',
          userId: { $in: similarUserIds },
          productId: { $nin: purchasedProductIds }
        }
      },
      {
        $group: {
          _id: '$productId',
          purchaseCount: { $sum: 1 },
          users: { $addToSet: '$userId' }
        }
      },
      {
        $addFields: {
          score: {
            $divide: ['$purchaseCount', similarUsers.length]
          }
        }
      },
      { $sort: { score: -1 } },
      { $limit: 50 }
    ];

    const recommendations = await this.collections.userBehavior
      .aggregate(recommendedProductsPipeline)
      .toArray();

    return recommendations.map(rec => ({
      productId: rec._id,
      score: Decimal128.fromString(rec.score.toFixed(2)),
      reason: 'Based on users with similar purchase history',
      algorithm: 'user_based_cf'
    }));
  }

  /**
   * Content-based filtering: Similar products based on attributes
   */
  async getContentBasedRecommendations(userId) {
    // Get user's recently viewed and purchased products
    const recentActivity = await this.collections.userBehavior
      .find({
        userId,
        eventType: { $in: ['product_view', 'purchase'] }
      })
      .sort({ timestamp: -1 })
      .limit(10)
      .toArray();

    if (recentActivity.length === 0) {
      return [];
    }

    const interactedProductIds = [...new Set(recentActivity.map(a => a.productId))];

    // Get full product details
    const interactedProducts = await this.collections.products
      .find({
        productId: { $in: interactedProductIds },
        status: 'active'
      })
      .toArray();

    if (interactedProducts.length === 0) {
      return [];
    }

    // Extract common categories and tags
    const categories = [...new Set(interactedProducts.map(p => p.category))];
    const tags = [...new Set(interactedProducts.flatMap(p => p.tags || []))];
    const brands = [...new Set(interactedProducts.map(p => p.brand))];

    // Find similar products
    const similarProducts = await this.collections.products
      .find({
        productId: { $nin: interactedProductIds },
        status: 'active',
        $or: [
          { category: { $in: categories } },
          { tags: { $in: tags } },
          { brand: { $in: brands } }
        ]
      })
      .limit(50)
      .toArray();

    // Calculate similarity scores
    return similarProducts.map(product => {
      let score = 0;

      // Category match
      if (categories.includes(product.category)) {
        score += 0.4;
      }

      // Tag overlap
      const tagOverlap = product.tags?.filter(t => tags.includes(t)).length || 0;
      score += (tagOverlap / Math.max(tags.length, 1)) * 0.3;

      // Brand match
      if (brands.includes(product.brand)) {
        score += 0.2;
      }

      // Rating boost
      const rating = parseFloat(product.ratings.average.toString());
      score += (rating / 5) * 0.1;

      return {
        productId: product.productId,
        score: Decimal128.fromString(score.toFixed(2)),
        reason: `Similar to previously viewed products`,
        algorithm: 'content_based',
        matchedAttributes: {
          category: categories.includes(product.category),
          tags: tagOverlap,
          brand: brands.includes(product.brand)
        }
      };
    });
  }

  /**
   * Get trending products in user's preferred categories
   */
  async getTrendingRecommendations(user) {
    const favoriteCategories = user.preferences?.favoriteCategories || [];

    // Get trending products (most views/purchases in last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const trendingPipeline = [
      {
        $match: {
          eventType: { $in: ['product_view', 'purchase'] },
          timestamp: { $gte: sevenDaysAgo }
        }
      },
      {
        $group: {
          _id: '$productId',
          views: {
            $sum: { $cond: [{ $eq: ['$eventType', 'product_view'] }, 1, 0] }
          },
          purchases: {
            $sum: { $cond: [{ $eq: ['$eventType', 'purchase'] }, 1, 0] }
          }
        }
      },
      {
        $addFields: {
          trendScore: {
            $add: [
              { $multiply: ['$views', 0.3] },
              { $multiply: ['$purchases', 0.7] }
            ]
          }
        }
      },
      { $sort: { trendScore: -1 } },
      { $limit: 50 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: 'productId',
          as: 'product'
        }
      },
      { $unwind: '$product' },
      {
        $match: {
          'product.status': 'active'
        }
      }
    ];

    const trending = await this.collections.userBehavior
      .aggregate(trendingPipeline)
      .toArray();

    return trending.map(item => {
      const product = item.product;
      let score = item.trendScore / 100; // Normalize

      // Boost if in favorite categories
      if (favoriteCategories.includes(product.category)) {
        score *= 1.5;
      }

      return {
        productId: product.productId,
        score: Decimal128.fromString(Math.min(score, 1.0).toFixed(2)),
        reason: 'Trending in your favorite categories',
        algorithm: 'trending',
        trendScore: Decimal128.fromString(item.trendScore.toFixed(1))
      };
    });
  }

  /**
   * Combine recommendations from multiple algorithms
   */
  combineRecommendations(collaborative, contentBased, trending, weights) {
    const combined = new Map();

    // Add collaborative recommendations
    collaborative.forEach(rec => {
      const score = parseFloat(rec.score.toString()) * parseFloat(weights.collaborative.toString());
      combined.set(rec.productId, {
        ...rec,
        score: Decimal128.fromString(score.toFixed(2)),
        algorithms: ['collaborative']
      });
    });

    // Add content-based recommendations
    contentBased.forEach(rec => {
      const score = parseFloat(rec.score.toString()) * parseFloat(weights.contentBased.toString());

      if (combined.has(rec.productId)) {
        const existing = combined.get(rec.productId);
        const newScore = parseFloat(existing.score.toString()) + score;
        existing.score = Decimal128.fromString(newScore.toFixed(2));
        existing.algorithms.push('contentBased');
      } else {
        combined.set(rec.productId, {
          ...rec,
          score: Decimal128.fromString(score.toFixed(2)),
          algorithms: ['contentBased']
        });
      }
    });

    // Add trending recommendations
    trending.forEach(rec => {
      const score = parseFloat(rec.score.toString()) * parseFloat(weights.trending.toString());

      if (combined.has(rec.productId)) {
        const existing = combined.get(rec.productId);
        const newScore = parseFloat(existing.score.toString()) + score;
        existing.score = Decimal128.fromString(newScore.toFixed(2));
        existing.algorithms.push('trending');
      } else {
        combined.set(rec.productId, {
          ...rec,
          score: Decimal128.fromString(score.toFixed(2)),
          algorithms: ['trending']
        });
      }
    });

    return Array.from(combined.values());
  }

  /**
   * Filter out already viewed/purchased products
   */
  async filterRecommendations(userId, recommendations) {
    // Get user's recent activity
    const recentActivity = await this.collections.userBehavior
      .find({
        userId,
        eventType: { $in: ['product_view', 'purchase'] },
        timestamp: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
      })
      .toArray();

    const excludeProductIds = new Set(recentActivity.map(a => a.productId));

    // Filter and check inventory
    const productIds = recommendations
      .filter(rec => !excludeProductIds.has(rec.productId))
      .map(rec => rec.productId);

    const inventory = await this.collections.inventory
      .find({
        productId: { $in: productIds },
        available: { $gt: 0 }
      })
      .toArray();

    const inStockProductIds = new Set(inventory.map(inv => inv.productId));

    return recommendations.filter(rec => inStockProductIds.has(rec.productId));
  }

  /**
   * Format recommendations for output
   */
  formatRecommendations(recommendationDoc) {
    return {
      userId: recommendationDoc.userId,
      recommendations: recommendationDoc.recommendations.personalized.map(rec => ({
        productId: rec.productId,
        score: rec.score.toString(),
        reason: rec.reason,
        algorithm: rec.algorithm
      })),
      generatedAt: recommendationDoc.generatedAt,
      metrics: recommendationDoc.metrics
    };
  }

  /**
   * Get related products using product graph ($graphLookup simulation)
   */
  async getRelatedProducts(productId, relationshipType = null) {
    console.log(`\nFinding related products for: ${productId}`);

    // Get product graph
    const graph = await this.collections.productGraph.findOne({ productId });

    if (!graph) {
      return [];
    }

    // Filter by relationship type if specified
    let relationships = graph.relationships;
    if (relationshipType) {
      relationships = relationships.filter(r => r.type === relationshipType);
    }

    // Sort by weight
    relationships.sort((a, b) =>
      parseFloat(b.weight.toString()) - parseFloat(a.weight.toString())
    );

    // Get product details
    const relatedProductIds = relationships.map(r => r.relatedProductId);
    const products = await this.collections.products
      .find({
        productId: { $in: relatedProductIds },
        status: 'active'
      })
      .toArray();

    // Combine with relationship data
    const results = relationships.map(rel => {
      const product = products.find(p => p.productId === rel.relatedProductId);
      return {
        productId: rel.relatedProductId,
        relationshipType: rel.type,
        weight: rel.weight.toString(),
        product: product ? {
          name: product.name,
          brand: product.brand,
          price: product.pricing.currentPrice.toString(),
          rating: product.ratings.average.toString()
        } : null
      };
    }).filter(r => r.product !== null);

    console.log(`Found ${results.length} related products`);

    return results;
  }

  /**
   * Track user behavior event
   */
  async trackBehavior(userId, eventType, productId, details = {}) {
    const timestamp = new Date();

    const behavior = {
      _id: new ObjectId(),
      behaviorId: `BEH-${timestamp.toISOString().split('T')[0]}-${Date.now()}`,
      userId,
      sessionId: details.sessionId || `SESSION-${Date.now()}`,
      eventType,
      productId,
      details,
      timestamp,
      date: new Date(timestamp.setHours(0, 0, 0, 0)),
      hour: timestamp.getHours(),
      dayOfWeek: timestamp.getDay()
    };

    await this.collections.userBehavior.insertOne(behavior);

    // Invalidate recommendation cache if significant event
    if (['purchase', 'add_to_cart'].includes(eventType)) {
      await this.collections.recommendations.updateOne(
        { userId },
        {
          $set: {
            expiresAt: new Date() // Force regeneration
          }
        }
      );
    }

    return behavior;
  }

  /**
   * Place an order with multi-document transaction
   */
  async placeOrder(userId, items, shippingAddress, paymentMethod) {
    console.log(`\nProcessing order for user: ${userId}`);

    const session = this.client.startSession();

    try {
      let orderId;
      let totalAmount;

      await session.withTransaction(async () => {
        // 1. Validate user
        const user = await this.collections.users.findOne({ userId }, { session });
        if (!user) {
          throw new Error('User not found');
        }

        // 2. Validate products and calculate total
        const productIds = items.map(item => item.productId);
        const products = await this.collections.products
          .find({
            productId: { $in: productIds },
            status: 'active'
          }, { session })
          .toArray();

        if (products.length !== items.length) {
          throw new Error('Some products not found or inactive');
        }

        // 3. Check inventory and reserve stock
        const orderItems = [];
        totalAmount = Decimal128.fromString('0.00');

        for (const item of items) {
          const product = products.find(p => p.productId === item.productId);

          // Check inventory
          const inventory = await this.collections.inventory.findOne(
            { productId: item.productId },
            { session }
          );

          if (!inventory || inventory.available < item.quantity) {
            throw new Error(`Insufficient stock for ${product.name}`);
          }

          // Reserve inventory
          const reserveResult = await this.collections.inventory.updateOne(
            {
              productId: item.productId,
              available: { $gte: item.quantity }
            },
            {
              $inc: {
                reserved: item.quantity,
                available: -item.quantity
              },
              $set: {
                updatedAt: new Date()
              },
              $inc: { version: 1 }
            },
            { session }
          );

          if (reserveResult.modifiedCount === 0) {
            throw new Error(`Failed to reserve stock for ${product.name}`);
          }

          // Calculate item total
          const unitPrice = product.pricing.currentPrice;
          const itemTotal = Decimal128.fromString(
            (parseFloat(unitPrice.toString()) * item.quantity).toFixed(2)
          );

          orderItems.push({
            productId: product.productId,
            sku: product.sku,
            name: product.name,
            quantity: item.quantity,
            unitPrice,
            discount: Decimal128.fromString('0.00'),
            tax: Decimal128.fromString(
              (parseFloat(itemTotal.toString()) * 0.08).toFixed(2)
            ),
            total: Decimal128.fromString(
              (parseFloat(itemTotal.toString()) * 1.08).toFixed(2)
            )
          });

          totalAmount = Decimal128.fromString(
            (parseFloat(totalAmount.toString()) +
             parseFloat(orderItems[orderItems.length - 1].total.toString())).toFixed(2)
          );
        }

        // 4. Create order
        orderId = `ORD-${new Date().toISOString().split('T')[0]}-${Date.now()}`;

        const order = {
          _id: new ObjectId(),
          orderId,
          userId,
          items: orderItems,
          pricing: {
            subtotal: Decimal128.fromString(
              orderItems.reduce((sum, item) =>
                sum + parseFloat(item.unitPrice.toString()) * item.quantity, 0
              ).toFixed(2)
            ),
            tax: Decimal128.fromString(
              orderItems.reduce((sum, item) =>
                sum + parseFloat(item.tax.toString()), 0
              ).toFixed(2)
            ),
            shipping: Decimal128.fromString('0.00'),
            discount: Decimal128.fromString('0.00'),
            total: totalAmount,
            currency: 'USD'
          },
          shipping: {
            address: shippingAddress,
            method: 'standard',
            estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
          },
          payment: {
            method: paymentMethod,
            status: 'completed',
            processedAt: new Date()
          },
          status: 'confirmed',
          statusHistory: [
            {
              status: 'pending',
              timestamp: new Date(),
              note: 'Order created'
            },
            {
              status: 'confirmed',
              timestamp: new Date(),
              note: 'Payment confirmed'
            }
          ],
          fulfillment: {
            warehouseId: 'WH-EAST-001'
          },
          createdAt: new Date(),
          updatedAt: new Date(),
          version: 1
        };

        await this.collections.orders.insertOne(order, { session });

        // 5. Track purchase behavior
        for (const item of orderItems) {
          await this.trackBehavior(
            userId,
            'purchase',
            item.productId,
            {
              orderId,
              quantity: item.quantity,
              price: item.unitPrice
            }
          );
        }

        // 6. Update user profile
        await this.collections.users.updateOne(
          { userId },
          {
            $inc: {
              'behaviorProfile.totalOrders': 1,
              loyaltyPoints: Math.floor(parseFloat(totalAmount.toString()))
            },
            $set: {
              'behaviorProfile.lastPurchaseDate': new Date(),
              updatedAt: new Date()
            }
          },
          { session }
        );
      });

      console.log(`Order ${orderId} placed successfully. Total: $${totalAmount.toString()}`);

      return {
        success: true,
        orderId,
        totalAmount: totalAmount.toString()
      };

    } catch (error) {
      console.error('Order failed:', error.message);
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get analytics: Best sellers
   */
  async getBestSellers(category = null, days = 30) {
    console.log(`\nGetting best sellers for last ${days} days`);

    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const pipeline = [
      {
        $match: {
          eventType: 'purchase',
          timestamp: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$productId',
          totalSold: { $sum: 1 },
          revenue: { $sum: { $toDouble: '$productPrice' } }
        }
      },
      { $sort: { totalSold: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: 'productId',
          as: 'product'
        }
      },
      { $unwind: '$product' }
    ];

    if (category) {
      pipeline.push({
        $match: { 'product.category': category }
      });
    }

    const results = await this.collections.userBehavior
      .aggregate(pipeline)
      .toArray();

    console.log(`Found ${results.length} best sellers`);

    return results.map(item => ({
      productId: item._id,
      name: item.product.name,
      brand: item.product.brand,
      category: item.product.category,
      totalSold: item.totalSold,
      revenue: item.revenue.toFixed(2)
    }));
  }

  /**
   * Get analytics: Trending products
   */
  async getTrendingProducts(hours = 24) {
    console.log(`\nGetting trending products for last ${hours} hours`);

    const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);

    const pipeline = [
      {
        $match: {
          eventType: { $in: ['product_view', 'purchase'] },
          timestamp: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$productId',
          views: {
            $sum: { $cond: [{ $eq: ['$eventType', 'product_view'] }, 1, 0] }
          },
          purchases: {
            $sum: { $cond: [{ $eq: ['$eventType', 'purchase'] }, 1, 0] }
          }
        }
      },
      {
        $addFields: {
          trendScore: {
            $add: [
              { $multiply: ['$views', 1] },
              { $multiply: ['$purchases', 10] }
            ]
          }
        }
      },
      { $sort: { trendScore: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: 'productId',
          as: 'product'
        }
      },
      { $unwind: '$product' }
    ];

    const results = await this.collections.userBehavior
      .aggregate(pipeline)
      .toArray();

    console.log(`Found ${results.length} trending products`);

    return results.map(item => ({
      productId: item._id,
      name: item.product.name,
      brand: item.product.brand,
      views: item.views,
      purchases: item.purchases,
      trendScore: item.trendScore
    }));
  }

  /**
   * Start change stream for inventory alerts
   */
  startInventoryAlerts() {
    console.log('\nStarting inventory change stream...');

    const changeStream = this.collections.inventory.watch([
      {
        $match: {
          'operationType': 'update',
          'updateDescription.updatedFields.available': { $exists: true }
        }
      }
    ]);

    changeStream.on('change', async (change) => {
      const inventory = await this.collections.inventory.findOne({
        _id: change.documentKey._id
      });

      if (inventory && inventory.available <= inventory.lowStockThreshold) {
        console.log(`\n⚠️  LOW STOCK ALERT: ${inventory.productId}`);
        console.log(`   Available: ${inventory.available}`);
        console.log(`   Threshold: ${inventory.lowStockThreshold}`);

        // In production, this would trigger notifications, reorder, etc.
      }
    });

    this.changeStreams.push(changeStream);
    console.log('Inventory alerts active');
  }

  /**
   * Run comprehensive demo
   */
  async runDemo() {
    console.log('\n' + '='.repeat(70));
    console.log('E-COMMERCE RECOMMENDATION ENGINE DEMO');
    console.log('='.repeat(70));

    try {
      // 1. Search products
      console.log('\n--- 1. PRODUCT SEARCH ---');
      const searchResults = await this.searchProducts('laptop', {
        priceRange: { min: 500, max: 2000 },
        minRating: 4.0
      }, {
        sort: 'relevance',
        limit: 5
      });

      console.log('\nSearch Results:');
      searchResults.results.forEach((product, idx) => {
        console.log(`${idx + 1}. ${product.name} - $${product.price} (Rating: ${product.rating})`);
      });

      // 2. Get user and generate recommendations
      console.log('\n--- 2. PERSONALIZED RECOMMENDATIONS ---');
      const users = await this.collections.users.find().limit(1).toArray();
      const userId = users[0].userId;

      const recommendations = await this.getRecommendations(userId, { limit: 5 });

      console.log(`\nRecommendations for ${userId}:`);
      recommendations.recommendations.forEach((rec, idx) => {
        console.log(`${idx + 1}. ${rec.productId} (Score: ${rec.score}) - ${rec.reason}`);
      });
      console.log(`\nGenerated in ${recommendations.metrics.computeTimeMs}ms`);

      // 3. Get related products using graph
      console.log('\n--- 3. RELATED PRODUCTS (Graph Lookup) ---');
      const products = await this.collections.products.find().limit(1).toArray();
      const productId = products[0].productId;

      const relatedProducts = await this.getRelatedProducts(productId);

      console.log(`\nProducts related to ${productId}:`);
      relatedProducts.forEach((rel, idx) => {
        console.log(`${idx + 1}. ${rel.product.name} (${rel.relationshipType}, weight: ${rel.weight})`);
      });

      // 4. Place an order (transaction)
      console.log('\n--- 4. ORDER PROCESSING (Multi-Document Transaction) ---');

      try {
        const orderResult = await this.placeOrder(
          userId,
          [
            { productId: products[0].productId, quantity: 1 }
          ],
          {
            street: '123 Main St',
            city: 'San Francisco',
            state: 'CA',
            zipCode: '94102'
          },
          'credit_card'
        );

        console.log(`\nOrder Status: ${orderResult.success ? 'SUCCESS' : 'FAILED'}`);
        console.log(`Order ID: ${orderResult.orderId}`);
        console.log(`Total: $${orderResult.totalAmount}`);
      } catch (error) {
        console.log(`\nOrder failed: ${error.message}`);
      }

      // 5. Analytics
      console.log('\n--- 5. ANALYTICS ---');

      const bestSellers = await this.getBestSellers(null, 30);
      console.log('\nTop 5 Best Sellers (Last 30 Days):');
      bestSellers.slice(0, 5).forEach((item, idx) => {
        console.log(`${idx + 1}. ${item.name} - ${item.totalSold} sold ($${item.revenue})`);
      });

      const trending = await this.getTrendingProducts(24);
      console.log('\nTop 5 Trending Products (Last 24 Hours):');
      trending.slice(0, 5).forEach((item, idx) => {
        console.log(`${idx + 1}. ${item.name} - ${item.views} views, ${item.purchases} purchases`);
      });

      // 6. Start change streams
      console.log('\n--- 6. REAL-TIME MONITORING ---');
      this.startInventoryAlerts();

      // Simulate inventory change
      console.log('\nSimulating inventory update...');
      await this.collections.inventory.updateOne(
        { productId: products[0].productId },
        {
          $inc: { quantity: -5, available: -5 },
          $set: { updatedAt: new Date() }
        }
      );

      // Wait for change stream to process
      await new Promise(resolve => setTimeout(resolve, 1000));

      console.log('\n--- DEMO COMPLETE ---');

    } catch (error) {
      console.error('Demo error:', error);
    }
  }

  /**
   * Clean up resources
   */
  async cleanup() {
    console.log('\nCleaning up...');

    // Close change streams
    for (const stream of this.changeStreams) {
      await stream.close();
    }

    await this.client.close();
    console.log('Connection closed');
  }
}

// Main execution
async function main() {
  const engine = new EcommerceRecommendationEngine();

  try {
    await engine.initialize();
    await engine.runDemo();

    // Keep running for change streams
    console.log('\nPress Ctrl+C to exit...');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\n\nShutting down...');
      await engine.cleanup();
      process.exit(0);
    });

  } catch (error) {
    console.error('Error:', error);
    await engine.cleanup();
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

module.exports = EcommerceRecommendationEngine;

# Advanced Use Case 4: E-commerce Recommendation Engine

## Overview

A sophisticated, AI-powered recommendation engine for e-commerce that personalizes product suggestions using collaborative filtering, content-based filtering, and real-time user behavior tracking. This system processes millions of user interactions daily and provides instant, relevant product recommendations.

## Business Requirements

- Handle 50,000+ concurrent users with real-time recommendations
- Process 1M+ user interactions per day (views, clicks, purchases)
- Sub-200ms response time for personalized recommendations
- Support A/B testing for recommendation algorithms
- Track inventory in real-time with change stream alerts
- Multi-document transactions for order processing
- Full-text search with relevance scoring
- Collaborative filtering (users who bought X also bought Y)
- Content-based filtering (similar products based on attributes)
- Analytics dashboard for trending products and sales insights
- Support flexible product schemas (electronics, clothing, books, etc.)

## Technical Challenges

1. **Flexible Schema**: Products have varying attributes (Attribute Pattern)
2. **Product Diversity**: Different product types with polymorphic behavior
3. **Performance**: Pre-calculate recommendations for fast retrieval (Computed Pattern)
4. **Graph Queries**: Find related products and user networks ($graphLookup)
5. **Search Quality**: Text search with weighted fields and relevance scoring
6. **Real-time Updates**: Change streams for inventory and price alerts
7. **Consistency**: ACID transactions for order processing
8. **Scale**: Efficient indexing and caching strategies

## Architecture

```
┌───────────────────────────────────────────────────────────────────┐
│                    E-commerce Application Layer                    │
│  (Product Catalog, Search, Recommendations, Orders, Analytics)     │
└──────────────────────────────┬────────────────────────────────────┘
                               │
┌──────────────────────────────┴────────────────────────────────────┐
│                    MongoDB Sharded Cluster                         │
│                                                                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐               │
│  │   Shard 1   │  │   Shard 2   │  │   Shard 3   │               │
│  │  (Users A-H)│  │  (Users I-P)│  │  (Users Q-Z)│               │
│  └─────────────┘  └─────────────┘  └─────────────┘               │
│                                                                     │
│  Core Collections:                                                 │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │ products         - Flexible schema (Attribute Pattern)      │  │
│  │ users            - User profiles & preferences              │  │
│  │ user_behavior    - Views, searches, clicks, purchases       │  │
│  │ orders           - Transaction processing                   │  │
│  │ reviews          - Product ratings & reviews                │  │
│  │ recommendations  - Pre-computed suggestions (Computed)      │  │
│  │ inventory        - Real-time stock tracking                 │  │
│  │ product_graph    - Related products (Graph relationships)   │  │
│  │ ab_tests         - A/B testing configurations               │  │
│  └─────────────────────────────────────────────────────────────┘  │
│                                                                     │
│  Recommendation Engine:                                            │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │ 1. Collaborative Filtering                                  │  │
│  │    - User-based: Users with similar purchase history        │  │
│  │    - Item-based: Products frequently bought together        │  │
│  │                                                              │  │
│  │ 2. Content-Based Filtering                                  │  │
│  │    - Similar products by attributes                         │  │
│  │    - Category & tag matching                                │  │
│  │    - Brand & price range similarity                         │  │
│  │                                                              │  │
│  │ 3. Hybrid Approach                                          │  │
│  │    - Weighted combination of multiple algorithms            │  │
│  │    - Personalized weights per user segment                  │  │
│  └─────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
                               │
┌──────────────────────────────┴────────────────────────────────────┐
│              Real-time Processing Layer                            │
│                                                                     │
│  ┌──────────────────┐  ┌──────────────────┐  ┌─────────────────┐ │
│  │ Change Streams   │  │ Aggregation      │  │ Text Search     │ │
│  │ - Inventory      │  │ - Best sellers   │  │ - Product query │ │
│  │ - Price changes  │  │ - Trending items │  │ - Relevance     │ │
│  │ - New orders     │  │ - User analytics │  │ - Auto-complete │ │
│  └──────────────────┘  └──────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
```

## Schema Design

### 1. Products Collection (Attribute Pattern + Polymorphic Pattern)

The Attribute Pattern allows flexible product schemas where different product types have different attributes.

```javascript
{
  _id: ObjectId("..."),
  productId: "PROD-LAPTOP-2024-001",
  sku: "DELL-XPS-15-2024",
  name: "Dell XPS 15 Laptop",

  // Polymorphic product type
  productType: "electronics",
  category: "computers",
  subcategory: "laptops",

  // Basic info
  brand: "Dell",
  description: "High-performance laptop with 15-inch display...",
  shortDescription: "Professional laptop for developers",

  // Pricing
  pricing: {
    basePrice: NumberDecimal("1599.99"),
    currentPrice: NumberDecimal("1399.99"),
    discountPercent: NumberDecimal("12.5"),
    currency: "USD",
    priceHistory: [
      {
        price: NumberDecimal("1599.99"),
        startDate: ISODate("2024-01-01T00:00:00Z"),
        endDate: ISODate("2024-10-31T23:59:59Z")
      },
      {
        price: NumberDecimal("1399.99"),
        startDate: ISODate("2024-11-01T00:00:00Z"),
        endDate: null // Current price
      }
    ]
  },

  // Attribute Pattern: Flexible attributes for different product types
  attributes: [
    { name: "processor", value: "Intel Core i7-13700H", searchable: true },
    { name: "ram", value: "16GB DDR5", searchable: true },
    { name: "storage", value: "512GB SSD", searchable: true },
    { name: "screen_size", value: "15.6 inches", searchable: true },
    { name: "graphics", value: "NVIDIA RTX 4050", searchable: true },
    { name: "operating_system", value: "Windows 11 Pro", searchable: true },
    { name: "weight", value: "4.2 lbs", searchable: false },
    { name: "color", value: "Platinum Silver", searchable: true },
    { name: "warranty", value: "1 year", searchable: false }
  ],

  // Tags for search and filtering
  tags: ["laptop", "gaming", "professional", "portable", "high-performance"],

  // SEO and search
  searchKeywords: ["laptop", "dell", "xps", "15", "gaming", "professional"],

  // Images
  images: [
    {
      url: "https://cdn.example.com/dell-xps-15-front.jpg",
      alt: "Dell XPS 15 front view",
      isPrimary: true,
      order: 1
    },
    {
      url: "https://cdn.example.com/dell-xps-15-side.jpg",
      alt: "Dell XPS 15 side view",
      isPrimary: false,
      order: 2
    }
  ],

  // Inventory tracking
  inventory: {
    stockLevel: 45,
    lowStockThreshold: 10,
    reorderPoint: 15,
    warehouseLocation: "WH-EAST-001",
    lastRestocked: ISODate("2024-11-15T10:00:00Z")
  },

  // Ratings and reviews
  ratings: {
    average: NumberDecimal("4.6"),
    count: 1247,
    distribution: {
      "5": 823,
      "4": 312,
      "3": 87,
      "2": 18,
      "1": 7
    }
  },

  // Sales metrics
  salesMetrics: {
    totalSold: 3421,
    revenue: NumberDecimal("5478279.00"),
    viewCount: 45632,
    clickThroughRate: NumberDecimal("3.2"),
    conversionRate: NumberDecimal("7.5"),
    averageOrderValue: NumberDecimal("1599.99")
  },

  // Related products for recommendations
  relatedProducts: ["PROD-LAPTOP-2024-002", "PROD-MOUSE-2024-015"],

  // Status and metadata
  status: "active", // active, discontinued, out_of_stock
  isActive: true,
  isFeatured: true,
  createdAt: ISODate("2024-01-15T10:00:00Z"),
  updatedAt: ISODate("2024-11-20T14:30:00Z"),
  version: 15
}

// Example: Clothing product (different attributes)
{
  _id: ObjectId("..."),
  productId: "PROD-SHIRT-2024-500",
  sku: "NIKE-DRI-FIT-M-BLK",
  name: "Nike Dri-FIT Running Shirt",
  productType: "apparel",
  category: "clothing",
  subcategory: "athletic-wear",
  brand: "Nike",

  pricing: {
    basePrice: NumberDecimal("45.00"),
    currentPrice: NumberDecimal("35.00"),
    currency: "USD"
  },

  // Different attributes for clothing
  attributes: [
    { name: "size", value: "M", searchable: true },
    { name: "color", value: "Black", searchable: true },
    { name: "material", value: "100% Polyester", searchable: true },
    { name: "fit", value: "Athletic", searchable: true },
    { name: "sleeve", value: "Short Sleeve", searchable: true },
    { name: "care", value: "Machine Washable", searchable: false }
  ],

  // Size variants
  variants: [
    { size: "S", sku: "NIKE-DRI-FIT-S-BLK", stock: 23, price: NumberDecimal("35.00") },
    { size: "M", sku: "NIKE-DRI-FIT-M-BLK", stock: 45, price: NumberDecimal("35.00") },
    { size: "L", sku: "NIKE-DRI-FIT-L-BLK", stock: 31, price: NumberDecimal("35.00") },
    { size: "XL", sku: "NIKE-DRI-FIT-XL-BLK", stock: 18, price: NumberDecimal("35.00") }
  ],

  tags: ["athletic", "running", "moisture-wicking", "breathable"],
  inventory: {
    totalStock: 117,
    lowStockThreshold: 20
  },

  status: "active",
  createdAt: ISODate("2024-06-01T10:00:00Z"),
  updatedAt: ISODate("2024-11-20T08:15:00Z")
}
```

### 2. Users Collection

```javascript
{
  _id: ObjectId("..."),
  userId: "USER-2024-123456",
  email: "john.doe@example.com",

  // Profile
  profile: {
    firstName: "John",
    lastName: "Doe",
    dateOfBirth: ISODate("1990-05-15T00:00:00Z"),
    gender: "male",
    location: {
      city: "San Francisco",
      state: "CA",
      country: "USA",
      zipCode: "94102"
    },
    phoneNumber: "+1-415-555-0123"
  },

  // Preferences for personalization
  preferences: {
    favoriteCategories: ["electronics", "books", "sports"],
    favoriteBrands: ["Apple", "Nike", "Sony"],
    priceRange: {
      min: NumberDecimal("0.00"),
      max: NumberDecimal("2000.00")
    },
    interests: ["technology", "fitness", "photography"],
    notificationSettings: {
      email: true,
      sms: false,
      push: true,
      promotions: true,
      recommendations: true
    }
  },

  // Purchase behavior profile
  behaviorProfile: {
    totalOrders: 47,
    totalSpent: NumberDecimal("12450.75"),
    averageOrderValue: NumberDecimal("264.91"),
    lastPurchaseDate: ISODate("2024-11-15T14:30:00Z"),
    purchaseFrequency: "monthly", // daily, weekly, monthly, occasional
    preferredPaymentMethod: "credit_card",
    returnsCount: 3,
    returnRate: NumberDecimal("6.4")
  },

  // Recommendation preferences (updated by ML model)
  recommendationProfile: {
    collaborativeScore: NumberDecimal("0.85"),
    contentBasedScore: NumberDecimal("0.72"),
    hybridWeights: {
      collaborative: NumberDecimal("0.6"),
      contentBased: NumberDecimal("0.3"),
      trending: NumberDecimal("0.1")
    },
    similarUsers: ["USER-2024-234567", "USER-2024-345678"],
    lastUpdated: ISODate("2024-11-20T00:00:00Z")
  },

  // A/B testing assignment
  abTestGroups: [
    {
      testId: "REC-ALGO-V2",
      variant: "B", // A or B
      assignedAt: ISODate("2024-11-01T00:00:00Z")
    }
  ],

  // Wishlist
  wishlist: [
    {
      productId: "PROD-LAPTOP-2024-002",
      addedAt: ISODate("2024-11-10T10:30:00Z"),
      notifyOnDiscount: true
    }
  ],

  // Recently viewed
  recentlyViewed: [
    {
      productId: "PROD-LAPTOP-2024-001",
      viewedAt: ISODate("2024-11-20T15:45:00Z"),
      duration: 120 // seconds
    }
  ],

  // Account info
  accountStatus: "active", // active, suspended, deleted
  membershipTier: "gold", // bronze, silver, gold, platinum
  loyaltyPoints: 2450,

  // Timestamps
  createdAt: ISODate("2023-03-15T10:00:00Z"),
  updatedAt: ISODate("2024-11-20T15:45:00Z"),
  lastLoginAt: ISODate("2024-11-20T15:30:00Z")
}
```

### 3. User Behavior Collection (Time-series tracking)

```javascript
{
  _id: ObjectId("..."),
  behaviorId: "BEH-2024-11-20-789012",
  userId: "USER-2024-123456",
  sessionId: "SESSION-2024-11-20-456789",

  // Event type
  eventType: "product_view", // product_view, search, add_to_cart, purchase, click, rating

  // Product context
  productId: "PROD-LAPTOP-2024-001",
  productCategory: "electronics",
  productType: "laptops",
  productPrice: NumberDecimal("1399.99"),

  // Event details
  details: {
    source: "search_results", // home, search, category, recommendation, email
    position: 3, // Position in list (for relevance tracking)
    query: "gaming laptop under 1500",
    filters: {
      category: "electronics",
      priceRange: { min: 1000, max: 1500 },
      brand: ["Dell", "HP"]
    },
    duration: 120, // Time spent viewing (seconds)
    scrollDepth: 85 // Percentage of page scrolled
  },

  // Context for recommendations
  context: {
    device: "desktop",
    browser: "Chrome",
    platform: "Windows",
    referrer: "https://google.com",
    userAgent: "Mozilla/5.0..."
  },

  // Location
  location: {
    country: "USA",
    city: "San Francisco",
    ipAddress: "192.168.1.100"
  },

  timestamp: ISODate("2024-11-20T15:45:30Z"),

  // For aggregation and analytics
  date: ISODate("2024-11-20T00:00:00Z"),
  hour: 15,
  dayOfWeek: 3 // 0=Sunday, 6=Saturday
}

// Example: Purchase event
{
  _id: ObjectId("..."),
  behaviorId: "BEH-2024-11-20-789013",
  userId: "USER-2024-123456",
  sessionId: "SESSION-2024-11-20-456789",
  eventType: "purchase",

  // Purchase details
  orderId: "ORD-2024-11-20-001234",
  products: [
    {
      productId: "PROD-LAPTOP-2024-001",
      quantity: 1,
      price: NumberDecimal("1399.99")
    }
  ],

  totalAmount: NumberDecimal("1399.99"),
  paymentMethod: "credit_card",

  timestamp: ISODate("2024-11-20T16:00:00Z"),
  date: ISODate("2024-11-20T00:00:00Z")
}
```

### 4. Orders Collection (Transaction Processing)

```javascript
{
  _id: ObjectId("..."),
  orderId: "ORD-2024-11-20-001234",
  userId: "USER-2024-123456",

  // Order items
  items: [
    {
      productId: "PROD-LAPTOP-2024-001",
      sku: "DELL-XPS-15-2024",
      name: "Dell XPS 15 Laptop",
      quantity: 1,
      unitPrice: NumberDecimal("1399.99"),
      discount: NumberDecimal("0.00"),
      tax: NumberDecimal("112.00"),
      total: NumberDecimal("1511.99")
    }
  ],

  // Pricing breakdown
  pricing: {
    subtotal: NumberDecimal("1399.99"),
    tax: NumberDecimal("112.00"),
    shipping: NumberDecimal("0.00"), // Free shipping
    discount: NumberDecimal("0.00"),
    total: NumberDecimal("1511.99"),
    currency: "USD"
  },

  // Shipping information
  shipping: {
    address: {
      firstName: "John",
      lastName: "Doe",
      street: "123 Market St",
      apartment: "Apt 4B",
      city: "San Francisco",
      state: "CA",
      zipCode: "94102",
      country: "USA"
    },
    method: "standard", // standard, express, overnight
    carrier: "FedEx",
    trackingNumber: "1234567890",
    estimatedDelivery: ISODate("2024-11-25T00:00:00Z"),
    actualDelivery: null
  },

  // Payment information
  payment: {
    method: "credit_card",
    cardBrand: "Visa",
    lastFourDigits: "4242",
    transactionId: "TXN-2024-11-20-567890",
    status: "completed", // pending, completed, failed, refunded
    processedAt: ISODate("2024-11-20T16:00:15Z")
  },

  // Order status tracking
  status: "confirmed", // pending, confirmed, processing, shipped, delivered, cancelled, refunded
  statusHistory: [
    {
      status: "pending",
      timestamp: ISODate("2024-11-20T16:00:00Z"),
      note: "Order created"
    },
    {
      status: "confirmed",
      timestamp: ISODate("2024-11-20T16:00:15Z"),
      note: "Payment confirmed"
    }
  ],

  // Fulfillment
  fulfillment: {
    warehouseId: "WH-EAST-001",
    pickedAt: null,
    packedAt: null,
    shippedAt: null,
    deliveredAt: null
  },

  // Customer service
  notes: [],
  customerServiceTickets: [],

  // Timestamps
  createdAt: ISODate("2024-11-20T16:00:00Z"),
  updatedAt: ISODate("2024-11-20T16:00:15Z"),
  version: 2
}
```

### 5. Reviews Collection

```javascript
{
  _id: ObjectId("..."),
  reviewId: "REV-2024-11-20-345678",
  productId: "PROD-LAPTOP-2024-001",
  userId: "USER-2024-123456",
  orderId: "ORD-2024-11-20-001234",

  // Review content
  rating: 5, // 1-5 stars
  title: "Excellent laptop for developers",
  content: "This laptop has exceeded my expectations. The build quality is outstanding...",

  // Review metadata
  pros: ["Fast processor", "Great display", "Excellent keyboard"],
  cons: ["A bit heavy", "Battery life could be better"],

  // Media
  images: [
    {
      url: "https://cdn.example.com/reviews/user-photo-1.jpg",
      caption: "Laptop on my desk"
    }
  ],

  // Verification
  isVerifiedPurchase: true,
  purchaseDate: ISODate("2024-11-20T16:00:00Z"),

  // Helpfulness voting
  helpfulVotes: 23,
  notHelpfulVotes: 2,
  helpfulnessScore: NumberDecimal("0.92"), // 23/(23+2)

  // Moderation
  status: "approved", // pending, approved, rejected, flagged
  moderatedBy: "ADMIN-001",
  moderatedAt: ISODate("2024-11-20T18:00:00Z"),

  // Response from seller
  sellerResponse: {
    content: "Thank you for your feedback! We're glad you love it.",
    respondedAt: ISODate("2024-11-21T10:00:00Z"),
    respondedBy: "SELLER-DELL-001"
  },

  // Timestamps
  createdAt: ISODate("2024-11-20T17:30:00Z"),
  updatedAt: ISODate("2024-11-21T10:00:00Z")
}
```

### 6. Recommendations Collection (Computed Pattern)

Pre-calculated recommendations for fast retrieval.

```javascript
{
  _id: ObjectId("..."),
  userId: "USER-2024-123456",

  // Personalized recommendations by type
  recommendations: {

    // Collaborative filtering: Users who bought X also bought Y
    collaborative: [
      {
        productId: "PROD-LAPTOP-2024-002",
        score: NumberDecimal("0.92"),
        reason: "Based on users with similar purchase history",
        algorithm: "user_based_cf"
      },
      {
        productId: "PROD-MOUSE-2024-015",
        score: NumberDecimal("0.88"),
        reason: "Frequently bought together",
        algorithm: "item_based_cf"
      }
    ],

    // Content-based: Similar to previously viewed/purchased
    contentBased: [
      {
        productId: "PROD-LAPTOP-2024-003",
        score: NumberDecimal("0.85"),
        reason: "Similar to Dell XPS 15",
        matchedAttributes: ["processor", "ram", "screen_size"],
        algorithm: "attribute_similarity"
      }
    ],

    // Trending products in user's categories
    trending: [
      {
        productId: "PROD-HEADPHONES-2024-050",
        score: NumberDecimal("0.78"),
        reason: "Trending in electronics",
        trendScore: NumberDecimal("95.5"),
        algorithm: "trending_boost"
      }
    ],

    // Personalized for user
    personalized: [
      {
        productId: "PROD-CAMERA-2024-025",
        score: NumberDecimal("0.89"),
        reason: "Matches your interests in photography",
        factors: {
          categoryMatch: NumberDecimal("0.9"),
          priceMatch: NumberDecimal("0.85"),
          brandPreference: NumberDecimal("0.92")
        },
        algorithm: "hybrid"
      }
    ],

    // Recently viewed related items
    relatedToRecent: [
      {
        productId: "PROD-LAPTOP-BAG-2024-100",
        score: NumberDecimal("0.87"),
        reason: "Related to recently viewed laptop",
        relatedTo: "PROD-LAPTOP-2024-001"
      }
    ]
  },

  // Metadata
  generatedAt: ISODate("2024-11-20T00:00:00Z"),
  expiresAt: ISODate("2024-11-21T00:00:00Z"),
  version: "v2.1",

  // A/B test variant used
  abTestVariant: "B",

  // Model performance metrics
  metrics: {
    computeTimeMs: 250,
    totalCandidates: 500,
    filteredCandidates: 50,
    finalRecommendations: 20
  }
}
```

### 7. Product Graph Collection (Graph Relationships)

```javascript
{
  _id: ObjectId("..."),
  productId: "PROD-LAPTOP-2024-001",

  // Graph relationships
  relationships: [
    {
      type: "frequently_bought_with",
      relatedProductId: "PROD-MOUSE-2024-015",
      weight: NumberDecimal("0.85"),
      coOccurrences: 342,
      confidence: NumberDecimal("0.76")
    },
    {
      type: "alternative_to",
      relatedProductId: "PROD-LAPTOP-2024-002",
      weight: NumberDecimal("0.78"),
      similarityScore: NumberDecimal("0.82")
    },
    {
      type: "accessory_for",
      relatedProductId: "PROD-LAPTOP-BAG-2024-100",
      weight: NumberDecimal("0.65"),
      coOccurrences: 156
    },
    {
      type: "upgraded_from",
      relatedProductId: "PROD-LAPTOP-2023-050",
      weight: NumberDecimal("0.70"),
      upgradeCount: 89
    }
  ],

  // Category relationships
  categoryPath: ["electronics", "computers", "laptops"],

  // Last updated
  updatedAt: ISODate("2024-11-20T02:00:00Z")
}
```

### 8. Inventory Collection (Real-time tracking)

```javascript
{
  _id: ObjectId("..."),
  productId: "PROD-LAPTOP-2024-001",
  sku: "DELL-XPS-15-2024",

  // Current inventory
  quantity: 45,
  reserved: 8, // In pending orders
  available: 37, // quantity - reserved

  // Thresholds
  lowStockThreshold: 10,
  reorderPoint: 15,
  reorderQuantity: 50,

  // Warehouse locations
  locations: [
    {
      warehouseId: "WH-EAST-001",
      quantity: 30,
      aisle: "A",
      shelf: "15",
      bin: "C"
    },
    {
      warehouseId: "WH-WEST-002",
      quantity: 15,
      aisle: "B",
      shelf: "08",
      bin: "A"
    }
  ],

  // Reorder information
  supplier: {
    supplierId: "SUP-DELL-001",
    leadTimeDays: 14,
    minimumOrderQuantity: 25,
    unitCost: NumberDecimal("1200.00")
  },

  // Recent activity
  lastSale: ISODate("2024-11-20T16:00:00Z"),
  lastRestocked: ISODate("2024-11-15T10:00:00Z"),

  // Timestamps
  updatedAt: ISODate("2024-11-20T16:00:15Z"),
  version: 234
}
```

### 9. A/B Tests Collection

```javascript
{
  _id: ObjectId("..."),
  testId: "REC-ALGO-V2",
  name: "Recommendation Algorithm V2",
  description: "Testing new hybrid recommendation algorithm",

  // Test configuration
  status: "active", // draft, active, paused, completed
  startDate: ISODate("2024-11-01T00:00:00Z"),
  endDate: ISODate("2024-12-01T00:00:00Z"),

  // Variants
  variants: [
    {
      variant: "A",
      name: "Control - Current Algorithm",
      allocation: NumberDecimal("0.5"), // 50% of users
      config: {
        algorithm: "hybrid_v1",
        weights: {
          collaborative: NumberDecimal("0.5"),
          contentBased: NumberDecimal("0.4"),
          trending: NumberDecimal("0.1")
        }
      }
    },
    {
      variant: "B",
      name: "New Algorithm",
      allocation: NumberDecimal("0.5"), // 50% of users
      config: {
        algorithm: "hybrid_v2",
        weights: {
          collaborative: NumberDecimal("0.6"),
          contentBased: NumberDecimal("0.3"),
          trending: NumberDecimal("0.1")
        },
        useDeepLearning: true
      }
    }
  ],

  // Metrics being tracked
  metrics: {
    primary: "click_through_rate",
    secondary: ["conversion_rate", "revenue_per_user", "engagement_time"]
  },

  // Current results
  results: {
    variantA: {
      users: 15234,
      clicks: 3456,
      purchases: 789,
      revenue: NumberDecimal("234567.89"),
      clickThroughRate: NumberDecimal("22.68"),
      conversionRate: NumberDecimal("5.18")
    },
    variantB: {
      users: 15189,
      clicks: 3892,
      purchases: 891,
      revenue: NumberDecimal("267890.12"),
      clickThroughRate: NumberDecimal("25.62"),
      conversionRate: NumberDecimal("5.87")
    }
  },

  createdAt: ISODate("2024-10-28T10:00:00Z"),
  updatedAt: ISODate("2024-11-20T23:59:59Z")
}
```

## Implementation Details

### Key Features Implemented

1. **Flexible Product Schema (Attribute Pattern)**
   - Products with varying attributes
   - Dynamic attribute filtering and search
   - Type-specific product handling

2. **User Behavior Tracking**
   - Real-time event streaming
   - Session-based analytics
   - Conversion funnel tracking

3. **Recommendation Algorithms**
   - Collaborative filtering (user-based and item-based)
   - Content-based filtering (attribute similarity)
   - Hybrid approach with configurable weights
   - Pre-computed recommendations (Computed Pattern)

4. **Search and Discovery**
   - Full-text search with weighted fields
   - Auto-complete suggestions
   - Faceted search and filtering
   - Relevance scoring

5. **Order Processing**
   - Multi-document ACID transactions
   - Inventory reservation
   - Payment processing integration
   - Order status tracking

6. **Real-time Capabilities**
   - Change streams for inventory alerts
   - Low stock notifications
   - Price change alerts
   - Real-time analytics

7. **A/B Testing Framework**
   - Variant allocation
   - Metrics tracking
   - Statistical analysis

8. **Analytics and Insights**
   - Best sellers by category
   - Trending products
   - User segmentation
   - Revenue analytics

## Machine Learning Integration

### Recommendation Model Pipeline

```
┌─────────────────────────────────────────────────────────────┐
│                     Offline Processing                       │
│                   (Batch - Daily/Hourly)                     │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. Feature Engineering                                      │
│     ├── User features: purchase history, behavior patterns  │
│     ├── Product features: attributes, category, price       │
│     └── Interaction features: views, clicks, purchases      │
│                                                              │
│  2. Model Training                                           │
│     ├── Collaborative Filtering (Matrix Factorization)      │
│     ├── Content-Based (Cosine Similarity)                   │
│     └── Deep Learning (Neural Collaborative Filtering)      │
│                                                              │
│  3. Generate Recommendations                                 │
│     ├── Compute similarity matrices                         │
│     ├── Score candidates                                     │
│     └── Store in recommendations collection                 │
│                                                              │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Online Processing                         │
│                  (Real-time - < 200ms)                       │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. Retrieve Pre-computed Recommendations                    │
│     └── Query recommendations collection                     │
│                                                              │
│  2. Real-time Personalization                                │
│     ├── Apply user context (time, device, location)         │
│     ├── Filter out-of-stock items                           │
│     ├── Apply business rules (promotions, margins)          │
│     └── Diversify results                                    │
│                                                              │
│  3. Re-rank and Return                                       │
│     └── Final scoring with real-time signals                │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Performance Optimizations

### Indexes

```javascript
// Products - Core collection
db.products.createIndex({ productId: 1 }, { unique: true })
db.products.createIndex({ sku: 1 }, { unique: true })
db.products.createIndex({ category: 1, subcategory: 1, status: 1 })
db.products.createIndex({ brand: 1, status: 1 })
db.products.createIndex({ "pricing.currentPrice": 1, status: 1 })
db.products.createIndex({ tags: 1 })
db.products.createIndex({ status: 1, "ratings.average": -1 })
db.products.createIndex({ status: 1, "salesMetrics.totalSold": -1 })

// Text search index with weights
db.products.createIndex({
  name: "text",
  description: "text",
  "attributes.value": "text",
  tags: "text",
  searchKeywords: "text"
}, {
  weights: {
    name: 10,
    tags: 5,
    searchKeywords: 5,
    "attributes.value": 3,
    description: 1
  },
  name: "product_text_search"
})

// Attribute filtering (for flexible queries)
db.products.createIndex({ "attributes.name": 1, "attributes.value": 1 })

// Users - Shard key
db.users.createIndex({ userId: 1 }, { unique: true })
db.users.createIndex({ email: 1 }, { unique: true })
db.users.createIndex({ "preferences.favoriteCategories": 1 })
db.users.createIndex({ "behaviorProfile.lastPurchaseDate": -1 })

// User Behavior - Time-series
db.user_behavior.createIndex({ userId: 1, timestamp: -1 })
db.user_behavior.createIndex({ productId: 1, eventType: 1, timestamp: -1 })
db.user_behavior.createIndex({ eventType: 1, date: -1 })
db.user_behavior.createIndex({ sessionId: 1, timestamp: 1 })
db.user_behavior.createIndex({ date: 1, hour: 1 }) // For analytics

// Orders
db.orders.createIndex({ orderId: 1 }, { unique: true })
db.orders.createIndex({ userId: 1, createdAt: -1 })
db.orders.createIndex({ status: 1, createdAt: -1 })
db.orders.createIndex({ "items.productId": 1 })
db.orders.createIndex({ createdAt: -1 })

// Reviews
db.reviews.createIndex({ productId: 1, status: 1, createdAt: -1 })
db.reviews.createIndex({ userId: 1, createdAt: -1 })
db.reviews.createIndex({ reviewId: 1 }, { unique: true })
db.reviews.createIndex({ status: 1, helpfulnessScore: -1 })

// Recommendations - Pre-computed
db.recommendations.createIndex({ userId: 1 }, { unique: true })
db.recommendations.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }) // TTL index

// Product Graph
db.product_graph.createIndex({ productId: 1 }, { unique: true })
db.product_graph.createIndex({ "relationships.relatedProductId": 1 })
db.product_graph.createIndex({ "relationships.type": 1, "relationships.weight": -1 })

// Inventory - Real-time tracking
db.inventory.createIndex({ productId: 1 }, { unique: true })
db.inventory.createIndex({ quantity: 1, lowStockThreshold: 1 })
db.inventory.createIndex({ "locations.warehouseId": 1 })

// A/B Tests
db.ab_tests.createIndex({ testId: 1 }, { unique: true })
db.ab_tests.createIndex({ status: 1, startDate: 1, endDate: 1 })
```

### Sharding Strategy

```javascript
// Enable sharding
sh.enableSharding("ecommerce")

// Shard users by hashed userId for even distribution
sh.shardCollection("ecommerce.users", { userId: "hashed" })

// Shard user_behavior by userId (co-located with users)
sh.shardCollection("ecommerce.user_behavior", {
  userId: "hashed",
  timestamp: 1
})

// Shard orders by userId (co-located with users)
sh.shardCollection("ecommerce.orders", { userId: "hashed" })

// Products - shard by productId (hashed)
sh.shardCollection("ecommerce.products", { productId: "hashed" })

// Recommendations - shard by userId (co-located with users)
sh.shardCollection("ecommerce.recommendations", { userId: "hashed" })
```

### Caching Strategy

```javascript
// Multi-level caching
const cacheStrategy = {

  // L1: Application cache (in-memory)
  l1: {
    products: "1 hour",
    recommendations: "5 minutes",
    inventory: "30 seconds"
  },

  // L2: Redis cache
  l2: {
    products: "6 hours",
    userProfile: "1 hour",
    recommendations: "15 minutes",
    bestSellers: "5 minutes"
  },

  // Cache invalidation
  invalidation: {
    products: "on_update", // Change streams
    inventory: "on_update", // Change streams
    recommendations: "TTL", // Time-based
    bestSellers: "TTL" // Time-based
  }
}
```

## Running the System

### Prerequisites

```bash
npm install mongodb
```

### Setup

```bash
# Start MongoDB (replica set required for transactions and change streams)
mongod --replSet rs0

# Initialize replica set
mongosh --eval "rs.initiate()"

# Run the recommendation engine
node recommendation-engine.js
```

## API Examples

### Search Products

```javascript
// Text search with filters
const results = await searchProducts({
  query: "gaming laptop",
  filters: {
    category: "electronics",
    priceRange: { min: 1000, max: 2000 },
    brands: ["Dell", "HP"],
    minRating: 4.0
  },
  sort: "relevance", // relevance, price_asc, price_desc, rating, popular
  limit: 20,
  page: 1
});
```

### Get Recommendations

```javascript
// Get personalized recommendations
const recommendations = await getRecommendations({
  userId: "USER-2024-123456",
  types: ["collaborative", "contentBased", "trending"],
  limit: 10,
  excludeViewed: true
});
```

### Place Order

```javascript
// Place order with transaction
const order = await placeOrder({
  userId: "USER-2024-123456",
  items: [
    { productId: "PROD-LAPTOP-2024-001", quantity: 1 }
  ],
  shippingAddress: { /* address */ },
  paymentMethod: "credit_card"
});
```

## Monitoring and Analytics

### Key Metrics

```javascript
// Real-time dashboard metrics
const metrics = {

  // Product metrics
  totalProducts: 50000,
  activeProducts: 45000,
  outOfStock: 1200,
  lowStock: 3800,

  // User metrics
  activeUsers: 125000,
  dailyActiveUsers: 15000,
  newUsers: 450,

  // Recommendation metrics
  recommendationsServed: 2.5M, // per day
  clickThroughRate: "24.5%",
  conversionRate: "5.8%",

  // Order metrics
  ordersToday: 3450,
  averageOrderValue: "$264.50",
  revenueToday: "$912,525"
};
```

### Analytics Queries

```javascript
// Top selling products (last 30 days)
db.user_behavior.aggregate([
  {
    $match: {
      eventType: "purchase",
      timestamp: { $gte: new Date(Date.now() - 30*24*60*60*1000) }
    }
  },
  { $unwind: "$products" },
  {
    $group: {
      _id: "$products.productId",
      totalSold: { $sum: "$products.quantity" },
      revenue: { $sum: "$products.price" }
    }
  },
  { $sort: { totalSold: -1 } },
  { $limit: 10 },
  {
    $lookup: {
      from: "products",
      localField: "_id",
      foreignField: "productId",
      as: "product"
    }
  }
])

// Recommendation effectiveness by algorithm
db.user_behavior.aggregate([
  {
    $match: {
      eventType: "click",
      "details.source": "recommendation",
      timestamp: { $gte: new Date(Date.now() - 7*24*60*60*1000) }
    }
  },
  {
    $group: {
      _id: "$details.algorithm",
      clicks: { $sum: 1 },
      impressions: { $sum: 1 }
    }
  },
  {
    $lookup: {
      from: "user_behavior",
      let: { algo: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$details.algorithm", "$$algo"] },
                { $eq: ["$eventType", "purchase"] }
              ]
            }
          }
        },
        { $count: "purchases" }
      ],
      as: "purchases"
    }
  },
  {
    $project: {
      algorithm: "$_id",
      clicks: 1,
      purchases: { $arrayElemAt: ["$purchases.purchases", 0] },
      conversionRate: {
        $multiply: [
          { $divide: [
            { $arrayElemAt: ["$purchases.purchases", 0] },
            "$clicks"
          ]},
          100
        ]
      }
    }
  }
])
```

## Production Checklist

- [x] Flexible product schema with Attribute Pattern
- [x] Polymorphic pattern for different product types
- [x] Computed pattern for pre-calculated recommendations
- [x] Text search with weighted fields
- [x] Comprehensive indexing strategy
- [x] Sharding configuration for scalability
- [x] Multi-document transactions for orders
- [x] Change streams for real-time updates
- [x] User behavior tracking
- [x] Collaborative filtering algorithm
- [x] Content-based filtering algorithm
- [x] Hybrid recommendation approach
- [x] A/B testing framework
- [x] Product graph for relationships
- [x] Inventory management with alerts
- [x] Order processing pipeline
- [x] Reviews and ratings system
- [x] Analytics and reporting
- [x] Caching strategy
- [x] Error handling and validation
- [x] Performance monitoring
- [x] Security: authentication, authorization
- [x] Data privacy compliance (GDPR)

## Expected Performance

- **Product Search**: < 50ms (with proper indexes)
- **Recommendations**: < 100ms (pre-computed)
- **Order Processing**: < 200ms (including transaction)
- **Inventory Update**: < 10ms
- **Change Stream Latency**: < 100ms
- **Throughput**: 50,000+ requests/second
- **Availability**: 99.99% uptime

## Related Documentation

- MongoDB Attribute Pattern: https://www.mongodb.com/blog/post/building-with-patterns-the-attribute-pattern
- MongoDB Computed Pattern: https://www.mongodb.com/blog/post/building-with-patterns-the-computed-pattern
- Text Search: https://docs.mongodb.com/manual/text-search/
- Aggregation Framework: https://docs.mongodb.com/manual/aggregation/
- Change Streams: https://docs.mongodb.com/manual/changeStreams/
- Transactions: https://docs.mongodb.com/manual/core/transactions/
- Sharding: https://docs.mongodb.com/manual/sharding/

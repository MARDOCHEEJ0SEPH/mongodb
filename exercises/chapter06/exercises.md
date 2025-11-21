# Chapter 6 Exercises: Aggregation Framework

## Overview
Master MongoDB's powerful aggregation pipeline for data transformation and analysis.

## Exercise 1: Pipeline Basics ($match, $project, $sort, $limit)
**Difficulty**: Basic | **Time**: 30min
**Objective**: Master fundamental aggregation pipeline stages

### Tasks
1. Import sample sales data
2. Build basic pipelines using $match, $project, $sort, $limit
3. Practice stage ordering and understand its impact
4. Implement pagination patterns

### Success Criteria
- [ ] Can build multi-stage pipelines
- [ ] Understand stage order importance
- [ ] Master basic operators
- [ ] Pagination works correctly

---

## Exercise 2: Grouping and Aggregation ($group)
**Difficulty**: Intermediate | **Time**: 45min
**Objective**: Master data grouping and statistical aggregation

### Tasks
1. Group data by single and multiple fields
2. Calculate totals, averages, min/max values
3. Count documents and build arrays
4. Group by date components

### Success Criteria
- [ ] All accumulator operators mastered
- [ ] Multi-field grouping works
- [ ] Date-based grouping understood
- [ ] Complex statistics calculated

---

## Exercise 3: Array Operations ($unwind)
**Difficulty**: Intermediate | **Time**: 45min
**Objective**: Deconstruct and analyze array elements

### Tasks
1. Unwind arrays to analyze individual elements
2. Preserve empty arrays and nulls
3. Include array indexes
4. Reconstruct arrays after analysis

### Success Criteria
- [ ] $unwind behavior understood
- [ ] Array analysis complete
- [ ] Options properly used
- [ ] Can unwind and re-group

---

## Exercise 4: Joining Collections ($lookup)
**Difficulty**: Advanced | **Time**: 60min
**Objective**: Perform joins across collections

### Tasks
1. Basic $lookup with single field matching
2. Pipeline $lookup for complex joins
3. Multiple lookups in one aggregation
4. Self-joins for hierarchical data
5. $graphLookup for recursive relationships

### Success Criteria
- [ ] Basic lookups work
- [ ] Pipeline lookups mastered
- [ ] Multiple collections joined
- [ ] Hierarchical data traversed

---

## Exercise 5: Complex Operators and Expressions
**Difficulty**: Advanced | **Time**: 60min
**Objective**: Use conditional logic and complex expressions

### Tasks
1. Implement $cond and $switch for conditional logic
2. String operations (concat, substr, case conversion)
3. Date arithmetic and formatting
4. Array operations ($filter, $map, $reduce)

### Success Criteria
- [ ] Conditional logic implemented
- [ ] String operations mastered
- [ ] Date manipulation works
- [ ] Array operators understood

---

## Exercise 6: $facet - Multi-Pipeline Aggregation
**Difficulty**: Advanced | **Time**: 45min
**Objective**: Run multiple aggregations simultaneously

### Tasks
1. Build sales dashboard with multiple metrics
2. Calculate statistics, breakdowns, and trends
3. Optimize facet performance
4. Structure output for UI consumption

### Success Criteria
- [ ] Multiple pipelines execute together
- [ ] Dashboard data complete
- [ ] Performance acceptable
- [ ] Output well-structured

---

## Exercise 7: $bucket and $bucketAuto
**Difficulty**: Intermediate | **Time**: 40min
**Objective**: Categorize data into ranges

### Tasks
1. Create price range analysis with $bucket
2. Use $bucketAuto for automatic categorization
3. Analyze distribution patterns
4. Generate histogram data

### Success Criteria
- [ ] Manual buckets work
- [ ] Auto-bucketing understood
- [ ] Categories meaningful
- [ ] Distribution analyzed

---

## Exercise 8: Aggregation Performance Optimization
**Difficulty**: Advanced | **Time**: 60min
**Objective**: Optimize pipeline performance

### Tasks
1. Optimize stage ordering (match early, project early)
2. Verify index usage with explain()
3. Use allowDiskUse for large datasets
4. Benchmark different approaches
5. Compare aggregation vs find performance

### Success Criteria
- [ ] Pipeline optimized
- [ ] Indexes utilized
- [ ] Memory limits understood
- [ ] Performance benchmarked

---

## Exercise 9: Real-Time Analytics System
**Difficulty**: Advanced | **Time**: 90min
**Objective**: Build production analytics pipeline

### Tasks
1. Design real-time sales dashboard
2. Implement materialized views
3. Create incremental aggregations
4. Optimize for concurrent users
5. Meet sub-100ms query times

### Success Criteria
- [ ] Dashboard metrics calculated
- [ ] Performance requirements met
- [ ] Scales with data growth
- [ ] Real-time updates work

---

## Exercise 10: Business Intelligence Queries
**Difficulty**: Advanced | **Time**: 120min
**Objective**: Solve complex analytical problems

### Challenges
1. Cohort analysis with retention tracking
2. Moving averages (7-day, 30-day)
3. Funnel analysis with conversion rates
4. RFM customer segmentation
5. Year-over-year seasonal trends

### Success Criteria
- [ ] All analyses implemented
- [ ] Results accurate
- [ ] Performance optimized
- [ ] Business insights generated

---

## Additional Resources
- MongoDB Aggregation Documentation
- Pipeline Optimization Guide
- Building with Patterns series
- solutions.md for detailed implementations

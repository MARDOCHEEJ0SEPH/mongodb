# Formula Reference Guide - MongoDB Developer Playbook

## 📋 Table of Contents

1. [Overview](#overview)
2. [Dashboard Formulas](#dashboard-formulas)
3. [Project Planning Formulas](#project-planning-formulas)
4. [Schema Design Formulas](#schema-design-formulas)
5. [Performance Metrics Formulas](#performance-metrics-formulas)
6. [Index Strategy Formulas](#index-strategy-formulas)
7. [Development Checklist Formulas](#development-checklist-formulas)
8. [Cost Calculator Formulas](#cost-calculator-formulas)
9. [Capacity Planning Formulas](#capacity-planning-formulas)
10. [Use Case Selector Formulas](#use-case-selector-formulas)
11. [Named Ranges](#named-ranges)
12. [Error Handling](#error-handling)
13. [Formula Optimization](#formula-optimization)
14. [Troubleshooting](#troubleshooting)

---

## Overview

This guide provides a complete reference for all formulas used in the MongoDB Developer Playbook. Each formula includes:

- **Purpose**: What the formula calculates
- **Location**: Where it's used (Worksheet, Cell range)
- **Formula**: The exact Excel formula
- **Explanation**: How the formula works
- **Example**: Sample data and result
- **Notes**: Important considerations

### Formula Notation

- **A1, B2, C3**: Cell references
- **A1:A10**: Range reference
- **$A$1**: Absolute reference (locked)
- **$A1**: Column locked, row relative
- **A$1**: Row locked, column relative
- **Named_Range**: Named range reference

### Excel Functions Used

| Function | Category | Purpose |
|----------|----------|---------|
| SUM | Math | Add numbers |
| AVERAGE | Statistical | Calculate mean |
| COUNT | Statistical | Count numbers |
| COUNTA | Statistical | Count non-empty cells |
| COUNTIF | Statistical | Count cells meeting criteria |
| IF | Logical | Conditional logic |
| AND | Logical | Multiple conditions (all true) |
| OR | Logical | Multiple conditions (any true) |
| VLOOKUP | Lookup | Vertical lookup |
| INDEX | Lookup | Return cell value by position |
| MATCH | Lookup | Find position of value |
| PERCENTILE | Statistical | Calculate percentile |
| POWER | Math | Exponentiation |
| ROUNDUP | Math | Round up |
| TODAY | Date | Current date |
| NOW | Date | Current date and time |
| DATEDIF | Date | Date difference |
| TEXT | Text | Format value as text |
| CONCATENATE | Text | Join text strings |

---

## Dashboard Formulas

### Formula 1: Overall Progress Percentage

**Purpose**: Calculate overall project completion percentage

**Location**: Dashboard, Cell B5

**Formula**:
```excel
=COUNTIF('Project Planning'!H:H,"Completed")/COUNTA('Project Planning'!H:H)*100
```

**Explanation**:
- `COUNTIF('Project Planning'!H:H,"Completed")`: Counts tasks with status "Completed"
- `COUNTA('Project Planning'!H:H)`: Counts all non-empty cells in status column
- Divides completed by total and multiplies by 100 for percentage

**Example**:
- 25 completed tasks out of 50 total = 50%

**Notes**:
- Assumes Status column is H in Project Planning worksheet
- Excludes header row automatically (headers aren't "Completed")
- Returns percentage as number (format cell as percentage)

---

### Formula 2: Days Remaining in Project

**Purpose**: Calculate days until project end date

**Location**: Dashboard, Cell B6

**Formula**:
```excel
=B3-TODAY()
```

**Explanation**:
- `B3`: Cell containing project end date
- `TODAY()`: Current date
- Subtraction gives number of days

**Example**:
- End Date: 12/31/2024
- Today: 11/21/2024
- Result: 40 days

**Alternative** (with conditional):
```excel
=IF(B3>TODAY(),B3-TODAY(),"Project Complete")
```

**Notes**:
- Returns negative if past due
- TODAY() updates automatically each day
- Format result as Number (not Date)

---

### Formula 3: Budget Variance

**Purpose**: Calculate difference between budgeted and actual costs

**Location**: Dashboard, Cell B10

**Formula**:
```excel
='Cost Calculator'!B20-B9
```

**Explanation**:
- `'Cost Calculator'!B20`: Actual monthly cost from Cost Calculator
- `B9`: Budgeted amount (input cell)
- Positive result = under budget, Negative = over budget

**Example**:
- Budget: $5,000
- Actual: $4,500
- Variance: $500 (under budget)

**Percentage Variance**:
```excel
=('Cost Calculator'!B20-B9)/B9*100
```

**Notes**:
- Positive variance is good (under budget)
- Apply conditional formatting: Green if positive, Red if negative

---

### Formula 4: Risk Score Aggregation

**Purpose**: Calculate overall project risk score

**Location**: Dashboard, Cell B12

**Formula**:
```excel
=SUMPRODUCT(('Project Planning'!I:I="High")*10,('Project Planning'!I:I="Medium")*5,('Project Planning'!I:I="Low")*1)
```

**Simplified Alternative**:
```excel
=COUNTIF('Project Planning'!I:I,"High")*10+COUNTIF('Project Planning'!I:I,"Medium")*5+COUNTIF('Project Planning'!I:I,"Low")*1
```

**Explanation**:
- Counts High priority items × 10 points
- Counts Medium priority items × 5 points
- Counts Low priority items × 1 point
- Sums all points

**Risk Rating** (add another cell):
```excel
=IF(B12>100,"Critical",IF(B12>50,"High",IF(B12>20,"Medium","Low")))
```

**Example**:
- 5 High + 10 Medium + 15 Low = 50 + 50 + 15 = 115 points = Critical

---

### Formula 5: Phase Status Indicator

**Purpose**: Identify current project phase

**Location**: Dashboard, Cell B7

**Formula**:
```excel
=INDEX('Project Planning'!C:C,MATCH(TRUE,('Project Planning'!H:H<>"Completed")*('Project Planning'!H:H<>""),0))
```

**Simpler Alternative**:
```excel
=IF(COUNTIF('Project Planning'!C:C,"Planning")>0,"Planning",IF(COUNTIF('Project Planning'!C:C,"Design")>0,"Design",IF(COUNTIF('Project Planning'!C:C,"Development")>0,"Development","Deployment")))
```

**Explanation**:
- Looks for first non-completed task
- Returns the phase name of that task

**Example**:
- If Development tasks are incomplete, returns "Development"

---

### Formula 6: Performance Summary

**Purpose**: Average latency from Performance Metrics

**Location**: Dashboard, Cell B14

**Formula**:
```excel
=AVERAGE('Performance Metrics'!C:C)
```

**With Error Handling**:
```excel
=IFERROR(AVERAGE('Performance Metrics'!C:C),"No Data")
```

**Explanation**:
- Calculates mean of all latency values
- IFERROR returns "No Data" if no metrics exist

**Example**:
- Latencies: 50ms, 75ms, 100ms, 125ms
- Average: 87.5ms

---

## Project Planning Formulas

### Formula 7: Task Duration

**Purpose**: Calculate number of days for a task

**Location**: Project Planning, Column G (Duration)

**Formula** (in cell G2):
```excel
=F2-E2
```

**Explanation**:
- `F2`: End date
- `E2`: Start date
- Result: Number of days

**Example**:
- Start: 11/01/2024
- End: 11/15/2024
- Duration: 14 days

**With Validation**:
```excel
=IF(AND(E2<>"",F2<>""),F2-E2,"")
```

**Notes**:
- Format as Number with "days" custom format: `0" days"`
- Copy formula down column G

---

### Formula 8: Phase Completion Percentage

**Purpose**: Calculate percentage of tasks completed in a phase

**Location**: Project Planning, Summary section

**Formula** (for Planning phase):
```excel
=COUNTIFS(C:C,"Planning",H:H,"Completed")/COUNTIF(C:C,"Planning")*100
```

**Explanation**:
- `COUNTIFS(C:C,"Planning",H:H,"Completed")`: Counts Planning tasks that are Completed
- `COUNTIF(C:C,"Planning")`: Counts all Planning tasks
- Divides and multiplies by 100

**Example**:
- 5 of 10 Planning tasks completed = 50%

**For All Phases**:
```excel
Planning: =COUNTIFS(C:C,"Planning",H:H,"Completed")/COUNTIF(C:C,"Planning")*100
Design: =COUNTIFS(C:C,"Design",H:H,"Completed")/COUNTIF(C:C,"Design")*100
Development: =COUNTIFS(C:C,"Development",H:H,"Completed")/COUNTIF(C:C,"Development")*100
Testing: =COUNTIFS(C:C,"Testing",H:H,"Completed")/COUNTIF(C:C,"Testing")*100
Deployment: =COUNTIFS(C:C,"Deployment",H:H,"Completed")/COUNTIF(C:C,"Deployment")*100
```

---

### Formula 9: Critical Path Identification

**Purpose**: Identify tasks on critical path (longest duration)

**Location**: Project Planning, Column K

**Formula** (in cell K2):
```excel
=IF(G2=MAX($G$2:$G$100),"Critical Path","")
```

**Explanation**:
- Checks if duration equals maximum duration
- Marks as "Critical Path" if true

**More Complex** (considering dependencies):
```excel
=IF(AND(G2>=AVERAGE($G$2:$G$100)*1.5,J2=""),	"Critical Path","")
```

**Notes**:
- Critical path = tasks that delay project if delayed
- Apply red conditional formatting

---

### Formula 10: Milestone Achievement

**Purpose**: Track if milestone was met on time

**Location**: Project Planning, Column L

**Formula** (in cell L2):
```excel
=IF(AND(H2="Completed",F2<=F2),"Met",IF(AND(H2="Completed",F2>F2),"Late",IF(F2<TODAY(),"Missed","Pending")))
```

**Simplified**:
```excel
=IF(H2="Completed",IF(F2<=F2,"Met","Late"),"Pending")
```

**Explanation**:
- If completed on/before end date: "Met"
- If completed after end date: "Late"
- If not completed and past due: "Missed"
- Otherwise: "Pending"

---

## Schema Design Formulas

### Formula 11: Document Size Estimator

**Purpose**: Estimate document size based on field counts

**Location**: Schema Design, Cell D10

**Formula**:
```excel
=(B10*50+C10*4+D10*100+E10*20)/1024
```

**Explanation**:
- `B10`: Number of string fields × 50 bytes avg
- `C10`: Number of integer fields × 4 bytes
- `D10`: Number of array fields × 100 bytes avg
- `E10`: Number of embedded docs × 20 bytes avg
- Divided by 1024 to convert to KB

**Example**:
- 10 strings, 5 ints, 2 arrays, 1 embedded = (500+20+200+20)/1024 = 0.72 KB

**Notes**:
- Estimates are approximate
- Actual size depends on data values
- Add 15% overhead: `=formula*1.15`

---

### Formula 12: Collection Size Calculator

**Purpose**: Calculate total collection storage size

**Location**: Schema Design, Cell F10

**Formula**:
```excel
=D10*E10/1024
```

**Explanation**:
- `D10`: Average document size (KB)
- `E10`: Number of documents
- Divided by 1024 to convert to MB

**With Growth**:
```excel
=D10*E10*(1+G10)/1024
```
Where `G10` is growth rate percentage

**Example**:
- Doc size: 2 KB
- Count: 1,000,000 docs
- Size: 2 × 1,000,000 / 1024 = 1,953 MB ≈ 1.9 GB

---

### Formula 13: Pattern Fit Score

**Purpose**: Score how well a pattern fits the use case

**Location**: Schema Design, Pattern Matrix

**Formula** (example for Embedded Documents pattern):
```excel
=IF(AND(B5="Low",C5="Read Heavy",D5="Simple"),10,IF(AND(B5="Medium",C5="Balanced"),7,IF(B5="High",3,5)))
```

**Weighted Scoring**:
```excel
=(DataVolume_Score*0.3)+(Complexity_Score*0.3)+(Performance_Score*0.4)
```

**Explanation**:
- Multiple criteria evaluated
- Each criterion has a weight
- Higher score = better fit

**Example**:
- Data Volume Low (10 pts) × 0.3 = 3
- Complexity Simple (10 pts) × 0.3 = 3
- Performance Good (8 pts) × 0.4 = 3.2
- Total: 9.2 out of 10

---

### Formula 14: Relationship Complexity Score

**Purpose**: Calculate complexity of data relationships

**Location**: Schema Design, Cell H15

**Formula**:
```excel
=(B15*1)+(C15*2)+(D15*5)
```

**Explanation**:
- `B15`: One-to-One relationships × 1 (simple)
- `C15`: One-to-Many relationships × 2 (moderate)
- `D15`: Many-to-Many relationships × 5 (complex)

**Rating**:
```excel
=IF(H15<5,"Simple",IF(H15<15,"Moderate","Complex"))
```

**Example**:
- 2 one-to-one, 3 one-to-many, 1 many-to-many = 2+6+5 = 13 = Moderate

---

## Performance Metrics Formulas

### Formula 15: Average Latency

**Purpose**: Calculate mean query latency

**Location**: Performance Metrics, Summary section

**Formula**:
```excel
=AVERAGE(C2:C1000)
```

**By Operation Type**:
```excel
=AVERAGEIF(B:B,"Query",C:C)
```

**Explanation**:
- AVERAGE: Simple mean of all values
- AVERAGEIF: Mean of specific operation type

**Example**:
- Latencies: 50, 75, 100, 125
- Average: 87.5ms

---

### Formula 16: Percentile Calculations (P95, P99)

**Purpose**: Calculate 95th and 99th percentile latency

**Location**: Performance Metrics, Summary section

**Formula P95**:
```excel
=PERCENTILE(C2:C1000,0.95)
```

**Formula P99**:
```excel
=PERCENTILE(C2:C1000,0.99)
```

**Explanation**:
- P95: 95% of requests faster than this value
- P99: 99% of requests faster than this value
- Critical for SLA compliance

**Example**:
- P95 = 200ms means 95% of queries complete under 200ms
- P99 = 500ms means 99% of queries complete under 500ms

**Notes**:
- Use PERCENTILE.INC (inclusive) or PERCENTILE.EXC (exclusive)
- P99 more important for user experience

---

### Formula 17: SLA Compliance Percentage

**Purpose**: Calculate percentage of requests meeting SLA

**Location**: Performance Metrics, Cell B25

**Formula**:
```excel
=COUNTIF(C2:C1000,"<200")/COUNT(C2:C1000)*100
```

**Explanation**:
- Counts latencies under 200ms (SLA threshold)
- Divides by total count
- Multiplies by 100 for percentage

**Target-Based**:
```excel
=COUNTIF(C2:C1000,"<"&B24)/COUNT(C2:C1000)*100
```
Where `B24` contains SLA target

**Example**:
- SLA: < 200ms
- 950 of 1000 requests met SLA
- Compliance: 95%

---

### Formula 18: Throughput Calculation

**Purpose**: Calculate operations per second

**Location**: Performance Metrics, Cell B26

**Formula**:
```excel
=COUNTA(A2:A1000)/((MAX(A2:A1000)-MIN(A2:A1000))*24*60*60)
```

**Explanation**:
- Count of operations divided by time period in seconds
- Assumes column A has timestamps

**Simplified** (if you have time period in hours):
```excel
=COUNTA(A2:A1000)/(B20*3600)
```
Where `B20` is time period in hours

**Example**:
- 10,000 operations in 1 hour
- Throughput: 10,000 / 3600 = 2.78 ops/sec

---

### Formula 19: Performance Rating

**Purpose**: Categorize performance based on latency

**Location**: Performance Metrics, Column E

**Formula** (in cell E2):
```excel
=IF(C2<100,"Excellent",IF(C2<200,"Good",IF(C2<500,"Fair",IF(C2<1000,"Poor","Critical"))))
```

**Explanation**:
- Nested IF statements evaluate latency thresholds
- Returns text rating

**Thresholds**:
- Excellent: < 100ms
- Good: 100-199ms
- Fair: 200-499ms
- Poor: 500-999ms
- Critical: ≥ 1000ms

**Example**:
- Latency: 150ms → "Good"

---

### Formula 20: Bottleneck Detection

**Purpose**: Identify slow operations

**Location**: Performance Metrics, Column F

**Formula** (in cell F2):
```excel
=IF(C2>AVERAGE($C$2:$C$1000)*2,"Bottleneck","Normal")
```

**Explanation**:
- Compares latency to average
- Flags if 2× slower than average

**Example**:
- Average: 100ms
- Current: 250ms
- Result: "Bottleneck"

---

## Index Strategy Formulas

### Formula 21: Index Size Estimation

**Purpose**: Estimate index storage size

**Location**: Index Strategy, Column E

**Formula** (in cell E2):
```excel
=(D2*15/100)*C2/1024
```

**Explanation**:
- `D2`: Document count
- `15/100`: Index overhead (15% of doc size)
- `C2`: Average document size (KB)
- Divided by 1024 for MB

**More Accurate**:
```excel
=(D2*(FieldCount*50))/1024/1024
```
Where FieldCount is number of indexed fields

**Example**:
- 1M documents × 15% overhead × 2KB = 300MB index size

---

### Formula 22: Index Overhead Calculation

**Purpose**: Calculate performance impact of indexes

**Location**: Index Strategy, Column H

**Formula** (in cell H2):
```excel
=G2*E2*F2*0.3
```

**Explanation**:
- `G2`: Index count
- `E2`: Average index size
- `F2`: Write ratio (percentage of write operations)
- `0.3`: Overhead factor (30%)

**Percentage Overhead**:
```excel
=(G2*E2*F2*0.3)/TotalData*100
```

**Example**:
- 5 indexes × 50MB each × 40% writes × 0.3 = 30MB overhead

---

### Formula 23: Index Coverage Analysis

**Purpose**: Determine if query is covered by index

**Location**: Index Strategy, Column I

**Formula** (in cell I2):
```excel
=IF(COUNTIF(IndexFields,QueryField1)>0,IF(COUNTIF(IndexFields,QueryField2)>0,"Covered","Partial"),"Not Covered")
```

**Explanation**:
- Checks if query fields exist in index fields
- Returns coverage status

**Simplified**:
```excel
=IF(FieldsInIndex>=FieldsInQuery,"Covered","Not Covered")
```

---

### Formula 24: Unused Index Detector

**Purpose**: Identify indexes with zero usage

**Location**: Index Strategy, Column J

**Formula** (in cell J2):
```excel
=IF(G2=0,"UNUSED","Active")
```

**Explanation**:
- `G2`: Usage count
- Flags if usage count is zero

**With Time Threshold**:
```excel
=IF(AND(G2=0,DAYS(H2,TODAY())>30),"Remove","Keep")
```
Where `H2` is last used date

---

### Formula 25: Compound Index Builder

**Purpose**: Construct compound index notation

**Location**: Index Strategy, Index Builder section

**Formula** (in cell F15):
```excel
=CONCATENATE("{",B15,":",C15,",",D15,":",E15,"}")
```

**Explanation**:
- Combines field names and sort orders
- Creates MongoDB index notation

**Example**:
- Field1: "userId", Order1: "1"
- Field2: "timestamp", Order2: "-1"
- Result: `{userId:1,timestamp:-1}`

---

## Development Checklist Formulas

### Formula 26: Phase Completion Percentage

**Purpose**: Calculate completion for each phase

**Location**: Development Checklist, Summary section

**Formula** (Planning Phase):
```excel
=COUNTIFS(B:B,"Planning",D:D,"✓ Completed")/COUNTIF(B:B,"Planning")*100
```

**Explanation**:
- Counts completed items in Planning phase
- Divides by total Planning items
- Returns percentage

**Example**:
- 12 of 15 Planning items completed = 80%

**Repeat for each phase**:
- Development: `=COUNTIFS(B:B,"Development",D:D,"✓ Completed")/COUNTIF(B:B,"Development")*100`
- Testing: `=COUNTIFS(B:B,"Testing",D:D,"✓ Completed")/COUNTIF(B:B,"Testing")*100`
- Etc.

---

### Formula 27: Overall Progress

**Purpose**: Calculate total checklist completion

**Location**: Development Checklist, Cell B5

**Formula**:
```excel
=COUNTIF(D:D,"✓ Completed")/COUNTA(D:D)*100
```

**Explanation**:
- Counts all completed items
- Divides by total items
- Excludes header row automatically

**Example**:
- 60 of 80 items completed = 75%

---

### Formula 28: Critical Item Counter

**Purpose**: Count incomplete critical items

**Location**: Development Checklist, Cell B10

**Formula**:
```excel
=COUNTIFS(C:C,"Yes",D:D,"<>✓ Completed")
```

**Explanation**:
- Counts items marked as Critical (Yes)
- That are NOT completed
- Uses `<>` for "not equal to"

**Example**:
- 5 critical items not completed = 5

**Risk Indicator**:
```excel
=IF(B10>0,"⚠ ATTENTION NEEDED","✓ All Critical Items Complete")
```

---

### Formula 29: Phase Status Indicator

**Purpose**: Show current phase status

**Location**: Development Checklist, Column E (next to phase headers)

**Formula**:
```excel
=IF(COUNTIF(D2:D16,"✓ Completed")=COUNTIF(D2:D16,"✓ Completed")+COUNTIF(D2:D16,"<>✓ Completed"),"✓ COMPLETE",COUNTIF(D2:D16,"✓ Completed")&" of "&COUNTA(D2:D16)&" items")
```

**Simplified**:
```excel
=IF(PhaseProgress=100,"✓ COMPLETE",ROUNDDOWN(PhaseProgress,0)&"% Complete")
```

**Example**:
- "12 of 15 items" or "✓ COMPLETE"

---

### Formula 30: Risk Flag for Incomplete Critical Items

**Purpose**: Highlight phases with incomplete critical items

**Location**: Development Checklist, Risk column

**Formula** (in cell F2):
```excel
=IF(AND(C2="Yes",D2<>"✓ Completed"),"⚠ RISK","")
```

**Explanation**:
- Checks if item is critical AND not completed
- Displays risk warning

**Example**:
- Critical item not done → "⚠ RISK"

---

## Cost Calculator Formulas

### Formula 31: Base Cluster Cost

**Purpose**: Look up cluster tier pricing

**Location**: Cost Calculator, Cell B15

**Formula**:
```excel
=VLOOKUP(B5,PricingTable,2,FALSE)
```

**Explanation**:
- `B5`: Selected cluster tier (M10, M20, etc.)
- `PricingTable`: Named range with pricing data
- `2`: Return value from column 2 (price)
- `FALSE`: Exact match

**Example**:
- Tier: M20
- Lookup returns: $0.20/hour → $144/month

**Pricing Table Structure**:
| Tier | Hourly Rate | Monthly |
|------|-------------|---------|
| M10 | $0.08 | $57.60 |
| M20 | $0.20 | $144.00 |
| M30 | $0.54 | $388.80 |

---

### Formula 32: Storage Cost

**Purpose**: Calculate storage charges

**Location**: Cost Calculator, Cell B16

**Formula**:
```excel
=B6*0.25
```

**Explanation**:
- `B6`: Storage in GB (user input)
- `0.25`: Price per GB per month ($0.25)

**Example**:
- 100 GB × $0.25 = $25/month

**Notes**:
- Price varies by region (use VLOOKUP for region-specific pricing)

---

### Formula 33: Data Transfer Cost

**Purpose**: Calculate data transfer charges

**Location**: Cost Calculator, Cell B17

**Formula**:
```excel
=IF(B7>1,((B7-1)*0.15),0)
```

**Explanation**:
- `B7`: Data transfer in GB/month
- First 1 GB is free
- Additional GBs at $0.15/GB

**Example**:
- 10 GB transfer → (10-1) × $0.15 = $1.35/month

---

### Formula 34: Backup Cost

**Purpose**: Calculate backup storage cost

**Location**: Cost Calculator, Cell B18

**Formula**:
```excel
=IF(B8="Yes",B6*0.20,0)
```

**Explanation**:
- If backup enabled, charge 20% of data storage
- `B6`: Storage GB
- `0.20`: $0.20 per GB for backups

**Example**:
- Backup enabled, 100 GB → 100 × $0.20 = $20/month

---

### Formula 35: Support Cost

**Purpose**: Add support tier charges

**Location**: Cost Calculator, Cell B19

**Formula**:
```excel
=VLOOKUP(B9,SupportPricing,2,FALSE)
```

**Support Pricing Table**:
| Tier | Monthly Cost |
|------|--------------|
| Basic | $0 |
| Developer | $99 |
| Production | $599 |

**Example**:
- Production tier → $599/month

---

### Formula 36: Total Monthly Cost

**Purpose**: Sum all cost components

**Location**: Cost Calculator, Cell B20

**Formula**:
```excel
=SUM(B15:B19)
```

**Or explicitly**:
```excel
=B15+B16+B17+B18+B19
```

**Explanation**:
- Adds base cluster + storage + transfer + backup + support

**Example**:
- $144 + $25 + $1.35 + $20 + $99 = $289.35/month

---

### Formula 37: Total Annual Cost

**Purpose**: Project annual spending

**Location**: Cost Calculator, Cell B21

**Formula**:
```excel
=B20*12
```

**With Annual Discount**:
```excel
=B20*12*0.9
```
(10% discount for annual commitment)

**Example**:
- $289.35 × 12 = $3,472.20/year

---

### Formula 38: Cost Per Transaction

**Purpose**: Calculate cost efficiency metric

**Location**: Cost Calculator, Cell B22

**Formula**:
```excel
=B20/(B10*30)
```

**Explanation**:
- `B20`: Monthly cost
- `B10`: Transactions per day
- `30`: Days per month
- Result: Cost per transaction

**Example**:
- $300/month ÷ (1000 trans/day × 30 days) = $0.01 per transaction

---

## Capacity Planning Formulas

### Formula 39: Future Storage Projection

**Purpose**: Project storage growth over time

**Location**: Capacity Planning, Column B

**Formula** (in cell B2 for Month 1):
```excel
=$B$5*POWER((1+$B$7),A2)
```

**Explanation**:
- `$B$5`: Current storage (GB) - absolute reference
- `$B$7`: Monthly growth rate - absolute reference
- `A2`: Month number - relative reference
- `POWER`: Calculates compound growth

**Example**:
- Current: 100 GB
- Growth: 10% per month
- Month 12: 100 × (1.10)^12 = 313.8 GB

**Notes**:
- Copy formula down for all months
- Absolute references ($) keep growth rate locked

---

### Formula 40: Document Count Projection

**Purpose**: Project document growth

**Location**: Capacity Planning, Column C

**Formula** (in cell C2):
```excel
=$B$6*POWER((1+$B$8),A2)
```

**Explanation**:
- Same pattern as storage projection
- `$B$6`: Current document count
- `$B$8`: Document growth rate

**Example**:
- Current: 1,000,000 docs
- Growth: 15% per month
- Month 6: 1,000,000 × (1.15)^6 = 2,313,061 docs

---

### Formula 41: Required IOPS Calculation

**Purpose**: Calculate required I/O operations per second

**Location**: Capacity Planning, Column D

**Formula** (in cell D2):
```excel
=(C2*$B$9)/$B$10/1024
```

**Explanation**:
- `C2`: Document count for that month
- `$B$9`: Documents accessed per second
- `$B$10`: Average document size (KB)
- Divided by 1024 to convert to MB
- Result: IOPS required

**Example**:
- 2M docs × 100 docs/sec × 2KB / 1024 = 390 IOPS

**Alternative (based on throughput)**:
```excel
=DocumentsPerSec*AvgDocSizeKB/BlockSize
```

---

### Formula 42: Connection Pool Size

**Purpose**: Calculate required connection pool size

**Location**: Capacity Planning, Column E

**Formula** (in cell E2):
```excel
=$B$11*$B$12*1.2
```

**Explanation**:
- `$B$11`: Concurrent users
- `$B$12`: Connections per user
- `1.2`: 20% overhead buffer

**Example**:
- 100 users × 3 connections/user × 1.2 = 360 connections

**With Growth**:
```excel
=$B$11*POWER((1+UserGrowthRate),A2)*$B$12*1.2
```

---

### Formula 43: Shard Count Calculator

**Purpose**: Determine when to shard

**Location**: Capacity Planning, Column F

**Formula** (in cell F2):
```excel
=ROUNDUP(B2/$B$13,0)
```

**Explanation**:
- `B2`: Projected storage for that month
- `$B$13`: Max storage per shard (e.g., 500 GB)
- `ROUNDUP`: Always round up to next whole shard

**Example**:
- 750 GB storage ÷ 500 GB per shard = 1.5 → Round up to 2 shards

**Notes**:
- Minimum 1 shard
- Add buffer: `=ROUNDUP(B2/($B$13*0.8),0)` (80% capacity target)

---

### Formula 44: Scaling Threshold Alert

**Purpose**: Flag when scaling is needed

**Location**: Capacity Planning, Column G

**Formula** (in cell G2):
```excel
=IF(B2>$B$5*2,"⚠ SCALE NOW",IF(B2>$B$5*1.5,"⚠ PLAN SCALING","OK"))
```

**Explanation**:
- Compares projected storage to current
- Alerts if 2× current (scale now)
- Warns if 1.5× current (plan scaling)

**Example**:
- Current: 100 GB
- Projected: 180 GB
- Result: "⚠ PLAN SCALING"

---

### Formula 45: Monthly Growth Rate

**Purpose**: Calculate month-over-month growth

**Location**: Capacity Planning, Column H

**Formula** (in cell H3 for Month 2):
```excel
=(B3-B2)/B2*100
```

**Explanation**:
- `B3`: Current month storage
- `B2`: Previous month storage
- Result: Percentage growth

**Example**:
- Month 1: 100 GB
- Month 2: 110 GB
- Growth: (110-100)/100 × 100 = 10%

---

## Use Case Selector Formulas

### Formula 46: Pattern Fit Score Calculation

**Purpose**: Calculate weighted fit score for each pattern

**Location**: Use Case Selector, Column G

**Formula** (in cell G2):
```excel
=(B2*0.25)+(C2*0.25)+(D2*0.20)+(E2*0.15)+(F2*0.15)
```

**Explanation**:
- Weighted scoring across multiple criteria
- Weights sum to 1.0 (100%)

**Criteria Weights**:
- Data Volume (B2): 25%
- Read/Write Ratio (C2): 25%
- Consistency Needs (D2): 20%
- Query Patterns (E2): 15%
- Relationships (F2): 15%

**Example**:
- Scores: 9, 8, 7, 9, 6
- Fit Score: (9×0.25) + (8×0.25) + (7×0.20) + (9×0.15) + (6×0.15) = 7.9

---

### Formula 47: Best Pattern Recommendation

**Purpose**: Identify highest scoring pattern

**Location**: Use Case Selector, Cell B20

**Formula**:
```excel
=INDEX(PatternNames,MATCH(MAX(FitScores),FitScores,0))
```

**Explanation**:
- `MAX(FitScores)`: Finds highest score
- `MATCH`: Finds position of max score
- `INDEX`: Returns pattern name at that position

**Example**:
- Pattern scores: Embedded (7.9), Reference (6.5), Subset (8.2)
- Result: "Subset Pattern"

---

### Formula 48: Complexity Rating

**Purpose**: Calculate implementation complexity

**Location**: Use Case Selector, Cell B21

**Formula**:
```excel
=IF(G2<5,"Low",IF(G2<7.5,"Medium","High"))
```

**Or with multiple factors**:
```excel
=IF(AND(DataVolume="Large",Relationships="Complex"),"High",IF(OR(DataVolume="Large",Relationships="Complex"),"Medium","Low"))
```

**Explanation**:
- Based on fit score or specific criteria
- Returns complexity rating

**Example**:
- Fit score: 6.0 → "Medium"

---

### Formula 49: Risk Assessment

**Purpose**: Evaluate implementation risk

**Location**: Use Case Selector, Cell B22

**Formula**:
```excel
=IF(AND(Complexity="High",Experience="Low"),"High Risk",IF(OR(Complexity="High",Experience="Low"),"Medium Risk","Low Risk"))
```

**Explanation**:
- Considers complexity and team experience
- Multiple risk factors

**Factors**:
- High complexity + Low experience = High risk
- Either factor alone = Medium risk
- Neither factor = Low risk

**Example**:
- Complexity: High, Experience: High → "Medium Risk"

---

### Formula 50: Technology Stack Recommendations

**Purpose**: Suggest appropriate MongoDB version and tools

**Location**: Use Case Selector, Cell B23

**Formula**:
```excel
=IF(DataVolume="Very Large","MongoDB 6.0+ with Sharding",IF(Relationships="Complex","MongoDB 6.0+ with $lookup",IF(Consistency="Strong","MongoDB 5.0+ with Transactions","MongoDB 5.0+")
```

**Explanation**:
- Nested IF statements based on requirements
- Returns version and feature recommendations

**Example**:
- Data Volume: Very Large → "MongoDB 6.0+ with Sharding"

---

## Named Ranges

Named ranges make formulas more readable and maintainable.

### How to Create Named Ranges

1. **Select the range** (e.g., B2:B100)
2. **Formulas tab > Define Name**
3. **Enter name**: e.g., "Project_Status"
4. **Scope**: Workbook (default)
5. Click **OK**

### Recommended Named Ranges

#### Dashboard Worksheet
- `Project_Name`: Cell B2
- `Project_Start`: Cell B3
- `Project_End`: Cell B4
- `Project_Owner`: Cell B5

#### Project Planning Worksheet
- `Task_List`: Range A2:A100
- `Task_Status`: Range H2:H100
- `Task_Priority`: Range I2:I100
- `Task_Phases`: Range C2:C100

#### Performance Metrics Worksheet
- `Latency_Data`: Range C2:C1000
- `Operation_Types`: Range B2:B1000
- `SLA_Target`: Cell B24

#### Cost Calculator Worksheet
- `Cluster_Tier`: Cell B5
- `Storage_GB`: Cell B6
- `Monthly_Cost`: Cell B20
- `Pricing_Table`: Range of pricing data

#### Capacity Planning Worksheet
- `Current_Storage`: Cell B5
- `Growth_Rate`: Cell B7
- `Projection_Months`: Range A2:A37

### Using Named Ranges in Formulas

**Before** (with cell references):
```excel
=COUNTIF(H2:H100,"Completed")/COUNTA(H2:H100)*100
```

**After** (with named range):
```excel
=COUNTIF(Task_Status,"Completed")/COUNTA(Task_Status)*100
```

**Benefits**:
- More readable
- Easier to maintain
- Self-documenting
- Reduces errors

---

## Error Handling

### Common Excel Errors

| Error | Meaning | Cause |
|-------|---------|-------|
| #DIV/0! | Division by zero | Dividing by empty or zero cell |
| #N/A | Not available | VLOOKUP/MATCH can't find value |
| #REF! | Invalid reference | Deleted cells referenced in formula |
| #VALUE! | Wrong value type | Text where number expected |
| #NAME? | Name not recognized | Misspelled function or range name |
| #NUM! | Invalid number | Math operation out of range |
| #NULL! | Invalid intersection | Space instead of comma in range |

### Error Handling with IFERROR

**Basic Pattern**:
```excel
=IFERROR(formula, "Fallback Value")
```

**Examples**:

**Division by Zero**:
```excel
=IFERROR(B2/C2, 0)
```
Returns 0 if division fails

**VLOOKUP Not Found**:
```excel
=IFERROR(VLOOKUP(A2,Table,2,FALSE), "Not Found")
```
Returns "Not Found" if lookup fails

**Average of Empty Range**:
```excel
=IFERROR(AVERAGE(C2:C100), "No Data")
```
Returns "No Data" if no values exist

### Error Handling with IF and ISERROR

**Check for Error Before Calculating**:
```excel
=IF(ISERROR(B2/C2), "Error", B2/C2)
```

**Multiple Conditions**:
```excel
=IF(C2=0, "Cannot Calculate", IF(ISERROR(B2/C2), "Error", B2/C2))
```

### Specific Error Checks

**Check for Zero**:
```excel
=IF(C2=0, "N/A", B2/C2)
```

**Check for Empty**:
```excel
=IF(B2="", "", B2*1.1)
```

**Check for Text**:
```excel
=IF(ISTEXT(B2), "Enter Number", B2*1.1)
```

---

## Formula Optimization

### Performance Tips

#### 1. Avoid Volatile Functions

**Volatile functions recalculate every time anything changes**:
- NOW()
- TODAY()
- RAND()
- RANDBETWEEN()
- OFFSET()
- INDIRECT()

**Use sparingly**: Only when necessary

#### 2. Use Entire Column References Carefully

**Slow** (references 1M+ cells):
```excel
=SUM(A:A)
```

**Faster** (references only used cells):
```excel
=SUM(A2:A100)
```

#### 3. Limit Array Formulas

**Array formulas are powerful but slow**:
```excel
{=SUM(IF(A2:A1000="Yes",B2:B1000,0))}
```

**Faster alternative**:
```excel
=SUMIF(A2:A1000,"Yes",B2:B1000)
```

#### 4. Use Helper Columns

**Instead of complex nested formulas in one cell**:
```excel
=IF(AND(VLOOKUP(A2,Table,2,FALSE)>100,B2="Yes",C2<TODAY()),D2*1.1,D2*0.9)
```

**Break into steps with helper columns**:
- Column E: `=VLOOKUP(A2,Table,2,FALSE)`
- Column F: `=AND(E2>100,B2="Yes",C2<TODAY())`
- Column G: `=IF(F2,D2*1.1,D2*0.9)`

#### 5. Replace VLOOKUP with INDEX/MATCH

**VLOOKUP** (slower, searches from left):
```excel
=VLOOKUP(A2,B:E,3,FALSE)
```

**INDEX/MATCH** (faster, more flexible):
```excel
=INDEX(D:D,MATCH(A2,B:B,0))
```

#### 6. Use Conditional Formatting Sparingly

**Too many rules slow down Excel**:
- Limit to essential visualizations
- Use rules that apply to ranges, not individual cells
- Clear unused rules

#### 7. Avoid Entire Workbook References

**Slow**:
```excel
=COUNTIF('Sheet1:Sheet10'!A:A,"Value")
```

**Faster**:
```excel
=COUNTIF(Sheet1!A2:A100,"Value")+COUNTIF(Sheet2!A2:A100,"Value")
```

---

## Troubleshooting

### Problem 1: Formula Returns Wrong Result

**Checklist**:
- [ ] Check cell references (relative vs absolute)
- [ ] Verify data types (text vs numbers)
- [ ] Check for extra spaces in cells
- [ ] Verify formula logic
- [ ] Test with simple data

**Example Issue**: COUNTIF returns 0
```excel
=COUNTIF(A:A,"100")  ← Looking for text "100"
=COUNTIF(A:A,100)    ← Looking for number 100
```

---

### Problem 2: Circular Reference Error

**Cause**: Formula refers to its own cell

**Example**:
Cell A1: `=A1+10` ← Refers to itself!

**Solution**:
- Use different cell for result
- Check for indirect circular references

---

### Problem 3: Formula Not Copying Correctly

**Issue**: References change unexpectedly when copying

**Solution**: Use absolute references

**Example**:
```excel
=$A2*B2  ← Column A locked, B varies
=A$2*B2  ← Row 2 locked, A and B vary
=$A$2*B2 ← A2 completely locked, B varies
```

---

### Problem 4: #N/A Error in VLOOKUP

**Causes**:
1. Lookup value doesn't exist
2. Table range incorrect
3. Column index out of range
4. Exact match when should be approximate

**Solutions**:
```excel
=IFERROR(VLOOKUP(A2,Table,2,FALSE),"Not Found")
```

---

### Problem 5: Percentages Showing as Decimals

**Issue**: 0.75 instead of 75%

**Solution**:
- Format cells as Percentage
- Or multiply by 100: `=formula*100`

---

### Problem 6: Dates Showing as Numbers

**Issue**: 44931 instead of 12/31/2023

**Solution**:
- Format cells as Date
- **Right-click > Format Cells > Date > Choose format**

---

### Problem 7: Formula Auditing

**Tools to debug formulas**:

**Trace Precedents** (show which cells affect formula):
- **Formulas tab > Trace Precedents**

**Trace Dependents** (show which formulas use this cell):
- **Formulas tab > Trace Dependents**

**Evaluate Formula** (step through calculation):
- **Formulas tab > Evaluate Formula**

**Show Formulas** (display formulas instead of results):
- **Formulas tab > Show Formulas** (or Ctrl+`)

---

## Formula Testing Best Practices

### 1. Test with Edge Cases

**Test scenarios**:
- Empty cells
- Zero values
- Negative numbers
- Very large numbers
- Text instead of numbers
- Dates in past/future

### 2. Validate Against Manual Calculations

**Compare**:
- Excel result
- Manual calculation
- Calculator result

### 3. Use Data Validation

**Prevent invalid inputs**:
- **Data tab > Data Validation**
- Set allowed values, ranges, types

### 4. Document Complex Formulas

**Add Comments**:
- **Right-click cell > Insert Comment**
- Explain what formula does
- Note any assumptions

### 5. Version Control

**Track changes**:
- Save dated versions
- Document formula changes
- Keep changelog

---

## Quick Reference: Formula Syntax

### Basic Math
```excel
=A1+B1        Addition
=A1-B1        Subtraction
=A1*B1        Multiplication
=A1/B1        Division
=A1^2         Power (squared)
=SQRT(A1)     Square root
=ABS(A1)      Absolute value
```

### Statistical
```excel
=SUM(A1:A10)          Sum range
=AVERAGE(A1:A10)      Mean
=COUNT(A1:A10)        Count numbers
=COUNTA(A1:A10)       Count non-empty
=COUNTIF(A:A,"Yes")   Conditional count
=SUMIF(A:A,">100",B:B) Conditional sum
=MAX(A1:A10)          Maximum
=MIN(A1:A10)          Minimum
```

### Logical
```excel
=IF(A1>100,"High","Low")           If-then-else
=AND(A1>0,B1>0)                    All conditions true
=OR(A1>0,B1>0)                     Any condition true
=NOT(A1>0)                         Negate condition
```

### Lookup
```excel
=VLOOKUP(A1,Table,2,FALSE)         Vertical lookup
=INDEX(B:B,MATCH(A1,A:A,0))        Index/Match
=XLOOKUP(A1,B:B,C:C)               Excel 2021+
```

### Text
```excel
=CONCATENATE(A1,B1)    Join text
=A1&B1                 Join text (shorthand)
=LEFT(A1,5)            First 5 characters
=RIGHT(A1,3)           Last 3 characters
=MID(A1,2,5)           5 chars starting at position 2
=LEN(A1)               Text length
=TRIM(A1)              Remove extra spaces
=UPPER(A1)             Convert to uppercase
=LOWER(A1)             Convert to lowercase
```

### Date/Time
```excel
=TODAY()              Current date
=NOW()                Current date/time
=DATE(2024,12,31)     Create date
=YEAR(A1)             Extract year
=MONTH(A1)            Extract month
=DAY(A1)              Extract day
=DATEDIF(A1,B1,"D")   Days between dates
```

---

## Appendix: Complete Formula List by Worksheet

### Dashboard (7 formulas)
1. Overall Progress: `=COUNTIF('Project Planning'!H:H,"Completed")/COUNTA('Project Planning'!H:H)*100`
2. Days Remaining: `=B3-TODAY()`
3. Budget Variance: `='Cost Calculator'!B20-B9`
4. Risk Score: `=COUNTIF('Project Planning'!I:I,"High")*10+COUNTIF('Project Planning'!I:I,"Medium")*5`
5. Phase Status: `=INDEX('Project Planning'!C:C,MATCH(TRUE,('Project Planning'!H:H<>"Completed"),0))`
6. Avg Latency: `=AVERAGE('Performance Metrics'!C:C)`
7. Cost per Transaction: `='Cost Calculator'!B20/(B8*30)`

### Project Planning (5 formulas)
8. Duration: `=F2-E2`
9. Phase %: `=COUNTIFS(C:C,"Planning",H:H,"Completed")/COUNTIF(C:C,"Planning")*100`
10. Critical Path: `=IF(G2=MAX($G:$G),"Critical Path","")`
11. Milestone: `=IF(H2="Completed",IF(F2<=F2,"Met","Late"),"Pending")`
12. Progress %: (already included in Dashboard)

### Schema Design (4 formulas)
13. Doc Size: `=(B10*50+C10*4+D10*100)/1024`
14. Collection Size: `=D10*E10/1024`
15. Pattern Fit: `=IF(AND(B5="Low",C5="Simple"),10,5)`
16. Complexity: `=(B15*1)+(C15*2)+(D15*5)`

### Performance Metrics (6 formulas)
17. Avg Latency: `=AVERAGE(C2:C1000)`
18. P95: `=PERCENTILE(C2:C1000,0.95)`
19. P99: `=PERCENTILE(C2:C1000,0.99)`
20. SLA %: `=COUNTIF(C:C,"<200")/COUNT(C:C)*100`
21. Throughput: `=COUNT(A:A)/24`
22. Rating: `=IF(C2<100,"Excellent",IF(C2<200,"Good","Fair"))`

### Index Strategy (4 formulas)
23. Index Size: `=(D2*15/100)*C2/1024`
24. Overhead: `=G2*E2*F2*0.3`
25. Coverage: `=IF(FieldsInIndex>=FieldsInQuery,"Covered","Not Covered")`
26. Unused: `=IF(G2=0,"UNUSED","Active")`

### Development Checklist (4 formulas)
27. Phase %: `=COUNTIFS(B:B,"Planning",D:D,"✓")/COUNTIF(B:B,"Planning")*100`
28. Overall %: `=COUNTIF(D:D,"✓")/COUNTA(D:D)*100`
29. Critical Count: `=COUNTIFS(C:C,"Yes",D:D,"<>✓")`
30. Risk Flag: `=IF(AND(C2="Yes",D2<>"✓"),"⚠ RISK","")`

### Cost Calculator (7 formulas)
31. Base Cost: `=VLOOKUP(B5,PricingTable,2,FALSE)`
32. Storage: `=B6*0.25`
33. Transfer: `=IF(B7>1,(B7-1)*0.15,0)`
34. Backup: `=IF(B8="Yes",B6*0.20,0)`
35. Support: `=VLOOKUP(B9,SupportPricing,2,FALSE)`
36. Monthly: `=SUM(B15:B19)`
37. Annual: `=B20*12`

### Capacity Planning (7 formulas)
39. Storage Projection: `=$B$5*POWER((1+$B$7),A2)`
40. Doc Count: `=$B$6*POWER((1+$B$8),A2)`
41. IOPS: `=(C2*$B$9)/$B$10/1024`
42. Connections: `=$B$11*$B$12*1.2`
43. Shards: `=ROUNDUP(B2/$B$13,0)`
44. Alert: `=IF(B2>$B$5*2,"SCALE NOW","OK")`
45. Growth: `=(B3-B2)/B2*100`

### Use Case Selector (5 formulas)
46. Fit Score: `=(B2*0.25)+(C2*0.25)+(D2*0.20)+(E2*0.15)+(F2*0.15)`
47. Best Pattern: `=INDEX(Patterns,MATCH(MAX(Scores),Scores,0))`
48. Complexity: `=IF(G2<5,"Low",IF(G2<7.5,"Medium","High"))`
49. Risk: `=IF(AND(Complexity="High",Exp="Low"),"High Risk","Low Risk")`
50. Tech Stack: `=IF(DataVol="Very Large","MongoDB 6.0+ with Sharding","MongoDB 5.0+")`

---

**Total Formulas**: 50+ across 10 worksheets

**Document Version**: 1.0
**Last Updated**: November 2024
**For**: MongoDB Developer Playbook Excel Edition

For additional formula support, refer to Excel's function help (press F1 while cursor is in formula) or visit Microsoft's Excel function reference documentation.

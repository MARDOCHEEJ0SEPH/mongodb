# Chart Guide - MongoDB Developer Playbook

## 📋 Table of Contents

1. [Overview](#overview)
2. [Chart Design Principles](#chart-design-principles)
3. [Dashboard Charts](#dashboard-charts)
4. [Project Planning Charts](#project-planning-charts)
5. [Schema Design Charts](#schema-design-charts)
6. [Performance Metrics Charts](#performance-metrics-charts)
7. [Index Strategy Charts](#index-strategy-charts)
8. [Development Checklist Charts](#development-checklist-charts)
9. [Cost Calculator Charts](#cost-calculator-charts)
10. [Capacity Planning Charts](#capacity-planning-charts)
11. [Use Case Selector Charts](#use-case-selector-charts)
12. [Interactive Charts](#interactive-charts)
13. [Dashboard Layout](#dashboard-layout)
14. [Chart Formatting](#chart-formatting)
15. [Troubleshooting](#troubleshooting)

---

## Overview

This guide provides detailed instructions for creating professional, insightful charts for the MongoDB Developer Playbook. Charts transform data into visual insights, making it easier to:

- Track project progress at a glance
- Identify performance trends and bottlenecks
- Monitor costs and capacity
- Communicate status to stakeholders
- Make data-driven decisions

### Chart Categories

- **Status Charts**: Progress bars, completion percentages, phase indicators
- **Trend Charts**: Line charts showing performance over time
- **Comparison Charts**: Bar charts comparing metrics
- **Composition Charts**: Pie charts showing breakdowns
- **Distribution Charts**: Histograms and scatter plots

### Color Scheme

All charts should use the MongoDB Playbook color palette for consistency:

| Color | Hex | RGB | Usage |
|-------|-----|-----|-------|
| Header Blue | #1E3A8A | 30, 58, 138 | Primary data series |
| Accent Gold | #F59E0B | 245, 158, 11 | Highlights, warnings |
| Success Green | #10B981 | 16, 185, 129 | Positive metrics, completion |
| Warning Orange | #F97316 | 249, 115, 22 | Caution items |
| Danger Red | #EF4444 | 239, 68, 68 | Critical issues, errors |

---

## Chart Design Principles

### 1. Clarity
- **One message per chart**: Each chart should convey a single clear insight
- **Clear labels**: Title, axis labels, data labels when helpful
- **Appropriate scale**: Start axes at zero for bar charts
- **Legend position**: Place where it doesn't obscure data

### 2. Simplicity
- **Minimal decoration**: Remove gridlines unless necessary
- **Limited colors**: Use 2-5 colors maximum
- **Clean fonts**: Calibri or Arial, 10-12pt
- **White space**: Don't overcrowd charts

### 3. Consistency
- **Same chart types** for same data across worksheets
- **Consistent colors** for same metrics (e.g., green always = good)
- **Uniform sizing**: Similar charts should be same dimensions
- **Standard positioning**: Align charts in dashboard layout

### 4. Accessibility
- **Color blind friendly**: Don't rely solely on color
- **High contrast**: Ensure readability
- **Patterns/textures**: Use in addition to color when needed
- **Alt text**: Add for screen readers (optional)

---

## Dashboard Charts

### Chart 1: Overall Progress Gauge

**Purpose**: Display overall project completion as a speedometer-style gauge

**Chart Type**: Doughnut Chart (styled as gauge)

**Data Source**:
| Category | Value |
|----------|-------|
| Completed | 65 |
| Remaining | 35 |

**Steps to Create**:

1. **Prepare Data**:
   - Cell A15: "Completed", Cell B15: `=COUNTIF('Project Planning'!H:H,"Completed")/COUNTA('Project Planning'!H:H)*100`
   - Cell A16: "Remaining", Cell B16: `=100-B15`

2. **Insert Chart**:
   - Select range A15:B16
   - Insert tab > Charts > Doughnut Chart

3. **Format Chart**:
   - **Chart Title**: "Overall Progress"
   - **Doughnut Hole Size**: 75% (makes it look like gauge)
   - **Rotation**: 270° (half circle)
   - **Colors**:
     - Completed: Success Green (16, 185, 129)
     - Remaining: Light Gray (229, 231, 235)
   - **Data Labels**: Show percentage on Completed slice only

4. **Add Center Text** (optional):
   - Insert Text Box in center of doughnut
   - Text: `=B15&"%"` (linked to percentage cell)
   - Font: Bold, 24pt, Header Blue

5. **Position**: Top-left of Dashboard (below project info section)

6. **Size**: 300px width × 200px height

**Variation**: Full circle gauge showing 0-100% scale with needle (requires advanced formatting)

---

### Chart 2: Phase Progress Bar Chart

**Purpose**: Show completion percentage for each project phase

**Chart Type**: Horizontal Bar Chart

**Data Source**:
| Phase | Progress |
|-------|----------|
| Planning | 100% |
| Design | 80% |
| Development | 45% |
| Testing | 10% |
| Deployment | 0% |

**Steps to Create**:

1. **Prepare Data**:
   - Create summary table with phases and their completion percentages
   - Use formulas: `=COUNTIFS('Project Planning'!C:C,"Planning",'Project Planning'!H:H,"Completed")/COUNTIF('Project Planning'!C:C,"Planning")`

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Bar Chart > Clustered Bar

3. **Format Chart**:
   - **Title**: "Phase Progress"
   - **Axis**: Set maximum to 100%
   - **Colors**: Gradient from light blue to Success Green
   - **Data Labels**: Show percentage at end of bars
   - **Gridlines**: Remove or make subtle
   - **Legend**: Remove (not needed)

4. **Color-Code Bars**:
   - Click on individual bars to select series
   - Right-click > Format Data Series > Fill
   - Apply conditional colors:
     - 100%: Success Green
     - 50-99%: Header Blue
     - 1-49%: Warning Orange
     - 0%: Light Gray

5. **Position**: Right side of Dashboard, below progress gauge

6. **Size**: 400px width × 250px height

---

### Chart 3: Risk Dashboard (Bubble Chart)

**Purpose**: Visualize project risks by priority and impact

**Chart Type**: Bubble Chart (Scatter with varying bubble sizes)

**Data Source**:
| Risk Item | Likelihood (X) | Impact (Y) | Priority (Size) |
|-----------|----------------|------------|-----------------|
| Data migration | 7 | 8 | 10 |
| Performance issues | 5 | 9 | 9 |
| Resource constraints | 8 | 6 | 8 |

**Steps to Create**:

1. **Prepare Data**:
   - List top 5-10 risks
   - Likelihood: 1-10 scale
   - Impact: 1-10 scale
   - Priority: High=10, Medium=5, Low=1

2. **Insert Chart**:
   - Select data range (X, Y, Size columns)
   - Insert tab > Charts > Scatter > Bubble

3. **Format Chart**:
   - **Title**: "Risk Matrix"
   - **X-Axis**: "Likelihood" (1-10)
   - **Y-Axis**: "Impact" (1-10)
   - **Bubble Colors**:
     - Top-right quadrant (high likelihood + impact): Danger Red
     - Others: Warning Orange to Light Gray
   - **Data Labels**: Show risk item names

4. **Add Quadrant Lines** (optional):
   - Insert > Shapes > Line
   - Draw vertical line at X=5
   - Draw horizontal line at Y=5
   - Label quadrants: "Monitor", "Manage", "Accept", "Mitigate"

5. **Position**: Bottom of Dashboard

6. **Size**: 500px width × 300px height

---

### Chart 4: Cost Breakdown Pie Chart

**Purpose**: Show monthly cost distribution by component

**Chart Type**: Pie Chart or Doughnut Chart

**Data Source**:
| Component | Cost |
|-----------|------|
| Cluster | $144 |
| Storage | $25 |
| Transfer | $5 |
| Backup | $20 |
| Support | $99 |

**Steps to Create**:

1. **Link Data**:
   - Link to Cost Calculator worksheet
   - Components: Cluster, Storage, Transfer, Backup, Support
   - Values: Link to calculated cells

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Pie Chart

3. **Format Chart**:
   - **Title**: "Monthly Cost Breakdown"
   - **Colors**: Use theme colors consistently
     - Cluster: Header Blue
     - Storage: Accent Gold
     - Transfer: Success Green
     - Backup: Warning Orange
     - Support: Light Purple
   - **Data Labels**: Show percentage and value
   - **Legend**: Right side or bottom
   - **Explode largest slice**: Slightly separate for emphasis

4. **Position**: Cost summary section of Dashboard

5. **Size**: 350px width × 300px height

---

## Project Planning Charts

### Chart 5: Gantt Chart (Timeline View)

**Purpose**: Visual project timeline showing task durations and dependencies

**Chart Type**: Stacked Bar Chart (styled as Gantt)

**Data Source**:
| Task | Start Day | Duration |
|------|-----------|----------|
| Task 1 | 0 | 5 |
| Task 2 | 5 | 10 |
| Task 3 | 10 | 7 |

**Steps to Create**:

1. **Prepare Data**:
   - Column A: Task names
   - Column B: Days from project start (formula: `=StartDate-$ProjectStartDate`)
   - Column C: Duration in days

2. **Insert Chart**:
   - Select data range (all three columns)
   - Insert tab > Charts > Bar Chart > Stacked Bar

3. **Format Chart**:
   - **Title**: "Project Timeline"
   - **Remove first series** (Start Day) from visible:
     - Select Start Day series
     - Format Data Series > Fill > No Fill
     - Format Data Series > Border > No Line
   - **Format Duration series**:
     - Fill: Header Blue
     - Add data labels showing task names
   - **Reverse axis order**: Makes earliest tasks at top
   - **Adjust X-axis**: Show date range

4. **Add Milestones**:
   - Use scatter plot overlay with diamond markers
   - Position at key dates

5. **Position**: Main area of Project Planning worksheet

6. **Size**: Full width × 400px height

---

### Chart 6: Velocity Chart (Tasks Completed per Week)

**Purpose**: Track team productivity over time

**Chart Type**: Column Chart with Trend Line

**Data Source**:
| Week | Tasks Completed |
|------|-----------------|
| Week 1 | 8 |
| Week 2 | 12 |
| Week 3 | 10 |
| Week 4 | 15 |

**Steps to Create**:

1. **Prepare Data**:
   - Group tasks by completion week
   - Count tasks completed each week

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Column Chart > Clustered Column

3. **Format Chart**:
   - **Title**: "Team Velocity"
   - **Y-Axis**: "Tasks Completed"
   - **X-Axis**: "Week"
   - **Columns**: Success Green
   - **Add Trend Line**:
     - Right-click data series > Add Trendline
     - Type: Linear
     - Color: Header Blue (dashed line)
     - Display equation and R² (optional)

4. **Position**: Top-right of Project Planning

5. **Size**: 400px width × 250px height

---

## Schema Design Charts

### Chart 7: Pattern Fit Score Radar Chart

**Purpose**: Compare how well different patterns fit your use case

**Chart Type**: Radar Chart (Spider Chart)

**Data Source**:
| Pattern | Score |
|---------|-------|
| Embedded | 8 |
| Reference | 6 |
| Subset | 9 |
| Computed | 7 |
| Bucket | 5 |

**Steps to Create**:

1. **Prepare Data**:
   - List patterns as categories
   - Score each pattern (0-10)

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Radar Chart > Filled Radar

3. **Format Chart**:
   - **Title**: "Pattern Fit Analysis"
   - **Fill**: Semi-transparent blue
   - **Line**: Header Blue, 2pt weight
   - **Markers**: Visible, 6pt size
   - **Gridlines**: Subtle gray
   - **Axis**: 0-10 scale with intervals of 2

4. **Highlight Best Fit**:
   - Add data label to highest score point

5. **Position**: Center of Schema Design worksheet

6. **Size**: 400px width × 400px height (square)

---

### Chart 8: Collection Size Comparison

**Purpose**: Compare projected sizes of different collections

**Chart Type**: Column Chart with Data Labels

**Data Source**:
| Collection | Size (GB) |
|------------|-----------|
| Users | 2.5 |
| Products | 15.3 |
| Orders | 8.7 |
| Analytics | 25.1 |

**Steps to Create**:

1. **Prepare Data**:
   - List collections
   - Calculate projected sizes using formulas

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Column Chart

3. **Format Chart**:
   - **Title**: "Collection Storage Projections"
   - **Y-Axis**: "Size (GB)"
   - **Colors**: Gradient (small=green, large=orange)
   - **Data Labels**: Show values on top of columns
   - **Gridlines**: Horizontal only, light gray

4. **Add Threshold Line** (optional):
   - Indicates when sharding needed (e.g., 500GB)
   - Insert > Shapes > Line

5. **Position**: Below pattern matrix

6. **Size**: 500px width × 300px height

---

## Performance Metrics Charts

### Chart 9: Latency Trend Line Chart

**Purpose**: Track query latency over time to identify trends and anomalies

**Chart Type**: Line Chart with Multiple Series

**Data Source**:
| Timestamp | Avg Latency | P95 | P99 |
|-----------|-------------|-----|-----|
| 10:00 | 85 | 120 | 180 |
| 10:05 | 92 | 135 | 195 |
| 10:10 | 78 | 110 | 165 |

**Steps to Create**:

1. **Prepare Data**:
   - Time intervals (every 5 minutes, hourly, or daily)
   - Average, P95, and P99 latency values

2. **Insert Chart**:
   - Select data range (all columns)
   - Insert tab > Charts > Line Chart > Line with Markers

3. **Format Chart**:
   - **Title**: "Latency Trend Analysis"
   - **Y-Axis**: "Latency (ms)"
   - **X-Axis**: "Time"
   - **Series Colors**:
     - Average: Header Blue
     - P95: Warning Orange
     - P99: Danger Red
   - **Line Weight**: 2pt
   - **Markers**: Visible
   - **Legend**: Bottom

4. **Add SLA Threshold Line**:
   - Right-click chart > Select Data
   - Add new series with constant SLA value (e.g., 200ms)
   - Format as dashed green line
   - Label as "SLA Target"

5. **Conditional Formatting**:
   - Highlight data points above SLA in red

6. **Position**: Top of Performance Metrics worksheet

7. **Size**: 700px width × 350px height

---

### Chart 10: SLA Compliance Gauge

**Purpose**: Show percentage of requests meeting SLA target

**Chart Type**: Pie Chart (styled as gauge, similar to Dashboard progress)

**Data Source**:
| Category | Percentage |
|----------|------------|
| Met SLA | 95% |
| Missed SLA | 5% |

**Steps to Create**:

1. **Prepare Data**:
   - Met SLA: `=COUNTIF(C:C,"<200")/COUNT(C:C)*100`
   - Missed SLA: `=100-Met_SLA`

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Pie Chart

3. **Format Chart**:
   - **Title**: "SLA Compliance"
   - **Rotation**: 270° (half circle gauge)
   - **Colors**:
     - Met SLA: Success Green
     - Missed SLA: Danger Red
   - **Data Labels**: Show percentage on Met SLA only
   - **Center Text**: Large percentage value

4. **Add Target Indicator**:
   - Text box showing target (e.g., "Target: 99.9%")

5. **Position**: Top-right of Performance Metrics, next to latency chart

6. **Size**: 300px width × 250px height

---

### Chart 11: Throughput Column Chart

**Purpose**: Visualize operations per second over time periods

**Chart Type**: Column Chart

**Data Source**:
| Time Period | Operations/sec |
|-------------|----------------|
| 8-10 AM | 1,250 |
| 10-12 PM | 2,100 |
| 12-2 PM | 1,850 |
| 2-4 PM | 2,350 |

**Steps to Create**:

1. **Prepare Data**:
   - Time periods (hourly or by business hours)
   - Calculate throughput for each period

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Column Chart

3. **Format Chart**:
   - **Title**: "Throughput by Time Period"
   - **Y-Axis**: "Operations/Second"
   - **X-Axis**: "Time Period"
   - **Columns**: Gradient from light to dark blue based on height
   - **Data Labels**: Show values

4. **Add Average Line**:
   - Add horizontal line showing average throughput
   - Dashed line style

5. **Position**: Middle of Performance Metrics worksheet

6. **Size**: 600px width × 300px height

---

### Chart 12: Performance Heatmap (Operation Type vs. Latency)

**Purpose**: Show which operation types have highest latency

**Chart Type**: Clustered Column Chart or Heat Map (using conditional formatting)

**Data Source**:
| Operation | Avg Latency |
|-----------|-------------|
| Find | 45 |
| Insert | 35 |
| Update | 55 |
| Delete | 40 |
| Aggregate | 125 |

**Steps to Create**:

1. **Prepare Data**:
   - Group by operation type
   - Calculate average latency per type

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Column Chart

3. **Format Chart**:
   - **Title**: "Average Latency by Operation Type"
   - **Y-Axis**: "Latency (ms)"
   - **Colors**: Color-code by performance
     - <100ms: Success Green
     - 100-200ms: Header Blue
     - >200ms: Warning Orange or Danger Red
   - **Data Labels**: Show values

4. **Sort**: Order by latency (highest to lowest)

5. **Position**: Bottom-left of Performance Metrics

6. **Size**: 500px width × 300px height

---

## Index Strategy Charts

### Chart 13: Index Overhead Bar Chart

**Purpose**: Compare overhead (write performance impact) of different indexes

**Chart Type**: Horizontal Bar Chart

**Data Source**:
| Index | Overhead % |
|-------|------------|
| _id | 2% |
| email_1 | 5% |
| userId_date_-1 | 8% |
| text_search | 15% |

**Steps to Create**:

1. **Prepare Data**:
   - List all indexes
   - Calculate overhead percentage

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Bar Chart > Clustered Bar

3. **Format Chart**:
   - **Title**: "Index Write Overhead"
   - **X-Axis**: "Overhead (%)"
   - **Colors**: Traffic light system
     - <5%: Success Green
     - 5-10%: Warning Orange
     - >10%: Danger Red
   - **Data Labels**: Show percentage
   - **Sort**: Highest overhead at top

4. **Add Threshold Line**:
   - Vertical line at 10% (acceptable threshold)

5. **Position**: Top-right of Index Strategy worksheet

6. **Size**: 400px width × 300px height

---

### Chart 14: Index Usage Scatter Plot

**Purpose**: Identify unused or underutilized indexes

**Chart Type**: Scatter Plot (Bubble Chart)

**Data Source**:
| Index | Usage Count (X) | Size MB (Y) | Overhead (Size) |
|-------|-----------------|-------------|-----------------|
| _id | 1,000,000 | 50 | 2 |
| email_1 | 50,000 | 25 | 5 |
| unused_idx | 0 | 30 | 8 |

**Steps to Create**:

1. **Prepare Data**:
   - X-axis: Usage count
   - Y-axis: Index size
   - Bubble size: Overhead percentage

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Scatter > Bubble

3. **Format Chart**:
   - **Title**: "Index Usage Analysis"
   - **X-Axis**: "Usage Count (log scale)" (use logarithmic scale)
   - **Y-Axis**: "Size (MB)"
   - **Bubble Colors**:
     - Usage > 1000: Success Green (active)
     - Usage 1-1000: Warning Orange (low use)
     - Usage = 0: Danger Red (UNUSED - consider dropping)
   - **Data Labels**: Index names

4. **Add Quadrant Reference**:
   - Identify quadrants:
     - Top-right: High use, large size (justified)
     - Top-left: Low use, large size (review needed)
     - Bottom-left: Low use, small size (consider dropping)
     - Bottom-right: High use, small size (optimal)

5. **Position**: Center of Index Strategy worksheet

6. **Size**: 600px width × 400px height

---

## Development Checklist Charts

### Chart 15: Phase Completion Stacked Bar

**Purpose**: Show completion status across all phases at a glance

**Chart Type**: Stacked Bar Chart (100%)

**Data Source**:
| Phase | Completed | In Progress | Not Started |
|-------|-----------|-------------|-------------|
| Planning | 15 | 0 | 0 |
| Development | 10 | 5 | 10 |
| Testing | 5 | 10 | 5 |

**Steps to Create**:

1. **Prepare Data**:
   - Count tasks by phase and status
   - Columns: Completed, In Progress, Not Started

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Bar Chart > 100% Stacked Bar

3. **Format Chart**:
   - **Title**: "Development Progress by Phase"
   - **Colors**:
     - Completed: Success Green
     - In Progress: Header Blue
     - Not Started: Light Gray
   - **Data Labels**: Show percentages
   - **Legend**: Bottom

4. **Position**: Top of Development Checklist worksheet

5. **Size**: 600px width × 250px height

---

### Chart 16: Checklist Progress Waterfall

**Purpose**: Show cumulative progress through checklist phases

**Chart Type**: Waterfall Chart (Excel 2016+) or Column Chart

**Data Source**:
| Phase | Items Completed |
|-------|-----------------|
| Planning | 15 |
| Development | 25 |
| Testing | 20 |
| Deployment | 10 |
| Operations | 10 |

**Steps to Create**:

1. **Prepare Data**:
   - Cumulative completion by phase

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Waterfall Chart
   - (If Excel 2013-2015: Use Column Chart with floating bars)

3. **Format Chart**:
   - **Title**: "Cumulative Progress"
   - **Colors**: Gradient from light to dark green
   - **Data Labels**: Show cumulative total at each step
   - **Y-Axis**: "Total Items Completed"

4. **Add Target Line**:
   - Horizontal line at 80 (total items)
   - Label as "Target: 80 items"

5. **Position**: Bottom of Development Checklist

6. **Size**: 500px width × 300px height

---

## Cost Calculator Charts

### Chart 17: Cost Projection Line Chart

**Purpose**: Project costs over time with growth scenarios

**Chart Type**: Line Chart with Multiple Series

**Data Source**:
| Month | Current Growth | Conservative | Aggressive |
|-------|----------------|--------------|------------|
| 1 | $300 | $300 | $300 |
| 6 | $350 | $325 | $400 |
| 12 | $450 | $360 | $550 |

**Steps to Create**:

1. **Prepare Data**:
   - Base monthly cost
   - Projected costs under different growth scenarios

2. **Insert Chart**:
   - Select data range (all scenarios)
   - Insert tab > Charts > Line Chart

3. **Format Chart**:
   - **Title**: "Cost Projection (12 Months)"
   - **Y-Axis**: "Monthly Cost ($)"
   - **X-Axis**: "Month"
   - **Series Colors**:
     - Current Growth: Header Blue (solid line, 3pt)
     - Conservative: Success Green (dashed line, 2pt)
     - Aggressive: Warning Orange (dashed line, 2pt)
   - **Legend**: Top-right

4. **Add Budget Line**:
   - Horizontal line showing budget limit
   - Danger Red, dashed

5. **Position**: Top of Cost Calculator worksheet

6. **Size**: 600px width × 350px height

---

### Chart 18: Cost Comparison (Cluster Tiers)

**Purpose**: Compare costs across different MongoDB Atlas cluster tiers

**Chart Type**: Clustered Column Chart

**Data Source**:
| Tier | Monthly Cost |
|------|--------------|
| M10 | $57 |
| M20 | $144 |
| M30 | $389 |
| M40 | $778 |

**Steps to Create**:

1. **Prepare Data**:
   - List cluster tiers
   - Monthly base cost for each

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Column Chart

3. **Format Chart**:
   - **Title**: "Cluster Tier Pricing Comparison"
   - **Y-Axis**: "Monthly Cost ($)"
   - **Colors**: Single color (Header Blue) with gradient
   - **Data Labels**: Show costs above columns
   - **Highlight current tier**: Different color (Accent Gold)

4. **Add Cost/Performance Note**:
   - Text box with brief note on each tier's capabilities

5. **Position**: Right side of Cost Calculator

6. **Size**: 450px width × 350px height

---

## Capacity Planning Charts

### Chart 19: Storage Growth Projection (Exponential)

**Purpose**: Visualize storage growth over 12-36 months

**Chart Type**: Area Chart or Line Chart with shaded area

**Data Source**:
| Month | Storage (GB) |
|-------|--------------|
| 0 | 100 |
| 6 | 150 |
| 12 | 225 |
| 18 | 338 |
| 24 | 506 |

**Steps to Create**:

1. **Prepare Data**:
   - Use growth formula: `=CurrentStorage*POWER((1+GrowthRate),Month)`

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Area Chart

3. **Format Chart**:
   - **Title**: "Storage Growth Projection"
   - **Y-Axis**: "Storage (GB)"
   - **X-Axis**: "Month"
   - **Area Fill**: Light blue gradient
   - **Line**: Header Blue, 3pt
   - **Markers**: Show every 6 months

4. **Add Threshold Zones**:
   - Horizontal bands showing capacity tiers:
     - 0-500 GB: Green zone (M30 sufficient)
     - 500-1000 GB: Yellow zone (consider M40)
     - 1000+ GB: Orange zone (M50 or sharding needed)

5. **Add Annotations**:
   - Text boxes at key milestones:
     - "Reaches 500GB at Month 18"
     - "Sharding needed by Month 24"

6. **Position**: Top of Capacity Planning worksheet

7. **Size**: 700px width × 350px height

---

### Chart 20: Connection Pool Sizing

**Purpose**: Determine required connection pool size based on user growth

**Chart Type**: Column Chart with Line Overlay

**Data Source**:
| Month | Users | Connections Needed |
|-------|-------|--------------------|
| 0 | 100 | 360 |
| 6 | 150 | 540 |
| 12 | 225 | 810 |

**Steps to Create**:

1. **Prepare Data**:
   - Concurrent users growth
   - Connections = Users × 3 × 1.2 (buffer)

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Combo Chart
   - Users: Column
   - Connections: Line on secondary axis

3. **Format Chart**:
   - **Title**: "Connection Pool Planning"
   - **Primary Y-Axis**: "Concurrent Users"
   - **Secondary Y-Axis**: "Required Connections"
   - **Columns**: Light blue
   - **Line**: Header Blue, 3pt
   - **Data Labels**: Show connections on line

4. **Add Max Connection Line**:
   - Horizontal line showing cluster's max connections
   - Label when capacity reached

5. **Position**: Middle-right of Capacity Planning

6. **Size**: 500px width × 300px height

---

### Chart 21: Sharding Timeline

**Purpose**: Visualize when sharding is needed based on data growth

**Chart Type**: Combo Chart (Column + Line)

**Data Source**:
| Month | Data Size (GB) | Shard Threshold | Shards Needed |
|-------|----------------|-----------------|---------------|
| 6 | 200 | 500 | 1 |
| 12 | 350 | 500 | 1 |
| 18 | 525 | 500 | 2 |
| 24 | 750 | 500 | 2 |

**Steps to Create**:

1. **Prepare Data**:
   - Data growth over time
   - Shard threshold (constant, e.g., 500GB per shard)
   - Calculated shards needed

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Combo Chart
   - Data Size: Column chart
   - Shard Threshold: Line (constant)
   - Shards Needed: Line on secondary axis

3. **Format Chart**:
   - **Title**: "Sharding Requirements"
   - **Primary Y-Axis**: "Storage (GB)"
   - **Secondary Y-Axis**: "Number of Shards"
   - **Columns**: Gradient (green to orange as approaches threshold)
   - **Threshold Line**: Dashed red line
   - **Shards Line**: Stepped line (Header Blue)

4. **Add Annotations**:
   - Mark point where sharding needed
   - "Add 2nd shard: Month 18"

5. **Position**: Bottom of Capacity Planning worksheet

6. **Size**: 700px width × 300px height

---

## Use Case Selector Charts

### Chart 22: Pattern Comparison Radar (Multi-Series)

**Purpose**: Compare multiple patterns across different criteria

**Chart Type**: Radar Chart with Multiple Series

**Data Source**:
| Criteria | Embedded | Reference | Subset |
|----------|----------|-----------|--------|
| Performance | 9 | 7 | 8 |
| Scalability | 6 | 9 | 8 |
| Simplicity | 9 | 6 | 7 |
| Flexibility | 5 | 9 | 8 |

**Steps to Create**:

1. **Prepare Data**:
   - Rows: Criteria (Performance, Scalability, Simplicity, Flexibility, Maintenance)
   - Columns: Top 3 pattern candidates
   - Values: Scores 1-10

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Radar Chart

3. **Format Chart**:
   - **Title**: "Pattern Comparison"
   - **Series Colors**:
     - Pattern 1: Header Blue (filled, semi-transparent)
     - Pattern 2: Success Green (filled, semi-transparent)
     - Pattern 3: Accent Gold (filled, semi-transparent)
   - **Lines**: 2pt weight
   - **Markers**: Visible, 6pt
   - **Legend**: Bottom

4. **Highlight Winning Pattern**:
   - Bold line for highest total score
   - Add "Recommended" label

5. **Position**: Center of Use Case Selector worksheet

6. **Size**: 500px width × 500px height (square for symmetry)

---

### Chart 23: Complexity vs. Benefit Scatter Plot

**Purpose**: Help choose pattern based on implementation effort vs. benefit

**Chart Type**: Scatter Plot with Quadrants

**Data Source**:
| Pattern | Complexity (X) | Benefit (Y) |
|---------|----------------|-------------|
| Embedded | 2 | 8 |
| Reference | 5 | 7 |
| Subset | 6 | 9 |
| Bucket | 8 | 6 |

**Steps to Create**:

1. **Prepare Data**:
   - X-axis: Implementation complexity (1-10, low to high)
   - Y-axis: Expected benefit (1-10, low to high)

2. **Insert Chart**:
   - Select data range
   - Insert tab > Charts > Scatter Plot

3. **Format Chart**:
   - **Title**: "Pattern Effort vs. Benefit"
   - **X-Axis**: "Implementation Complexity"
   - **Y-Axis**: "Expected Benefit"
   - **Markers**: Large dots (10pt), colored by recommendation:
     - Top-left quadrant (low complexity, high benefit): Success Green - BEST
     - Top-right (high complexity, high benefit): Header Blue - CONSIDER
     - Bottom-left (low complexity, low benefit): Light Gray - OK
     - Bottom-right (high complexity, low benefit): Danger Red - AVOID
   - **Data Labels**: Pattern names next to markers

4. **Add Quadrant Lines**:
   - Vertical line at X=5
   - Horizontal line at Y=5
   - Label quadrants:
     - Top-Left: "Quick Wins" (green background)
     - Top-Right: "Strategic Investments"
     - Bottom-Left: "Low Priority"
     - Bottom-Right: "Avoid" (red background)

5. **Position**: Right side of Use Case Selector

6. **Size**: 500px width × 500px height

---

## Interactive Charts

### Creating Interactive Dashboards with Slicers

**Purpose**: Allow users to filter charts by selecting criteria

**Steps**:

1. **Convert Data to Table**:
   - Select data range
   - Insert tab > Table
   - Check "My table has headers"

2. **Create Pivot Table**:
   - Insert tab > PivotTable
   - Choose data table as source
   - Place in new worksheet or existing

3. **Insert Chart from Pivot Table**:
   - Select PivotTable
   - Insert tab > Chart
   - Choose appropriate chart type

4. **Add Slicers**:
   - Select PivotTable or Chart
   - PivotTable Analyze tab > Insert Slicer
   - Choose fields to filter by (e.g., Phase, Priority, Status)
   - Position slicers near chart

5. **Format Slicers**:
   - Right-click slicer > Slicer Settings
   - Style: Choose from gallery or custom colors (use theme colors)
   - Columns: Adjust for layout
   - Size: Make large enough for easy clicking

6. **Connect Slicer to Multiple Charts**:
   - Right-click slicer > Report Connections
   - Check all PivotTables/charts to connect

### Adding Drop-Down Filters

**Purpose**: Allow chart data source to change based on selection

**Steps**:

1. **Create Drop-Down List**:
   - Data Validation on a cell (e.g., B1)
   - List: Phase names or metric types

2. **Use Dynamic Named Range**:
   - Formula tab > Name Manager > New
   - Name: `ChartData`
   - Formula: `=OFFSET(Data!$A$2,0,0,MATCH(Dashboard!$B$1,Phases,0),5)`

3. **Link Chart to Dynamic Range**:
   - Select chart
   - Right-click > Select Data
   - Edit series to reference `ChartData` named range

4. **Label Drop-Down**:
   - Add text above dropdown: "Select View:"
   - Format cell for clarity

### Adding Buttons for Chart Views

**Purpose**: Toggle between different chart types or data views

**VBA Required**:

```vba
Sub SwitchToLineChart()
    ActiveSheet.ChartObjects("Chart1").Chart.ChartType = xlLine
End Sub

Sub SwitchToBarChart()
    ActiveSheet.ChartObjects("Chart1").Chart.ChartType = xlBarClustered
End Sub
```

**Button Setup**:
1. Developer tab > Insert > Button
2. Draw button on sheet
3. Assign macro (e.g., SwitchToLineChart)
4. Label button: "Line View" or "Bar View"

---

## Dashboard Layout

### Recommended Dashboard Organization

**Layout: 3-Section Dashboard**

#### Section 1: Header (Top)
- **Position**: Rows 1-5
- **Content**:
  - Project name (large, bold)
  - Project dates
  - Project owner
  - Last updated timestamp
- **Styling**: Header Blue background, white text

#### Section 2: Key Metrics (Upper Third)
- **Position**: Rows 6-20
- **Content**:
  - Overall progress gauge (left)
  - Phase progress bars (center)
  - Key statistics (right):
    - Days remaining
    - Budget variance
    - Team size
    - Risk score

#### Section 3: Visual Analytics (Middle Third)
- **Position**: Rows 21-40
- **Content**:
  - Cost breakdown pie chart (left)
  - Performance trend line chart (center-right, spans 2 columns)

#### Section 4: Detailed Status (Lower Third)
- **Position**: Rows 41-60
- **Content**:
  - Risk matrix bubble chart (left)
  - Recent milestones table (center)
  - Upcoming tasks list (right)

### Grid System

Use a **12-column grid** for alignment:
- Full width: 12 columns
- Half width: 6 columns
- Third width: 4 columns
- Quarter width: 3 columns

**Example Layout**:
```
[        Progress Gauge        ] [         Phase Bars           ]
      (4 columns)                      (8 columns)

[    Cost Pie    ] [           Performance Line                ]
   (4 columns)              (8 columns)
```

### Spacing and Padding

- **Between sections**: 2 blank rows (30 pixels)
- **Between charts in same section**: 1 blank row (15 pixels) or 20 pixels horizontal
- **Margins**: 50 pixels from left edge, 30 pixels from right edge
- **Chart to text**: 10 pixels minimum

### Color Zones

Use background colors to delineate sections:
- **Header**: Header Blue (30, 58, 138)
- **Metrics**: Light Gray (245, 245, 245)
- **Analytics**: White (255, 255, 255)
- **Status**: Very Light Blue (240, 245, 250)

---

## Chart Formatting

### Standard Chart Elements

#### Title
- **Font**: Calibri, 14pt, Bold
- **Color**: Header Blue (30, 58, 138)
- **Position**: Above chart, centered
- **Format**: "Title Case for All Words"

#### Axes
- **Font**: Calibri, 10pt, Regular
- **Color**: Dark Gray (100, 100, 100)
- **Format numbers**: Thousands separator, appropriate decimals
- **Axis Lines**: 1pt, Medium Gray

#### Data Labels
- **Font**: Calibri, 9-10pt, Bold
- **Color**: Match series color or contrasting
- **Position**: Outside end (bars), above (columns), centered (pie slices)
- **Format**: Numbers with appropriate precision

#### Legend
- **Font**: Calibri, 9pt, Regular
- **Position**: Bottom or Right (avoid top-left)
- **Border**: None or subtle gray
- **Only include** if multiple series

#### Gridlines
- **Style**: Dotted or dashed
- **Color**: Very Light Gray (230, 230, 230)
- **Weight**: 0.5pt
- **Major gridlines only** (no minor)
- **Consider removing** for cleaner look

### Chart Sizes (Standardized)

| Chart Type | Width | Height | Use Case |
|------------|-------|--------|----------|
| Small | 300px | 200px | Gauges, small pies |
| Medium | 500px | 300px | Standard bars, columns |
| Large | 700px | 400px | Line charts, scatter plots |
| Full Width | 1000px | 400px | Gantt charts, timelines |
| Square | 500px | 500px | Radar charts, bubble charts |

### Export Settings for Print/PDF

1. **Set Print Area**: Page Layout > Print Area > Set Print Area
2. **Page Setup**:
   - Orientation: Landscape (for most dashboards)
   - Scaling: Fit to 1 page wide
   - Margins: Narrow
3. **Chart Resolution**: Select chart > Format > Size > check "High quality"
4. **Export**: File > Export > Create PDF/XPS

---

## Troubleshooting

### Issue 1: Chart Not Updating with Data Changes

**Cause**: Chart data range is static, not dynamic

**Solution**:
- Use dynamic named ranges with OFFSET formula
- Or use Excel Tables (data automatically extends)

**Steps**:
1. Convert data range to Table: Insert > Table
2. Create chart from table
3. Chart updates automatically when rows added

### Issue 2: Too Many Data Points (Cluttered Chart)

**Cause**: Trying to visualize too much data

**Solutions**:
- **Aggregate data**: Show daily instead of hourly, weekly instead of daily
- **Use trendline**: Show overall trend instead of all points
- **Filter data**: Only show most recent or top N items
- **Split into multiple charts**: One chart per category

### Issue 3: Colors Don't Match Theme

**Cause**: Chart using default colors instead of custom theme

**Solution**:
1. Select chart element (series, bars, etc.)
2. Right-click > Format Data Series
3. Fill > Solid fill > Color > RGB values
4. Apply to each series individually

**Tip**: Create a custom theme with your colors:
- Page Layout > Colors > Customize Colors
- Set Accent colors to theme colors
- Save as "MongoDB Theme"
- Charts will use these colors by default

### Issue 4: Axis Scale Makes Data Hard to Read

**Cause**: Auto-scaling doesn't work well for your data

**Solutions**:

**For small variations in large numbers**:
- Break the axis (not recommended, can mislead)
- Better: Use a different chart type (e.g., change chart showing trend)

**For wide range of values**:
- Use logarithmic scale: Format Axis > Logarithmic scale
- Or show as percentage change instead of absolute values

**Manual axis scaling**:
1. Right-click axis > Format Axis
2. Axis Options:
   - Minimum: Set appropriate minimum
   - Maximum: Set appropriate maximum
   - Major unit: Set interval
3. Uncheck "Auto" for all

### Issue 5: Data Labels Overlapping

**Solutions**:

1. **Reduce font size**: 8-9pt for data labels
2. **Change position**: Outside end, or above/below
3. **Show only key labels**: Remove labels on smaller values
4. **Rotate labels**: Angle at 45° or 90°
5. **Use leader lines**: Connect labels to data points (pie charts)

**Steps for selective labels**:
1. Click data label twice (slow double-click) to select individual label
2. Press Delete to remove
3. Keep only important labels

### Issue 6: Chart Looks Pixelated in PDF

**Cause**: Low resolution export

**Solutions**:

1. **Increase chart size** before exporting (larger charts export at higher resolution)
2. **Use vector format**:
   - Copy chart
   - Paste Special as Picture (Enhanced Metafile)
   - Exports as vector (scales infinitely)
3. **Export settings**:
   - File > Export > Create PDF/XPS
   - Options > check "ISO 19005-1 compliant (PDF/A)"

### Issue 7: Chart Changes When Filtered

**Cause**: Chart includes hidden rows/columns

**Solution**:
1. Select chart
2. Chart Design tab > Select Data
3. Hidden and Empty Cells button
4. Choose "Show data in hidden rows and columns"

Or use PivotChart which filters properly.

---

## Chart Checklist

Before finalizing your charts:

### Content
- [ ] Chart title is clear and descriptive
- [ ] Axes are labeled with units
- [ ] Data source is current and accurate
- [ ] Legend is present (if multiple series)
- [ ] Data labels shown where helpful
- [ ] Appropriate chart type for data

### Design
- [ ] Colors match theme (Header Blue, Success Green, etc.)
- [ ] Font sizes are readable (10-14pt)
- [ ] Gridlines are subtle or removed
- [ ] White space provides breathing room
- [ ] No clutter or unnecessary elements

### Accuracy
- [ ] Axis scales are appropriate (start at zero for bar charts)
- [ ] Data is not misleading (no broken axes unless clearly indicated)
- [ ] Percentages add to 100% (for pie charts)
- [ ] Trends are calculated correctly

### Technical
- [ ] Chart updates when data changes
- [ ] Print layout is correct
- [ ] Export quality is high
- [ ] Interactive elements work (slicers, dropdowns)
- [ ] Formulas are correct and optimized

---

## Advanced Techniques

### 1. Combination Charts (Dual Axis)

Show two related metrics with different scales:

**Example**: Users (left axis) and Cost per User (right axis)

**Steps**:
1. Insert > Combo Chart
2. Choose series 1 chart type (e.g., Column)
3. Choose series 2 chart type (e.g., Line)
4. Check "Secondary Axis" for series 2
5. Format each axis independently

### 2. Dynamic Chart Titles

Link chart title to a cell:

**Steps**:
1. Select chart title
2. In formula bar, type: `=Dashboard!$A$1`
3. Title updates when cell A1 changes

### 3. Conditional Formatting in Charts

**Method 1**: Use formulas in data source
- Create calculated column with IF formula
- Use result in chart
- Apply colors based on value

**Method 2**: VBA automation
- Use VBA to change series colors based on values
- Runs on Workbook_Change event

### 4. Sparklines (Mini Charts in Cells)

**Purpose**: Show trends in a single cell

**Steps**:
1. Select empty cell
2. Insert > Sparklines > Line/Column/Win-Loss
3. Data Range: Select data (e.g., last 7 days)
4. Location: Current cell
5. Format: Design tab > Style

**Use in**:
- Dashboard tables for quick trends
- Next to KPIs to show direction
- Development checklist for phase trends

### 5. Scroll Bar for Time Period Selection

**Purpose**: Scroll through historical data in chart

**Requires**: Developer tab enabled, Form Controls

**Steps**:
1. Developer tab > Insert > Scroll Bar (Form Control)
2. Draw scroll bar above chart
3. Right-click > Format Control
4. Link to cell (e.g., B1)
5. Set min=1, max=12 (for 12 months)
6. Use linked cell value in chart formula:
   - `=OFFSET(Data!$A$1,B1,0,6,2)` (shows 6 months starting from month in B1)

---

**Document Version**: 1.0
**Last Updated**: November 2024
**Compatible with**: Microsoft Excel 2016, 2019, 2021, Office 365

For chart inspiration and best practices, refer to:
- Edward Tufte's "The Visual Display of Quantitative Information"
- Stephen Few's "Information Dashboard Design"
- Excel Chart documentation: support.microsoft.com/excel

Happy charting!

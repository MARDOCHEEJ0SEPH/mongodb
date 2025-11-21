# Excel Formatting Guide - MongoDB Developer Playbook

## 📋 Table of Contents

1. [Import Instructions](#import-instructions)
2. [Color Scheme Application](#color-scheme-application)
3. [Worksheet-Specific Formatting](#worksheet-specific-formatting)
4. [Conditional Formatting Rules](#conditional-formatting-rules)
5. [Data Validation Setup](#data-validation-setup)
6. [Cell Protection](#cell-protection)
7. [Print Layout Configuration](#print-layout-configuration)
8. [Troubleshooting](#troubleshooting)

---

## Import Instructions

### Step 1: Open Excel and Prepare Workbook

1. **Launch Microsoft Excel** (2016 or later recommended)
2. Create a new blank workbook: **File > New > Blank Workbook**
3. Save the workbook: **File > Save As**
   - Filename: `MongoDB_Developer_Playbook.xlsx`
   - Location: Choose your preferred directory
   - Format: Excel Workbook (*.xlsx)

### Step 2: Import CSV Files

For each of the 10 CSV files, follow these steps:

1. **Navigate to Data Import**:
   - Go to **Data tab** on the ribbon
   - Click **Get Data** (or **From Text/CSV** in some versions)
   - Select **From File > From Text/CSV**

2. **Select CSV File**:
   - Browse to your CSV file location
   - Select the first CSV file (e.g., `01_Dashboard.csv`)
   - Click **Import**

3. **Configure Import Settings**:
   - **File Origin**: UTF-8
   - **Delimiter**: Comma
   - **Data Type Detection**: Automatic
   - Click **Load To...**

4. **Choose Destination**:
   - Select **Existing worksheet**
   - Choose **New worksheet** (for first import)
   - Click **OK**

5. **Rename Worksheet Tab**:
   - Right-click on the worksheet tab at the bottom
   - Select **Rename**
   - Enter the worksheet name:
     - Sheet 1: `Dashboard`
     - Sheet 2: `Project Planning`
     - Sheet 3: `Schema Design`
     - Sheet 4: `Performance Metrics`
     - Sheet 5: `Index Strategy`
     - Sheet 6: `Development Checklist`
     - Sheet 7: `Best Practices`
     - Sheet 8: `Cost Calculator`
     - Sheet 9: `Capacity Planning`
     - Sheet 10: `Use Case Selector`

6. **Repeat for all 10 CSV files**

### Step 3: Arrange Worksheets in Order

1. Click and drag worksheet tabs to arrange them in the correct order (1-10)
2. The Dashboard should be the first visible sheet

---

## Color Scheme Application

### Primary Color Palette (RGB Values)

| Color Name | Hex Code | RGB Values | Usage |
|------------|----------|------------|-------|
| Header Blue | #1E3A8A | 30, 58, 138 | Worksheet headers, titles |
| Accent Gold | #F59E0B | 245, 158, 11 | Important highlights, warnings |
| Success Green | #10B981 | 16, 185, 129 | Completed items, positive metrics |
| Warning Orange | #F97316 | 249, 115, 22 | Caution items, moderate alerts |
| Danger Red | #EF4444 | 239, 68, 68 | Errors, critical issues |

### How to Apply Custom Colors in Excel

1. **Method 1: Using RGB Values**:
   - Select the cell(s) to format
   - Go to **Home tab > Font group**
   - Click **Fill Color dropdown**
   - Select **More Colors...**
   - Click **Custom tab**
   - Choose **RGB** color model
   - Enter the RGB values (e.g., Red: 30, Green: 58, Blue: 138)
   - Click **OK**

2. **Method 2: Create Custom Theme Colors**:
   - Go to **Page Layout tab > Themes group**
   - Click **Colors > Customize Colors...**
   - Replace standard colors with our palette:
     - Text/Background - Dark 1: Header Blue (30, 58, 138)
     - Accent 1: Success Green (16, 185, 129)
     - Accent 2: Warning Orange (249, 115, 22)
     - Accent 3: Danger Red (239, 68, 68)
     - Accent 4: Accent Gold (245, 158, 11)
   - Name the theme: "MongoDB Playbook"
   - Click **Save**

### Status Color Palette

| Status | Hex Code | RGB Values | Usage |
|--------|----------|------------|-------|
| Not Started | #E5E7EB | 229, 231, 235 | Tasks not yet begun |
| In Progress | #DBEAFE | 219, 234, 254 | Active tasks |
| Completed | #D1FAE5 | 209, 250, 229 | Finished items |
| Blocked | #FEE2E2 | 254, 226, 226 | Blocked tasks |
| Under Review | #FEF3C7 | 254, 243, 199 | Items being reviewed |

### Performance Indicator Colors

| Rating | Hex Code | RGB Values | Usage |
|--------|----------|------------|-------|
| Excellent | #059669 | 5, 150, 105 | < 100ms latency |
| Good | #10B981 | 16, 185, 129 | 100-200ms |
| Fair | #F59E0B | 245, 158, 11 | 200-500ms |
| Poor | #F97316 | 249, 115, 22 | 500-1000ms |
| Critical | #DC2626 | 220, 38, 38 | > 1000ms |

---

## Worksheet-Specific Formatting

### 1. Dashboard Worksheet

#### Header Row Formatting (Row 1)
1. **Select Row 1**: Click on the row number "1"
2. **Apply Header Blue Background**:
   - **Home > Fill Color**: RGB (30, 58, 138)
3. **Set Font**:
   - Font: **Calibri or Arial**
   - Size: **14pt**
   - Style: **Bold**
   - Color: **White**
4. **Adjust Row Height**:
   - Right-click row > **Row Height**: 30 pixels

#### Section Headers (e.g., "Project Information", "Overall Progress")
1. **Background**: Accent Gold (245, 158, 11)
2. **Font**: Bold, 12pt, White
3. **Borders**: Thick bottom border
4. **Alignment**: Center horizontal, Center vertical

#### Progress Bar Cells
1. **Select progress percentage cells** (e.g., B5:B10)
2. **Format as Percentage**:
   - Right-click > **Format Cells**
   - Category: **Percentage**
   - Decimal places: 0
3. **Add Data Bars**:
   - **Home > Conditional Formatting > Data Bars**
   - Choose **Gradient Fill** (Green)

#### Key Metrics Section
1. **Metric Labels** (Column A): Bold, Left-aligned
2. **Metric Values** (Column B):
   - Font size: 16pt
   - Bold
   - Color-coded based on value (use conditional formatting)
3. **Borders**: All cells with thin gray borders

#### Risk Dashboard
1. **Low Risk**: Green background (209, 250, 229)
2. **Medium Risk**: Yellow background (254, 243, 199)
3. **High Risk**: Red background (254, 226, 226)
4. **Font**: Bold for risk level

---

### 2. Project Planning Worksheet

#### Column Headers (Row 1)
- **Columns**: Task ID | Task Name | Phase | Owner | Start Date | End Date | Duration | Status | Progress % | Dependencies
- **Formatting**:
  - Background: Header Blue (30, 58, 138)
  - Font: Bold, 11pt, White
  - Alignment: Center
  - Borders: All borders, medium weight
  - Text Wrap: Enabled

#### Phase Groups
1. **Create Phase Sections**:
   - Insert blank rows between phases
   - Merge cells for phase headers
   - Background: Accent Gold (245, 158, 11)
   - Font: Bold, 12pt, White

2. **Phase Names**:
   - Planning Phase
   - Design Phase
   - Development Phase
   - Testing Phase
   - Deployment Phase

#### Date Columns (E & F)
- **Format**: `MM/DD/YYYY`
- **Alignment**: Center
- **Data Validation**: Only allow dates

#### Duration Column (G)
- **Formula**: `=F2-E2`
- **Format**: Number with " days" suffix
- **Conditional Formatting**:
  - > 30 days: Orange background
  - > 60 days: Red background

#### Status Column (H)
- **Data Validation**: Dropdown list
  - Options: Not Started | In Progress | Completed | Blocked | Under Review
- **Conditional Formatting** (see section below)

#### Progress Column (I)
- **Format**: Percentage (0 decimals)
- **Data Bars**: Green gradient
- **Conditional Formatting**:
  - 100%: Green background
  - 50-99%: Blue background
  - 1-49%: Yellow background
  - 0%: Gray background

#### Freeze Panes
1. **Select cell B2** (below headers, to the right of Task ID)
2. **View tab > Freeze Panes > Freeze Panes**
3. Now headers stay visible when scrolling

---

### 3. Schema Design Worksheet

#### Pattern Recommendation Matrix
1. **Header Row**:
   - Background: Header Blue
   - Font: Bold, White, 11pt

2. **Pattern Names Column** (Column A):
   - Background: Light gray (229, 231, 235)
   - Font: Bold, 10pt
   - Patterns:
     - Embedded Documents
     - Extended Reference
     - Subset Pattern
     - Computed Pattern
     - Bucket Pattern
     - Outlier Pattern
     - Polymorphic Pattern
     - Attribute Pattern

3. **Use Case Columns**:
   - Columns B-H: Different use case types
   - Cells contain: Recommended / Suitable / Not Recommended

#### Fit Score Cells
- **Format**: Number, 0 decimals
- **Conditional Formatting** (3-Color Scale):
  - Minimum (0): Red (220, 38, 38)
  - Midpoint (5): Yellow (245, 158, 11)
  - Maximum (10): Green (16, 185, 129)

#### Collection Planner Table
- **Column Headers**:
  - Collection Name | Pattern | Est. Doc Size | Est. Count | Total Size | Growth Rate
- **Est. Doc Size**: Number format with "KB" suffix
- **Est. Count**: Number with thousand separators
- **Total Size**: Formula: `=C5*D5`, format as MB
- **Growth Rate**: Percentage format

#### Borders
- **All tables**: Medium borders around entire table
- **All cells**: Thin internal borders

---

### 4. Performance Metrics Worksheet

#### Metrics Table Headers
- **Background**: Header Blue (30, 58, 138)
- **Font**: Bold, White, 11pt
- **Columns**:
  - Timestamp | Operation Type | Latency (ms) | Throughput (ops/sec) | Status | SLA Met?

#### Latency Column (C)
- **Format**: Number, 0 decimals, "ms" suffix
- **Conditional Formatting** (Icon Sets):
  - Green checkmark: < 100ms
  - Yellow exclamation: 100-500ms
  - Red X: > 500ms

#### SLA Met Column (F)
- **Formula**: `=IF(C2<200,"Yes","No")`
- **Conditional Formatting**:
  - "Yes": Green background (209, 250, 229), bold
  - "No": Red background (254, 226, 226), bold

#### Performance Summary Section
1. **Create Summary Table**:
   - Metric | Value | Target | Status
2. **Metrics to include**:
   - Average Latency
   - P95 Latency
   - P99 Latency
   - SLA Compliance %
   - Operations per Second

3. **Value Cells**: Large font (14pt), bold
4. **Status Column**:
   - Use formulas to compare Value vs Target
   - Icon sets or color coding

#### Sparklines for Trends
1. **Select empty column** (e.g., Column G)
2. **Insert > Sparklines > Line**
3. **Data Range**: Latency values for past 24 hours
4. **Style**: Choose a blue/green theme

---

### 5. Index Strategy Worksheet

#### Index Inventory Table
- **Headers**: Index Name | Collection | Fields | Type | Size (MB) | Cardinality | Usage Count | Overhead %
- **Header Formatting**: Header Blue background, white text, bold

#### Type Column
- **Data Validation**: Dropdown
  - Options: Single Field | Compound | Text | Geospatial | Hashed
- **Different colors per type**:
  - Single Field: Light blue
  - Compound: Light green
  - Text: Light yellow
  - Geospatial: Light purple
  - Hashed: Light orange

#### Size Column
- **Format**: Number with 2 decimals, "MB" suffix
- **Conditional Formatting** (Data Bars): Show relative sizes

#### Usage Count Column
- **Format**: Number with thousand separators
- **Conditional Formatting**:
  - 0 uses: Red background (unused index!)
  - 1-100: Yellow background
  - > 100: Green background

#### Overhead Column
- **Format**: Percentage, 1 decimal
- **Conditional Formatting** (Color Scale):
  - 0-5%: Green
  - 5-10%: Yellow
  - > 10%: Red

#### Compound Index Builder Section
1. **Create separate table** for building compound indexes
2. **Columns**: Field 1 | Field 2 | Field 3 | Sort Order | Est. Improvement
3. **Sort Order cells**: Dropdown (Ascending / Descending)
4. **Border**: Thick border around entire section

---

### 6. Development Checklist Worksheet

#### Phase Headers
1. **Insert merged cells** for each phase:
   - Planning Phase (15 items)
   - Development Phase (25 items)
   - Testing Phase (20 items)
   - Deployment Phase (10 items)
   - Operations Phase (10 items)

2. **Phase Header Formatting**:
   - Background: Accent Gold (245, 158, 11)
   - Font: Bold, 14pt, White
   - Alignment: Center
   - Row height: 25 pixels

#### Checklist Items Table
- **Columns**: # | Item | Critical? | Status | Notes
- **Column Widths**:
  - #: 40 pixels
  - Item: 400 pixels
  - Critical?: 80 pixels
  - Status: 100 pixels
  - Notes: 300 pixels

#### Critical Column (C)
- **Data Validation**: Dropdown (Yes / No)
- **Conditional Formatting**:
  - "Yes": Red background, white text, bold

#### Status Column (D)
- **Data Validation**: Dropdown
  - Options: ⬜ Not Started | 🔄 In Progress | ✓ Completed | ⚠ Blocked
- **Conditional Formatting**:
  - ✓ Completed: Green background (209, 250, 229)
  - 🔄 In Progress: Blue background (219, 234, 254)
  - ⚠ Blocked: Red background (254, 226, 226)
  - ⬜ Not Started: Gray background (229, 231, 235)

#### Progress Summary (Top of Sheet)
1. **Create summary section**:
   - Overall Progress: `=COUNTIF(D:D,"✓ Completed")/COUNTA(D:D)*100`
   - Planning: [Percentage]
   - Development: [Percentage]
   - Testing: [Percentage]
   - Deployment: [Percentage]
   - Operations: [Percentage]

2. **Format with large progress bars**

#### Alternating Row Colors
1. **Select all data rows**
2. **Home > Format as Table > Table Style Medium 2** (or similar)
3. Alternating light gray and white rows

---

### 7. Best Practices Worksheet

#### Category Headers
- **Background**: Header Blue (30, 58, 138)
- **Font**: Bold, White, 12pt
- **Categories**:
  - Schema Design Patterns
  - Query Optimization
  - Indexing Strategies
  - Security Best Practices
  - Performance Guidelines
  - Anti-Patterns to Avoid

#### Practice Items Table
- **Columns**: Category | Practice | Description | Priority | Reference
- **Priority Column**:
  - Dropdown: High | Medium | Low
  - Conditional Formatting:
    - High: Red background
    - Medium: Yellow background
    - Low: Green background

#### Description Column
- **Text Wrap**: Enabled
- **Alignment**: Top, Left
- **Row Height**: Auto-adjust

#### Search/Filter Area
1. **Enable AutoFilter**:
   - Select header row
   - **Data > Filter**
   - Filter icons appear on headers

2. **Add search box** (optional):
   - Insert a textbox above the table
   - Users can manually filter by typing

#### Reference Column
- **Hyperlinks**: Link to specific MongoDB documentation pages
- **Font Color**: Blue, underlined

---

### 8. Cost Calculator Worksheet

#### Input Section
1. **Background**: Light blue (219, 234, 254)
2. **Border**: Thick blue border around input area
3. **Font**: Bold labels, regular input values

#### Input Fields
- **Cluster Tier**: Dropdown (M0 Free | M10 | M20 | M30 | M40 | M50)
- **Region**: Dropdown (AWS - US East | AWS - EU West | GCP - US Central | Azure - East US)
- **Storage (GB)**: Number, 0 decimals
- **Data Transfer (GB/month)**: Number, 0 decimals
- **Backup Enabled**: Dropdown (Yes / No)
- **Support Tier**: Dropdown (Basic Free | Developer | Production)

#### Calculation Section
1. **Background**: Light green (209, 250, 229)
2. **Border**: Thick green border
3. **Font**: Bold labels, large values (14pt)

#### Cost Output Fields
- **Base Cluster Cost**: Currency format, USD
- **Storage Cost**: Currency format
- **Transfer Cost**: Currency format
- **Backup Cost**: Currency format
- **Support Cost**: Currency format
- **Total Monthly Cost**: Currency, bold, 16pt
- **Total Annual Cost**: Currency, bold, 16pt

#### Cost Breakdown Chart (Pie Chart)
- Insert a pie chart showing cost breakdown
- Data range: Cost components
- Position: Below calculation section
- Colors: Use theme colors

#### Currency Formatting
1. **Select all cost cells**
2. **Right-click > Format Cells**
3. **Category**: Currency
4. **Symbol**: $ (USD)
5. **Decimal places**: 2

---

### 9. Capacity Planning Worksheet

#### Current State Section
- **Background**: Light gray (229, 231, 235)
- **Headers**: Bold, 11pt

#### Inputs
- **Current Storage (GB)**: Number format
- **Current Document Count**: Number with thousand separators
- **Average Document Size (KB)**: Number, 2 decimals
- **Monthly Growth Rate**: Percentage, 1 decimal
- **Current Connections**: Number

#### Projection Table
- **Columns**: Month | Storage (GB) | Document Count | Required IOPS | Connection Pool | Shard Count
- **Month Column**: Number (1-12, 1-24, 1-36)
- **Format all projection columns**: Appropriate number formats

#### Growth Rate Visualization
1. **Conditional Formatting** on Storage column:
   - 3-color scale showing growth
   - Green (low), Yellow (medium), Red (high)

2. **Add Sparklines** for trend visualization

#### Alert Thresholds
1. **Create threshold indicators**:
   - Storage > 80% capacity: Red warning
   - IOPS approaching limits: Yellow warning
   - Connection pool nearing max: Orange warning

2. **Use Icon Sets** for visual alerts

---

### 10. Use Case Selector Worksheet

#### Use Case Characteristics Section
- **Background**: Light blue (219, 234, 254)
- **Input Fields**: Dropdowns for each characteristic
  - Data Volume: Small | Medium | Large | Very Large
  - Read:Write Ratio: Read Heavy | Balanced | Write Heavy
  - Consistency Needs: Eventual | Strong | Linearizable
  - Query Patterns: Simple | Complex | Mixed
  - Relationship Complexity: Simple | Moderate | Complex

#### Pattern Scoring Matrix
- **Table Structure**: Patterns in rows, Criteria in columns
- **Score Cells**: Numbers 1-10
- **Conditional Formatting** (3-color scale):
  - 1-3: Red
  - 4-7: Yellow
  - 8-10: Green

#### Recommendation Output
1. **Section Background**: Light green (209, 250, 229)
2. **Recommended Pattern**: Large font (16pt), bold
3. **Fit Score**: Display as percentage with progress bar
4. **Complexity Rating**: Icon set (Low/Medium/High)
5. **Risk Level**: Color-coded (Green/Yellow/Red)

#### Technology Stack Section
- **Display**: Bulleted list or table
- **Technologies**: MongoDB version, drivers, frameworks
- **Font**: Regular, 10pt

---

## Conditional Formatting Rules

### Rule 1: Status-Based Coloring

**Applied to**: All "Status" columns across worksheets

1. **Select Status column** (e.g., Column H)
2. **Home > Conditional Formatting > New Rule**
3. **Rule Type**: Format cells that contain
4. **Create multiple rules**:

| Condition | Format |
|-----------|--------|
| Cell Value = "Not Started" | Fill: Gray (229, 231, 235) |
| Cell Value = "In Progress" | Fill: Light Blue (219, 234, 254) |
| Cell Value = "Completed" | Fill: Light Green (209, 250, 229), Font: Bold |
| Cell Value = "Blocked" | Fill: Light Red (254, 226, 226), Font: Bold |
| Cell Value = "Under Review" | Fill: Light Yellow (254, 243, 199) |

**Excel Path**: Home > Conditional Formatting > Highlight Cells Rules > Equal To...

### Rule 2: Progress Percentage Coloring

**Applied to**: All progress percentage columns

1. **Select progress column**
2. **Home > Conditional Formatting > Color Scales**
3. **Choose 3-Color Scale**:
   - Minimum (0%): Red (239, 68, 68)
   - Midpoint (50%): Yellow (245, 158, 11)
   - Maximum (100%): Green (16, 185, 129)

**Or use custom rules**:
- 100%: Green background, bold
- 75-99%: Light green background
- 50-74%: Yellow background
- 25-49%: Light orange background
- 0-24%: Red background

### Rule 3: Date-Based Warnings (Approaching Deadlines)

**Applied to**: End Date columns in Project Planning

**Formula**: `=AND(E2<TODAY()+7, E2>TODAY(), H2<>"Completed")`

**Format**:
- Fill: Warning Orange (249, 115, 22)
- Font: White, Bold

**Meaning**: Highlights tasks due within 7 days that aren't completed

### Rule 4: Overdue Tasks

**Applied to**: End Date columns

**Formula**: `=AND(E2<TODAY(), H2<>"Completed")`

**Format**:
- Fill: Danger Red (239, 68, 68)
- Font: White, Bold

### Rule 5: Performance Latency Coloring

**Applied to**: Latency columns in Performance Metrics

**Custom Rules**:

```
Rule 1: =C2<100
Format: Fill Green (209, 250, 229), Font: Success Green (16, 185, 129), Bold

Rule 2: =AND(C2>=100, C2<200)
Format: Fill Light Green, Font: Green

Rule 3: =AND(C2>=200, C2<500)
Format: Fill Light Yellow, Font: Warning Orange (245, 158, 11)

Rule 4: =AND(C2>=500, C2<1000)
Format: Fill Light Orange, Font: Orange

Rule 5: =C2>=1000
Format: Fill Light Red, Font: Danger Red (239, 68, 68), Bold
```

### Rule 6: Priority-Based Highlighting

**Applied to**: Priority columns

**Direct Formatting**:
- High: Red background (254, 226, 226), Bold
- Medium: Yellow background (254, 243, 199)
- Low: Green background (209, 250, 229)

### Rule 7: Unused Index Detection

**Applied to**: Usage Count column in Index Strategy

**Formula**: `=G2=0`

**Format**:
- Fill: Danger Red (239, 68, 68)
- Font: White, Bold
- Icon: ⚠ Warning symbol

### Rule 8: Critical Item Alerts

**Applied to**: Development Checklist

**Formula**: `=AND(C2="Yes", D2<>"✓ Completed")`

**Format**:
- Fill: Light Red (254, 226, 226)
- Font: Bold
- Border: Thick red border

**Meaning**: Highlights critical items that aren't completed

### Rule 9: Cost Threshold Warnings

**Applied to**: Cost Calculator totals

**Custom Rules**:

```
Rule 1: Total Monthly Cost > Budget
Formula: =B20>B21
Format: Fill Red, Font White Bold

Rule 2: Total Monthly Cost > 90% of Budget
Formula: =B20>B21*0.9
Format: Fill Orange, Font Bold
```

### Rule 10: Capacity Alerts

**Applied to**: Capacity Planning projections

**Formula**: `=B2>1000` (for storage exceeding 1TB)

**Format**: Fill Orange, Font Bold

---

## Data Validation Setup

### Validation 1: Status Dropdown

**Location**: All Status columns

**Steps**:
1. Select the status column (e.g., H2:H100)
2. **Data tab > Data Validation**
3. **Settings tab**:
   - Allow: **List**
   - Source: `Not Started,In Progress,Completed,Blocked,Under Review`
   - ☑ Ignore blank
   - ☑ In-cell dropdown
4. **Input Message tab**:
   - Title: "Select Status"
   - Message: "Choose the current status of this task"
5. **Error Alert tab**:
   - Style: Stop
   - Title: "Invalid Status"
   - Message: "Please select a status from the dropdown list"
6. Click **OK**

### Validation 2: Priority Dropdown

**Location**: Priority columns

**List Items**: `High,Medium,Low`

**Same steps as above**, with appropriate messages

### Validation 3: Date Range Validation

**Location**: Start Date and End Date columns

**Steps**:
1. Select date column
2. **Data > Data Validation**
3. **Allow**: Date
4. **Data**: between
5. **Start date**: `=TODAY()-365` (up to 1 year ago)
6. **End date**: `=TODAY()+730` (up to 2 years in future)
7. **Input Message**: "Enter a valid date in MM/DD/YYYY format"
8. **Error Alert**: "Date must be within valid project timeline"

### Validation 4: Percentage Range

**Location**: Progress columns, Growth Rate columns

**Steps**:
1. Select percentage column
2. **Data > Data Validation**
3. **Allow**: Decimal
4. **Data**: between
5. **Minimum**: 0
6. **Maximum**: 1 (or 100 if not formatted as percentage)
7. **Input Message**: "Enter a percentage between 0% and 100%"

### Validation 5: Positive Numbers Only

**Location**: Storage, Document Count, Cost fields

**Steps**:
1. Select number column
2. **Data > Data Validation**
3. **Allow**: Decimal (or Whole number)
4. **Data**: greater than
5. **Minimum**: 0
6. **Error Alert**: "Value must be a positive number"

### Validation 6: Cluster Tier Dropdown

**Location**: Cost Calculator - Cluster Tier field

**List**: `M0 Free,M10,M20,M30,M40,M50,M60,M80,M140,M200,M300`

### Validation 7: Yes/No Validation

**Location**: Critical?, Backup Enabled?, etc.

**List**: `Yes,No`

### Validation 8: Pattern Type Dropdown

**Location**: Schema Design - Pattern column

**List**:
```
Embedded Documents,Extended Reference,Subset Pattern,Computed Pattern,Bucket Pattern,Outlier Pattern,Polymorphic Pattern,Attribute Pattern
```

### Validation 9: Index Type Dropdown

**Location**: Index Strategy - Type column

**List**: `Single Field,Compound,Text,Geospatial,Hashed,Wildcard`

### Validation 10: Custom Formula Validation

**Example**: End Date must be after Start Date

**Location**: End Date column

**Steps**:
1. Select End Date column (starting from row 2)
2. **Data > Data Validation**
3. **Allow**: Custom
4. **Formula**: `=F2>E2` (assuming E is Start Date, F is End Date)
5. **Error Alert**: "End date must be after start date"

---

## Cell Protection

### Why Protect Cells?

- Prevents accidental modification of formulas
- Protects calculated fields
- Allows users to edit only input cells
- Maintains workbook integrity

### Step-by-Step Protection Guide

#### Step 1: Unlock Input Cells

1. **Select all cells** (Ctrl+A)
2. **Right-click > Format Cells**
3. **Protection tab**
4. **Uncheck** "Locked"
5. Click **OK**

**Note**: This unlocks ALL cells. We'll lock formula cells next.

#### Step 2: Lock Formula Cells

1. **Identify all formula cells** in each worksheet
2. **Select formula cells** (use Ctrl+Click to select multiple ranges)
3. **Right-click > Format Cells**
4. **Protection tab**
5. **Check** "Locked"
6. **Check** "Hidden" (optional - hides formulas from formula bar)
7. Click **OK**

#### Step 3: Protect Worksheet

1. **Review tab > Protect Sheet**
2. **Enter password** (optional but recommended)
3. **Select allowed actions**:
   - ☑ Select locked cells
   - ☑ Select unlocked cells
   - ☑ Format cells (optional)
   - ☑ Sort
   - ☑ Use AutoFilter
   - ☐ Edit objects
   - ☐ Edit scenarios
4. Click **OK**
5. **Confirm password** if you set one

#### Step 4: Protect Workbook Structure

1. **Review tab > Protect Workbook**
2. **Check** "Structure" (prevents adding/deleting worksheets)
3. **Enter password** (optional)
4. Click **OK**

### Formula Cells to Lock (By Worksheet)

#### Dashboard
- Overall progress percentage
- Days remaining
- Budget variance
- Risk score totals
- All summary calculations

#### Project Planning
- Duration calculations (=End Date - Start Date)
- Phase progress percentages
- Critical path indicators

#### Performance Metrics
- Average latency
- Percentile calculations (P95, P99)
- SLA compliance percentage
- Throughput calculations

#### Cost Calculator
- ALL calculation cells (base cost, storage cost, total monthly, total annual)
- VLOOKUP formulas for pricing

#### Capacity Planning
- Future storage projections
- Required IOPS calculations
- Connection pool size formulas
- Shard count calculations

#### Schema Design
- Collection size calculations
- Pattern fit scores
- Complexity ratings

#### Development Checklist
- Phase completion percentages
- Overall progress
- Critical item counters

#### Index Strategy
- Index overhead calculations
- Size estimations
- Coverage analysis formulas

### Testing Protection

After protecting:

1. **Try to edit a locked cell** → Should show error: "The cell is protected"
2. **Try to edit an unlocked cell** → Should work normally
3. **Try to delete a worksheet** → Should be prevented if workbook protection is on
4. **Try to modify a formula** → Should be prevented

### Unprotecting for Maintenance

1. **Review tab > Unprotect Sheet**
2. **Enter password** if prompted
3. Make necessary changes
4. **Re-protect** when done

---

## Print Layout Configuration

### General Print Settings

#### Step 1: Set Print Area

1. **Select the data range** you want to print (e.g., A1:K50)
2. **Page Layout tab > Print Area > Set Print Area**

#### Step 2: Page Setup

1. **Page Layout tab > Page Setup** (dialog launcher)
2. **Page tab**:
   - Orientation: **Landscape** (for wide tables) or **Portrait**
   - Scaling: **Fit to 1 page wide by X pages tall**
   - Paper size: **Letter (8.5 x 11 in)**

3. **Margins tab**:
   - Top: 0.75"
   - Bottom: 0.75"
   - Left: 0.7"
   - Right: 0.7"
   - Header: 0.3"
   - Footer: 0.3"
   - ☑ Center on page: Horizontally

4. **Header/Footer tab**:
   - **Custom Header**:
     - Left: `&[Tab]` (worksheet name)
     - Center: `MongoDB Developer Playbook`
     - Right: `&[Date]` (current date)
   - **Custom Footer**:
     - Left: `&[File]` (filename)
     - Center: (blank)
     - Right: `Page &[Page] of &[Pages]`

5. **Sheet tab**:
   - **Rows to repeat at top**: $1:$1 (header row)
   - **Columns to repeat at left**: $A:$A (if applicable)
   - ☑ Gridlines (optional)
   - ☑ Black and white (optional, for draft printing)
   - **Page order**: Down, then over

### Worksheet-Specific Print Settings

#### Dashboard
- **Orientation**: Portrait
- **Fit to**: 1 page wide by 1 page tall
- **Print area**: A1:F40 (adjust based on content)
- **Print titles**: Row 1

#### Project Planning
- **Orientation**: Landscape
- **Fit to**: 1 page wide by X pages tall (allow multiple pages vertically)
- **Print area**: A1:J100 (adjust based on tasks)
- **Repeat rows**: 1:1 (header row on every page)

#### Development Checklist
- **Orientation**: Portrait
- **Fit to**: 1 page wide by X pages tall
- **Print area**: A1:E100
- **Repeat rows**: 1:1 and phase headers

#### Cost Calculator
- **Orientation**: Portrait
- **Fit to**: 1 page wide by 1 page tall
- **Print area**: Input and output sections only (exclude extra data)

#### Performance Metrics
- **Orientation**: Landscape
- **Fit to**: 1 page wide by X pages tall
- **Include**: Summary section + detailed metrics table

### Print Preview

1. **File > Print** (or Ctrl+P)
2. Review layout
3. Adjust settings if needed:
   - Margins
   - Scaling
   - Print area
4. **Print** or **Save as PDF**

### Print to PDF

1. **File > Print**
2. **Printer**: Select "Microsoft Print to PDF" or "Adobe PDF"
3. Click **Print**
4. Choose save location
5. Filename: `MongoDB_Playbook_Dashboard_2023-11-21.pdf`

### Page Breaks

#### Insert Manual Page Breaks

1. **Select row** where you want a page break
2. **Page Layout tab > Breaks > Insert Page Break**

#### View Page Breaks

1. **View tab > Page Break Preview**
2. Drag blue lines to adjust page breaks
3. **View tab > Normal** to return to normal view

### Print Titles (Repeat Headers)

1. **Page Layout tab > Print Titles**
2. **Rows to repeat at top**: Click in field, then select row 1
3. **Columns to repeat at left**: Select column A if needed
4. Click **OK**

Now headers will appear on every printed page.

### Scaling Options

**Option 1**: Fit to specific number of pages
- **Page Layout > Width**: 1 page
- **Page Layout > Height**: Automatic

**Option 2**: Scale by percentage
- **Page Layout > Scale**: 85% (or desired percentage)

**Option 3**: Fit all columns on one page
- **Page Layout > Width**: 1 page
- **Page Layout > Height**: Automatic

---

## Number Formatting

### Currency Format

**Applied to**: All cost-related cells

**Steps**:
1. Select cells
2. **Right-click > Format Cells**
3. **Category**: Currency
4. **Symbol**: $ USD
5. **Decimal places**: 2
6. **Negative numbers**: ($1,234.56) in red

**Keyboard shortcut**: Ctrl+Shift+$

### Percentage Format

**Applied to**: Progress, Growth Rate, Compliance percentage cells

**Steps**:
1. Select cells
2. **Home tab > Percentage Style** (%)
3. Adjust decimal places: **Home > Increase/Decrease Decimal**

**Keyboard shortcut**: Ctrl+Shift+%

### Number Format with Thousand Separators

**Applied to**: Document counts, large numbers

**Steps**:
1. Select cells
2. **Home tab > Comma Style**
3. Result: 1,234,567

**Keyboard shortcut**: Ctrl+Shift+!

### Date Format

**Applied to**: All date columns

**Steps**:
1. Select cells
2. **Right-click > Format Cells**
3. **Category**: Date
4. **Type**: MM/DD/YYYY or DD-MMM-YYYY
5. Click **OK**

**Recommended format**: `3/14/2023` or `14-Mar-2023`

### Custom Number Formats

#### Storage Size (GB)

**Format Code**: `0" GB"`

**Example**: 500 displays as "500 GB"

#### Latency (milliseconds)

**Format Code**: `0" ms"`

**Example**: 150 displays as "150 ms"

#### Duration (days)

**Format Code**: `0" days"`

**Example**: 30 displays as "30 days"

#### Custom Percentage with 1 Decimal

**Format Code**: `0.0%`

**Example**: 0.756 displays as "75.6%"

---

## Advanced Formatting Tips

### 1. Table Styles

**Convert ranges to Excel Tables** for automatic formatting:

1. Select data range (including headers)
2. **Home tab > Format as Table**
3. Choose a table style (recommend Table Style Medium 2-9)
4. ☑ My table has headers
5. Click **OK**

**Benefits**:
- Automatic alternating row colors
- Built-in filtering
- Easy to add rows
- Structured references in formulas

### 2. Cell Borders

**Quick border shortcut**:
1. Select range
2. **Home tab > Borders dropdown**
3. Choose:
   - **All Borders**: For data tables
   - **Thick Box Border**: For sections
   - **Top and Double Bottom Border**: For totals

### 3. Alignment

**Vertical Alignment**:
- Headers: Center vertical
- Data: Top vertical (for multi-line cells)

**Horizontal Alignment**:
- Text: Left
- Numbers: Right
- Headers: Center

**Text Wrapping**:
- **Home tab > Wrap Text** for long descriptions

### 4. Row Heights and Column Widths

**Auto-fit**:
- Double-click column border to auto-fit width
- Double-click row border to auto-fit height

**Manual sizing**:
- Right-click row/column > Row Height / Column Width
- Enter specific value in pixels

### 5. Merge Cells (Use Sparingly)

**When to merge**:
- Section headers
- Report titles
- Phase labels

**How to merge**:
1. Select cells
2. **Home tab > Merge & Center**

**Warning**: Merged cells can cause issues with sorting and filtering

### 6. Conditional Icons

**Add icon sets** for visual indicators:

1. Select range
2. **Home > Conditional Formatting > Icon Sets**
3. Choose:
   - 3 Arrows (for trends)
   - 3 Traffic Lights (for status)
   - 3 Symbols (checkmark, exclamation, X)
   - 5 Quarters (for progress)

### 7. Sparklines

**Mini charts in cells**:

1. Select empty cell
2. **Insert tab > Sparklines > Line** (or Column or Win/Loss)
3. **Data Range**: Select data
4. Click **OK**
5. **Design tab**: Choose style and markers

### 8. Named Ranges

**Create named ranges** for cleaner formulas:

1. Select range (e.g., B2:B50 with statuses)
2. **Formulas tab > Define Name**
3. Name: `Project_Status`
4. Click **OK**

**Usage in formulas**:
- Old: `=COUNTIF(B2:B50,"Completed")`
- New: `=COUNTIF(Project_Status,"Completed")`

---

## Troubleshooting

### Issue 1: Formulas Not Calculating

**Solutions**:
1. **Check Calculation Options**:
   - **Formulas tab > Calculation Options**
   - Select **Automatic**

2. **Force Recalculation**:
   - Press **F9** (recalculate all)
   - Press **Ctrl+Alt+F9** (force full recalculation)

3. **Check for Text-Formatted Numbers**:
   - Numbers stored as text won't calculate
   - Look for green triangle in cell corner
   - Select cells > Click warning > Convert to Number

### Issue 2: Conditional Formatting Not Working

**Solutions**:
1. **Check Formula References**:
   - Ensure formulas use relative/absolute references correctly
   - Example: `=$D2="Completed"` ($ locks column D, allows rows to vary)

2. **Check Rule Order**:
   - **Home > Conditional Formatting > Manage Rules**
   - Rules are applied top to bottom
   - ☑ Stop if True (for first matching rule)

3. **Clear and Reapply**:
   - Select range
   - **Home > Conditional Formatting > Clear Rules > Clear Rules from Selected Cells**
   - Reapply formatting

### Issue 3: Data Validation Not Showing Dropdown

**Solutions**:
1. **Check Validation Settings**:
   - Select cell
   - **Data > Data Validation**
   - Ensure **In-cell dropdown** is checked

2. **Check for Merged Cells**:
   - Data validation doesn't work well with merged cells
   - Unmerge if necessary

3. **Reapply Validation**:
   - Clear validation: **Data > Data Validation > Clear All**
   - Reapply with correct settings

### Issue 4: Print Area Too Small/Large

**Solutions**:
1. **Adjust Print Area**:
   - **Page Layout > Print Area > Clear Print Area**
   - Select correct range
   - **Page Layout > Print Area > Set Print Area**

2. **Check Scaling**:
   - **Page Layout tab**
   - Adjust **Width** and **Height** settings

3. **Use Page Break Preview**:
   - **View > Page Break Preview**
   - Drag blue lines to adjust

### Issue 5: Colors Not Matching Specification

**Solutions**:
1. **Use RGB Values**:
   - Don't rely on theme colors
   - Always use **More Colors > Custom > RGB**
   - Enter exact RGB values

2. **Check Color Model**:
   - Ensure RGB is selected (not HSL)

3. **Save as Custom Theme**:
   - Create and save custom theme to ensure consistency

### Issue 6: Formulas Showing Instead of Results

**Solutions**:
1. **Check Show Formulas Mode**:
   - **Formulas tab > Show Formulas** (toggle off)
   - Or press **Ctrl+`** (grave accent)

2. **Check Cell Format**:
   - Right-click cell > Format Cells
   - Category should NOT be "Text"
   - Change to "General" or appropriate format

### Issue 7: #REF! Error in Formulas

**Cause**: Formula references deleted cells

**Solutions**:
1. **Check formula**: Click cell, review formula bar
2. **Find broken reference**: Look for #REF! in formula
3. **Update reference**: Correct the cell reference
4. **Undo if possible**: Ctrl+Z to undo deletion

### Issue 8: Worksheet Protection Preventing Edits

**Solutions**:
1. **Unprotect Sheet**:
   - **Review tab > Unprotect Sheet**
   - Enter password if required

2. **Check Locked Cells**:
   - Select cell > Right-click > Format Cells > Protection
   - Uncheck "Locked" if it should be editable

3. **Re-protect** after editing

### Issue 9: Slow Performance with Large Workbook

**Solutions**:
1. **Reduce Conditional Formatting**:
   - Too many rules can slow down Excel
   - Combine or remove unnecessary rules

2. **Limit Volatile Functions**:
   - Avoid excessive use of NOW(), TODAY(), RAND()
   - Use static values where possible

3. **Turn Off Automatic Calculation** (temporarily):
   - **Formulas > Calculation Options > Manual**
   - Calculate manually with F9
   - Return to Automatic when done

4. **Remove Unused Formatting**:
   - Clear formatting from empty cells
   - Delete unused rows/columns

### Issue 10: Import Issues from CSV

**Solutions**:
1. **Check Encoding**:
   - CSV should be UTF-8
   - Re-export with correct encoding if needed

2. **Check Delimiter**:
   - Ensure CSV uses comma delimiter
   - Not semicolon or tab

3. **Import Using Text Import Wizard**:
   - **Data > From Text/CSV**
   - Manually specify delimiter and data types

4. **Check for Hidden Characters**:
   - Look for extra spaces or line breaks
   - Use TRIM() function to clean data

---

## Final Checklist

Before distributing your formatted workbook:

- [ ] All 10 worksheets imported and renamed
- [ ] Color scheme applied consistently (using RGB values)
- [ ] All header rows formatted (Header Blue, bold, white text)
- [ ] Conditional formatting rules applied to all relevant columns
- [ ] Data validation dropdowns working in all input fields
- [ ] All formula cells locked
- [ ] Worksheets protected (with password if desired)
- [ ] Workbook structure protected
- [ ] Print areas set for each worksheet
- [ ] Page headers/footers configured
- [ ] Named ranges created for key data ranges
- [ ] All formulas calculating correctly
- [ ] Currency and percentage formats applied
- [ ] Date formats consistent
- [ ] Borders and shading applied to tables
- [ ] Freeze panes set on scrollable worksheets
- [ ] AutoFilter enabled on data tables
- [ ] Tested on Excel 2016+ (or target version)
- [ ] File saved as .xlsx format
- [ ] Backup copy saved

---

## Additional Resources

### Excel Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl+C | Copy |
| Ctrl+V | Paste |
| Ctrl+Z | Undo |
| Ctrl+Y | Redo |
| Ctrl+B | Bold |
| Ctrl+U | Underline |
| Ctrl+1 | Format Cells dialog |
| Ctrl+Shift+$ | Apply Currency format |
| Ctrl+Shift+% | Apply Percentage format |
| Ctrl+Shift+! | Apply Number format with commas |
| Ctrl+; | Insert current date |
| Ctrl+Shift+: | Insert current time |
| Alt+H+H | Fill color |
| Alt+H+B | Borders |
| F4 | Repeat last action or toggle absolute references |
| F9 | Recalculate all |

### Recommended Excel Add-ins

- **Power Query**: Advanced data import and transformation
- **Power Pivot**: Data modeling and analysis
- **Solver**: Optimization problems
- **Analysis ToolPak**: Statistical analysis

---

**Document Version**: 1.0
**Last Updated**: November 2024
**Compatible with**: Microsoft Excel 2016, 2019, 2021, Office 365

For questions or support, refer to the main README.md or consult Excel's built-in help (F1).

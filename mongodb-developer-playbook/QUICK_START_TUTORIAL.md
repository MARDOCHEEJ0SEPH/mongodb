# Quick Start Tutorial - MongoDB Developer Playbook

## 📋 Table of Contents

1. [Welcome](#welcome)
2. [10-Minute Setup](#10-minute-setup)
3. [First Project Walkthrough](#first-project-walkthrough)
4. [Common Tasks](#common-tasks)
5. [Visual Guide](#visual-guide)
6. [Keyboard Shortcuts](#keyboard-shortcuts)
7. [Troubleshooting FAQ](#troubleshooting-faq)
8. [Next Steps](#next-steps)

---

## Welcome

Welcome to the MongoDB Developer Playbook! This quick start guide will have you up and running in just 10 minutes. Whether you're a MongoDB beginner or experienced developer, this playbook provides structured tools to plan, build, and optimize your MongoDB projects.

### What You'll Learn

- ✅ How to set up the playbook in Excel
- ✅ How to start your first project
- ✅ Essential tasks and workflows
- ✅ Time-saving tips and shortcuts
- ✅ How to troubleshoot common issues

### What You'll Need

- **Microsoft Excel 2016 or later** (Windows or Mac)
- **15 minutes** of your time
- **Basic Excel knowledge** (opening files, entering data)
- **Optional**: CSV files from the playbook package

### Let's Get Started!

---

## 10-Minute Setup

### Step 1: Open Excel (30 seconds)

1. **Launch Microsoft Excel**
   - Windows: Start Menu > Excel
   - Mac: Applications > Excel

2. **Create new workbook**
   - Click **Blank Workbook**

3. **Save immediately**
   - File > Save As
   - Name: `MongoDB_Project_[YourProjectName].xlsx`
   - Location: Choose your projects folder
   - Click **Save**

**💡 Pro Tip**: Save as `.xlsm` (Macro-Enabled Workbook) if you plan to use VBA automation later.

---

### Step 2: Import CSV Files (3 minutes)

**If you have CSV files**:

1. **Import first CSV** (Dashboard):
   - Go to **Data tab**
   - Click **Get Data > From File > From Text/CSV**
   - Select `01_Dashboard.csv`
   - Click **Import**
   - Preview looks good? Click **Load**

2. **Repeat for all 10 worksheets**:
   - 01_Dashboard.csv
   - 02_Project_Planning.csv
   - 03_Schema_Design.csv
   - 04_Performance_Metrics.csv
   - 05_Index_Strategy.csv
   - 06_Development_Checklist.csv
   - 07_Best_Practices.csv
   - 08_Cost_Calculator.csv
   - 09_Capacity_Planning.csv
   - 10_Use_Case_Selector.csv

3. **Rename worksheet tabs**:
   - Right-click tab at bottom
   - Select **Rename**
   - Remove numbers and file extensions
   - Result: "Dashboard", "Project Planning", etc.

**If you don't have CSV files**:
- You can create worksheets manually
- Follow the structure in README.md
- Or download templates from the repository

---

### Step 3: Set Up Dashboard (2 minutes)

1. **Navigate to Dashboard worksheet**
   - Click the "Dashboard" tab at bottom

2. **Enter project information**:
   ```
   Cell B2: [Your Project Name] (e.g., "E-commerce Platform")
   Cell B3: [Start Date] (e.g., 11/01/2024)
   Cell B4: [End Date] (e.g., 03/31/2025)
   Cell B5: [Your Name]
   ```

3. **Set budget** (if applicable):
   ```
   Cell B9: [Monthly Budget] (e.g., 5000)
   ```

**What you should see**:
- Project name appears in header
- Dates show in proper format
- Formulas calculate days remaining automatically

---

### Step 4: Apply Basic Formatting (2 minutes)

1. **Format header row** (Row 1 of each worksheet):
   - Select Row 1 (click row number)
   - **Home tab > Fill Color**: Choose dark blue
   - **Font Color**: White
   - **Font Style**: Bold
   - **Font Size**: 11pt

2. **Freeze panes** (so headers stay visible):
   - Select cell **B2** (below and right of headers)
   - **View tab > Freeze Panes > Freeze Panes**
   - Now scroll down/right - headers stay in place!

3. **Add borders** to data tables:
   - Select data range (e.g., A1:K50)
   - **Home tab > Borders > All Borders**

**What you should see**:
- Clean, professional-looking headers
- Headers remain visible when you scroll
- Clear cell boundaries

---

### Step 5: Set Up Data Validation (2.5 minutes)

This step adds dropdown lists for easy data entry.

**Status Dropdown** (Project Planning, Development Checklist):

1. Go to **Project Planning** worksheet
2. Select **Column H** (Status column), rows 2-100
3. **Data tab > Data Validation**
4. Settings:
   - Allow: **List**
   - Source: `Not Started,In Progress,Completed,Blocked,Under Review`
   - ☑ Ignore blank
   - ☑ In-cell dropdown
5. Click **OK**

6. **Test it**:
   - Click on any cell in Column H
   - You should see a dropdown arrow
   - Click to see options

**Repeat for other common dropdowns**:
- **Priority**: `High,Medium,Low`
- **Phase**: `Planning,Design,Development,Testing,Deployment`
- **Yes/No fields**: `Yes,No`

**What you should see**:
- Dropdown arrows in validated cells
- Easy selection of values (no typing!)
- Consistent data entry

---

### Step 6: Quick Formula Check (1 minute)

Let's verify formulas are working:

1. **Go to Dashboard**
2. **Check Overall Progress** (Cell B5):
   - Should show 0% (or actual % if tasks are completed)
   - Formula: Counts completed tasks / total tasks

3. **Check Days Remaining** (Cell B6):
   - Should show number of days until project end date
   - Updates automatically each day!

4. **Test a formula**:
   - Go to **Project Planning**
   - Enter test task in Row 2:
     - Column B: "Test Task"
     - Column E: Today's date
     - Column F: Date one week from now
     - Column H: Select "In Progress"
   - Column G (Duration) should calculate automatically (7 days)

**What you should see**:
- Formulas calculate automatically
- Duration appears without manual entry
- Dashboard updates with task count

---

### Setup Complete! 🎉

**You're ready to use the MongoDB Developer Playbook!**

Take a moment to:
- ☑ Save your workbook (Ctrl+S or Cmd+S)
- ☑ Explore the worksheets (click tabs at bottom)
- ☑ Review the README.md for detailed information

---

## First Project Walkthrough

Let's walk through setting up your first MongoDB project using the playbook.

**Scenario**: You're building a blog platform with MongoDB.

**Time**: 15 minutes

---

### Phase 1: Project Planning (5 minutes)

#### Step 1: Define Project Basics

1. **Go to Dashboard**
2. **Enter project details**:
   ```
   Project Name: Blog Platform MVP
   Start Date: 12/01/2024
   End Date: 02/15/2025
   Owner: [Your Name]
   Team Size: 3 developers
   Monthly Budget: $500
   ```

#### Step 2: Break Down Tasks

1. **Go to Project Planning worksheet**
2. **Enter initial tasks**:

| Task ID | Task Name | Phase | Owner | Start Date | End Date | Status |
|---------|-----------|-------|-------|------------|----------|--------|
| 1 | Requirements gathering | Planning | You | 12/01/24 | 12/05/24 | Not Started |
| 2 | Design database schema | Planning | Developer A | 12/06/24 | 12/10/24 | Not Started |
| 3 | Setup MongoDB Atlas | Planning | DevOps | 12/11/24 | 12/12/24 | Not Started |
| 4 | Create user collection | Development | Developer A | 12/13/24 | 12/17/24 | Not Started |
| 5 | Create posts collection | Development | Developer B | 12/13/24 | 12/17/24 | Not Started |
| 6 | Implement CRUD operations | Development | Developer A | 12/18/24 | 12/24/24 | Not Started |

3. **Duration calculates automatically** in Column G

**What you should see**:
- List of tasks with dates
- Phases organized logically
- Owners assigned
- Durations calculated

---

### Phase 2: Schema Design (3 minutes)

1. **Go to Schema Design worksheet**
2. **Define your use case**:
   ```
   Use Case Type: Content Management (Blog)
   Data Volume: Medium (10K-100K posts)
   Read/Write Ratio: Read Heavy (80/20)
   Consistency: Eventual consistency OK
   ```

3. **Plan collections**:

| Collection | Pattern | Avg Doc Size | Est. Count | Purpose |
|------------|---------|--------------|------------|---------|
| users | Embedded | 2 KB | 1,000 | User profiles with embedded settings |
| posts | Extended Reference | 5 KB | 10,000 | Blog posts with author reference |
| comments | Bucket | 0.5 KB | 50,000 | Bucketed by post (100 comments per bucket) |
| categories | Simple | 0.3 KB | 50 | Lookup table |

4. **Pattern recommendation** calculates automatically based on your inputs

**What you should see**:
- Collection sizes estimated
- Pattern recommendations for each collection
- Total storage projection

---

### Phase 3: Index Strategy (3 minutes)

1. **Go to Index Strategy worksheet**
2. **Plan essential indexes**:

| Index Name | Collection | Fields | Type | Purpose |
|------------|------------|--------|------|---------|
| _id | All | _id | Single | Default primary key |
| email_1 | users | email | Single | User lookup by email |
| userId_postDate | posts | userId, postDate | Compound | Author's posts chronologically |
| postId_1 | comments | postId | Single | Comments by post |
| title_text | posts | title, body | Text | Full-text search |

3. **Estimate overhead**:
   - Formula calculates write performance impact
   - Aim for <10% total overhead

**What you should see**:
- Planned indexes organized by collection
- Overhead calculations
- Coverage analysis

---

### Phase 4: Cost Planning (2 minutes)

1. **Go to Cost Calculator worksheet**
2. **Configure cluster**:
   ```
   Cluster Tier: M10 (recommended for dev/staging)
   Region: AWS - US East
   Storage (GB): 10
   Data Transfer (GB/month): 5
   Backup Enabled: Yes
   Support Tier: Basic (Free)
   ```

3. **Review calculated costs**:
   - Base cluster: ~$57/month
   - Storage: ~$2.50/month
   - Transfer: ~$0.60/month
   - Backup: ~$2/month
   - **Total: ~$62/month** (well under $500 budget!)

**What you should see**:
- Monthly and annual cost projections
- Cost breakdown pie chart
- Budget comparison

---

### Phase 5: Development Checklist (2 minutes)

1. **Go to Development Checklist worksheet**
2. **Review checklist items** (80+ items across 5 phases)
3. **Mark completed items** as you progress:
   - Click cell in Status column
   - Select "✓ Completed" from dropdown

4. **Track progress**:
   - Overall progress updates automatically
   - Phase completion percentages calculate

**Example - Mark first items complete**:
```
☑ Define project scope and objectives
☑ Identify key stakeholders
☑ Determine success criteria
☐ Create project timeline (in progress)
```

**What you should see**:
- Comprehensive checklist organized by phase
- Progress percentages
- Critical items highlighted

---

### First Project Complete! 🎊

**You've successfully**:
- ✅ Set up a new MongoDB project
- ✅ Planned tasks and timeline
- ✅ Designed schema with appropriate patterns
- ✅ Planned indexes
- ✅ Calculated costs
- ✅ Started tracking development progress

**Next**: Continue working through the Development Checklist and update your progress regularly!

---

## Common Tasks

### Task 1: Add a New Task to Project Planning

**Time**: 30 seconds

1. Go to **Project Planning** worksheet
2. Find last row with data
3. Enter new task in next row:
   - Task ID: Next sequential number
   - Task Name: Description
   - Phase: Select from dropdown
   - Owner: Name or role
   - Start Date: Date picker or type MM/DD/YYYY
   - End Date: Future date
   - Status: Select from dropdown (start with "Not Started")
4. Duration calculates automatically
5. Progress updates on Dashboard

**Tip**: Copy formatting from row above (Ctrl+C, then Ctrl+Alt+V > Formats)

---

### Task 2: Update Task Status

**Time**: 5 seconds

1. Go to **Project Planning** worksheet
2. Find the task row
3. Click **Status column** (H)
4. Select new status from dropdown:
   - Not Started → In Progress (when you start)
   - In Progress → Completed (when done)
   - Any → Blocked (if stuck)
5. Dashboard progress updates automatically

**Tip**: Use filters (Data > Filter) to see only "In Progress" tasks

---

### Task 3: Log Performance Metrics

**Time**: 1 minute per batch

**Manual Entry**:
1. Go to **Performance Metrics** worksheet
2. Find next empty row
3. Enter data:
   - Timestamp: Now() or specific time
   - Operation Type: Query, Insert, Update, etc.
   - Latency (ms): Response time
   - Throughput (ops/sec): Operations per second
   - Status: Success or Error

**Batch Import** (see VBA_MACROS.md):
- Export logs from MongoDB Atlas
- Use Import macro to load CSV
- Faster for large datasets

**What happens**:
- Average latency calculates automatically
- P95 and P99 percentiles update
- SLA compliance updates
- Charts reflect new data

---

### Task 4: Calculate Monthly Costs

**Time**: 2 minutes

1. Go to **Cost Calculator** worksheet
2. **Update inputs** (yellow cells):
   - Cluster Tier: Current or planned tier
   - Storage (GB): Current usage or projection
   - Data Transfer (GB/month): Estimate based on traffic
   - Backup: Yes/No
   - Support Tier: Your current tier
3. **Review outputs** (green cells):
   - Total Monthly Cost
   - Total Annual Cost
   - Cost breakdown
4. **Compare to budget** on Dashboard

**Tip**: Use "What-If Analysis" to test different scenarios:
- Data > What-If Analysis > Data Table
- Test multiple cluster tiers simultaneously

---

### Task 5: Plan Capacity for Growth

**Time**: 3 minutes

1. Go to **Capacity Planning** worksheet
2. **Enter current state**:
   - Current Storage (GB): Today's usage
   - Current Document Count: Total documents
   - Monthly Growth Rate: Estimated % (e.g., 10% = 0.10)
3. **Review projections**:
   - Storage projections for 12-36 months
   - Required IOPS
   - Connection pool sizing
   - Sharding requirements
4. **Note milestones**:
   - When to scale cluster tier
   - When to implement sharding
   - When to optimize indexes

**What you should see**:
- Growth curve over time
- Alerts when thresholds approached
- Scaling recommendations

---

### Task 6: Generate Status Report

**Time**: 2 minutes

**Manual Method**:
1. Ensure all data is current
2. Go to **Dashboard** worksheet
3. **File > Print Preview**
4. Adjust print area if needed
5. **File > Save As > PDF**
6. Choose location and filename
7. Share PDF with stakeholders

**Automated Method** (with VBA):
1. Run **RefreshDashboard** macro (updates all calculations)
2. Run **GenerateReport** macro (creates PDF)
3. Review and share

**Report includes**:
- Overall progress
- Phase status
- Key metrics
- Cost summary
- Risk dashboard

---

### Task 7: Mark Critical Checklist Item

**Time**: 15 seconds

1. Go to **Development Checklist** worksheet
2. Find the item
3. **Column C** (Critical?): Select "Yes" from dropdown
4. Item highlights in red if not completed
5. Dashboard shows critical item count

**Use for**:
- Security implementations
- Data migration steps
- Production readiness items
- Compliance requirements

**Tip**: Filter by Critical=Yes to see all critical items

---

### Task 8: Choose Schema Pattern

**Time**: 5 minutes

1. Go to **Use Case Selector** worksheet
2. **Answer questions** about your use case:
   - Data Volume: Small/Medium/Large/Very Large
   - Read/Write Ratio: Read Heavy/Balanced/Write Heavy
   - Consistency Needs: Eventual/Strong/Linearizable
   - Query Patterns: Simple/Complex/Mixed
   - Relationship Complexity: Simple/Moderate/Complex
3. **Review recommendations**:
   - Best fit pattern calculates automatically
   - Complexity rating shown
   - Risk assessment provided
4. **Cross-reference** with Schema Design worksheet
5. **Implement recommended pattern**

**What you should see**:
- Scored recommendation (0-10)
- Explanation of why pattern fits
- Alternative patterns to consider

---

### Task 9: Backup Your Workbook

**Time**: 30 seconds

**Manual Backup**:
1. **File > Save As**
2. Add date to filename: `MongoDB_Project_Backup_2024-12-01.xlsx`
3. Save to backup location (cloud storage recommended)

**Automated Backup** (with VBA):
1. Run **BackupWorkbook** macro
2. Dated backup created automatically
3. Saved in same folder

**Best Practice**:
- Backup before major changes
- Weekly backups minimum
- Keep last 3-5 versions
- Store backups in different location (cloud)

---

### Task 10: Share Specific Worksheet

**Time**: 1 minute

**Method 1: Copy Worksheet to New File**
1. Right-click worksheet tab
2. Select **Move or Copy...**
3. Choose **To book**: (new book)
4. ☑ Create a copy
5. Click **OK**
6. Save new workbook
7. Share with colleague

**Method 2: Export as CSV**
1. Select worksheet
2. **File > Save As**
3. File type: **CSV (Comma delimited) (*.csv)**
4. Click **Save**
5. Share CSV file

**Use when**:
- Sharing with non-Excel users
- Colleague needs only one worksheet
- Protecting formulas in other sheets
- Importing into other tools

---

## Visual Guide

This section describes what you should see at key points. Since this is a text document, we'll provide detailed descriptions of the visual elements.

### What Your Dashboard Should Look Like

**Top Section (Rows 1-10)**:
```
╔════════════════════════════════════════════════════════════╗
║  MongoDB Developer Playbook - [Your Project Name]         ║
╠════════════════════════════════════════════════════════════╣
║  Project Name:    Blog Platform MVP                        ║
║  Start Date:      12/01/2024                               ║
║  End Date:        02/15/2024                               ║
║  Project Owner:   Your Name                                ║
║  ─────────────────────────────────────────────────────────║
║  Overall Progress:   [████████░░] 65%                      ║
║  Days Remaining:     45 days                               ║
║  Budget Status:      Under Budget ($458 of $500)           ║
║  Risk Score:         Medium (45 points)                    ║
╚════════════════════════════════════════════════════════════╝
```

**Colors**:
- Header row: Dark blue background, white text
- Project info: Light gray background
- Progress bar: Green (filled), light gray (unfilled)
- Metrics: Color-coded (green=good, yellow=warning, red=critical)

---

### What Project Planning Should Look Like

**Table Format**:
```
┌────┬─────────────────────┬──────────┬─────────┬──────────┬──────────┬──────────┬───────────┬──────────┐
│ ID │ Task Name           │ Phase    │ Owner   │ Start    │ End      │ Duration │ Status    │ Progress │
├────┼─────────────────────┼──────────┼─────────┼──────────┼──────────┼──────────┼───────────┼──────────┤
│ 1  │ Requirements        │ Planning │ You     │ 12/01/24 │ 12/05/24 │ 5 days   │ Completed │ 100%     │
│ 2  │ Design schema       │ Planning │ Dev A   │ 12/06/24 │ 12/10/24 │ 5 days   │ Completed │ 100%     │
│ 3  │ Setup Atlas         │ Planning │ DevOps  │ 12/11/24 │ 12/12/24 │ 2 days   │ In Prog.  │  50%     │
│ 4  │ Create collections  │ Dev      │ Dev A   │ 12/13/24 │ 12/17/24 │ 5 days   │ Not Start │   0%     │
└────┴─────────────────────┴──────────┴─────────┴──────────┴──────────┴──────────┴───────────┴──────────┘
```

**Visual Indicators**:
- Completed rows: Light green background
- In Progress rows: Light blue background
- Not Started rows: Light gray background
- Blocked rows: Light red background
- Overdue tasks: Red text or red border

---

### What Performance Metrics Should Look Like

**Sample Data**:
```
┌──────────────────────┬───────────┬─────────┬────────────┬─────────┬──────────┐
│ Timestamp            │ Operation │ Latency │ Throughput │ Status  │ SLA Met? │
├──────────────────────┼───────────┼─────────┼────────────┼─────────┼──────────┤
│ 2024-12-01 10:00:00  │ Query     │   85 ms │  1,250/sec │ Success │   Yes    │
│ 2024-12-01 10:05:00  │ Query     │   92 ms │  1,300/sec │ Success │   Yes    │
│ 2024-12-01 10:10:00  │ Insert    │   45 ms │  2,000/sec │ Success │   Yes    │
│ 2024-12-01 10:15:00  │ Aggregate │  185 ms │    500/sec │ Success │   Yes    │
│ 2024-12-01 10:20:00  │ Query     │  520 ms │    750/sec │ Success │   No ⚠  │
└──────────────────────┴───────────┴─────────┴────────────┴─────────┴──────────┘

Summary:
• Average Latency:   145 ms
• P95 Latency:       450 ms
• P99 Latency:       515 ms
• SLA Compliance:    96% (Target: 99%)
```

**Color Coding**:
- Latency < 100ms: Green
- Latency 100-200ms: Blue
- Latency 200-500ms: Yellow
- Latency > 500ms: Red
- SLA Met = Yes: Green
- SLA Met = No: Red with warning icon

---

### What Cost Calculator Should Look Like

**Input Section** (light blue background):
```
╔══════════════════════════════════════════════════╗
║            CLUSTER CONFIGURATION                  ║
╠══════════════════════════════════════════════════╣
║  Cluster Tier:         M10                    ▼  ║
║  Region:               AWS - US East          ▼  ║
║  Storage (GB):         10                        ║
║  Data Transfer (GB):   5                         ║
║  Backup Enabled:       Yes                    ▼  ║
║  Support Tier:         Basic (Free)           ▼  ║
╚══════════════════════════════════════════════════╝
```

**Output Section** (light green background):
```
╔══════════════════════════════════════════════════╗
║              COST BREAKDOWN                       ║
╠══════════════════════════════════════════════════╣
║  Base Cluster Cost:          $  57.60            ║
║  Storage Cost:               $   2.50            ║
║  Data Transfer Cost:         $   0.60            ║
║  Backup Cost:                $   2.00            ║
║  Support Cost:               $   0.00            ║
║  ─────────────────────────────────────────────   ║
║  Total Monthly Cost:         $  62.70            ║
║  Total Annual Cost:          $ 752.40            ║
╚══════════════════════════════════════════════════╝

[Pie Chart showing cost breakdown]
```

---

### What Development Checklist Should Look Like

**Phase Organization**:
```
╔═══════════════════════════════════════════════════════════════════════╗
║                    PLANNING PHASE (15 items)                          ║
║                    Progress: 100% ████████████████████                ║
╠═════════╤═════════════════════════════════════╤══════════╤═══════════╣
║    #    │ Item                                │ Critical │ Status    ║
╠═════════╪═════════════════════════════════════╪══════════╪═══════════╣
║    1    │ Define project scope                │    Yes   │ ✓ Done    ║
║    2    │ Identify stakeholders               │    Yes   │ ✓ Done    ║
║    3    │ Create timeline                     │    No    │ ✓ Done    ║
║   ...   │ ...                                 │   ...    │ ...       ║
╚═════════╧═════════════════════════════════════╧══════════╧═══════════╝

╔═══════════════════════════════════════════════════════════════════════╗
║                  DEVELOPMENT PHASE (25 items)                         ║
║                    Progress: 65% ██████████░░░░░░                     ║
╠═════════╤═════════════════════════════════════╤══════════╤═══════════╣
║    #    │ Item                                │ Critical │ Status    ║
╠═════════╪═════════════════════════════════════╪══════════╪═══════════╣
║   16    │ Design database schema              │    Yes   │ ✓ Done    ║
║   17    │ Implement user authentication       │    Yes   │ 🔄 In Prog║
║   18    │ Create CRUD operations              │    No    │ ⬜ Not St  ║
║   ...   │ ...                                 │   ...    │ ...       ║
╚═════════╧═════════════════════════════════════╧══════════╧═══════════╝
```

**Color Coding**:
- Completed phases: Green header
- In-progress phases: Blue header
- Not started phases: Gray header
- Critical items: Red highlight if not completed
- Regular items: Normal styling

---

## Keyboard Shortcuts

### Essential Excel Shortcuts

| Shortcut | Action | Use Case |
|----------|--------|----------|
| **Ctrl+S** / **Cmd+S** | Save | Save frequently (after updates) |
| **Ctrl+Z** / **Cmd+Z** | Undo | Reverse mistakes |
| **Ctrl+Y** / **Cmd+Y** | Redo | Reapply undone action |
| **Ctrl+C** / **Cmd+C** | Copy | Copy cells or formulas |
| **Ctrl+V** / **Cmd+V** | Paste | Paste copied content |
| **Ctrl+X** / **Cmd+X** | Cut | Move cells |
| **Ctrl+F** / **Cmd+F** | Find | Search for text |
| **Ctrl+H** / **Cmd+H** | Replace | Find and replace |
| **F2** | Edit cell | Edit active cell |
| **Esc** | Cancel | Cancel edit |

### Navigation Shortcuts

| Shortcut | Action | Use Case |
|----------|--------|----------|
| **Ctrl+Home** | Go to A1 | Return to start |
| **Ctrl+End** | Go to last cell | Jump to end of data |
| **Ctrl+Arrow** | Jump to edge | Quick navigation |
| **Ctrl+Page Down** | Next worksheet | Switch worksheets right |
| **Ctrl+Page Up** | Previous worksheet | Switch worksheets left |
| **Alt+Page Down** | Screen right | View more columns |
| **Alt+Page Up** | Screen left | View previous columns |

### Selection Shortcuts

| Shortcut | Action | Use Case |
|----------|--------|----------|
| **Ctrl+A** / **Cmd+A** | Select all | Select entire sheet |
| **Shift+Arrow** | Extend selection | Select cells |
| **Ctrl+Shift+Arrow** | Select to edge | Select entire column/row of data |
| **Shift+Click** | Select range | Select from active to clicked cell |
| **Ctrl+Space** | Select column | Select entire column |
| **Shift+Space** | Select row | Select entire row |

### Formatting Shortcuts

| Shortcut | Action | Use Case |
|----------|--------|----------|
| **Ctrl+B** / **Cmd+B** | Bold | Make text bold |
| **Ctrl+I** / **Cmd+I** | Italic | Make text italic |
| **Ctrl+U** / **Cmd+U** | Underline | Underline text |
| **Ctrl+1** / **Cmd+1** | Format Cells dialog | Open format dialog |
| **Ctrl+Shift+$** | Currency format | Format as currency |
| **Ctrl+Shift+%** | Percentage format | Format as percentage |
| **Ctrl+Shift+#** | Date format | Format as date |
| **Alt+H+H** | Fill color | Open color picker |
| **Alt+H+B** | Borders | Add borders |

### Data Entry Shortcuts

| Shortcut | Action | Use Case |
|----------|--------|----------|
| **Tab** | Move right | Next cell in row |
| **Shift+Tab** | Move left | Previous cell in row |
| **Enter** | Move down | Next cell in column |
| **Shift+Enter** | Move up | Previous cell in column |
| **Ctrl+Enter** | Fill selection | Fill same value in all selected |
| **Ctrl+;** / **Cmd+;** | Insert date | Current date |
| **Ctrl+Shift+:** | Insert time | Current time |
| **Ctrl+D** | Fill down | Copy from cell above |
| **Ctrl+R** | Fill right | Copy from cell left |

### Formula Shortcuts

| Shortcut | Action | Use Case |
|----------|--------|----------|
| **=** | Start formula | Begin formula |
| **F4** | Toggle $ in refs | Absolute/relative references |
| **Ctrl+` ** | Show formulas | Display all formulas |
| **F9** | Calculate | Recalculate all |
| **Shift+F9** | Calculate sheet | Recalculate active sheet |
| **Ctrl+Shift+Enter** | Array formula | Enter array formula |
| **Alt+=** | AutoSum | Quick SUM formula |

### Playbook-Specific Shortcuts

Create these with quick access toolbar or macros:

| Action | Suggested Shortcut | Purpose |
|--------|-------------------|---------|
| Refresh Dashboard | Ctrl+Shift+R | Update all calculations |
| Mark Complete | Ctrl+Shift+C | Mark task as completed |
| New Task | Ctrl+Shift+N | Add new task row |
| Export Report | Ctrl+Shift+E | Generate PDF report |
| Backup | Ctrl+Shift+B | Create backup |

**How to create**:
- Record macro for action
- Assign keyboard shortcut via macro options
- Or add to Quick Access Toolbar

---

## Troubleshooting FAQ

### Setup Issues

**Q: CSV import is not working / data looks wrong**

A: Common causes and solutions:
1. **Wrong delimiter**: CSV must be comma-delimited
   - Open CSV in text editor, check for commas between values
   - If semicolons or tabs, use Find & Replace to convert to commas
2. **Encoding issue**: CSV must be UTF-8
   - Re-save CSV with UTF-8 encoding
   - In Excel: File > Save As > CSV UTF-8 (Comma delimited)
3. **Excel version**: Need Excel 2016+
   - Update Excel if using older version
   - Or manually copy/paste data

**Q: Formulas showing as text (not calculating)**

A: Cell format is "Text" instead of "General"
- Select cells
- Right-click > Format Cells
- Category: General (or Number/Date as appropriate)
- Reenter formula (press F2, then Enter)

**Q: Dates showing as numbers (e.g., 44931)**

A: Date format not applied
- Select cells
- Right-click > Format Cells
- Category: Date
- Choose format: MM/DD/YYYY or DD-MMM-YYYY

---

### Data Entry Issues

**Q: Dropdown list not appearing**

A: Data Validation not set up
- Select cell
- Data tab > Data Validation
- Settings: Allow = List, Source = your values
- ☑ In-cell dropdown

**Q: Formula results not updating**

A: Calculation set to Manual
- Formulas tab > Calculation Options
- Select: Automatic
- Press F9 to recalculate

**Q: Copy/paste breaks formulas**

A: References not adjusting correctly
- Use **Paste Special > Formulas** (Ctrl+Alt+V, F)
- Or use Fill Down (Ctrl+D) / Fill Right (Ctrl+R)
- Check if references should be absolute ($A$1) or relative (A1)

---

### Formatting Issues

**Q: Colors don't match guide**

A: Using theme colors instead of RGB
- Home tab > Fill Color > More Colors
- Custom tab
- RGB model
- Enter exact RGB values (e.g., 30, 58, 138)

**Q: Conditional formatting not working**

A: Common issues:
1. **Formula error**: Check formula syntax
   - Example: `=$D2="Completed"` ($ locks column, allows rows to vary)
2. **Wrong cell reference**: Must reference first cell in range
3. **Rule order**: Rules apply top-to-bottom
   - Manage Rules > Reorder if needed
4. **"Stop if True" checked**: Prevents later rules from applying
   - Uncheck unless intentional

**Q: Text overflowing cells**

A: Column too narrow or wrap text off
- Double-click column border to auto-fit width
- Or: Home tab > Wrap Text to show multiple lines

---

### Calculation Issues

**Q: "Overall Progress" showing wrong percentage**

A: Check data range in formula
- Dashboard cell B5: `=COUNTIF('Project Planning'!H:H,"Completed")/COUNTA('Project Planning'!H:H)*100`
- Verify:
  - 'Project Planning' worksheet exists and spelled correctly
  - Column H is Status column
  - Status values match exactly "Completed" (case-sensitive)

**Q: Cost Calculator showing #REF! error**

A: Formula references deleted cells or sheet
- Click cell with error
- Review formula bar
- Fix #REF! by replacing with correct cell reference
- Check that Cost Calculator references exist

**Q: "Days Remaining" showing negative number**

A: Project end date is in the past
- Update end date to future date
- Or accept negative number (indicates overdue project)

---

### Performance Issues

**Q: Excel running slow with large data**

A: Too many formulas or conditional formatting rules
- Limit conditional formatting rules (max 10-15 per sheet)
- Replace formulas with values for historical data:
  - Copy cells > Paste Special > Values
- Use manual calculation mode:
  - Formulas tab > Calculation Options > Manual
  - Calculate manually with F9

**Q: File size very large**

A: Excess formatting or hidden data
- Clear unused rows/columns:
  - Select from last data row to row 1048576
  - Right-click > Delete
- Remove unused conditional formatting:
  - Home > Conditional Formatting > Clear Rules
- Save as new file to compact

---

### Sharing Issues

**Q: Recipient can't open .xlsm file**

A: Macro-enabled files blocked by security
- Save as .xlsx instead (loses macros)
- Or share as PDF for viewing only
- Or share CSV files for data only

**Q: Formulas breaking when shared**

A: Absolute paths in formulas
- Use relative references where possible
- Named ranges instead of explicit references
- Keep all worksheets in same workbook

**Q: Others can't see my charts**

A: Charts not visible in their Excel version
- Use basic chart types (bar, line, pie)
- Avoid Excel 2016+ exclusive charts (waterfall, treemap)
- Or export as PDF

---

### Common Error Messages

| Error | Meaning | Solution |
|-------|---------|----------|
| #DIV/0! | Division by zero | Check if denominator is empty or zero; use `IFERROR` |
| #N/A | Value not available | VLOOKUP can't find value; check lookup table |
| #REF! | Invalid reference | Cell reference deleted; fix reference |
| #VALUE! | Wrong value type | Text where number expected; check data types |
| #NAME? | Name not recognized | Misspelled function or range name; fix spelling |
| #NUM! | Invalid number | Math operation out of range; check formula |
| #NULL! | Invalid intersection | Space instead of comma; use comma in ranges |

---

## Next Steps

### After Your First Week

- [ ] Complete all Planning phase items in Development Checklist
- [ ] Enter all project tasks in Project Planning
- [ ] Document schema design for all collections
- [ ] Plan essential indexes
- [ ] Calculate realistic budget in Cost Calculator
- [ ] Set up weekly status report routine

### After Your First Month

- [ ] Review and update project timeline
- [ ] Log performance metrics regularly
- [ ] Track actual costs vs. budget
- [ ] Complete Design and start Development phase
- [ ] Refine schema based on initial testing
- [ ] Optimize indexes based on usage

### Best Practices for Long-Term Use

**Daily**:
- Update task status as work progresses
- Log performance metrics (automated if possible)
- Check Dashboard for current status

**Weekly**:
- Review project timeline, adjust dates if needed
- Update cost projections
- Generate status report for stakeholders
- Address any blocked tasks

**Monthly**:
- Deep dive into performance metrics
- Capacity planning review
- Cost analysis and optimization
- Index strategy review
- Update Development Checklist progress

**Quarterly**:
- Full project retrospective
- Schema design review
- Identify improvements for next project
- Update Best Practices worksheet with lessons learned

---

### Learn More

**Documentation**:
- **EXCEL_FORMATTING_GUIDE.md**: Detailed formatting instructions
- **FORMULA_REFERENCE.md**: All formulas explained
- **VBA_MACROS.md**: Automation with macros
- **CHART_GUIDE.md**: Creating visualizations
- **README.md**: Complete playbook overview

**MongoDB Resources**:
- MongoDB University: university.mongodb.com
- MongoDB Documentation: docs.mongodb.com
- MongoDB Community Forums: mongodb.com/community/forums

**Excel Resources**:
- Excel Help: support.microsoft.com/excel
- Excel Keyboard Shortcuts: support.microsoft.com/en-us/office/keyboard-shortcuts-in-excel
- Excel Formulas: exceljet.net/formulas

---

### Get Help

**Common Issues**:
1. Check Troubleshooting FAQ (above)
2. Review relevant guide (Formatting, Formulas, etc.)
3. Search Excel help (F1 in Excel)

**Still Stuck?**:
1. Check README.md for additional context
2. Verify Excel version compatibility (2016+)
3. Test with sample data to isolate issue

---

### Customize Your Playbook

**Add Your Own Worksheets**:
1. Right-click worksheet tab > Insert > Worksheet
2. Name it (e.g., "API Design", "Testing Plan")
3. Create structure similar to existing sheets
4. Link to Dashboard if needed

**Modify for Your Workflow**:
- Add columns to existing worksheets
- Customize dropdown values
- Add team-specific checklist items
- Create custom formulas for your metrics
- Adjust color scheme to company branding

**Create Templates**:
- Set up once with all formatting
- Clear data (keep formulas)
- Save as template: File > Save As > Excel Template (.xltx)
- Reuse for each new project

---

### Pro Tips

**Efficiency**:
- Learn 10 keyboard shortcuts (saves hours)
- Use data validation everywhere (prevents errors)
- Set up named ranges (makes formulas clearer)
- Freeze panes (keeps headers visible)
- Use filters (focus on relevant data)

**Quality**:
- Update data daily (keep it current)
- Review formulas monthly (catch errors early)
- Backup weekly (prevent data loss)
- Validate before reporting (run validation macro)
- Document customizations (help future you)

**Collaboration**:
- Save to cloud storage (OneDrive, Google Drive)
- Enable workbook sharing (Review > Share Workbook)
- Use comments (Review > New Comment) for notes
- Protect formulas (Review > Protect Sheet)
- Export to PDF for stakeholders

**Advanced**:
- Learn VBA basics (powerful automation)
- Create custom macros (repetitive tasks)
- Build dashboards with charts (visual insights)
- Use PivotTables for analysis (flexible reporting)
- Connect to MongoDB directly (Power Query)

---

## Congratulations! 🎉

You're now ready to use the MongoDB Developer Playbook effectively!

**You've learned**:
- ✅ How to set up the playbook in 10 minutes
- ✅ How to plan your first project
- ✅ Common tasks and workflows
- ✅ Keyboard shortcuts for efficiency
- ✅ Troubleshooting common issues
- ✅ Best practices for long-term success

**Remember**:
- Start small (enter basic data first)
- Build habits (update daily)
- Review regularly (weekly/monthly)
- Customize freely (make it yours)
- Share knowledge (help your team)

**Keep This Guide Handy**: Bookmark for quick reference as you use the playbook.

---

**Document Version**: 1.0
**Last Updated**: November 2024
**For**: MongoDB Developer Playbook Excel Edition

**Feedback Welcome**: Share your experiences and suggestions to improve this guide!

Happy MongoDB development! 🚀🍃

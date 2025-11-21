# VBA Macros Guide - MongoDB Developer Playbook

## 📋 Table of Contents

1. [Overview](#overview)
2. [Setup and Installation](#setup-and-installation)
3. [Security Considerations](#security-considerations)
4. [Macro 1: Dashboard Auto-Refresh](#macro-1-dashboard-auto-refresh)
5. [Macro 2: Data Validation Checker](#macro-2-data-validation-checker)
6. [Macro 3: Export Worksheet to CSV](#macro-3-export-worksheet-to-csv)
7. [Macro 4: Import Performance Metrics](#macro-4-import-performance-metrics)
8. [Macro 5: Generate Charts](#macro-5-generate-charts)
9. [Macro 6: Report Generator](#macro-6-report-generator)
10. [Macro 7: Backup and Version Control](#macro-7-backup-and-version-control)
11. [Macro 8: Format New Data](#macro-8-format-new-data)
12. [Macro 9: Create Project Template](#macro-9-create-project-template)
13. [Macro 10: Email Report](#macro-10-email-report)
14. [Troubleshooting](#troubleshooting)
15. [Best Practices](#best-practices)

---

## Overview

This guide provides optional VBA (Visual Basic for Applications) macros to automate common tasks in the MongoDB Developer Playbook. These macros enhance productivity and ensure consistency.

### What You'll Get

- **Automated calculations**: Refresh dashboard metrics with one click
- **Data validation**: Automatically check for errors and inconsistencies
- **Export/Import**: Batch export to CSV or import from external sources
- **Chart automation**: Generate standard charts automatically
- **Report generation**: Create formatted reports for stakeholders
- **Quality assurance**: Validate data integrity

### Requirements

- Microsoft Excel 2016 or later (Windows or Mac)
- VBA enabled (default in most installations)
- Basic understanding of Excel (VBA knowledge helpful but not required)

### Disclaimer

**VBA macros can contain malicious code.** Only use macros from trusted sources. Review all code before running. Back up your workbook before testing macros.

---

## Setup and Installation

### Step 1: Enable Developer Tab

The Developer tab provides access to VBA tools.

#### Windows:
1. Go to **File > Options**
2. Click **Customize Ribbon**
3. In the right column, check **Developer**
4. Click **OK**

#### Mac:
1. Go to **Excel > Preferences**
2. Click **Ribbon & Toolbar**
3. In the right column, check **Developer**
4. Click **Save**

### Step 2: Access VBA Editor

**Keyboard shortcut**: Alt+F11 (Windows) or Fn+Option+F11 (Mac)

**Or**: Developer tab > Visual Basic

### Step 3: Insert a New Module

1. In VBA Editor, go to **Insert > Module**
2. A new module (Module1) appears in the Project Explorer
3. Paste macro code into this module

### Step 4: Enable Macros

1. Go to **File > Options > Trust Center > Trust Center Settings**
2. Click **Macro Settings**
3. Select **Disable all macros with notification** (recommended)
4. Click **OK**

### Step 5: Save as Macro-Enabled Workbook

1. **File > Save As**
2. Choose file type: **Excel Macro-Enabled Workbook (*.xlsm)**
3. Save

---

## Security Considerations

### Macro Security Levels

| Level | Description | Recommendation |
|-------|-------------|----------------|
| Disable all | No macros run | Too restrictive |
| Disable with notification | Prompt before running | **Recommended** |
| Enable all except unsigned | Only signed macros run | For corporate environments |
| Enable all | All macros run | **Not recommended** (security risk) |

### Best Practices

1. **Only use macros from trusted sources**
2. **Review code before running** (even from this guide)
3. **Backup your workbook** before testing new macros
4. **Test on a copy** of your workbook first
5. **Keep Excel updated** for latest security patches
6. **Use digital signatures** for macros you create (optional)
7. **Document all custom macros**

### Signs of Malicious Macros

⚠️ **Warning signs**:
- Macro runs automatically on file open (Auto_Open, Workbook_Open)
- Creates or modifies external files without permission
- Connects to internet/network
- Accesses system files
- Obfuscated/encrypted code
- Requests elevated permissions

**If you see these, DO NOT run the macro.**

### Trusted Sources

✅ This guide provides safe, transparent macros for automation only.
✅ All code is documented and explained.
✅ No external connections or file system access (except for export/import features).

---

## Macro 1: Dashboard Auto-Refresh

### Purpose
Recalculates all formulas and refreshes Dashboard metrics with one click.

### Use Case
- Update dashboard after entering new data
- Refresh before meetings or reports
- Ensure all calculations are current

### Code

```vba
Sub RefreshDashboard()
    '
    ' RefreshDashboard Macro
    ' Recalculates all formulas and updates Dashboard
    '

    Dim ws As Worksheet

    ' Display progress message
    Application.StatusBar = "Refreshing Dashboard..."
    Application.ScreenUpdating = False
    Application.Calculation = xlCalculationAutomatic

    ' Force full recalculation
    Application.CalculateFull

    ' Refresh all worksheets
    For Each ws In ThisWorkbook.Worksheets
        ws.Calculate
    Next ws

    ' Navigate to Dashboard
    Sheets("Dashboard").Select
    Range("A1").Select

    ' Restore screen and clear status
    Application.ScreenUpdating = True
    Application.StatusBar = False

    ' Display completion message
    MsgBox "Dashboard refreshed successfully!", vbInformation, "Refresh Complete"

End Sub
```

### How to Use

1. **Copy code** into a new module (Insert > Module)
2. **Run**: Developer tab > Macros > RefreshDashboard > Run
3. **Or create button**:
   - Developer tab > Insert > Button
   - Draw button on Dashboard
   - Assign RefreshDashboard macro
   - Label button "Refresh Dashboard"

### What It Does

1. Sets calculation mode to Automatic
2. Forces full recalculation of all formulas
3. Updates all worksheets
4. Returns to Dashboard sheet
5. Displays confirmation message

---

## Macro 2: Data Validation Checker

### Purpose
Scans all worksheets for data validation errors and inconsistencies.

### Use Case
- Validate data before generating reports
- Check for required fields
- Identify out-of-range values
- Find inconsistent data

### Code

```vba
Sub ValidateData()
    '
    ' ValidateData Macro
    ' Checks for data validation errors across all worksheets
    '

    Dim ws As Worksheet
    Dim cell As Range
    Dim errorCount As Integer
    Dim errorMsg As String

    errorCount = 0
    errorMsg = "Data Validation Errors:" & vbCrLf & vbCrLf

    Application.ScreenUpdating = False
    Application.StatusBar = "Validating data..."

    ' Check Project Planning worksheet
    Set ws = Sheets("Project Planning")

    ' Check for tasks with end date before start date
    For Each cell In ws.Range("E2:E100")
        If cell.Value <> "" And cell.Offset(0, 1).Value <> "" Then
            If cell.Value > cell.Offset(0, 1).Value Then
                errorCount = errorCount + 1
                errorMsg = errorMsg & "• Row " & cell.Row & ": End date before start date" & vbCrLf
            End If
        End If
    Next cell

    ' Check for tasks without status
    For Each cell In ws.Range("H2:H100")
        If ws.Range("B" & cell.Row).Value <> "" And cell.Value = "" Then
            errorCount = errorCount + 1
            errorMsg = errorMsg & "• Row " & cell.Row & ": Missing status" & vbCrLf
        End If
    Next cell

    ' Check Cost Calculator worksheet
    Set ws = Sheets("Cost Calculator")

    ' Check for negative values
    If ws.Range("B6").Value < 0 Then
        errorCount = errorCount + 1
        errorMsg = errorMsg & "• Cost Calculator: Negative storage value" & vbCrLf
    End If

    ' Check Capacity Planning worksheet
    Set ws = Sheets("Capacity Planning")

    ' Check for invalid growth rates
    If ws.Range("B7").Value < 0 Or ws.Range("B7").Value > 1 Then
        errorCount = errorCount + 1
        errorMsg = errorMsg & "• Capacity Planning: Growth rate out of range (0-100%)" & vbCrLf
    End If

    ' Display results
    Application.ScreenUpdating = True
    Application.StatusBar = False

    If errorCount = 0 Then
        MsgBox "No errors found! Data validation passed.", vbInformation, "Validation Complete"
    Else
        MsgBox errorMsg & vbCrLf & "Total Errors: " & errorCount, vbExclamation, "Validation Errors"
    End If

End Sub
```

### How to Use

1. **Copy code** into module
2. **Run**: Macros > ValidateData > Run
3. Review error report

### Validation Checks

- ✓ End dates after start dates
- ✓ Required fields populated
- ✓ Status values assigned
- ✓ Numeric ranges valid
- ✓ Percentages in 0-100% range
- ✓ Negative values where inappropriate

### Customization

Add custom checks by inserting code before the "Display results" section:

```vba
' Example: Check for empty project name
If Sheets("Dashboard").Range("B2").Value = "" Then
    errorCount = errorCount + 1
    errorMsg = errorMsg & "• Dashboard: Missing project name" & vbCrLf
End If
```

---

## Macro 3: Export Worksheet to CSV

### Purpose
Export any worksheet to CSV format for external use.

### Use Case
- Share data with non-Excel users
- Import into databases or other tools
- Create backups
- Generate reports for version control

### Code

```vba
Sub ExportToCSV()
    '
    ' ExportToCSV Macro
    ' Exports active worksheet to CSV file
    '

    Dim ws As Worksheet
    Dim csvPath As String
    Dim csvName As String

    Set ws = ActiveSheet

    ' Generate CSV filename
    csvName = ws.Name & "_" & Format(Now(), "yyyy-mm-dd_hh-mm") & ".csv"

    ' Prompt user for save location
    csvPath = Application.GetSaveAsFilename( _
        InitialFileName:=csvName, _
        FileFilter:="CSV Files (*.csv), *.csv", _
        Title:="Export Worksheet to CSV")

    ' Check if user cancelled
    If csvPath = "False" Then
        MsgBox "Export cancelled.", vbInformation
        Exit Sub
    End If

    ' Copy worksheet to new workbook
    ws.Copy

    ' Save as CSV
    With ActiveWorkbook
        .SaveAs Filename:=csvPath, FileFormat:=xlCSV
        .Close SaveChanges:=False
    End With

    MsgBox "Worksheet exported successfully to:" & vbCrLf & csvPath, vbInformation, "Export Complete"

End Sub
```

### How to Use

1. **Activate worksheet** you want to export
2. **Run macro**: Macros > ExportToCSV > Run
3. **Choose save location** in dialog
4. Click **Save**

### Export All Worksheets

To export all worksheets at once:

```vba
Sub ExportAllToCSV()
    '
    ' ExportAllToCSV Macro
    ' Exports all worksheets to separate CSV files
    '

    Dim ws As Worksheet
    Dim folderPath As String
    Dim csvPath As String

    ' Prompt for folder
    With Application.FileDialog(msoFileDialogFolderPicker)
        .Title = "Select Folder for CSV Exports"
        If .Show = -1 Then
            folderPath = .SelectedItems(1)
        Else
            MsgBox "Export cancelled.", vbInformation
            Exit Sub
        End If
    End With

    Application.ScreenUpdating = False
    Application.DisplayAlerts = False

    ' Export each worksheet
    For Each ws In ThisWorkbook.Worksheets
        csvPath = folderPath & "\" & ws.Name & ".csv"
        ws.Copy
        With ActiveWorkbook
            .SaveAs Filename:=csvPath, FileFormat:=xlCSV
            .Close SaveChanges:=False
        End With
    Next ws

    Application.DisplayAlerts = True
    Application.ScreenUpdating = True

    MsgBox "All worksheets exported to:" & vbCrLf & folderPath, vbInformation, "Export Complete"

End Sub
```

---

## Macro 4: Import Performance Metrics

### Purpose
Import performance data from external CSV files into Performance Metrics worksheet.

### Use Case
- Load monitoring data from MongoDB Atlas
- Import application logs
- Bulk update metrics
- Automate data entry

### Code

```vba
Sub ImportPerformanceData()
    '
    ' ImportPerformanceData Macro
    ' Imports CSV data into Performance Metrics worksheet
    '

    Dim ws As Worksheet
    Dim csvPath As String
    Dim lastRow As Long

    Set ws = Sheets("Performance Metrics")

    ' Prompt for CSV file
    csvPath = Application.GetOpenFilename( _
        FileFilter:="CSV Files (*.csv), *.csv", _
        Title:="Select Performance Data CSV")

    ' Check if user cancelled
    If csvPath = "False" Then
        MsgBox "Import cancelled.", vbInformation
        Exit Sub
    End If

    ' Find last row with data
    lastRow = ws.Cells(ws.Rows.Count, "A").End(xlUp).Row

    ' Import CSV
    With ws.QueryTables.Add(Connection:="TEXT;" & csvPath, Destination:=ws.Range("A" & lastRow + 1))
        .TextFileParseType = xlDelimited
        .TextFileCommaDelimiter = True
        .TextFileColumnDataTypes = Array(xlGeneralFormat, xlGeneralFormat, xlGeneralFormat)
        .Refresh BackgroundQuery:=False
        .Delete
    End With

    MsgBox "Performance data imported successfully!", vbInformation, "Import Complete"

End Sub
```

### CSV Format Expected

```csv
Timestamp,Operation Type,Latency (ms),Throughput (ops/sec),Status
2024-11-21 10:00:00,Query,85,1250,Success
2024-11-21 10:01:00,Query,92,1300,Success
2024-11-21 10:02:00,Insert,45,2000,Success
```

### How to Use

1. **Prepare CSV file** with performance data
2. **Run macro**: Macros > ImportPerformanceData > Run
3. **Select CSV file** in dialog
4. Data appends to existing metrics

---

## Macro 5: Generate Charts

### Purpose
Automatically create standard charts for Dashboard and Performance Metrics.

### Use Case
- Generate consistent visualizations
- Create charts for new projects
- Refresh charts with updated data
- Prepare presentation materials

### Code

```vba
Sub GenerateCharts()
    '
    ' GenerateCharts Macro
    ' Creates standard charts for Dashboard
    '

    Dim ws As Worksheet
    Dim chartObj As ChartObject
    Dim dataRange As Range

    Set ws = Sheets("Dashboard")

    Application.ScreenUpdating = False

    ' Delete existing charts
    For Each chartObj In ws.ChartObjects
        chartObj.Delete
    Next chartObj

    ' Chart 1: Progress Bar Chart
    Set dataRange = ws.Range("A15:B20") ' Adjust range as needed
    Set chartObj = ws.ChartObjects.Add(Left:=50, Top:=250, Width:=400, Height:=250)

    With chartObj.Chart
        .SetSourceData Source:=dataRange
        .ChartType = xlBarClustered
        .HasTitle = True
        .ChartTitle.Text = "Phase Progress"
        .HasLegend = False

        ' Format colors
        .SeriesCollection(1).Format.Fill.ForeColor.RGB = RGB(16, 185, 129) ' Success Green
    End With

    ' Chart 2: Performance Trend Line
    Set ws = Sheets("Performance Metrics")
    Set dataRange = ws.Range("A2:C100") ' Adjust range as needed
    Set chartObj = ws.ChartObjects.Add(Left:=500, Top:=50, Width:=500, Height:=300)

    With chartObj.Chart
        .SetSourceData Source:=dataRange
        .ChartType = xlLine
        .HasTitle = True
        .ChartTitle.Text = "Latency Trend"

        ' Format colors
        .SeriesCollection(1).Format.Line.ForeColor.RGB = RGB(30, 58, 138) ' Header Blue
    End With

    Application.ScreenUpdating = True

    MsgBox "Charts generated successfully!", vbInformation, "Charts Complete"

End Sub
```

### Chart Types

Available chart types:
- `xlColumnClustered`: Vertical bar chart
- `xlBarClustered`: Horizontal bar chart
- `xlLine`: Line chart
- `xlPie`: Pie chart
- `xlArea`: Area chart
- `xlXYScatter`: Scatter plot

### Customization

Modify chart properties:

```vba
' Change colors
.SeriesCollection(1).Format.Fill.ForeColor.RGB = RGB(245, 158, 11) ' Gold

' Add data labels
.SeriesCollection(1).HasDataLabels = True

' Modify axis
.Axes(xlValue).MinimumScale = 0
.Axes(xlValue).MaximumScale = 100
```

---

## Macro 6: Report Generator

### Purpose
Generate a formatted PDF report summarizing key metrics.

### Use Case
- Weekly/monthly status reports
- Stakeholder presentations
- Project documentation
- Client deliverables

### Code

```vba
Sub GenerateReport()
    '
    ' GenerateReport Macro
    ' Creates PDF report from Dashboard and key worksheets
    '

    Dim reportPath As String
    Dim reportName As String
    Dim ws As Worksheet

    ' Generate report filename
    reportName = "MongoDB_Playbook_Report_" & Format(Now(), "yyyy-mm-dd") & ".pdf"

    ' Prompt for save location
    reportPath = Application.GetSaveAsFilename( _
        InitialFileName:=reportName, _
        FileFilter:="PDF Files (*.pdf), *.pdf", _
        Title:="Save Report As")

    ' Check if user cancelled
    If reportPath = "False" Then
        MsgBox "Report generation cancelled.", vbInformation
        Exit Sub
    End If

    Application.ScreenUpdating = False

    ' Select worksheets to include in report
    Sheets(Array("Dashboard", "Project Planning", "Performance Metrics", "Cost Calculator")).Select

    ' Export to PDF
    ActiveSheet.ExportAsFixedFormat _
        Type:=xlTypePDF, _
        Filename:=reportPath, _
        Quality:=xlQualityStandard, _
        IncludeDocProperties:=True, _
        IgnorePrintAreas:=False, _
        OpenAfterPublish:=True

    ' Return to Dashboard
    Sheets("Dashboard").Select

    Application.ScreenUpdating = True

    MsgBox "Report generated successfully!", vbInformation, "Report Complete"

End Sub
```

### How to Use

1. **Ensure data is current** (run RefreshDashboard first)
2. **Run macro**: Macros > GenerateReport > Run
3. **Choose save location**
4. **Report opens automatically**

### Customize Report Contents

Change which sheets are included:

```vba
' Include different worksheets
Sheets(Array("Dashboard", "Schema Design", "Development Checklist")).Select

' Include all worksheets
Sheets(Array("Dashboard", "Project Planning", "Schema Design", "Performance Metrics", _
    "Index Strategy", "Development Checklist", "Best Practices", "Cost Calculator", _
    "Capacity Planning", "Use Case Selector")).Select
```

---

## Macro 7: Backup and Version Control

### Purpose
Create dated backups of the workbook automatically.

### Use Case
- Preserve work before major changes
- Maintain version history
- Recover from mistakes
- Track progress over time

### Code

```vba
Sub BackupWorkbook()
    '
    ' BackupWorkbook Macro
    ' Creates a dated backup copy of the workbook
    '

    Dim backupPath As String
    Dim backupName As String
    Dim originalPath As String

    ' Generate backup filename with timestamp
    originalPath = ThisWorkbook.Path
    backupName = Replace(ThisWorkbook.Name, ".xlsm", "") & _
                 "_Backup_" & Format(Now(), "yyyy-mm-dd_hh-mm-ss") & ".xlsm"
    backupPath = originalPath & "\" & backupName

    ' Save backup
    Application.DisplayAlerts = False
    ThisWorkbook.SaveCopyAs Filename:=backupPath
    Application.DisplayAlerts = True

    MsgBox "Backup created successfully:" & vbCrLf & backupPath, vbInformation, "Backup Complete"

End Sub
```

### Automatic Backup on Save

To create a backup every time you save:

```vba
Private Sub Workbook_BeforeSave(ByVal SaveAsUI As Boolean, Cancel As Boolean)
    '
    ' Automatic backup before each save
    ' Place this code in ThisWorkbook module (not a standard module)
    '

    Dim backupPath As String
    Dim backupName As String

    ' Only backup once per day
    backupName = Replace(ThisWorkbook.Name, ".xlsm", "") & _
                 "_AutoBackup_" & Format(Now(), "yyyy-mm-dd") & ".xlsm"
    backupPath = ThisWorkbook.Path & "\" & backupName

    ' Check if today's backup already exists
    If Dir(backupPath) = "" Then
        Application.DisplayAlerts = False
        ThisWorkbook.SaveCopyAs Filename:=backupPath
        Application.DisplayAlerts = True
    End If

End Sub
```

**Important**: Place Workbook_BeforeSave in **ThisWorkbook** module, not a standard module.

---

## Macro 8: Format New Data

### Purpose
Apply standard formatting to newly added rows.

### Use Case
- Maintain consistent formatting
- Apply conditional formatting automatically
- Set number formats
- Add data validation

### Code

```vba
Sub FormatNewRows()
    '
    ' FormatNewRows Macro
    ' Applies standard formatting to new data rows
    '

    Dim ws As Worksheet
    Dim lastRow As Long
    Dim formatRange As Range

    Set ws = ActiveSheet

    ' Find last row with data
    lastRow = ws.Cells(ws.Rows.Count, "A").End(xlUp).Row

    ' Apply formatting to last 10 rows (adjust as needed)
    Set formatRange = ws.Range("A" & (lastRow - 9) & ":K" & lastRow)

    With formatRange
        ' Borders
        .Borders.LineStyle = xlContinuous
        .Borders.Weight = xlThin
        .Borders.Color = RGB(200, 200, 200)

        ' Alignment
        .VerticalAlignment = xlCenter

        ' Font
        .Font.Name = "Calibri"
        .Font.Size = 10
    End With

    ' Apply date format to date columns (adjust columns as needed)
    ws.Range("E" & (lastRow - 9) & ":F" & lastRow).NumberFormat = "mm/dd/yyyy"

    ' Apply percentage format to progress column
    ws.Range("I" & (lastRow - 9) & ":I" & lastRow).NumberFormat = "0%"

    MsgBox "Formatting applied successfully!", vbInformation, "Format Complete"

End Sub
```

### How to Use

1. **Add new rows** to worksheet
2. **Run macro**: Macros > FormatNewRows > Run
3. Formatting applied automatically

---

## Macro 9: Create Project Template

### Purpose
Reset all input fields to create a template for a new project.

### Use Case
- Start a new project using the playbook
- Clear previous project data
- Maintain formulas and formatting
- Quick project setup

### Code

```vba
Sub CreateNewProject()
    '
    ' CreateNewProject Macro
    ' Clears data to create a new project template
    '

    Dim response As VbMsgBoxResult

    ' Confirm action
    response = MsgBox("This will clear all project data. Continue?", vbYesNo + vbExclamation, "Create New Project")

    If response = vbNo Then
        MsgBox "Action cancelled.", vbInformation
        Exit Sub
    End If

    Application.ScreenUpdating = False
    Application.DisplayAlerts = False

    ' Clear Dashboard inputs
    With Sheets("Dashboard")
        .Range("B2:B5").ClearContents ' Project info
        .Range("B9").ClearContents ' Budget
    End With

    ' Clear Project Planning data (keep headers)
    With Sheets("Project Planning")
        .Range("A2:J100").ClearContents
    End With

    ' Clear Performance Metrics data
    With Sheets("Performance Metrics")
        .Range("A2:F1000").ClearContents
    End With

    ' Clear Cost Calculator inputs
    With Sheets("Cost Calculator")
        .Range("B5:B9").ClearContents
    End With

    ' Clear Capacity Planning inputs
    With Sheets("Capacity Planning")
        .Range("B5:B12").ClearContents
    End With

    ' Clear Development Checklist status
    With Sheets("Development Checklist")
        .Range("D2:D100").ClearContents ' Status column
    End With

    ' Return to Dashboard
    Sheets("Dashboard").Select
    Range("B2").Select ' Project Name cell

    Application.DisplayAlerts = True
    Application.ScreenUpdating = True

    MsgBox "New project template created! Enter project details to begin.", vbInformation, "Template Ready"

End Sub
```

### How to Use

1. **Backup current workbook** first!
2. **Run macro**: Macros > CreateNewProject > Run
3. **Confirm** when prompted
4. **Enter new project details**

---

## Macro 10: Email Report

### Purpose
Email the Dashboard as an HTML body or PDF attachment.

### Use Case
- Weekly status updates
- Share progress with stakeholders
- Automated reporting
- Client communication

### Code

```vba
Sub EmailReport()
    '
    ' EmailReport Macro
    ' Sends Dashboard via Outlook email
    ' Requires Microsoft Outlook
    '

    Dim OutlookApp As Object
    Dim OutlookMail As Object
    Dim emailBody As String
    Dim projectName As String

    ' Get project name
    projectName = Sheets("Dashboard").Range("B2").Value

    ' Create email body
    emailBody = "Hello," & vbCrLf & vbCrLf & _
                "Please find attached the MongoDB Developer Playbook report for: " & projectName & vbCrLf & vbCrLf & _
                "Key Highlights:" & vbCrLf & _
                "• Overall Progress: " & Format(Sheets("Dashboard").Range("B5").Value, "0%") & vbCrLf & _
                "• Days Remaining: " & Sheets("Dashboard").Range("B6").Value & vbCrLf & _
                "• Monthly Cost: $" & Format(Sheets("Dashboard").Range("B10").Value, "#,##0.00") & vbCrLf & vbCrLf & _
                "Please review and let me know if you have any questions." & vbCrLf & vbCrLf & _
                "Best regards"

    ' Create Outlook application
    On Error Resume Next
    Set OutlookApp = GetObject(, "Outlook.Application")
    If OutlookApp Is Nothing Then
        Set OutlookApp = CreateObject("Outlook.Application")
    End If
    On Error GoTo 0

    ' Create email
    Set OutlookMail = OutlookApp.CreateItem(0)

    With OutlookMail
        .To = "" ' Add recipient email
        .CC = ""
        .Subject = "MongoDB Project Update - " & projectName & " - " & Format(Now(), "mm/dd/yyyy")
        .Body = emailBody

        ' Optional: Attach workbook
        ' .Attachments.Add ThisWorkbook.FullName

        .Display ' Shows email for review before sending
        ' .Send  ' Uncomment to send automatically
    End With

    ' Clean up
    Set OutlookMail = Nothing
    Set OutlookApp = Nothing

    MsgBox "Email prepared successfully!", vbInformation, "Email Ready"

End Sub
```

### Requirements

- Microsoft Outlook installed
- Outlook must be configured with email account
- Security prompt may appear (approve to proceed)

### Customization

**Send automatically instead of displaying**:
```vba
.Send ' Replace .Display with this
```

**Attach PDF report**:
```vba
' First generate PDF
Call GenerateReport

' Then attach in email section
.Attachments.Add "C:\Path\To\Report.pdf"
```

---

## Troubleshooting

### Issue 1: "Compile Error: Sub or Function Not Defined"

**Cause**: Typo in function name or missing reference

**Solution**:
1. Check spelling of all function names
2. Ensure all required references are enabled:
   - Tools > References
   - Check "Microsoft Excel XX.0 Object Library"
   - Check "Microsoft Scripting Runtime" (if using FileSystemObject)

### Issue 2: "Run-time Error '9': Subscript Out of Range"

**Cause**: Worksheet or range doesn't exist

**Solution**:
1. Verify worksheet names match exactly (case-sensitive)
2. Check that referenced ranges exist
3. Use error handling:

```vba
On Error Resume Next
Set ws = Sheets("Dashboard")
If ws Is Nothing Then
    MsgBox "Dashboard worksheet not found!", vbCritical
    Exit Sub
End If
On Error GoTo 0
```

### Issue 3: Macro Runs Slowly

**Solutions**:

```vba
' Add at beginning of macro
Application.ScreenUpdating = False
Application.Calculation = xlCalculationManual
Application.EnableEvents = False

' Your code here

' Restore at end
Application.EnableEvents = True
Application.Calculation = xlCalculationAutomatic
Application.ScreenUpdating = True
```

### Issue 4: "Run-time Error '1004': Method of Object Failed"

**Cause**: Operation not allowed (e.g., accessing protected sheet, invalid range)

**Solution**:
- Unprotect sheets before modifying:
  ```vba
  ws.Unprotect Password:="yourpassword"
  ' Your code
  ws.Protect Password:="yourpassword"
  ```

### Issue 5: Macro Doesn't Run (Security Block)

**Solution**:
1. File > Options > Trust Center > Trust Center Settings
2. Macro Settings > Enable macros with notification
3. Close and reopen workbook
4. Click "Enable Content" when prompted

### Issue 6: "Object Variable or With Block Variable Not Set"

**Cause**: Trying to use an object that wasn't created

**Solution**:
Always initialize object variables:
```vba
Dim ws As Worksheet
Set ws = Sheets("Dashboard") ' Use Set for objects
```

---

## Best Practices

### 1. Code Organization

**Use meaningful names**:
```vba
' Bad
Sub Macro1()

' Good
Sub RefreshDashboard()
```

**Add comments**:
```vba
' Calculate total cost
totalCost = baseCost + storageCost + transferCost
```

**Group related code**:
```vba
' ===== DASHBOARD MACROS =====
Sub RefreshDashboard()
End Sub

Sub ExportDashboard()
End Sub

' ===== VALIDATION MACROS =====
Sub ValidateData()
End Sub
```

### 2. Error Handling

**Always include error handling**:
```vba
Sub MyMacro()
    On Error GoTo ErrorHandler

    ' Your code here

    Exit Sub

ErrorHandler:
    MsgBox "Error: " & Err.Description, vbCritical
End Sub
```

### 3. User Feedback

**Provide status updates**:
```vba
Application.StatusBar = "Processing... Please wait..."
' Long operation
Application.StatusBar = False
```

**Confirm actions**:
```vba
response = MsgBox("Delete all data?", vbYesNo + vbQuestion)
If response = vbNo Then Exit Sub
```

**Show completion**:
```vba
MsgBox "Operation completed successfully!", vbInformation
```

### 4. Performance Optimization

**Disable screen updates**:
```vba
Application.ScreenUpdating = False
```

**Use variables instead of repeated range references**:
```vba
' Bad
For i = 1 To 100
    Sheets("Data").Range("A" & i).Value = i
Next i

' Good
Dim ws As Worksheet
Set ws = Sheets("Data")
For i = 1 To 100
    ws.Cells(i, 1).Value = i
Next i
```

**Process in memory**:
```vba
' Load range to array
Dim dataArray As Variant
dataArray = Range("A1:A1000").Value

' Process array (fast)
For i = 1 To UBound(dataArray)
    dataArray(i, 1) = dataArray(i, 1) * 2
Next i

' Write back to sheet
Range("A1:A1000").Value = dataArray
```

### 5. Code Documentation

**Document each macro**:
```vba
'=================================================================
' Macro Name: RefreshDashboard
' Purpose: Recalculates all formulas and updates Dashboard metrics
' Author: Your Name
' Date: 2024-11-21
' Parameters: None
' Returns: None
' Dependencies: All worksheets must exist
'=================================================================
Sub RefreshDashboard()
    ' Code here
End Sub
```

### 6. Testing

**Test with sample data first**:
- Create a copy of workbook
- Test macro on copy
- Verify results
- Then use on production workbook

**Test edge cases**:
- Empty cells
- Maximum values
- Invalid data
- Missing worksheets

### 7. Version Control

**Track macro changes**:
```vba
' Version: 1.0 - Initial release
' Version: 1.1 - Added error handling
' Version: 1.2 - Improved performance
```

---

## Keyboard Shortcuts for VBA

| Shortcut | Action |
|----------|--------|
| Alt+F11 | Open VBA Editor |
| F5 | Run macro |
| F8 | Step through code (debug) |
| Ctrl+G | Immediate Window |
| Ctrl+R | Project Explorer |
| Ctrl+Space | Auto-complete |
| Ctrl+Shift+F9 | Clear all breakpoints |
| F9 | Toggle breakpoint |

---

## Additional Resources

### VBA Learning Resources

- **Microsoft VBA Documentation**: docs.microsoft.com/office/vba
- **Excel VBA Tutorial**: excel-easy.com/vba
- **Stack Overflow**: stackoverflow.com/questions/tagged/excel-vba

### Useful VBA References

**Built-in Functions**:
- `MsgBox`: Display message
- `InputBox`: Get user input
- `Now()`: Current date/time
- `Format()`: Format values
- `IsEmpty()`: Check if empty
- `Dir()`: Check if file exists

**Common Objects**:
- `ThisWorkbook`: Current workbook
- `ActiveSheet`: Currently selected sheet
- `Range()`: Cell range
- `Cells()`: Individual cell

---

## Security Checklist

Before running any macro:

- [ ] Code is from a trusted source
- [ ] Code has been reviewed and understood
- [ ] No suspicious file system operations
- [ ] No external network connections (unless expected)
- [ ] Workbook backup exists
- [ ] Tested on copy of workbook first
- [ ] Macro settings configured appropriately
- [ ] Excel is up to date with security patches

---

**Document Version**: 1.0
**Last Updated**: November 2024
**Compatible with**: Microsoft Excel 2016, 2019, 2021, Office 365 (Windows & Mac)

For additional VBA support, press F1 in the VBA Editor or visit Microsoft's official VBA documentation.

**Disclaimer**: Use these macros at your own risk. Always backup your workbook before running macros. The author is not responsible for any data loss or issues arising from the use of these macros.

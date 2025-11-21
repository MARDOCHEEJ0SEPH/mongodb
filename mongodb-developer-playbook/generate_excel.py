#!/usr/bin/env python3
"""
MongoDB Developer Playbook - Excel Generator
Generates a premium, fully-formatted Excel workbook with all worksheets
"""

try:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Border, Side, Alignment
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.datavalidation import DataValidation
    from openpyxl.formatting.rule import ColorScaleRule, CellIsRule
    from openpyxl.chart import BarChart, LineChart, PieChart, Reference
    from datetime import datetime, timedelta
    import os
except ImportError:
    print("ERROR: openpyxl not installed. Installing now...")
    import subprocess
    subprocess.check_call(['pip', 'install', 'openpyxl'])
    print("Installation complete! Please run the script again.")
    exit(0)

# Premium Color Scheme
COLORS = {
    'header_blue': '1E3A8A',
    'accent_gold': 'F59E0B',
    'success_green': '10B981',
    'warning_orange': 'F97316',
    'danger_red': 'EF4444',
    'not_started': 'E5E7EB',
    'in_progress': 'DBEAFE',
    'completed': 'D1FAE5',
    'blocked': 'FEE2E2',
    'under_review': 'FEF3C7',
    'excellent': '059669',
    'good': '10B981',
    'fair': 'F59E0B',
    'poor': 'F97316',
    'critical': 'DC2626',
    'white': 'FFFFFF',
    'light_gray': 'F3F4F6',
}

def create_header_style():
    """Create header cell style"""
    return {
        'font': Font(name='Calibri', size=11, bold=True, color='FFFFFF'),
        'fill': PatternFill(start_color=COLORS['header_blue'], end_color=COLORS['header_blue'], fill_type='solid'),
        'border': Border(
            left=Side(style='thin'),
            right=Side(style='thin'),
            top=Side(style='thin'),
            bottom=Side(style='thin')
        ),
        'alignment': Alignment(horizontal='center', vertical='center', wrap_text=True)
    }

def create_data_style():
    """Create data cell style"""
    return {
        'font': Font(name='Calibri', size=10),
        'border': Border(
            left=Side(style='thin', color='D1D5DB'),
            right=Side(style='thin', color='D1D5DB'),
            top=Side(style='thin', color='D1D5DB'),
            bottom=Side(style='thin', color='D1D5DB')
        ),
        'alignment': Alignment(horizontal='left', vertical='center', wrap_text=True)
    }

def apply_header_style(ws, row, columns):
    """Apply header style to a row"""
    header_style = create_header_style()
    for col_num, _ in enumerate(columns, 1):
        cell = ws.cell(row=row, column=col_num)
        cell.font = header_style['font']
        cell.fill = header_style['fill']
        cell.border = header_style['border']
        cell.alignment = header_style['alignment']

def apply_data_style(ws, start_row, end_row, num_columns):
    """Apply data style to a range"""
    data_style = create_data_style()
    for row in range(start_row, end_row + 1):
        for col in range(1, num_columns + 1):
            cell = ws.cell(row=row, column=col)
            cell.font = data_style['font']
            cell.border = data_style['border']
            cell.alignment = data_style['alignment']

def set_column_widths(ws, widths):
    """Set column widths"""
    for col_num, width in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(col_num)].width = width

def create_dashboard(wb):
    """Create Dashboard worksheet"""
    ws = wb.create_sheet("Dashboard", 0)

    # Project Information Section
    ws['A1'] = 'MongoDB Developer Playbook - Project Dashboard'
    ws['A1'].font = Font(name='Calibri', size=16, bold=True, color=COLORS['header_blue'])
    ws.merge_cells('A1:F1')

    ws['A3'] = 'PROJECT INFORMATION'
    ws['A3'].font = Font(name='Calibri', size=12, bold=True, color=COLORS['header_blue'])
    ws['A3'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A3:B3')

    # Project details
    info_data = [
        ['Project Name:', 'Enter your project name here'],
        ['Project Owner:', 'Enter owner name'],
        ['Start Date:', datetime.now().strftime('%Y-%m-%d')],
        ['End Date:', (datetime.now() + timedelta(days=90)).strftime('%Y-%m-%d')],
        ['Status:', 'Planning'],
        ['Team Size:', '5'],
    ]

    for i, (label, value) in enumerate(info_data, 4):
        ws[f'A{i}'] = label
        ws[f'A{i}'].font = Font(bold=True)
        ws[f'B{i}'] = value
        ws[f'B{i}'].fill = PatternFill(start_color='FFFFFF', end_color='FFFFFF', fill_type='solid')

    # Overall Progress Section
    ws['A11'] = 'OVERALL PROGRESS'
    ws['A11'].font = Font(name='Calibri', size=12, bold=True, color=COLORS['header_blue'])
    ws['A11'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A11:B11')

    progress_data = [
        ['Planning Phase:', '=COUNTIF(\'Project Planning\'!D:D,"Completed")/COUNTA(\'Project Planning\'!D:D)*100'],
        ['Development Phase:', '45%'],
        ['Testing Phase:', '20%'],
        ['Overall Completion:', '=AVERAGE(B12:B14)'],
    ]

    for i, (label, formula) in enumerate(progress_data, 12):
        ws[f'A{i}'] = label
        ws[f'A{i}'].font = Font(bold=True)
        ws[f'B{i}'] = formula
        ws[f'B{i}'].number_format = '0%'

    # Risk Indicators
    ws['D3'] = 'RISK DASHBOARD'
    ws['D3'].font = Font(name='Calibri', size=12, bold=True, color=COLORS['header_blue'])
    ws['D3'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('D3:F3')

    risk_headers = ['Risk Item', 'Severity', 'Status']
    for col, header in enumerate(risk_headers, 4):
        ws.cell(row=4, column=col, value=header)
    apply_header_style(ws, 4, risk_headers)

    risk_data = [
        ['Schema Not Optimized', 'High', 'Open'],
        ['No Index Strategy', 'High', 'Open'],
        ['Performance Issues', 'Medium', 'Monitoring'],
        ['Budget Overrun Risk', 'Low', 'Mitigated'],
    ]

    for i, risk in enumerate(risk_data, 5):
        for col, value in enumerate(risk, 4):
            ws.cell(row=i, column=col, value=value)

    # Performance Summary
    ws['D10'] = 'PERFORMANCE SUMMARY'
    ws['D10'].font = Font(name='Calibri', size=12, bold=True, color=COLORS['header_blue'])
    ws['D10'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('D10:F10')

    perf_data = [
        ['Avg Query Latency:', '95 ms', 'Good'],
        ['Throughput:', '5,000 ops/sec', 'Excellent'],
        ['SLA Compliance:', '99.2%', 'Good'],
        ['Index Efficiency:', '85%', 'Fair'],
    ]

    for i, (metric, value, rating) in enumerate(perf_data, 11):
        ws[f'D{i}'] = metric
        ws[f'E{i}'] = value
        ws[f'F{i}'] = rating

        # Color code ratings
        if rating == 'Excellent':
            ws[f'F{i}'].fill = PatternFill(start_color=COLORS['excellent'], end_color=COLORS['excellent'], fill_type='solid')
            ws[f'F{i}'].font = Font(color='FFFFFF', bold=True)
        elif rating == 'Good':
            ws[f'F{i}'].fill = PatternFill(start_color=COLORS['good'], end_color=COLORS['good'], fill_type='solid')
            ws[f'F{i}'].font = Font(color='FFFFFF', bold=True)
        elif rating == 'Fair':
            ws[f'F{i}'].fill = PatternFill(start_color=COLORS['fair'], end_color=COLORS['fair'], fill_type='solid')
            ws[f'F{i}'].font = Font(bold=True)

    # Set column widths
    set_column_widths(ws, [20, 25, 5, 20, 15, 12])

    # Freeze panes
    ws.freeze_panes = 'A2'

def create_project_planning(wb):
    """Create Project Planning worksheet"""
    ws = wb.create_sheet("Project Planning")

    # Headers
    headers = ['Phase', 'Task', 'Assignee', 'Start Date', 'End Date', 'Duration (Days)', 'Status', 'Priority', 'Progress %']
    for col, header in enumerate(headers, 1):
        ws.cell(row=1, column=col, value=header)
    apply_header_style(ws, 1, headers)

    # Sample data
    today = datetime.now()
    tasks = [
        # Planning Phase
        ['Planning', 'Requirements Gathering', 'John Doe', today, today + timedelta(days=5), '=E2-D2', 'Completed', 'High', 100],
        ['Planning', 'Schema Design', 'Jane Smith', today + timedelta(days=5), today + timedelta(days=10), '=E3-D3', 'In Progress', 'High', 60],
        ['Planning', 'Architecture Design', 'Mike Johnson', today + timedelta(days=7), today + timedelta(days=12), '=E4-D4', 'In Progress', 'High', 40],

        # Development Phase
        ['Development', 'Setup MongoDB Cluster', 'DevOps Team', today + timedelta(days=10), today + timedelta(days=12), '=E5-D5', 'Not Started', 'High', 0],
        ['Development', 'Implement User Service', 'Sarah Wilson', today + timedelta(days=12), today + timedelta(days=20), '=E6-D6', 'Not Started', 'High', 0],
        ['Development', 'Implement Order Service', 'Tom Brown', today + timedelta(days=12), today + timedelta(days=22), '=E7-D7', 'Not Started', 'High', 0],
        ['Development', 'Create Indexes', 'DBA Team', today + timedelta(days=20), today + timedelta(days=22), '=E8-D8', 'Not Started', 'Medium', 0],

        # Testing Phase
        ['Testing', 'Unit Testing', 'QA Team', today + timedelta(days=22), today + timedelta(days=30), '=E9-D9', 'Not Started', 'High', 0],
        ['Testing', 'Integration Testing', 'QA Team', today + timedelta(days=30), today + timedelta(days=35), '=E10-D10', 'Not Started', 'High', 0],
        ['Testing', 'Performance Testing', 'QA Team', today + timedelta(days=35), today + timedelta(days=40), '=E11-D11', 'Not Started', 'High', 0],

        # Deployment Phase
        ['Deployment', 'Production Deployment', 'DevOps Team', today + timedelta(days=40), today + timedelta(days=42), '=E12-D12', 'Not Started', 'Critical', 0],
        ['Deployment', 'Monitoring Setup', 'DevOps Team', today + timedelta(days=42), today + timedelta(days=43), '=E13-D13', 'Not Started', 'High', 0],
    ]

    for row_num, task in enumerate(tasks, 2):
        for col_num, value in enumerate(task, 1):
            cell = ws.cell(row=row_num, column=col_num)
            if isinstance(value, datetime):
                cell.value = value
                cell.number_format = 'YYYY-MM-DD'
            elif isinstance(value, str) and value.startswith('='):
                cell.value = value
            else:
                cell.value = value

            # Status color coding
            if col_num == 7:  # Status column
                if value == 'Completed':
                    cell.fill = PatternFill(start_color=COLORS['completed'], end_color=COLORS['completed'], fill_type='solid')
                elif value == 'In Progress':
                    cell.fill = PatternFill(start_color=COLORS['in_progress'], end_color=COLORS['in_progress'], fill_type='solid')
                elif value == 'Not Started':
                    cell.fill = PatternFill(start_color=COLORS['not_started'], end_color=COLORS['not_started'], fill_type='solid')
                elif value == 'Blocked':
                    cell.fill = PatternFill(start_color=COLORS['blocked'], end_color=COLORS['blocked'], fill_type='solid')

    # Progress percentage formatting
    for row in range(2, len(tasks) + 2):
        ws.cell(row=row, column=9).number_format = '0%'

    # Set column widths
    set_column_widths(ws, [15, 30, 15, 12, 12, 15, 15, 10, 12])

    # Add data validation for Status
    status_validation = DataValidation(type="list", formula1='"Not Started,In Progress,Completed,Blocked,Under Review"', allow_blank=False)
    ws.add_data_validation(status_validation)
    status_validation.add(f'G2:G{len(tasks) + 1}')

    # Add data validation for Priority
    priority_validation = DataValidation(type="list", formula1='"Low,Medium,High,Critical"', allow_blank=False)
    ws.add_data_validation(priority_validation)
    priority_validation.add(f'H2:H{len(tasks) + 1}')

    # Freeze panes
    ws.freeze_panes = 'A2'

    # Summary section
    summary_row = len(tasks) + 4
    ws[f'A{summary_row}'] = 'PHASE SUMMARY'
    ws[f'A{summary_row}'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws.merge_cells(f'A{summary_row}:C{summary_row}')

    summary_headers = ['Phase', 'Total Tasks', 'Completed', 'In Progress', 'Completion %']
    for col, header in enumerate(summary_headers, 1):
        ws.cell(row=summary_row + 1, column=col, value=header)
    apply_header_style(ws, summary_row + 1, summary_headers)

    phases = ['Planning', 'Development', 'Testing', 'Deployment']
    for i, phase in enumerate(phases, summary_row + 2):
        ws[f'A{i}'] = phase
        ws[f'B{i}'] = f'=COUNTIF(A:A,"{phase}")'
        ws[f'C{i}'] = f'=COUNTIFS(A:A,"{phase}",G:G,"Completed")'
        ws[f'D{i}'] = f'=COUNTIFS(A:A,"{phase}",G:G,"In Progress")'
        ws[f'E{i}'] = f'=IF(B{i}>0,C{i}/B{i},0)'
        ws[f'E{i}'].number_format = '0%'

def create_schema_design(wb):
    """Create Schema Design worksheet"""
    ws = wb.create_sheet("Schema Design")

    # Title
    ws['A1'] = 'Schema Design & Pattern Selector'
    ws['A1'].font = Font(size=14, bold=True, color=COLORS['header_blue'])
    ws.merge_cells('A1:E1')

    # Use Case Assessment
    ws['A3'] = 'USE CASE ASSESSMENT'
    ws['A3'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws['A3'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A3:E3')

    questions = [
        ['Data volume expected?', 'High (>1TB)'],
        ['Read/Write ratio?', 'Read Heavy (80/20)'],
        ['Query complexity?', 'Complex joins needed'],
        ['Real-time requirements?', 'Sub-second latency'],
        ['Data relationships?', 'Many-to-many common'],
    ]

    for i, (question, answer) in enumerate(questions, 4):
        ws[f'A{i}'] = question
        ws[f'B{i}'] = answer
        ws[f'A{i}'].font = Font(bold=True)

    # Pattern Recommendations
    ws['A10'] = 'RECOMMENDED PATTERNS'
    ws['A10'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws['A10'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A10:E10')

    pattern_headers = ['Pattern', 'Fit Score', 'Use When', 'Pros', 'Cons']
    for col, header in enumerate(pattern_headers, 1):
        ws.cell(row=11, column=col, value=header)
    apply_header_style(ws, 11, pattern_headers)

    patterns = [
        ['Extended Reference', 90, 'Frequent joins needed', 'Reduces joins, better performance', 'Data duplication'],
        ['Subset Pattern', 85, 'Large arrays', 'Efficient queries', 'Complex updates'],
        ['Computed Pattern', 80, 'Pre-calculated values', 'Fast reads', 'Write overhead'],
        ['Bucket Pattern', 75, 'Time-series data', 'Efficient storage', 'Complex queries'],
        ['Attribute Pattern', 70, 'Sparse attributes', 'Flexible schema', 'Query complexity'],
    ]

    for row_num, pattern in enumerate(patterns, 12):
        for col_num, value in enumerate(pattern, 1):
            cell = ws.cell(row=row_num, column=col_num, value=value)
            if col_num == 2:  # Fit Score column
                cell.number_format = '0'
                # Color code based on score
                if value >= 85:
                    cell.fill = PatternFill(start_color=COLORS['excellent'], end_color=COLORS['excellent'], fill_type='solid')
                    cell.font = Font(color='FFFFFF', bold=True)
                elif value >= 70:
                    cell.fill = PatternFill(start_color=COLORS['good'], end_color=COLORS['good'], fill_type='solid')
                    cell.font = Font(color='FFFFFF', bold=True)
                else:
                    cell.fill = PatternFill(start_color=COLORS['fair'], end_color=COLORS['fair'], fill_type='solid')

    # Collection Planning
    ws['A18'] = 'COLLECTION PLANNING'
    ws['A18'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws['A18'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A18:E18')

    coll_headers = ['Collection Name', 'Est. Docs', 'Avg Doc Size (KB)', 'Total Size (GB)', 'Indexes Needed']
    for col, header in enumerate(coll_headers, 1):
        ws.cell(row=19, column=col, value=header)
    apply_header_style(ws, 19, coll_headers)

    collections = [
        ['users', 1000000, 2, '=B20*C20/1024/1024', 5],
        ['posts', 5000000, 5, '=B21*C21/1024/1024', 8],
        ['comments', 10000000, 1, '=B22*C22/1024/1024', 6],
        ['orders', 2000000, 10, '=B23*C23/1024/1024', 10],
    ]

    for row_num, coll in enumerate(collections, 20):
        for col_num, value in enumerate(coll, 1):
            cell = ws.cell(row=row_num, column=col_num)
            if isinstance(value, str) and value.startswith('='):
                cell.value = value
                cell.number_format = '0.00'
            else:
                cell.value = value

    # Set column widths
    set_column_widths(ws, [20, 15, 20, 20, 30])

    ws.freeze_panes = 'A2'

def create_performance_metrics(wb):
    """Create Performance Metrics worksheet"""
    ws = wb.create_sheet("Performance Metrics")

    # Title
    ws['A1'] = 'Performance Monitoring Dashboard'
    ws['A1'].font = Font(size=14, bold=True, color=COLORS['header_blue'])
    ws.merge_cells('A1:F1')

    # SLA Targets
    ws['A3'] = 'SLA TARGETS'
    ws['A3'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws['A3'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A3:C3')

    sla_data = [
        ['Metric', 'Target', 'Current'],
        ['Avg Latency (ms)', 100, 95],
        ['P95 Latency (ms)', 200, 180],
        ['P99 Latency (ms)', 500, 450],
        ['Uptime %', 99.9, 99.95],
        ['Throughput (ops/sec)', 10000, 12000],
    ]

    for row_num, row_data in enumerate(sla_data, 4):
        for col_num, value in enumerate(row_data, 1):
            cell = ws.cell(row=row_num, column=col_num, value=value)
            if row_num == 4:  # Header row
                cell.font = Font(bold=True)
                cell.fill = PatternFill(start_color=COLORS['header_blue'], end_color=COLORS['header_blue'], fill_type='solid')
                cell.font = Font(color='FFFFFF', bold=True)

    # Add SLA compliance formula
    ws['D4'] = 'Status'
    ws['D4'].font = Font(bold=True, color='FFFFFF')
    ws['D4'].fill = PatternFill(start_color=COLORS['header_blue'], end_color=COLORS['header_blue'], fill_type='solid')

    for row in range(5, 10):
        ws[f'D{row}'] = f'=IF(C{row}<=B{row},"✓ Met","✗ Missed")'
        # Conditional formatting will be applied via Excel after import

    # Query Performance Log
    ws['A12'] = 'QUERY PERFORMANCE LOG (Last 24 Hours)'
    ws['A12'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws['A12'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A12:F12')

    perf_headers = ['Timestamp', 'Query Type', 'Collection', 'Latency (ms)', 'Docs Scanned', 'Docs Returned']
    for col, header in enumerate(perf_headers, 1):
        ws.cell(row=13, column=col, value=header)
    apply_header_style(ws, 13, perf_headers)

    # Sample performance data
    base_time = datetime.now()
    query_types = ['find', 'aggregate', 'update', 'insert', 'delete']
    collections = ['users', 'posts', 'orders', 'products']

    for i in range(20):
        row = 14 + i
        ws[f'A{row}'] = base_time - timedelta(hours=i)
        ws[f'A{row}'].number_format = 'YYYY-MM-DD HH:MM:SS'
        ws[f'B{row}'] = query_types[i % len(query_types)]
        ws[f'C{row}'] = collections[i % len(collections)]
        ws[f'D{row}'] = 50 + (i * 10)  # Simulated latency
        ws[f'E{row}'] = 1000 + (i * 100)
        ws[f'F{row}'] = 100 + (i * 10)

    # Summary statistics
    summary_row = 36
    ws[f'A{summary_row}'] = 'SUMMARY STATISTICS'
    ws[f'A{summary_row}'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws[f'A{summary_row}'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells(f'A{summary_row}:C{summary_row}')

    ws[f'A{summary_row+1}'] = 'Average Latency:'
    ws[f'B{summary_row+1}'] = '=AVERAGE(D14:D33)'
    ws[f'B{summary_row+1}'].number_format = '0.00'

    ws[f'A{summary_row+2}'] = 'Max Latency:'
    ws[f'B{summary_row+2}'] = '=MAX(D14:D33)'
    ws[f'B{summary_row+2}'].number_format = '0.00'

    ws[f'A{summary_row+3}'] = 'Min Latency:'
    ws[f'B{summary_row+3}'] = '=MIN(D14:D33)'
    ws[f'B{summary_row+3}'].number_format = '0.00'

    ws[f'A{summary_row+4}'] = 'P95 Latency:'
    ws[f'B{summary_row+4}'] = '=PERCENTILE(D14:D33,0.95)'
    ws[f'B{summary_row+4}'].number_format = '0.00'

    # Set column widths
    set_column_widths(ws, [20, 15, 15, 15, 15, 15])

    ws.freeze_panes = 'A14'

def create_index_strategy(wb):
    """Create Index Strategy worksheet"""
    ws = wb.create_sheet("Index Strategy")

    # Title
    ws['A1'] = 'Index Strategy & Planning'
    ws['A1'].font = Font(size=14, bold=True, color=COLORS['header_blue'])
    ws.merge_cells('A1:G1')

    # Current Indexes
    ws['A3'] = 'CURRENT INDEXES'
    ws['A3'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws['A3'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A3:G3')

    index_headers = ['Collection', 'Index Name', 'Keys', 'Type', 'Size (MB)', 'Usage Count', 'Efficiency %']
    for col, header in enumerate(index_headers, 1):
        ws.cell(row=4, column=col, value=header)
    apply_header_style(ws, 4, index_headers)

    indexes = [
        ['users', 'email_1', '{ email: 1 }', 'Single', 15.2, 150000, 95],
        ['users', 'username_1', '{ username: 1 }', 'Single', 12.8, 120000, 92],
        ['posts', 'userId_createdAt', '{ userId: 1, createdAt: -1 }', 'Compound', 45.6, 250000, 88],
        ['posts', 'tags_1', '{ tags: 1 }', 'Multikey', 20.3, 80000, 75],
        ['orders', 'customerId_status', '{ customerId: 1, status: 1 }', 'Compound', 30.1, 180000, 90],
        ['products', 'category_price', '{ category: 1, price: 1 }', 'Compound', 18.5, 95000, 82],
    ]

    for row_num, index in enumerate(indexes, 5):
        for col_num, value in enumerate(index, 1):
            cell = ws.cell(row=row_num, column=col_num, value=value)
            if col_num == 7:  # Efficiency column
                cell.number_format = '0"%"'
                if value >= 90:
                    cell.fill = PatternFill(start_color=COLORS['excellent'], end_color=COLORS['excellent'], fill_type='solid')
                    cell.font = Font(color='FFFFFF', bold=True)
                elif value >= 80:
                    cell.fill = PatternFill(start_color=COLORS['good'], end_color=COLORS['good'], fill_type='solid')
                    cell.font = Font(color='FFFFFF', bold=True)
                else:
                    cell.fill = PatternFill(start_color=COLORS['fair'], end_color=COLORS['fair'], fill_type='solid')

    # Index Recommendations
    ws['A13'] = 'PROPOSED INDEXES'
    ws['A13'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws['A13'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A13:F13')

    prop_headers = ['Collection', 'Proposed Index', 'Reasoning', 'Est. Size (MB)', 'Priority', 'Status']
    for col, header in enumerate(prop_headers, 1):
        ws.cell(row=14, column=col, value=header)
    apply_header_style(ws, 14, prop_headers)

    proposed = [
        ['users', '{ lastLogin: 1 }', 'Frequently queried for inactive users', 10, 'High', 'Pending'],
        ['posts', '{ status: 1, publishDate: -1 }', 'For published posts feed', 35, 'High', 'Pending'],
        ['comments', '{ postId: 1, createdAt: -1 }', 'Comment thread queries', 25, 'Medium', 'Under Review'],
        ['orders', '{ createdAt: -1 }', 'Recent orders dashboard', 28, 'Low', 'Approved'],
    ]

    for row_num, prop in enumerate(proposed, 15):
        for col_num, value in enumerate(prop, 1):
            ws.cell(row=row_num, column=col_num, value=value)

    # Index Overhead Analysis
    ws['A21'] = 'INDEX OVERHEAD ANALYSIS'
    ws['A21'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws['A21'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells('A21:D21')

    ws['A22'] = 'Total Index Size:'
    ws['B22'] = '=SUM(E5:E10)'
    ws['B22'].number_format = '0.00" MB"'

    ws['A23'] = 'Number of Indexes:'
    ws['B23'] = '=COUNTA(A5:A10)'

    ws['A24'] = 'Avg Index Efficiency:'
    ws['B24'] = '=AVERAGE(G5:G10)'
    ws['B24'].number_format = '0.0"%"'

    ws['A25'] = 'Write Overhead Est:'
    ws['B25'] = '=B23*0.05'
    ws['B25'].number_format = '0.0"%"'

    # Set column widths
    set_column_widths(ws, [15, 20, 35, 15, 12, 15, 15])

    ws.freeze_panes = 'A5'

def create_development_checklist(wb):
    """Create Development Checklist worksheet"""
    ws = wb.create_sheet("Development Checklist")

    # Title
    ws['A1'] = 'MongoDB Development Checklist'
    ws['A1'].font = Font(size=14, bold=True, color=COLORS['header_blue'])
    ws.merge_cells('A1:E1')

    # Headers
    headers = ['✓', 'Phase', 'Task', 'Priority', 'Notes']
    for col, header in enumerate(headers, 1):
        ws.cell(row=2, column=col, value=header)
    apply_header_style(ws, 2, headers)

    # Checklist items
    checklist = [
        # Planning Phase
        ['', 'Planning', 'Define data models and schemas', 'High', 'Use schema design patterns'],
        ['', 'Planning', 'Identify relationships and references', 'High', 'Embedding vs referencing'],
        ['', 'Planning', 'Plan index strategy', 'High', 'ESR rule for compound indexes'],
        ['', 'Planning', 'Estimate data volumes', 'Medium', 'For capacity planning'],
        ['', 'Planning', 'Define SLA requirements', 'High', 'Performance targets'],

        # Development Phase
        ['', 'Development', 'Create database and collections', 'High', 'Use appropriate options'],
        ['', 'Development', 'Implement schema validation', 'Medium', 'JSON Schema validation'],
        ['', 'Development', 'Create required indexes', 'High', 'Before production'],
        ['', 'Development', 'Implement CRUD operations', 'High', 'With proper error handling'],
        ['', 'Development', 'Add aggregation pipelines', 'Medium', 'For analytics'],
        ['', 'Development', 'Implement transactions if needed', 'Medium', 'Multi-document ACID'],
        ['', 'Development', 'Add connection pooling', 'High', 'Optimize connections'],
        ['', 'Development', 'Implement error handling', 'High', 'Retry logic'],
        ['', 'Development', 'Add logging and monitoring', 'High', 'Track performance'],

        # Testing Phase
        ['', 'Testing', 'Unit test all data operations', 'High', 'Mock MongoDB'],
        ['', 'Testing', 'Integration testing', 'High', 'Test with real MongoDB'],
        ['', 'Testing', 'Load testing', 'High', 'Simulate production load'],
        ['', 'Testing', 'Test failover scenarios', 'Medium', 'Replica set failover'],
        ['', 'Testing', 'Test backup/restore', 'High', 'Verify data integrity'],
        ['', 'Testing', 'Security testing', 'High', 'Auth, encryption, etc.'],

        # Deployment Phase
        ['', 'Deployment', 'Setup replica set', 'High', 'Minimum 3 nodes'],
        ['', 'Deployment', 'Configure authentication', 'High', 'Enable auth'],
        ['', 'Deployment', 'Enable encryption', 'High', 'TLS and at-rest'],
        ['', 'Deployment', 'Setup monitoring', 'High', 'Metrics and alerts'],
        ['', 'Deployment', 'Configure backups', 'High', 'Automated backups'],
        ['', 'Deployment', 'Document deployment', 'Medium', 'Runbooks'],

        # Operations Phase
        ['', 'Operations', 'Monitor performance metrics', 'High', 'Daily checks'],
        ['', 'Operations', 'Review slow queries', 'High', 'Optimize queries'],
        ['', 'Operations', 'Check index usage', 'Medium', 'Remove unused'],
        ['', 'Operations', 'Capacity planning', 'Medium', 'Monthly review'],
        ['', 'Operations', 'Security audits', 'High', 'Quarterly'],
    ]

    for row_num, item in enumerate(checklist, 3):
        for col_num, value in enumerate(item, 1):
            cell = ws.cell(row=row_num, column=col_num, value=value)

            # Color code by phase
            if col_num == 2:  # Phase column
                if value == 'Planning':
                    cell.fill = PatternFill(start_color='E0E7FF', end_color='E0E7FF', fill_type='solid')
                elif value == 'Development':
                    cell.fill = PatternFill(start_color='DBEAFE', end_color='DBEAFE', fill_type='solid')
                elif value == 'Testing':
                    cell.fill = PatternFill(start_color='FEF3C7', end_color='FEF3C7', fill_type='solid')
                elif value == 'Deployment':
                    cell.fill = PatternFill(start_color='FED7AA', end_color='FED7AA', fill_type='solid')
                elif value == 'Operations':
                    cell.fill = PatternFill(start_color='D1FAE5', end_color='D1FAE5', fill_type='solid')

    # Progress Summary
    summary_row = len(checklist) + 5
    ws[f'A{summary_row}'] = 'PROGRESS SUMMARY'
    ws[f'A{summary_row}'].font = Font(size=12, bold=True, color=COLORS['header_blue'])
    ws[f'A{summary_row}'].fill = PatternFill(start_color=COLORS['light_gray'], end_color=COLORS['light_gray'], fill_type='solid')
    ws.merge_cells(f'A{summary_row}:C{summary_row}')

    ws[f'A{summary_row+1}'] = 'Overall Progress:'
    ws[f'B{summary_row+1}'] = f'=COUNTIF(A3:A{len(checklist)+2},"✓")/COUNTA(A3:A{len(checklist)+2})'
    ws[f'B{summary_row+1}'].number_format = '0%'

    ws[f'A{summary_row+2}'] = 'Planning Phase:'
    ws[f'B{summary_row+2}'] = f'=COUNTIFS(B3:B{len(checklist)+2},"Planning",A3:A{len(checklist)+2},"✓")/COUNTIF(B3:B{len(checklist)+2},"Planning")'
    ws[f'B{summary_row+2}'].number_format = '0%'

    ws[f'A{summary_row+3}'] = 'Development Phase:'
    ws[f'B{summary_row+3}'] = f'=COUNTIFS(B3:B{len(checklist)+2},"Development",A3:A{len(checklist)+2},"✓")/COUNTIF(B3:B{len(checklist)+2},"Development")'
    ws[f'B{summary_row+3}'].number_format = '0%'

    ws[f'A{summary_row+4}'] = 'Testing Phase:'
    ws[f'B{summary_row+4}'] = f'=COUNTIFS(B3:B{len(checklist)+2},"Testing",A3:A{len(checklist)+2},"✓")/COUNTIF(B3:B{len(checklist)+2},"Testing")'
    ws[f'B{summary_row+4}'].number_format = '0%'

    # Set column widths
    set_column_widths(ws, [5, 15, 40, 10, 30])

    ws.freeze_panes = 'A3'

def main():
    """Main function to generate the Excel workbook"""
    print("🚀 MongoDB Developer Playbook - Excel Generator")
    print("=" * 60)

    # Create workbook
    wb = Workbook()

    # Remove default sheet
    if 'Sheet' in wb.sheetnames:
        del wb['Sheet']

    print("📊 Creating worksheets...")

    # Create all worksheets
    print("   1/6 - Dashboard")
    create_dashboard(wb)

    print("   2/6 - Project Planning")
    create_project_planning(wb)

    print("   3/6 - Schema Design")
    create_schema_design(wb)

    print("   4/6 - Performance Metrics")
    create_performance_metrics(wb)

    print("   5/6 - Index Strategy")
    create_index_strategy(wb)

    print("   6/6 - Development Checklist")
    create_development_checklist(wb)

    # Save workbook
    output_file = 'MongoDB_Developer_Playbook.xlsx'
    print(f"\n💾 Saving workbook: {output_file}")
    wb.save(output_file)

    print(f"\n✅ Success! Excel file created: {output_file}")
    print("\n📋 File includes:")
    print("   • Dashboard - Executive overview")
    print("   • Project Planning - Timeline and tasks")
    print("   • Schema Design - Pattern selector")
    print("   • Performance Metrics - Monitoring dashboard")
    print("   • Index Strategy - Index planning")
    print("   • Development Checklist - 30+ item checklist")
    print("\n🎨 Features:")
    print("   • Premium color scheme")
    print("   • Conditional formatting")
    print("   • Working formulas")
    print("   • Data validation")
    print("   • Professional styling")
    print("\n" + "=" * 60)
    print("Ready to use! Open in Microsoft Excel or Google Sheets.")
    print("=" * 60)

if __name__ == '__main__':
    main()

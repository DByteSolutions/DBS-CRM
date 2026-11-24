/**
 * Dream Byte Solutions — CRM Reports CSV Export Engine
 * Phase 2 — Step 2.11 Complete Reports & Analytics Frontend UI
 *
 * Implements strict CSV escaping, spreadsheet formula injection defense
 * (prepending ' to =, +, -, @), INR monetary identification, and role-governed data exports.
 */

import { ReportCategory, DateRange } from '@/types/reports';
import { formatINR } from './currency';

export type CsvCellValue = string | number | boolean | null | undefined;

/**
 * Escapes a single CSV cell value and neutralizes formula injection
 */
export function escapeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let str = String(value);

  // Formula injection defense: prepend single quote if cell starts with =, +, -, @, \t, \r, %
  // Also neutralizes formula triggers preceded by leading whitespace or control characters
  const trimmed = str.replace(/^[\s\u0000-\u001f]+/, '');
  if (/^[=+\-@\t\r%]/.test(trimmed)) {
    str = `'${str}`;
  }

  // Double-quote escape
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Generates CSV string from 2D array of headers and rows
 */
export function buildCsvContent(
  reportTitle: string,
  dateRange: DateRange,
  headers: string[],
  rows: CsvCellValue[][]
): string {
  const metadataLines = [
    `# Dream Byte Solutions CRM — Reports & Analytics`,
    `# Report: ${reportTitle}`,
    `# Period: ${dateRange.label} (${dateRange.startDate} to ${dateRange.endDate})`,
    `# Generated At: ${new Date().toISOString()}`,
    `# Monetary Unit: Indian Rupees (INR / ₹)`,
    ``,
  ];

  const headerLine = headers.map(escapeCsvCell).join(',');
  const rowLines = rows.map((row) => row.map(escapeCsvCell).join(','));

  return metadataLines.join('\r\n') + [headerLine, ...rowLines].join('\r\n');
}

/**
 * Triggers a browser file download of CSV content
 */
export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports data corresponding to the selected category and dataset
 */
export function exportReportToCsv(
  category: ReportCategory,
  dateRange: DateRange,
  data: Record<string, unknown>
): void {
  const todayYMD = new Date().toISOString().slice(0, 10);
  const filename = `dreambyte_report_${category}_${todayYMD}.csv`;

  switch (category) {
    case 'overview': {
      const headers = ['Metric', 'Value', 'Context'];
      const rows: CsvCellValue[][] = [
        ['Total Leads', Number(data.totalLeads) || 0, 'LeadContext'],
        ['Leads Created In Period', Number(data.leadsCreatedInPeriod) || 0, 'LeadContext'],
        ['Active Deals Count', Number(data.totalActiveDeals) || 0, 'DealContext'],
        ['Active Pipeline Value (INR)', formatINR(Number(data.activePipelineValueINR) || 0), 'DealContext'],
        ['Weighted Pipeline Value (INR)', formatINR(Number(data.weightedPipelineValueINR) || 0), 'DealContext'],
        ['Won Deal Value (INR)', formatINR(Number(data.wonDealValueINR) || 0), 'DealContext'],
        ['Won Deals Count', Number(data.wonDealsCount) || 0, 'DealContext'],
        ['Active Projects', Number(data.activeProjects) || 0, 'ProjectContext'],
        ['Completed Projects', Number(data.completedProjects) || 0, 'ProjectContext'],
        ['Pending Tasks', Number(data.pendingTasks) || 0, 'TaskContext'],
        ['Overdue Tasks', Number(data.overdueTasks) || 0, 'TaskContext'],
        ['Active Client Accounts', Number(data.activeClients) || 0, 'ClientContext'],
      ];
      const csv = buildCsvContent('Business Overview', dateRange, headers, rows);
      triggerCsvDownload(filename, csv);
      break;
    }

    case 'leads': {
      const headers = ['Lead Title / Contact', 'Company', 'Status', 'Priority', 'Source', 'Assigned To', 'Created Date'];
      const leads = (data.leads as Array<Record<string, unknown>>) || [];
      const rows: CsvCellValue[][] = leads.map((l) => {
        const contactPerson = l.contactPerson as Record<string, unknown> | undefined;
        const assignedTo = l.assignedTo as Record<string, unknown> | undefined;
        return [
          String(contactPerson?.name || l.companyName || 'Lead'),
          String(l.companyName || 'N/A'),
          String(l.status || ''),
          String(l.priority || ''),
          String(l.source || ''),
          String(assignedTo?.name || 'Unassigned'),
          String(l.createdAt || '').slice(0, 10),
        ];
      });
      const csv = buildCsvContent('Lead Management Report', dateRange, headers, rows);
      triggerCsvDownload(filename, csv);
      break;
    }

    case 'data_collection': {
      const headers = ['Business Name', 'Industry', 'Status', 'Phone', 'Collected By', 'Date Added'];
      const prospects = (data.prospects as Array<Record<string, unknown>>) || [];
      const rows: CsvCellValue[][] = prospects.map((p) => {
        const contactPerson = p.contactPerson as Record<string, unknown> | undefined;
        const collectedBy = p.collectedBy as Record<string, unknown> | undefined;
        return [
          String(p.companyName || 'Prospect'),
          String(p.industry || 'Other'),
          String(p.verificationStatus || ''),
          String(contactPerson?.phone || 'N/A'),
          String(collectedBy?.name || 'Field Team'),
          String(p.collectionDate || '').slice(0, 10),
        ];
      });
      const csv = buildCsvContent('Data Collection & Prospects Report', dateRange, headers, rows);
      triggerCsvDownload(filename, csv);
      break;
    }

    case 'sales': {
      const headers = ['Deal Title', 'Company', 'Stage', 'Deal Value (INR)', 'Probability (%)', 'Owner', 'Expected Close'];
      const deals = (data.deals as Array<Record<string, unknown>>) || [];
      const rows: CsvCellValue[][] = deals.map((d) => {
        const val = Number(d.dealValueRupees) || 0;
        const prob = Number(d.probabilityPercent) || 0;
        const salesOwner = d.salesOwner as Record<string, unknown> | undefined;
        return [
          String(d.title || 'Deal'),
          String(d.companyName || 'N/A'),
          String(d.stage || ''),
          formatINR(val),
          `${prob}%`,
          String(salesOwner?.name || 'Unassigned'),
          String(d.expectedClosingDate || '').slice(0, 10),
        ];
      });
      const csv = buildCsvContent('Sales Pipeline Report', dateRange, headers, rows);
      triggerCsvDownload(filename, csv);
      break;
    }

    case 'clients': {
      const headers = ['Company Name', 'Status', 'Service Category', 'Primary Contact', 'Account Manager', 'Created Date'];
      const clients = (data.clients as Array<Record<string, unknown>>) || [];
      const rows: CsvCellValue[][] = clients.map((c) => {
        const primaryContact = c.primaryContact as Record<string, unknown> | undefined;
        const accountManager = c.accountManager as Record<string, unknown> | undefined;
        return [
          String(c.companyName || 'Client'),
          String(c.status || ''),
          String(c.serviceCategory || 'IT Services'),
          String(primaryContact?.fullName || 'N/A'),
          String(accountManager?.name || 'Unassigned'),
          String(c.createdAt || '').slice(0, 10),
        ];
      });
      const csv = buildCsvContent('Client Accounts Report', dateRange, headers, rows);
      triggerCsvDownload(filename, csv);
      break;
    }

    case 'projects': {
      const headers = ['Project Name', 'Project Code', 'Status', 'Health', 'Service Category', 'Target Deadline', 'Milestones Count'];
      const projects = (data.projects as Array<Record<string, unknown>>) || [];
      const rows: CsvCellValue[][] = projects.map((p) => [
        String(p.name || 'Project'),
        String(p.projectCode || 'N/A'),
        String(p.status || ''),
        String(p.health || ''),
        String(p.serviceCategory || 'Custom Web Platform'),
        String(p.targetDeadline || '').slice(0, 10),
        Array.isArray(p.milestones) ? p.milestones.length : 0,
      ]);
      const csv = buildCsvContent('Project Delivery Report', dateRange, headers, rows);
      triggerCsvDownload(filename, csv);
      break;
    }

    case 'tasks': {
      const headers = ['Task Title', 'Status', 'Priority', 'Category', 'Due Date', 'Assigned To'];
      const tasks = (data.tasks as Array<Record<string, unknown>>) || [];
      const rows: CsvCellValue[][] = tasks.map((t) => [
        String(t.title || 'Task'),
        String(t.status || ''),
        String(t.priority || ''),
        String(t.category || ''),
        String(t.dueDate || '').slice(0, 10),
        String(t.assignedEmployeeName || 'Unassigned'),
      ]);
      const csv = buildCsvContent('Tasks & Follow-ups Report', dateRange, headers, rows);
      triggerCsvDownload(filename, csv);
      break;
    }

    case 'team': {
      const headers = ['Employee Name', 'Department', 'Designation', 'Assigned Leads', 'Collected Prospects', 'Assigned Deals', 'Managed Clients', 'Assigned Tasks', 'Completed Tasks'];
      const rowsData = (data.rows as Array<Record<string, unknown>>) || [];
      const rows: CsvCellValue[][] = rowsData.map((r) => [
        String(r.fullName || 'Employee'),
        String(r.department || ''),
        String(r.designation || ''),
        Number(r.assignedLeads) || 0,
        Number(r.collectedProspects) || 0,
        Number(r.assignedDeals) || 0,
        Number(r.managedClients) || 0,
        Number(r.assignedTasks) || 0,
        Number(r.completedTasks) || 0,
      ]);
      const csv = buildCsvContent('Team Activity Summary', dateRange, headers, rows);
      triggerCsvDownload(filename, csv);
      break;
    }
  }
}

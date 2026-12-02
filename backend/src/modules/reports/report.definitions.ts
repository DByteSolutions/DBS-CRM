import type { ReportCategoryType, ReportDatasetType, ReportVisualizationType } from '../../models/analytics/index.js';

export interface SystemReportDefinition {
  _id: string;
  reportKey: string;
  name: string;
  description: string;
  category: ReportCategoryType;
  dataset: ReportDatasetType;
  selectedFields: string[];
  groupBy: string;
  metric: 'count' | 'sum_value' | 'avg_value';
  visualization: ReportVisualizationType;
  isSystem: true;
  defaultPinned?: boolean;
  updatedAt: string;
}

export interface DatasetFieldDef {
  key: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'currency';
  groupable?: boolean;
}

export const DATASET_ALLOWLIST: Record<
  ReportDatasetType,
  {
    label: string;
    dateField: string;
    valueField?: string;
    fields: DatasetFieldDef[];
  }
> = {
  leads: {
    label: 'Leads',
    dateField: 'createdAt',
    fields: [
      { key: 'leadCode', label: 'Lead Code', type: 'string' },
      { key: 'companyName', label: 'Company', type: 'string' },
      { key: 'source', label: 'Lead Source', type: 'string', groupable: true },
      { key: 'status', label: 'Status', type: 'string', groupable: true },
      { key: 'priority', label: 'Priority', type: 'string', groupable: true },
      { key: 'createdAt', label: 'Created Date', type: 'date' },
    ],
  },
  deals: {
    label: 'Sales Pipeline (Deals)',
    dateField: 'createdAt',
    valueField: 'expectedValuePaise',
    fields: [
      { key: 'dealCode', label: 'Deal Code', type: 'string' },
      { key: 'title', label: 'Deal Title', type: 'string' },
      { key: 'companyName', label: 'Company', type: 'string' },
      { key: 'stage', label: 'Stage', type: 'string', groupable: true },
      { key: 'status', label: 'Status', type: 'string', groupable: true },
      { key: 'ownerName', label: 'Owner', type: 'string', groupable: true },
      { key: 'expectedValuePaise', label: 'Deal Value (INR)', type: 'currency' },
      { key: 'createdAt', label: 'Created Date', type: 'date' },
    ],
  },
  clients: {
    label: 'Clients',
    dateField: 'createdAt',
    fields: [
      { key: 'clientCode', label: 'Client Code', type: 'string' },
      { key: 'companyName', label: 'Company Name', type: 'string' },
      { key: 'industry', label: 'Industry', type: 'string', groupable: true },
      { key: 'status', label: 'Status', type: 'string', groupable: true },
      { key: 'accountOwnerName', label: 'Owner', type: 'string', groupable: true },
      { key: 'createdAt', label: 'Created Date', type: 'date' },
    ],
  },
  projects: {
    label: 'Projects',
    dateField: 'createdAt',
    valueField: 'budgetPaise',
    fields: [
      { key: 'projectCode', label: 'Project Code', type: 'string' },
      { key: 'title', label: 'Project Title', type: 'string' },
      { key: 'projectType', label: 'Type', type: 'string', groupable: true },
      { key: 'status', label: 'Status', type: 'string', groupable: true },
      { key: 'health', label: 'Health', type: 'string', groupable: true },
      { key: 'projectManagerName', label: 'Project Manager', type: 'string', groupable: true },
      { key: 'progressPercentage', label: 'Progress (%)', type: 'number' },
      { key: 'budgetPaise', label: 'Budget (INR)', type: 'currency' },
      { key: 'deadline', label: 'Deadline', type: 'string' },
    ],
  },
  tasks: {
    label: 'Tasks & Follow-ups',
    dateField: 'createdAt',
    fields: [
      { key: 'taskCode', label: 'Task Code', type: 'string' },
      { key: 'title', label: 'Subject', type: 'string' },
      { key: 'taskType', label: 'Task Type', type: 'string', groupable: true },
      { key: 'status', label: 'Status', type: 'string', groupable: true },
      { key: 'priority', label: 'Priority', type: 'string', groupable: true },
      { key: 'assignedToName', label: 'Assignee', type: 'string', groupable: true },
      { key: 'dueDate', label: 'Due Date', type: 'string' },
    ],
  },
  activities: {
    label: 'Activities & Meetings',
    dateField: 'createdAt',
    fields: [
      { key: 'taskCode', label: 'Activity Code', type: 'string' },
      { key: 'title', label: 'Subject', type: 'string' },
      { key: 'taskType', label: 'Activity Type', type: 'string', groupable: true },
      { key: 'status', label: 'Status', type: 'string', groupable: true },
      { key: 'assignedToName', label: 'Owner', type: 'string', groupable: true },
      { key: 'dueDate', label: 'Scheduled Date', type: 'string' },
    ],
  },
  teams: {
    label: 'Team Productivity',
    dateField: 'createdAt',
    fields: [
      { key: 'fullName', label: 'Employee', type: 'string', groupable: true },
      { key: 'department', label: 'Department', type: 'string', groupable: true },
      { key: 'designation', label: 'Designation', type: 'string', groupable: true },
      { key: 'status', label: 'Status', type: 'string', groupable: true },
    ],
  },
};

export const SYSTEM_REPORTS: SystemReportDefinition[] = [
  {
    _id: 'sys-lead-source-analysis',
    reportKey: 'lead-source-analysis',
    name: 'Lead Source Analysis',
    description: 'Performance of leads by source, with conversion and quality metrics.',
    category: 'Lead Insights',
    dataset: 'leads',
    selectedFields: ['leadCode', 'companyName', 'source', 'status', 'priority', 'createdAt'],
    groupBy: 'source',
    metric: 'count',
    visualization: 'bar',
    isSystem: true,
    defaultPinned: true,
    updatedAt: '2026-12-01T10:30:00.000Z',
  },
  {
    _id: 'sys-opportunity-conversion',
    reportKey: 'opportunity-conversion',
    name: 'Opportunity Conversion',
    description: 'Lead to deal conversion across funnel stages and teams.',
    category: 'Sales & Revenue',
    dataset: 'deals',
    selectedFields: ['dealCode', 'title', 'companyName', 'stage', 'status', 'expectedValuePaise'],
    groupBy: 'stage',
    metric: 'count',
    visualization: 'bar',
    isSystem: true,
    defaultPinned: true,
    updatedAt: '2026-12-01T09:15:00.000Z',
  },
  {
    _id: 'sys-sales-team-performance',
    reportKey: 'sales-team-performance',
    name: 'Sales Team Performance',
    description: 'Individual and team-wise sales performance, pipeline value and won deals.',
    category: 'Team Productivity',
    dataset: 'deals',
    selectedFields: ['dealCode', 'title', 'ownerName', 'stage', 'status', 'expectedValuePaise'],
    groupBy: 'ownerName',
    metric: 'sum_value',
    visualization: 'bar',
    isSystem: true,
    defaultPinned: true,
    updatedAt: '2026-11-30T14:45:00.000Z',
  },
  {
    _id: 'sys-project-delivery-status',
    reportKey: 'project-delivery-status',
    name: 'Project Delivery Status',
    description: 'Status of active projects, milestones, timelines and delivery health.',
    category: 'Project Performance',
    dataset: 'projects',
    selectedFields: ['projectCode', 'title', 'status', 'health', 'projectManagerName', 'progressPercentage', 'deadline'],
    groupBy: 'status',
    metric: 'count',
    visualization: 'bar',
    isSystem: true,
    updatedAt: '2026-11-29T11:30:00.000Z',
  },
  {
    _id: 'sys-task-completion-report',
    reportKey: 'task-completion-report',
    name: 'Task Completion Report',
    description: 'Task completion, overdue tasks and productivity across authorized teams.',
    category: 'Task Reports',
    dataset: 'tasks',
    selectedFields: ['taskCode', 'title', 'taskType', 'status', 'priority', 'assignedToName', 'dueDate'],
    groupBy: 'status',
    metric: 'count',
    visualization: 'bar',
    isSystem: true,
    updatedAt: '2026-11-28T11:05:00.000Z',
  },
  {
    _id: 'sys-lead-status-distribution',
    reportKey: 'lead-status-distribution',
    name: 'Lead Status Distribution',
    description: 'Breakdown of leads by qualification and follow-up lifecycle stage.',
    category: 'Lead Insights',
    dataset: 'leads',
    selectedFields: ['leadCode', 'companyName', 'status', 'source', 'priority', 'createdAt'],
    groupBy: 'status',
    metric: 'count',
    visualization: 'pie',
    isSystem: true,
    updatedAt: '2026-11-28T09:00:00.000Z',
  },
  {
    _id: 'sys-activities-calls-summary',
    reportKey: 'activities-calls-summary',
    name: 'Activities & Scheduled Calls',
    description: 'Follow-up calls, meetings, demos and scheduled CRM activities by status.',
    category: 'Activities & Calls',
    dataset: 'activities',
    selectedFields: ['taskCode', 'title', 'taskType', 'status', 'assignedToName', 'dueDate'],
    groupBy: 'taskType',
    metric: 'count',
    visualization: 'bar',
    isSystem: true,
    updatedAt: '2026-11-27T16:20:00.000Z',
  },
  {
    _id: 'sys-client-lifecycle-summary',
    reportKey: 'client-lifecycle-summary',
    name: 'Client Lifecycle & Industry Report',
    description: 'Active clients segmented by industry and account ownership.',
    category: 'Client Reports',
    dataset: 'clients',
    selectedFields: ['clientCode', 'companyName', 'industry', 'status', 'accountOwnerName', 'createdAt'],
    groupBy: 'industry',
    metric: 'count',
    visualization: 'bar',
    isSystem: true,
    updatedAt: '2026-11-27T12:10:00.000Z',
  },
];

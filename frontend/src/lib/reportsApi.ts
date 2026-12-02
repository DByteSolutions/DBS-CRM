import { apiRequest, getApiBaseUrl, resolveCsrfTokenForMutation } from './apiClient';

export interface ReportsFilterState {
  datePreset: string;
  startDate?: string;
  endDate?: string;
  teamId?: string;
  ownerId?: string;
  reportType?: string;
  granularity?: 'daily' | 'weekly' | 'monthly';
}

export interface ReportsOverviewData {
  period: {
    preset: string;
    startStr: string;
    endStr: string;
    timezone: string;
  };
  kpis: {
    totalLeads: { value: number; deltaPct: number | null };
    qualifiedLeads: { value: number; deltaPct: number | null };
    wonDeals: { value: number; deltaPct: number | null };
    revenue: { valuePaise: number; deltaPct: number | null; metricLabel: string };
    activeProjects: { value: number };
    overdueTasks: { value: number };
  };
  leadTrends: Array<{ date: string; leads: number; conversions: number }>;
  salesFunnel: {
    totalDeals: number;
    stages: Array<{ stage: string; count: number; valuePaise: number; percentage: number }>;
  };
  leadSources: Array<{ source: string; count: number; percentage: number }>;
  revenueByMonth: Array<{ month: string; label: string; valuePaise: number }>;
  filterMeta: {
    teams: Array<{ _id: string; name: string }>;
    owners: Array<{ _id: string; fullName: string; designation?: string }>;
  };
}

export interface ReportLibraryItem {
  _id: string;
  reportKey?: string;
  name: string;
  description: string;
  category: string;
  dataset: string;
  selectedFields: string[];
  groupBy?: string;
  metric?: 'count' | 'sum_value' | 'avg_value';
  visualization: 'table' | 'bar' | 'line' | 'pie' | 'kpi';
  visibility?: string;
  isSystem: boolean;
  ownerEmployeeId?: string | null;
  ownerName?: string;
  isPinned: boolean;
  updatedAt: string;
}

export interface ReportRunResult {
  report: ReportLibraryItem;
  period: { startStr: string; endStr: string; timezone: string };
  columns: Array<{ key: string; label: string; type: string }>;
  rows: Array<Record<string, any>>;
  chartData: Array<{ label: string; value: number }>;
  totalRows: number;
}

export interface ReportDashboardItem {
  _id: string;
  name: string;
  description: string;
  isDefault: boolean;
  visibility: string;
  widgets: Array<{
    widgetId: string;
    reportId: string;
    title: string;
    size: 'half' | 'full';
    order: number;
  }>;
}

export interface ReportScheduleItem {
  _id: string;
  reportId: string;
  reportName: string;
  scheduleName: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  deliveryTime: string;
  timezone: string;
  format: 'csv' | 'xlsx';
  startDate: string;
  endDate?: string;
  enabled: boolean;
  lastRunStatus?: string;
}

function buildFilterQs(filters: ReportsFilterState): string {
  const qs = new URLSearchParams();
  if (filters.datePreset) qs.set('datePreset', filters.datePreset);
  if (filters.startDate) qs.set('startDate', filters.startDate);
  if (filters.endDate) qs.set('endDate', filters.endDate);
  if (filters.teamId) qs.set('teamId', filters.teamId);
  if (filters.ownerId) qs.set('ownerId', filters.ownerId);
  if (filters.reportType) qs.set('reportType', filters.reportType);
  if (filters.granularity) qs.set('granularity', filters.granularity);
  return qs.toString();
}

export async function fetchReportsOverview(
  filters: ReportsFilterState
): Promise<ReportsOverviewData> {
  return apiRequest<ReportsOverviewData>(`/reports/overview?${buildFilterQs(filters)}`, {
    method: 'GET',
  });
}

export async function fetchReportSchema(): Promise<{
  datasets: Record<
    string,
    {
      label: string;
      dateField: string;
      valueField?: string;
      fields: Array<{ key: string; label: string; type: string; groupable?: boolean }>;
    }
  >;
}> {
  return apiRequest('/reports/schema', { method: 'GET' });
}

export async function fetchReportsLibrary(params?: {
  category?: string;
  search?: string;
  tab?: 'all' | 'saved' | 'pinned';
}): Promise<{
  reports: ReportLibraryItem[];
  counts: { all: number; saved: number; pinned: number };
}> {
  const qs = new URLSearchParams();
  if (params?.category) qs.set('category', params.category);
  if (params?.search) qs.set('search', params.search);
  if (params?.tab) qs.set('tab', params.tab);
  return apiRequest(`/reports?${qs.toString()}`, { method: 'GET' });
}

export async function createCustomReport(payload: {
  name: string;
  description?: string;
  category: string;
  dataset: string;
  selectedFields: string[];
  groupBy?: string;
  metric?: 'count' | 'sum_value' | 'avg_value';
  visualization?: 'table' | 'bar' | 'line' | 'pie' | 'kpi';
  visibility?: 'private' | 'team' | 'organization';
}) {
  return apiRequest<{ report: ReportLibraryItem }>('/reports', {
    method: 'POST',
    body: payload,
  });
}

export async function deleteCustomReport(reportId: string) {
  return apiRequest<{ deleted: boolean }>(`/reports/${reportId}`, { method: 'DELETE' });
}

export async function togglePinReport(reportId: string, pin: boolean) {
  return apiRequest<{ reportId: string; pinned: boolean }>(`/reports/${reportId}/pin`, {
    method: pin ? 'POST' : 'DELETE',
  });
}

export async function runReportById(
  reportId: string,
  filters: ReportsFilterState
): Promise<ReportRunResult> {
  return apiRequest<ReportRunResult>(`/reports/${reportId}/run`, {
    method: 'POST',
    body: filters,
  });
}

export async function downloadReportCsv(reportId: string, filters: ReportsFilterState) {
  const csrfToken = await resolveCsrfTokenForMutation();

  const res = await fetch(`${getApiBaseUrl()}/reports/${reportId}/export`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(filters),
  });
  if (!res.ok) {
    throw new Error('Failed to export report');
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : `report-${reportId}.csv`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchDashboards(): Promise<{ dashboards: ReportDashboardItem[] }> {
  return apiRequest('/reports/dashboards', { method: 'GET' });
}

export async function createDashboard(payload: { name: string; description?: string }) {
  return apiRequest<{ dashboard: ReportDashboardItem }>('/reports/dashboards', {
    method: 'POST',
    body: payload,
  });
}

export async function deleteDashboard(dashboardId: string) {
  return apiRequest<{ deleted: boolean }>(`/reports/dashboards/${dashboardId}`, {
    method: 'DELETE',
  });
}

export async function fetchSchedules(): Promise<{ schedules: ReportScheduleItem[] }> {
  return apiRequest('/reports/schedules', { method: 'GET' });
}

export async function createReportSchedule(
  reportId: string,
  payload: {
    scheduleName: string;
    frequency: 'daily' | 'weekly' | 'monthly';
    deliveryTime: string;
    format?: 'csv' | 'xlsx';
    startDate: string;
    endDate?: string;
  }
) {
  return apiRequest<{ schedule: ReportScheduleItem }>(`/reports/${reportId}/schedules`, {
    method: 'POST',
    body: payload,
  });
}

export async function toggleReportSchedule(scheduleId: string, enabled: boolean) {
  return apiRequest<{ schedule: ReportScheduleItem }>(`/reports/schedules/${scheduleId}`, {
    method: 'PATCH',
    body: { enabled },
  });
}

export async function deleteReportSchedule(scheduleId: string) {
  return apiRequest<{ deleted: boolean }>(`/reports/schedules/${scheduleId}`, {
    method: 'DELETE',
  });
}

export function formatInrCompact(paise: number): string {
  const rupees = paise / 100;
  if (rupees >= 10000000) return `₹${(rupees / 10000000).toFixed(1)}Cr`;
  if (rupees >= 100000) return `₹${(rupees / 100000).toFixed(1)}L`;
  if (rupees >= 1000) return `₹${(rupees / 1000).toFixed(1)}K`;
  return `₹${Math.round(rupees).toLocaleString('en-IN')}`;
}

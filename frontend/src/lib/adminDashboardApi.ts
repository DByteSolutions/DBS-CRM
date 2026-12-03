import { apiRequest } from './apiClient';

export type AdminRangeOption = 'today' | '7d' | '30d' | 'this_month' | '90d' | 'custom';

export interface SuperAdminDashboardResponse {
  dateRange: {
    range: AdminRangeOption;
    startIso: string;
    endIso: string;
    todayIso: string;
  };
  kpis: {
    totalLeads: { value: number; inPeriod: number; deltaPct: number | null };
    totalCustomers: { value: number; inPeriod: number; deltaPct: number | null };
    openDeals: { valuePaise: number; count: number; deltaPct: number | null };
    activeProjects: { value: number; inPeriod: number; deltaPct: number | null };
    totalEmployees: { value: number; newJoinees: number; deltaPct: number | null };
  };
  salesFunnel: Array<{
    stage: string;
    count: number;
    percentage: number;
    href: string;
  }>;
  dealValueTrend: {
    metric: 'won_deals' | 'open_pipeline';
    points: Array<{ date: string; valuePaise: number; count: number }>;
  };
  teamPerformance: Array<{
    ownerId: string;
    ownerName: string;
    initials: string;
    wonValuePaise: number;
    dealCount: number;
  }>;
  projectStatus: {
    totalProjects: number;
    breakdown: Array<{ label: string; count: number; percentage: number }>;
  };
  employeeOverview: {
    activeEmployees: number;
    onLeave: number;
    attendanceTodayPct: number | null;
    attendanceTodayMarked: number;
    newJoinees: number;
  };
  recentActivities: Array<{
    id: string;
    title: string;
    targetResource: string;
    createdAt: string;
  }>;
  upcomingTasks: Array<{
    id: string;
    title: string;
    dueDate: string | null;
    priority: string;
    status: string;
    projectName: string;
    isOverdue: boolean;
  }>;
  systemHealth: {
    overall: string;
    checkedAt: string;
    components: Array<{
      name: string;
      status: 'Operational' | 'Degraded' | 'Unavailable' | 'Configured (Unverified)' | 'Not Configured';
    }>;
  };
}

export async function fetchSuperAdminOverview(params: {
  range?: AdminRangeOption;
  from?: string;
  to?: string;
  trendMetric?: 'won_deals' | 'open_pipeline';
}): Promise<SuperAdminDashboardResponse> {
  const qs = new URLSearchParams();
  if (params.range) qs.set('range', params.range);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.trendMetric) qs.set('trendMetric', params.trendMetric);
  const query = qs.toString();
  return apiRequest<SuperAdminDashboardResponse>(
    `/dashboard/admin-overview${query ? `?${query}` : ''}`,
    { method: 'GET' }
  );
}

export function formatInrCompactFromPaise(paise: number): string {
  const inr = Math.round(paise / 100);
  if (inr >= 10_000_000) {
    return `₹${(inr / 10_000_000).toFixed(2)} Cr`;
  }
  if (inr >= 100_000) {
    return `₹${(inr / 100_000).toFixed(2)} L`;
  }
  return `₹${inr.toLocaleString('en-IN')}`;
}

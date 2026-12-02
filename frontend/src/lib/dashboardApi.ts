import { apiRequest } from './apiClient';

export interface WorkspaceWidgetDef {
  id: string;
  title: string;
  module: string;
  route: string;
}

export interface WorkspaceDashboardData {
  tab: 'my' | 'team';
  canViewTeamOverview: boolean;
  period: {
    preset: string;
    startStr: string;
    endStr: string;
    timezone: string;
  };
  permissions: {
    leads: { view: boolean; create: boolean };
    deals: { view: boolean; create: boolean };
    tasks: { view: boolean; create: boolean; edit: boolean };
    projects: { view: boolean };
    calendar: { view: boolean };
    financials: { view: boolean };
  };
  eligibleWidgets: WorkspaceWidgetDef[];
  enabledWidgetIds: string[];
  kpis: {
    totalLeads: { value: number; deltaPct: number | null } | null;
    myOpenLeads: { value: number } | null;
    activeOpportunities: { value: number; deltaPct: number | null } | null;
    wonDeals: { value: number; deltaPct: number | null } | null;
    tasksDueToday: { value: number } | null;
    overdueFollowUps: { value: number } | null;
    activeProjects: { value: number } | null;
  };
  leadTrends: Array<{ date: string; leads: number; conversions: number }> | null;
  salesPipeline: {
    totalDeals: number;
    stages: Array<{ stage: string; count: number; percentage: number }>;
  } | null;
  myTasks: Array<{
    _id: string;
    taskCode: string;
    title: string;
    dueDate: string;
    dueTime: string;
    priority: string;
    status: string;
    isOverdue: boolean;
    relatedLabel: string;
  }> | null;
  todaysSchedule: Array<{
    id: string;
    title: string;
    time: string;
    type: string;
    status: string;
    href: string;
  }> | null;
  alerts: Array<{
    id: string;
    severity: 'danger' | 'warning' | 'info' | 'success';
    title: string;
    subtitle: string;
    href: string;
  }>;
  projects: Array<{
    _id: string;
    projectCode: string;
    title: string;
    clientName: string;
    progressPercentage: number;
    status: string;
    health: string;
  }> | null;
  recentActivity: Array<{
    id: string;
    type: string;
    title: string;
    subtitle: string;
    timestamp: string;
    href: string;
  }>;
  teamPerformance: Array<{
    employeeId: string;
    name: string;
    wonDeals: number;
    revenuePaise: number | null;
    conversionPct: number;
  }> | null;
}

export interface WorkspacePreferencesData {
  eligibleWidgets: WorkspaceWidgetDef[];
  enabledWidgetIds: string[];
  widgetOrder: string[];
  defaultTab: 'my' | 'team';
}

export async function fetchWorkspaceDashboard(params: {
  tab: 'my' | 'team';
  datePreset: string;
  granularity?: 'daily' | 'weekly' | 'monthly';
}): Promise<WorkspaceDashboardData> {
  const qs = new URLSearchParams();
  qs.set('tab', params.tab);
  qs.set('datePreset', params.datePreset);
  if (params.granularity) qs.set('granularity', params.granularity);
  return apiRequest<WorkspaceDashboardData>(`/dashboard/workspace?${qs.toString()}`, {
    method: 'GET',
  });
}

export async function fetchWorkspacePreferences(): Promise<WorkspacePreferencesData> {
  return apiRequest<WorkspacePreferencesData>('/dashboard/preferences', { method: 'GET' });
}

export async function updateWorkspacePreferences(payload: {
  enabledWidgetIds?: string[];
  widgetOrder?: string[];
  defaultTab?: 'my' | 'team';
  reset?: boolean;
}): Promise<WorkspacePreferencesData> {
  return apiRequest<WorkspacePreferencesData>('/dashboard/preferences', {
    method: 'PATCH',
    body: payload,
  });
}

/**
 * Dream Byte Solutions — CRM Reports & Analytics Types
 * Phase 2 — Step 2.11 Complete Reports & Analytics Frontend UI
 */

export type ReportCategory =
  | 'overview'
  | 'leads'
  | 'data_collection'
  | 'sales'
  | 'clients'
  | 'projects'
  | 'tasks'
  | 'team';

export const REPORT_CATEGORIES: readonly { id: ReportCategory; label: string; icon: string }[] = [
  { id: 'overview', label: 'Business Overview', icon: 'LayoutDashboard' },
  { id: 'leads', label: 'Lead Management', icon: 'UserCheck' },
  { id: 'data_collection', label: 'Data Collection', icon: 'Database' },
  { id: 'sales', label: 'Sales Pipeline', icon: 'TrendingUp' },
  { id: 'clients', label: 'Client Accounts', icon: 'Briefcase' },
  { id: 'projects', label: 'Project Delivery', icon: 'FolderKanban' },
  { id: 'tasks', label: 'Tasks & Follow-ups', icon: 'CheckSquare' },
  { id: 'team', label: 'Team Activity', icon: 'Users' },
] as const;

export type ReportPeriod =
  | 'today'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'this_month'
  | 'this_quarter'
  | 'custom';

export const REPORT_PERIODS: readonly { id: ReportPeriod; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'last_7_days', label: 'Last 7 Days' },
  { id: 'last_30_days', label: 'Last 30 Days' },
  { id: 'last_90_days', label: 'Last 90 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'this_quarter', label: 'This Quarter' },
  { id: 'custom', label: 'Custom Range' },
] as const;

export interface DateRange {
  startDate: string; // YYYY-MM-DD in Asia/Kolkata
  endDate: string; // YYYY-MM-DD in Asia/Kolkata
  label: string;
}

export interface ReportFilterState {
  category: ReportCategory;
  period: ReportPeriod;
  customStartDate?: string;
  customEndDate?: string;
  teamId?: string;
  employeeId?: string;
  statusFilter?: string;
}

// KPI Card Data
export interface ReportKpiCard {
  id: string;
  title: string;
  value: string | number;
  subtitle?: string;
  badge?: {
    text: string;
    variant: 'positive' | 'negative' | 'neutral' | 'warning' | 'info';
  };
  tooltip?: string;
  sourceContext: string;
  href?: string;
}

// Chart dataset structures
export interface ChartDataPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  color?: string;
  formattedValue?: string;
  percentage?: number;
}

export interface StageFunnelPoint {
  stage: string;
  count: number;
  totalValueINR: number;
  probability: number;
  weightedValueINR: number;
}

// 1. Business Overview Metrics
export interface BusinessOverviewMetrics {
  totalLeads: number;
  leadsCreatedInPeriod: number;
  totalActiveDeals: number;
  activePipelineValueINR: number;
  weightedPipelineValueINR: number;
  wonDealValueINR: number;
  wonDealsCount: number;
  activeProjects: number;
  completedProjects: number;
  pendingTasks: number;
  overdueTasks: number;
  activeClients: number;
  dealsByStage: ChartDataPoint[];
  projectsByStatus: ChartDataPoint[];
  leadsByStatus: ChartDataPoint[];
}

// 2. Lead Analytics Metrics
export interface LeadAnalyticsMetrics {
  totalLeads: number;
  leadsCreatedInPeriod: number;
  interestedLeads: number;
  followupsDue: number;
  overdueFollowups: number;
  wonLeads: number;
  lostLeads: number;
  leadsByStatus: ChartDataPoint[];
  leadsBySource: ChartDataPoint[];
  leadsByPriority: ChartDataPoint[];
  leadsByEmployee: ChartDataPoint[];
  recentLeadIntake: ChartDataPoint[];
}

// 3. Data Collection Metrics
export interface DataCollectionMetrics {
  totalProspects: number;
  collectedInPeriod: number;
  pendingVerification: number;
  verifiedProspects: number;
  convertedProspects: number;
  duplicateReviewCount: number;
  rejectedProspects: number;
  conversionRatePercentage: number | null; // null if eligible == 0
  prospectsByStatus: ChartDataPoint[];
  prospectsByIndustry: ChartDataPoint[];
  prospectsBySource: ChartDataPoint[];
}

// 4. Sales Pipeline Metrics
export interface SalesPipelineMetrics {
  totalDeals: number;
  activeDeals: number;
  dealsInQualification: number;
  dealsInProposal: number;
  dealsInNegotiation: number;
  wonDeals: number;
  lostDeals: number;
  activePipelineValueINR: number;
  weightedPipelineEstimateINR: number;
  wonDealValueINR: number;
  winRatePercentage: number | null; // Won / (Won + Lost) * 100, null if denominator is 0
  dealsByStage: StageFunnelPoint[];
  wonVsLostComparison: ChartDataPoint[];
  dealsByOwner: ChartDataPoint[];
}

// 5. Client Analytics Metrics
export interface ClientAnalyticsMetrics {
  totalClients: number;
  activeClients: number;
  onboardingClients: number;
  onHoldClients: number;
  inactiveClients: number;
  archivedClients: number;
  clientsNeedingAttention: number;
  newClientsInPeriod: number;
  clientsByStatus: ChartDataPoint[];
  clientsByServiceCategory: ChartDataPoint[];
  clientsByAccountManager: ChartDataPoint[];
}

// 6. Project Analytics Metrics
export interface ProjectAnalyticsMetrics {
  totalProjects: number;
  plannedProjects: number;
  activeProjects: number;
  inReviewProjects: number;
  completedProjects: number;
  cancelledProjects: number;
  overdueProjects: number;
  projectsNeedingAttention: number;
  projectsByStatus: ChartDataPoint[];
  projectsByHealth: ChartDataPoint[];
  projectsByCategory: ChartDataPoint[];
  milestoneCompletionSummary: {
    totalMilestones: number;
    completedMilestones: number;
    pendingMilestones: number;
    inProgressMilestones: number;
    completionPercentage: number;
  };
}

// 7. Task Analytics Metrics
export interface TaskAnalyticsMetrics {
  totalTasks: number;
  todoTasks: number;
  inProgressTasks: number;
  inReviewTasks: number;
  completedTasks: number;
  cancelledTasks: number;
  overdueTasks: number;
  tasksDueToday: number;
  completionRatePercentage: number; // Completed / (Total - Cancelled) * 100
  tasksByStatus: ChartDataPoint[];
  tasksByPriority: ChartDataPoint[];
  tasksByCategory: ChartDataPoint[];
  followupsBySourceModule: ChartDataPoint[];
}

// 8. Team Activity Metrics
export interface EmployeeActivityRow {
  employeeId: string;
  fullName: string;
  designation: string;
  department: string;
  assignedLeads: number;
  collectedProspects: number;
  assignedDeals: number;
  managedClients: number;
  assignedTasks: number;
  completedTasks: number;
  pendingTasks: number;
}

export interface TeamActivityMetrics {
  totalEmployees: number;
  activeEmployees: number;
  departmentsCount: number;
  teamsCount: number;
  employeeActivityRows: EmployeeActivityRow[];
  activityByDepartment: ChartDataPoint[];
}

/**
 * Dream Byte Solutions — Super Admin Governance & Dashboard Types
 * Phase 2 — Step 2.12 Complete Super Admin Dashboard Frontend UI
 */

export interface AdminAttentionItem {
  id: string;
  category:
    | 'task_overdue'
    | 'project_overdue'
    | 'project_attention'
    | 'prospect_verification'
    | 'prospect_duplicate'
    | 'lead_followup_overdue'
    | 'deal_followup_overdue'
    | 'client_attention';
  title: string;
  count: number;
  description: string;
  urgency: 'high' | 'warning' | 'info';
  module: string;
  href: string;
  actionLabel: string;
}

export interface AdminKpiSummary {
  totalEmployees: number;
  activeEmployees: number;
  totalLeads: number;
  interestedLeads: number;
  totalProspects: number;
  pendingProspectVerifications: number;
  activeDeals: number;
  activePipelineValueINR: number;
  wonDeals: number;
  wonDealValueINR: number;
  activeClients: number;
  clientsNeedingAttention: number;
  activeProjects: number;
  completedProjects: number;
  overdueProjects: number;
  pendingTasks: number;
  overdueTasks: number;
  tasksDueToday: number;
}

export interface AdminActivityItem {
  id: string;
  action: string;
  actorName: string;
  module: 'Leads' | 'Deals' | 'Projects' | 'Clients' | 'Tasks';
  timestamp: string; // Formatted IST
  targetName: string;
  href: string;
}

export interface AdminEmployeeWorkloadRow {
  employeeId: string;
  fullName: string;
  department: string;
  designation: string;
  assignedLeads: number;
  assignedDeals: number;
  activeTasks: number;
  overdueTasks: number;
}

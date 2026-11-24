/**
 * Dream Byte Solutions — CRM Reports & Analytics Selector Layer
 * Phase 2 — Step 2.11 Complete Reports & Analytics Frontend UI
 *
 * Pure, read-only calculation functions consuming existing CRM contexts.
 * All financial values computed in Indian Rupees (INR) with formatINR utilities.
 */

import {
  DateRange,
  BusinessOverviewMetrics,
  LeadAnalyticsMetrics,
  DataCollectionMetrics,
  SalesPipelineMetrics,
  ClientAnalyticsMetrics,
  ProjectAnalyticsMetrics,
  TaskAnalyticsMetrics,
  TeamActivityMetrics,
  ChartDataPoint,
  StageFunnelPoint,
  EmployeeActivityRow,
} from '@/types/reports';
import { Lead } from '@/types/leads';
import { Prospect } from '@/types/prospects';
import { Deal, ACTIVE_DEAL_STAGES, DEFAULT_STAGE_PROBABILITIES } from '@/types/deals';
import { Client } from '@/types/clients';
import { Project } from '@/types/projects';
import { Task } from '@/types/tasks';
import { Employee, Team } from '@/types/team';
import { UserRole } from '@dream-byte/shared';
import { isDateInRange, getNowInIST, formatDateToYMD } from './reportDateUtils';

// -------------------------------------------------------------
// 1. Business Overview Metrics Selector
// -------------------------------------------------------------
export function deriveOverviewMetrics(
  leads: Lead[],
  deals: Deal[],
  projects: Project[],
  tasks: Task[],
  clients: Client[],
  dateRange: DateRange,
  role: UserRole,
  currentActorId: string
): BusinessOverviewMetrics {
  const filteredLeads =
    role === 'EMPLOYEE'
      ? leads.filter((l) => l.assignedTo?.id === currentActorId)
      : leads;

  const filteredDeals =
    role === 'EMPLOYEE'
      ? deals.filter((d) => d.salesOwner?.id === currentActorId)
      : deals;

  const filteredProjects =
    role === 'EMPLOYEE'
      ? projects.filter(
          (p) =>
            p.projectManagerId === currentActorId ||
            p.members?.some((m) => m.employeeId === currentActorId)
        )
      : projects;

  const filteredTasks =
    role === 'EMPLOYEE'
      ? tasks.filter((t) => t.assignedEmployeeId === currentActorId)
      : tasks;

  const filteredClients =
    role === 'EMPLOYEE'
      ? clients.filter((c) => c.accountManager?.id === currentActorId)
      : clients;

  const todayStr = formatDateToYMD(getNowInIST());

  // Leads
  const totalLeads = filteredLeads.length;
  const leadsCreatedInPeriod = filteredLeads.filter((l) =>
    isDateInRange(l.createdAt, dateRange)
  ).length;

  // Deals
  const activeDeals = filteredDeals.filter((d) =>
    (ACTIVE_DEAL_STAGES as readonly string[]).includes(d.stage)
  );
  const totalActiveDeals = activeDeals.length;
  const activePipelineValueINR = activeDeals.reduce((sum, d) => sum + (d.dealValueRupees || 0), 0);
  const weightedPipelineValueINR = activeDeals.reduce(
    (sum, d) =>
      sum +
      (d.dealValueRupees || 0) *
        ((d.probabilityPercent ?? DEFAULT_STAGE_PROBABILITIES[d.stage]) / 100),
    0
  );

  const wonDeals = filteredDeals.filter((d) => d.stage === 'Won');
  const wonDealValueINR = wonDeals.reduce((sum, d) => sum + (d.dealValueRupees || 0), 0);

  // Projects
  const activeProjects = filteredProjects.filter((p) => p.status === 'Active').length;
  const completedProjects = filteredProjects.filter((p) => p.status === 'Completed').length;

  // Tasks (Cancelled and Completed tasks are NEVER overdue)
  const pendingTasks = filteredTasks.filter((t) =>
    ['To Do', 'In Progress', 'In Review'].includes(t.status)
  ).length;
  const overdueTasks = filteredTasks.filter(
    (t) =>
      !['Completed', 'Cancelled'].includes(t.status) &&
      t.dueDate &&
      t.dueDate.slice(0, 10) < todayStr
  ).length;

  // Clients
  const activeClients = filteredClients.filter((c) => c.status === 'Active').length;

  // Groupings
  const dealsByStageMap: Record<string, number> = {};
  for (const d of filteredDeals) {
    dealsByStageMap[d.stage] = (dealsByStageMap[d.stage] || 0) + 1;
  }
  const dealsByStage: ChartDataPoint[] = Object.entries(dealsByStageMap).map(([label, value]) => ({
    label,
    value,
  }));

  const projectsByStatusMap: Record<string, number> = {};
  for (const p of filteredProjects) {
    projectsByStatusMap[p.status] = (projectsByStatusMap[p.status] || 0) + 1;
  }
  const projectsByStatus: ChartDataPoint[] = Object.entries(projectsByStatusMap).map(([label, value]) => ({
    label,
    value,
  }));

  const leadsByStatusMap: Record<string, number> = {};
  for (const l of filteredLeads) {
    leadsByStatusMap[l.status] = (leadsByStatusMap[l.status] || 0) + 1;
  }
  const leadsByStatus: ChartDataPoint[] = Object.entries(leadsByStatusMap).map(([label, value]) => ({
    label,
    value,
  }));

  return {
    totalLeads,
    leadsCreatedInPeriod,
    totalActiveDeals,
    activePipelineValueINR,
    weightedPipelineValueINR,
    wonDealValueINR,
    wonDealsCount: wonDeals.length,
    activeProjects,
    completedProjects,
    pendingTasks,
    overdueTasks,
    activeClients,
    dealsByStage,
    projectsByStatus,
    leadsByStatus,
  };
}

// -------------------------------------------------------------
// 2. Lead Analytics Metrics Selector
// -------------------------------------------------------------
export function deriveLeadMetrics(
  leads: Lead[],
  dateRange: DateRange,
  role: UserRole,
  currentActorId: string
): LeadAnalyticsMetrics {
  const filtered =
    role === 'EMPLOYEE'
      ? leads.filter((l) => l.assignedTo?.id === currentActorId)
      : leads;

  const todayStr = formatDateToYMD(getNowInIST());

  const totalLeads = filtered.length;
  const leadsCreatedInPeriod = filtered.filter((l) =>
    isDateInRange(l.createdAt, dateRange)
  ).length;

  const interestedLeads = filtered.filter((l) => l.status === 'Interested').length;
  const followupsDue = filtered.filter(
    (l) => l.nextFollowUpDate && l.nextFollowUpDate.slice(0, 10) >= todayStr
  ).length;
  const overdueFollowups = filtered.filter(
    (l) =>
      l.nextFollowUpDate &&
      l.nextFollowUpDate.slice(0, 10) < todayStr &&
      !['Won', 'Lost'].includes(l.status)
  ).length;

  const wonLeads = filtered.filter((l) => l.status === 'Won').length;
  const lostLeads = filtered.filter((l) => l.status === 'Lost').length;

  // Status breakdown
  const statusMap: Record<string, number> = {};
  for (const l of filtered) {
    statusMap[l.status] = (statusMap[l.status] || 0) + 1;
  }
  const leadsByStatus = Object.entries(statusMap).map(([label, value]) => ({
    label,
    value,
    percentage: totalLeads > 0 ? Math.round((value / totalLeads) * 100) : 0,
  }));

  // Source breakdown
  const sourceMap: Record<string, number> = {};
  for (const l of filtered) {
    const src = l.source || 'Direct';
    sourceMap[src] = (sourceMap[src] || 0) + 1;
  }
  const leadsBySource = Object.entries(sourceMap).map(([label, value]) => ({
    label,
    value,
    percentage: totalLeads > 0 ? Math.round((value / totalLeads) * 100) : 0,
  }));

  // Priority breakdown
  const priorityMap: Record<string, number> = {};
  for (const l of filtered) {
    priorityMap[l.priority] = (priorityMap[l.priority] || 0) + 1;
  }
  const leadsByPriority = Object.entries(priorityMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Employee distribution
  const empMap: Record<string, number> = {};
  for (const l of filtered) {
    const name = l.assignedTo?.name || 'Unassigned';
    empMap[name] = (empMap[name] || 0) + 1;
  }
  const leadsByEmployee = Object.entries(empMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Recent Intake
  const intakeMap: Record<string, number> = {};
  for (const l of filtered) {
    if (isDateInRange(l.createdAt, dateRange)) {
      const day = l.createdAt ? l.createdAt.slice(0, 10) : 'Unknown';
      intakeMap[day] = (intakeMap[day] || 0) + 1;
    }
  }
  const recentLeadIntake = Object.entries(intakeMap)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([label, value]) => ({ label, value }));

  return {
    totalLeads,
    leadsCreatedInPeriod,
    interestedLeads,
    followupsDue,
    overdueFollowups,
    wonLeads,
    lostLeads,
    leadsByStatus,
    leadsBySource,
    leadsByPriority,
    leadsByEmployee,
    recentLeadIntake,
  };
}

// -------------------------------------------------------------
// 3. Data Collection Metrics Selector
// -------------------------------------------------------------
export function deriveProspectMetrics(
  prospects: Prospect[],
  dateRange: DateRange,
  role: UserRole,
  currentActorId: string
): DataCollectionMetrics {
  const filtered =
    role === 'EMPLOYEE'
      ? prospects.filter(
          (p) => p.assignedTo?.id === currentActorId || p.collectedBy?.id === currentActorId
        )
      : prospects;

  const totalProspects = filtered.length;
  const collectedInPeriod = filtered.filter((p) =>
    isDateInRange(p.collectionDate, dateRange)
  ).length;

  const pendingVerification = filtered.filter((p) =>
    ['Collected', 'Under Review'].includes(p.verificationStatus)
  ).length;
  const verifiedProspects = filtered.filter((p) => p.verificationStatus === 'Verified').length;
  const convertedProspects = filtered.filter(
    (p) => p.verificationStatus === 'Converted to Lead'
  ).length;
  const duplicateReviewCount = filtered.filter(
    (p) => p.verificationStatus === 'Potential Duplicate'
  ).length;
  const rejectedProspects = filtered.filter((p) => p.verificationStatus === 'Rejected').length;

  // Formula: Converted / Eligible Distinct Prospects * 100
  // Eligible = total distinct prospects excluding potential duplicates
  const eligibleProspects = totalProspects - duplicateReviewCount;
  const conversionRatePercentage =
    eligibleProspects > 0 ? Math.round((convertedProspects / eligibleProspects) * 100) : null;

  // Status breakdown
  const statusMap: Record<string, number> = {};
  for (const p of filtered) {
    statusMap[p.verificationStatus] = (statusMap[p.verificationStatus] || 0) + 1;
  }
  const prospectsByStatus = Object.entries(statusMap).map(([label, value]) => ({
    label,
    value,
    percentage: totalProspects > 0 ? Math.round((value / totalProspects) * 100) : 0,
  }));

  // Industry breakdown
  const indMap: Record<string, number> = {};
  for (const p of filtered) {
    const ind = p.industry || 'Other';
    indMap[ind] = (indMap[ind] || 0) + 1;
  }
  const prospectsByIndustry = Object.entries(indMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Source breakdown
  const srcMap: Record<string, number> = {};
  for (const p of filtered) {
    const src = p.source || 'Field Research';
    srcMap[src] = (srcMap[src] || 0) + 1;
  }
  const prospectsBySource = Object.entries(srcMap).map(([label, value]) => ({
    label,
    value,
  }));

  return {
    totalProspects,
    collectedInPeriod,
    pendingVerification,
    verifiedProspects,
    convertedProspects,
    duplicateReviewCount,
    rejectedProspects,
    conversionRatePercentage,
    prospectsByStatus,
    prospectsByIndustry,
    prospectsBySource,
  };
}

// -------------------------------------------------------------
// 4. Sales Pipeline Metrics Selector
// -------------------------------------------------------------
export function deriveSalesMetrics(
  deals: Deal[],
  dateRange: DateRange,
  role: UserRole,
  currentActorId: string
): SalesPipelineMetrics {
  const filtered =
    role === 'EMPLOYEE'
      ? deals.filter((d) => d.salesOwner?.id === currentActorId)
      : deals;

  const totalDeals = filtered.length;
  const activeDealsList = filtered.filter((d) =>
    (ACTIVE_DEAL_STAGES as readonly string[]).includes(d.stage)
  );
  const activeDeals = activeDealsList.length;

  const dealsInQualification = filtered.filter((d) => d.stage === 'Qualification').length;
  const dealsInProposal = filtered.filter((d) => d.stage === 'Proposal').length;
  const dealsInNegotiation = filtered.filter((d) => d.stage === 'Negotiation').length;
  const wonDealsList = filtered.filter((d) => d.stage === 'Won');
  const wonDeals = wonDealsList.length;
  const lostDealsList = filtered.filter((d) => d.stage === 'Lost');
  const lostDeals = lostDealsList.length;

  const activePipelineValueINR = activeDealsList.reduce((sum, d) => sum + (d.dealValueRupees || 0), 0);
  const weightedPipelineEstimateINR = activeDealsList.reduce((sum, d) => {
    const prob = d.probabilityPercent ?? DEFAULT_STAGE_PROBABILITIES[d.stage] ?? 0;
    return sum + (d.dealValueRupees || 0) * (prob / 100);
  }, 0);
  const wonDealValueINR = wonDealsList.reduce((sum, d) => sum + (d.dealValueRupees || 0), 0);

  // Win rate formula: Won / (Won + Lost) * 100 (null if closed == 0)
  const closedCount = wonDeals + lostDeals;
  const winRatePercentage = closedCount > 0 ? Math.round((wonDeals / closedCount) * 100) : null;

  // Stages Funnel points
  const STAGE_ORDER: ('Qualification' | 'Discovery' | 'Proposal' | 'Negotiation' | 'Won' | 'Lost')[] = [
    'Qualification',
    'Discovery',
    'Proposal',
    'Negotiation',
    'Won',
    'Lost',
  ];

  const dealsByStage: StageFunnelPoint[] = STAGE_ORDER.map((stage) => {
    const stageDeals = filtered.filter((d) => d.stage === stage);
    const count = stageDeals.length;
    const totalValueINR = stageDeals.reduce((sum, d) => sum + (d.dealValueRupees || 0), 0);
    const probability = DEFAULT_STAGE_PROBABILITIES[stage];
    const weightedValueINR = (totalValueINR * probability) / 100;
    return {
      stage,
      count,
      totalValueINR,
      probability,
      weightedValueINR,
    };
  });

  const wonVsLostComparison: ChartDataPoint[] = [
    { label: 'Won Deals', value: wonDeals, color: '#10B981' },
    { label: 'Lost Deals', value: lostDeals, color: '#EF4444' },
  ];

  // Deals by Owner
  const ownerMap: Record<string, { count: number; value: number }> = {};
  for (const d of filtered) {
    const owner = d.salesOwner?.name || 'Unassigned';
    if (!ownerMap[owner]) ownerMap[owner] = { count: 0, value: 0 };
    ownerMap[owner].count += 1;
    ownerMap[owner].value += d.dealValueRupees || 0;
  }
  const dealsByOwner: ChartDataPoint[] = Object.entries(ownerMap).map(([label, data]) => ({
    label,
    value: data.count,
    secondaryValue: data.value,
  }));

  return {
    totalDeals,
    activeDeals,
    dealsInQualification,
    dealsInProposal,
    dealsInNegotiation,
    wonDeals,
    lostDeals,
    activePipelineValueINR,
    weightedPipelineEstimateINR,
    wonDealValueINR,
    winRatePercentage,
    dealsByStage,
    wonVsLostComparison,
    dealsByOwner,
  };
}

// -------------------------------------------------------------
// 5. Client Analytics Metrics Selector
// -------------------------------------------------------------
export function deriveClientMetrics(
  clients: Client[],
  dateRange: DateRange,
  role: UserRole,
  currentActorId: string
): ClientAnalyticsMetrics {
  const filtered =
    role === 'EMPLOYEE'
      ? clients.filter((c) => c.accountManager?.id === currentActorId)
      : clients;

  const totalClients = filtered.length;
  const activeClients = filtered.filter((c) => c.status === 'Active').length;
  const onboardingClients = filtered.filter((c) => c.status === 'Onboarding').length;
  const onHoldClients = filtered.filter((c) => c.status === 'On Hold').length;
  const inactiveClients = filtered.filter((c) => c.status === 'Inactive').length;
  const archivedClients = filtered.filter((c) => c.status === 'Archived').length;

  const clientsNeedingAttention = filtered.filter(
    (c) => c.needsAttention || c.status === 'On Hold'
  ).length;

  const newClientsInPeriod = filtered.filter((c) =>
    isDateInRange(c.createdAt, dateRange)
  ).length;

  // Status breakdown
  const statusMap: Record<string, number> = {};
  for (const c of filtered) {
    statusMap[c.status] = (statusMap[c.status] || 0) + 1;
  }
  const clientsByStatus = Object.entries(statusMap).map(([label, value]) => ({
    label,
    value,
    percentage: totalClients > 0 ? Math.round((value / totalClients) * 100) : 0,
  }));

  // Service category breakdown
  const catMap: Record<string, number> = {};
  for (const c of filtered) {
    const cat = c.serviceCategory || 'IT Consulting';
    catMap[cat] = (catMap[cat] || 0) + 1;
  }
  const clientsByServiceCategory = Object.entries(catMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Account manager breakdown
  const amMap: Record<string, number> = {};
  for (const c of filtered) {
    const am = c.accountManager?.name || 'Unassigned';
    amMap[am] = (amMap[am] || 0) + 1;
  }
  const clientsByAccountManager = Object.entries(amMap).map(([label, value]) => ({
    label,
    value,
  }));

  return {
    totalClients,
    activeClients,
    onboardingClients,
    onHoldClients,
    inactiveClients,
    archivedClients,
    clientsNeedingAttention,
    newClientsInPeriod,
    clientsByStatus,
    clientsByServiceCategory,
    clientsByAccountManager,
  };
}

// -------------------------------------------------------------
// 6. Project Analytics Metrics Selector
// -------------------------------------------------------------
export function deriveProjectMetrics(
  projects: Project[],
  dateRange: DateRange,
  role: UserRole,
  currentActorId: string
): ProjectAnalyticsMetrics {
  const filtered =
    role === 'EMPLOYEE'
      ? projects.filter(
          (p) =>
            p.projectManagerId === currentActorId ||
            p.members?.some((m) => m.employeeId === currentActorId)
        )
      : projects;

  const todayStr = formatDateToYMD(getNowInIST());

  const totalProjects = filtered.length;
  const plannedProjects = filtered.filter((p) => p.status === 'Planned').length;
  const activeProjects = filtered.filter((p) => p.status === 'Active').length;
  const inReviewProjects = filtered.filter((p) => p.status === 'Review').length;
  const completedProjects = filtered.filter((p) => p.status === 'Completed').length;
  const cancelledProjects = filtered.filter((p) => p.status === 'Cancelled').length;

  // Overdue rule: Cancelled and Completed projects MUST NOT be counted as overdue
  const overdueProjects = filtered.filter(
    (p) =>
      !['Completed', 'Cancelled'].includes(p.status) &&
      p.targetDeadline &&
      p.targetDeadline.slice(0, 10) < todayStr
  ).length;

  const projectsNeedingAttention = filtered.filter(
    (p) => p.health === 'Needs Attention' || p.health === 'Overdue'
  ).length;

  // Status breakdown
  const statusMap: Record<string, number> = {};
  for (const p of filtered) {
    statusMap[p.status] = (statusMap[p.status] || 0) + 1;
  }
  const projectsByStatus = Object.entries(statusMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Health breakdown
  const healthMap: Record<string, number> = {};
  for (const p of filtered) {
    healthMap[p.health] = (healthMap[p.health] || 0) + 1;
  }
  const projectsByHealth = Object.entries(healthMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Category breakdown
  const catMap: Record<string, number> = {};
  for (const p of filtered) {
    const cat = p.serviceCategory || 'Other';
    catMap[cat] = (catMap[cat] || 0) + 1;
  }
  const projectsByCategory = Object.entries(catMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Milestone calculation
  let totalMilestones = 0;
  let completedMilestones = 0;
  let pendingMilestones = 0;
  let inProgressMilestones = 0;

  for (const p of filtered) {
    if (p.milestones) {
      for (const m of p.milestones) {
        totalMilestones++;
        if (m.status === 'Completed') completedMilestones++;
        else if (m.status === 'In Progress') inProgressMilestones++;
        else pendingMilestones++;
      }
    }
  }

  const milestoneCompletionPercentage =
    totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

  return {
    totalProjects,
    plannedProjects,
    activeProjects,
    inReviewProjects,
    completedProjects,
    cancelledProjects,
    overdueProjects,
    projectsNeedingAttention,
    projectsByStatus,
    projectsByHealth,
    projectsByCategory,
    milestoneCompletionSummary: {
      totalMilestones,
      completedMilestones,
      pendingMilestones,
      inProgressMilestones,
      completionPercentage: milestoneCompletionPercentage,
    },
  };
}

// -------------------------------------------------------------
// 7. Task Analytics Metrics Selector
// -------------------------------------------------------------
export function deriveTaskMetrics(
  tasks: Task[],
  dateRange: DateRange,
  role: UserRole,
  currentActorId: string
): TaskAnalyticsMetrics {
  const filtered =
    role === 'EMPLOYEE'
      ? tasks.filter((t) => t.assignedEmployeeId === currentActorId)
      : tasks;

  const todayStr = formatDateToYMD(getNowInIST());

  const totalTasks = filtered.length;
  const todoTasks = filtered.filter((t) => t.status === 'To Do').length;
  const inProgressTasks = filtered.filter((t) => t.status === 'In Progress').length;
  const inReviewTasks = filtered.filter((t) => t.status === 'In Review').length;
  const completedTasks = filtered.filter((t) => t.status === 'Completed').length;
  const cancelledTasks = filtered.filter((t) => t.status === 'Cancelled').length;

  // Overdue tasks: NEVER include Completed or Cancelled
  const overdueTasks = filtered.filter(
    (t) =>
      !['Completed', 'Cancelled'].includes(t.status) &&
      t.dueDate &&
      t.dueDate.slice(0, 10) < todayStr
  ).length;

  const tasksDueToday = filtered.filter(
    (t) =>
      !['Completed', 'Cancelled'].includes(t.status) &&
      t.dueDate &&
      t.dueDate.slice(0, 10) === todayStr
  ).length;

  // Completion Rate: Completed / (Total - Cancelled) * 100
  const eligibleTasks = totalTasks - cancelledTasks;
  const completionRatePercentage =
    eligibleTasks > 0 ? Math.round((completedTasks / eligibleTasks) * 100) : 0;

  // Status breakdown
  const statusMap: Record<string, number> = {};
  for (const t of filtered) {
    statusMap[t.status] = (statusMap[t.status] || 0) + 1;
  }
  const tasksByStatus = Object.entries(statusMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Priority breakdown
  const prioMap: Record<string, number> = {};
  for (const t of filtered) {
    prioMap[t.priority] = (prioMap[t.priority] || 0) + 1;
  }
  const tasksByPriority = Object.entries(prioMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Category breakdown
  const catMap: Record<string, number> = {};
  for (const t of filtered) {
    catMap[t.category] = (catMap[t.category] || 0) + 1;
  }
  const tasksByCategory = Object.entries(catMap).map(([label, value]) => ({
    label,
    value,
  }));

  // Follow-ups by module
  const modMap: Record<string, number> = {};
  for (const t of filtered) {
    const mod = t.relatedEntity?.type || 'General';
    modMap[mod] = (modMap[mod] || 0) + 1;
  }
  const followupsBySourceModule = Object.entries(modMap).map(([label, value]) => ({
    label,
    value,
  }));

  return {
    totalTasks,
    todoTasks,
    inProgressTasks,
    inReviewTasks,
    completedTasks,
    cancelledTasks,
    overdueTasks,
    tasksDueToday,
    completionRatePercentage,
    tasksByStatus,
    tasksByPriority,
    tasksByCategory,
    followupsBySourceModule,
  };
}

// -------------------------------------------------------------
// 8. Team Activity Metrics Selector
// -------------------------------------------------------------
export function deriveTeamActivityMetrics(
  employees: Employee[],
  teams: Team[],
  leads: Lead[],
  prospects: Prospect[],
  deals: Deal[],
  clients: Client[],
  tasks: Task[],
  role: UserRole,
  currentActorId: string
): TeamActivityMetrics {
  const visibleEmployees =
    role === 'EMPLOYEE'
      ? employees.filter((e) => e.id === currentActorId)
      : employees;

  const totalEmployees = visibleEmployees.length;
  const activeEmployees = visibleEmployees.filter((e) => e.status !== 'On Leave').length;

  const departmentsSet = new Set(visibleEmployees.map((e) => e.department));
  const departmentsCount = departmentsSet.size;
  const teamsCount = teams.length;

  // Build employee activity rows
  const employeeActivityRows: EmployeeActivityRow[] = visibleEmployees.map((emp) => {
    const assignedLeads = leads.filter((l) => l.assignedTo?.id === emp.id).length;
    const collectedProspects = prospects.filter((p) => p.collectedBy?.id === emp.id).length;
    const assignedDeals = deals.filter((d) => d.salesOwner?.id === emp.id).length;
    const managedClients = clients.filter((c) => c.accountManager?.id === emp.id).length;
    const empTasks = tasks.filter((t) => t.assignedEmployeeId === emp.id);
    const assignedTasks = empTasks.length;
    const completedTasks = empTasks.filter((t) => t.status === 'Completed').length;
    const pendingTasks = empTasks.filter((t) =>
      ['To Do', 'In Progress', 'In Review'].includes(t.status)
    ).length;

    return {
      employeeId: emp.id,
      fullName: emp.fullName,
      designation: emp.designation,
      department: emp.department,
      assignedLeads,
      collectedProspects,
      assignedDeals,
      managedClients,
      assignedTasks,
      completedTasks,
      pendingTasks,
    };
  });

  // Department activity counts
  const deptActivityMap: Record<string, number> = {};
  for (const row of employeeActivityRows) {
    const totalActivity =
      row.assignedLeads +
      row.collectedProspects +
      row.assignedDeals +
      row.managedClients +
      row.assignedTasks;
    deptActivityMap[row.department] = (deptActivityMap[row.department] || 0) + totalActivity;
  }
  const activityByDepartment = Object.entries(deptActivityMap).map(([label, value]) => ({
    label,
    value,
  }));

  return {
    totalEmployees,
    activeEmployees,
    departmentsCount,
    teamsCount,
    employeeActivityRows,
    activityByDepartment,
  };
}

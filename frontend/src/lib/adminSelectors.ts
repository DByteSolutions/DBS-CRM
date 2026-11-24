/**
 * Dream Byte Solutions — Super Admin Selectors & Aggregations
 * Phase 2 — Step 2.12 Complete Super Admin Dashboard Frontend UI
 *
 * Consumes existing CRM contexts in a strictly read-only manner.
 * Derives executive KPIs, operational attention alerts, and recent activities.
 */

import { Lead } from '@/types/leads';
import { Prospect } from '@/types/prospects';
import { Deal, ACTIVE_DEAL_STAGES } from '@/types/deals';
import { Client } from '@/types/clients';
import { Project } from '@/types/projects';
import { Task } from '@/types/tasks';
import { Employee, Team } from '@/types/team';
import {
  AdminAttentionItem,
  AdminKpiSummary,
  AdminActivityItem,
  AdminEmployeeWorkloadRow,
} from '@/types/admin';
import { getNowInIST, formatDateToYMD } from './reportDateUtils';

/**
 * Derives company-wide Super Admin KPIs
 */
export function deriveAdminKpis(
  employees: Employee[],
  leads: Lead[],
  prospects: Prospect[],
  deals: Deal[],
  clients: Client[],
  projects: Project[],
  tasks: Task[]
): AdminKpiSummary {
  const todayStr = formatDateToYMD(getNowInIST());

  // Employees — all actively employed staff (including those on approved leave, remote or in office)
  const totalEmployees = employees.length;
  const activeEmployees = employees.filter(
    (e) => (e.status as string) !== 'Inactive' && (e.status as string) !== 'Terminated'
  ).length;

  // Leads
  const totalLeads = leads.length;
  const interestedLeads = leads.filter((l) => l.status === 'Interested').length;

  // Prospects
  const totalProspects = prospects.length;
  const pendingProspectVerifications = prospects.filter((p) =>
    ['Collected', 'Under Review'].includes(p.verificationStatus)
  ).length;

  // Deals
  const activeDealsList = deals.filter((d) =>
    (ACTIVE_DEAL_STAGES as readonly string[]).includes(d.stage)
  );
  const activeDeals = activeDealsList.length;
  const activePipelineValueINR = activeDealsList.reduce(
    (sum, d) => sum + (d.dealValueRupees || 0),
    0
  );

  const wonDealsList = deals.filter((d) => d.stage === 'Won');
  const wonDeals = wonDealsList.length;
  const wonDealValueINR = wonDealsList.reduce((sum, d) => sum + (d.dealValueRupees || 0), 0);

  // Clients
  const activeClients = clients.filter((c) => c.status === 'Active').length;
  const clientsNeedingAttention = clients.filter(
    (c) => c.needsAttention || c.status === 'On Hold'
  ).length;

  // Projects (Cancelled excluded from active and overdue)
  const activeProjects = projects.filter((p) => p.status === 'Active').length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;
  const overdueProjects = projects.filter(
    (p) =>
      !['Completed', 'Cancelled'].includes(p.status) &&
      p.targetDeadline &&
      p.targetDeadline.slice(0, 10) < todayStr
  ).length;

  // Tasks (Cancelled and Completed are NEVER overdue)
  const pendingTasks = tasks.filter((t) =>
    ['To Do', 'In Progress', 'In Review'].includes(t.status)
  ).length;
  const overdueTasks = tasks.filter(
    (t) =>
      !['Completed', 'Cancelled'].includes(t.status) &&
      t.dueDate &&
      t.dueDate.slice(0, 10) < todayStr
  ).length;
  const tasksDueToday = tasks.filter(
    (t) =>
      !['Completed', 'Cancelled'].includes(t.status) &&
      t.dueDate &&
      t.dueDate.slice(0, 10) === todayStr
  ).length;

  return {
    totalEmployees,
    activeEmployees,
    totalLeads,
    interestedLeads,
    totalProspects,
    pendingProspectVerifications,
    activeDeals,
    activePipelineValueINR,
    wonDeals,
    wonDealValueINR,
    activeClients,
    clientsNeedingAttention,
    activeProjects,
    completedProjects,
    overdueProjects,
    pendingTasks,
    overdueTasks,
    tasksDueToday,
  };
}

/**
 * Derives operational attention items requiring immediate Super Admin awareness
 */
export function deriveAdminAttentionItems(
  tasks: Task[],
  projects: Project[],
  prospects: Prospect[],
  leads: Lead[],
  deals: Deal[],
  clients: Client[]
): AdminAttentionItem[] {
  const todayStr = formatDateToYMD(getNowInIST());
  const items: AdminAttentionItem[] = [];

  // 1. Overdue Tasks
  const overdueTasks = tasks.filter(
    (t) =>
      !['Completed', 'Cancelled'].includes(t.status) &&
      t.dueDate &&
      t.dueDate.slice(0, 10) < todayStr
  );
  if (overdueTasks.length > 0) {
    items.push({
      id: 'att-overdue-tasks',
      category: 'task_overdue',
      title: 'Overdue Tasks Pending Action',
      count: overdueTasks.length,
      description: `${overdueTasks.length} task${
        overdueTasks.length > 1 ? 's are' : ' is'
      } past deadline across project and sales workstreams.`,
      urgency: 'high',
      module: 'Tasks',
      href: '/tasks',
      actionLabel: 'Review Overdue Tasks',
    });
  }

  // 2. Overdue Projects
  const overdueProjects = projects.filter(
    (p) =>
      !['Completed', 'Cancelled'].includes(p.status) &&
      p.targetDeadline &&
      p.targetDeadline.slice(0, 10) < todayStr
  );
  if (overdueProjects.length > 0) {
    items.push({
      id: 'att-overdue-projects',
      category: 'project_overdue',
      title: 'Overdue Project Deadlines',
      count: overdueProjects.length,
      description: `${overdueProjects.length} active project delivery deadline${
        overdueProjects.length > 1 ? 's have' : ' has'
      } elapsed.`,
      urgency: 'high',
      module: 'Projects',
      href: '/projects',
      actionLabel: 'Inspect Deliveries',
    });
  }

  // 3. Projects Needing Attention
  const attentionProjects = projects.filter(
    (p) => p.status !== 'Cancelled' && (p.health === 'Needs Attention' || p.health === 'Overdue')
  );
  if (attentionProjects.length > 0) {
    items.push({
      id: 'att-projects-health',
      category: 'project_attention',
      title: 'Projects Flagged With Delivery Risks',
      count: attentionProjects.length,
      description: `${attentionProjects.length} project${
        attentionProjects.length > 1 ? 's' : ''
      } reported blockers, delayed milestones, or health warnings.`,
      urgency: 'warning',
      module: 'Projects',
      href: '/projects',
      actionLabel: 'View Project Health',
    });
  }

  // 4. Pending Prospect Verifications
  const pendingProspects = prospects.filter((p) =>
    ['Collected', 'Under Review'].includes(p.verificationStatus)
  );
  if (pendingProspects.length > 0) {
    items.push({
      id: 'att-prospects-verification',
      category: 'prospect_verification',
      title: 'Prospects Awaiting Verification',
      count: pendingProspects.length,
      description: `${pendingProspects.length} raw business intake record${
        pendingProspects.length > 1 ? 's are' : ' is'
      } pending verification before lead qualification.`,
      urgency: 'info',
      module: 'Data Collection',
      href: '/data-collection',
      actionLabel: 'Verify Intake',
    });
  }

  // 5. Potential Duplicate Prospects
  const duplicates = prospects.filter((p) => p.verificationStatus === 'Potential Duplicate');
  if (duplicates.length > 0) {
    items.push({
      id: 'att-prospects-duplicates',
      category: 'prospect_duplicate',
      title: 'Potential Duplicate Intake Records',
      count: duplicates.length,
      description: `${duplicates.length} prospect record${
        duplicates.length > 1 ? 's' : ''
      } flagged for matching phone, email, or company name.`,
      urgency: 'warning',
      module: 'Data Collection',
      href: '/data-collection',
      actionLabel: 'Resolve Duplicates',
    });
  }

  // 6. Overdue Lead Follow-ups
  const overdueLeadFollowups = leads.filter(
    (l) =>
      l.nextFollowUpDate &&
      l.nextFollowUpDate.slice(0, 10) < todayStr &&
      !['Won', 'Lost'].includes(l.status)
  );
  if (overdueLeadFollowups.length > 0) {
    items.push({
      id: 'att-lead-followups',
      category: 'lead_followup_overdue',
      title: 'Overdue Lead Follow-ups',
      count: overdueLeadFollowups.length,
      description: `${overdueLeadFollowups.length} scheduled lead check-in${
        overdueLeadFollowups.length > 1 ? 's' : ''
      } missed target contact date.`,
      urgency: 'warning',
      module: 'Leads',
      href: '/leads',
      actionLabel: 'Manage Lead Follow-ups',
    });
  }

  // 7. Overdue Deal Negotiations Follow-ups
  const overdueDealFollowups = deals.filter(
    (d) =>
      d.nextFollowUpDate &&
      d.nextFollowUpDate.slice(0, 10) < todayStr &&
      !['Won', 'Lost'].includes(d.stage)
  );
  if (overdueDealFollowups.length > 0) {
    items.push({
      id: 'att-deal-followups',
      category: 'deal_followup_overdue',
      title: 'Overdue Commercial Deal Follow-ups',
      count: overdueDealFollowups.length,
      description: `${overdueDealFollowups.length} active sales opportunity discussion${
        overdueDealFollowups.length > 1 ? 's' : ''
      } pending follow-up.`,
      urgency: 'warning',
      module: 'Deals',
      href: '/deals',
      actionLabel: 'Review Deal Follow-ups',
    });
  }

  // 8. Clients Needing Attention
  const attentionClients = clients.filter((c) => c.needsAttention || c.status === 'On Hold');
  if (attentionClients.length > 0) {
    items.push({
      id: 'att-client-attention',
      category: 'client_attention',
      title: 'Client Accounts Needing Attention',
      count: attentionClients.length,
      description: `${attentionClients.length} client account${
        attentionClients.length > 1 ? 's have' : ' has'
      } paused services or escalated concerns.`,
      urgency: 'warning',
      module: 'Clients',
      href: '/clients',
      actionLabel: 'Inspect Accounts',
    });
  }

  return items;
}

/**
 * Derives recent company-wide operational activity from existing contexts
 */
export function deriveAdminRecentActivity(
  leads: Lead[],
  deals: Deal[],
  projects: Project[],
  clients: Client[],
  tasks: Task[]
): AdminActivityItem[] {
  const activities: AdminActivityItem[] = [];

  // Recent leads
  for (const l of leads.slice(0, 3)) {
    activities.push({
      id: `act-lead-${l.id}`,
      action: `Lead created (${l.status})`,
      actorName: l.assignedTo?.name || 'Inbound System',
      module: 'Leads',
      timestamp: l.createdAt || 'Recent',
      targetName: l.companyName,
      href: `/leads/${l.id}`,
    });
  }

  // Recent deals
  for (const d of deals.slice(0, 3)) {
    activities.push({
      id: `act-deal-${d.id}`,
      action: `Deal updated to ${d.stage}`,
      actorName: d.salesOwner?.name || 'Sales Executive',
      module: 'Deals',
      timestamp: d.lastActivity || d.createdAt || 'Recent',
      targetName: `${d.title} (${d.companyName})`,
      href: `/deals/${d.id}`,
    });
  }

  // Recent projects
  for (const p of projects.slice(0, 3)) {
    activities.push({
      id: `act-prj-${p.id}`,
      action: `Project health: ${p.health} (${p.status})`,
      actorName: p.projectManagerName,
      module: 'Projects',
      timestamp: p.activities?.[0]?.timestamp || 'Recent',
      targetName: p.name,
      href: `/projects/${p.id}`,
    });
  }

  // Recent tasks
  for (const t of tasks.slice(0, 3)) {
    activities.push({
      id: `act-task-${t.id}`,
      action: `Task status: ${t.status}`,
      actorName: t.assignedEmployeeName || 'Assigned Staff',
      module: 'Tasks',
      timestamp: t.dueDate || 'Recent',
      targetName: t.title,
      href: `/tasks/${t.id}`,
    });
  }

  return activities.slice(0, 8);
}

/**
 * Derives employee operational workload summaries
 */
export function deriveAdminEmployeeWorkload(
  employees: Employee[],
  leads: Lead[],
  deals: Deal[],
  tasks: Task[]
): AdminEmployeeWorkloadRow[] {
  const todayStr = formatDateToYMD(getNowInIST());

  return employees.map((emp) => {
    const assignedLeads = leads.filter((l) => l.assignedTo?.id === emp.id).length;
    const assignedDeals = deals.filter((d) => d.salesOwner?.id === emp.id).length;
    const empTasks = tasks.filter((t) => t.assignedEmployeeId === emp.id);
    const activeTasks = empTasks.filter((t) =>
      ['To Do', 'In Progress', 'In Review'].includes(t.status)
    ).length;
    const overdueTasks = empTasks.filter(
      (t) =>
        !['Completed', 'Cancelled'].includes(t.status) &&
        t.dueDate &&
        t.dueDate.slice(0, 10) < todayStr
    ).length;

    return {
      employeeId: emp.id,
      fullName: emp.fullName,
      department: emp.department,
      designation: emp.designation,
      assignedLeads,
      assignedDeals,
      activeTasks,
      overdueTasks,
    };
  });
}

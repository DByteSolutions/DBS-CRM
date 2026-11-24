/**
 * Dream Byte Solutions — Project Selectors, Math Calculations & Health Rules
 * Timezone: Asia/Kolkata (IST)
 */

import {
  Project,
  ProjectMilestone,
  ProjectHealth,
  ProjectKpis,
  ProjectFilterState,
  ProjectMember,
} from '@/types/projects';
import { CANONICAL_TODAY_STR } from '@/lib/calendarSelectors';

/**
 * Returns current runtime date in Asia/Kolkata (IST), falling back to canonical reference date
 */
export function getRuntimeTodayIST(): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  } catch {
    return CANONICAL_TODAY_STR;
  }
}

/**
 * Calculates milestone completion percentage (0 - 100) strictly from required deliverables
 */
export function calculateMilestoneProgress(milestone: ProjectMilestone): number {
  if (!milestone.deliverables || milestone.deliverables.length === 0) {
    if (milestone.status === 'Completed') return 100;
    if (milestone.status === 'In Review') return 75;
    if (milestone.status === 'In Progress') return 50;
    return 0;
  }

  const completed = milestone.deliverables.filter((d) => d.isCompleted).length;
  const total = milestone.deliverables.length;
  return Math.min(100, Math.round((completed / total) * 100));
}

/**
 * Calculates overall project progress based on equal-weighted completion of milestones
 */
export function calculateProjectProgress(milestones: ProjectMilestone[]): number {
  if (!milestones || milestones.length === 0) return 0;

  const totalProgress = milestones.reduce((acc, m) => {
    return acc + calculateMilestoneProgress(m);
  }, 0);

  return Math.min(100, Math.round(totalProgress / milestones.length));
}

/**
 * Derives project health from milestone deadlines, overall deadline, and lifecycle status
 */
export function deriveProjectHealth(
  status: string,
  targetDeadline: string,
  milestones: ProjectMilestone[],
  todayStr: string = getRuntimeTodayIST()
): { health: ProjectHealth; reason: string } {
  if (status === 'Completed') {
    return { health: 'Completed', reason: 'Project successfully delivered' };
  }
  if (status === 'Cancelled') {
    return { health: 'Needs Attention', reason: 'Project delivery has been cancelled' };
  }
  if (status === 'On Hold') {
    return { health: 'Needs Attention', reason: 'Project currently paused on hold' };
  }

  // Check if target deadline is past
  if (targetDeadline && targetDeadline < todayStr) {
    return { health: 'Overdue', reason: 'Project delivery deadline has elapsed' };
  }

  // Check milestone statuses and deadlines
  const overdueMilestones = milestones.filter(
    (m) => m.status !== 'Completed' && m.targetDate && m.targetDate < todayStr
  );
  if (overdueMilestones.length > 0) {
    return {
      health: 'Needs Attention',
      reason: `${overdueMilestones.length} milestone${
        overdueMilestones.length > 1 ? 's are' : ' is'
      } overdue`,
    };
  }

  const delayedMilestones = milestones.filter((m) => m.status === 'Delayed');
  if (delayedMilestones.length > 0) {
    return {
      health: 'Needs Attention',
      reason: `${delayedMilestones.length} milestone${
        delayedMilestones.length > 1 ? 's' : ''
      } flagged as delayed`,
    };
  }

  return { health: 'On Track', reason: 'All milestones and deliverables on schedule' };
}

/**
 * Checks if a project is due soon (within N days from today)
 */
export function isProjectDueSoon(
  targetDeadline: string,
  todayStr: string = getRuntimeTodayIST(),
  daysWindow = 7
): boolean {
  if (!targetDeadline) return false;
  const today = new Date(todayStr);
  const target = new Date(targetDeadline);
  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= daysWindow;
}

/**
 * Computes dynamic data-driven KPIs across all projects
 */
export function computeProjectKpis(
  projects: Project[],
  todayStr: string = getRuntimeTodayIST()
): ProjectKpis {
  let active = 0;
  let completed = 0;
  let dueSoon = 0;
  let overdue = 0;
  let needsAttention = 0;
  let totalBudget = 0;

  for (const prj of projects) {
    totalBudget += prj.budgetRupees || 0;

    if (prj.status === 'Completed') {
      completed++;
    } else if (prj.status === 'Cancelled') {
      // Not counted as active or overdue
    } else {
      active++;
      // Check overdue
      if (prj.targetDeadline && prj.targetDeadline < todayStr) {
        overdue++;
      } else if (isProjectDueSoon(prj.targetDeadline, todayStr, 7)) {
        dueSoon++;
      }

      // Check needs attention
      if (prj.health === 'Needs Attention' || prj.status === 'On Hold') {
        needsAttention++;
      }
    }
  }

  return {
    totalProjects: projects.length,
    activeProjects: active,
    completedProjects: completed,
    dueSoonProjects: dueSoon,
    overdueProjects: overdue,
    needsAttentionProjects: needsAttention,
    totalBudgetRupees: totalBudget,
  };
}

/**
 * Filters projects according to active filter and search state
 */
export function filterProjects(
  projects: Project[],
  filters: ProjectFilterState,
  currentUserId?: string,
  currentUserTeamId?: string
): Project[] {
  const query = filters.search.trim().toLowerCase();

  return projects.filter((prj) => {
    // Tab scope filter
    if (filters.tabScope === 'my') {
      if (!currentUserId) return false;
      const isManager = prj.projectManagerId === currentUserId;
      const isMember = prj.members.some(
        (m) => m.employeeId === currentUserId && m.membershipStatus !== 'Removed'
      );
      if (!isManager && !isMember) return false;
    } else if (filters.tabScope === 'team') {
      if (currentUserTeamId && prj.assignedTeamId !== currentUserTeamId) {
        return false;
      }
    } else if (filters.tabScope === 'completed') {
      if (prj.status !== 'Completed') return false;
    }

    // Status filter
    if (filters.status !== 'All' && prj.status !== filters.status) {
      return false;
    }

    // Manager filter
    if (filters.managerId !== 'All' && prj.projectManagerId !== filters.managerId) {
      return false;
    }

    // Team filter
    if (filters.teamId !== 'All' && prj.assignedTeamId !== filters.teamId) {
      return false;
    }

    // Client filter
    if (filters.clientId !== 'All' && prj.clientId !== filters.clientId) {
      return false;
    }

    // Priority filter
    if (filters.priority !== 'All' && prj.priority !== filters.priority) {
      return false;
    }

    // Health filter
    if (filters.health !== 'All' && prj.health !== filters.health) {
      return false;
    }

    // Free text search
    if (query) {
      const matchName = prj.name.toLowerCase().includes(query);
      const matchCode = prj.projectCode.toLowerCase().includes(query);
      const matchClient = prj.clientName.toLowerCase().includes(query);
      const matchManager = prj.projectManagerName.toLowerCase().includes(query);
      const matchTeam = prj.assignedTeamName?.toLowerCase().includes(query);
      const matchCategory = prj.serviceCategory.toLowerCase().includes(query);

      if (!matchName && !matchCode && !matchClient && !matchManager && !matchTeam && !matchCategory) {
        return false;
      }
    }

    return true;
  });
}

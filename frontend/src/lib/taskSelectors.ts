/**
 * Dream Byte Solutions — Task Selectors, Date Helpers & Follow-up Adapters
 * Timezone: Asia/Kolkata (IST)
 */

import { Task, TaskStatus, UnifiedFollowUp, FollowUpCategory } from '@/types/tasks';
import { Lead } from '@/types/leads';
import { Deal } from '@/types/deals';
import { Client } from '@/types/clients';

// Canonical reference date for the CRM prototype session: 24 Nov 2026
const CANONICAL_TODAY_STR = '2026-11-24';

/**
 * Normalizes any supported date string (YYYY-MM-DD or "24 Nov 2026") into YYYY-MM-DD for deterministic comparison.
 */
export function normalizeDateToISO(dateStr?: string): string | null {
  if (!dateStr || !dateStr.trim()) return null;

  const trimmed = dateStr.trim();

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // Handle "Today", "Tomorrow", "Yesterday" relative text
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('today')) return CANONICAL_TODAY_STR;
  if (lower.startsWith('tomorrow')) return '2026-11-25';
  if (lower.startsWith('yesterday')) return '2026-11-23';

  // Handle "DD MMM YYYY" (e.g. "24 Nov 2026" or "05 Dec 2026")
  const parts = trimmed.split(/[\s,]+/);
  if (parts.length >= 3) {
    const day = parts[0].padStart(2, '0');
    const monthName = parts[1].toLowerCase();
    const year = parts[2];

    const months: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };

    const monthNum = months[monthName.slice(0, 3)];
    if (monthNum && /^\d{4}$/.test(year)) {
      return `${year}-${monthNum}-${day}`;
    }
  }

  // Fallback: try Native Date parsing
  try {
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  } catch {
    // Ignore parse errors and return null
  }

  return null;
}

/**
 * Deterministically checks date classification relative to Asia/Kolkata reference date.
 * Strictly enforces that completed/cancelled tasks are NEVER categorized as Overdue.
 */
export function getTaskDateClassification(
  dueDate?: string,
  dueTime?: string,
  status?: TaskStatus
): 'Overdue' | 'Due Today' | 'Upcoming' | 'Completed' | 'No Due Date' {
  if (status === 'Completed') return 'Completed';
  if (status === 'Cancelled') return 'No Due Date';
  if (!dueDate) return 'No Due Date';

  const isoDueDate = normalizeDateToISO(dueDate);
  if (!isoDueDate) return 'Upcoming';

  const todayIso = CANONICAL_TODAY_STR;

  if (isoDueDate < todayIso) {
    return 'Overdue';
  } else if (isoDueDate === todayIso) {
    return 'Due Today';
  } else {
    return 'Upcoming';
  }
}

/**
 * Checks whether a task is overdue.
 */
export function isTaskOverdue(task: Task): boolean {
  if (task.status === 'Completed' || task.status === 'Cancelled') return false;
  return getTaskDateClassification(task.dueDate, task.dueTime, task.status) === 'Overdue';
}

/**
 * Checks whether a task is due today.
 */
export function isTaskDueToday(task: Task): boolean {
  if (task.status === 'Completed' || task.status === 'Cancelled') return false;
  return getTaskDateClassification(task.dueDate, task.dueTime, task.status) === 'Due Today';
}

/**
 * Formats a date for Indian user display (e.g. "24 Nov 2026")
 */
export function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return 'No deadline';
  const iso = normalizeDateToISO(dateStr);
  if (!iso) return dateStr;

  const [y, m, d] = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = parseInt(m, 10) - 1;
  return `${d} ${months[monthIdx]} ${y}`;
}

/**
 * Creates current formatted IST timestamp (e.g. "24 Nov 2026, 11:30 AM IST")
 */
export function getFormattedCurrentIST(): string {
  return '24 Nov 2026, 11:30 AM IST';
}

/**
 * Aggregates follow-ups from Leads, Deals, Clients, and Tasks into a unified, deduplicated list.
 */
export function buildUnifiedFollowUps(
  leads: Lead[],
  deals: Deal[],
  clients: Client[],
  tasks: Task[]
): UnifiedFollowUp[] {
  const followUps: UnifiedFollowUp[] = [];
  const seenKeys = new Set<string>();

  // 1. Leads follow-ups
  for (const lead of leads) {
    if (lead.followUps && lead.followUps.length > 0) {
      for (const fu of lead.followUps) {
        const uniqueKey = `lead-${lead.id}-${fu.id}`;
        if (seenKeys.has(uniqueKey)) continue;
        seenKeys.add(uniqueKey);

        const isCompleted = fu.status === 'Completed' || !!fu.completedAt;
        let category: FollowUpCategory = 'Upcoming';

        if (isCompleted) {
          category = 'Completed';
        } else {
          const classification = getTaskDateClassification(fu.dueDate, fu.time);
          if (classification === 'Overdue') category = 'Overdue';
          else if (classification === 'Due Today') category = 'Due Today';
          else category = 'Upcoming';
        }

        followUps.push({
          id: uniqueKey,
          sourceModule: 'Lead',
          sourceId: lead.id,
          title: fu.title || `Follow-up with ${lead.contactPerson.name}`,
          relatedEntityName: lead.companyName,
          relatedEntityHref: `/leads/${lead.id}`,
          assignedEmployeeId: fu.assignedTo?.id || lead.assignedTo.id,
          assignedEmployeeName: fu.assignedTo?.name || lead.assignedTo.name,
          scheduledDate: fu.dueDate,
          scheduledTime: fu.time || '11:00 AM',
          status: category,
          priority: lead.priority || 'Medium',
          notes: fu.notes || lead.notes,
          isCompleted,
          completedAt: fu.completedAt,
          canCompleteDirectly: true,
        });
      }
    }
  }

  // 2. Deals follow-ups
  for (const deal of deals) {
    if (deal.nextFollowUpDate && deal.stage !== 'Won' && deal.stage !== 'Lost') {
      const uniqueKey = `deal-${deal.id}`;
      if (!seenKeys.has(uniqueKey)) {
        seenKeys.add(uniqueKey);

        const classification = getTaskDateClassification(deal.nextFollowUpDate, deal.nextFollowUpTime);
        const category: FollowUpCategory =
          classification === 'Overdue' ? 'Overdue' : classification === 'Due Today' ? 'Due Today' : 'Upcoming';

        followUps.push({
          id: uniqueKey,
          sourceModule: 'Deal',
          sourceId: deal.id,
          title: `Deal Discussion & Stage Review: ${deal.title}`,
          relatedEntityName: deal.companyName,
          relatedEntityHref: `/deals/${deal.id}`,
          assignedEmployeeId: deal.salesOwner.id,
          assignedEmployeeName: deal.salesOwner.name,
          scheduledDate: deal.nextFollowUpDate,
          scheduledTime: deal.nextFollowUpTime || '03:00 PM',
          status: category,
          priority: deal.priority,
          notes: `Expected close: ${deal.expectedClosingDate}. Current stage: ${deal.stage}.`,
          isCompleted: false,
          canCompleteDirectly: false, // Read-only / links to Deal details
        });
      }
    }
  }

  // 3. Clients follow-ups
  for (const client of clients) {
    // Check if client has scheduled follow-up from recent activities
    const followUpActivity = client.activities.find((a) => a.followUpDate);
    if (followUpActivity?.followUpDate) {
      const uniqueKey = `client-${client.id}-${followUpActivity.id}`;
      if (!seenKeys.has(uniqueKey)) {
        seenKeys.add(uniqueKey);

        const classification = getTaskDateClassification(followUpActivity.followUpDate);
        const category: FollowUpCategory =
          classification === 'Overdue' ? 'Overdue' : classification === 'Due Today' ? 'Due Today' : 'Upcoming';

        followUps.push({
          id: uniqueKey,
          sourceModule: 'Client',
          sourceId: client.id,
          title: followUpActivity.nextAction || `Client Follow-up: ${client.companyName}`,
          relatedEntityName: client.companyName,
          relatedEntityHref: `/clients/${client.id}`,
          assignedEmployeeId: client.accountManager.id,
          assignedEmployeeName: client.accountManager.name,
          scheduledDate: followUpActivity.followUpDate,
          scheduledTime: '02:00 PM',
          status: category,
          priority: client.status === 'On Hold' ? 'High' : 'Medium',
          notes: followUpActivity.details,
          isCompleted: false,
          canCompleteDirectly: false, // Directs to client account
        });
      }
    }
  }

  // 4. Tasks follow-ups (tasks specifically marked as Lead Follow-up or Client Check-in)
  for (const task of tasks) {
    if (task.category === 'Lead Follow-up' || task.category === 'Client Check-in' || task.category === 'Deal Negotiation') {
      const uniqueKey = `task-${task.id}`;
      if (!seenKeys.has(uniqueKey)) {
        seenKeys.add(uniqueKey);

        const isCompleted = task.status === 'Completed';
        let category: FollowUpCategory = 'Upcoming';
        if (isCompleted) {
          category = 'Completed';
        } else {
          const classification = getTaskDateClassification(task.dueDate, task.dueTime, task.status);
          category = classification === 'Overdue' ? 'Overdue' : classification === 'Due Today' ? 'Due Today' : 'Upcoming';
        }

        followUps.push({
          id: uniqueKey,
          sourceModule: 'General',
          sourceId: task.id,
          title: task.title,
          relatedEntityName: task.relatedEntity?.name || 'Internal Activity',
          relatedEntityHref: `/tasks/${task.id}`,
          assignedEmployeeId: task.assignedEmployeeId,
          assignedEmployeeName: task.assignedEmployeeName,
          scheduledDate: task.dueDate || '2026-11-24',
          scheduledTime: task.dueTime || '11:00 AM',
          status: category,
          priority: task.priority,
          notes: task.description,
          isCompleted,
          completedAt: task.completedAt,
          canCompleteDirectly: true,
        });
      }
    }
  }

  // Sort by date: Overdue first, then Due Today, then Upcoming, then Completed
  const statusOrder: Record<FollowUpCategory, number> = {
    'Overdue': 1,
    'Due Today': 2,
    'Upcoming': 3,
    'Completed': 4,
  };

  return followUps.sort((a, b) => {
    if (statusOrder[a.status] !== statusOrder[b.status]) {
      return statusOrder[a.status] - statusOrder[b.status];
    }
    const aDate = normalizeDateToISO(a.scheduledDate) || '';
    const bDate = normalizeDateToISO(b.scheduledDate) || '';
    return aDate.localeCompare(bDate);
  });
}

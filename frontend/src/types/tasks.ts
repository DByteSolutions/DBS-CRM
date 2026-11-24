/**
 * Dream Byte Solutions — CRM Tasks & Follow-ups Types
 * Phase 2 — Step 2.7 Complete Tasks & Follow-ups Frontend UI
 */

export type TaskPriority = 'Urgent' | 'High' | 'Medium' | 'Low';

export const TASK_PRIORITIES: readonly TaskPriority[] = [
  'Urgent',
  'High',
  'Medium',
  'Low',
] as const;

export type TaskStatus =
  | 'To Do'
  | 'In Progress'
  | 'In Review'
  | 'Completed'
  | 'Cancelled';

export const TASK_STATUSES: readonly TaskStatus[] = [
  'To Do',
  'In Progress',
  'In Review',
  'Completed',
  'Cancelled',
] as const;

export type TaskCategory =
  | 'Lead Follow-up'
  | 'Deal Negotiation'
  | 'Client Check-in'
  | 'Project Deliverable'
  | 'Research & Prospecting'
  | 'Internal Operation';

export const TASK_CATEGORIES: readonly TaskCategory[] = [
  'Lead Follow-up',
  'Deal Negotiation',
  'Client Check-in',
  'Project Deliverable',
  'Research & Prospecting',
  'Internal Operation',
] as const;

export type RelatedEntityType =
  | 'Lead'
  | 'Deal'
  | 'Client'
  | 'Project'
  | 'Prospect'
  | 'General';

export interface RelatedEntity {
  type: RelatedEntityType;
  id?: string;
  name: string;
  code?: string;
  href?: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  authorId: string;
  authorName: string;
  authorRole?: string;
  message: string;
  timestamp: string; // Formatted IST (e.g. "24 Nov 2026, 11:30 AM IST")
}

export type TaskActivityAction =
  | 'Task Created'
  | 'Task Assigned'
  | 'Task Reassigned'
  | 'Status Changed'
  | 'Priority Changed'
  | 'Due Date Modified'
  | 'Comment Added'
  | 'Task Completed'
  | 'Task Reopened'
  | 'Task Cancelled';

export interface TaskActivityEvent {
  id: string;
  taskId: string;
  actorId: string;
  actorName: string;
  action: TaskActivityAction;
  timestamp: string; // Formatted IST
  previousValue?: string;
  newValue?: string;
  note?: string;
}

export type ReminderPreference =
  | 'None'
  | '15_min_before'
  | '1_hour_before'
  | '1_day_before';

export interface Task {
  id: string;
  taskCode: string; // e.g. "TSK-2026-0101"
  title: string;
  description?: string;
  priority: TaskPriority;
  status: TaskStatus;
  assignedEmployeeId: string;
  assignedEmployeeName: string;
  createdByEmployeeId: string;
  createdByEmployeeName: string;
  teamId?: string;
  category: TaskCategory;
  dueDate?: string; // YYYY-MM-DD or readable "24 Nov 2026"
  dueTime?: string; // e.g. "02:30 PM"
  startDate?: string;
  completedAt?: string;
  reminderPreference?: ReminderPreference;
  relatedEntity?: RelatedEntity;
  comments: TaskComment[];
  activities: TaskActivityEvent[];
  createdAt: string; // Formatted IST
  updatedAt: string; // Formatted IST
}

export interface TaskKpiMetrics {
  totalTasks: number;
  pendingTasks: number;
  dueToday: number;
  overdueTasks: number;
  inProgress: number;
  completedTasks: number;
}

export type TaskViewMode = 'my_tasks' | 'team_tasks' | 'follow_ups' | 'completed';

export interface TaskFilterState {
  searchQuery: string;
  status: TaskStatus | 'All' | 'Overdue' | 'Due Today';
  priority: TaskPriority | 'All';
  assignedEmployeeId: string | 'All';
  teamId: string | 'All';
  category: TaskCategory | 'All';
  relatedModule: 'All' | RelatedEntityType;
  viewMode: TaskViewMode;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  priority: TaskPriority;
  assignedEmployeeId: string;
  dueDate?: string;
  dueTime?: string;
  startDate?: string;
  teamId?: string;
  category?: TaskCategory;
  relatedEntity?: RelatedEntity;
  reminderPreference?: ReminderPreference;
  notes?: string;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  assignedEmployeeId?: string;
  dueDate?: string;
  dueTime?: string;
  startDate?: string;
  teamId?: string;
  category?: TaskCategory;
  relatedEntity?: RelatedEntity;
  reminderPreference?: ReminderPreference;
  reassignmentReason?: string;
}

export type FollowUpCategory = 'Due Today' | 'Upcoming' | 'Overdue' | 'Completed';

export interface UnifiedFollowUp {
  id: string;
  sourceModule: 'Lead' | 'Deal' | 'Client' | 'General';
  sourceId: string;
  title: string;
  relatedEntityName: string;
  relatedEntityHref: string;
  assignedEmployeeId: string;
  assignedEmployeeName: string;
  scheduledDate: string;
  scheduledTime?: string;
  status: FollowUpCategory;
  priority: TaskPriority;
  notes?: string;
  isCompleted: boolean;
  completedAt?: string;
  canCompleteDirectly: boolean;
}

import { apiRequest } from './apiClient';

export interface TaskKpiMetrics {
  totalTasks: number;
  dueToday: number;
  upcoming: number;
  overdue: number;
  completed: number;
  followUpsDue: number;
  createdByMe?: number;
  byTaskType?: Record<string, number>;
}

export interface Task {
  _id: string;
  taskCode: string;
  title: string;
  description?: string;
  assignedTo: string;
  assignedToName?: string;
  createdByEmployeeId: string;
  createdByEmployeeName?: string;
  status: 'To Do' | 'In Progress' | 'In Review' | 'Completed' | 'Cancelled';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  taskType: 'Follow-up Call' | 'Meeting' | 'Demo' | 'Email' | 'To-Do' | 'Project Task';
  category:
    | 'Lead Follow-up'
    | 'Deal Negotiation'
    | 'Client Check-in'
    | 'Project Deliverable'
    | 'Research & Prospecting'
    | 'Internal Operation';
  startDate?: string;
  dueDate: string;
  dueTime?: string;
  relatedEntity?: {
    entityType: 'Lead' | 'Deal' | 'Client' | 'Project' | 'Prospect' | 'General';
    entityId?: string | null;
    label?: string;
  };
  projectId?: string | null;
  milestoneId?: string | null;
  participants?: Array<{ employeeId: string; employeeName: string }>;
  reminder?: {
    enabled: boolean;
    minutesBefore?: number;
    scheduledAt?: string;
    deliveredAt?: string;
    status: 'pending' | 'delivered' | 'failed' | 'cancelled';
  };
  recurrence?: {
    enabled: boolean;
    frequency: 'daily' | 'weekly' | 'monthly' | 'none';
    interval?: number;
    seriesId?: string;
    nextOccurrenceAt?: string;
  };
  completedAt?: string | null;
  completedByEmployeeId?: string | null;
  completedByEmployeeName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TasksQueryResult {
  tasks: Task[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  assignedTo: string;
  assignedToName?: string;
  priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
  taskType?: 'Follow-up Call' | 'Meeting' | 'Demo' | 'Email' | 'To-Do' | 'Project Task';
  category?: 'Lead Follow-up' | 'Deal Negotiation' | 'Client Check-in' | 'Project Deliverable' | 'Research & Prospecting' | 'Internal Operation';
  startDate?: string;
  dueDate: string;
  dueTime?: string;
  relatedEntity?: {
    entityType: 'Lead' | 'Deal' | 'Client' | 'Project' | 'Prospect' | 'General';
    entityId?: string | null;
    label?: string;
  };
  projectId?: string | null;
  milestoneId?: string | null;
  participants?: Array<{ employeeId: string; employeeName: string }>;
  reminder?: {
    enabled: boolean;
    minutesBefore?: number;
  };
  recurrence?: {
    enabled: boolean;
    frequency: 'daily' | 'weekly' | 'monthly' | 'none';
    interval?: number;
  };
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  assignedTo?: string;
  assignedToName?: string;
  status?: 'To Do' | 'In Progress' | 'In Review' | 'Completed' | 'Cancelled';
  priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
  taskType?: 'Follow-up Call' | 'Meeting' | 'Demo' | 'Email' | 'To-Do' | 'Project Task';
  category?: 'Lead Follow-up' | 'Deal Negotiation' | 'Client Check-in' | 'Project Deliverable' | 'Research & Prospecting' | 'Internal Operation';
  startDate?: string;
  dueDate?: string;
  dueTime?: string;
  relatedEntity?: {
    entityType: 'Lead' | 'Deal' | 'Client' | 'Project' | 'Prospect' | 'General';
    entityId?: string | null;
    label?: string;
  };
  projectId?: string | null;
  milestoneId?: string | null;
  participants?: Array<{ employeeId: string; employeeName: string }>;
  reminder?: {
    enabled: boolean;
    minutesBefore?: number;
  };
  recurrence?: {
    enabled: boolean;
    frequency: 'daily' | 'weekly' | 'monthly' | 'none';
    interval?: number;
  };
}

/**
 * GET /api/v1/tasks/kpis
 */
export async function fetchTaskKpis(scope: 'all' | 'my' = 'all'): Promise<{ kpis: TaskKpiMetrics }> {
  return apiRequest<{ kpis: TaskKpiMetrics }>(`/tasks/kpis?scope=${scope}`, {
    method: 'GET',
  });
}

/**
 * GET /api/v1/tasks
 */
export async function fetchTasks(params: {
  employeeId?: string;
  createdByEmployeeId?: string;
  status?: string;
  taskType?: string;
  category?: string;
  priority?: string;
  relatedEntityType?: string;
  dueDateFrom?: string;
  dueDateTo?: string;
  overdueOnly?: boolean;
  hasReminder?: boolean;
  hasRecurrence?: boolean;
  searchQuery?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}): Promise<TasksQueryResult> {
  const searchParams = new URLSearchParams();
  if (params.employeeId) searchParams.set('employeeId', params.employeeId);
  if (params.createdByEmployeeId) searchParams.set('createdByEmployeeId', params.createdByEmployeeId);
  if (params.status) searchParams.set('status', params.status);
  if (params.taskType) searchParams.set('taskType', params.taskType);
  if (params.category) searchParams.set('category', params.category);
  if (params.priority) searchParams.set('priority', params.priority);
  if (params.relatedEntityType) searchParams.set('relatedEntityType', params.relatedEntityType);
  if (params.dueDateFrom) searchParams.set('dueDateFrom', params.dueDateFrom);
  if (params.dueDateTo) searchParams.set('dueDateTo', params.dueDateTo);
  if (params.overdueOnly) searchParams.set('overdueOnly', 'true');
  if (params.hasReminder) searchParams.set('hasReminder', 'true');
  if (params.hasRecurrence) searchParams.set('hasRecurrence', 'true');
  if (params.searchQuery) searchParams.set('searchQuery', params.searchQuery);
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);

  return apiRequest<TasksQueryResult>(`/tasks?${searchParams.toString()}`, {
    method: 'GET',
  });
}

/**
 * GET /api/v1/tasks/:id
 */
export async function fetchTaskById(id: string): Promise<{ task: Task }> {
  return apiRequest<{ task: Task }>(`/tasks/${id}`, {
    method: 'GET',
  });
}

/**
 * POST /api/v1/tasks
 */
export async function createTask(input: CreateTaskInput): Promise<{ task: Task }> {
  return apiRequest<{ task: Task }>('/tasks', {
    method: 'POST',
    body: input,
  });
}

/**
 * PATCH /api/v1/tasks/:id
 */
export async function updateTask(id: string, input: UpdateTaskInput): Promise<{ task: Task }> {
  return apiRequest<{ task: Task }>(`/tasks/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

/**
 * POST /api/v1/tasks/:id/complete
 */
export async function completeTask(id: string): Promise<{ task: Task }> {
  return apiRequest<{ task: Task }>(`/tasks/${id}/complete`, {
    method: 'POST',
  });
}

/**
 * POST /api/v1/tasks/:id/reopen
 */
export async function reopenTask(id: string): Promise<{ task: Task }> {
  return apiRequest<{ task: Task }>(`/tasks/${id}/reopen`, {
    method: 'POST',
  });
}

/**
 * DELETE /api/v1/tasks/:id
 */
export async function deleteTask(id: string): Promise<void> {
  return apiRequest<void>(`/tasks/${id}`, {
    method: 'DELETE',
  });
}

/**
 * POST /api/v1/tasks/:id/comments
 */
export async function addTaskComment(id: string, message: string): Promise<{ comment: any }> {
  return apiRequest<{ comment: any }>(`/tasks/${id}/comments`, {
    method: 'POST',
    body: { message },
  });
}

/**
 * GET /api/v1/tasks/:id/comments
 */
export async function fetchTaskComments(id: string): Promise<{ comments: any[] }> {
  return apiRequest<{ comments: any[] }>(`/tasks/${id}/comments`, {
    method: 'GET',
  });
}

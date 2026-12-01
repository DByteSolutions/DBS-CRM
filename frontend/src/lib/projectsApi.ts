import { apiRequest, getApiBaseUrl } from './apiClient';
import {
  ProjectLayout2Item,
  ProjectLayout2Kpis,
  KanbanBoardResponse,
  GanttBoardResponse,
  TeamWorkloadResponse,
} from '@/types/projects';

export interface QueryProjectsParams {
  page?: number;
  limit?: number;
  search?: string;
  projectType?: string;
  savedView?: string;
  status?: string;
  client?: string;
  manager?: string;
  priority?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface QueryProjectsResponse {
  projects: ProjectLayout2Item[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  projectTypeCounts: Record<string, number>;
  savedViewCounts: {
    myProjects: number;
    activeProjects: number;
    dueThisMonth: number;
    atRiskProjects: number;
    completedProjects: number;
  };
}

export async function fetchProjects(params: QueryProjectsParams = {}): Promise<QueryProjectsResponse> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.search) searchParams.set('search', params.search);
  if (params.projectType) searchParams.set('projectType', params.projectType);
  if (params.savedView) searchParams.set('savedView', params.savedView);
  if (params.status) searchParams.set('status', params.status);
  if (params.client) searchParams.set('client', params.client);
  if (params.manager) searchParams.set('manager', params.manager);
  if (params.priority) searchParams.set('priority', params.priority);
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);

  const query = searchParams.toString();
  return apiRequest<QueryProjectsResponse>(`/projects${query ? `?${query}` : ''}`, {
    method: 'GET',
  });
}

export async function fetchProjectKpis(): Promise<{ kpis: ProjectLayout2Kpis }> {
  return apiRequest<{ kpis: ProjectLayout2Kpis }>('/projects/kpis', {
    method: 'GET',
  });
}

export async function fetchProjectById(id: string): Promise<{ project: ProjectLayout2Item }> {
  return apiRequest<{ project: ProjectLayout2Item }>(`/projects/${id}`, {
    method: 'GET',
  });
}

export async function createProject(payload: any): Promise<{ project: ProjectLayout2Item }> {
  return apiRequest<{ project: ProjectLayout2Item }>('/projects', {
    method: 'POST',
    body: payload,
  });
}

export async function updateProject(id: string, payload: any): Promise<{ project: ProjectLayout2Item }> {
  return apiRequest<{ project: ProjectLayout2Item }>(`/projects/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function fetchProjectKanban(projectId: string, params: any = {}): Promise<KanbanBoardResponse> {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.set('search', params.search);
  if (params.assignee) searchParams.set('assignee', params.assignee);
  if (params.priority) searchParams.set('priority', params.priority);
  const query = searchParams.toString();
  return apiRequest<KanbanBoardResponse>(`/projects/${projectId}/kanban${query ? `?${query}` : ''}`, {
    method: 'GET',
  });
}

export async function updateKanbanTaskStatus(
  projectId: string,
  taskId: string,
  status: 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Completed'
): Promise<{ task: any; project: ProjectLayout2Item }> {
  return apiRequest<{ task: any; project: ProjectLayout2Item }>(`/projects/${projectId}/tasks/${taskId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function fetchProjectGantt(projectId: string): Promise<GanttBoardResponse> {
  return apiRequest<GanttBoardResponse>(`/projects/${projectId}/gantt`, {
    method: 'GET',
  });
}

export async function createProjectTask(
  projectId: string,
  payload: {
    title: string;
    status?: string;
    priority?: string;
    assignedToName?: string;
    dueDate?: string;
    phase?: string;
    estimatedHours?: number;
  }
): Promise<{ task: any; project: ProjectLayout2Item }> {
  return apiRequest<{ task: any; project: ProjectLayout2Item }>(`/projects/${projectId}/tasks`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createProjectActivity(
  projectId: string,
  payload: {
    title: string;
    type?: string;
    description?: string;
    authorName?: string;
    authorRole?: string;
  }
): Promise<{ activity: any; project: ProjectLayout2Item }> {
  return apiRequest<{ activity: any; project: ProjectLayout2Item }>(`/projects/${projectId}/activities`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function assignProjectResource(
  projectId: string,
  payload: {
    name: string;
    role?: string;
    allocatedHoursPerWeek?: number;
  }
): Promise<{ member: any; project: ProjectLayout2Item }> {
  return apiRequest<{ member: any; project: ProjectLayout2Item }>(`/projects/${projectId}/team`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchTeamWorkload(params: any = {}): Promise<TeamWorkloadResponse> {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.set('search', params.search);
  if (params.department) searchParams.set('department', params.department);
  if (params.role) searchParams.set('role', params.role);
  if (params.status) searchParams.set('status', params.status);
  const query = searchParams.toString();
  return apiRequest<TeamWorkloadResponse>(`/projects/workload${query ? `?${query}` : ''}`, {
    method: 'GET',
  });
}

export async function exportProjectsCsv(): Promise<void> {
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/projects/export`, {
    method: 'GET',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error('Failed to export projects CSV');
  }
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `projects-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

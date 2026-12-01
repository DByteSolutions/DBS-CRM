import { apiRequest, getApiBaseUrl } from './apiClient';

export interface TeamSummary {
  totalTeams: number;
  activeMembers: number;
  parentTeams: number;
  subteams: number;
  onLeave: number;
}

export interface TeamMember {
  id: string;
  employeeId: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  workPhone?: string;
  designation: string;
  department: string;
  employmentStatus: string;
  initials: string;
  roleInTeam: string;
  joinedAt: string;
  reportingManager: { id: string; fullName: string } | null;
}

export interface TeamRecord {
  id: string;
  _id: string;
  code: string;
  teamCode: string;
  name: string;
  department: string;
  description?: string;
  isActive: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
  parentTeamId?: string | null;
  parentTeam: { id: string; name: string; code: string } | null;
  teamLead: { id: string; fullName: string; employeeCode: string } | null;
  leadEmployeeId?: string | null;
  workdayTemplateId?: string | null;
  holidayCalendarId?: string | null;
  defaultDashboardId?: string | null;
  smartViewIds?: string[];
  directMembersCount: number;
  cumulativeMembersCount: number;
  members: TeamMember[];
}

export interface TeamHierarchyNode {
  id: string;
  name: string;
  code: string;
  parentTeamId: string | null;
  isActive: boolean;
  memberCount: number;
  children: TeamHierarchyNode[];
}

export interface QueryTeamsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'Active' | 'Inactive' | 'All';
  parentTeamId?: string;
  sortBy?: 'name' | 'code' | 'department' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface ListTeamsResponse {
  items: TeamRecord[];
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface CreateTeamInput {
  name: string;
  code?: string;
  department: string;
  parentTeamId?: string;
  leadEmployeeId?: string;
  description?: string;
  memberEmployeeIds?: string[];
  workdayTemplateId?: string;
  holidayCalendarId?: string;
  defaultDashboardId?: string;
  smartViewIds?: string[];
  isActive?: boolean;
}

export interface UpdateTeamInput {
  name?: string;
  department?: string;
  parentTeamId?: string;
  leadEmployeeId?: string;
  description?: string;
  workdayTemplateId?: string;
  holidayCalendarId?: string;
  defaultDashboardId?: string;
  smartViewIds?: string[];
  isActive?: boolean;
}

export interface ReportingNode {
  id: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  workPhone?: string;
  designation: string;
  department: string;
  employmentStatus: string;
  initials: string;
  reportingManagerId: string | null;
  directReports: ReportingNode[];
}

export interface WorkdayTemplate {
  _id?: string;
  id?: string;
  name: string;
  timezone: string;
  workingDays: number[];
  weeklyOffDays: number[];
  workdayStart: string;
  workdayEnd: string;
  breakDurationMinutes: number;
  description?: string;
  isActive: boolean;
}

export interface HolidayCalendar {
  _id?: string;
  id?: string;
  name: string;
  year: number;
  holidayIds: string[];
  holidayIds_populated?: Array<{ _id: string; date: string; name: string; isMandatory: boolean }>;
  description?: string;
  isActive: boolean;
}

// Teams
export async function fetchTeams(params: QueryTeamsParams = {}): Promise<ListTeamsResponse> {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') query.set(k, String(v));
  });
  const qs = query.toString();

  // The list endpoint returns a paginated envelope: the items array lives in
  // `data` while pagination metadata lives in `meta.pagination`. apiRequest
  // only unwraps `data`, so we read the raw response here to also capture
  // pagination (mirrors accountsApi.fetchAdminAccounts).
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/teams${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json', 'X-DBS-Client': 'CRM' },
  });
  const json = await response.json();
  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Failed to load teams.');
  }
  return {
    items: (json.data ?? []) as TeamRecord[],
    pagination: json.meta?.pagination ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      totalCount: (json.data ?? []).length,
      totalPages: 1,
    },
  };
}

export async function fetchTeamById(id: string): Promise<TeamRecord> {
  const res = await apiRequest<{ team: TeamRecord }>(`/teams/${id}`);
  return res.team;
}

export async function fetchTeamHierarchy(): Promise<TeamHierarchyNode[]> {
  const res = await apiRequest<{ hierarchy: TeamHierarchyNode[] }>('/teams/hierarchy');
  return res.hierarchy;
}

export async function fetchTeamSummary(): Promise<TeamSummary> {
  const res = await apiRequest<{ summary: TeamSummary }>('/teams/summary');
  return res.summary;
}

export async function createTeam(input: CreateTeamInput): Promise<TeamRecord> {
  const res = await apiRequest<{ team: TeamRecord }>('/teams', {
    method: 'POST',
    body: input,
  });
  return res.team;
}

export async function updateTeam(id: string, input: UpdateTeamInput): Promise<TeamRecord> {
  const res = await apiRequest<{ team: TeamRecord }>(`/teams/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return res.team;
}

export async function archiveTeam(id: string): Promise<{ success: boolean }> {
  return apiRequest(`/teams/${id}/archive`, { method: 'POST' });
}

// Members
export async function fetchTeamMembers(teamId: string): Promise<TeamMember[]> {
  const res = await apiRequest<{ members: TeamMember[] }>(`/teams/${teamId}/members`);
  return res.members;
}

export async function addTeamMembers(
  teamId: string,
  employeeIds: string[]
): Promise<{ success: boolean; added: number }> {
  return apiRequest(`/teams/${teamId}/members`, {
    method: 'POST',
    body: { employeeIds },
  });
}

export async function removeTeamMember(
  teamId: string,
  employeeId: string
): Promise<{ success: boolean }> {
  return apiRequest(`/teams/${teamId}/members/${employeeId}`, { method: 'DELETE' });
}

export async function transferTeamMember(
  employeeId: string,
  fromTeamId: string,
  toTeamId: string
): Promise<{ success: boolean }> {
  return apiRequest('/teams/members/transfer', {
    method: 'POST',
    body: { employeeId, fromTeamId, toTeamId },
  });
}

export async function setTeamLead(teamId: string, employeeId: string): Promise<TeamRecord> {
  const res = await apiRequest<{ team: TeamRecord }>(`/teams/${teamId}/lead`, {
    method: 'POST',
    body: { employeeId },
  });
  return res.team;
}

// Reporting Hierarchy
export async function fetchReportingHierarchy(params?: {
  teamId?: string;
  search?: string;
}): Promise<ReportingNode[]> {
  const query = new URLSearchParams();
  if (params?.teamId) query.set('teamId', params.teamId);
  if (params?.search) query.set('search', params.search);
  const qs = query.toString();
  const res = await apiRequest<{ hierarchy: ReportingNode[] }>(
    `/teams/reporting-hierarchy${qs ? `?${qs}` : ''}`
  );
  return res.hierarchy;
}

export async function setReportingManager(
  employeeId: string,
  reportingManagerId: string
): Promise<{ success: boolean }> {
  return apiRequest(`/teams/reporting-manager/${employeeId}`, {
    method: 'PATCH',
    body: { reportingManagerId },
  });
}

// Workday Templates
export async function fetchWorkdayTemplates(): Promise<WorkdayTemplate[]> {
  const res = await apiRequest<{ templates: WorkdayTemplate[] }>('/teams/workday-templates');
  return res.templates;
}

export async function createWorkdayTemplate(input: Partial<WorkdayTemplate>): Promise<WorkdayTemplate> {
  const res = await apiRequest<{ template: WorkdayTemplate }>('/teams/workday-templates', {
    method: 'POST',
    body: input,
  });
  return res.template;
}

export async function updateWorkdayTemplate(
  id: string,
  input: Partial<WorkdayTemplate>
): Promise<WorkdayTemplate> {
  const res = await apiRequest<{ template: WorkdayTemplate }>(`/teams/workday-templates/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return res.template;
}

// Holiday Calendars
export async function fetchHolidayCalendars(): Promise<HolidayCalendar[]> {
  const res = await apiRequest<{ calendars: HolidayCalendar[] }>('/teams/holiday-calendars');
  return res.calendars;
}

export async function createHolidayCalendar(input: Partial<HolidayCalendar>): Promise<HolidayCalendar> {
  const res = await apiRequest<{ calendar: HolidayCalendar }>('/teams/holiday-calendars', {
    method: 'POST',
    body: input,
  });
  return res.calendar;
}

export async function updateHolidayCalendar(
  id: string,
  input: Partial<HolidayCalendar>
): Promise<HolidayCalendar> {
  const res = await apiRequest<{ calendar: HolidayCalendar }>(`/teams/holiday-calendars/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return res.calendar;
}

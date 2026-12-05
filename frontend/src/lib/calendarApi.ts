import { apiRequest } from './apiClient';

export type CalendarActivityCategory =
  | 'Meeting'
  | 'Call'
  | 'Follow-up'
  | 'Deadline'
  | 'Demo'
  | 'Project Task'
  | 'Project Milestone'
  | 'Holiday'
  | 'HR Request';

export interface CalendarActivity {
  id: string;
  sourceType: 'TASK' | 'PROJECT_MILESTONE' | 'PROJECT_DEADLINE' | 'LEAD_FOLLOWUP' | 'HOLIDAY' | 'CALENDAR_EVENT' | 'EMPLOYEE_REQUEST';
  sourceId: string;
  title: string;
  description?: string;
  category: CalendarActivityCategory;
  rawType: string;
  status: string;
  rawStatus: string;
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  isAllDay: boolean;
  ownerId?: string;
  ownerName: string;
  relatedEntity?: {
    entityType: string;
    entityId?: string;
    label: string;
    href: string;
  };
  meetingMode?: 'In Person' | 'Phone' | 'Online';
  meetingLink?: string;
  location?: string;
  phone?: string;
  reminder?: {
    enabled: boolean;
    minutesBefore?: number;
    status?: string;
  };
  canEdit: boolean;
}

export interface CalendarSummaryKpis {
  totalActivities: number;
  todaysMeetings: number;
  followUpsDue: number;
  overdueTasks: number;
}

export interface RelatedRecordOption {
  id: string;
  label: string;
  code?: string;
}

export interface CalendarRelatedRecordsMap {
  Lead: RelatedRecordOption[];
  Deal: RelatedRecordOption[];
  Client: RelatedRecordOption[];
  Project: RelatedRecordOption[];
}

export async function fetchCalendarEvents(params: {
  startDate?: string;
  endDate?: string;
  ownerId?: string;
  activityType?: string;
  status?: string;
  quickFilter?: 'today' | 'upcoming' | 'overdue' | 'completed' | '';
  scopes?: string[];
  savedView?: string;
  search?: string;
}): Promise<{ activities: CalendarActivity[]; kpis: CalendarSummaryKpis }> {
  const qs = new URLSearchParams();
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.ownerId) qs.set('ownerId', params.ownerId);
  if (params.activityType) qs.set('activityType', params.activityType);
  if (params.status) qs.set('status', params.status);
  if (params.quickFilter) qs.set('quickFilter', params.quickFilter);
  if (params.scopes && params.scopes.length > 0) qs.set('scopes', params.scopes.join(','));
  if (params.savedView) qs.set('savedView', params.savedView);
  if (params.search) qs.set('search', params.search);

  return apiRequest<{ activities: CalendarActivity[]; kpis: CalendarSummaryKpis }>(
    `/calendar/events?${qs.toString()}`,
    { method: 'GET' }
  );
}

export async function fetchCalendarRelatedRecords(): Promise<{ records: CalendarRelatedRecordsMap }> {
  return apiRequest<{ records: CalendarRelatedRecordsMap }>('/calendar/related-records', {
    method: 'GET',
  });
}

export interface CalendarAttendanceDay {
  date: string; // YYYY-MM-DD
  status: string;
}

export interface CalendarAttendanceSummary {
  days: CalendarAttendanceDay[];
}

export async function fetchCalendarMyAttendance(params: {
  startDate: string;
  endDate: string;
}): Promise<CalendarAttendanceSummary> {
  const qs = new URLSearchParams();
  qs.set('startDate', params.startDate);
  qs.set('endDate', params.endDate);
  return apiRequest<CalendarAttendanceSummary>(`/calendar/my-attendance?${qs.toString()}`, {
    method: 'GET',
  });
}

export async function scheduleCalendarActivity(input: {
  title: string;
  taskType: 'Follow-up Call' | 'Meeting' | 'Demo' | 'Email' | 'To-Do' | 'Project Task';
  dueDate: string;
  dueTime?: string;
  endTime?: string;
  assignedTo: string;
  assignedToName?: string;
  priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
  description?: string;
  relatedEntity?: {
    entityType: 'Lead' | 'Deal' | 'Client' | 'Project' | 'Prospect' | 'General';
    entityId?: string;
    label?: string;
  };
  reminder?: { enabled: boolean; minutesBefore?: number };
  recurrence?: { enabled: boolean; frequency: 'daily' | 'weekly' | 'monthly' | 'none'; interval?: number };
  meetingMode?: string;
  meetingLink?: string;
  location?: string;
}) {
  return apiRequest<{ activity: any }>('/calendar/activities', {
    method: 'POST',
    body: input,
  });
}

export async function rescheduleCalendarEvent(
  eventId: string,
  payload: { dueDate: string; dueTime?: string }
) {
  return apiRequest<any>(`/calendar/events/${encodeURIComponent(eventId)}/reschedule`, {
    method: 'POST',
    body: payload,
  });
}

export async function completeCalendarEvent(eventId: string) {
  return apiRequest<any>(`/calendar/events/${encodeURIComponent(eventId)}/complete`, {
    method: 'POST',
  });
}

export async function cancelCalendarEvent(eventId: string) {
  return apiRequest<any>(`/calendar/events/${encodeURIComponent(eventId)}/cancel`, {
    method: 'POST',
  });
}

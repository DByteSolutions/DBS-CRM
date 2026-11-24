/**
 * Dream Byte Solutions — CRM Calendar & Scheduling Types
 * Phase 2 — Step 2.8 Complete Calendar & Scheduling Frontend UI
 */

export type CalendarEventType =
  | 'Meeting'
  | 'Client Call'
  | 'Lead Follow-up'
  | 'Deal Follow-up'
  | 'Team Meeting'
  | 'Task Deadline'
  | 'Project Deadline'
  | 'Project Milestone'
  | 'General Reminder';

export const CALENDAR_EVENT_TYPES: readonly CalendarEventType[] = [
  'Meeting',
  'Client Call',
  'Lead Follow-up',
  'Deal Follow-up',
  'Team Meeting',
  'Task Deadline',
  'Project Deadline',
  'Project Milestone',
  'General Reminder',
] as const;

export type EventStatus =
  | 'Scheduled'
  | 'Completed'
  | 'Cancelled'
  | 'Rescheduled';

export const EVENT_STATUSES: readonly EventStatus[] = [
  'Scheduled',
  'Completed',
  'Cancelled',
  'Rescheduled',
] as const;

export type EventPriority = 'Urgent' | 'High' | 'Medium' | 'Low';

export const EVENT_PRIORITIES: readonly EventPriority[] = [
  'Urgent',
  'High',
  'Medium',
  'Low',
] as const;

export interface CalendarParticipant {
  employeeId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: string;
}

export type RelatedCRMModule =
  | 'Lead'
  | 'Deal'
  | 'Client'
  | 'Project'
  | 'Task'
  | 'Prospect'
  | 'General';

export interface RelatedCRMRecord {
  module: RelatedCRMModule;
  id?: string;
  name: string;
  code?: string;
  href?: string;
}

export type CalendarEventAction =
  | 'Event Created'
  | 'Event Rescheduled'
  | 'Event Edited'
  | 'Event Completed'
  | 'Event Cancelled';

export interface CalendarEventActivity {
  id: string;
  eventId: string;
  actorId: string;
  actorName: string;
  action: CalendarEventAction;
  timestamp: string; // Formatted IST (e.g. "24 Nov 2026, 11:30 AM IST")
  previousDate?: string;
  newDate?: string;
  previousTime?: string;
  newTime?: string;
  note?: string;
}

export type CalendarReminder =
  | 'None'
  | 'At_event_time'
  | '15_min_before'
  | '30_min_before'
  | '1_hour_before'
  | '1_day_before';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  type: CalendarEventType;
  status: EventStatus;
  priority: EventPriority;
  isAllDay: boolean;
  date: string; // YYYY-MM-DD
  startTime?: string; // e.g. "02:30 PM"
  endTime?: string; // e.g. "03:15 PM"
  organizerId: string;
  organizerName: string;
  participants: CalendarParticipant[];
  teamId?: string;
  locationOrPlatform?: string;
  meetingUrl?: string;
  relatedRecord?: RelatedCRMRecord;
  reminderPreference?: CalendarReminder;
  isPrivate?: boolean;
  completedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  activities: CalendarEventActivity[];
  createdAt: string;
  updatedAt: string;
}

export interface UnifiedCalendarItem {
  id: string; // Composite key (e.g. `evt-001`, `lead-fu-1`, `task-dl-1`)
  sourceModule: 'Calendar' | 'Lead' | 'Deal' | 'Client' | 'Task' | 'Project';
  sourceId: string;
  title: string;
  description?: string;
  type: CalendarEventType;
  status: EventStatus;
  priority: EventPriority;
  isAllDay: boolean;
  isDeadline: boolean;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  organizerOrAssigneeName: string;
  organizerOrAssigneeId: string;
  participants: string[];
  locationOrPlatform?: string;
  meetingUrl?: string;
  relatedRecord?: RelatedCRMRecord;
  canEdit: boolean;
  canComplete: boolean;
  isPrivate?: boolean;
  href: string;
}

export interface CalendarKpis {
  todayEvents: number;
  upcomingMeetings: number;
  followUpsDueToday: number;
  overdueActions: number;
  tasksDueThisWeek: number;
  completedScheduledActions: number;
}

export type CalendarViewType = 'month' | 'week' | 'agenda';
export type CalendarScope = 'my_calendar' | 'team_calendar';

export interface CalendarFilterState {
  selectedDate: string; // YYYY-MM-DD
  viewMode: CalendarViewType;
  calendarScope: CalendarScope;
  selectedEmployeeId: string | 'All';
  selectedTeamId: string | 'All';
  selectedEventType: CalendarEventType | 'All';
  selectedModule: 'All' | RelatedCRMModule;
  searchQuery: string;
}

export interface CreateEventInput {
  title: string;
  description?: string;
  type: CalendarEventType;
  priority: EventPriority;
  isAllDay?: boolean;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  participantEmployeeIds: string[];
  teamId?: string;
  locationOrPlatform?: string;
  meetingUrl?: string;
  relatedRecord?: RelatedCRMRecord;
  reminderPreference?: CalendarReminder;
  isPrivate?: boolean;
}

export interface UpdateEventInput {
  title?: string;
  description?: string;
  type?: CalendarEventType;
  priority?: EventPriority;
  isAllDay?: boolean;
  date?: string;
  startTime?: string;
  endTime?: string;
  participantEmployeeIds?: string[];
  teamId?: string;
  locationOrPlatform?: string;
  meetingUrl?: string;
  relatedRecord?: RelatedCRMRecord;
  reminderPreference?: CalendarReminder;
  isPrivate?: boolean;
  status?: EventStatus;
  rescheduleReason?: string;
}

export interface ScheduleConflictWarningInfo {
  hasConflict: boolean;
  conflictingEventId?: string;
  conflictingEventTitle?: string;
  conflictingEmployeeName?: string;
  timeSlot?: string;
  isPrivateWarning?: boolean;
}

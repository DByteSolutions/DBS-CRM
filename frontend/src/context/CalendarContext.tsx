'use client';

import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import {
  CalendarEvent,
  UnifiedCalendarItem,
  CalendarKpis,
  CalendarFilterState,
  CreateEventInput,
  UpdateEventInput,
  ScheduleConflictWarningInfo,
  CalendarParticipant,
} from '@/types/calendar';
import { INITIAL_CALENDAR_EVENTS } from '@/mocks/calendar';
import {
  CANONICAL_TODAY_STR,
  buildUnifiedCalendarItems,
  checkScheduleConflict,
  getWeekDates,
} from '@/lib/calendarSelectors';
import { getFormattedCurrentIST, normalizeDateToISO } from '@/lib/taskSelectors';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useLeads } from '@/context/LeadContext';
import { useDeals } from '@/context/DealContext';
import { useClients } from '@/context/ClientContext';
import { useTeam } from '@/context/TeamContext';
import { useTasks } from '@/context/TaskContext';
import { useProjects } from '@/context/ProjectContext';

interface CalendarContextType {
  events: CalendarEvent[];
  unifiedItems: UnifiedCalendarItem[];
  kpis: CalendarKpis;
  filterState: CalendarFilterState;
  setFilterState: React.Dispatch<React.SetStateAction<CalendarFilterState>>;
  resetFilters: () => void;
  canViewTeamCalendar: boolean;
  getEventById: (id: string) => CalendarEvent | undefined;
  createEvent: (input: CreateEventInput) => CalendarEvent;
  updateEvent: (eventId: string, updates: UpdateEventInput) => void;
  rescheduleEvent: (
    eventId: string,
    newDate: string,
    newStartTime?: string,
    newEndTime?: string,
    reason?: string
  ) => void;
  cancelEvent: (eventId: string, reason?: string) => void;
  completeEvent: (eventId: string) => void;
  completeCalendarItem: (itemId: string) => void;
  checkConflict: (
    date: string,
    startTime: string,
    endTime: string,
    employeeIds: string[],
    excludeEventId?: string
  ) => ScheduleConflictWarningInfo;
}

const DEFAULT_FILTER_STATE: CalendarFilterState = {
  selectedDate: CANONICAL_TODAY_STR,
  viewMode: 'month',
  calendarScope: 'my_calendar',
  selectedEmployeeId: 'All',
  selectedTeamId: 'All',
  selectedEventType: 'All',
  selectedModule: 'All',
  searchQuery: '',
};

const CalendarContext = createContext<CalendarContextType | undefined>(undefined);

export function CalendarProvider({ children }: { children: React.ReactNode }) {
  const { role, mockUser } = useRolePreview();
  const { leads, completeFollowUp: completeLeadFollowUp } = useLeads();
  const { deals } = useDeals();
  const { clients } = useClients();
  const { tasks, completeTask } = useTasks();
  const { employees, getEmployeeById } = useTeam();
  const { projects, updateMilestone } = useProjects();

  const [events, setEvents] = useState<CalendarEvent[]>(INITIAL_CALENDAR_EVENTS);
  const [filterState, setFilterState] = useState<CalendarFilterState>(DEFAULT_FILTER_STATE);

  // Manager privileges for team calendar
  const canViewTeamCalendar = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'PROJECT_MANAGER' || role === 'HR';
  }, [role]);

  // Current actor identity helper
  const getCurrentActor = useCallback(() => {
    if (role === 'SALES_MANAGER') return { id: 'emp-priya', name: 'Priya Patel', role: 'Sales Manager' };
    if (role === 'PROJECT_MANAGER') return { id: 'emp-rohan', name: 'Rohan Mehta', role: 'Solutions Architect' };
    if (role === 'HR') return { id: 'emp-neha', name: 'Neha Kapoor', role: 'HR Lead' };
    if (role === 'FINANCE') return { id: 'emp-vikram', name: 'Vikram Malhotra', role: 'Finance Controller' };
    if (role === 'SUPER_ADMIN') return { id: 'emp-aditya', name: 'Aditya Sharma', role: 'CEO / Super Admin' };
    const matched = employees.find((e) => e.workEmail === mockUser.email || e.fullName === mockUser.name);
    return matched
      ? { id: matched.id, name: matched.fullName, role: matched.designation }
      : { id: 'emp-ananya', name: 'Ananya Gupta', role: 'Senior BD Executive' };
  }, [role, mockUser, employees]);

  // Reset filters
  const resetFilters = useCallback(() => {
    setFilterState(DEFAULT_FILTER_STATE);
  }, []);

  // Get event by ID
  const getEventById = useCallback(
    (id: string) => {
      return events.find((e) => e.id === id);
    },
    [events]
  );

  // Check Schedule Conflict
  const checkConflict = useCallback(
    (
      date: string,
      startTime: string,
      endTime: string,
      employeeIds: string[],
      excludeEventId?: string
    ): ScheduleConflictWarningInfo => {
      return checkScheduleConflict(
        date,
        startTime,
        endTime,
        employeeIds,
        events,
        excludeEventId
      );
    },
    [events]
  );

  // Create Event
  const createEvent = useCallback(
    (input: CreateEventInput): CalendarEvent => {
      const actor = getCurrentActor();
      const newId = `evt-${Date.now().toString().slice(-4)}`;
      const nowFormatted = getFormattedCurrentIST();

      const participants: CalendarParticipant[] = input.participantEmployeeIds.map((id) => {
        const emp = getEmployeeById(id);
        return {
          employeeId: id,
          name: emp ? emp.fullName : id,
          email: emp ? emp.workEmail : `${id}@dreambyte.in`,
          role: emp ? emp.designation : 'Staff',
        };
      });

      // Always include organizer in participants if not present
      if (!participants.some((p) => p.employeeId === actor.id)) {
        participants.unshift({
          employeeId: actor.id,
          name: actor.name,
          email: `${actor.id}@dreambyte.in`,
          role: actor.role,
        });
      }

      const newEvent: CalendarEvent = {
        id: newId,
        title: input.title.trim(),
        description: input.description?.trim(),
        type: input.type,
        status: 'Scheduled',
        priority: input.priority,
        isAllDay: !!input.isAllDay,
        date: input.date,
        startTime: input.isAllDay ? undefined : input.startTime,
        endTime: input.isAllDay ? undefined : input.endTime,
        organizerId: actor.id,
        organizerName: actor.name,
        participants,
        teamId: input.teamId,
        locationOrPlatform: input.locationOrPlatform,
        meetingUrl: input.meetingUrl,
        relatedRecord: input.relatedRecord,
        reminderPreference: input.reminderPreference || 'None',
        isPrivate: !!input.isPrivate,
        activities: [
          {
            id: `act-${newId}-created`,
            eventId: newId,
            actorId: actor.id,
            actorName: actor.name,
            action: 'Event Created',
            timestamp: nowFormatted,
            note: `Scheduled ${input.type} for ${input.date}`,
          },
        ],
        createdAt: nowFormatted,
        updatedAt: nowFormatted,
      };

      setEvents((prev) => [newEvent, ...prev]);
      return newEvent;
    },
    [getCurrentActor, getEmployeeById]
  );

  // Update Event
  const updateEvent = useCallback(
    (eventId: string, updates: UpdateEventInput) => {
      const actor = getCurrentActor();
      const nowFormatted = getFormattedCurrentIST();

      setEvents((prev) =>
        prev.map((e) => {
          if (e.id !== eventId) return e;

          const newActivities = [...e.activities];

          // Log edit event
          newActivities.unshift({
            id: `act-${eventId}-edit-${Date.now()}`,
            eventId,
            actorId: actor.id,
            actorName: actor.name,
            action: 'Event Edited',
            timestamp: nowFormatted,
            note: updates.rescheduleReason || 'Updated event specifications',
          });

          let updatedParticipants = e.participants;
          if (updates.participantEmployeeIds) {
            updatedParticipants = updates.participantEmployeeIds.map((id) => {
              const emp = getEmployeeById(id);
              return {
                employeeId: id,
                name: emp ? emp.fullName : id,
                email: emp ? emp.workEmail : `${id}@dreambyte.in`,
                role: emp ? emp.designation : 'Staff',
              };
            });
          }

          return {
            ...e,
            title: updates.title !== undefined ? updates.title.trim() : e.title,
            description: updates.description !== undefined ? updates.description.trim() : e.description,
            type: updates.type || e.type,
            priority: updates.priority || e.priority,
            isAllDay: updates.isAllDay !== undefined ? updates.isAllDay : e.isAllDay,
            date: updates.date || e.date,
            startTime: updates.startTime !== undefined ? updates.startTime : e.startTime,
            endTime: updates.endTime !== undefined ? updates.endTime : e.endTime,
            participants: updatedParticipants,
            teamId: updates.teamId !== undefined ? updates.teamId : e.teamId,
            locationOrPlatform: updates.locationOrPlatform !== undefined ? updates.locationOrPlatform : e.locationOrPlatform,
            meetingUrl: updates.meetingUrl !== undefined ? updates.meetingUrl : e.meetingUrl,
            relatedRecord: updates.relatedRecord !== undefined ? updates.relatedRecord : e.relatedRecord,
            reminderPreference: updates.reminderPreference || e.reminderPreference,
            isPrivate: updates.isPrivate !== undefined ? updates.isPrivate : e.isPrivate,
            status: updates.status || e.status,
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor, getEmployeeById]
  );

  // Reschedule Event
  const rescheduleEvent = useCallback(
    (
      eventId: string,
      newDate: string,
      newStartTime?: string,
      newEndTime?: string,
      reason?: string
    ) => {
      const actor = getCurrentActor();
      const nowFormatted = getFormattedCurrentIST();

      setEvents((prev) =>
        prev.map((e) => {
          if (e.id !== eventId) return e;

          const newActivities = [
            {
              id: `act-${eventId}-resched-${Date.now()}`,
              eventId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Event Rescheduled' as const,
              timestamp: nowFormatted,
              previousDate: e.date,
              newDate,
              previousTime: e.startTime,
              newTime: newStartTime,
              note: reason || 'Rescheduled event appointment',
            },
            ...e.activities,
          ];

          return {
            ...e,
            date: newDate,
            startTime: newStartTime !== undefined ? newStartTime : e.startTime,
            endTime: newEndTime !== undefined ? newEndTime : e.endTime,
            status: 'Rescheduled',
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor]
  );

  // Cancel Event
  const cancelEvent = useCallback(
    (eventId: string, reason?: string) => {
      const actor = getCurrentActor();
      const nowFormatted = getFormattedCurrentIST();

      setEvents((prev) =>
        prev.map((e) => {
          if (e.id !== eventId) return e;

          const newActivities = [
            {
              id: `act-${eventId}-cancel-${Date.now()}`,
              eventId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Event Cancelled' as const,
              timestamp: nowFormatted,
              note: reason || 'Cancelled scheduled event',
            },
            ...e.activities,
          ];

          return {
            ...e,
            status: 'Cancelled',
            cancelledAt: nowFormatted,
            cancellationReason: reason,
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor]
  );

  // Complete Event
  const completeEvent = useCallback(
    (eventId: string) => {
      const actor = getCurrentActor();
      const nowFormatted = getFormattedCurrentIST();

      setEvents((prev) =>
        prev.map((e) => {
          if (e.id !== eventId) return e;

          const newActivities = [
            {
              id: `act-${eventId}-complete-${Date.now()}`,
              eventId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Event Completed' as const,
              timestamp: nowFormatted,
            },
            ...e.activities,
          ];

          return {
            ...e,
            status: 'Completed',
            completedAt: nowFormatted,
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor]
  );

  // Complete Unified Calendar Item (dispatches to correct owning context)
  const completeCalendarItem = useCallback(
    (itemId: string) => {
      if (itemId.startsWith('task-')) {
        const taskId = itemId.replace('task-', '');
        completeTask(taskId);
      } else if (itemId.startsWith('lead-')) {
        for (const l of leads) {
          const matchedFu = l.followUps?.find((fu) => itemId.includes(fu.id));
          if (matchedFu) {
            completeLeadFollowUp(l.id, matchedFu.id);
            return;
          }
        }
      } else if (itemId.startsWith('prj-ms-')) {
        for (const p of projects) {
          const ms = p.milestones.find((m) => itemId.includes(m.id));
          if (ms) {
            updateMilestone(p.id, ms.id, { status: 'Completed' });
            return;
          }
        }
      } else {
        completeEvent(itemId);
      }
    },
    [leads, projects, completeLeadFollowUp, completeTask, completeEvent, updateMilestone]
  );

  // Unified Calendar Items
  const unifiedItems = useMemo(() => {
    return buildUnifiedCalendarItems(events, leads, deals, clients, tasks, projects);
  }, [events, leads, deals, clients, tasks, projects]);

  // Compute Data-Driven KPIs
  const kpis: CalendarKpis = useMemo(() => {
    const actor = getCurrentActor();
    // Scope items by user role if Employee
    const visibleItems = role === 'EMPLOYEE'
      ? unifiedItems.filter(
          (item) =>
            item.organizerOrAssigneeId === actor.id ||
            item.participants.includes(actor.name) ||
            (!item.isPrivate && item.type === 'Team Meeting')
        )
      : unifiedItems;

    const todayStr = CANONICAL_TODAY_STR;
    const currentWeekDays = getWeekDates(todayStr);

    const todayEvents = visibleItems.filter(
      (item) => item.date === todayStr && item.status !== 'Cancelled'
    ).length;

    const upcomingMeetings = visibleItems.filter(
      (item) =>
        (item.type === 'Meeting' || item.type === 'Client Call' || item.type === 'Team Meeting') &&
        item.date >= todayStr &&
        item.status === 'Scheduled'
    ).length;

    const followUpsDueToday = visibleItems.filter(
      (item) =>
        (item.type === 'Lead Follow-up' || item.type === 'Deal Follow-up' || item.type === 'Client Call') &&
        item.date === todayStr &&
        item.status !== 'Completed' &&
        item.status !== 'Cancelled'
    ).length;

    // Strict invariant: Completed and Cancelled items NEVER count as overdue
    const overdueActions = visibleItems.filter(
      (item) =>
        item.date < todayStr &&
        item.status !== 'Completed' &&
        item.status !== 'Cancelled'
    ).length;

    const tasksDueThisWeek = visibleItems.filter(
      (item) =>
        item.type === 'Task Deadline' &&
        currentWeekDays.includes(item.date) &&
        item.status !== 'Completed'
    ).length;

    const completedScheduledActions = visibleItems.filter(
      (item) => item.status === 'Completed'
    ).length;

    return {
      todayEvents,
      upcomingMeetings,
      followUpsDueToday,
      overdueActions,
      tasksDueThisWeek,
      completedScheduledActions,
    };
  }, [unifiedItems, role, getCurrentActor]);

  return (
    <CalendarContext.Provider
      value={{
        events,
        unifiedItems,
        kpis,
        filterState,
        setFilterState,
        resetFilters,
        canViewTeamCalendar,
        getEventById,
        createEvent,
        updateEvent,
        rescheduleEvent,
        cancelEvent,
        completeEvent,
        completeCalendarItem,
        checkConflict,
      }}
    >
      {children}
    </CalendarContext.Provider>
  );
}

export function useCalendar() {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error('useCalendar must be used within a CalendarProvider');
  }
  return context;
}

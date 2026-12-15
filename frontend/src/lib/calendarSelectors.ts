/**
 * Dream Byte Solutions — Calendar Selectors, Date Helpers & Conflict Detection
 * Timezone: Asia/Kolkata (IST)
 */

import {
  CalendarEvent,
  UnifiedCalendarItem,
  ScheduleConflictWarningInfo,
  CalendarEventType,
} from '@/types/calendar';
import { Lead } from '@/types/leads';
import { Deal } from '@/types/deals';
import { Client } from '@/types/clients';
import { Task } from '@/types/tasks';
import { Project } from '@/types/projects';
import { normalizeDateToISO } from '@/lib/taskSelectors';

export const CANONICAL_TODAY_STR = '2026-11-24';

/**
 * Returns the current runtime date in Asia/Kolkata (IST), falling back to CANONICAL_TODAY_STR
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
 * Parses time string (e.g. "02:30 PM", "2:30 PM", "14:30") to minutes from midnight.
 */
export function timeToMinutes(timeStr?: string): number | null {
  if (!timeStr || !timeStr.trim()) return null;

  const trimmed = timeStr.trim().toUpperCase();

  // Format: "HH:MM AM/PM" or "H:MM AM/PM"
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = parseInt(match12[2], 10);
    const modifier = match12[3];

    if (modifier === 'PM' && hours < 12) hours += 12;
    if (modifier === 'AM' && hours === 12) hours = 0;

    return hours * 60 + minutes;
  }

  // Fallback 24-hour format: "HH:MM"
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const minutes = parseInt(match24[2], 10);
    return hours * 60 + minutes;
  }

  return null;
}

/**
 * Checks for schedule conflicts when assigning employees to timed events.
 */
export function checkScheduleConflict(
  targetDate: string,
  startTime: string,
  endTime: string,
  employeeIds: string[],
  existingEvents: CalendarEvent[],
  excludeEventId?: string
): ScheduleConflictWarningInfo {
  const startMins = timeToMinutes(startTime);
  const endMins = timeToMinutes(endTime);

  if (startMins === null || endMins === null || startMins >= endMins) {
    return { hasConflict: false };
  }

  const targetDateIso = normalizeDateToISO(targetDate);
  if (!targetDateIso) return { hasConflict: false };

  // Check against active, non-cancelled timed events on the same date
  for (const evt of existingEvents) {
    if (evt.id === excludeEventId) continue;
    if (evt.status === 'Cancelled') continue;
    if (evt.isAllDay) continue;

    const evtDateIso = normalizeDateToISO(evt.date);
    if (evtDateIso !== targetDateIso) continue;

    const evtStartMins = timeToMinutes(evt.startTime);
    const evtEndMins = timeToMinutes(evt.endTime);

    if (evtStartMins === null || evtEndMins === null) continue;

    // Time overlap check: startA < endB && startB < endA
    const isOverlapping = startMins < evtEndMins && evtStartMins < endMins;
    if (!isOverlapping) continue;

    // Check if any participant matches
    for (const empId of employeeIds) {
      const isParticipant =
        evt.organizerId === empId ||
        evt.participants.some((p) => p.employeeId === empId);

      if (isParticipant) {
        const participantObj = evt.participants.find((p) => p.employeeId === empId);
        const employeeName =
          evt.organizerId === empId
            ? evt.organizerName
            : participantObj?.name || 'Assigned Staff';

        if (evt.isPrivate) {
          return {
            hasConflict: true,
            conflictingEventId: evt.id,
            conflictingEmployeeName: employeeName,
            timeSlot: `${evt.startTime} - ${evt.endTime}`,
            isPrivateWarning: true,
          };
        }

        return {
          hasConflict: true,
          conflictingEventId: evt.id,
          conflictingEventTitle: evt.title,
          conflictingEmployeeName: employeeName,
          timeSlot: `${evt.startTime} - ${evt.endTime}`,
          isPrivateWarning: false,
        };
      }
    }
  }

  return { hasConflict: false };
}

export interface CalendarDayCell {
  dateStr: string; // YYYY-MM-DD
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  isWeeklyOff: boolean;
}

/**
 * Builds standard 35 or 42 day month grid (Sunday to Saturday).
 * weeklyOffDays: array of day indexes (0=Sun, 1=Mon, ..., 6=Sat) that are non-working
 */
export function buildMonthGrid(year: number, monthIndex: number, weeklyOffDays: number[] = [0]): CalendarDayCell[] {
  const cells: CalendarDayCell[] = [];

  // First day of month
  const firstDay = new Date(year, monthIndex, 1);
  const firstDayOfWeek = firstDay.getDay(); // 0 for Sunday

  // Days in current month
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  // Days in previous month
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  // 1. Previous month padding
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    const prevMonth = monthIndex === 0 ? 12 : monthIndex;
    const prevYear = monthIndex === 0 ? year - 1 : year;
    const dateStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({
      dateStr,
      dayNumber: day,
      isCurrentMonth: false,
      isToday: dateStr === CANONICAL_TODAY_STR,
      isWeekend: false,
      isWeeklyOff: false,
    });
  }

  // 2. Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayOfWeek = new Date(year, monthIndex, day).getDay();
    cells.push({
      dateStr,
      dayNumber: day,
      isCurrentMonth: true,
      isToday: dateStr === CANONICAL_TODAY_STR,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      isWeeklyOff: weeklyOffDays.includes(dayOfWeek),
    });
  }

  // 3. Next month padding to fill complete weeks (multiple of 7)
  const remaining = 7 - (cells.length % 7);
  if (remaining < 7) {
    for (let day = 1; day <= remaining; day++) {
      const nextMonth = monthIndex === 11 ? 1 : monthIndex + 2;
      const nextYear = monthIndex === 11 ? year + 1 : year;
      const dateStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({
        dateStr,
        dayNumber: day,
        isCurrentMonth: false,
        isToday: dateStr === CANONICAL_TODAY_STR,
        isWeekend: false,
        isWeeklyOff: false,
      });
    }
  }

  return cells;
}

/**
 * Returns 7 days of the week containing the reference date.
 */
export function getWeekDates(referenceDateStr: string): string[] {
  const iso = normalizeDateToISO(referenceDateStr) || CANONICAL_TODAY_STR;
  const [y, m, d] = iso.split('-').map(Number);
  const refDate = new Date(y, m - 1, d);

  const dayOfWeek = refDate.getDay(); // 0 is Sunday
  const startSunday = new Date(refDate);
  startSunday.setDate(refDate.getDate() - dayOfWeek);

  const week: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(startSunday);
    cur.setDate(startSunday.getDate() + i);
    const yr = cur.getFullYear();
    const mo = String(cur.getMonth() + 1).padStart(2, '0');
    const dy = String(cur.getDate()).padStart(2, '0');
    week.push(`${yr}-${mo}-${dy}`);
  }

  return week;
}

/**
 * Consolidates CalendarEvents, Leads follow-ups, Deals follow-ups, Clients follow-ups,
 * and Task deadlines into a single, deduplicated, stable UnifiedCalendarItem array.
 */
export function buildUnifiedCalendarItems(
  calendarEvents: CalendarEvent[],
  leads: Lead[],
  deals: Deal[],
  clients: Client[],
  tasks: Task[],
  projects: Project[] = []
): UnifiedCalendarItem[] {
  const items: UnifiedCalendarItem[] = [];
  const seenIds = new Set<string>();

  // 1. Calendar-owned events
  for (const evt of calendarEvents) {
    if (seenIds.has(evt.id)) continue;
    seenIds.add(evt.id);

    items.push({
      id: evt.id,
      sourceModule: 'Calendar',
      sourceId: evt.id,
      title: evt.title,
      description: evt.description,
      type: evt.type,
      status: evt.status,
      priority: evt.priority,
      isAllDay: evt.isAllDay,
      isDeadline: false,
      date: normalizeDateToISO(evt.date) || evt.date,
      startTime: evt.startTime,
      endTime: evt.endTime,
      organizerOrAssigneeName: evt.organizerName,
      organizerOrAssigneeId: evt.organizerId,
      participants: evt.participants.map((p) => p.name),
      locationOrPlatform: evt.locationOrPlatform,
      meetingUrl: evt.meetingUrl,
      relatedRecord: evt.relatedRecord,
      canEdit: true,
      canComplete: true,
      isPrivate: evt.isPrivate,
      href: `/calendar`,
    });
  }

  // 2. Task Deadlines from TaskContext
  for (const task of tasks) {
    const uniqueKey = `task-${task.id}`;
    if (seenIds.has(uniqueKey)) continue;
    seenIds.add(uniqueKey);

    const isTaskCompleted = task.status === 'Completed';

    items.push({
      id: uniqueKey,
      sourceModule: 'Task',
      sourceId: task.id,
      title: `[Task Due] ${task.title}`,
      description: task.description,
      type: 'Task Deadline',
      status: isTaskCompleted ? 'Completed' : task.status === 'Cancelled' ? 'Cancelled' : 'Scheduled',
      priority: task.priority,
      isAllDay: !task.dueTime,
      isDeadline: true,
      date: normalizeDateToISO(task.dueDate) || '2026-11-24',
      startTime: task.dueTime,
      endTime: undefined,
      organizerOrAssigneeName: task.assignedEmployeeName,
      organizerOrAssigneeId: task.assignedEmployeeId,
      participants: [task.assignedEmployeeName],
      locationOrPlatform: 'CRM Deliverable',
      relatedRecord: task.relatedEntity
        ? {
            module: task.relatedEntity.type as any,
            name: task.relatedEntity.name,
            href: task.relatedEntity.href,
          }
        : undefined,
      canEdit: false, // Edited via Tasks module
      canComplete: true,
      isPrivate: false,
      href: `/tasks/${task.id}`,
    });
  }

  // 3. Lead Follow-ups from LeadContext
  for (const lead of leads) {
    if (lead.followUps && lead.followUps.length > 0) {
      for (const fu of lead.followUps) {
        const uniqueKey = `lead-${lead.id}-${fu.id}`;
        if (seenIds.has(uniqueKey)) continue;
        seenIds.add(uniqueKey);

        const isCompleted = fu.status === 'Completed' || !!fu.completedAt;

        items.push({
          id: uniqueKey,
          sourceModule: 'Lead',
          sourceId: lead.id,
          title: `[Lead Follow-up] ${fu.title || lead.companyName}`,
          description: fu.notes || lead.notes,
          type: 'Lead Follow-up',
          status: isCompleted ? 'Completed' : 'Scheduled',
          priority: lead.priority,
          isAllDay: !fu.time,
          isDeadline: true,
          date: normalizeDateToISO(fu.dueDate) || '2026-11-24',
          startTime: fu.time || '11:00 AM',
          organizerOrAssigneeName: fu.assignedTo?.name || lead.assignedTo.name,
          organizerOrAssigneeId: fu.assignedTo?.id || lead.assignedTo.id,
          participants: [lead.contactPerson.name, fu.assignedTo?.name || lead.assignedTo.name],
          locationOrPlatform: 'Client Interaction',
          relatedRecord: {
            module: 'Lead',
            id: lead.id,
            name: lead.companyName,
            href: `/leads/${lead.id}`,
          },
          canEdit: false,
          canComplete: true,
          isPrivate: false,
          href: `/leads/${lead.id}`,
        });
      }
    }
  }

  // 4. Deal Follow-ups from DealContext
  for (const deal of deals) {
    if (deal.nextFollowUpDate && deal.stage !== 'Won' && deal.stage !== 'Lost') {
      const uniqueKey = `deal-${deal.id}`;
      if (seenIds.has(uniqueKey)) continue;
      seenIds.add(uniqueKey);

      items.push({
        id: uniqueKey,
        sourceModule: 'Deal',
        sourceId: deal.id,
        title: `[Deal Negotiation] ${deal.title}`,
        description: `Stage: ${deal.stage}. Expected Close: ${deal.expectedClosingDate}.`,
        type: 'Deal Follow-up',
        status: 'Scheduled',
        priority: deal.priority,
        isAllDay: !deal.nextFollowUpTime,
        isDeadline: true,
        date: normalizeDateToISO(deal.nextFollowUpDate) || '2026-11-25',
        startTime: deal.nextFollowUpTime || '02:30 PM',
        organizerOrAssigneeName: deal.salesOwner.name,
        organizerOrAssigneeId: deal.salesOwner.id,
        participants: [deal.salesOwner.name, deal.contactPerson.fullName],
        locationOrPlatform: 'Sales Negotiation',
        relatedRecord: {
          module: 'Deal',
          id: deal.id,
          name: deal.companyName,
          href: `/deals/${deal.id}`,
        },
        canEdit: false,
        canComplete: false, // Read-only / links to deal
        isPrivate: false,
        href: `/deals/${deal.id}`,
      });
    }
  }

  // 5. Client Follow-ups from ClientContext
  for (const client of clients) {
    const followUpAct = client.activities.find((a) => a.followUpDate);
    if (followUpAct?.followUpDate) {
      const uniqueKey = `client-${client.id}-${followUpAct.id}`;
      if (seenIds.has(uniqueKey)) continue;
      seenIds.add(uniqueKey);

      items.push({
        id: uniqueKey,
        sourceModule: 'Client',
        sourceId: client.id,
        title: `[Client Check-in] ${followUpAct.nextAction || client.companyName}`,
        description: followUpAct.details,
        type: 'Client Call',
        status: 'Scheduled',
        priority: client.status === 'On Hold' ? 'High' : 'Medium',
        isAllDay: false,
        isDeadline: true,
        date: normalizeDateToISO(followUpAct.followUpDate) || '2026-11-24',
        startTime: '02:00 PM',
        organizerOrAssigneeName: client.accountManager.name,
        organizerOrAssigneeId: client.accountManager.id,
        participants: [client.accountManager.name, client.primaryContact.fullName],
        locationOrPlatform: 'Account Review',
        relatedRecord: {
          module: 'Client',
          id: client.id,
          name: client.companyName,
          href: `/clients/${client.id}`,
        },
        canEdit: false,
        canComplete: false,
        isPrivate: false,
        href: `/clients/${client.id}`,
      });
    }
  }

  // 6. Project & Milestone Deadlines from ProjectContext
  for (const prj of projects) {
    // Project Target Deadline
    if (prj.targetDeadline) {
      const uniqueKey = `prj-deadline-${prj.id}`;
      if (!seenIds.has(uniqueKey)) {
        seenIds.add(uniqueKey);
        items.push({
          id: uniqueKey,
          sourceModule: 'Project',
          sourceId: prj.id,
          title: `[Project Deadline] ${prj.name}`,
          description: `Status: ${prj.status} • Category: ${prj.serviceCategory}`,
          type: 'Project Deadline',
          status:
            prj.status === 'Completed'
              ? 'Completed'
              : prj.status === 'Cancelled'
              ? 'Cancelled'
              : 'Scheduled',
          priority: prj.priority,
          isAllDay: true,
          isDeadline: true,
          date: normalizeDateToISO(prj.targetDeadline) || prj.targetDeadline,
          organizerOrAssigneeName: prj.projectManagerName,
          organizerOrAssigneeId: prj.projectManagerId,
          participants: [prj.projectManagerName, prj.clientName],
          locationOrPlatform: 'Operations Delivery',
          relatedRecord: {
            module: 'Project',
            id: prj.id,
            name: prj.name,
            href: `/projects/${prj.id}`,
          },
          canEdit: false,
          canComplete: false,
          isPrivate: false,
          href: `/projects/${prj.id}`,
        });
      }
    }

    // Milestones
    for (const ms of prj.milestones) {
      if (ms.targetDate) {
        const uniqueKey = `prj-ms-${prj.id}-${ms.id}`;
        if (!seenIds.has(uniqueKey)) {
          seenIds.add(uniqueKey);
          items.push({
            id: uniqueKey,
            sourceModule: 'Project',
            sourceId: prj.id,
            title: `[Milestone] ${ms.title} (${prj.projectCode})`,
            description:
              ms.description ||
              `Deliverables: ${ms.deliverables?.filter((d) => d.isCompleted).length || 0}/${
                ms.deliverables?.length || 0
              } complete`,
            type: 'Project Milestone',
            status: ms.status === 'Completed' ? 'Completed' : 'Scheduled',
            priority: prj.priority,
            isAllDay: true,
            isDeadline: true,
            date: normalizeDateToISO(ms.targetDate) || ms.targetDate,
            organizerOrAssigneeName: ms.assignedOwnerName,
            organizerOrAssigneeId: ms.assignedOwnerId,
            participants: [ms.assignedOwnerName, prj.projectManagerName],
            locationOrPlatform: 'Milestone Review',
            relatedRecord: {
              module: 'Project',
              id: prj.id,
              name: prj.name,
              href: `/projects/${prj.id}`,
            },
            canEdit: false,
            canComplete: ms.status !== 'Completed',
            isPrivate: false,
            href: `/projects/${prj.id}`,
          });
        }
      }
    }
  }

  // Sort chronological: date ascending, then startTime
  return items.sort((a, b) => {
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }
    const aMins = timeToMinutes(a.startTime) ?? 0;
    const bMins = timeToMinutes(b.startTime) ?? 0;
    return aMins - bMins;
  });
}

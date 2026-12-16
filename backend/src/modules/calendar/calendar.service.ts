import { Types } from 'mongoose';
import {
  TaskModel,
  ProjectModel,
  CalendarEventModel,
} from '../../models/projects/index.js';
import { LeadModel, ClientModel, DealModel } from '../../models/crm/index.js';
import { EmployeeModel, TeamMembershipModel } from '../../models/identity/index.js';
import { HolidayModel } from '../../models/system/index.js';
import { EmployeeRequestModel } from '../../models/hr/index.js';
import {
  createTask,
  updateTask,
  completeTask,
} from '../tasks/task.service.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';

const TIMEZONE = 'Asia/Kolkata';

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

export interface CalendarActivityDTO {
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
  date: string; // YYYY-MM-DD in Asia/Kolkata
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

export interface CalendarActor {
  userId: string;
  employeeId?: Types.ObjectId;
  role: string;
  fullName: string;
}

export function getTodayKolkataStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function formatKolkataDateStr(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function formatKolkataTimeStr(d: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

function addMinutesToTime(timeStr: string | undefined, minutesToAdd = 30): string | undefined {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return undefined;
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + minutesToAdd;
  const nh = Math.floor((total % 1440) / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function mapTaskTypeToCategory(taskType: string): CalendarActivityCategory {
  switch (taskType) {
    case 'Meeting':
      return 'Meeting';
    case 'Follow-up Call':
      return 'Follow-up';
    case 'Demo':
      return 'Demo';
    case 'Project Task':
      return 'Project Task';
    case 'Email':
      return 'Follow-up';
    default:
      return 'Call';
  }
}

function buildEntityHref(entityType?: string, entityId?: string | null): string {
  if (!entityType) return '/tasks';
  const idPart = entityId ? `/${entityId}` : '';
  switch (entityType) {
    case 'Lead':
      return `/leads${idPart}`;
    case 'Deal':
      return `/deals${idPart}`;
    case 'Client':
      return `/clients${idPart}`;
    case 'Project':
      return `/projects${idPart}`;
    case 'Prospect':
      return `/data-collection`;
    default:
      return '/tasks';
  }
}

function mapTaskDisplayStatus(status: string, dueDate: string, todayStr: string): string {
  if (status === 'Completed') return 'Completed';
  if (status === 'Cancelled') return 'Cancelled';
  if (dueDate < todayStr) return 'Overdue';
  if (status === 'In Progress') return 'Confirmed';
  if (status === 'In Review') return 'Scheduled';
  return 'Pending';
}

export interface QueryCalendarParams {
  startDate?: string;
  endDate?: string;
  ownerId?: string;
  activityType?: string;
  status?: string;
  quickFilter?: 'today' | 'upcoming' | 'overdue' | 'completed' | '';
  scopes?: string[]; // ['my', 'team', 'clients', 'projects']
  savedView?: string;
  search?: string;
}

export async function getCalendarActivities(
  params: QueryCalendarParams,
  actor: CalendarActor
): Promise<{
  activities: CalendarActivityDTO[];
  kpis: {
    totalActivities: number;
    todaysMeetings: number;
    followUpsDue: number;
    overdueTasks: number;
  };
}> {
  const todayStr = getTodayKolkataStr();
  const isPrivileged = ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'HR'].includes(actor.role);

  // Determine team member employee IDs if team scope is active
  let teamMemberIds: Types.ObjectId[] = [];
  if (actor.employeeId && params.scopes?.includes('team')) {
    const myMemberships = await TeamMembershipModel.find({
      employeeId: actor.employeeId,
      isActive: true,
    })
      .select('teamId')
      .lean();
    const teamIds = myMemberships.map((m: any) => m.teamId);
    if (teamIds.length > 0) {
      const peerMemberships = await TeamMembershipModel.find({
        teamId: { $in: teamIds },
        isActive: true,
      })
        .select('employeeId')
        .lean();
      teamMemberIds = peerMemberships.map((m: any) => m.employeeId);
    }
  }

  // 1. Query canonical Tasks (includes Meetings, Follow-ups, Demos, Calls, Project Tasks)
  const taskFilter: any = { isDeleted: false };
  if (params.startDate || params.endDate) {
    taskFilter.dueDate = {};
    if (params.startDate) taskFilter.dueDate.$gte = params.startDate;
    if (params.endDate) taskFilter.dueDate.$lte = params.endDate;
  }

  if (!isPrivileged && actor.employeeId) {
    taskFilter.$or = [
      { assignedTo: actor.employeeId },
      { createdByEmployeeId: actor.employeeId },
      { 'participants.employeeId': actor.employeeId },
    ];
  } else if (params.ownerId && params.ownerId !== 'All') {
    if (params.ownerId === 'me' && actor.employeeId) {
      taskFilter.assignedTo = actor.employeeId;
    } else if (Types.ObjectId.isValid(params.ownerId)) {
      taskFilter.assignedTo = new Types.ObjectId(params.ownerId);
    }
  }

  const [tasks, projects, leadsWithFollowUp, holidays, standaloneEvents, approvedRequests] = await Promise.all([
    TaskModel.find(taskFilter).sort({ dueDate: 1, dueTime: 1 }).lean(),
    ProjectModel.find({ isDeleted: false })
      .select('projectCode title clientId clientName projectManagerId projectManagerName deadline status priority milestones teamMembers')
      .lean(),
    LeadModel.find({
      isDeleted: false,
      nextFollowUpAt: { $ne: null },
      ...(isPrivileged || !actor.employeeId ? {} : { assignedTo: actor.employeeId }),
    })
      .select('leadCode companyName contactPerson assignedTo nextFollowUpAt nextFollowUp status')
      .lean(),
    HolidayModel.find({ isDeleted: false }).lean(),
    CalendarEventModel.find({
      isDeleted: false,
      ...(isPrivileged || !actor.employeeId
        ? {}
        : {
            $or: [
              { ownerEmployeeId: actor.employeeId },
              { participantEmployeeIds: actor.employeeId },
              { visibility: 'Organization' },
            ],
          }),
    }).lean(),
    // Approved employee requests — always scoped to the current employee
    // (privileged users see their own approved requests on their own calendar)
    actor.employeeId
      ? EmployeeRequestModel.find({
          employeeId: actor.employeeId,
          status: 'Approved',
          ...(params.startDate ? { startDate: { $gte: params.startDate } } : {}),
          ...(params.endDate ? { endDate: { $lte: params.endDate } } : {}),
        })
          .select('requestId requestType startDate endDate reason resolvedAt')
          .lean()
      : Promise.resolve([]),
  ]);

  const activities: CalendarActivityDTO[] = [];
  const taskLeadDateKeys = new Set<string>();

  // Map Tasks
  for (const t of tasks as any[]) {
    const dueDate = (t.dueDate || todayStr).slice(0, 10);
    if (t.relatedEntity?.entityType === 'Lead' && t.relatedEntity?.entityId) {
      taskLeadDateKeys.add(`${String(t.relatedEntity.entityId)}:${dueDate}`);
    }

    const startTime = t.dueTime && /^\d{2}:\d{2}$/.test(t.dueTime) ? t.dueTime : '10:00';
    const endTime = addMinutesToTime(startTime, 30);
    const category = mapTaskTypeToCategory(t.taskType);

    activities.push({
      id: `task:${t._id.toString()}`,
      sourceType: 'TASK',
      sourceId: t._id.toString(),
      title: t.title,
      description: t.description,
      category,
      rawType: t.taskType,
      status: mapTaskDisplayStatus(t.status, dueDate, todayStr),
      rawStatus: t.status,
      priority: t.priority || 'Medium',
      date: dueDate,
      startTime,
      endTime,
      isAllDay: false,
      ownerId: t.assignedTo?.toString(),
      ownerName: t.assignedToName || 'Unassigned',
      relatedEntity: t.relatedEntity?.label || t.relatedEntity?.entityId
        ? {
            entityType: t.relatedEntity.entityType || 'General',
            entityId: t.relatedEntity.entityId?.toString(),
            label: t.relatedEntity.label || t.relatedEntity.entityType || 'CRM Record',
            href: buildEntityHref(t.relatedEntity.entityType, t.relatedEntity.entityId?.toString()),
          }
        : undefined,
      meetingMode: t.taskType === 'Meeting' ? 'Online' : t.taskType === 'Follow-up Call' ? 'Phone' : undefined,
      reminder: t.reminder
        ? {
            enabled: Boolean(t.reminder.enabled),
            minutesBefore: t.reminder.minutesBefore,
            status: t.reminder.status,
          }
        : undefined,
      canEdit:
        isPrivileged ||
        (actor.employeeId ? String(t.assignedTo) === String(actor.employeeId) || String(t.createdByEmployeeId) === String(actor.employeeId) : false),
    });
  }

  // Map Project Milestones & Deadlines
  for (const p of projects as any[]) {
    const isProjectMember =
      isPrivileged ||
      (actor.employeeId &&
        (String(p.projectManagerId) === String(actor.employeeId) ||
          (p.teamMembers || []).some((m: any) => String(m.employeeId) === String(actor.employeeId))));
    if (!isProjectMember) continue;

    // Milestones
    for (const m of p.milestones || []) {
      const mDate = (m.dueDate || '').slice(0, 10);
      if (!mDate) continue;
      if (params.startDate && mDate < params.startDate) continue;
      if (params.endDate && mDate > params.endDate) continue;

      activities.push({
        id: `milestone:${p._id.toString()}:${m.milestoneId}`,
        sourceType: 'PROJECT_MILESTONE',
        sourceId: `${p._id.toString()}:${m.milestoneId}`,
        title: `${m.title} — ${p.title}`,
        description: `Project milestone for ${p.clientName || p.title}`,
        category: 'Project Milestone',
        rawType: 'Project Milestone',
        status: m.status === 'Completed' ? 'Completed' : mDate < todayStr ? 'Overdue' : 'Scheduled',
        rawStatus: m.status,
        priority: p.priority || 'High',
        date: mDate,
        startTime: '17:00',
        endTime: '18:00',
        isAllDay: false,
        ownerId: p.projectManagerId?.toString(),
        ownerName: p.projectManagerName || 'Project Manager',
        relatedEntity: {
          entityType: 'Project',
          entityId: p._id.toString(),
          label: p.clientName || p.title,
          href: `/projects/${p._id.toString()}`,
        },
        canEdit: isPrivileged || (actor.employeeId ? String(p.projectManagerId) === String(actor.employeeId) : false),
      });
    }

    // Project Deadline
    if (p.deadline) {
      const dDate = p.deadline.slice(0, 10);
      if ((!params.startDate || dDate >= params.startDate) && (!params.endDate || dDate <= params.endDate)) {
        activities.push({
          id: `project_deadline:${p._id.toString()}`,
          sourceType: 'PROJECT_DEADLINE',
          sourceId: p._id.toString(),
          title: `Project Deadline — ${p.title}`,
          description: `Target delivery deadline for ${p.clientName || p.title}`,
          category: 'Deadline',
          rawType: 'Project Deadline',
          status: p.status === 'Completed' ? 'Completed' : dDate < todayStr ? 'Overdue' : 'Scheduled',
          rawStatus: p.status,
          priority: p.priority || 'High',
          date: dDate,
          startTime: '17:00',
          endTime: '18:00',
          isAllDay: false,
          ownerId: p.projectManagerId?.toString(),
          ownerName: p.projectManagerName || 'Project Manager',
          relatedEntity: {
            entityType: 'Project',
            entityId: p._id.toString(),
            label: p.clientName || p.title,
            href: `/projects/${p._id.toString()}`,
          },
          canEdit: false,
        });
      }
    }
  }

  // Map Lead nextFollowUpAt (deduplicated against TaskModel)
  for (const lead of leadsWithFollowUp as any[]) {
    if (!lead.nextFollowUpAt) continue;
    const fDateObj = new Date(lead.nextFollowUpAt);
    const fDate = formatKolkataDateStr(fDateObj);
    const fTime = formatKolkataTimeStr(fDateObj);
    if (taskLeadDateKeys.has(`${lead._id.toString()}:${fDate}`)) continue;
    if (params.startDate && fDate < params.startDate) continue;
    if (params.endDate && fDate > params.endDate) continue;

    activities.push({
      id: `lead_followup:${lead._id.toString()}`,
      sourceType: 'LEAD_FOLLOWUP',
      sourceId: lead._id.toString(),
      title: `Follow-up — ${lead.companyName}`,
      description: lead.nextFollowUp?.notes || `Scheduled follow-up with ${lead.contactPerson?.name || lead.companyName}`,
      category: 'Follow-up',
      rawType: 'Follow-up Call',
      status: lead.status === 'Won' || lead.status === 'Lost' ? 'Completed' : fDate < todayStr ? 'Overdue' : 'Pending',
      rawStatus: lead.status,
      priority: 'High',
      date: fDate,
      startTime: fTime,
      endTime: addMinutesToTime(fTime, 30),
      isAllDay: false,
      ownerId: lead.assignedTo?.toString(),
      ownerName: 'Lead Owner',
      phone: lead.contactPerson?.phone,
      relatedEntity: {
        entityType: 'Lead',
        entityId: lead._id.toString(),
        label: lead.companyName,
        href: `/leads/${lead._id.toString()}`,
      },
      meetingMode: 'Phone',
      canEdit: isPrivileged || (actor.employeeId ? String(lead.assignedTo) === String(actor.employeeId) : false),
    });
  }

  // Map Standalone CalendarEvents
  for (const ev of standaloneEvents as any[]) {
    const startObj = new Date(ev.startAt);
    const endObj = new Date(ev.endAt);
    const evDate = formatKolkataDateStr(startObj);
    if (params.startDate && evDate < params.startDate) continue;
    if (params.endDate && evDate > params.endDate) continue;

    activities.push({
      id: `event:${ev._id.toString()}`,
      sourceType: 'CALENDAR_EVENT',
      sourceId: ev._id.toString(),
      title: ev.title,
      category: ev.eventType === 'Client Call' ? 'Call' : ev.eventType.includes('Follow-up') ? 'Follow-up' : ev.eventType.includes('Deadline') ? 'Deadline' : 'Meeting',
      rawType: ev.eventType,
      status: ev.status === 'Completed' ? 'Completed' : ev.status === 'Cancelled' ? 'Cancelled' : evDate < todayStr ? 'Overdue' : 'Confirmed',
      rawStatus: ev.status,
      priority: ev.priority || 'Medium',
      date: evDate,
      startTime: formatKolkataTimeStr(startObj),
      endTime: formatKolkataTimeStr(endObj),
      isAllDay: Boolean(ev.isAllDay),
      ownerId: ev.ownerEmployeeId?.toString(),
      ownerName: 'Organizer',
      canEdit: isPrivileged || (actor.employeeId ? String(ev.ownerEmployeeId) === String(actor.employeeId) : false),
    });
  }

  // Map Organization Holidays (optional overlay)
  for (const h of holidays as any[]) {
    const hDate = (h.date || '').slice(0, 10);
    if (!hDate) continue;
    if (params.startDate && hDate < params.startDate) continue;
    if (params.endDate && hDate > params.endDate) continue;

    activities.push({
      id: `holiday:${h._id.toString()}`,
      sourceType: 'HOLIDAY',
      sourceId: h._id.toString(),
      title: `Holiday: ${h.name}`,
      description: h.description || 'Organization Holiday',
      category: 'Holiday',
      rawType: 'Organization Holiday',
      status: 'Confirmed',
      rawStatus: 'Holiday',
      priority: 'Low',
      date: hDate,
      startTime: '09:00',
      endTime: '18:00',
      isAllDay: true,
      ownerName: 'Organization',
      canEdit: false,
    });
  }

  // Map Approved Employee Requests — shown on the requesting employee's own calendar
  const REQUEST_TYPE_LABELS_CAL: Record<string, string> = {
    WFH: 'Work From Home',
    WFO: 'Work From Office',
    FIELD_WORK: 'Field Work / Client Visit',
    HYBRID_CHANGE: 'Hybrid Schedule Change',
    HALF_DAY: 'Half Day',
    LEAVE: 'Leave',
    SHORT_LEAVE: 'Short Leave',
    LATE_ARRIVAL: 'Late Arrival',
    ATTENDANCE_REGULARIZATION: 'Attendance Regularization',
    COMP_OFF: 'Compensatory Off',
    OPTIONAL_HOLIDAY: 'Optional Holiday',
    WORK_ON_OFF_DAY: 'Work on Holiday / Weekly Off',
    OTHER: 'HR Request',
  };

  for (const req of approvedRequests as any[]) {
    const startDate: string = (req.startDate || '').slice(0, 10);
    const endDate: string = (req.endDate || '').slice(0, 10);
    if (!startDate) continue;
    if (params.startDate && startDate < params.startDate) continue;
    if (params.endDate && endDate > params.endDate) continue;

    const label = REQUEST_TYPE_LABELS_CAL[req.requestType] ?? req.requestType;
    const isMultiDay = startDate !== endDate;

    activities.push({
      id: `employee_request:${req._id.toString()}`,
      sourceType: 'EMPLOYEE_REQUEST',
      sourceId: req._id.toString(),
      title: `${label} ✓ (${req.requestId})`,
      description: req.reason,
      category: 'HR Request',
      rawType: req.requestType,
      status: 'Confirmed',
      rawStatus: 'Approved',
      priority: 'Low',
      date: startDate,
      startTime: isMultiDay ? undefined : '09:00',
      endTime: isMultiDay ? undefined : '18:00',
      isAllDay: isMultiDay,
      ownerId: actor.employeeId?.toString(),
      ownerName: actor.fullName,
      canEdit: false,
    });
  }

  // Compute KPIs from authorized activities before UI-specific filters
  const kpis = {
    totalActivities: activities.filter((a) => a.sourceType !== 'HOLIDAY' && a.sourceType !== 'EMPLOYEE_REQUEST').length,
    todaysMeetings: activities.filter(
      (a) => a.date === todayStr && (a.category === 'Meeting' || a.category === 'Demo') && a.status !== 'Cancelled'
    ).length,
    followUpsDue: activities.filter(
      (a) => (a.category === 'Follow-up' || a.category === 'Call') && a.status !== 'Completed' && a.status !== 'Cancelled'
    ).length,
    overdueTasks: activities.filter((a) => a.status === 'Overdue').length,
  };

  // Apply UI Filters
  let filtered = activities;

  if (params.scopes && params.scopes.length > 0 && params.scopes.length < 4) {
    filtered = filtered.filter((a) => {
      if (a.sourceType === 'HOLIDAY') return true;
      // Always show the employee's own approved requests on their calendar
      if (a.sourceType === 'EMPLOYEE_REQUEST') return true;
      const matchMy = params.scopes!.includes('my') && actor.employeeId && a.ownerId === actor.employeeId.toString();
      const matchTeam =
        params.scopes!.includes('team') &&
        (teamMemberIds.some((id) => id.toString() === a.ownerId) || isPrivileged);
      const matchClients =
        params.scopes!.includes('clients') &&
        (a.relatedEntity?.entityType === 'Client' || a.category === 'Meeting');
      const matchProjects =
        params.scopes!.includes('projects') &&
        (a.sourceType === 'PROJECT_MILESTONE' ||
          a.sourceType === 'PROJECT_DEADLINE' ||
          a.relatedEntity?.entityType === 'Project');
      return matchMy || matchTeam || matchClients || matchProjects;
    });
  }

  if (params.activityType && params.activityType !== 'All Types') {
    filtered = filtered.filter((a) => a.category === params.activityType || a.rawType === params.activityType);
  }

  if (params.status && params.status !== 'All Statuses') {
    filtered = filtered.filter((a) => a.status === params.status || a.rawStatus === params.status);
  }

  if (params.quickFilter) {
    switch (params.quickFilter) {
      case 'today':
        filtered = filtered.filter((a) => a.date === todayStr);
        break;
      case 'upcoming':
        filtered = filtered.filter((a) => a.date >= todayStr && a.status !== 'Completed' && a.status !== 'Cancelled');
        break;
      case 'overdue':
        filtered = filtered.filter((a) => a.status === 'Overdue');
        break;
      case 'completed':
        filtered = filtered.filter((a) => a.status === 'Completed');
        break;
    }
  }

  if (params.savedView) {
    switch (params.savedView) {
      case 'All My Meetings':
        filtered = filtered.filter((a) => a.category === 'Meeting');
        break;
      case 'Pending Follow-ups':
        filtered = filtered.filter((a) => a.category === 'Follow-up' && a.status !== 'Completed');
        break;
      case "This Week's Schedule": {
        const d = new Date();
        const end = new Date();
        end.setDate(d.getDate() + 7);
        const endStr = formatKolkataDateStr(end);
        filtered = filtered.filter((a) => a.date >= todayStr && a.date <= endStr);
        break;
      }
      case 'Client Demos':
        filtered = filtered.filter((a) => a.category === 'Demo');
        break;
    }
  }

  if (params.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.description || '').toLowerCase().includes(q) ||
        a.ownerName.toLowerCase().includes(q) ||
        (a.relatedEntity?.label || '').toLowerCase().includes(q)
    );
  }

  // Sort chronologically
  filtered.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (a.startTime || '00:00').localeCompare(b.startTime || '00:00');
  });

  return { activities: filtered, kpis };
}

export async function createCalendarActivity(
  input: {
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
  },
  actor: CalendarActor
) {
  if (!input.title || !input.dueDate || !input.assignedTo) {
    throw new ValidationError('Title, date, and assigned employee are required');
  }

  let empName = input.assignedToName;
  if (!empName && Types.ObjectId.isValid(input.assignedTo)) {
    const emp = await EmployeeModel.findById(input.assignedTo).select('fullName').lean();
    empName = (emp as any)?.fullName;
  }

  const notesParts = [input.description?.trim()];
  if (input.meetingMode) notesParts.push(`Mode: ${input.meetingMode}`);
  if (input.meetingLink) notesParts.push(`Link: ${input.meetingLink}`);
  if (input.location) notesParts.push(`Location: ${input.location}`);
  const fullDescription = notesParts.filter(Boolean).join('\n');

  const category =
    input.relatedEntity?.entityType === 'Lead'
      ? 'Lead Follow-up'
      : input.relatedEntity?.entityType === 'Deal'
      ? 'Deal Negotiation'
      : input.relatedEntity?.entityType === 'Client'
      ? 'Client Check-in'
      : input.relatedEntity?.entityType === 'Project'
      ? 'Project Deliverable'
      : 'Internal Operation';

  // Save through canonical TaskService (1 activity = 1 canonical TaskModel record)
  const task = await createTask(
    {
      title: input.title,
      description: fullDescription,
      assignedTo: new Types.ObjectId(input.assignedTo),
      assignedToName: empName,
      createdByEmployeeId: actor.employeeId || new Types.ObjectId(input.assignedTo),
      createdByEmployeeName: actor.fullName,
      priority: input.priority || 'Medium',
      taskType: input.taskType,
      category,
      dueDate: input.dueDate,
      dueTime: input.dueTime || '10:00',
      relatedEntity: input.relatedEntity
        ? {
            entityType: input.relatedEntity.entityType,
            entityId:
              input.relatedEntity.entityId && Types.ObjectId.isValid(input.relatedEntity.entityId)
                ? new Types.ObjectId(input.relatedEntity.entityId)
                : null,
            label: input.relatedEntity.label,
          }
        : undefined,
      projectId:
        input.relatedEntity?.entityType === 'Project' &&
        input.relatedEntity.entityId &&
        Types.ObjectId.isValid(input.relatedEntity.entityId)
          ? new Types.ObjectId(input.relatedEntity.entityId)
          : null,
      reminder: input.reminder,
      recurrence: input.recurrence,
    },
    { employeeId: actor.employeeId, fullName: actor.fullName }
  );

  return task;
}

export async function rescheduleCalendarActivity(
  eventId: string,
  payload: { dueDate: string; dueTime?: string },
  actor: CalendarActor
) {
  if (!payload.dueDate) {
    throw new ValidationError('New due date is required');
  }

  const [sourceType, ...rest] = eventId.split(':');
  const sourceKey = rest.join(':');

  if (sourceType === 'task') {
    const updated = await updateTask(
      sourceKey,
      { dueDate: payload.dueDate, dueTime: payload.dueTime },
      { employeeId: actor.employeeId, fullName: actor.fullName }
    );
    return { sourceType, updated };
  }

  if (sourceType === 'milestone') {
    const [projectId, milestoneId] = sourceKey.split(':');
    const project = await ProjectModel.findOne({ _id: projectId, isDeleted: false });
    if (!project) throw new NotFoundError('Project not found');
    const milestone = (project.milestones || []).find((m: any) => m.milestoneId === milestoneId);
    if (!milestone) throw new NotFoundError('Milestone not found');
    milestone.dueDate = payload.dueDate;
    await project.save();

    await recordAuditEvent({
      actorUserId: actor.userId,
      actorEmployeeId: actor.employeeId,
      actorName: actor.fullName,
      module: 'calendar',
      action: 'BUSINESS_RECORD_UPDATED',
      targetResource: 'ProjectMilestone',
      targetId: `${projectId}:${milestoneId}`,
      requestId: 'calendar-reschedule',
      metadata: { dueDate: payload.dueDate },
    });
    return { sourceType, updated: milestone };
  }

  if (sourceType === 'lead_followup') {
    const timePart = payload.dueTime && /^\d{2}:\d{2}$/.test(payload.dueTime) ? payload.dueTime : '10:00';
    const nextAt = new Date(`${payload.dueDate}T${timePart}:00+05:30`);
    const lead = await LeadModel.findOneAndUpdate(
      { _id: sourceKey, isDeleted: false },
      { $set: { nextFollowUpAt: nextAt } },
      { new: true }
    );
    if (!lead) throw new NotFoundError('Lead not found');
    return { sourceType, updated: lead };
  }

  if (sourceType === 'event') {
    const timePart = payload.dueTime && /^\d{2}:\d{2}$/.test(payload.dueTime) ? payload.dueTime : '10:00';
    const startAt = new Date(`${payload.dueDate}T${timePart}:00+05:30`);
    const endAt = new Date(startAt.getTime() + 30 * 60 * 1000);
    const ev = await CalendarEventModel.findOneAndUpdate(
      { _id: sourceKey, isDeleted: false },
      { $set: { startAt, endAt, status: 'Rescheduled' } },
      { new: true }
    );
    if (!ev) throw new NotFoundError('Calendar event not found');
    return { sourceType, updated: ev };
  }

  throw new ValidationError('This calendar item cannot be rescheduled');
}

export async function completeCalendarActivity(eventId: string, actor: CalendarActor) {
  const [sourceType, ...rest] = eventId.split(':');
  const sourceKey = rest.join(':');

  if (sourceType === 'task') {
    const updated = await completeTask(sourceKey, {
      employeeId: actor.employeeId,
      fullName: actor.fullName,
    });
    return { sourceType, updated };
  }

  if (sourceType === 'milestone') {
    const [projectId, milestoneId] = sourceKey.split(':');
    const project = await ProjectModel.findOne({ _id: projectId, isDeleted: false });
    if (!project) throw new NotFoundError('Project not found');
    const milestone = (project.milestones || []).find((m: any) => m.milestoneId === milestoneId);
    if (!milestone) throw new NotFoundError('Milestone not found');
    milestone.status = 'Completed';
    milestone.progressPercentage = 100;
    milestone.completedAt = new Date();
    await project.save();
    return { sourceType, updated: milestone };
  }

  if (sourceType === 'lead_followup') {
    const lead = await LeadModel.findOneAndUpdate(
      { _id: sourceKey, isDeleted: false },
      { $set: { nextFollowUpAt: null } },
      { new: true }
    );
    if (!lead) throw new NotFoundError('Lead not found');
    return { sourceType, updated: lead };
  }

  if (sourceType === 'event') {
    const ev = await CalendarEventModel.findOneAndUpdate(
      { _id: sourceKey, isDeleted: false },
      { $set: { status: 'Completed' } },
      { new: true }
    );
    if (!ev) throw new NotFoundError('Calendar event not found');
    return { sourceType, updated: ev };
  }

  throw new ValidationError('This calendar item cannot be marked complete');
}

export async function cancelCalendarActivity(eventId: string, actor: CalendarActor) {
  const [sourceType, ...rest] = eventId.split(':');
  const sourceKey = rest.join(':');

  if (sourceType === 'task') {
    const updated = await updateTask(
      sourceKey,
      { status: 'Cancelled' },
      { employeeId: actor.employeeId, fullName: actor.fullName }
    );
    return { sourceType, updated };
  }

  if (sourceType === 'event') {
    const ev = await CalendarEventModel.findOneAndUpdate(
      { _id: sourceKey, isDeleted: false },
      { $set: { status: 'Cancelled' } },
      { new: true }
    );
    if (!ev) throw new NotFoundError('Calendar event not found');
    return { sourceType, updated: ev };
  }

  throw new ValidationError('This calendar item cannot be cancelled');
}

export async function getCalendarRelatedRecords() {
  const [leads, deals, clients, projects] = await Promise.all([
    LeadModel.find({ isDeleted: false }).select('companyName leadCode').limit(50).lean(),
    DealModel.find({ isDeleted: false }).select('title dealCode').limit(50).lean(),
    ClientModel.find({ isDeleted: false }).select('companyName clientCode').limit(50).lean(),
    ProjectModel.find({ isDeleted: false }).select('title projectCode').limit(50).lean(),
  ]);

  return {
    Lead: leads.map((l: any) => ({ id: l._id.toString(), label: l.companyName, code: l.leadCode })),
    Deal: deals.map((d: any) => ({ id: d._id.toString(), label: d.title, code: d.dealCode })),
    Client: clients.map((c: any) => ({ id: c._id.toString(), label: c.companyName, code: c.clientCode })),
    Project: projects.map((p: any) => ({ id: p._id.toString(), label: p.title, code: p.projectCode })),
  };
}

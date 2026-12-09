import { Types } from 'mongoose';
import { TaskModel, ITask, TaskCommentModel } from '../../models/projects/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';
import { createOutboxEvent } from '../events/outbox.service.js';

// Timezone: Asia/Kolkata
const TIMEZONE = 'Asia/Kolkata';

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

export interface CreateTaskInput {
  title: string;
  description?: string;
  assignedTo: Types.ObjectId;
  createdByEmployeeId: Types.ObjectId;
  assignedToName?: string;
  createdByEmployeeName?: string;
  priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
  taskType?: 'Follow-up Call' | 'Meeting' | 'Demo' | 'Email' | 'To-Do' | 'Project Task';
  category?: 'Lead Follow-up' | 'Deal Negotiation' | 'Client Check-in' | 'Project Deliverable' | 'Research & Prospecting' | 'Internal Operation';
  startDate?: string;
  dueDate: string;
  dueTime?: string;
  relatedEntity?: {
    entityType: 'Lead' | 'Deal' | 'Client' | 'Project' | 'Prospect' | 'General';
    entityId?: Types.ObjectId | null;
    label?: string;
  };
  projectId?: Types.ObjectId | null;
  milestoneId?: string | null;
  participants?: Array<{ employeeId: Types.ObjectId; employeeName: string }>;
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
  assignedTo?: Types.ObjectId;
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
    entityId?: Types.ObjectId | null;
    label?: string;
  };
  projectId?: Types.ObjectId | null;
  milestoneId?: string | null;
  participants?: Array<{ employeeId: Types.ObjectId; employeeName: string }>;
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
 * Get current YYYY-MM-DD in Asia/Kolkata
 */
function getTodayKolkataStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Get current date in Asia/Kolkata for comparison
 */
function getKolkataDate(): Date {
  return new Date();
}

/**
 * Check if a date is today in Asia/Kolkata
 */
function isTodayKolkata(dateStr: string): boolean {
  return dateStr?.slice(0, 10) === getTodayKolkataStr();
}

/**
 * Check if a date is overdue in Asia/Kolkata
 */
function isOverdueKolkata(dateStr: string, status: string): boolean {
  if (status === 'Completed' || status === 'Cancelled') return false;
  return Boolean(dateStr && dateStr.slice(0, 10) < getTodayKolkataStr());
}

/**
 * Generate next task code
 */
async function generateTaskCode(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await TaskModel.countDocuments({ isDeleted: false });
  const nextNum = (count + 1).toString().padStart(4, '0');
  return `TSK-${year}-${nextNum}`;
}

/**
 * Get task KPI metrics for an employee
 */
export async function getTaskKpis(
  employeeId?: Types.ObjectId,
  actorEmployeeId?: Types.ObjectId
): Promise<TaskKpiMetrics> {
  const baseFilter: any = { isDeleted: false };
  if (employeeId) {
    baseFilter.assignedTo = employeeId;
  }

  const todayStr = getTodayKolkataStr();

  const [total, dueToday, upcoming, overdue, completed, followUps, createdByMe, typeCounts] = await Promise.all([
    TaskModel.countDocuments({ ...baseFilter }),
    TaskModel.countDocuments({
      ...baseFilter,
      status: { $nin: ['Completed', 'Cancelled'] },
      dueDate: todayStr,
    }),
    TaskModel.countDocuments({
      ...baseFilter,
      status: { $nin: ['Completed', 'Cancelled'] },
      dueDate: { $gt: todayStr },
    }),
    TaskModel.countDocuments({
      ...baseFilter,
      status: { $nin: ['Completed', 'Cancelled'] },
      dueDate: { $lt: todayStr },
    }),
    TaskModel.countDocuments({ ...baseFilter, status: 'Completed' }),
    TaskModel.countDocuments({
      ...baseFilter,
      status: { $nin: ['Completed', 'Cancelled'] },
      taskType: 'Follow-up Call',
    }),
    actorEmployeeId
      ? TaskModel.countDocuments({ isDeleted: false, createdByEmployeeId: actorEmployeeId })
      : Promise.resolve(0),
    TaskModel.aggregate([
      { $match: { ...baseFilter } },
      { $group: { _id: '$taskType', count: { $sum: 1 } } },
    ]),
  ]);

  const byTaskType: Record<string, number> = {};
  for (const row of typeCounts) {
    if (row._id) byTaskType[row._id] = row.count;
  }

  return {
    totalTasks: total,
    dueToday,
    upcoming,
    overdue,
    completed,
    followUpsDue: followUps,
    createdByMe,
    byTaskType,
  };
}

/**
 * Query tasks with filters
 */
export async function queryTasks(filters: {
  employeeId?: Types.ObjectId;
  createdByEmployeeId?: Types.ObjectId;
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
}) {
  const {
    employeeId,
    createdByEmployeeId,
    status,
    taskType,
    category,
    priority,
    relatedEntityType,
    dueDateFrom,
    dueDateTo,
    overdueOnly,
    hasReminder,
    hasRecurrence,
    searchQuery,
    page = 1,
    limit = 50,
    sortBy = 'dueDate',
    sortOrder = 'asc',
  } = filters;

  const matchFilter: any = { isDeleted: false };

  if (employeeId) {
    matchFilter.assignedTo = employeeId;
  }

  if (createdByEmployeeId) {
    matchFilter.createdByEmployeeId = createdByEmployeeId;
  }

  if (status && status !== 'All' && status !== 'Overdue' && status !== 'Due Today') {
    matchFilter.status = status;
  }

  if (taskType && taskType !== 'All') {
    matchFilter.taskType = taskType;
  }

  if (category && category !== 'All') {
    matchFilter.category = category;
  }

  if (priority && priority !== 'All') {
    matchFilter.priority = priority;
  }

  if (relatedEntityType && relatedEntityType !== 'All') {
    matchFilter['relatedEntity.entityType'] = relatedEntityType;
  }

  if (overdueOnly || status === 'Overdue') {
    matchFilter.status = { $nin: ['Completed', 'Cancelled'] };
    matchFilter.dueDate = { $lt: getTodayKolkataStr() };
  } else if (status === 'Due Today') {
    matchFilter.status = { $nin: ['Completed', 'Cancelled'] };
    matchFilter.dueDate = getTodayKolkataStr();
  } else if (dueDateFrom || dueDateTo) {
    matchFilter.dueDate = {};
    if (dueDateFrom) matchFilter.dueDate.$gte = dueDateFrom;
    if (dueDateTo) matchFilter.dueDate.$lte = dueDateTo;
  }

  if (hasReminder) {
    matchFilter['reminder.enabled'] = true;
  }

  if (hasRecurrence) {
    matchFilter['recurrence.enabled'] = true;
  }

  if (searchQuery) {
    matchFilter.$or = [
      { title: { $regex: searchQuery, $options: 'i' } },
      { description: { $regex: searchQuery, $options: 'i' } },
      { taskCode: { $regex: searchQuery, $options: 'i' } },
      { assignedToName: { $regex: searchQuery, $options: 'i' } },
      { 'relatedEntity.label': { $regex: searchQuery, $options: 'i' } },
    ];
  }

  const [tasks, total] = await Promise.all([
    TaskModel.find(matchFilter)
      .sort({ [sortBy]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    TaskModel.countDocuments(matchFilter),
  ]);

  return {
    tasks,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

/**
 * Get task by ID
 */
export async function getTaskById(taskId: string): Promise<ITask | null> {
  return TaskModel.findOne({ _id: taskId, isDeleted: false }).lean();
}

/**
 * Create a new task
 */
export async function createTask(input: CreateTaskInput, actor: { employeeId?: Types.ObjectId; fullName: string }): Promise<ITask> {
  const taskCode = await generateTaskCode();

  // Calculate reminder scheduled time
  let reminderScheduledAt: Date | undefined;
  if (input.reminder?.enabled && input.reminder.minutesBefore && input.dueTime) {
    const dueDateTime = new Date(`${input.dueDate}T${input.dueTime}`);
    reminderScheduledAt = new Date(dueDateTime.getTime() - input.reminder.minutesBefore * 60 * 1000);
  }

  const task = new TaskModel({
    taskCode,
    title: input.title.trim(),
    description: input.description?.trim(),
    assignedTo: input.assignedTo,
    assignedToName: input.assignedToName,
    createdByEmployeeId: input.createdByEmployeeId,
    createdByEmployeeName: input.createdByEmployeeName,
    status: 'To Do',
    priority: input.priority || 'Medium',
    taskType: input.taskType || 'To-Do',
    category: input.category || 'Internal Operation',
    startDate: input.startDate,
    dueDate: input.dueDate,
    dueTime: input.dueTime,
    relatedEntity: input.relatedEntity,
    projectId: input.projectId,
    milestoneId: input.milestoneId,
    participants: input.participants || [],
    reminder: input.reminder?.enabled
      ? {
          enabled: true,
          minutesBefore: input.reminder.minutesBefore,
          scheduledAt: reminderScheduledAt,
          status: 'pending',
        }
      : { enabled: false, status: 'cancelled' },
    recurrence: input.recurrence?.enabled
      ? {
          enabled: true,
          frequency: input.recurrence.frequency,
          interval: input.recurrence.interval || 1,
          seriesId: new Types.ObjectId().toString(),
        }
      : { enabled: false, frequency: 'none' },
  });

  await task.save();

  // Create outbox event for task assignment email
  if (input.assignedTo) {
    try {
      await createOutboxEvent({
        eventType: 'task.assigned',
        aggregateType: 'Task',
        aggregateId: task._id.toString(),
        actorId: actor.employeeId?.toString(),
        actorType: 'employee',
        payload: {
          taskId: task._id.toString(),
          taskCode,
          title: input.title,
          assignedTo: input.assignedTo.toString(),
          assignedToName: input.assignedToName,
          createdByEmployeeName: input.createdByEmployeeName,
          dueDate: input.dueDate,
          dueTime: input.dueTime,
          priority: input.priority,
        },
      });
    } catch (err) {
      console.error('[tasks] task.assigned outbox failed:', err);
    }
  }

  // Record audit event
  await recordAuditEvent({
    actorUserId: actor.employeeId?.toString() || 'system',
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    module: 'tasks',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'Task',
    targetId: task._id.toString(),
    requestId: 'task-create',
    metadata: {
      taskCode,
      title: input.title,
      assignedTo: input.assignedToName,
    },
  });

  return task;
}

/**
 * Update a task
 */
export async function updateTask(
  taskId: string,
  updates: UpdateTaskInput,
  actor: { employeeId?: Types.ObjectId; fullName: string }
): Promise<ITask | null> {
  const task = await TaskModel.findOne({ _id: taskId, isDeleted: false });
  if (!task) {
    throw new NotFoundError('Task not found');
  }

  // Track changes for audit
  const changes: string[] = [];

  if (updates.title !== undefined && updates.title !== task.title) {
    changes.push(`title: "${task.title}" → "${updates.title}"`);
    task.title = updates.title.trim();
  }

  if (updates.description !== undefined) {
    task.description = updates.description?.trim();
  }

  if (updates.assignedTo !== undefined && !updates.assignedTo.equals(task.assignedTo)) {
    changes.push(`assignedTo: ${task.assignedToName} → ${updates.assignedToName || 'employee'}`);
    task.assignedTo = updates.assignedTo;
    task.assignedToName = updates.assignedToName;
  }

  if (updates.priority !== undefined && updates.priority !== task.priority) {
    changes.push(`priority: ${task.priority} → ${updates.priority}`);
    task.priority = updates.priority;
  }

  if (updates.status !== undefined && updates.status !== task.status) {
    changes.push(`status: ${task.status} → ${updates.status}`);
    task.status = updates.status;
    if (updates.status === 'Completed') {
      task.completedAt = new Date();
      task.completedByEmployeeId = actor.employeeId;
      task.completedByEmployeeName = actor.fullName;
    } else if (task.completedAt) {
      task.completedAt = undefined;
      task.completedByEmployeeId = undefined;
      task.completedByEmployeeName = undefined;
    }
  }

  if (updates.taskType !== undefined && updates.taskType !== task.taskType) {
    changes.push(`taskType: ${task.taskType} → ${updates.taskType}`);
    task.taskType = updates.taskType;
  }

  if (updates.category !== undefined && updates.category !== task.category) {
    task.category = updates.category;
  }

  if (updates.startDate !== undefined) {
    task.startDate = updates.startDate;
  }

  if (updates.dueDate !== undefined && updates.dueDate !== task.dueDate) {
    changes.push(`dueDate: ${task.dueDate} → ${updates.dueDate}`);
    task.dueDate = updates.dueDate;
  }

  if (updates.dueTime !== undefined) {
    task.dueTime = updates.dueTime;
  }

  if (updates.relatedEntity !== undefined) {
    task.relatedEntity = updates.relatedEntity;
  }

  if (updates.projectId !== undefined) {
    task.projectId = updates.projectId;
  }

  if (updates.milestoneId !== undefined) {
    task.milestoneId = updates.milestoneId;
  }

  if (updates.participants !== undefined) {
    task.participants = updates.participants;
  }

  if (updates.reminder !== undefined) {
    if (updates.reminder.enabled !== task.reminder?.enabled) {
      changes.push(`reminder: ${task.reminder?.enabled ? 'enabled' : 'disabled'} → ${updates.reminder.enabled ? 'enabled' : 'disabled'}`);
    }
    if (updates.reminder.enabled && updates.reminder.minutesBefore && updates.dueTime) {
      const dueDateTime = new Date(`${task.dueDate}T${updates.dueTime}`);
      task.reminder = {
        enabled: true,
        minutesBefore: updates.reminder.minutesBefore,
        scheduledAt: new Date(dueDateTime.getTime() - updates.reminder.minutesBefore * 60 * 1000),
        status: 'pending',
      };
    } else {
      task.reminder = { enabled: false, status: 'cancelled' };
    }
  }

  if (updates.recurrence !== undefined) {
    task.recurrence = updates.recurrence.enabled
      ? {
          enabled: true,
          frequency: updates.recurrence.frequency,
          interval: updates.recurrence.interval || 1,
          seriesId: task.recurrence?.seriesId || new Types.ObjectId().toString(),
        }
      : { enabled: false, frequency: 'none' };
  }

  await task.save();

  // Record audit event if there were changes
  if (changes.length > 0) {
    await recordAuditEvent({
      actorUserId: actor.employeeId?.toString() || 'system',
      actorEmployeeId: actor.employeeId,
      actorName: actor.fullName,
      module: 'tasks',
      action: 'BUSINESS_RECORD_UPDATED',
      targetResource: 'Task',
      targetId: task._id.toString(),
      requestId: 'task-update',
      metadata: {
        taskCode: task.taskCode,
        changes: changes.join(', '),
      },
    });
  }

  return task;
}

/**
 * Complete a task
 */
export async function completeTask(taskId: string, actor: { employeeId?: Types.ObjectId; fullName: string }): Promise<ITask | null> {
  const task = await TaskModel.findOne({ _id: taskId, isDeleted: false });
  if (!task) {
    throw new NotFoundError('Task not found');
  }

  if (task.status === 'Completed') {
    throw new ValidationError('Task is already completed');
  }

  task.status = 'Completed';
  task.completedAt = new Date();
  task.completedByEmployeeId = actor.employeeId;
  task.completedByEmployeeName = actor.fullName;

  // Cancel pending reminder
  if (task.reminder?.enabled && task.reminder.status === 'pending') {
    task.reminder.status = 'cancelled';
  }

  await task.save();

  // Record audit event
  await recordAuditEvent({
    actorUserId: actor.employeeId?.toString() || 'system',
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    module: 'tasks',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'Task',
    targetId: task._id.toString(),
    requestId: 'task-complete',
    metadata: {
      taskCode: task.taskCode,
      title: task.title,
    },
  });

  // If this is a project task, update project progress
  if (task.projectId) {
    // TODO: Integrate with project service to update progress
  }

  return task;
}

/**
 * Reopen a task
 */
export async function reopenTask(taskId: string, actor: { employeeId?: Types.ObjectId; fullName: string }): Promise<ITask | null> {
  const task = await TaskModel.findOne({ _id: taskId, isDeleted: false });
  if (!task) {
    throw new NotFoundError('Task not found');
  }

  if (task.status !== 'Completed') {
    throw new ValidationError('Task is not completed');
  }

  task.status = 'To Do';
  task.completedAt = undefined;
  task.completedByEmployeeId = undefined;
  task.completedByEmployeeName = undefined;

  await task.save();

  // Record audit event
  await recordAuditEvent({
    actorUserId: actor.employeeId?.toString() || 'system',
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    module: 'tasks',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'Task',
    targetId: task._id.toString(),
    requestId: 'task-reopen',
    metadata: {
      taskCode: task.taskCode,
      title: task.title,
    },
  });

  return task;
}

/**
 * Delete (soft delete) a task
 */
export async function deleteTask(taskId: string, actor: { employeeId?: Types.ObjectId; fullName: string }): Promise<void> {
  const task = await TaskModel.findOne({ _id: taskId, isDeleted: false });
  if (!task) {
    throw new NotFoundError('Task not found');
  }

  task.isDeleted = true;
  task.deletedAt = new Date();
  await task.save();

  // Record audit event
  await recordAuditEvent({
    actorUserId: actor.employeeId?.toString() || 'system',
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    module: 'tasks',
    action: 'BUSINESS_RECORD_DELETED',
    targetResource: 'Task',
    targetId: task._id.toString(),
    requestId: 'task-delete',
    metadata: {
      taskCode: task.taskCode,
      title: task.title,
    },
  });
}

/**
 * Add a comment to a task
 */
export async function addTaskComment(
  taskId: string,
  authorEmployeeId: Types.ObjectId,
  message: string
): Promise<any> {
  const task = await TaskModel.findOne({ _id: taskId, isDeleted: false });
  if (!task) {
    throw new NotFoundError('Task not found');
  }

  const comment = new TaskCommentModel({
    taskId: task._id,
    authorEmployeeId,
    message: message.trim(),
  });

  await comment.save();
  return comment;
}

/**
 * Get task comments
 */
export async function getTaskComments(taskId: string): Promise<any[]> {
  return TaskCommentModel.find({ taskId }).sort({ createdAt: -1 }).lean();
}

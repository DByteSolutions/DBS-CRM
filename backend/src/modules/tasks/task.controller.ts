import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { sendSuccess, sendCreated } from '../../api/contracts/response.js';
import {
  getTaskKpis,
  queryTasks,
  getTaskById,
  createTask,
  updateTask,
  completeTask,
  reopenTask,
  deleteTask,
  addTaskComment,
  getTaskComments,
  CreateTaskInput,
  UpdateTaskInput,
} from './task.service.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';

interface AuthActorContext {
  userId: string;
  employeeId?: Types.ObjectId;
  role: string;
  fullName: string;
  requestId: string;
}

function toActorContext(req: Request): AuthActorContext {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id ? new Types.ObjectId(actor.employee.id) : undefined,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
    requestId: req.requestId || 'req-task',
  };
}

/**
 * GET /api/v1/tasks/kpis
 * Get task KPI metrics for the authenticated employee
 */
export const getTaskKpisHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const scope = req.query.scope as string | undefined;
  const filterEmployeeId = scope === 'my' ? actor.employeeId : undefined;
  const kpis = await getTaskKpis(filterEmployeeId, actor.employeeId);
  sendSuccess(req, res, { kpis });
});

/**
 * GET /api/v1/tasks
 * Query tasks with filters
 */
export const queryTasksHandler = asyncHandler(async (req: Request, res: Response) => {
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
    page = '1',
    limit = '50',
    sortBy = 'dueDate',
    sortOrder = 'asc',
  } = req.query;

  const filters: any = {
    page: parseInt(page as string),
    limit: parseInt(limit as string),
    sortBy: sortBy as string,
    sortOrder: sortOrder as 'asc' | 'desc',
  };

  if (employeeId) filters.employeeId = new Types.ObjectId(employeeId as string);
  if (createdByEmployeeId) filters.createdByEmployeeId = new Types.ObjectId(createdByEmployeeId as string);
  if (status) filters.status = status as string;
  if (taskType) filters.taskType = taskType as string;
  if (category) filters.category = category as string;
  if (priority) filters.priority = priority as string;
  if (relatedEntityType) filters.relatedEntityType = relatedEntityType as string;
  if (dueDateFrom) filters.dueDateFrom = dueDateFrom as string;
  if (dueDateTo) filters.dueDateTo = dueDateTo as string;
  if (overdueOnly === 'true') filters.overdueOnly = true;
  if (hasReminder === 'true') filters.hasReminder = true;
  if (hasRecurrence === 'true') filters.hasRecurrence = true;
  if (searchQuery) filters.searchQuery = searchQuery as string;

  const result = await queryTasks(filters);
  sendSuccess(req, res, result);
});

/**
 * GET /api/v1/tasks/:id
 * Get a single task by ID
 */
export const getTaskByIdHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const task = await getTaskById(id);
  if (!task) {
    throw new NotFoundError('Task not found');
  }
  sendSuccess(req, res, { task });
});

/**
 * POST /api/v1/tasks
 * Create a new task
 */
export const createTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);

  const input: CreateTaskInput = {
    title: req.body.title,
    description: req.body.description,
    assignedTo: new Types.ObjectId(req.body.assignedTo),
    createdByEmployeeId: actor.employeeId || new Types.ObjectId(),
    createdByEmployeeName: actor.fullName,
    assignedToName: req.body.assignedToName,
    priority: req.body.priority,
    taskType: req.body.taskType,
    category: req.body.category,
    startDate: req.body.startDate,
    dueDate: req.body.dueDate,
    dueTime: req.body.dueTime,
    relatedEntity: req.body.relatedEntity,
    projectId: req.body.projectId ? new Types.ObjectId(req.body.projectId) : undefined,
    milestoneId: req.body.milestoneId,
    participants: req.body.participants,
    reminder: req.body.reminder,
    recurrence: req.body.recurrence,
  };

  const task = await createTask(input, {
    employeeId: actor.employeeId,
    fullName: actor.fullName,
  });
  sendCreated(req, res, { task }, 'Task created successfully');
});

/**
 * PATCH /api/v1/tasks/:id
 * Update a task
 */
export const updateTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);

  const updates: UpdateTaskInput = {
    title: req.body.title,
    description: req.body.description,
    assignedTo: req.body.assignedTo ? new Types.ObjectId(req.body.assignedTo) : undefined,
    assignedToName: req.body.assignedToName,
    status: req.body.status,
    priority: req.body.priority,
    taskType: req.body.taskType,
    category: req.body.category,
    startDate: req.body.startDate,
    dueDate: req.body.dueDate,
    dueTime: req.body.dueTime,
    relatedEntity: req.body.relatedEntity,
    projectId: req.body.projectId ? new Types.ObjectId(req.body.projectId) : undefined,
    milestoneId: req.body.milestoneId,
    participants: req.body.participants,
    reminder: req.body.reminder,
    recurrence: req.body.recurrence,
  };

  const task = await updateTask(req.params.id, updates, {
    employeeId: actor.employeeId,
    fullName: actor.fullName,
  });
  if (!task) {
    throw new NotFoundError('Task not found');
  }
  sendSuccess(req, res, { task });
});

/**
 * POST /api/v1/tasks/:id/complete
 * Complete a task
 */
export const completeTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const task = await completeTask(req.params.id, {
    employeeId: actor.employeeId,
    fullName: actor.fullName,
  });
  if (!task) {
    throw new NotFoundError('Task not found');
  }
  sendSuccess(req, res, { task });
});

/**
 * POST /api/v1/tasks/:id/reopen
 * Reopen a completed task
 */
export const reopenTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const task = await reopenTask(req.params.id, {
    employeeId: actor.employeeId,
    fullName: actor.fullName,
  });
  if (!task) {
    throw new NotFoundError('Task not found');
  }
  sendSuccess(req, res, { task });
});

/**
 * DELETE /api/v1/tasks/:id
 * Delete (soft delete) a task
 */
export const deleteTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  await deleteTask(req.params.id, {
    employeeId: actor.employeeId,
    fullName: actor.fullName,
  });
  res.status(204).send();
});

/**
 * POST /api/v1/tasks/:id/comments
 * Add a comment to a task
 */
export const addTaskCommentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { message } = req.body;
  if (!message || !message.trim()) {
    throw new ValidationError('Comment message is required');
  }
  const comment = await addTaskComment(req.params.id, actor.employeeId || new Types.ObjectId(), message);
  sendCreated(req, res, { comment }, 'Comment added successfully');
});

/**
 * GET /api/v1/tasks/:id/comments
 * Get task comments
 */
export const getTaskCommentsHandler = asyncHandler(async (req: Request, res: Response) => {
  const comments = await getTaskComments(req.params.id);
  sendSuccess(req, res, { comments });
});

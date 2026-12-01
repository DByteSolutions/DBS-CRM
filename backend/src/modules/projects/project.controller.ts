import { Request, Response } from 'express';
import { sendSuccess, sendCreated } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { AuthActorContext } from '../leads/lead.service.js';
import * as service from './project.service.js';

function toActorContext(req: Request): AuthActorContext {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
    requestId: req.requestId || 'req-project',
  };
}

export const queryProjectsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.queryProjects(
    {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string,
      projectType: req.query.projectType as string,
      savedView: req.query.savedView as any,
      status: req.query.status as string,
      client: req.query.client as string,
      manager: req.query.manager as string,
      priority: req.query.priority as string,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as any,
    },
    actor
  );
  sendSuccess(req, res, result);
});

export const getProjectKpisController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const kpis = await service.getProjectKpis(actor);
  sendSuccess(req, res, { kpis });
});

export const getProjectByIdController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const project = await service.getProjectById(req.params.id, actor);
  sendSuccess(req, res, { project });
});

export const createProjectController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const project = await service.createProject(req.body, actor);
  sendCreated(req, res, { project }, 'Project created successfully');
});

export const updateProjectController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const project = await service.updateProject(req.params.id, req.body, actor);
  sendSuccess(req, res, { project });
});

export const getKanbanTasksController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.getKanbanTasks(req.params.id, req.query, actor);
  sendSuccess(req, res, result);
});

export const updateTaskStatusController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.updateTaskStatus(
    req.params.id,
    req.params.taskId,
    req.body.status,
    actor
  );
  sendSuccess(req, res, result);
});

export const createProjectTaskController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.createProjectTask(req.params.id, req.body, actor);
  sendCreated(req, res, result, 'Task created successfully');
});

export const createProjectActivityController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.createProjectActivity(req.params.id, req.body, actor);
  sendCreated(req, res, result, 'Activity created successfully');
});

export const assignProjectMemberController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.assignProjectMember(req.params.id, req.body, actor);
  sendCreated(req, res, result, 'Resource assigned successfully');
});

export const getGanttDataController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.getGanttData(req.params.id, actor);
  sendSuccess(req, res, result);
});

export const getTeamWorkloadController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.getTeamWorkload(req.query, actor);
  sendSuccess(req, res, result);
});

export const exportProjectsCsvController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const csv = await service.exportProjectsCsv(actor);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="projects-export.csv"');
  res.status(200).send(csv);
});

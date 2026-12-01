import { Request, Response } from 'express';
import { sendCreated, sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { AuthActorContext } from './team.service.js';
import * as service from './team.service.js';
import {
  addMembersBodySchema,
  createHolidayCalendarBodySchema,
  createTeamBodySchema,
  createWorkdayTemplateBodySchema,
  listTeamsQuerySchema,
  setReportingManagerBodySchema,
  setTeamLeadBodySchema,
  transferMemberBodySchema,
  updateHolidayCalendarBodySchema,
  updateTeamBodySchema,
  updateWorkdayTemplateBodySchema,
} from './team.validation.js';

function toActorContext(req: Request): AuthActorContext {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
    requestId: req.requestId || 'req-team',
  };
}

// Teams
export const listTeamsController = asyncHandler(async (req: Request, res: Response) => {
  const result = await service.listTeams(req.query as any);
  sendPaginated(req, res, result.items, result.pagination);
});

export const getTeamHierarchyController = asyncHandler(async (_req: Request, res: Response) => {
  const hierarchy = await service.getTeamHierarchy();
  sendSuccess(_req, res, { hierarchy });
});

export const getTeamSummaryController = asyncHandler(async (_req: Request, res: Response) => {
  const summary = await service.getTeamSummary();
  sendSuccess(_req, res, { summary });
});

export const getTeamByIdController = asyncHandler(async (req: Request, res: Response) => {
  const team = await service.getTeamById(req.params.id);
  sendSuccess(req, res, { team });
});

export const createTeamController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const team = await service.createTeam(req.body, actor);
  sendCreated(req, res, { team }, 'Team created successfully.');
});

export const updateTeamController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const team = await service.updateTeam(req.params.id, req.body, actor);
  sendSuccess(req, res, { team }, { message: 'Team updated successfully.' });
});

export const archiveTeamController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.archiveTeam(req.params.id, actor);
  sendSuccess(req, res, result, { message: 'Team archived successfully.' });
});

// Members
export const getTeamMembersController = asyncHandler(async (req: Request, res: Response) => {
  const members = await service.getTeamMembers(req.params.id);
  sendSuccess(req, res, { members });
});

export const addTeamMembersController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.addTeamMembers(req.params.id, req.body, actor);
  sendSuccess(req, res, result, { message: 'Members added to team successfully.' });
});

export const removeTeamMemberController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.removeTeamMember(req.params.id, req.params.employeeId, actor);
  sendSuccess(req, res, result, { message: 'Member removed from team successfully.' });
});

export const transferTeamMemberController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.transferTeamMember(req.body, actor);
  sendSuccess(req, res, result, { message: 'Member transferred successfully.' });
});

export const setTeamLeadController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const team = await service.setTeamLead(req.params.id, req.body, actor);
  sendSuccess(req, res, { team }, { message: 'Team lead updated successfully.' });
});

// Reporting Hierarchy
export const getReportingHierarchyController = asyncHandler(async (req: Request, res: Response) => {
  const hierarchy = await service.getReportingHierarchy({
    teamId: req.query.teamId as string | undefined,
    search: req.query.search as string | undefined,
  });
  sendSuccess(req, res, { hierarchy });
});

export const setReportingManagerController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.setReportingManager(req.params.id, req.body, actor);
  sendSuccess(req, res, result, { message: 'Reporting manager updated successfully.' });
});

// Workday Templates
export const listWorkdayTemplatesController = asyncHandler(async (req: Request, res: Response) => {
  const templates = await service.listWorkdayTemplates();
  sendSuccess(req, res, { templates });
});

export const createWorkdayTemplateController = asyncHandler(async (req: Request, res: Response) => {
  const template = await service.createWorkdayTemplate(req.body);
  sendCreated(req, res, { template }, 'Workday template created successfully.');
});

export const updateWorkdayTemplateController = asyncHandler(async (req: Request, res: Response) => {
  const template = await service.updateWorkdayTemplate(req.params.id, req.body);
  sendSuccess(req, res, { template }, { message: 'Workday template updated successfully.' });
});

// Holiday Calendars
export const listHolidayCalendarsController = asyncHandler(async (req: Request, res: Response) => {
  const calendars = await service.listHolidayCalendars();
  sendSuccess(req, res, { calendars });
});

export const createHolidayCalendarController = asyncHandler(async (req: Request, res: Response) => {
  const calendar = await service.createHolidayCalendar(req.body);
  sendCreated(req, res, { calendar }, 'Holiday calendar created successfully.');
});

export const updateHolidayCalendarController = asyncHandler(async (req: Request, res: Response) => {
  const calendar = await service.updateHolidayCalendar(req.params.id, req.body);
  sendSuccess(req, res, { calendar }, { message: 'Holiday calendar updated successfully.' });
});

export {
  addMembersBodySchema,
  createHolidayCalendarBodySchema,
  createTeamBodySchema,
  createWorkdayTemplateBodySchema,
  listTeamsQuerySchema,
  setReportingManagerBodySchema,
  setTeamLeadBodySchema,
  transferMemberBodySchema,
  updateHolidayCalendarBodySchema,
  updateTeamBodySchema,
  updateWorkdayTemplateBodySchema,
};

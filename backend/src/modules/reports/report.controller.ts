import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { sendCreated, sendSuccess } from '../../api/contracts/response.js';
import { DATASET_ALLOWLIST } from './report.definitions.js';
import {
  getReportsOverview,
  listReportsLibrary,
  createCustomReport,
  deleteCustomReport,
  setReportPin,
  runReport,
  exportReportCsv,
  listDashboards,
  createDashboard,
  deleteDashboard,
  listSchedules,
  createSchedule,
  toggleSchedule,
  deleteSchedule,
  type ReportActor,
  type ReportFilterParams,
} from './report.service.js';

function toReportActor(req: Request): ReportActor {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id ? new Types.ObjectId(actor.employee.id) : undefined,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
  };
}

function parseFilters(q: Record<string, any>): ReportFilterParams {
  return {
    datePreset: typeof q.datePreset === 'string' ? q.datePreset : undefined,
    startDate: typeof q.startDate === 'string' ? q.startDate : undefined,
    endDate: typeof q.endDate === 'string' ? q.endDate : undefined,
    teamId: typeof q.teamId === 'string' ? q.teamId : undefined,
    ownerId: typeof q.ownerId === 'string' ? q.ownerId : undefined,
    reportType: typeof q.reportType === 'string' ? q.reportType : undefined,
    granularity:
      q.granularity === 'weekly' || q.granularity === 'monthly' ? q.granularity : 'daily',
  };
}

export const getOverviewHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const filters = parseFilters(req.query as Record<string, any>);
  const data = await getReportsOverview(filters, actor);
  sendSuccess(req, res, data);
});

export const getSchemaHandler = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(req, res, { datasets: DATASET_ALLOWLIST });
});

export const listReportsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await listReportsLibrary(
    {
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      tab:
        req.query.tab === 'saved' || req.query.tab === 'pinned' ? req.query.tab : 'all',
    },
    actor
  );
  sendSuccess(req, res, result);
});

export const createReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await createCustomReport(req.body, actor);
  sendCreated(req, res, result);
});

export const deleteReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await deleteCustomReport(req.params.id, actor);
  sendSuccess(req, res, result);
});

export const pinReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await setReportPin(req.params.id, true, actor);
  sendSuccess(req, res, result);
});

export const unpinReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await setReportPin(req.params.id, false, actor);
  sendSuccess(req, res, result);
});

export const runReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const filters = parseFilters({ ...(req.query as any), ...(req.body || {}) });
  const result = await runReport(req.params.id, filters, actor);
  sendSuccess(req, res, result);
});

export const exportReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const filters = parseFilters({ ...(req.query as any), ...(req.body || {}) });
  const { filename, csv } = await exportReportCsv(req.params.id, filters, actor);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

export const listDashboardsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await listDashboards(actor);
  sendSuccess(req, res, result);
});

export const createDashboardHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await createDashboard(req.body, actor);
  sendCreated(req, res, result);
});

export const deleteDashboardHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await deleteDashboard(req.params.id, actor);
  sendSuccess(req, res, result);
});

export const listSchedulesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await listSchedules(actor);
  sendSuccess(req, res, result);
});

export const createScheduleHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await createSchedule(req.params.id, req.body, actor);
  sendCreated(req, res, result);
});

export const toggleScheduleHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await toggleSchedule(req.params.scheduleId, Boolean(req.body?.enabled), actor);
  sendSuccess(req, res, result);
});

export const deleteScheduleHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toReportActor(req);
  const result = await deleteSchedule(req.params.scheduleId, actor);
  sendSuccess(req, res, result);
});

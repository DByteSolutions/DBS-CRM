import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import {
  getOverviewHandler,
  getSchemaHandler,
  listReportsHandler,
  createReportHandler,
  deleteReportHandler,
  pinReportHandler,
  unpinReportHandler,
  runReportHandler,
  exportReportHandler,
  listDashboardsHandler,
  createDashboardHandler,
  deleteDashboardHandler,
  listSchedulesHandler,
  createScheduleHandler,
  toggleScheduleHandler,
  deleteScheduleHandler,
} from './report.controller.js';

export const reportsRouter = Router();

reportsRouter.use(authenticateSession);
reportsRouter.use(requireModuleAccess('reports', 'view'));

// Static routes MUST come before /:id
reportsRouter.get('/overview', getOverviewHandler);
reportsRouter.get('/schema', getSchemaHandler);
reportsRouter.get('/dashboards', listDashboardsHandler);
reportsRouter.post('/dashboards', csrfGuard, requireModuleAccess('reports', 'create'), createDashboardHandler);
reportsRouter.delete('/dashboards/:id', csrfGuard, requireModuleAccess('reports', 'delete'), deleteDashboardHandler);

reportsRouter.get('/schedules', listSchedulesHandler);
reportsRouter.patch('/schedules/:scheduleId', csrfGuard, requireModuleAccess('reports', 'edit'), toggleScheduleHandler);
reportsRouter.delete('/schedules/:scheduleId', csrfGuard, requireModuleAccess('reports', 'delete'), deleteScheduleHandler);

// Reports Library & Execution
reportsRouter.get('/', listReportsHandler);
reportsRouter.post('/', csrfGuard, requireModuleAccess('reports', 'create'), createReportHandler);
reportsRouter.get('/:id', runReportHandler);
reportsRouter.post('/:id/run', csrfGuard, runReportHandler);
reportsRouter.post('/:id/export', csrfGuard, requireModuleAccess('reports', 'export'), exportReportHandler);
reportsRouter.post('/:id/pin', csrfGuard, pinReportHandler);
reportsRouter.delete('/:id/pin', csrfGuard, unpinReportHandler);
reportsRouter.post('/:id/schedules', csrfGuard, requireModuleAccess('reports', 'create'), createScheduleHandler);
reportsRouter.delete('/:id', csrfGuard, requireModuleAccess('reports', 'delete'), deleteReportHandler);

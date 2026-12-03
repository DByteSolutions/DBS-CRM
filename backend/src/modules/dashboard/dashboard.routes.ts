import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import {
  getWorkspaceDashboardHandler,
  getWorkspacePreferencesHandler,
  updateWorkspacePreferencesHandler,
  globalSearchWorkspaceHandler,
  getSuperAdminOverviewHandler,
} from './dashboard.controller.js';

export const dashboardRouter = Router();

dashboardRouter.use(authenticateSession);
dashboardRouter.use(requireModuleAccess('dashboard', 'view'));

dashboardRouter.get('/workspace', getWorkspaceDashboardHandler);
dashboardRouter.get('/admin-overview', getSuperAdminOverviewHandler);
dashboardRouter.get('/search', globalSearchWorkspaceHandler);
dashboardRouter.get('/preferences', getWorkspacePreferencesHandler);
dashboardRouter.patch('/preferences', csrfGuard, updateWorkspacePreferencesHandler);

import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import {
  addLeadNoteController,
  assignLeadController,
  bulkAssignLeadsController,
  bulkImportLeadsController,
  bulkUpdateLeadStageController,
  convertLeadToDealController,
  createLeadController,
  createLeadTaskController,
  exportLeadsController,
  getLeadByIdController,
  getLeadKpisController,
  getScoringConfigController,
  logLeadActivityController,
  queryLeadsController,
  recalculateAllScoresController,
  updateLeadController,
  updateLeadFollowUpController,
  updateLeadStageController,
  updateLeadTaskController,
  updateScoringConfigController,
} from './lead.controller.js';

export const leadsRouter = Router();

leadsRouter.use(authenticateSession);

// KPI aggregation
leadsRouter.get('/kpis', requireModuleAccess('leads', 'view'), getLeadKpisController);

// Export CSV
leadsRouter.get('/export', requireModuleAccess('leads', 'export'), exportLeadsController);

// Scoring configuration
leadsRouter.get(
  '/scoring/config',
  requireModuleAccess('leads', 'view'),
  getScoringConfigController
);
leadsRouter.put(
  '/scoring/config',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  updateScoringConfigController
);
leadsRouter.post(
  '/scoring/recalculate',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  recalculateAllScoresController
);

// Lead List & Create
leadsRouter.get('/', requireModuleAccess('leads', 'view'), queryLeadsController);
leadsRouter.post('/', csrfGuard, requireModuleAccess('leads', 'create'), createLeadController);

// Bulk Actions
leadsRouter.patch(
  '/bulk/stage',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  bulkUpdateLeadStageController
);
leadsRouter.patch(
  '/bulk/assign',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  bulkAssignLeadsController
);
leadsRouter.post(
  '/bulk/import',
  csrfGuard,
  requireModuleAccess('leads', 'create'),
  bulkImportLeadsController
);

// Lead Detail & Mutations
leadsRouter.get('/:id', requireModuleAccess('leads', 'view'), getLeadByIdController);
leadsRouter.patch('/:id', csrfGuard, requireModuleAccess('leads', 'edit'), updateLeadController);
leadsRouter.patch(
  '/:id/stage',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  updateLeadStageController
);
leadsRouter.patch(
  '/:id/assign',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  assignLeadController
);

// Activities & Notes
leadsRouter.post(
  '/:id/activities',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  logLeadActivityController
);
leadsRouter.post(
  '/:id/notes',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  addLeadNoteController
);

// Tasks & Follow-up
leadsRouter.post(
  '/:id/tasks',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  createLeadTaskController
);
leadsRouter.patch(
  '/:id/tasks/:taskId',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  updateLeadTaskController
);
leadsRouter.patch(
  '/:id/follow-up',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  updateLeadFollowUpController
);

// Deal conversion
leadsRouter.post(
  '/:id/convert',
  csrfGuard,
  requireModuleAccess('leads', 'edit'),
  convertLeadToDealController
);

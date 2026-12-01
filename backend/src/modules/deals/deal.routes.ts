import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import * as ctrl from './deal.controller.js';

export const dealsRouter = Router();

dealsRouter.use(authenticateSession);

// Metrics & Export
dealsRouter.get('/kpis', requireModuleAccess('deals', 'view'), ctrl.getDealKpisController);
dealsRouter.get('/forecast', requireModuleAccess('deals', 'view'), ctrl.getForecastMetricsController);
dealsRouter.get('/export', requireModuleAccess('deals', 'export'), ctrl.exportDealsCsvController);

// Deal CRUD & Operations
dealsRouter.get('/', requireModuleAccess('deals', 'view'), ctrl.queryDealsController);
dealsRouter.post('/', csrfGuard, requireModuleAccess('deals', 'create'), ctrl.createDealController);
dealsRouter.get('/:id', requireModuleAccess('deals', 'view'), ctrl.getDealByIdController);
dealsRouter.patch('/:id', csrfGuard, requireModuleAccess('deals', 'edit'), ctrl.updateDealController);
dealsRouter.patch('/:id/stage', csrfGuard, requireModuleAccess('deals', 'edit'), ctrl.changeDealStageController);
dealsRouter.post('/:id/won', csrfGuard, requireModuleAccess('deals', 'edit'), ctrl.markDealWonController);
dealsRouter.post('/:id/lost', csrfGuard, requireModuleAccess('deals', 'edit'), ctrl.markDealLostController);
dealsRouter.post(
  '/:id/link-client',
  csrfGuard,
  requireModuleAccess('deals', 'edit'),
  requireModuleAccess('clients', 'view'),
  ctrl.linkClientController
);
dealsRouter.post(
  '/:id/create-client',
  csrfGuard,
  requireModuleAccess('deals', 'edit'),
  requireModuleAccess('clients', 'create'),
  ctrl.createClientFromDealController
);
dealsRouter.post('/:id/notes', csrfGuard, requireModuleAccess('deals', 'edit'), ctrl.addDealNoteController);
dealsRouter.post('/:id/tasks', csrfGuard, requireModuleAccess('deals', 'edit'), ctrl.addDealTaskController);

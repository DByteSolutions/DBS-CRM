import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import * as ctrl from './client.controller.js';

export const clientsRouter = Router();

clientsRouter.use(authenticateSession);

// Metrics & Export
clientsRouter.get('/kpis', requireModuleAccess('clients', 'view'), ctrl.getClientKpisController);
clientsRouter.get('/export', requireModuleAccess('clients', 'export'), ctrl.exportClientsCsvController);

// Client CRUD & Operations
clientsRouter.get('/', requireModuleAccess('clients', 'view'), ctrl.queryClientsController);
clientsRouter.post('/', csrfGuard, requireModuleAccess('clients', 'create'), ctrl.createClientController);
clientsRouter.get('/:id', requireModuleAccess('clients', 'view'), ctrl.getClientByIdController);
clientsRouter.patch('/:id', csrfGuard, requireModuleAccess('clients', 'edit'), ctrl.updateClientController);
clientsRouter.patch('/:id/status', csrfGuard, requireModuleAccess('clients', 'edit'), ctrl.updateClientStatusController);
clientsRouter.post('/:id/contacts', csrfGuard, requireModuleAccess('clients', 'edit'), ctrl.addClientContactController);
clientsRouter.post('/:id/notes', csrfGuard, requireModuleAccess('clients', 'edit'), ctrl.addClientNoteController);
clientsRouter.post('/:id/tasks', csrfGuard, requireModuleAccess('clients', 'edit'), ctrl.addClientTaskController);
clientsRouter.patch('/:id/tasks/:taskId/toggle', csrfGuard, requireModuleAccess('clients', 'edit'), ctrl.toggleClientTaskController);

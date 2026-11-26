import { Router } from 'express';
import {
  authenticateSession,
  requireMfaVerified,
} from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import {
  getEventsStatsController,
  listEventsController,
  retryEventController,
} from './events.controller.js';

export const eventsRouter = Router();

eventsRouter.use(authenticateSession);

eventsRouter.get('/', requireModuleAccess('audit_logs', 'view'), listEventsController);
eventsRouter.get('/stats', requireModuleAccess('audit_logs', 'view'), getEventsStatsController);
eventsRouter.post(
  '/:id/retry',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('audit_logs', 'manage'),
  retryEventController
);

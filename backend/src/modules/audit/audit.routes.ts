import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import {
  exportAuditLogsController,
  getAuditLogController,
  listAuditLogsController,
} from './audit.controller.js';

export const auditRouter = Router();

auditRouter.use(authenticateSession);

auditRouter.get('/', requireModuleAccess('audit_logs', 'view'), listAuditLogsController);
auditRouter.get('/export', requireModuleAccess('audit_logs', 'export'), exportAuditLogsController);
auditRouter.get('/:id', requireModuleAccess('audit_logs', 'view'), getAuditLogController);

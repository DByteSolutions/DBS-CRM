import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  approveOfficeNetworkController,
  approveOfficeNetworkSchema,
  createOfficeNetworkController,
  createOfficeNetworkSchema,
  disableOfficeNetworkController,
  disableOfficeNetworkSchema,
  getOfficeNetworkByIdController,
  getOfficeNetworkPolicyController,
  listOfficeNetworkAuditController,
  listOfficeNetworksController,
  updateOfficeNetworkController,
  updateOfficeNetworkPolicyController,
  updateOfficeNetworkSchema,
  updatePolicySchema,
  verifyOfficeNetworkController,
} from './officeNetwork.controller.js';

export const officeNetworkRouter = Router();

officeNetworkRouter.use(authenticateSession);

// Static paths MUST precede /:id
officeNetworkRouter.get('/policy', requireModuleAccess('settings', 'view'), getOfficeNetworkPolicyController);
officeNetworkRouter.patch(
  '/policy',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  validateRequest({ body: updatePolicySchema }),
  updateOfficeNetworkPolicyController
);
officeNetworkRouter.get('/audit', requireModuleAccess('settings', 'view'), listOfficeNetworkAuditController);

officeNetworkRouter.get('/', requireModuleAccess('settings', 'view'), listOfficeNetworksController);
officeNetworkRouter.post(
  '/',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  validateRequest({ body: createOfficeNetworkSchema }),
  createOfficeNetworkController
);

officeNetworkRouter.get('/:id', requireModuleAccess('settings', 'view'), getOfficeNetworkByIdController);
officeNetworkRouter.patch(
  '/:id',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  validateRequest({ body: updateOfficeNetworkSchema }),
  updateOfficeNetworkController
);

officeNetworkRouter.post(
  '/:id/verify',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  verifyOfficeNetworkController
);
officeNetworkRouter.post(
  '/:id/approve',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  validateRequest({ body: approveOfficeNetworkSchema }),
  approveOfficeNetworkController
);
officeNetworkRouter.post(
  '/:id/disable',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  validateRequest({ body: disableOfficeNetworkSchema }),
  disableOfficeNetworkController
);

import { Router } from 'express';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import {
  requireModuleAccess,
  requireSensitivePermission,
} from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  approveAccessRequestController,
  createAccessRequestController,
  getAccessRequestSummaryController,
  listAccessRequestsController,
  rejectAccessRequestController,
  requestAccessRequestChangesController,
} from './accessRequests.controller.js';
import {
  createAccessRequestBodySchema,
  listAccessRequestsQuerySchema,
  reviewAccessRequestBodySchema,
} from './accessRequests.validation.js';

export const adminAccessRequestsRouter = Router();
adminAccessRequestsRouter.use(authenticateSession);

adminAccessRequestsRouter.get(
  '/',
  requireModuleAccess('super_admin', 'view'),
  requireSensitivePermission('admin:view_dashboard'),
  validateRequest({ query: listAccessRequestsQuerySchema }),
  listAccessRequestsController
);

adminAccessRequestsRouter.get(
  '/summary',
  requireModuleAccess('super_admin', 'view'),
  requireSensitivePermission('admin:view_dashboard'),
  getAccessRequestSummaryController
);

adminAccessRequestsRouter.post(
  '/:id/approve',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: reviewAccessRequestBodySchema.optional(),
  }),
  approveAccessRequestController
);

adminAccessRequestsRouter.post(
  '/:id/reject',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: reviewAccessRequestBodySchema,
  }),
  rejectAccessRequestController
);

adminAccessRequestsRouter.post(
  '/:id/request-changes',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: reviewAccessRequestBodySchema,
  }),
  requestAccessRequestChangesController
);

export const accessRequestsRouter = Router();
accessRequestsRouter.use(authenticateSession);

accessRequestsRouter.post(
  '/',
  csrfGuard,
  validateRequest({ body: createAccessRequestBodySchema }),
  createAccessRequestController
);

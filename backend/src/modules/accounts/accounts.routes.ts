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
  deleteAdminAccountController,
  getAdminAccountDetailController,
  getAdminAccountsSummaryController,
  listAdminAccountsController,
  provisionAdminAccountController,
  resendAdminAccountInviteController,
  resetAdminAccountPasswordController,
  revokeAdminAccountSessionsController,
  updateAdminAccountRoleController,
  updateAdminAccountStatusController,
} from './accounts.controller.js';
import { getAccountEffectivePermissionsController } from '../roles/roles.controller.js';
import {
  deleteAccountBodySchema,
  listAccountsQuerySchema,
  provisionAccountBodySchema,
  revokeAccountSessionsBodySchema,
  updateAccountRoleBodySchema,
  updateAccountStatusBodySchema,
} from './accounts.validation.js';

export const adminAccountsRouter = Router();

adminAccountsRouter.use(authenticateSession);

adminAccountsRouter.get(
  '/',
  requireModuleAccess('super_admin', 'view'),
  requireSensitivePermission('admin:view_dashboard'),
  validateRequest({ query: listAccountsQuerySchema }),
  listAdminAccountsController
);

adminAccountsRouter.get(
  '/summary',
  requireModuleAccess('super_admin', 'view'),
  requireSensitivePermission('admin:view_dashboard'),
  getAdminAccountsSummaryController
);

adminAccountsRouter.post(
  '/:id/resend-invite',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({ params: objectIdParamSchema }),
  resendAdminAccountInviteController
);

adminAccountsRouter.get(
  '/:id',
  requireModuleAccess('super_admin', 'view'),
  requireSensitivePermission('admin:view_dashboard'),
  validateRequest({ params: objectIdParamSchema }),
  getAdminAccountDetailController
);

adminAccountsRouter.get(
  '/:id/effective-permissions',
  requireModuleAccess('super_admin', 'view'),
  requireSensitivePermission('admin:view_dashboard'),
  validateRequest({ params: objectIdParamSchema }),
  getAccountEffectivePermissionsController
);

adminAccountsRouter.post(
  '/provision',
  csrfGuard,
  requireModuleAccess('super_admin', 'create'),
  requireSensitivePermission('admin:assign_roles'),
  validateRequest({ body: provisionAccountBodySchema }),
  provisionAdminAccountController
);

adminAccountsRouter.patch(
  '/:id/status',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: updateAccountStatusBodySchema,
  }),
  updateAdminAccountStatusController
);

adminAccountsRouter.post(
  '/:id/revoke-sessions',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: revokeAccountSessionsBodySchema,
  }),
  revokeAdminAccountSessionsController
);

adminAccountsRouter.post(
  '/:id/reset-password',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({ params: objectIdParamSchema }),
  resetAdminAccountPasswordController
);

adminAccountsRouter.patch(
  '/:id/role',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: updateAccountRoleBodySchema,
  }),
  updateAdminAccountRoleController
);

adminAccountsRouter.delete(
  '/:id',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: deleteAccountBodySchema,
  }),
  deleteAdminAccountController
);

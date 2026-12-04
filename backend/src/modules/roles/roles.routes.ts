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
  createRoleAssignmentController,
  createRoleController,
  deleteRoleAssignmentController,
  duplicateRoleController,
  getPermissionRegistryController,
  getRoleByIdController,
  getRoleHistoryController,
  getRoleSummaryController,
  listRoleAssignmentsController,
  listRolesController,
  updateRoleController,
  updateRoleStatusController,
} from './roles.controller.js';
import {
  createRoleAssignmentBodySchema,
  createRoleBodySchema,
  duplicateRoleBodySchema,
  listRoleAssignmentsQuerySchema,
  listRolesQuerySchema,
  updateRoleBodySchema,
  updateRoleStatusBodySchema,
} from './roles.validation.js';

export const adminRolesRouter = Router();
adminRolesRouter.use(authenticateSession);

adminRolesRouter.get(
  '/',
  requireModuleAccess('permissions', 'view'),
  validateRequest({ query: listRolesQuerySchema }),
  listRolesController
);

adminRolesRouter.get(
  '/summary',
  requireModuleAccess('permissions', 'view'),
  getRoleSummaryController
);

adminRolesRouter.post(
  '/',
  csrfGuard,
  requireModuleAccess('permissions', 'create'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({ body: createRoleBodySchema }),
  createRoleController
);

adminRolesRouter.get(
  '/:id',
  requireModuleAccess('permissions', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getRoleByIdController
);

adminRolesRouter.patch(
  '/:id',
  csrfGuard,
  requireModuleAccess('permissions', 'edit'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: updateRoleBodySchema,
  }),
  updateRoleController
);

adminRolesRouter.post(
  '/:id/duplicate',
  csrfGuard,
  requireModuleAccess('permissions', 'create'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: duplicateRoleBodySchema,
  }),
  duplicateRoleController
);

adminRolesRouter.patch(
  '/:id/status',
  csrfGuard,
  requireModuleAccess('permissions', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: updateRoleStatusBodySchema,
  }),
  updateRoleStatusController
);

adminRolesRouter.get(
  '/:id/history',
  requireModuleAccess('permissions', 'view'),
  requireSensitivePermission('admin:view_history'),
  validateRequest({ params: objectIdParamSchema }),
  getRoleHistoryController
);

export const adminPermissionsRouter = Router();
adminPermissionsRouter.use(authenticateSession);
adminPermissionsRouter.get(
  '/',
  requireModuleAccess('permissions', 'view'),
  getPermissionRegistryController
);

export const adminRoleAssignmentsRouter = Router();
adminRoleAssignmentsRouter.use(authenticateSession);

adminRoleAssignmentsRouter.get(
  '/',
  requireModuleAccess('permissions', 'view'),
  validateRequest({ query: listRoleAssignmentsQuerySchema }),
  listRoleAssignmentsController
);

adminRoleAssignmentsRouter.post(
  '/',
  csrfGuard,
  requireModuleAccess('permissions', 'assign'),
  requireSensitivePermission('admin:assign_roles'),
  validateRequest({ body: createRoleAssignmentBodySchema }),
  createRoleAssignmentController
);

adminRoleAssignmentsRouter.delete(
  '/:id',
  csrfGuard,
  requireModuleAccess('permissions', 'assign'),
  requireSensitivePermission('admin:assign_roles'),
  validateRequest({ params: objectIdParamSchema }),
  deleteRoleAssignmentController
);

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
  bulkUpdateEmployeeStatusController,
  bulkUpdateEmployeeTeamController,
  createEmployeeController,
  deactivateEmployeeController,
  deleteEmployeeAvatarController,
  deleteEmployeePermanentlyController,
  getEmployeeAdminProfileController,
  getEmployeeAvatarController,
  getEmployeeByIdController,
  getEmployeePermissionsController,
  getEmployeeSummaryController,
  listEmployeesController,
  listHrRecordsController,
  reactivateEmployeeController,
  resetEmployeePasswordController,
  resendActivationEmailController,
  updateEmployeeAdminProfileController,
  updateEmployeeController,
  updateEmployeePermissionsController,
  uploadEmployeeAvatarController,
  upsertHrRecordController,
} from './employees.controller.js';
import {
  bulkUpdateEmployeeStatusBodySchema,
  bulkUpdateEmployeeTeamBodySchema,
  createEmployeeBodySchema,
  deactivateEmployeeBodySchema,
  listEmployeesQuerySchema,
  reactivateEmployeeBodySchema,
  resetEmployeePasswordBodySchema,
  updateEmployeeAdminProfileBodySchema,
  updateEmployeeDirectoryBodySchema,
  updateEmployeePermissionsBodySchema,
  uploadEmployeeAvatarBodySchema,
  upsertHrRecordBodySchema,
} from './employees.validation.js';

export const employeesRouter = Router();

employeesRouter.use(authenticateSession);

employeesRouter.get(
  '/summary',
  requireModuleAccess('teams', 'view'),
  getEmployeeSummaryController
);

employeesRouter.patch(
  '/bulk-status',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ body: bulkUpdateEmployeeStatusBodySchema }),
  bulkUpdateEmployeeStatusController
);

employeesRouter.post(
  '/bulk-team',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ body: bulkUpdateEmployeeTeamBodySchema }),
  bulkUpdateEmployeeTeamController
);

employeesRouter.get(
  '/',
  requireModuleAccess('teams', 'view'),
  validateRequest({ query: listEmployeesQuerySchema }),
  listEmployeesController
);

employeesRouter.post(
  '/',
  csrfGuard,
  requireModuleAccess('hr_records', 'create'),
  validateRequest({ body: createEmployeeBodySchema }),
  createEmployeeController
);

employeesRouter.get(
  '/hr-records',
  requireModuleAccess('hr_records', 'view'),
  listHrRecordsController
);

employeesRouter.get(
  '/:id',
  requireModuleAccess('teams', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getEmployeeByIdController
);

employeesRouter.patch(
  '/:id',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({
    params: objectIdParamSchema,
    body: updateEmployeeDirectoryBodySchema,
  }),
  updateEmployeeController
);

employeesRouter.post(
  '/:id/hr-record',
  csrfGuard,
  requireModuleAccess('hr_records', 'create'),
  validateRequest({
    params: objectIdParamSchema,
    body: upsertHrRecordBodySchema,
  }),
  upsertHrRecordController
);

employeesRouter.patch(
  '/:id/hr-record',
  csrfGuard,
  requireModuleAccess('hr_records', 'edit'),
  validateRequest({
    params: objectIdParamSchema,
    body: upsertHrRecordBodySchema,
  }),
  upsertHrRecordController
);

employeesRouter.get(
  '/:id/admin-profile',
  requireModuleAccess('teams', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getEmployeeAdminProfileController
);

employeesRouter.patch(
  '/:id/admin-profile',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({
    params: objectIdParamSchema,
    body: updateEmployeeAdminProfileBodySchema,
  }),
  updateEmployeeAdminProfileController
);

employeesRouter.get(
  '/:id/avatar',
  requireModuleAccess('teams', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getEmployeeAvatarController
);

employeesRouter.post(
  '/:id/avatar',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({
    params: objectIdParamSchema,
    body: uploadEmployeeAvatarBodySchema,
  }),
  uploadEmployeeAvatarController
);

employeesRouter.delete(
  '/:id/avatar',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema }),
  deleteEmployeeAvatarController
);

employeesRouter.get(
  '/:id/permissions',
  requireModuleAccess('permissions', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getEmployeePermissionsController
);

employeesRouter.patch(
  '/:id/permissions',
  csrfGuard,
  requireModuleAccess('permissions', 'edit'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: updateEmployeePermissionsBodySchema,
  }),
  updateEmployeePermissionsController
);

employeesRouter.post(
  '/:id/password-reset',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: resetEmployeePasswordBodySchema,
  }),
  resetEmployeePasswordController
);

employeesRouter.post(
  '/:id/deactivate',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: deactivateEmployeeBodySchema,
  }),
  deactivateEmployeeController
);

employeesRouter.post(
  '/:id/reactivate',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
    body: reactivateEmployeeBodySchema,
  }),
  reactivateEmployeeController
);

employeesRouter.post(
  '/:id/resend-activation',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
  }),
  resendActivationEmailController
);

employeesRouter.delete(
  '/:id',
  csrfGuard,
  requireModuleAccess('super_admin', 'manage'),
  requireSensitivePermission('admin:manage_roles'),
  validateRequest({
    params: objectIdParamSchema,
  }),
  deleteEmployeePermanentlyController
);

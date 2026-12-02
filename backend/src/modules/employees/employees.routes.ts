import { Router } from 'express';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  createEmployeeController,
  getEmployeeByIdController,
  listEmployeesController,
  updateEmployeeController,
} from './employees.controller.js';
import {
  createEmployeeBodySchema,
  listEmployeesQuerySchema,
  updateEmployeeDirectoryBodySchema,
} from './employees.validation.js';

export const employeesRouter = Router();

employeesRouter.use(authenticateSession);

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

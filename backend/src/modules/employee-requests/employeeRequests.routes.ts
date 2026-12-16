import { Router } from 'express';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  approveEmployeeRequestController,
  cancelEmployeeRequestController,
  createEmployeeRequestController,
  getEmployeeRequestByIdController,
  getEmployeeRequestSummaryController,
  getEmployeeRequestTypesController,
  getRequestHistoryController,
  listEmployeeRequestsController,
  rejectEmployeeRequestController,
  requestMoreInfoController,
  updateEmployeeRequestController,
} from './employeeRequests.controller.js';
import {
  cancelRequestSchema,
  createEmployeeRequestBodySchema,
  listRequestsQuerySchema,
  rejectRequestSchema,
  requestInfoSchema,
  reviewRequestSchema,
  updateEmployeeRequestBodySchema,
} from './employeeRequests.validation.js';

export const employeeRequestsRouter = Router();
employeeRequestsRouter.use(authenticateSession);

// Static routes first
employeeRequestsRouter.get(
  '/summary',
  validateRequest({ query: listRequestsQuerySchema.pick({ view: true }) }),
  getEmployeeRequestSummaryController
);

employeeRequestsRouter.get('/types', getEmployeeRequestTypesController);

employeeRequestsRouter.get(
  '/',
  validateRequest({ query: listRequestsQuerySchema }),
  listEmployeeRequestsController
);

employeeRequestsRouter.post(
  '/',
  csrfGuard,
  validateRequest({ body: createEmployeeRequestBodySchema }),
  createEmployeeRequestController
);

// Parameterized routes
employeeRequestsRouter.get(
  '/:id',
  validateRequest({ params: objectIdParamSchema }),
  getEmployeeRequestByIdController
);

employeeRequestsRouter.get(
  '/:id/history',
  validateRequest({ params: objectIdParamSchema }),
  getRequestHistoryController
);

employeeRequestsRouter.post(
  '/:id/approve',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: reviewRequestSchema }),
  approveEmployeeRequestController
);

employeeRequestsRouter.post(
  '/:id/reject',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: rejectRequestSchema }),
  rejectEmployeeRequestController
);

employeeRequestsRouter.post(
  '/:id/request-info',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: requestInfoSchema }),
  requestMoreInfoController
);

employeeRequestsRouter.post(
  '/:id/cancel',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: cancelRequestSchema }),
  cancelEmployeeRequestController
);

employeeRequestsRouter.patch(
  '/:id',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: updateEmployeeRequestBodySchema }),
  updateEmployeeRequestController
);

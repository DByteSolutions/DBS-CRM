import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  bulkMarkAttendanceController,
  correctAttendanceController,
  getCorrectionsHistoryController,
  getDailyAttendanceController,
  getMonthlyRegisterController,
  getMyAttendanceController,
  markAttendanceController,
} from './attendance.controller.js';
import {
  bulkMarkAttendanceBodySchema,
  correctAttendanceBodySchema,
  correctionsQuerySchema,
  dailyAttendanceQuerySchema,
  markAttendanceBodySchema,
  monthlyAttendanceQuerySchema,
} from './attendance.validation.js';

export const attendanceRouter = Router();

attendanceRouter.use(authenticateSession);

attendanceRouter.get('/me', getMyAttendanceController);

attendanceRouter.get(
  '/daily',
  requireModuleAccess('attendance', 'view'),
  validateRequest({ query: dailyAttendanceQuerySchema }),
  getDailyAttendanceController
);

attendanceRouter.get(
  '/monthly',
  requireModuleAccess('attendance', 'view'),
  validateRequest({ query: monthlyAttendanceQuerySchema }),
  getMonthlyRegisterController
);

attendanceRouter.get(
  '/corrections',
  requireModuleAccess('attendance', 'view'),
  validateRequest({ query: correctionsQuerySchema }),
  getCorrectionsHistoryController
);

attendanceRouter.post(
  '/mark',
  csrfGuard,
  requireModuleAccess('attendance', 'create'),
  validateRequest({ body: markAttendanceBodySchema }),
  markAttendanceController
);

attendanceRouter.post(
  '/bulk-mark',
  csrfGuard,
  requireModuleAccess('attendance', 'create'),
  validateRequest({ body: bulkMarkAttendanceBodySchema }),
  bulkMarkAttendanceController
);

attendanceRouter.post(
  '/correct',
  csrfGuard,
  requireModuleAccess('attendance', 'edit'),
  validateRequest({ body: correctAttendanceBodySchema }),
  correctAttendanceController
);

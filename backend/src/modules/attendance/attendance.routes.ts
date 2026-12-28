import { Router } from 'express';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import { rateLimitKey } from '../../middleware/rateLimiter.js';
import rateLimit from 'express-rate-limit';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  bulkMarkAttendanceController,
  checkOutController,
  correctAttendanceController,
  getAttendanceNetworkStatusController,
  getCorrectionsHistoryController,
  getDailyAttendanceController,
  getEmployeeAttendanceHistoryController,
  getMonthlyRegisterController,
  getMyAttendanceController,
  getPersonalHistoryController,
  getTodayAttendanceController,
  manualCheckInController,
  markAttendanceController,
  listBlockedAttendanceLoginsController,
  unblockAttendanceLoginController,
  verifyOfficeNetworkController,
} from './attendance.controller.js';
import {
  bulkMarkAttendanceBodySchema,
  correctAttendanceBodySchema,
  correctionsQuerySchema,
  dailyAttendanceQuerySchema,
  employeeHistoryQuerySchema,
  markAttendanceBodySchema,
  monthlyAttendanceQuerySchema,
} from './attendance.validation.js';

const verifyNetworkLimiter = rateLimit({
  keyGenerator: rateLimitKey,
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many network verification attempts. Please wait a moment and try again.',
    },
  },
});

export const attendanceRouter = Router();

attendanceRouter.use(authenticateSession);

attendanceRouter.get('/me', getMyAttendanceController);

// Personal today's attendance widget — no extra permission required (own data)
attendanceRouter.get('/me/today', getTodayAttendanceController);

// Office network status & explicit verification for WFO employees
attendanceRouter.get('/network-status', getAttendanceNetworkStatusController);
attendanceRouter.post(
  '/verify-office-network',
  csrfGuard,
  verifyNetworkLimiter,
  verifyOfficeNetworkController
);

// Employee self-service checkout — CSRF protected, no extra module permission
attendanceRouter.post('/me/checkout', csrfGuard, checkOutController);

// Employee self-service manual check-in — CSRF protected, no extra module permission
attendanceRouter.post('/me/checkin', csrfGuard, manualCheckInController);

// Personal history — for My Attendance Records page
attendanceRouter.get('/me/history', getPersonalHistoryController);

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
  '/employee-history',
  requireModuleAccess('attendance', 'view'),
  validateRequest({ query: employeeHistoryQuerySchema }),
  getEmployeeAttendanceHistoryController
);

attendanceRouter.get(
  '/corrections',
  requireModuleAccess('attendance', 'view'),
  validateRequest({ query: correctionsQuerySchema }),
  getCorrectionsHistoryController
);

attendanceRouter.get(
  '/blocked-login',
  requireModuleAccess('attendance', 'view'),
  listBlockedAttendanceLoginsController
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

attendanceRouter.post(
  '/:id/unblock-login',
  csrfGuard,
  requireModuleAccess('attendance', 'edit'),
  validateRequest({ params: objectIdParamSchema }),
  unblockAttendanceLoginController
);

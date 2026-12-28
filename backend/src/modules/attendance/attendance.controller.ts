import { Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { resolveTrustedClientIp } from '../../utils/clientIp.js';
import {
  bulkMarkAttendance,
  correctAttendanceRecord,
  getCorrectionsHistory,
  getDailyAttendance,
  getEmployeeAttendanceHistory,
  getMonthlyRegister,
  getMyAttendance,
  markSingleAttendance,
} from './attendance.service.js';
import {
  BulkMarkAttendanceBody,
  CorrectionsQuery,
  CorrectAttendanceBody,
  DailyAttendanceQuery,
  EmployeeHistoryQuery,
  MarkAttendanceBody,
  MonthlyAttendanceQuery,
} from './attendance.validation.js';

export const getDailyAttendanceController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const query = req.query as unknown as DailyAttendanceQuery;
  const data = await getDailyAttendance(query, actor);
  sendSuccess(req, res, data);
});

export const getMonthlyRegisterController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const query = req.query as unknown as MonthlyAttendanceQuery;
  const data = await getMonthlyRegister(query, actor);
  sendSuccess(req, res, data);
});

export const getMyAttendanceController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const month = typeof req.query.month === 'string' ? req.query.month : undefined;
  const data = await getMyAttendance(month, actor);
  sendSuccess(req, res, data);
});

export const getEmployeeAttendanceHistoryController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const query = req.query as unknown as EmployeeHistoryQuery;
    const data = await getEmployeeAttendanceHistory(query, actor);
    sendSuccess(req, res, data);
  }
);

export const getCorrectionsHistoryController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const query = req.query as unknown as CorrectionsQuery;
    const { items, pagination } = await getCorrectionsHistory(query, actor);
    sendPaginated(req, res, items, pagination);
  }
);

export const markAttendanceController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as MarkAttendanceBody;
  const record = await markSingleAttendance(body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, { record }, { message: 'Attendance marked successfully.' });
});

export const bulkMarkAttendanceController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as BulkMarkAttendanceBody;
  const result = await bulkMarkAttendance(body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, result, { message: 'Bulk attendance update completed.' });
});

export const correctAttendanceController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as CorrectAttendanceBody;
  const result = await correctAttendanceRecord(body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, result, { message: 'Attendance corrected with audit record.' });
});

import {
  getTodayAttendance,
  checkOutEmployee,
  getPersonalAttendanceHistory,
  getAttendanceNetworkStatus,
  verifyOfficeNetworkAndCheckIn,
  manualCheckIn,
} from './autoAttendance.service.js';
import {
  listLoginBlockedEmployees,
  unblockEmployeeAttendanceLogin,
} from './attendanceReminder.service.js';

export const getTodayAttendanceController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const resolvedIp = resolveTrustedClientIp(req);
  const data = await getTodayAttendance(actor, { ipAddress: resolvedIp.ip ?? undefined });
  sendSuccess(req, res, data);
});

export const getAttendanceNetworkStatusController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const resolvedIp = resolveTrustedClientIp(req);
  const data = await getAttendanceNetworkStatus(actor, { ipAddress: resolvedIp.ip ?? undefined });
  sendSuccess(req, res, data);
});

export const verifyOfficeNetworkController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const resolvedIp = resolveTrustedClientIp(req);
  const result = await verifyOfficeNetworkAndCheckIn(actor, {
    requestId: req.requestId,
    ipAddress: resolvedIp.ip ?? undefined,
  });
  sendSuccess(req, res, result, {
    message: result.checkedIn
      ? 'Office network verified. Your attendance has been checked in successfully.'
      : result.alreadyCheckedIn
      ? 'Attendance is already checked in for today.'
      : 'Office network verification pending.',
  });
});

export const checkOutController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await checkOutEmployee(actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, result, { message: 'Checked out successfully.' });
});

export const getPersonalHistoryController = asyncHandler(async (req, res) => {
  const actor = getTrustedActor(req);
  const { month, workMode, status, search, page, limit } = req.query as Record<string, string | undefined>;
  const data = await getPersonalAttendanceHistory(actor, {
    month,
    workMode,
    status,
    search,
    page: page ? Number(page) : undefined,
    limit: limit ? Number(limit) : undefined,
  });
  sendSuccess(req, res, data);
});

export const manualCheckInController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const resolvedIp = resolveTrustedClientIp(req);
  const result = await manualCheckIn(actor, {
    requestId: req.requestId,
    ipAddress: resolvedIp.ip ?? undefined,
  });
  sendSuccess(req, res, result, {
    message: result.checkedIn
      ? 'Successfully checked in. Have a great working day!'
      : result.alreadyCheckedIn
      ? 'Attendance is already checked in for today.'
      : 'Check-in pending network verification or policy restrictions.',
  });
});

export const listBlockedAttendanceLoginsController = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await listLoginBlockedEmployees();
    sendSuccess(req, res, { items: data });
  }
);

export const unblockAttendanceLoginController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const employeeId = String(req.params.id);
  const result = await unblockEmployeeAttendanceLogin(employeeId, actor, {
    requestId: req.requestId,
    ipAddress: resolveTrustedClientIp(req).ip ?? undefined,
  });
  sendSuccess(req, res, result, { message: 'Employee login access restored.' });
});

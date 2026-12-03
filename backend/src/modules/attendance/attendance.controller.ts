import { Request, Response } from 'express';
import { sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import {
  bulkMarkAttendance,
  correctAttendanceRecord,
  getCorrectionsHistory,
  getDailyAttendance,
  getMonthlyRegister,
  getMyAttendance,
  markSingleAttendance,
} from './attendance.service.js';
import {
  BulkMarkAttendanceBody,
  CorrectionsQuery,
  CorrectAttendanceBody,
  DailyAttendanceQuery,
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

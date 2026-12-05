import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { sendSuccess, sendCreated } from '../../api/contracts/response.js';
import {
  getCalendarActivities,
  createCalendarActivity,
  rescheduleCalendarActivity,
  completeCalendarActivity,
  cancelCalendarActivity,
  getCalendarRelatedRecords,
  CalendarActor,
} from './calendar.service.js';
import { getCalendarAttendanceSummary } from '../attendance/attendance.service.js';

function toCalendarActor(req: Request): CalendarActor {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id ? new Types.ObjectId(actor.employee.id) : undefined,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
  };
}

export const getCalendarEventsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toCalendarActor(req);
  const {
    startDate,
    endDate,
    ownerId,
    activityType,
    status,
    quickFilter,
    scopes,
    savedView,
    search,
  } = req.query;

  const parsedScopes =
    typeof scopes === 'string' && scopes.trim()
      ? scopes.split(',').map((s) => s.trim())
      : undefined;

  const result = await getCalendarActivities(
    {
      startDate: startDate as string | undefined,
      endDate: endDate as string | undefined,
      ownerId: ownerId as string | undefined,
      activityType: activityType as string | undefined,
      status: status as string | undefined,
      quickFilter: quickFilter as any,
      scopes: parsedScopes,
      savedView: savedView as string | undefined,
      search: search as string | undefined,
    },
    actor
  );

  sendSuccess(req, res, result);
});

export const getCalendarRelatedRecordsHandler = asyncHandler(async (req: Request, res: Response) => {
  const records = await getCalendarRelatedRecords();
  sendSuccess(req, res, { records });
});

export const getCalendarMyAttendanceHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const { startDate, endDate } = req.query;
  const result = await getCalendarAttendanceSummary(
    {
      startDate: typeof startDate === 'string' ? startDate : undefined,
      endDate: typeof endDate === 'string' ? endDate : undefined,
    },
    actor
  );
  sendSuccess(req, res, result);
});

export const createCalendarActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toCalendarActor(req);
  const task = await createCalendarActivity(req.body, actor);
  sendCreated(req, res, { activity: task }, 'Activity scheduled successfully');
});

export const rescheduleCalendarActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toCalendarActor(req);
  const result = await rescheduleCalendarActivity(req.params.id, req.body, actor);
  sendSuccess(req, res, result);
});

export const completeCalendarActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toCalendarActor(req);
  const result = await completeCalendarActivity(req.params.id, actor);
  sendSuccess(req, res, result);
});

export const cancelCalendarActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toCalendarActor(req);
  const result = await cancelCalendarActivity(req.params.id, actor);
  sendSuccess(req, res, result);
});

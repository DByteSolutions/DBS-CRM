import cron, { ScheduledTask } from 'node-cron';
import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  AttendanceRecordModel,
  EmployeeRequestModel,
} from '../../models/hr/index.js';
import { EmployeeModel } from '../../models/identity/index.js';
import { HolidayModel } from '../../models/system/index.js';
import { logger } from '../../utils/logger.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import {
  dayOfWeekFromDateStr,
  resolveSchedulesForEmployees,
  todayIstStr,
} from './attendance.service.js';
import { isEmailEnabled } from '../email/email.config.js';
import {
  enqueueEmail,
  isAutomaticNotificationEnabled,
} from '../email/email.service.js';
import { renderEmailTemplate } from '../email/email.templates.js';

const LOGIN_URL = 'https://crm-v2.dreambytesolution.com/';
export const LEAVE_REQUEST_TYPES = ['LEAVE', 'SHORT_LEAVE', 'HALF_DAY', 'COMP_OFF'];
export const ACTIVE_EMPLOYMENT_STATUSES = ['Active', 'Probation', 'Notice Period'];

const IST_OFFSET_MS = 330 * 60 * 1000;
const CONSECUTIVE_MISSED_WARNING_DAYS = 2;
const CONSECUTIVE_MISSED_BLOCK_DAYS = 3;
const CONSECUTIVE_CHECK_LOOKBACK_DAYS = 7;

function istDateStr(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDaysStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function datesInRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  let cursor = new Date(`${startDate}T00:00:00Z`).getTime();
  const end = new Date(`${endDate}T00:00:00Z`).getTime();
  while (cursor <= end) {
    dates.push(new Date(cursor).toISOString().slice(0, 10));
    cursor += 24 * 60 * 60 * 1000;
  }
  return dates;
}

function datesBetween(start: string, end: string): string[] {
  return datesInRange(start, end);
}

export function formatDateForEmail(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export async function enqueueRenderedEmail(params: {
  templateId: string;
  recipient: string;
  templateParams: Record<string, unknown>;
  idempotencyKey: string;
  relatedRecordId: string;
}): Promise<boolean> {
  const rendered = await renderEmailTemplate(params.templateId, params.templateParams);
  if (!rendered) {
    logger.error({ templateId: params.templateId }, 'Failed to render email template');
    return false;
  }
  await enqueueEmail({
    messageType: params.templateId,
    templateId: params.templateId,
    direction: 'AUTOMATIC',
    relatedModule: 'attendance',
    relatedRecordId: params.relatedRecordId,
    recipient: params.recipient,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    templateParams: params.templateParams,
    idempotencyKey: params.idempotencyKey,
  });
  return true;
}

/**
 * Sends attendance-missed reminder emails to employees who have not marked
 * attendance by 09:40 IST. Skips holidays, weekly offs, approved leaves,
 * login-blocked employees, and employees who already have an attendance
 * record for the day.
 */
export async function sendAttendanceReminders(): Promise<void> {
  if (!isEmailEnabled()) {
    logger.info('Attendance reminder scheduler skipped: email service is disabled');
    return;
  }

  const today = todayIstStr();

  const orgHoliday = await HolidayModel.findOne({
    date: today,
    isActive: true,
    isDeleted: false,
  })
    .select('_id')
    .lean()
    .exec();

  if (orgHoliday) {
    logger.info({ date: today }, 'Attendance reminder skipped: organization holiday');
    return;
  }

  const automaticEnabled = await isAutomaticNotificationEnabled('attendance_missed');
  if (!automaticEnabled) {
    logger.info('Attendance reminder skipped: automatic notifications disabled');
    return;
  }

  const employees = await EmployeeModel.find({
    isDeleted: false,
    employmentStatus: { $in: ACTIVE_EMPLOYMENT_STATUSES },
    joinDate: { $lte: today },
    attendanceLoginBlocked: { $ne: true },
  })
    .select('_id employeeCode fullName workEmail userId employmentStatus')
    .lean<any[]>()
    .exec();

  if (employees.length === 0) {
    logger.info({ date: today }, 'Attendance reminder: no eligible employees found');
    return;
  }

  const employeeIds = employees.map((e) => e._id as Types.ObjectId);

  const [attendanceRecords, leaveRequests, scheduleData] = await Promise.all([
    AttendanceRecordModel.find({
      employeeId: { $in: employeeIds },
      attendanceDate: today,
    })
      .select('employeeId status checkInTime')
      .lean<any[]>()
      .exec(),
    EmployeeRequestModel.find({
      employeeId: { $in: employeeIds },
      status: 'Approved',
      requestType: { $in: LEAVE_REQUEST_TYPES },
      startDate: { $lte: today },
      endDate: { $gte: today },
    })
      .select('employeeId requestType')
      .lean<any[]>()
      .exec(),
    resolveSchedulesForEmployees(employeeIds, today),
  ]);

  const attendanceByEmp = new Map<string, any>();
  for (const rec of attendanceRecords) {
    attendanceByEmp.set(rec.employeeId.toString(), rec);
  }

  const onLeaveEmpIds = new Set<string>();
  for (const req of leaveRequests) {
    onLeaveEmpIds.add(req.employeeId.toString());
  }

  const dayOfWeek = dayOfWeekFromDateStr(today);
  const displayDate = formatDateForEmail(today);
  const recipients: Array<{ employeeId: string; email: string; name: string }> = [];

  for (const emp of employees) {
    const empId = emp._id.toString();

    if (onLeaveEmpIds.has(empId)) continue;

    const schedule = scheduleData.scheduleByEmp.get(empId);
    if (schedule && schedule.weeklyOffDays.includes(dayOfWeek)) continue;

    const record = attendanceByEmp.get(empId);
    if (record) continue;

    if (!emp.workEmail) {
      logger.warn({ employeeId: empId, employeeCode: emp.employeeCode }, 'Employee has no work email; skipping reminder');
      continue;
    }

    recipients.push({
      employeeId: empId,
      email: emp.workEmail,
      name: emp.fullName,
    });
  }

  if (recipients.length === 0) {
    logger.info({ date: today }, 'Attendance reminder: no employees require notification');
    return;
  }

  let sent = 0;
  let failed = 0;

  for (const recipient of recipients) {
    try {
      const ok = await enqueueRenderedEmail({
        templateId: 'attendance_missed',
        recipient: recipient.email,
        relatedRecordId: recipient.employeeId,
        templateParams: {
          employeeName: recipient.name,
          date: displayDate,
          loginUrl: LOGIN_URL,
        },
        idempotencyKey: `email:attendance-reminder:${recipient.employeeId}:${today}`,
      });
      if (ok) sent += 1;
      else failed += 1;
    } catch (err) {
      failed += 1;
      logger.error(
        { err, employeeId: recipient.employeeId, email: recipient.email },
        'Failed to enqueue attendance reminder email'
      );
    }
  }

  logger.info(
    { date: today, total: recipients.length, sent, failed },
    'Attendance reminder run completed'
  );
}

/**
 * Evaluates consecutive missed working days for every active employee.
 * - 2 consecutive missed working days -> warning email.
 * - 3+ consecutive missed working days -> login block + blocked email.
 * Days forgiven by an HR unblock (attendanceLoginUnblockedAt) are ignored.
 */
export async function evaluateConsecutiveMissedAttendance(): Promise<void> {
  const emailEnabled = isEmailEnabled();

  const today = todayIstStr();
  const endDate = addDaysStr(today, -1);
  const startDate = addDaysStr(today, -CONSECUTIVE_CHECK_LOOKBACK_DAYS);
  const dates = datesInRange(startDate, endDate);
  if (dates.length === 0) return;

  // The streak evaluation also drives login blocking, so it must run even
  // when automatic emails are disabled — the flags only gate email delivery.
  const [automaticWarning, automaticBlocked] = await Promise.all([
    isAutomaticNotificationEnabled('attendance_consecutive_missed'),
    isAutomaticNotificationEnabled('attendance_login_blocked'),
  ]);

  const employees = await EmployeeModel.find({
    isDeleted: false,
    employmentStatus: { $in: ACTIVE_EMPLOYMENT_STATUSES },
    joinDate: { $lte: today },
  })
    .select('_id employeeCode fullName workEmail joinDate attendanceLoginBlocked attendanceLoginUnblockedAt')
    .lean<any[]>()
    .exec();

  if (employees.length === 0) return;

  const employeeIds = employees.map((e) => e._id as Types.ObjectId);

  const [scheduleData, holidays, leaveRequests, attendanceRecords] = await Promise.all([
    resolveSchedulesForEmployees(employeeIds),
    HolidayModel.find({
      date: { $gte: startDate, $lte: endDate },
      isActive: true,
      isDeleted: false,
    })
      .select('date')
      .lean<any[]>()
      .exec(),
    EmployeeRequestModel.find({
      employeeId: { $in: employeeIds },
      status: 'Approved',
      requestType: { $in: LEAVE_REQUEST_TYPES },
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
    })
      .select('employeeId startDate endDate')
      .lean<any[]>()
      .exec(),
    AttendanceRecordModel.find({
      employeeId: { $in: employeeIds },
      attendanceDate: { $gte: startDate, $lte: endDate },
    })
      .select('employeeId attendanceDate')
      .lean<any[]>()
      .exec(),
  ]);

  const holidaySet = new Set(holidays.map((h) => h.date));
  const attendanceSet = new Set(
    attendanceRecords.map((r) => `${r.employeeId.toString()}:${r.attendanceDate}`)
  );

  const leaveDatesByEmp = new Map<string, Set<string>>();
  for (const req of leaveRequests) {
    const empKey = req.employeeId.toString();
    let leaveSet = leaveDatesByEmp.get(empKey);
    if (!leaveSet) {
      leaveSet = new Set<string>();
      leaveDatesByEmp.set(empKey, leaveSet);
    }
    for (const d of datesBetween(req.startDate, req.endDate)) {
      if (d >= startDate && d <= endDate) leaveSet.add(d);
    }
  }

  let warnings = 0;
  let blocked = 0;
  let failed = 0;

  for (const emp of employees) {
    const empId = emp._id.toString();
    try {
      const unblockDate = emp.attendanceLoginUnblockedAt
        ? istDateStr(new Date(emp.attendanceLoginUnblockedAt))
        : null;

      const schedule = scheduleData.scheduleByEmp.get(empId);
      const weeklyOffDays = schedule?.weeklyOffDays ?? [0];
      const leaveSet = leaveDatesByEmp.get(empId);

      let streak = 0;
      let streakStart: string | null = null;
      let streakEnd: string | null = null;

      for (let i = dates.length - 1; i >= 0; i--) {
        const date = dates[i];
        // Days on/before an HR unblock are forgiven.
        if (unblockDate && date <= unblockDate) break;
        // Days before the employee joined cannot be missed.
        if (emp.joinDate && date < emp.joinDate) break;
        // Non-working days neither count nor break the streak.
        if (holidaySet.has(date)) continue;
        if (weeklyOffDays.includes(dayOfWeekFromDateStr(date))) continue;
        if (leaveSet?.has(date)) continue;
        // Working day: attendance present breaks the streak.
        if (attendanceSet.has(`${empId}:${date}`)) break;
        streak += 1;
        streakEnd = streakEnd ?? date;
        streakStart = date;
      }

      if (streak < CONSECUTIVE_MISSED_WARNING_DAYS || !streakStart || !streakEnd) continue;

      const missedDays = streak;
      const displayStart = formatDateForEmail(streakStart);
      const displayEnd = formatDateForEmail(streakEnd);
      const templateParams = {
        employeeName: emp.fullName,
        missedDays: String(missedDays),
        startDate: displayStart,
        endDate: displayEnd,
        loginUrl: LOGIN_URL,
      };

      if (streak >= CONSECUTIVE_MISSED_BLOCK_DAYS) {
        if (emp.attendanceLoginBlocked) continue;

        // The block is a security action — it applies even when the
        // notification template is disabled; the email is best-effort.
        await EmployeeModel.updateOne(
          { _id: emp._id },
          {
            $set: {
              attendanceLoginBlocked: true,
              attendanceLoginBlockedAt: new Date(),
              attendanceLoginBlockedReason: `${missedDays} consecutive missed attendance days (${displayStart} – ${displayEnd})`,
              attendanceLoginBlockedBy: null,
            },
          }
        ).exec();
        blocked += 1;

        if (emailEnabled && automaticBlocked && emp.workEmail) {
          const ok = await enqueueRenderedEmail({
            templateId: 'attendance_login_blocked',
            recipient: emp.workEmail,
            relatedRecordId: empId,
            templateParams,
            idempotencyKey: `email:attendance-blocked:${empId}:${today}`,
          });
          if (!ok) failed += 1;
        }
        continue;
      }

      if (!emailEnabled || !automaticWarning || !emp.workEmail) continue;

      const ok = await enqueueRenderedEmail({
        templateId: 'attendance_consecutive_missed',
        recipient: emp.workEmail,
        relatedRecordId: empId,
        templateParams,
        idempotencyKey: `email:attendance-warning:${empId}:${streakEnd}`,
      });
      if (ok) warnings += 1;
      else failed += 1;
    } catch (err) {
      failed += 1;
      logger.error({ err, employeeId: empId }, 'Failed to process consecutive-missed evaluation');
    }
  }

  logger.info(
    { warnings, blocked, failed },
    'Consecutive-missed attendance evaluation completed'
  );
}

/**
 * HR/Admin action: restore CRM login access for an attendance-blocked employee.
 * Days on/before the unblock timestamp are forgiven by the streak evaluator.
 */
export async function listLoginBlockedEmployees(): Promise<
  Array<{
    employeeId: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    department: string;
    designation: string;
    blockedAt: string | null;
    reason: string | null;
  }>
> {
  const employees = await EmployeeModel.find({
    isDeleted: false,
    attendanceLoginBlocked: true,
  })
    .select(
      '_id employeeCode fullName workEmail department designation attendanceLoginBlockedAt attendanceLoginBlockedReason'
    )
    .sort({ attendanceLoginBlockedAt: -1 })
    .lean<any[]>()
    .exec();

  return employees.map((e) => ({
    employeeId: e._id.toString(),
    employeeCode: e.employeeCode,
    fullName: e.fullName,
    workEmail: e.workEmail,
    department: e.department,
    designation: e.designation,
    blockedAt: e.attendanceLoginBlockedAt
      ? new Date(e.attendanceLoginBlockedAt).toISOString()
      : null,
    reason: e.attendanceLoginBlockedReason || null,
  }));
}

export async function unblockEmployeeAttendanceLogin(
  employeeId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ employeeId: string; unblocked: boolean }> {
  if (!Types.ObjectId.isValid(employeeId)) {
    throw new ValidationError('Invalid employee identifier.');
  }

  const emp = await EmployeeModel.findOne({
    _id: new Types.ObjectId(employeeId),
    isDeleted: false,
  })
    .select('_id fullName employeeCode attendanceLoginBlocked')
    .lean<any>()
    .exec();

  if (!emp) {
    throw new NotFoundError('Employee record not found.');
  }
  if (!emp.attendanceLoginBlocked) {
    throw new ValidationError('This employee\'s login is not blocked.');
  }

  await EmployeeModel.updateOne(
    { _id: emp._id },
    {
      $set: {
        attendanceLoginBlocked: false,
        attendanceLoginUnblockedAt: new Date(),
        attendanceLoginUnblockedBy: new Types.ObjectId(actor.user.id),
      },
    }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    actorName: actor.employee?.fullName,
    module: 'attendance',
    action: 'ATTENDANCE_LOGIN_UNBLOCKED',
    targetResource: 'employees',
    targetId: empIdString(emp._id),
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: {
      employeeCode: emp.employeeCode,
      employeeName: emp.fullName,
    },
  });

  return { employeeId: empIdString(emp._id), unblocked: true };
}

function empIdString(id: unknown): string {
  return String((id as { toString(): string }).toString());
}

let reminderTask: ScheduledTask | null = null;

export function startAttendanceReminderScheduler(): void {
  if (reminderTask) {
    logger.warn('Attendance reminder scheduler already running');
    return;
  }

  reminderTask = cron.schedule(
    '40 9 * * *',
    async () => {
      try {
        await sendAttendanceReminders();
        await evaluateConsecutiveMissedAttendance();
      } catch (err) {
        logger.error({ err }, 'Attendance reminder scheduler run failed');
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  logger.info('Attendance reminder scheduler started (09:40 IST daily)');
}

export function stopAttendanceReminderScheduler(): void {
  if (reminderTask) {
    reminderTask.stop();
    reminderTask = null;
    logger.info('Attendance reminder scheduler stopped');
  }
}

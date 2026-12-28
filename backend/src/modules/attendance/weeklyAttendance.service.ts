import cron, { ScheduledTask } from 'node-cron';
import { Types } from 'mongoose';
import {
  AttendanceRecordModel,
  EmployeeRequestModel,
} from '../../models/hr/index.js';
import { EmployeeModel } from '../../models/identity/index.js';
import { HolidayModel } from '../../models/system/index.js';
import { logger } from '../../utils/logger.js';
import {
  dayOfWeekFromDateStr,
  derivePrimaryClassification,
  resolveSchedulesForEmployees,
  todayIstStr,
} from './attendance.service.js';
import { isEmailEnabled } from '../email/email.config.js';
import { isAutomaticNotificationEnabled } from '../email/email.service.js';
import {
  ACTIVE_EMPLOYMENT_STATUSES,
  LEAVE_REQUEST_TYPES,
  addDaysStr,
  datesInRange,
  enqueueRenderedEmail,
  formatDateForEmail,
} from './attendanceReminder.service.js';

/**
 * Weekly attendance summary — runs every Sunday (IST) and evaluates the
 * previous Monday–Saturday working week for every active employee:
 * - Employees late on one or more working days get a "weekly_late_attendance"
 *   email listing the late dates and check-in times.
 * - Employees present on time for every working day (no leave, no late
 *   arrivals) get a "weekly_attendance_appreciation" email.
 */
export async function evaluateWeeklyAttendanceSummary(): Promise<void> {
  const today = todayIstStr();
  // The job is scheduled for Sunday; guard in case it is invoked manually.
  if (dayOfWeekFromDateStr(today) !== 0) {
    logger.info({ date: today }, 'Weekly attendance summary skipped: not Sunday');
    return;
  }

  const emailEnabled = isEmailEnabled();
  const [automaticLate, automaticAppreciation] = await Promise.all([
    isAutomaticNotificationEnabled('weekly_late_attendance'),
    isAutomaticNotificationEnabled('weekly_attendance_appreciation'),
  ]);

  if (!emailEnabled || (!automaticLate && !automaticAppreciation)) {
    logger.info('Weekly attendance summary skipped: email service or automatic notifications disabled');
    return;
  }

  const endDate = addDaysStr(today, -1); // Saturday
  const startDate = addDaysStr(today, -6); // Monday
  const dates = datesInRange(startDate, endDate);
  if (dates.length === 0) return;

  const weekLabel = `${formatDateForEmail(startDate)} – ${formatDateForEmail(endDate)}`;

  const employees = await EmployeeModel.find({
    isDeleted: false,
    employmentStatus: { $in: ACTIVE_EMPLOYMENT_STATUSES },
    joinDate: { $lte: endDate },
    attendanceLoginBlocked: { $ne: true },
  })
    .select('_id employeeCode fullName workEmail joinDate')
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
      .select('employeeId attendanceDate status isLateArrival statusOverride checkInTime')
      .lean<any[]>()
      .exec(),
  ]);

  const holidaySet = new Set(holidays.map((h) => h.date));

  const leaveDatesByEmp = new Map<string, Set<string>>();
  for (const req of leaveRequests) {
    const empKey = req.employeeId.toString();
    let leaveSet = leaveDatesByEmp.get(empKey);
    if (!leaveSet) {
      leaveSet = new Set<string>();
      leaveDatesByEmp.set(empKey, leaveSet);
    }
    for (const d of datesInRange(req.startDate, req.endDate)) {
      if (d >= startDate && d <= endDate) leaveSet.add(d);
    }
  }

  const recordsByEmp = new Map<string, Map<string, any>>();
  for (const rec of attendanceRecords) {
    const empKey = rec.employeeId.toString();
    let dayMap = recordsByEmp.get(empKey);
    if (!dayMap) {
      dayMap = new Map<string, any>();
      recordsByEmp.set(empKey, dayMap);
    }
    dayMap.set(rec.attendanceDate, rec);
  }

  let lateSent = 0;
  let appreciationSent = 0;
  let failed = 0;

  for (const emp of employees) {
    const empId = emp._id.toString();
    if (!emp.workEmail) continue;

    try {
      const schedule = scheduleData.scheduleByEmp.get(empId);
      const weeklyOffDays = schedule?.weeklyOffDays ?? [0];
      const leaveSet = leaveDatesByEmp.get(empId);
      const hasLeave = (leaveSet?.size ?? 0) > 0;
      const dayMap = recordsByEmp.get(empId);

      const workingDates = dates.filter(
        (d) =>
          d >= (emp.joinDate || '') &&
          !holidaySet.has(d) &&
          !weeklyOffDays.includes(dayOfWeekFromDateStr(d)) &&
          !leaveSet?.has(d)
      );

      const lateItems: string[] = [];
      let allPresentOnTime = workingDates.length > 0;

      for (const d of workingDates) {
        const rec = dayMap?.get(d);
        if (!rec) {
          allPresentOnTime = false;
          continue;
        }
        const primary = derivePrimaryClassification(rec);
        if (primary === 'Late') {
          allPresentOnTime = false;
          lateItems.push(formatLateItem(d, rec.checkInTime));
        } else if (primary !== 'Present') {
          allPresentOnTime = false;
        }
      }

      if (lateItems.length > 0) {
        if (!automaticLate) continue;
        const ok = await enqueueRenderedEmail({
          templateId: 'weekly_late_attendance',
          recipient: emp.workEmail,
          relatedRecordId: empId,
          templateParams: {
            employeeName: emp.fullName,
            lateDays: String(lateItems.length),
            lateDateItems: lateItems,
            weekLabel,
          },
          idempotencyKey: `email:weekly-late:${empId}:${startDate}`,
        });
        if (ok) lateSent += 1;
        else failed += 1;
        continue;
      }

      if (allPresentOnTime && !hasLeave) {
        if (!automaticAppreciation) continue;
        const ok = await enqueueRenderedEmail({
          templateId: 'weekly_attendance_appreciation',
          recipient: emp.workEmail,
          relatedRecordId: empId,
          templateParams: {
            employeeName: emp.fullName,
            weekLabel,
          },
          idempotencyKey: `email:weekly-appreciation:${empId}:${startDate}`,
        });
        if (ok) appreciationSent += 1;
        else failed += 1;
      }
    } catch (err) {
      failed += 1;
      logger.error({ err, employeeId: empId }, 'Failed to process weekly attendance summary');
    }
  }

  logger.info(
    { week: `${startDate} to ${endDate}`, lateSent, appreciationSent, failed },
    'Weekly attendance summary completed'
  );
}

function formatLateItem(dateStr: string, checkInTime?: string): string {
  const day = new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return checkInTime ? `${day}, checked in at ${formatTime12(checkInTime)}` : day;
}

function formatTime12(time?: string): string {
  if (!time) return '';
  const [hStr, mStr] = time.split(':');
  const h = Number(hStr);
  const m = Number(mStr ?? '0');
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

let weeklyTask: ScheduledTask | null = null;

export function startWeeklyAttendanceScheduler(): void {
  if (weeklyTask) {
    logger.warn('Weekly attendance summary scheduler already running');
    return;
  }

  weeklyTask = cron.schedule(
    '0 10 * * 0',
    async () => {
      try {
        await evaluateWeeklyAttendanceSummary();
      } catch (err) {
        logger.error({ err }, 'Weekly attendance summary scheduler run failed');
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  logger.info('Weekly attendance summary scheduler started (10:00 IST every Sunday)');
}

export function stopWeeklyAttendanceScheduler(): void {
  if (weeklyTask) {
    weeklyTask.stop();
    weeklyTask = null;
    logger.info('Weekly attendance summary scheduler stopped');
  }
}

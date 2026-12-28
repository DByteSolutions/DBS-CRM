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
  datesInRange,
  enqueueRenderedEmail,
} from './attendanceReminder.service.js';

/**
 * Monthly attendance appreciation — runs on the 1st of every month (IST) and
 * evaluates the previous calendar month. Employees who were present on every
 * working day, with zero late arrivals and no approved leave, receive a
 * "monthly_attendance_appreciation" email.
 */
export async function evaluateMonthlyAttendanceAppreciation(): Promise<void> {
  if (!isEmailEnabled()) {
    logger.info('Monthly attendance appreciation skipped: email service is disabled');
    return;
  }

  const automaticEnabled = await isAutomaticNotificationEnabled(
    'monthly_attendance_appreciation'
  );
  if (!automaticEnabled) {
    logger.info('Monthly attendance appreciation skipped: automatic notifications disabled');
    return;
  }

  // Previous calendar month (cron fires on the 1st IST; derive from the
  // IST date string so server timezone cannot shift the month boundary).
  const todayStr = todayIstStr();
  const [year, month] = todayStr.split('-').map(Number);
  const prevMonthEnd = new Date(Date.UTC(year, month - 1, 0));
  const endDate = prevMonthEnd.toISOString().slice(0, 10);
  const startDate = `${endDate.slice(0, 7)}-01`;
  const dates = datesInRange(startDate, endDate);
  if (dates.length === 0) return;

  const monthLabel = prevMonthEnd.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const monthKey = endDate.slice(0, 7); // YYYY-MM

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
      .select('employeeId attendanceDate status isLateArrival statusOverride')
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

  const presentSetByEmp = new Map<string, Set<string>>();
  for (const rec of attendanceRecords) {
    if (derivePrimaryClassification(rec) !== 'Present') continue;
    const empKey = rec.employeeId.toString();
    let daySet = presentSetByEmp.get(empKey);
    if (!daySet) {
      daySet = new Set<string>();
      presentSetByEmp.set(empKey, daySet);
    }
    daySet.add(rec.attendanceDate);
  }

  let sent = 0;
  let failed = 0;

  for (const emp of employees) {
    const empId = emp._id.toString();
    if (!emp.workEmail) continue;

    try {
      // Any approved leave overlapping the month disqualifies the employee.
      if ((leaveDatesByEmp.get(empId)?.size ?? 0) > 0) continue;

      const schedule = scheduleData.scheduleByEmp.get(empId);
      const weeklyOffDays = schedule?.weeklyOffDays ?? [0];
      const presentDates = presentSetByEmp.get(empId);

      const workingDates = dates.filter(
        (d) =>
          d >= (emp.joinDate || '') &&
          !holidaySet.has(d) &&
          !weeklyOffDays.includes(dayOfWeekFromDateStr(d))
      );

      if (workingDates.length === 0) continue;

      const perfect = workingDates.every((d) => presentDates?.has(d));
      if (!perfect) continue;

      const ok = await enqueueRenderedEmail({
        templateId: 'monthly_attendance_appreciation',
        recipient: emp.workEmail,
        relatedRecordId: empId,
        templateParams: {
          employeeName: emp.fullName,
          monthLabel,
        },
        idempotencyKey: `email:monthly-appreciation:${empId}:${monthKey}`,
      });
      if (ok) sent += 1;
      else failed += 1;
    } catch (err) {
      failed += 1;
      logger.error({ err, employeeId: empId }, 'Failed to process monthly attendance appreciation');
    }
  }

  logger.info(
    { month: monthKey, sent, failed },
    'Monthly attendance appreciation completed'
  );
}

let monthlyTask: ScheduledTask | null = null;

export function startMonthlyAttendanceScheduler(): void {
  if (monthlyTask) {
    logger.warn('Monthly attendance appreciation scheduler already running');
    return;
  }

  monthlyTask = cron.schedule(
    '0 10 1 * *',
    async () => {
      try {
        await evaluateMonthlyAttendanceAppreciation();
      } catch (err) {
        logger.error({ err }, 'Monthly attendance appreciation scheduler run failed');
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  logger.info('Monthly attendance appreciation scheduler started (10:00 IST on the 1st)');
}

export function stopMonthlyAttendanceScheduler(): void {
  if (monthlyTask) {
    monthlyTask.stop();
    monthlyTask = null;
    logger.info('Monthly attendance appreciation scheduler stopped');
  }
}

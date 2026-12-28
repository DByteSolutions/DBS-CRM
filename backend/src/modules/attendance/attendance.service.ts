import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import { parsePaginationQuery } from '../../api/contracts/pagination.js';
import { buildPaginationMeta } from '../../api/contracts/response.js';
import { hasModulePermission } from '../../authorization/permissionEvaluator.js';
import { PermissionDeniedError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import {
  AttendanceCorrectionModel,
  AttendanceRecordModel,
} from '../../models/hr/index.js';
import {
  EmployeeModel,
  TeamMembershipModel,
  TeamModel,
  UserModel,
} from '../../models/identity/index.js';
import {
  HolidayCalendarModel,
  HolidayModel,
  SystemSettingsModel,
  WorkdayTemplateModel,
} from '../../models/system/index.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import {
  BulkMarkAttendanceBody,
  CorrectionsQuery,
  CorrectAttendanceBody,
  DailyAttendanceQuery,
  MarkAttendanceBody,
  MonthlyAttendanceQuery,
} from './attendance.validation.js';

const IST_OFFSET_MS = 330 * 60 * 1000;

export function todayIstStr(): string {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function currentIstMonthStr(): string {
  return todayIstStr().slice(0, 7);
}

/** Returns 0 (Sun)–6 (Sat) for a YYYY-MM-DD date string, independent of server TZ. */
export function dayOfWeekFromDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function computeWorkDurationMinutes(
  checkIn?: string,
  checkOut?: string,
  _breakMinutes = 60
): number | undefined {
  if (!checkIn || !checkOut) return undefined;
  const start = parseHHMM(checkIn);
  let end = parseHHMM(checkOut);
  if (end < start) {
    // Overnight shift support
    end += 24 * 60;
  }
  const gross = end - start;
  if (gross <= 0) return 0;
  // No automatic break deduction - count all elapsed time
  return gross;
}

/**
 * Breaks a completed session into elapsed / unpaid-break / net-working parts
 * using the authoritative HH:mm calculation. Returns nulls for incomplete
 * sessions — callers must not fabricate durations.
 *
 * NOTE: No automatic break deduction is applied - elapsed equals net.
 */
export function computeDurationBreakdown(
  checkIn?: string,
  checkOut?: string,
  _breakMinutes = 0
): {
  elapsedMinutes: number | null;
  unpaidBreakMinutes: number | null;
  netWorkMinutes: number | null;
} {
  if (!checkIn || !checkOut) {
    return { elapsedMinutes: null, unpaidBreakMinutes: null, netWorkMinutes: null };
  }
  const elapsed = computeWorkDurationMinutes(checkIn, checkOut, 0) ?? null;
  return {
    elapsedMinutes: elapsed,
    unpaidBreakMinutes: 0,
    netWorkMinutes: elapsed,
  };
}

export function isCheckInLate(
  checkIn: string | undefined,
  workdayStart: string,
  lateGraceMinutes: number
): boolean {
  if (!checkIn) return false;
  return parseHHMM(checkIn) > parseHHMM(workdayStart) + lateGraceMinutes;
}

export interface ResolvedSchedule {
  shiftName: string;
  workdayStart: string;
  workdayEnd: string;
  lateGraceMinutes: number;
  breakDurationMinutes: number;
  weeklyOffDays: number[];
}

export async function resolveSchedulesForEmployees(
  employeeIds: Types.ObjectId[],
  attendanceDate?: string
): Promise<{
  scheduleByEmp: Map<string, ResolvedSchedule>;
  teamByEmp: Map<string, { id: string; name: string; code: string }>;
  isOrgHoliday: boolean;
}> {
  const [orgSettings, memberships, holidayDoc] = await Promise.all([
    SystemSettingsModel.findOne({ settingsKey: 'organization_default' })
      .select('workingSchedule')
      .lean<any>()
      .exec(),
    employeeIds.length > 0
      ? TeamMembershipModel.find({ employeeId: { $in: employeeIds } })
          .select('employeeId teamId')
          .lean<any[]>()
          .exec()
      : Promise.resolve([]),
    attendanceDate
      ? HolidayModel.findOne({ date: attendanceDate, isActive: true }).lean<any>().exec()
      : Promise.resolve(null),
  ]);

  const defaultSchedule: ResolvedSchedule = {
    shiftName: orgSettings?.workingSchedule?.standardShiftName || 'General',
    workdayStart: orgSettings?.workingSchedule?.workdayStart || '09:30',
    workdayEnd: orgSettings?.workingSchedule?.workdayEnd || '18:30',
    lateGraceMinutes: orgSettings?.workingSchedule?.lateGraceMinutes ?? 15,
    breakDurationMinutes: orgSettings?.workingSchedule?.breakDurationMinutes ?? 60,
    weeklyOffDays: orgSettings?.workingSchedule?.weeklyOffDays || [0],
  };

  const teamIds = Array.from(
    new Set(memberships.map((m) => m.teamId?.toString()).filter(Boolean))
  ).map((hex) => new Types.ObjectId(hex));

  const teams =
    teamIds.length > 0
      ? await TeamModel.find({ _id: { $in: teamIds }, isDeleted: false })
          .select('name code workdayTemplateId holidayCalendarId')
          .lean<any[]>()
          .exec()
      : [];

  const templateIds = Array.from(
    new Set(teams.map((t) => t.workdayTemplateId?.toString()).filter(Boolean))
  ).map((hex) => new Types.ObjectId(hex));

  const templates =
    templateIds.length > 0
      ? await WorkdayTemplateModel.find({ _id: { $in: templateIds }, isDeleted: false })
          .lean<any[]>()
          .exec()
      : [];

  const templateById = new Map(templates.map((t) => [t._id.toString(), t]));
  const teamById = new Map(teams.map((t) => [t._id.toString(), t]));

  const scheduleByEmp = new Map<string, ResolvedSchedule>();
  const teamByEmp = new Map<string, { id: string; name: string; code: string }>();

  for (const m of memberships) {
    const empKey = m.employeeId?.toString();
    const team = m.teamId ? teamById.get(m.teamId.toString()) : undefined;
    if (!empKey || !team) continue;

    if (!teamByEmp.has(empKey)) {
      teamByEmp.set(empKey, {
        id: team._id.toString(),
        name: team.name,
        code: team.code,
      });
    }

    const tpl = team.workdayTemplateId ? templateById.get(team.workdayTemplateId.toString()) : null;
    if (tpl && !scheduleByEmp.has(empKey)) {
      scheduleByEmp.set(empKey, {
        shiftName: tpl.name || defaultSchedule.shiftName,
        workdayStart: tpl.workdayStart || defaultSchedule.workdayStart,
        workdayEnd: tpl.workdayEnd || defaultSchedule.workdayEnd,
        lateGraceMinutes: defaultSchedule.lateGraceMinutes,
        breakDurationMinutes: tpl.breakDurationMinutes ?? defaultSchedule.breakDurationMinutes,
        weeklyOffDays: tpl.weeklyOffDays || defaultSchedule.weeklyOffDays,
      });
    }
  }

  for (const empId of employeeIds) {
    const key = empId.toHexString();
    if (!scheduleByEmp.has(key)) {
      scheduleByEmp.set(key, defaultSchedule);
    }
  }

  return { scheduleByEmp, teamByEmp, isOrgHoliday: Boolean(holidayDoc) };
}

async function resolveAuthorizedEmployeeFilter(
  actor: AuthenticatedActor,
  department?: string,
  teamId?: string,
  search?: string,
  maxDate?: string
): Promise<Record<string, unknown>> {
  const grant = actor.effectiveGrants.modules.attendance;
  const scope = grant?.scope || 'own';
  const empId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;

  const filter: Record<string, unknown> = { isDeleted: false };
  if (maxDate) {
    filter.joinDate = { $lte: maxDate };
  }

  if (scope === 'own' || scope === 'assigned') {
    filter._id = empId ? empId : new Types.ObjectId('000000000000000000000000');
  } else if (scope === 'team') {
    if (!empId) {
      filter._id = new Types.ObjectId('000000000000000000000000');
    } else {
      const myMemberships = await TeamMembershipModel.find({
        employeeId: empId,
      })
        .select('teamId')
        .lean();
      const tIds = myMemberships.map((m: any) => m.teamId);
      const peers =
        tIds.length > 0
          ? await TeamMembershipModel.find({ teamId: { $in: tIds } })
              .select('employeeId')
              .lean()
          : [];
      const allowedIds = Array.from(
        new Set([empId.toHexString(), ...peers.map((p: any) => p.employeeId?.toString()).filter(Boolean)])
      ).map((hex) => new Types.ObjectId(hex));
      filter._id = { $in: allowedIds };
    }
  }

  if (department) {
    filter.department = department;
  }
  if (teamId) {
    const teamMembers = await TeamMembershipModel.find({
      teamId: new Types.ObjectId(teamId),
    })
      .select('employeeId')
      .lean();
    const memberIds = teamMembers.map((m: any) => m.employeeId);
    if (filter._id && typeof filter._id === 'object' && '$in' in (filter._id as any)) {
      const existing = (filter._id as any).$in as Types.ObjectId[];
      filter._id = {
        $in: existing.filter((id) => memberIds.some((m: Types.ObjectId) => m.equals(id))),
      };
    } else if (!filter._id) {
      filter._id = { $in: memberIds };
    }
  }
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { fullName: regex },
      { employeeCode: regex },
      { workEmail: regex },
      { designation: regex },
    ];
  }

  return filter;
}

export function derivePrimaryClassification(record: any | null): string {
  if (!record) return 'Not Marked';
  // HR/Admin authorized override takes precedence over the system-derived
  // classification. The underlying status/isLateArrival evidence is preserved.
  if (record.statusOverride) return record.statusOverride;
  if (record.status === 'Present' && record.isLateArrival) return 'Late';
  return record.status;
}

type AttendanceStatusOverride =
  | 'Present'
  | 'Absent'
  | 'Half Day'
  | 'On Leave'
  | 'Weekly Off'
  | 'Holiday'
  | 'Late'
  | null;

/**
 * Computes the HR override value for a requested status.
 * Returns null when the requested status matches what the system would
 * derive anyway (no override needed), otherwise the requested status.
 */
export function resolveStatusOverride(
  requestedStatus: string,
  systemStatus: string,
  systemIsLate: boolean
): AttendanceStatusOverride {
  const systemDerived = systemStatus === 'Present' && systemIsLate ? 'Late' : systemStatus;
  if (requestedStatus === systemDerived) return null;
  return requestedStatus as AttendanceStatusOverride;
}

const CALENDAR_ATTENDANCE_STATUSES = [
  'Present',
  'Absent',
  'Late',
  'Half Day',
  'On Leave',
  'Weekly Off',
  'Holiday',
] as const;

function isValidIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

function datesInRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  let cursor = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  while (cursor <= end) {
    dates.push(new Date(cursor).toISOString().slice(0, 10));
    cursor += 24 * 60 * 60 * 1000;
  }
  return dates;
}

/**
 * Returns a minimal date -> status map for the authenticated employee's calendar.
 * Only dates with a finalized attendance classification are returned so the
 * frontend can apply the corresponding background color. Unrecorded working
 * days are intentionally omitted (neutral calendar cell).
 */
export async function getCalendarAttendanceSummary(
  rawQuery: { startDate?: string; endDate?: string },
  actor: AuthenticatedActor
): Promise<{ days: Array<{ date: string; status: string }> }> {
  if (!actor.employee?.id) {
    throw new PermissionDeniedError('No canonical employee profile is linked to this account.');
  }

  const today = todayIstStr();
  const startDate = rawQuery.startDate && isValidIsoDate(rawQuery.startDate)
    ? rawQuery.startDate
    : addDaysStr(today, -45);
  const endDate = rawQuery.endDate && isValidIsoDate(rawQuery.endDate)
    ? rawQuery.endDate
    : addDaysStr(today, 45);

  if (startDate > endDate) {
    throw new ValidationError('startDate must be on or before endDate.');
  }

  const empObjId = new Types.ObjectId(actor.employee.id);

  const [records, scheduleData, holidays] = await Promise.all([
    AttendanceRecordModel.find({
      employeeId: empObjId,
      attendanceDate: { $gte: startDate, $lte: endDate },
    })
      .select('attendanceDate status isLateArrival')
      .lean<any[]>()
      .exec(),
    resolveSchedulesForEmployees([empObjId], today),
    HolidayModel.find({
      date: { $gte: startDate, $lte: endDate },
      isActive: true,
      isDeleted: false,
    })
      .select('date')
      .lean<any[]>()
      .exec(),
  ]);

  const schedule = scheduleData.scheduleByEmp.get(empObjId.toHexString());
  const weeklyOffDays = schedule?.weeklyOffDays ?? [0];
  const holidaySet = new Set(holidays.map((h) => h.date));
  const recordByDate = new Map<string, any>();
  for (const r of records) recordByDate.set(r.attendanceDate, r);

  const days: Array<{ date: string; status: string }> = [];
  for (const date of datesInRange(startDate, endDate)) {
    const record = recordByDate.get(date);
    if (record) {
      const status = derivePrimaryClassification(record);
      if (CALENDAR_ATTENDANCE_STATUSES.includes(status as any)) {
        days.push({ date, status });
      }
      continue;
    }
    // No attendance record: classify only non-working days so the rest stay neutral.
    if (holidaySet.has(date)) {
      days.push({ date, status: 'Holiday' });
      continue;
    }
    const dayOfWeek = dayOfWeekFromDateStr(date);
    if (weeklyOffDays.includes(dayOfWeek)) {
      days.push({ date, status: 'Weekly Off' });
    }
  }

  return { days };
}

function addDaysStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export async function getDailyAttendance(
  rawQuery: DailyAttendanceQuery,
  actor: AuthenticatedActor
) {
  const attendanceDate = rawQuery.date || todayIstStr();
  const { page, limit, skip } = parsePaginationQuery(rawQuery);

  const empFilter = await resolveAuthorizedEmployeeFilter(
    actor,
    rawQuery.department,
    rawQuery.teamId,
    rawQuery.search,
    attendanceDate
  );

  const employees = await EmployeeModel.find(empFilter)
    .sort({ employeeCode: 1 })
    .select('_id employeeCode fullName workEmail department designation initials employmentStatus joinDate')
    .lean<any[]>()
    .exec();

  const empIds = employees.map((e) => e._id as Types.ObjectId);
  const [records, scheduleData] = await Promise.all([
    empIds.length > 0
      ? AttendanceRecordModel.find({
          employeeId: { $in: empIds },
          attendanceDate,
        })
          .lean<any[]>()
          .exec()
      : Promise.resolve([]),
    resolveSchedulesForEmployees(empIds, attendanceDate),
  ]);

  const recordByEmp = new Map<string, any>();
  for (const r of records) {
    recordByEmp.set(r.employeeId.toString(), r);
  }

  const dayOfWeek = dayOfWeekFromDateStr(attendanceDate);

  // Compute exclusive KPIs across the authorized roster for the selected date
  const summary = {
    totalEmployees: employees.length,
    present: 0,
    absent: 0,
    late: 0,
    onLeave: 0,
    notMarked: 0,
    halfDay: 0,
    nonWorking: 0,
  };

  const fullRows = employees.map((emp) => {
    const empKey = emp._id.toString();
    const rec = recordByEmp.get(empKey) || null;
    const schedule = scheduleData.scheduleByEmp.get(empKey)!;
    const team = scheduleData.teamByEmp.get(empKey) || null;
    const isWeeklyOff = schedule.weeklyOffDays.includes(dayOfWeek);
    const primaryStatus = derivePrimaryClassification(rec);

    if (primaryStatus === 'Present') summary.present += 1;
    else if (primaryStatus === 'Absent') summary.absent += 1;
    else if (primaryStatus === 'Late') summary.late += 1;
    else if (primaryStatus === 'On Leave') summary.onLeave += 1;
    else if (primaryStatus === 'Half Day') summary.halfDay += 1;
    else if (primaryStatus === 'Weekly Off' || primaryStatus === 'Holiday') summary.nonWorking += 1;
    else summary.notMarked += 1;

    return {
      employeeId: empKey,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      workEmail: emp.workEmail,
      initials: emp.initials,
      department: emp.department,
      designation: emp.designation,
      team,
      shift: {
        name: schedule.shiftName,
        start: schedule.workdayStart,
        end: schedule.workdayEnd,
        graceMinutes: schedule.lateGraceMinutes,
        breakMinutes: schedule.breakDurationMinutes,
      },
      isNonWorkingDay: scheduleData.isOrgHoliday || isWeeklyOff,
      attendanceDate,
      recordId: rec ? rec._id.toString() : null,
      primaryStatus,
      rawStatus: rec ? rec.status : null,
      statusOverride: rec?.statusOverride ?? null,
      isLateArrival: rec ? Boolean(rec.isLateArrival) : false,
      checkInTime: rec?.checkInTime || null,
      checkOutTime: rec?.checkOutTime || null,
      workDurationMinutes: rec?.workDurationMinutes ?? null,
      ...computeDurationBreakdown(
        rec?.checkInTime,
        rec?.checkOutTime,
        schedule.breakDurationMinutes
      ),
      workArrangement: rec?.workArrangement || 'In Office',
      checkInVerificationMethod: rec?.checkInVerificationMethod ?? null,
      verifiedOfficeNetworkName: rec?.verifiedOfficeNetworkName ?? null,
      networkVerifiedAt: rec?.networkVerifiedAt ? new Date(rec.networkVerifiedAt).toISOString() : null,
      exceptionCodes: rec?.exceptionCodes ?? [],
      remarks: rec?.remarks || '',
      isFinalized: rec ? Boolean(rec.isFinalized) : false,
      correctionCount: rec?.correctionCount ?? 0,
    };
  });

  // Apply status / check-in filters
  const filteredRows = fullRows.filter((row) => {
    if (rawQuery.status && row.primaryStatus !== rawQuery.status) return false;
    if (rawQuery.hasCheckIn === 'true' && !row.checkInTime) return false;
    if (rawQuery.hasCheckIn === 'false' && Boolean(row.checkInTime)) return false;
    if (rawQuery.missingCheckOut === 'true' && (!row.checkInTime || Boolean(row.checkOutTime))) {
      return false;
    }
    return true;
  });

  const pagedItems = filteredRows.slice(skip, skip + limit);

  return {
    date: attendanceDate,
    isHoliday: scheduleData.isOrgHoliday,
    summary,
    items: pagedItems,
    pagination: buildPaginationMeta(page, limit, filteredRows.length),
  };
}

export async function markSingleAttendance(
  body: MarkAttendanceBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const today = todayIstStr();
  if (body.attendanceDate > today) {
    throw new ValidationError('Cannot mark attendance for a future date.');
  }

  const empObjId = new Types.ObjectId(body.employeeId);
  const emp = await EmployeeModel.findOne({ _id: empObjId, isDeleted: false })
    .select('_id employeeCode fullName')
    .lean<any>()
    .exec();
  if (!emp) {
    throw new NotFoundError('Canonical employee record not found.');
  }

  const existing = await AttendanceRecordModel.findOne({
    employeeId: empObjId,
    attendanceDate: body.attendanceDate,
  })
    .lean<any>()
    .exec();

  if (existing && (existing.isFinalized || body.attendanceDate < today)) {
    throw new ValidationError(
      'Historical or finalized attendance records must be updated via the Attendance Correction workflow with a mandatory reason.'
    );
  }

  const { scheduleByEmp } = await resolveSchedulesForEmployees([empObjId], body.attendanceDate);
  const schedule = scheduleByEmp.get(empObjId.toHexString())!;

  const checkIn = body.checkInTime?.trim() || undefined;
  const checkOut = body.checkOutTime?.trim() || undefined;
  const normalizedStatus = body.status === 'Late' ? 'Present' : body.status;
  const isLate =
    body.status === 'Late' ||
    (normalizedStatus === 'Present' &&
      isCheckInLate(checkIn, schedule.workdayStart, schedule.lateGraceMinutes));
  const duration = computeWorkDurationMinutes(checkIn, checkOut, schedule.breakDurationMinutes);
  const statusOverride = resolveStatusOverride(body.status, normalizedStatus, isLate);
  const now = new Date();

  const saved = await AttendanceRecordModel.findOneAndUpdate(
    { employeeId: empObjId, attendanceDate: body.attendanceDate },
    {
      $set: {
        status: normalizedStatus,
        checkInTime: checkIn,
        checkOutTime: checkOut,
        workDurationMinutes: duration,
        isLateArrival: isLate,
        statusOverride,
        statusOverrideReason: statusOverride
          ? body.remarks?.trim() || 'HR manual attendance marking'
          : null,
        statusOverriddenBy: statusOverride ? new Types.ObjectId(actor.user.id) : null,
        statusOverriddenAt: statusOverride ? now : null,
        workArrangement: body.workArrangement || 'In Office',
        remarks: body.remarks || undefined,
        markedBy: new Types.ObjectId(actor.user.id),
        markedAt: now,
      },
    },
    { upsert: true, returnDocument: 'after', runValidators: true }
  )
    .lean<any>()
    .exec();

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'attendance',
    targetId: saved._id.toString(),
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: {
      operation: 'mark_attendance',
      employeeId: body.employeeId,
      attendanceDate: body.attendanceDate,
      status: normalizedStatus,
      isLateArrival: isLate,
    },
  });

  return saved;
}

export async function bulkMarkAttendance(
  body: BulkMarkAttendanceBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const marked: string[] = [];
  const failed: Array<{ employeeId: string; reason: string }> = [];

  for (const empId of body.employeeIds) {
    try {
      await markSingleAttendance(
        {
          employeeId: empId,
          attendanceDate: body.attendanceDate,
          status: body.status,
          checkInTime: body.checkInTime,
          checkOutTime: body.checkOutTime,
          workArrangement: body.workArrangement,
          remarks: body.remarks,
        },
        actor,
        ctx
      );
      marked.push(empId);
    } catch (err: any) {
      failed.push({ employeeId: empId, reason: err?.message || 'Unable to mark attendance' });
    }
  }

  return { marked: marked.length, failed };
}

export async function correctAttendanceRecord(
  body: CorrectAttendanceBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const today = todayIstStr();
  if (body.attendanceDate > today) {
    throw new ValidationError('Cannot correct attendance for a future date.');
  }

  const empObjId = new Types.ObjectId(body.employeeId);
  const empExists = await EmployeeModel.exists({ _id: empObjId, isDeleted: false });
  if (!empExists) {
    throw new NotFoundError('Canonical employee record not found.');
  }

  const existing = await AttendanceRecordModel.findOne({
    employeeId: empObjId,
    attendanceDate: body.attendanceDate,
  })
    .lean<any>()
    .exec();

  const { scheduleByEmp } = await resolveSchedulesForEmployees([empObjId], body.attendanceDate);
  const schedule = scheduleByEmp.get(empObjId.toHexString())!;

  const prevStatus = existing ? derivePrimaryClassification(existing) : 'Not Marked';
  const prevCheckIn = existing?.checkInTime;
  const prevCheckOut = existing?.checkOutTime;
  const prevWorkArrangement = existing?.workArrangement;

  const nextCheckIn = body.newCheckIn !== undefined ? body.newCheckIn || undefined : prevCheckIn;
  const nextCheckOut = body.newCheckOut !== undefined ? body.newCheckOut || undefined : prevCheckOut;
  const normalizedNewStatus = body.newStatus === 'Late' ? 'Present' : body.newStatus;
  const nextLate =
    body.newStatus === 'Late' ||
    (normalizedNewStatus === 'Present' &&
      isCheckInLate(nextCheckIn, schedule.workdayStart, schedule.lateGraceMinutes));
  const nextDuration = computeWorkDurationMinutes(
    nextCheckIn,
    nextCheckOut,
    schedule.breakDurationMinutes
  );
  // Preserve an explicit HR status decision (e.g. Late -> Present) as an
  // override so later system recalculation cannot silently revert it.
  const statusOverride = resolveStatusOverride(body.newStatus, normalizedNewStatus, nextLate);
  const now = new Date();

  const updated = await AttendanceRecordModel.findOneAndUpdate(
    { employeeId: empObjId, attendanceDate: body.attendanceDate },
    {
      $set: {
        status: normalizedNewStatus,
        checkInTime: nextCheckIn,
        checkOutTime: nextCheckOut,
        workDurationMinutes: nextDuration,
        isLateArrival: nextLate,
        statusOverride,
        statusOverrideReason: statusOverride ? body.correctionReason : null,
        statusOverriddenBy: statusOverride ? new Types.ObjectId(actor.user.id) : null,
        statusOverriddenAt: statusOverride ? now : null,
        ...(body.workArrangement ? { workArrangement: body.workArrangement } : {}),
        // Time corrections invalidate the exact server timestamps so all
        // views fall back to the corrected HH:mm values consistently.
        ...(body.newCheckIn !== undefined ? { checkInAt: null } : {}),
        ...(body.newCheckOut !== undefined ? { checkOutAt: null } : {}),
        ...(body.newCheckOut !== undefined ? { checkOutSource: 'CORRECTION' as const } : {}),
        lastCorrectedBy: new Types.ObjectId(actor.user.id),
      },
      $inc: { correctionCount: 1 },
    },
    { upsert: true, returnDocument: 'after', runValidators: true }
  )
    .lean<any>()
    .exec();

  const correction = await AttendanceCorrectionModel.create({
    attendanceRecordId: updated._id,
    employeeId: empObjId,
    attendanceDate: body.attendanceDate,
    previousStatus: prevStatus,
    newStatus: body.newStatus,
    previousCheckIn: prevCheckIn,
    newCheckIn: nextCheckIn,
    previousCheckOut: prevCheckOut,
    newCheckOut: nextCheckOut,
    previousWorkArrangement: prevWorkArrangement,
    newWorkArrangement: body.workArrangement || prevWorkArrangement,
    correctionReason: body.correctionReason,
    correctedBy: new Types.ObjectId(actor.user.id),
  });

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'attendance_corrections',
    targetId: correction._id.toString(),
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: {
      employeeId: body.employeeId,
      attendanceDate: body.attendanceDate,
      previousStatus: prevStatus,
      newStatus: normalizedNewStatus,
      reason: body.correctionReason,
    },
  });

  return { record: updated, correction };
}

export async function getMonthlyRegister(
  rawQuery: MonthlyAttendanceQuery,
  actor: AuthenticatedActor
) {
  const month = rawQuery.month || currentIstMonthStr();
  const [yearNum, monthNum] = month.split('-').map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const startDate = `${month}-01`;
  const endDate = `${month}-${String(daysInMonth).padStart(2, '0')}`;
  const today = todayIstStr();

  const { page, limit, skip } = parsePaginationQuery(rawQuery);
  const empFilter = await resolveAuthorizedEmployeeFilter(
    actor,
    rawQuery.department,
    rawQuery.teamId,
    rawQuery.search
  );

  const [employees, totalCount] = await Promise.all([
    EmployeeModel.find(empFilter)
      .sort({ employeeCode: 1 })
      .skip(skip)
      .limit(limit)
      .select('_id employeeCode fullName department designation initials joinDate')
      .lean<any[]>()
      .exec(),
    EmployeeModel.countDocuments(empFilter).exec(),
  ]);

  const empIds = employees.map((e) => e._id as Types.ObjectId);
  const [records, scheduleData, monthHolidays] = await Promise.all([
    empIds.length > 0
      ? AttendanceRecordModel.find({
          employeeId: { $in: empIds },
          attendanceDate: { $gte: startDate, $lte: endDate },
        })
          .lean<any[]>()
          .exec()
      : Promise.resolve([]),
    empIds.length > 0
      ? resolveSchedulesForEmployees(empIds)
      : Promise.resolve({ scheduleByEmp: new Map(), teamByEmp: new Map(), isOrgHoliday: false }),
    HolidayModel.find({
      date: { $gte: startDate, $lte: endDate },
      isActive: true,
      isDeleted: false,
    })
      .select('date')
      .lean<any[]>()
      .exec(),
  ]);
  const holidayDateSet = new Set(monthHolidays.map((h) => h.date));

  const recMap = new Map<string, any>();
  for (const r of records) {
    recMap.set(`${r.employeeId.toString()}:${r.attendanceDate}`, r);
  }

  const items = employees.map((emp) => {
    const empKey = emp._id.toString();
    const days: Record<number, { status: string; code: string }> = {};
    const totals = {
      present: 0,
      absent: 0,
      late: 0,
      onLeave: 0,
      notMarked: 0,
      nonWorking: 0,
      totalMinutes: 0,
    };

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${month}-${String(d).padStart(2, '0')}`;
      if (dateStr > today || (emp.joinDate && dateStr < emp.joinDate)) {
        days[d] = { status: 'Future', code: '—' };
        continue;
      }
      const rec = recMap.get(`${empKey}:${dateStr}`);
      const primary = derivePrimaryClassification(rec);
      if (rec?.workDurationMinutes) {
        totals.totalMinutes += rec.workDurationMinutes;
      }

      if (primary === 'Present') {
        totals.present += 1;
        days[d] = { status: 'Present', code: 'P' };
      } else if (primary === 'Late') {
        totals.late += 1;
        days[d] = { status: 'Late', code: 'L' };
      } else if (primary === 'Absent') {
        totals.absent += 1;
        days[d] = { status: 'Absent', code: 'A' };
      } else if (primary === 'On Leave') {
        totals.onLeave += 1;
        days[d] = { status: 'On Leave', code: 'LV' };
      } else if (primary === 'Half Day') {
        totals.present += 1;
        days[d] = { status: 'Half Day', code: 'HD' };
      } else if (primary === 'Weekly Off') {
        totals.nonWorking += 1;
        days[d] = { status: 'Weekly Off', code: 'WO' };
      } else if (primary === 'Holiday') {
        totals.nonWorking += 1;
        days[d] = { status: 'Holiday', code: 'H' };
      } else {
        // No finalized record: still surface non-working days (weekly off /
        // holiday) instead of showing them as "Not Marked".
        const schedule = scheduleData.scheduleByEmp.get(empKey);
        const weeklyOffDays = schedule?.weeklyOffDays ?? [0];
        if (holidayDateSet.has(dateStr)) {
          totals.nonWorking += 1;
          days[d] = { status: 'Holiday', code: 'H' };
        } else if (weeklyOffDays.includes(dayOfWeekFromDateStr(dateStr))) {
          totals.nonWorking += 1;
          days[d] = { status: 'Weekly Off', code: 'WO' };
        } else {
          totals.notMarked += 1;
          days[d] = { status: 'Not Marked', code: 'NM' };
        }
      }
    }

    return {
      employeeId: empKey,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      department: emp.department,
      designation: emp.designation,
      initials: emp.initials,
      days,
      totals,
    };
  });

  return {
    month,
    daysInMonth,
    items,
    pagination: buildPaginationMeta(page, limit, totalCount),
  };
}

export async function getMyAttendance(monthParam: string | undefined, actor: AuthenticatedActor) {
  if (!actor.employee?.id) {
    throw new PermissionDeniedError('No canonical employee profile is linked to this account.');
  }
  const empObjId = new Types.ObjectId(actor.employee.id);
  const month = monthParam || currentIstMonthStr();
  const [yearNum, monthNum] = month.split('-').map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const startDate = `${month}-01`;
  const endDate = `${month}-${String(daysInMonth).padStart(2, '0')}`;
  const today = todayIstStr();

  const [todayRecord, monthRecords, scheduleData, corrections] = await Promise.all([
    AttendanceRecordModel.findOne({ employeeId: empObjId, attendanceDate: today })
      .lean<any>()
      .exec(),
    AttendanceRecordModel.find({
      employeeId: empObjId,
      attendanceDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ attendanceDate: -1 })
      .lean<any[]>()
      .exec(),
    resolveSchedulesForEmployees([empObjId], today),
    AttendanceCorrectionModel.find({ employeeId: empObjId })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean<any[]>()
      .exec(),
  ]);

  const schedule = scheduleData.scheduleByEmp.get(empObjId.toHexString())!;

  const summary = {
    present: 0,
    absent: 0,
    late: 0,
    onLeave: 0,
    totalMinutes: 0,
  };
  for (const r of monthRecords) {
    const p = derivePrimaryClassification(r);
    if (p === 'Present') summary.present += 1;
    else if (p === 'Late') summary.late += 1;
    else if (p === 'Absent') summary.absent += 1;
    else if (p === 'On Leave') summary.onLeave += 1;
    if (r.workDurationMinutes) summary.totalMinutes += r.workDurationMinutes;
  }

  return {
    employeeId: empObjId.toHexString(),
    today,
    month,
    schedule,
    todayRecord: todayRecord
      ? {
          status: derivePrimaryClassification(todayRecord),
          checkInTime: todayRecord.checkInTime || null,
          checkOutTime: todayRecord.checkOutTime || null,
          workDurationMinutes: todayRecord.workDurationMinutes ?? null,
          workArrangement: todayRecord.workArrangement,
          ...computeDurationBreakdown(
            todayRecord.checkInTime,
            todayRecord.checkOutTime,
            schedule.breakDurationMinutes
          ),
        }
      : null,
    summary,
    history: monthRecords.map((r) => ({
      id: r._id.toString(),
      attendanceDate: r.attendanceDate,
      status: derivePrimaryClassification(r),
      checkInTime: r.checkInTime || null,
      checkOutTime: r.checkOutTime || null,
      workDurationMinutes: r.workDurationMinutes ?? null,
      workArrangement: r.workArrangement,
      remarks: r.remarks || '',
      ...computeDurationBreakdown(
        r.checkInTime,
        r.checkOutTime,
        schedule.breakDurationMinutes
      ),
    })),
    corrections: corrections.map((c) => ({
      id: c._id.toString(),
      attendanceDate: c.attendanceDate,
      previousStatus: c.previousStatus,
      newStatus: c.newStatus,
      correctionReason: c.correctionReason,
      createdAt: c.createdAt,
    })),
  };
}

/**
 * HR/Admin view of a single employee's attendance for a month.
 * The employee must fall inside the actor's authorized attendance scope.
 */
export async function getEmployeeAttendanceHistory(
  rawQuery: { employeeId: string; month?: string },
  actor: AuthenticatedActor
) {
  const empObjId = new Types.ObjectId(rawQuery.employeeId);
  const empFilter = await resolveAuthorizedEmployeeFilter(actor);
  const employee = await EmployeeModel.findOne({
    $and: [empFilter, { _id: empObjId }],
  })
    .select('_id employeeCode fullName workEmail department designation initials employmentStatus')
    .lean<any>()
    .exec();
  if (!employee) {
    throw new PermissionDeniedError('You are not authorized to view attendance for this employee.');
  }

  const month = rawQuery.month || currentIstMonthStr();
  const [yearNum, monthNum] = month.split('-').map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const startDate = `${month}-01`;
  const endDate = `${month}-${String(daysInMonth).padStart(2, '0')}`;
  const today = todayIstStr();

  const [todayRecord, monthRecords, scheduleData, corrections] = await Promise.all([
    AttendanceRecordModel.findOne({ employeeId: empObjId, attendanceDate: today })
      .lean<any>()
      .exec(),
    AttendanceRecordModel.find({
      employeeId: empObjId,
      attendanceDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ attendanceDate: -1 })
      .lean<any[]>()
      .exec(),
    resolveSchedulesForEmployees([empObjId], today),
    AttendanceCorrectionModel.find({
      employeeId: empObjId,
      attendanceDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean<any[]>()
      .exec(),
  ]);

  const schedule = scheduleData.scheduleByEmp.get(empObjId.toHexString())!;

  const summary = {
    present: 0,
    absent: 0,
    late: 0,
    onLeave: 0,
    totalMinutes: 0,
  };
  for (const r of monthRecords) {
    const p = derivePrimaryClassification(r);
    if (p === 'Present') summary.present += 1;
    else if (p === 'Late') summary.late += 1;
    else if (p === 'Absent') summary.absent += 1;
    else if (p === 'On Leave') summary.onLeave += 1;
    if (r.workDurationMinutes) summary.totalMinutes += r.workDurationMinutes;
  }

  const actorIds = Array.from(
    new Set(corrections.map((c) => c.correctedBy?.toString()).filter(Boolean))
  ).map((hex) => new Types.ObjectId(hex));
  const [actors, actorEmps] = await Promise.all([
    actorIds.length > 0
      ? UserModel.find({ _id: { $in: actorIds } }).select('email').lean<any[]>().exec()
      : Promise.resolve([]),
    actorIds.length > 0
      ? EmployeeModel.find({ userId: { $in: actorIds } })
          .select('userId fullName')
          .lean<any[]>()
          .exec()
      : Promise.resolve([]),
  ]);
  const actorNameMap = new Map<string, string>();
  for (const u of actors) actorNameMap.set(u._id.toString(), u.email);
  for (const e of actorEmps) {
    if (e.userId) actorNameMap.set(e.userId.toString(), e.fullName);
  }

  return {
    employee: {
      id: employee._id.toString(),
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      workEmail: employee.workEmail,
      department: employee.department,
      designation: employee.designation,
      initials: employee.initials,
      employmentStatus: employee.employmentStatus,
    },
    month,
    schedule,
    todayRecord: todayRecord
      ? {
          status: derivePrimaryClassification(todayRecord),
          checkInTime: todayRecord.checkInTime || null,
          checkOutTime: todayRecord.checkOutTime || null,
          workDurationMinutes: todayRecord.workDurationMinutes ?? null,
          workArrangement: todayRecord.workArrangement,
          ...computeDurationBreakdown(
            todayRecord.checkInTime,
            todayRecord.checkOutTime,
            schedule.breakDurationMinutes
          ),
        }
      : null,
    summary,
    history: monthRecords.map((r) => ({
      id: r._id.toString(),
      attendanceDate: r.attendanceDate,
      status: derivePrimaryClassification(r),
      rawStatus: r.status,
      statusOverride: r.statusOverride ?? null,
      checkInTime: r.checkInTime || null,
      checkOutTime: r.checkOutTime || null,
      workDurationMinutes: r.workDurationMinutes ?? null,
      workArrangement: r.workArrangement,
      remarks: r.remarks || '',
      isFinalized: Boolean(r.isFinalized),
      correctionCount: r.correctionCount ?? 0,
      ...computeDurationBreakdown(
        r.checkInTime,
        r.checkOutTime,
        schedule.breakDurationMinutes
      ),
    })),
    corrections: corrections.map((c) => ({
      id: c._id.toString(),
      attendanceDate: c.attendanceDate,
      previousStatus: c.previousStatus,
      newStatus: c.newStatus,
      previousCheckIn: c.previousCheckIn || null,
      newCheckIn: c.newCheckIn || null,
      previousCheckOut: c.previousCheckOut || null,
      newCheckOut: c.newCheckOut || null,
      previousWorkArrangement: c.previousWorkArrangement || null,
      newWorkArrangement: c.newWorkArrangement || null,
      correctionReason: c.correctionReason,
      correctedByName: actorNameMap.get(c.correctedBy?.toString()) || 'HR Admin',
      createdAt: c.createdAt,
    })),
  };
}

export async function getCorrectionsHistory(
  rawQuery: CorrectionsQuery,
  actor: AuthenticatedActor
) {
  const { page, limit, skip } = parsePaginationQuery(rawQuery);
  const empFilter = await resolveAuthorizedEmployeeFilter(
    actor,
    rawQuery.department,
    rawQuery.teamId
  );

  const authorizedEmps = await EmployeeModel.find(empFilter)
    .select('_id employeeCode fullName initials department')
    .lean<any[]>()
    .exec();

  const empMap = new Map(authorizedEmps.map((e) => [e._id.toString(), e]));
  const allowedEmpIds = authorizedEmps.map((e) => e._id as Types.ObjectId);

  const corrFilter: Record<string, unknown> = {
    employeeId: rawQuery.employeeId
      ? new Types.ObjectId(rawQuery.employeeId)
      : { $in: allowedEmpIds },
  };
  if (rawQuery.employeeId && !empMap.has(rawQuery.employeeId)) {
    throw new PermissionDeniedError('You are not authorized to view corrections for this employee.');
  }
  if (rawQuery.startDate || rawQuery.endDate) {
    corrFilter.attendanceDate = {
      ...(rawQuery.startDate ? { $gte: rawQuery.startDate } : {}),
      ...(rawQuery.endDate ? { $lte: rawQuery.endDate } : {}),
    };
  }

  const [corrections, totalCount] = await Promise.all([
    AttendanceCorrectionModel.find(corrFilter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<any[]>()
      .exec(),
    AttendanceCorrectionModel.countDocuments(corrFilter).exec(),
  ]);

  const actorIds = Array.from(
    new Set(corrections.map((c) => c.correctedBy?.toString()).filter(Boolean))
  ).map((hex) => new Types.ObjectId(hex));

  const users =
    actorIds.length > 0
      ? await UserModel.find({ _id: { $in: actorIds } })
          .select('email')
          .lean<any[]>()
          .exec()
      : [];
  const actorEmps =
    actorIds.length > 0
      ? await EmployeeModel.find({ userId: { $in: actorIds } })
          .select('userId fullName')
          .lean<any[]>()
          .exec()
      : [];

  const actorNameMap = new Map<string, string>();
  for (const u of users) actorNameMap.set(u._id.toString(), u.email);
  for (const e of actorEmps) {
    if (e.userId) actorNameMap.set(e.userId.toString(), e.fullName);
  }

  const items = corrections.map((c) => {
    const emp = empMap.get(c.employeeId?.toString());
    return {
      id: c._id.toString(),
      attendanceDate: c.attendanceDate,
      employeeId: c.employeeId?.toString(),
      employeeName: emp?.fullName || 'Employee',
      employeeCode: emp?.employeeCode || '',
      employeeInitials: emp?.initials || 'EM',
      previousStatus: c.previousStatus,
      newStatus: c.newStatus,
      previousCheckIn: c.previousCheckIn || null,
      newCheckIn: c.newCheckIn || null,
      previousCheckOut: c.previousCheckOut || null,
      newCheckOut: c.newCheckOut || null,
      previousWorkArrangement: c.previousWorkArrangement || null,
      newWorkArrangement: c.newWorkArrangement || null,
      correctionReason: c.correctionReason,
      correctedByName: actorNameMap.get(c.correctedBy?.toString()) || 'HR Admin',
      createdAt: c.createdAt,
    };
  });

  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalCount),
  };
}

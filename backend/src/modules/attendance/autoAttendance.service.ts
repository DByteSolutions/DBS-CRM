/**
 * Dream Byte Solutions CRM — Automatic Attendance Service
 *
 * Implements the full auto-check-in and manual check-out lifecycle:
 *   CRM Login → Auto Check-In (once) → Dashboard Widget → Employee Check Out
 *   → Policy Evaluation → Auto Finalize or HR Exception
 *
 * Rules:
 * - Auto check-in fires only on the first eligible login per attendance day.
 * - Idempotent: concurrent logins cannot duplicate the check-in record.
 * - Never overwrites HR-corrected records (correctionCount > 0 or isFinalized).
 * - Never overwrites approved leave / weekly off / holiday records.
 * - Logout and session expiry do NOT trigger check-out.
 * - All timestamps are server-generated; client values are never trusted.
 */

import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  AttendanceRecordModel,
  WorkArrangementOverrideModel,
} from '../../models/hr/index.js';
import {
  EmployeeModel,
} from '../../models/identity/index.js';
import { HolidayModel, SystemSettingsModel } from '../../models/system/index.js';
import { logger } from '../../utils/logger.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import {
  derivePrimaryClassification,
  computeWorkDurationMinutes,
  computeDurationBreakdown,
} from './attendance.service.js';
import {
  evaluateNetworkGateForWorkMode,
  NetworkVerificationResult,
  recordNetworkVerificationEvent,
} from '../office-networks/officeNetwork.service.js';

// ─── IST helpers ────────────────────────────────────────────────────────────

const IST_OFFSET_MS = 330 * 60 * 1000;

export function nowIstStr(): string {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function toHHMM(date: Date): string {
  const d = new Date(date.getTime() + IST_OFFSET_MS);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ─── Schedule ───────────────────────────────────────────────────────────────

interface OrgSchedule {
  workdayStart: string;
  workdayEnd: string;
  lateGraceMinutes: number;
  breakDurationMinutes: number;
  weeklyOffDays: number[];
  workingDays: number[];
}

async function getOrgSchedule(): Promise<OrgSchedule> {
  const settings = await SystemSettingsModel.findOne({ settingsKey: 'organization_default' })
    .select('workingSchedule')
    .lean<any>()
    .exec();
  const ws = settings?.workingSchedule;
  return {
    workdayStart: ws?.workdayStart ?? '09:30',
    workdayEnd: ws?.workdayEnd ?? '18:30',
    lateGraceMinutes: ws?.lateGraceMinutes ?? 15,
    breakDurationMinutes: ws?.breakDurationMinutes ?? 60,
    weeklyOffDays: ws?.weeklyOffDays ?? [0],
    workingDays: ws?.workingDays ?? [1, 2, 3, 4, 5, 6],
  };
}

// ─── Work mode resolution ───────────────────────────────────────────────────

type WorkMode = 'In Office' | 'Work From Home' | 'Field Work';

interface ResolvedWorkMode {
  workArrangement: WorkMode;
  rawWorkMode: string;
}

async function resolveWorkMode(
  employeeId: Types.ObjectId,
  date: string
): Promise<ResolvedWorkMode> {
  // Check for an approved work arrangement override for today
  const override = await WorkArrangementOverrideModel.findOne({
    employeeId,
    isActive: true,
    startDate: { $lte: date },
    endDate: { $gte: date },
  })
    .sort({ updatedAt: -1 })
    .lean<any>()
    .exec();

  if (override) {
    // Map Hybrid to 'In Office' as the base classification for the record
    const mode = override.workMode;
    if (mode === 'Work From Home') return { workArrangement: 'Work From Home', rawWorkMode: mode };
    if (mode === 'Field Work') return { workArrangement: 'Field Work', rawWorkMode: mode };
    return { workArrangement: 'In Office', rawWorkMode: mode };
  }

  // Fall back to the employee's default work arrangement
  const emp = await EmployeeModel.findById(employeeId)
    .select('workArrangement')
    .lean<any>()
    .exec();

  const empMode: string = emp?.workArrangement ?? 'In Office';
  if (empMode === 'Remote') return { workArrangement: 'Work From Home', rawWorkMode: empMode };
  return { workArrangement: 'In Office', rawWorkMode: empMode };
}

// ─── Policy evaluation ──────────────────────────────────────────────────────

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// Single authoritative duration calculation — delegates to the shared
// attendance.service implementation (elapsed − applicable unpaid break).
function computeWorkMinutes(
  checkIn: string,
  checkOut: string,
  breakMinutes: number
): number {
  return computeWorkDurationMinutes(checkIn, checkOut, breakMinutes) ?? 0;
}

interface PolicyResult {
  status: 'Present' | 'Absent' | 'Half Day' | 'On Leave' | 'Weekly Off' | 'Holiday';
  isLateArrival: boolean;
  workDurationMinutes?: number;
  finalizationState: 'PROVISIONAL' | 'PENDING_REVIEW' | 'FINALIZED';
  exceptionCodes: string[];
}

function evaluateCheckInPolicy(
  checkInTime: string,
  schedule: OrgSchedule
): Pick<PolicyResult, 'status' | 'isLateArrival' | 'finalizationState' | 'exceptionCodes'> {
  const isLate = parseHHMM(checkInTime) > parseHHMM(schedule.workdayStart) + schedule.lateGraceMinutes;
  return {
    status: 'Present',
    isLateArrival: isLate,
    finalizationState: 'PROVISIONAL',
    exceptionCodes: [],
  };
}

function evaluateFullRecord(
  checkInTime: string,
  checkOutTime: string,
  schedule: OrgSchedule
): PolicyResult {
  const workMinutes = computeWorkMinutes(
    checkInTime,
    checkOutTime,
    schedule.breakDurationMinutes
  );
  const workdayMinutes =
    parseHHMM(schedule.workdayEnd) - parseHHMM(schedule.workdayStart) - schedule.breakDurationMinutes;
  const halfDayThreshold = workdayMinutes * 0.5;
  const fullDayThreshold = workdayMinutes * 0.85; // 85% of workday = full day
  const isLate = parseHHMM(checkInTime) > parseHHMM(schedule.workdayStart) + schedule.lateGraceMinutes;
  const exceptionCodes: string[] = [];

  let status: PolicyResult['status'] = 'Present';
  let finalizationState: PolicyResult['finalizationState'] = 'FINALIZED';

  if (workMinutes < halfDayThreshold) {
    status = 'Present'; // still present but short — flag for HR
    exceptionCodes.push('INSUFFICIENT_DURATION');
    finalizationState = 'PENDING_REVIEW';
  } else if (workMinutes < fullDayThreshold) {
    status = 'Half Day';
    finalizationState = 'FINALIZED';
  } else {
    status = 'Present';
    finalizationState = 'FINALIZED';
  }

  return {
    status,
    isLateArrival: isLate,
    workDurationMinutes: workMinutes,
    finalizationState,
    exceptionCodes,
  };
}

// ─── Main canonical check-in ────────────────────────────────────────────────

export interface CanonicalCheckInResult {
  checkedIn: boolean;
  alreadyCheckedIn: boolean;
  networkVerification: NetworkVerificationResult;
}

/**
 * Single canonical check-in gate used by BOTH:
 * 1. Login-triggered automatic check-in (`handleSuccessfulLogin`)
 * 2. Explicit "Verify Office Network" action (`verifyOfficeNetworkAndCheckIn`)
 */
async function attemptCanonicalCheckIn(params: {
  employeeId: string;
  userId: string;
  checkInAt: Date;
  source: 'CRM_AUTO_LOGIN' | 'OFFICE_NETWORK_VERIFY' | 'MANUAL_CHECK_IN';
  ctx: { requestId: string; ipAddress?: string };
}): Promise<CanonicalCheckInResult> {
  const { employeeId, userId, checkInAt, source, ctx } = params;
  const empObjId = new Types.ObjectId(employeeId);
  const userObjId = new Types.ObjectId(userId);
  const attendanceDate = nowIstStr();
  const checkInHHMM = toHHMM(checkInAt);

  logger.info(
    { employeeId, userId, attendanceDate, checkInHHMM, source },
    'Canonical check-in: starting process'
  );

  const schedule = await getOrgSchedule();

  const existing = await AttendanceRecordModel.findOne({
    employeeId: empObjId,
    attendanceDate,
  })
    .lean<any>()
    .exec();

  if (existing) {
    if (existing.isFinalized && existing.correctionCount > 0) {
      return {
        checkedIn: false,
        alreadyCheckedIn: true,
        networkVerification: {
          verified: true,
          decision: 'ALREADY_CHECKED_IN',
          requiresNetworkVerification: false,
          canRetry: false,
        },
      };
    }

    if (['On Leave', 'Weekly Off', 'Holiday'].includes(existing.status)) {
      return {
        checkedIn: false,
        alreadyCheckedIn: false,
        networkVerification: {
          verified: true,
          decision: 'NOT_REQUIRED',
          requiresNetworkVerification: false,
          canRetry: false,
        },
      };
    }

    // Record already has check-in data — idempotent: preserve original check-in time & never restart timer
    if (existing.checkInAt || existing.checkInTime) {
      return {
        checkedIn: false,
        alreadyCheckedIn: true,
        networkVerification: {
          verified: true,
          decision: 'ALREADY_CHECKED_IN',
          networkId: existing.verifiedOfficeNetworkId?.toString(),
          networkName: existing.verifiedOfficeNetworkName ?? undefined,
          verifiedAt: existing.networkVerifiedAt ? new Date(existing.networkVerifiedAt).toISOString() : undefined,
          requiresNetworkVerification: false,
          canRetry: false,
        },
      };
    }

    // Existing record has no check-in data yet — evaluate work mode & network gate
    const { workArrangement, rawWorkMode } = await resolveWorkMode(empObjId, attendanceDate);
    const gate = await evaluateNetworkGateForWorkMode({
      workArrangement,
      rawWorkMode,
      ipAddress: ctx.ipAddress,
    });

    if (gate.requiresNetworkVerification || source === 'OFFICE_NETWORK_VERIFY') {
      await recordNetworkVerificationEvent({
        employeeId,
        userId,
        attendanceDate,
        effectiveWorkMode: rawWorkMode,
        decision: gate.decision,
        matchedNetworkId: gate.networkId,
        matchedNetworkName: gate.networkName,
        ipAddress: ctx.ipAddress,
        checkInOutcome: gate.verified ? 'CHECKED_IN' : 'WITHHELD',
        failureReason: gate.reason,
        requestId: ctx.requestId,
      });
    }

    if (!gate.verified) {
      return {
        checkedIn: false,
        alreadyCheckedIn: false,
        networkVerification: gate,
      };
    }

    const policy = evaluateCheckInPolicy(checkInHHMM, schedule);
    const verificationMethod = gate.requiresNetworkVerification ? 'OFFICE_NETWORK' : 'STANDARD_LOGIN';

    await AttendanceRecordModel.findOneAndUpdate(
      { employeeId: empObjId, attendanceDate },
      {
        $set: {
          status: policy.status,
          checkInTime: checkInHHMM,
          checkInAt,
          checkInSource: source,
          checkInVerificationMethod: verificationMethod,
          verifiedOfficeNetworkId: gate.networkId ? new Types.ObjectId(gate.networkId) : null,
          verifiedOfficeNetworkName: gate.networkName ?? null,
          networkVerifiedAt: gate.requiresNetworkVerification ? checkInAt : null,
          workArrangement,
          isLateArrival: policy.isLateArrival,
          finalizationState: 'PROVISIONAL',
          exceptionCodes: [],
          markedBy: userObjId,
          markedAt: checkInAt,
        },
      },
      { returnDocument: 'after' }
    ).exec();

    await recordAuditEvent({
      actorUserId: userId,
      actorEmployeeId: employeeId,
      actorName:
        source === 'OFFICE_NETWORK_VERIFY'
          ? 'System (Office Network Check-in)'
          : source === 'MANUAL_CHECK_IN'
          ? 'System (Manual Check-in)'
          : 'System (Auto Check-in)',
      module: 'attendance',
      action: 'AUTO_CHECKIN_UPDATE',
      targetResource: 'attendance_records',
      targetId: existing._id.toString(),
      requestId: ctx.requestId,
      primaryRole: 'EMPLOYEE',
      roleIds: [],
      ipAddress: ctx.ipAddress,
      metadata: {
        attendanceDate,
        checkInTime: checkInHHMM,
        checkInSource: source,
        checkInVerificationMethod: verificationMethod,
        verifiedOfficeNetworkName: gate.networkName ?? null,
        workArrangement,
        isLateArrival: policy.isLateArrival,
      },
    });

    return {
      checkedIn: true,
      alreadyCheckedIn: false,
      networkVerification: gate,
    };
  }

  // Guard: do not create check-in on holidays or weekly offs
  const holiday = await HolidayModel.findOne({ date: attendanceDate, isDeleted: false })
    .lean<any>()
    .exec();

  if (holiday) {
    await AttendanceRecordModel.findOneAndUpdate(
      { employeeId: empObjId, attendanceDate },
      {
        $setOnInsert: {
          employeeId: empObjId,
          attendanceDate,
          status: 'Holiday',
          isLateArrival: false,
          workArrangement: 'In Office',
          markedBy: userObjId,
          markedAt: checkInAt,
          isFinalized: true,
          finalizationState: 'FINALIZED',
          correctionCount: 0,
          scheduleVersion: 1,
        },
      },
      { upsert: true }
    ).exec();
    return {
      checkedIn: false,
      alreadyCheckedIn: false,
      networkVerification: {
        verified: true,
        decision: 'NOT_REQUIRED',
        requiresNetworkVerification: false,
        canRetry: false,
      },
    };
  }

  const dayOfWeek = new Date(`${attendanceDate}T00:00:00+05:30`).getDay();
  if (schedule.weeklyOffDays.includes(dayOfWeek)) {
    await AttendanceRecordModel.findOneAndUpdate(
      { employeeId: empObjId, attendanceDate },
      {
        $setOnInsert: {
          employeeId: empObjId,
          attendanceDate,
          status: 'Weekly Off',
          isLateArrival: false,
          workArrangement: 'In Office',
          markedBy: userObjId,
          markedAt: checkInAt,
          isFinalized: true,
          finalizationState: 'FINALIZED',
          correctionCount: 0,
          scheduleVersion: 1,
        },
      },
      { upsert: true }
    ).exec();
    return {
      checkedIn: false,
      alreadyCheckedIn: false,
      networkVerification: {
        verified: true,
        decision: 'NOT_REQUIRED',
        requiresNetworkVerification: false,
        canRetry: false,
      },
    };
  }

  // Resolve effective daily work mode and evaluate WFO network gate
  const { workArrangement, rawWorkMode } = await resolveWorkMode(empObjId, attendanceDate);
  const gate = await evaluateNetworkGateForWorkMode({
    workArrangement,
    rawWorkMode,
    ipAddress: ctx.ipAddress,
  });

  if (gate.requiresNetworkVerification || source === 'OFFICE_NETWORK_VERIFY') {
    await recordNetworkVerificationEvent({
      employeeId,
      userId,
      attendanceDate,
      effectiveWorkMode: rawWorkMode,
      decision: gate.decision,
      matchedNetworkId: gate.networkId,
      matchedNetworkName: gate.networkName,
      ipAddress: ctx.ipAddress,
      checkInOutcome: gate.verified ? 'CHECKED_IN' : 'WITHHELD',
      failureReason: gate.reason,
      requestId: ctx.requestId,
    });
  }

  if (!gate.verified) {
    logger.info(
      { employeeId, attendanceDate, decision: gate.decision, workArrangement },
      'Canonical check-in withheld pending office network verification'
    );
    return {
      checkedIn: false,
      alreadyCheckedIn: false,
      networkVerification: gate,
    };
  }

  const policy = evaluateCheckInPolicy(checkInHHMM, schedule);
  const verificationMethod = gate.requiresNetworkVerification ? 'OFFICE_NETWORK' : 'STANDARD_LOGIN';

  const created = await AttendanceRecordModel.findOneAndUpdate(
    { employeeId: empObjId, attendanceDate },
    {
      $setOnInsert: {
        employeeId: empObjId,
        attendanceDate,
        status: policy.status,
        checkInTime: checkInHHMM,
        checkInAt,
        checkInSource: source,
        checkInVerificationMethod: verificationMethod,
        verifiedOfficeNetworkId: gate.networkId ? new Types.ObjectId(gate.networkId) : null,
        verifiedOfficeNetworkName: gate.networkName ?? null,
        networkVerifiedAt: gate.requiresNetworkVerification ? checkInAt : null,
        isLateArrival: policy.isLateArrival,
        workArrangement,
        markedBy: userObjId,
        markedAt: checkInAt,
        isFinalized: false,
        finalizationState: policy.finalizationState,
        exceptionCodes: policy.exceptionCodes,
        correctionCount: 0,
        scheduleVersion: 1,
      },
    },
    { upsert: true, returnDocument: 'after' }
  )
    .lean<any>()
    .exec();

  if (!created) {
    return {
      checkedIn: false,
      alreadyCheckedIn: true,
      networkVerification: {
        verified: true,
        decision: 'ALREADY_CHECKED_IN',
        requiresNetworkVerification: false,
        canRetry: false,
      },
    };
  }

  await recordAuditEvent({
    actorUserId: userId,
    actorEmployeeId: employeeId,
    actorName:
      source === 'OFFICE_NETWORK_VERIFY'
        ? 'System (Office Network Check-in)'
        : source === 'MANUAL_CHECK_IN'
        ? 'System (Manual Check-in)'
        : 'System (Auto Check-in)',
    module: 'attendance',
    action: 'AUTO_CHECKIN',
    targetResource: 'attendance_records',
    targetId: created._id.toString(),
    requestId: ctx.requestId,
    primaryRole: 'EMPLOYEE',
    roleIds: [],
    ipAddress: ctx.ipAddress,
    metadata: {
      attendanceDate,
      checkInTime: checkInHHMM,
      checkInSource: source,
      checkInVerificationMethod: verificationMethod,
      verifiedOfficeNetworkName: gate.networkName ?? null,
      workArrangement,
      isLateArrival: policy.isLateArrival,
    },
  });

  return {
    checkedIn: true,
    alreadyCheckedIn: false,
    networkVerification: gate,
  };
}

/**
 * Called from auth.service after a fully successful login.
 * Never throws — attendance failure must not break authentication.
 */
export async function handleSuccessfulLogin(
  employeeId: string,
  userId: string,
  loginAt: Date,
  ctx: { requestId: string; ipAddress?: string }
): Promise<void> {
  try {
    await attemptCanonicalCheckIn({
      employeeId,
      userId,
      checkInAt: loginAt,
      source: 'CRM_AUTO_LOGIN',
      ctx,
    });
  } catch (err) {
    // Attendance failure MUST NOT break authentication
    logger.error({ err, employeeId }, 'Auto check-in failed — login continues normally');
  }
}

/**
 * Explicit "Verify Office Network" action for already-logged-in WFO employees.
 * Uses the authoritative current server timestamp (never backdated).
 */
export async function verifyOfficeNetworkAndCheckIn(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{
  checkedIn: boolean;
  alreadyCheckedIn: boolean;
  networkVerification: NetworkVerificationResult;
  todayAttendance: TodayAttendanceWidgetData;
}> {
  const now = new Date();
  const result = await attemptCanonicalCheckIn({
    employeeId: actor.employee.id,
    userId: actor.user.id,
    checkInAt: now,
    source: 'OFFICE_NETWORK_VERIFY',
    ctx,
  });

  const todayAttendance = await getTodayAttendance(actor, ctx);
  return {
    ...result,
    todayAttendance,
  };
}

/**
 * Manual check-in for already-logged-in employees.
 * Uses the authoritative current server timestamp (never backdated).
 * Reuses all existing policies: office network, leave, holiday, late rules, etc.
 */
export async function manualCheckIn(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{
  checkedIn: boolean;
  alreadyCheckedIn: boolean;
  networkVerification: NetworkVerificationResult;
  todayAttendance: TodayAttendanceWidgetData;
}> {
  const now = new Date();
  const result = await attemptCanonicalCheckIn({
    employeeId: actor.employee.id,
    userId: actor.user.id,
    checkInAt: now,
    source: 'MANUAL_CHECK_IN',
    ctx,
  });

  const todayAttendance = await getTodayAttendance(actor, ctx);
  return {
    ...result,
    todayAttendance,
  };
}

export async function getAttendanceNetworkStatus(
  actor: AuthenticatedActor,
  ctx: { ipAddress?: string }
): Promise<NetworkVerificationResult> {
  const empObjId = new Types.ObjectId(actor.employee.id);
  const today = nowIstStr();

  const existing = await AttendanceRecordModel.findOne({
    employeeId: empObjId,
    attendanceDate: today,
  })
    .lean<any>()
    .exec();

  if (existing && (existing.checkInAt || existing.checkInTime)) {
    return {
      verified: true,
      decision: 'ALREADY_CHECKED_IN',
      networkId: existing.verifiedOfficeNetworkId?.toString(),
      networkName: existing.verifiedOfficeNetworkName ?? undefined,
      verifiedAt: existing.networkVerifiedAt ? new Date(existing.networkVerifiedAt).toISOString() : undefined,
      requiresNetworkVerification: false,
      canRetry: false,
    };
  }

  if (existing && ['On Leave', 'Weekly Off', 'Holiday'].includes(existing.status)) {
    return {
      verified: true,
      decision: 'NOT_REQUIRED',
      requiresNetworkVerification: false,
      canRetry: false,
    };
  }

  const { workArrangement, rawWorkMode } = await resolveWorkMode(empObjId, today);
  return evaluateNetworkGateForWorkMode({
    workArrangement,
    rawWorkMode,
    ipAddress: ctx.ipAddress,
  });
}

// ─── Today's widget data ─────────────────────────────────────────────────────

export interface TodayAttendanceWidgetData {
  attendanceDate: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  checkInAt: string | null;   // ISO timestamp
  checkOutAt: string | null;
  workMode: string;
  attendanceStatus: string;   // display classification
  finalizationState: string;
  isCheckedIn: boolean;
  isCheckedOut: boolean;
  isFinalized: boolean;
  workDurationMinutes: number | null;
  exceptionCodes: string[];
  widgetState:
    | 'NOT_CHECKED_IN'
    | 'CHECKED_IN'
    | 'CHECKED_OUT'
    | 'PENDING_REVIEW'
    | 'FINALIZED'
    | 'ON_LEAVE'
    | 'WEEKLY_OFF'
    | 'HOLIDAY';
  schedule: {
    workdayStart: string;
    workdayEnd: string;
    lateGraceMinutes: number;
  };
  checkInVerificationMethod?: 'STANDARD_LOGIN' | 'OFFICE_NETWORK' | null;
  verifiedOfficeNetworkName?: string | null;
  networkVerification?: NetworkVerificationResult;
}

export async function getTodayAttendance(
  actor: AuthenticatedActor,
  ctx?: { ipAddress?: string }
): Promise<TodayAttendanceWidgetData> {
  const empObjId = new Types.ObjectId(actor.employee.id);
  const today = nowIstStr();

  const [record, schedule] = await Promise.all([
    AttendanceRecordModel.findOne({ employeeId: empObjId, attendanceDate: today })
      .lean<any>()
      .exec(),
    getOrgSchedule(),
  ]);

  // Derive display status — an authorized HR statusOverride takes precedence
  // over the system-calculated status/isLateArrival evidence.
  const attendanceStatus = record ? derivePrimaryClassification(record) : 'Not Marked';

  // Derive work mode label
  let workModeLabel = 'Work From Office';
  if (record) {
    if (record.workArrangement === 'Work From Home') workModeLabel = 'Work From Home';
    else if (record.workArrangement === 'Field Work') workModeLabel = 'Field Work';
  } else {
    // Try to resolve from override even before check-in
    const override = await WorkArrangementOverrideModel.findOne({
      employeeId: empObjId,
      isActive: true,
      startDate: { $lte: today },
      endDate: { $gte: today },
    })
      .lean<any>()
      .exec();
    if (override?.workMode === 'Work From Home') workModeLabel = 'Work From Home';
    else if (override?.workMode === 'Field Work') workModeLabel = 'Field Work';
  }

  // Widget state machine
  let widgetState: TodayAttendanceWidgetData['widgetState'] = 'NOT_CHECKED_IN';
  if (record) {
    if (record.status === 'On Leave') {
      widgetState = 'ON_LEAVE';
    } else if (record.status === 'Weekly Off') {
      widgetState = 'WEEKLY_OFF';
    } else if (record.status === 'Holiday') {
      widgetState = 'HOLIDAY';
    } else if (record.isFinalized || record.finalizationState === 'FINALIZED') {
      // Allow checkout for finalized records - treat as CHECKED_IN if not checked out
      widgetState = record.checkOutTime ? 'FINALIZED' : 'CHECKED_IN';
    } else if (record.finalizationState === 'PENDING_REVIEW') {
      widgetState = 'PENDING_REVIEW';
    } else if (record.checkOutTime) {
      widgetState = 'CHECKED_OUT';
    } else if (record.checkInTime) {
      widgetState = 'CHECKED_IN';
    }
  }

  // Resolve network verification state when not yet checked in on a working day
  let networkVerification: NetworkVerificationResult | undefined;
  if (
    widgetState === 'NOT_CHECKED_IN' &&
    !record?.checkInTime
  ) {
    const resolved = await resolveWorkMode(empObjId, today);
    networkVerification = await evaluateNetworkGateForWorkMode({
      workArrangement: resolved.workArrangement,
      rawWorkMode: resolved.rawWorkMode,
      ipAddress: ctx?.ipAddress,
    });
  } else if (record?.checkInTime) {
    networkVerification = {
      verified: true,
      decision: 'ALREADY_CHECKED_IN',
      networkId: record.verifiedOfficeNetworkId?.toString(),
      networkName: record.verifiedOfficeNetworkName ?? undefined,
      verifiedAt: record.networkVerifiedAt ? new Date(record.networkVerifiedAt).toISOString() : undefined,
      requiresNetworkVerification: record.checkInVerificationMethod === 'OFFICE_NETWORK',
      canRetry: false,
    };
  }

  return {
    attendanceDate: today,
    checkInTime: record?.checkInTime ?? null,
    checkOutTime: record?.checkOutTime ?? null,
    // Synthesize checkInAt from checkInTime if not persisted (legacy records)
    checkInAt: record?.checkInAt
      ? new Date(record.checkInAt).toISOString()
      : record?.checkInTime
        ? (() => {
            const [h, m] = record.checkInTime.split(':').map(Number);
            const d = new Date(`${today}T00:00:00+05:30`);
            d.setHours(d.getHours() + h, d.getMinutes() + m, 0, 0);
            return d.toISOString();
          })()
        : null,
    checkOutAt: record?.checkOutAt
      ? new Date(record.checkOutAt).toISOString()
      : record?.checkOutTime
        ? (() => {
            const [h, m] = record.checkOutTime.split(':').map(Number);
            const d = new Date(`${today}T00:00:00+05:30`);
            d.setHours(d.getHours() + h, d.getMinutes() + m, 0, 0);
            return d.toISOString();
          })()
        : null,
    workMode: workModeLabel,
    attendanceStatus: record
      ? `${attendanceStatus} · ${record.finalizationState === 'FINALIZED' ? 'Finalized' : 'Provisional'}`
      : 'Not Marked',
    finalizationState: record?.finalizationState ?? 'PROVISIONAL',
    isCheckedIn: Boolean(record?.checkInTime),
    isCheckedOut: Boolean(record?.checkOutTime),
    isFinalized: Boolean(record?.isFinalized),
    workDurationMinutes: record?.workDurationMinutes ?? null,
    exceptionCodes: record?.exceptionCodes ?? [],
    widgetState,
    schedule: {
      workdayStart: schedule.workdayStart,
      workdayEnd: schedule.workdayEnd,
      lateGraceMinutes: schedule.lateGraceMinutes,
    },
    checkInVerificationMethod: record?.checkInVerificationMethod ?? null,
    verifiedOfficeNetworkName: record?.verifiedOfficeNetworkName ?? null,
    networkVerification,
  };
}

// ─── Manual check-out ───────────────────────────────────────────────────────

export interface CheckOutResult {
  attendanceDate: string;
  checkInTime: string;
  checkOutTime: string;
  checkOutAt: string;
  workDurationMinutes: number;
  attendanceStatus: string;
  finalizationState: string;
  exceptionCodes: string[];
}

export async function checkOutEmployee(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<CheckOutResult> {
  const empObjId = new Types.ObjectId(actor.employee.id);
  const today = nowIstStr();
  const yesterday = new Date(Date.now() + IST_OFFSET_MS - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const checkOutAt = new Date(); // server-generated, never client

  // Resolve the attendance session this checkout belongs to. Normally it is
  // today's record; for overnight shifts the open session may belong to
  // yesterday while the checkout happens after midnight IST.
  const todayRecord = await AttendanceRecordModel.findOne({
    employeeId: empObjId,
    attendanceDate: today,
  }).exec();

  let record = todayRecord;
  const hasOpenCheckout = (r: any) =>
    Boolean(r?.checkInTime) &&
    (!r.checkOutTime || r.checkOutTime === null || r.checkOutTime === '');

  if (todayRecord && todayRecord.checkOutTime) {
    // Idempotent — return existing checkout data
    return {
      attendanceDate: today,
      checkInTime: todayRecord.checkInTime ?? '',
      checkOutTime: todayRecord.checkOutTime,
      checkOutAt: todayRecord.checkOutAt?.toISOString() ?? checkOutAt.toISOString(),
      workDurationMinutes: todayRecord.workDurationMinutes ?? 0,
      attendanceStatus: derivePrimaryClassification(todayRecord),
      finalizationState: todayRecord.finalizationState ?? 'PROVISIONAL',
      exceptionCodes: todayRecord.exceptionCodes ?? [],
    };
  }

  if (!hasOpenCheckout(todayRecord)) {
    // No open session today — check whether yesterday's session is still open
    // (overnight checkout after midnight).
    const yesterdayRecord = await AttendanceRecordModel.findOne({
      employeeId: empObjId,
      attendanceDate: yesterday,
      checkInTime: { $exists: true, $ne: null },
      $or: [{ checkOutTime: { $exists: false } }, { checkOutTime: null }],
    }).exec();
    if (hasOpenCheckout(yesterdayRecord)) {
      record = yesterdayRecord;
    }
  }

  if (!record) {
    throw new Error('No attendance record found for today. Please contact HR.');
  }
  if (!record.checkInTime) {
    throw new Error('Check-in has not been recorded yet for today.');
  }

  // Allow checkout for finalized records - employees should still be able to check out
  // even if HR has finalized the attendance record
  if (record.isFinalized && record.correctionCount > 0 && record.checkOutTime) {
    throw new Error('This attendance record has been finalized by HR and cannot be modified.');
  }

  const attendanceDate = record.attendanceDate;

  // Server-side check-out time
  const checkOutHHMM = toHHMM(checkOutAt);
  const schedule = await getOrgSchedule();

  // Evaluate full record — system-calculated evidence only. Any authorized
  // HR statusOverride on the record is left untouched and remains effective.
  const policy = evaluateFullRecord(record.checkInTime, checkOutHHMM, schedule);

  const updated = await AttendanceRecordModel.findOneAndUpdate(
    {
      _id: record._id,
      employeeId: empObjId,
      attendanceDate,
      // prevent double checkout in race condition — matches missing OR null
      $or: [{ checkOutTime: { $exists: false } }, { checkOutTime: null }],
    },
    {
      $set: {
        checkOutTime: checkOutHHMM,
        checkOutAt,
        checkOutSource: 'EMPLOYEE_MANUAL',
        status: policy.status,
        isLateArrival: policy.isLateArrival,
        workDurationMinutes: policy.workDurationMinutes,
        finalizationState: policy.finalizationState,
        exceptionCodes: policy.exceptionCodes,
        isFinalized: policy.finalizationState === 'FINALIZED',
      },
    },
    { returnDocument: 'after' }
  )
    .lean<any>()
    .exec();

  if (!updated) {
    throw new Error('Checkout was already recorded by a concurrent request.');
  }

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    actorName: actor.employee.fullName,
    module: 'attendance',
    action: 'MANUAL_CHECKOUT',
    targetResource: 'attendance_records',
    targetId: updated._id.toString(),
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: {
      attendanceDate,
      checkInTime: record.checkInTime,
      checkOutTime: checkOutHHMM,
      workDurationMinutes: policy.workDurationMinutes,
      finalizationState: policy.finalizationState,
      exceptionCodes: policy.exceptionCodes,
    },
  });

  return {
    attendanceDate,
    checkInTime: record.checkInTime,
    checkOutTime: checkOutHHMM,
    checkOutAt: checkOutAt.toISOString(),
    workDurationMinutes: policy.workDurationMinutes ?? 0,
    attendanceStatus: derivePrimaryClassification(updated),
    finalizationState: policy.finalizationState,
    exceptionCodes: policy.exceptionCodes,
  };
}

// ─── Reconciliation worker logic ─────────────────────────────────────────────

/**
 * Run at end-of-day (or on a schedule) to handle:
 * - Open check-ins with no checkout → flag MISSING_CHECKOUT, set PENDING_REVIEW
 * - Records still PROVISIONAL past workday end → finalize if clean, review if ambiguous
 *
 * This runs in the background — it never modifies finalized or HR-corrected records.
 */
export async function reconcileAttendance(date?: string): Promise<void> {
  const targetDate = date ?? nowIstStr();
  const schedule = await getOrgSchedule();
  const now = new Date();
  const nowHHMM = toHHMM(now);

  // Only run reconciliation after the workday end
  if (nowHHMM < schedule.workdayEnd && !date) {
    return; // Not yet end of workday
  }

  logger.info({ targetDate }, 'Attendance reconciliation started');

  // Find open check-ins (checked in, no checkout, not finalized, not HR-corrected)
  const openRecords = await AttendanceRecordModel.find({
    attendanceDate: targetDate,
    checkInTime: { $exists: true, $ne: null },
    checkOutTime: { $exists: false },
    isFinalized: false,
    correctionCount: 0,
    status: { $in: ['Present', 'Absent'] },
  })
    .lean<any[]>()
    .exec();

  for (const rec of openRecords) {
    try {
      const exceptionCodes = [...(rec.exceptionCodes ?? []), 'MISSING_CHECKOUT'];
      await AttendanceRecordModel.updateOne(
        { _id: rec._id, checkOutTime: { $exists: false } }, // race-safe
        {
          $set: {
            finalizationState: 'PENDING_REVIEW',
            exceptionCodes: Array.from(new Set(exceptionCodes)),
          },
        }
      ).exec();
    } catch (err) {
      logger.error({ err, recordId: rec._id }, 'Reconciliation: failed to flag missing checkout');
    }
  }

  // Auto-finalize complete records that are still PROVISIONAL
  const provisionalComplete = await AttendanceRecordModel.find({
    attendanceDate: targetDate,
    checkInTime: { $exists: true, $ne: null },
    checkOutTime: { $exists: true, $ne: null },
    finalizationState: 'PROVISIONAL',
    isFinalized: false,
    correctionCount: 0,
  })
    .lean<any[]>()
    .exec();

  for (const rec of provisionalComplete) {
    try {
      const policy = evaluateFullRecord(rec.checkInTime, rec.checkOutTime, schedule);
      await AttendanceRecordModel.updateOne(
        { _id: rec._id, finalizationState: 'PROVISIONAL' },
        {
          $set: {
            status: policy.status,
            isLateArrival: policy.isLateArrival,
            workDurationMinutes: policy.workDurationMinutes,
            finalizationState: policy.finalizationState,
            exceptionCodes: policy.exceptionCodes,
            isFinalized: policy.finalizationState === 'FINALIZED',
          },
        }
      ).exec();
    } catch (err) {
      logger.error({ err, recordId: rec._id }, 'Reconciliation: failed to finalize record');
    }
  }

  logger.info(
    {
      targetDate,
      openFlagged: openRecords.length,
      provisionalResolved: provisionalComplete.length,
    },
    'Attendance reconciliation complete'
  );
}

// ─── Personal attendance history (for My Attendance Records page) ────────────

export interface PersonalHistoryRow {
  id: string;
  attendanceDate: string;
  status: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  workDurationMinutes: number | null;
  workArrangement: string;
  isLateArrival: boolean;
  isFinalized: boolean;
  finalizationState: string;
  checkInSource: string;
  checkOutSource: string | null;
  correctionCount: number;
  exceptionCodes: string[];
  remarks: string;
  elapsedMinutes: number | null;
  unpaidBreakMinutes: number | null;
  netWorkMinutes: number | null;
}

export interface PersonalHistorySummary {
  month: string;
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  onLeave: number;
  weeklyOff: number;
  holiday: number;
  notMarked: number;
  totalWorkMinutes: number;
  pendingReview: number;
  scheduledWorkingDays: number;
}

export async function getPersonalAttendanceHistory(
  actor: AuthenticatedActor,
  params: {
    month?: string;
    workMode?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }
): Promise<{
  items: PersonalHistoryRow[];
  summary: PersonalHistorySummary;
  calendarDays: Array<{ date: string; status: string }>;
  pagination: { page: number; limit: number; totalCount: number; totalPages: number };
}> {
  const empObjId = new Types.ObjectId(actor.employee.id);
  const IST = 330 * 60 * 1000;
  const todayIST = new Date(Date.now() + IST).toISOString().slice(0, 10);

  const month =
    params.month ||
    todayIST.slice(0, 7);
  const [yearNum, monthNum] = month.split('-').map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const startDate = `${month}-01`;
  const endDate = `${month}-${String(daysInMonth).padStart(2, '0')}`;

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 31));
  const skip = (page - 1) * limit;

  // Build filter
  const filter: Record<string, unknown> = {
    employeeId: empObjId,
    attendanceDate: { $gte: startDate, $lte: endDate },
  };
  if (params.workMode && params.workMode !== 'All Work Modes') {
    filter.workArrangement = params.workMode;
  }
  if (params.status && params.status !== 'All Status') {
    if (params.status === 'Late') {
      filter.status = 'Present';
      filter.isLateArrival = true;
    } else {
      filter.status = params.status;
    }
  }

  const [records, totalCount, holidays, orgSettings] = await Promise.all([
    AttendanceRecordModel.find(filter)
      .sort({ attendanceDate: -1 })
      .lean<any[]>()
      .exec(),
    AttendanceRecordModel.countDocuments(filter).exec(),
    HolidayModel.find({
      date: { $gte: startDate, $lte: endDate },
      isDeleted: false,
    })
      .select('date')
      .lean<any[]>()
      .exec(),
    SystemSettingsModel.findOne({ settingsKey: 'organization_default' })
      .select('workingSchedule')
      .lean<any>()
      .exec(),
  ]);

  const holidaySet = new Set(holidays.map((h: any) => h.date));
  const weeklyOffDays: number[] = orgSettings?.workingSchedule?.weeklyOffDays ?? [0];
  const workingDays: number[] = orgSettings?.workingSchedule?.workingDays ?? [1, 2, 3, 4, 5, 6];

  // Build derivePrimary inline
  const derivePrimary = derivePrimaryClassification;

  // Summary accumulator
  const summary: PersonalHistorySummary = {
    month,
    present: 0, late: 0, halfDay: 0, absent: 0, onLeave: 0,
    weeklyOff: 0, holiday: 0, notMarked: 0, totalWorkMinutes: 0,
    pendingReview: 0, scheduledWorkingDays: 0,
  };

  // Count scheduled working days
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${month}-${String(d).padStart(2, '0')}`;
    if (dateStr > todayIST) continue;
    const dow = new Date(`${dateStr}T00:00:00+05:30`).getDay();
    if (!weeklyOffDays.includes(dow) && !holidaySet.has(dateStr)) {
      summary.scheduledWorkingDays++;
    }
  }

  // Build calendar days from all records in month
  const allMonthRecords = await AttendanceRecordModel.find({
    employeeId: empObjId,
    attendanceDate: { $gte: startDate, $lte: endDate },
  }).select('attendanceDate status isLateArrival').lean<any[]>().exec();

  const recMap = new Map(allMonthRecords.map((r) => [r.attendanceDate, r]));
  const calendarDays: Array<{ date: string; status: string }> = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${month}-${String(d).padStart(2, '0')}`;
    const rec = recMap.get(dateStr);
    if (rec) {
      calendarDays.push({ date: dateStr, status: derivePrimary(rec) });
    } else {
      const dow = new Date(`${dateStr}T00:00:00+05:30`).getDay();
      if (holidaySet.has(dateStr)) {
        calendarDays.push({ date: dateStr, status: 'Holiday' });
      } else if (weeklyOffDays.includes(dow)) {
        calendarDays.push({ date: dateStr, status: 'Weekly Off' });
      }
      // else neutral — no entry
    }
  }

  // Accumulate summary from all month records + calendar weeklyOff/holidays up to today
  for (const rec of allMonthRecords) {
    const p = derivePrimary(rec);
    if (p === 'Present') summary.present++;
    else if (p === 'Late') summary.late++;
    else if (p === 'Half Day') summary.halfDay++;
    else if (p === 'Absent') summary.absent++;
    else if (p === 'On Leave') summary.onLeave++;
    else if (p === 'Weekly Off') summary.weeklyOff++;
    else if (p === 'Holiday') summary.holiday++;
    else summary.notMarked++;
    if (rec.workDurationMinutes) summary.totalWorkMinutes += rec.workDurationMinutes;
    if (rec.finalizationState === 'PENDING_REVIEW') summary.pendingReview++;
  }

  for (const cal of calendarDays) {
    if (cal.date > todayIST) continue;
    if (!recMap.has(cal.date)) {
      if (cal.status === 'Weekly Off') summary.weeklyOff++;
      else if (cal.status === 'Holiday') summary.holiday++;
    }
  }

  // Apply search filter (date, status, workArrangement, or remarks)
  let filtered = records;
  if (params.search?.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = records.filter((r) => {
      const statusLabel = derivePrimary(r).toLowerCase();
      const workMode = (r.workArrangement || '').toLowerCase();
      return (
        r.attendanceDate.toLowerCase().includes(q) ||
        statusLabel.includes(q) ||
        workMode.includes(q) ||
        (r.remarks || '').toLowerCase().includes(q)
      );
    });
  }

  const filteredTotal = filtered.length;
  const paged = filtered.slice(skip, skip + limit);

  const items: PersonalHistoryRow[] = paged.map((r) => ({
    id: r._id.toString(),
    attendanceDate: r.attendanceDate,
    status: derivePrimary(r),
    checkInTime: r.checkInTime ?? null,
    checkOutTime: r.checkOutTime ?? null,
    workDurationMinutes: r.workDurationMinutes ?? null,
    workArrangement: r.workArrangement ?? 'In Office',
    isLateArrival: Boolean(r.isLateArrival),
    isFinalized: Boolean(r.isFinalized),
    finalizationState: r.finalizationState ?? 'PROVISIONAL',
    checkInSource: r.checkInSource ?? (r.exceptionCodes?.includes('CRM_AUTO_LOGIN') ? 'CRM_AUTO_LOGIN' : 'HR_MANUAL'),
    checkOutSource: r.checkOutSource ?? null,
    correctionCount: r.correctionCount ?? 0,
    exceptionCodes: r.exceptionCodes ?? [],
    remarks: r.remarks ?? '',
    ...computeDurationBreakdown(
      r.checkInTime,
      r.checkOutTime,
      orgSettings?.workingSchedule?.breakDurationMinutes ?? 60
    ),
  }));

  return {
    items,
    summary,
    calendarDays,
    pagination: {
      page,
      limit,
      totalCount: filteredTotal,
      totalPages: Math.ceil(filteredTotal / limit) || 1,
    },
  };
}

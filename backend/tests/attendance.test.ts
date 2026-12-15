import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import {
  computeDurationBreakdown,
  computeWorkDurationMinutes,
  dayOfWeekFromDateStr,
  derivePrimaryClassification,
  isCheckInLate,
  resolveStatusOverride,
} from '../src/modules/attendance/attendance.service.js';
import {
  correctAttendanceBodySchema,
  markAttendanceBodySchema,
} from '../src/modules/attendance/attendance.validation.js';

describe('Employee Attendance — Security, Calculations & Validation Tests', () => {
  it('1. Rejects unauthenticated GET /api/v1/attendance/daily, /monthly, /me, /corrections with 401', async () => {
    const [daily, monthly, me, corrections] = await Promise.all([
      request(app).get('/api/v1/attendance/daily'),
      request(app).get('/api/v1/attendance/monthly'),
      request(app).get('/api/v1/attendance/me'),
      request(app).get('/api/v1/attendance/corrections'),
    ]);

    expect(daily.status).toBe(401);
    expect(monthly.status).toBe(401);
    expect(me.status).toBe(401);
    expect(corrections.status).toBe(401);
  });

  it('2. Rejects unauthenticated POST /api/v1/attendance/mark, /bulk-mark, /correct with 401/403', async () => {
    const [mark, bulk, correct] = await Promise.all([
      request(app).post('/api/v1/attendance/mark').send({}),
      request(app).post('/api/v1/attendance/bulk-mark').send({}),
      request(app).post('/api/v1/attendance/correct').send({}),
    ]);

    expect([401, 403]).toContain(mark.status);
    expect([401, 403]).toContain(bulk.status);
    expect([401, 403]).toContain(correct.status);
  });

  it('3. Computes working hours accurately for normal shifts, overnight shifts, and missing check-out', () => {
    expect(computeWorkDurationMinutes('09:30', '18:30', 60)).toBe(540); // 9h elapsed
    expect(computeWorkDurationMinutes('22:00', '06:00', 60)).toBe(480); // 8h overnight elapsed
    expect(computeWorkDurationMinutes('09:30', undefined, 60)).toBeUndefined();
    expect(computeWorkDurationMinutes(undefined, '18:30', 60)).toBeUndefined();
  });

  it('4. Classifies late check-in accurately against shift start and grace period', () => {
    expect(isCheckInLate('09:30', '09:30', 15)).toBe(false);
    expect(isCheckInLate('09:45', '09:30', 15)).toBe(false);
    expect(isCheckInLate('09:46', '09:30', 15)).toBe(true);
    expect(isCheckInLate(undefined, '09:30', 15)).toBe(false);
  });

  it('5. Enforces correction reason length and strict time/date formats', () => {
    const validMark = markAttendanceBodySchema.safeParse({
      employeeId: '65f1a2b3c4d5e6f7a8b9c0d1',
      attendanceDate: '2026-12-03',
      status: 'Present',
      checkInTime: '09:28',
      checkOutTime: '18:31',
      workArrangement: 'In Office',
    });
    expect(validMark.success).toBe(true);

    const shortReason = correctAttendanceBodySchema.safeParse({
      employeeId: '65f1a2b3c4d5e6f7a8b9c0d1',
      attendanceDate: '2026-12-02',
      newStatus: 'Present',
      correctionReason: 'ok',
    });
    expect(shortReason.success).toBe(false);

    const badTime = markAttendanceBodySchema.safeParse({
      employeeId: '65f1a2b3c4d5e6f7a8b9c0d1',
      attendanceDate: '2026-12-03',
      status: 'Present',
      checkInTime: '25:99',
    });
    expect(badTime.success).toBe(false);
  });

  it('6. HR status override takes precedence over system-derived classification', () => {
    // Late check-in, HR corrected to Present
    const corrected = {
      status: 'Present',
      isLateArrival: true,
      statusOverride: 'Present',
    };
    expect(derivePrimaryClassification(corrected)).toBe('Present');

    // Same evidence without override still derives Late
    expect(
      derivePrimaryClassification({ status: 'Present', isLateArrival: true })
    ).toBe('Late');

    // Override to Late on an on-time record
    expect(
      derivePrimaryClassification({
        status: 'Present',
        isLateArrival: false,
        statusOverride: 'Late',
      })
    ).toBe('Late');
  });

  it('7. resolveStatusOverride only stores an override when HR decision differs from system derivation', () => {
    // Late -> Present correction on a late check-in: override required
    expect(resolveStatusOverride('Present', 'Present', true)).toBe('Present');
    // Present on an on-time check-in: no override
    expect(resolveStatusOverride('Present', 'Present', false)).toBeNull();
    // Late request always derives Late when forced
    expect(resolveStatusOverride('Late', 'Present', true)).toBeNull();
    // Late request on an on-time check-in needs an override to stay Late
    expect(resolveStatusOverride('Late', 'Present', false)).toBe('Late');
    // Present -> Half Day
    expect(resolveStatusOverride('Half Day', 'Half Day', false)).toBeNull();
    expect(resolveStatusOverride('Absent', 'Present', false)).toBe('Absent');
  });

  it('8. Working-hours breakdown: elapsed = net (no automatic break deduction)', () => {
    // All elapsed time is counted; no unpaid break subtraction
    expect(computeDurationBreakdown('09:30', '18:30', 60)).toEqual({
      elapsedMinutes: 540,
      unpaidBreakMinutes: 0,
      netWorkMinutes: 540,
    });

    expect(computeDurationBreakdown('09:49', '18:30', 60)).toEqual({
      elapsedMinutes: 521,
      unpaidBreakMinutes: 0,
      netWorkMinutes: 521,
    });

    // Short shift still counts full elapsed
    expect(computeDurationBreakdown('10:00', '12:00', 60)).toEqual({
      elapsedMinutes: 120,
      unpaidBreakMinutes: 0,
      netWorkMinutes: 120,
    });

    // Overnight session: 23:30 -> 07:30 = 8h elapsed
    expect(computeDurationBreakdown('23:30', '07:30', 60)).toEqual({
      elapsedMinutes: 480,
      unpaidBreakMinutes: 0,
      netWorkMinutes: 480,
    });

    // Incomplete session: no checkout -> all null, never fabricated
    expect(computeDurationBreakdown('09:30', undefined, 60)).toEqual({
      elapsedMinutes: null,
      unpaidBreakMinutes: null,
      netWorkMinutes: null,
    });
    expect(computeDurationBreakdown(undefined, '18:30', 60)).toEqual({
      elapsedMinutes: null,
      unpaidBreakMinutes: null,
      netWorkMinutes: null,
    });
  });

  it('9. dayOfWeekFromDateStr returns calendar day-of-week regardless of process timezone', () => {
    // December 2026: Sun=6, Mon=7, Tue=15, Sat=26
    expect(dayOfWeekFromDateStr('2026-12-06')).toBe(0); // Sunday
    expect(dayOfWeekFromDateStr('2026-12-07')).toBe(1); // Monday
    expect(dayOfWeekFromDateStr('2026-12-15')).toBe(2); // Tuesday
    expect(dayOfWeekFromDateStr('2026-12-26')).toBe(6); // Saturday
  });
});

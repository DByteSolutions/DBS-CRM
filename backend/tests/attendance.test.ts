import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import {
  computeWorkDurationMinutes,
  isCheckInLate,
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
    expect(computeWorkDurationMinutes('09:30', '18:30', 60)).toBe(480); // 9h gross - 1h break = 8h
    expect(computeWorkDurationMinutes('22:00', '06:00', 60)).toBe(420); // 8h overnight - 1h break = 7h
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
});

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  getTodayKolkataStr,
  formatKolkataDateStr,
  formatKolkataTimeStr,
} from '../src/modules/calendar/calendar.service.js';
import { derivePrimaryClassification } from '../src/modules/attendance/attendance.service.js';

describe('Phase 3 — Step 3.18 Calendar & Scheduling Unit + Security Tests', () => {
  it('1. getTodayKolkataStr returns valid YYYY-MM-DD in Asia/Kolkata', () => {
    const today = getTodayKolkataStr();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('2. formatKolkataDateStr & formatKolkataTimeStr convert UTC timestamps to Asia/Kolkata (+05:30)', () => {
    // 2026-12-02T18:45:00Z is 2026-12-03 00:15 IST (next day rollover)
    const dt = new Date('2026-12-02T18:45:00.000Z');
    expect(formatKolkataDateStr(dt)).toBe('2026-12-03');
    expect(formatKolkataTimeStr(dt)).toBe('00:15');
  });

  it('3. Unauthenticated GET /api/v1/calendar/events is rejected with 401', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/calendar/events');
    expect(res.status).toBe(401);
  });

  it('4. Unauthenticated POST /api/v1/calendar/activities is rejected with 401/403 (session/CSRF guard)', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/v1/calendar/activities')
      .send({ title: 'Unauthorized Test', dueDate: '2026-12-02' });
    expect([401, 403]).toContain(res.status);
  });

  it('5. Unauthenticated POST /api/v1/calendar/events/:id/complete is rejected', async () => {
    const app = createApp();
    const res = await request(app).post('/api/v1/calendar/events/task:123/complete');
    expect([401, 403]).toContain(res.status);
  });

  it('6. Unauthenticated GET /api/v1/calendar/my-attendance is rejected with 401', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/calendar/my-attendance');
    expect(res.status).toBe(401);
  });

  it('7. derivePrimaryClassification maps Present + late arrival to Late', () => {
    expect(derivePrimaryClassification(null)).toBe('Not Marked');
    expect(
      derivePrimaryClassification({ status: 'Present', isLateArrival: false })
    ).toBe('Present');
    expect(
      derivePrimaryClassification({ status: 'Present', isLateArrival: true })
    ).toBe('Late');
    expect(derivePrimaryClassification({ status: 'Absent' })).toBe('Absent');
    expect(derivePrimaryClassification({ status: 'Half Day' })).toBe('Half Day');
    expect(derivePrimaryClassification({ status: 'On Leave' })).toBe('On Leave');
    expect(derivePrimaryClassification({ status: 'Weekly Off' })).toBe('Weekly Off');
    expect(derivePrimaryClassification({ status: 'Holiday' })).toBe('Holiday');
  });
});

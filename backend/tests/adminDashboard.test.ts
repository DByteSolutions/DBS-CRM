import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  assertAdminDashboardAccess,
  resolveAdminDateRange,
} from '../src/modules/dashboard/adminDashboard.service.js';

const app = createApp();

describe('Super Admin Dashboard API & Date Range Security', () => {
  it('blocks unauthenticated GET /api/v1/dashboard/admin-overview with 401', async () => {
    const res = await request(app).get('/api/v1/dashboard/admin-overview');
    expect(res.status).toBe(401);
  });

  it('enforces Super Admin or admin:view_dashboard authorization', () => {
    const employeeActor: any = {
      user: { id: 'u1', primaryRole: 'EMPLOYEE', email: 'emp@dreambytes.in' },
      effectiveGrants: { modules: {}, sensitiveGrants: [] },
    };
    expect(() => assertAdminDashboardAccess(employeeActor)).toThrow();

    const superAdminActor: any = {
      user: { id: 'u2', primaryRole: 'SUPER_ADMIN', email: 'admin@dreambytes.in' },
      effectiveGrants: { modules: {}, sensitiveGrants: [] },
    };
    expect(() => assertAdminDashboardAccess(superAdminActor)).not.toThrow();
  });

  it('resolves Asia/Kolkata date range presets and custom ranges deterministically', () => {
    const fixedNow = new Date('2026-12-03T10:00:00.000+05:30');
    const today = resolveAdminDateRange('today', undefined, undefined, fixedNow);
    expect(today.startIso).toBe('2026-12-03');
    expect(today.endIso).toBe('2026-12-03');

    const last7 = resolveAdminDateRange('7d', undefined, undefined, fixedNow);
    expect(last7.startIso).toBe('2026-11-27');
    expect(last7.endIso).toBe('2026-12-03');

    const thisMonth = resolveAdminDateRange('this_month', undefined, undefined, fixedNow);
    expect(thisMonth.startIso).toBe('2026-12-01');
    expect(thisMonth.endIso).toBe('2026-12-03');

    const customReversed = resolveAdminDateRange('custom', '2026-12-10', '2026-12-01', fixedNow);
    expect(customReversed.startIso).toBe('2026-12-01');
    expect(customReversed.endIso).toBe('2026-12-10');
  });
});

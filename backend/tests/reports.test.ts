import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import app from '../src/app.js';
import { resolveDateBounds } from '../src/modules/reports/report.service.js';
import { SavedReportModel, ReportScheduleModel } from '../src/models/analytics/index.js';

describe('Reports & Analytics — Security, Date Boundaries & Schema Tests', () => {
  it('1. Rejects unauthenticated GET /api/v1/reports/overview with 401', async () => {
    const res = await request(app).get('/api/v1/reports/overview');
    expect(res.status).toBe(401);
  });

  it('2. Rejects unauthenticated GET /api/v1/reports with 401', async () => {
    const res = await request(app).get('/api/v1/reports');
    expect(res.status).toBe(401);
  });

  it('3. Rejects unauthenticated POST /api/v1/reports with 401/403', async () => {
    const res = await request(app)
      .post('/api/v1/reports')
      .send({ name: 'Injected', dataset: 'leads', selectedFields: ['leadCode'] });
    expect([401, 403]).toContain(res.status);
  });

  it('4. Rejects unauthenticated POST /api/v1/reports/:id/export with 401/403', async () => {
    const res = await request(app).post('/api/v1/reports/sys-lead-source-analysis/export');
    expect([401, 403]).toContain(res.status);
  });

  it('5. Rejects unauthenticated GET /api/v1/reports/dashboards & /schedules with 401', async () => {
    const [d, s] = await Promise.all([
      request(app).get('/api/v1/reports/dashboards'),
      request(app).get('/api/v1/reports/schedules'),
    ]);
    expect(d.status).toBe(401);
    expect(s.status).toBe(401);
  });

  it('6. Resolves Asia/Kolkata custom date bounds and rejects inverted ranges', () => {
    const valid = resolveDateBounds({
      datePreset: 'custom',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });
    expect(valid.startStr).toBe('2026-11-01');
    expect(valid.endStr).toBe('2026-11-30');
    expect(valid.prevEnd.getTime()).toBeLessThan(valid.start.getTime());

    expect(() =>
      resolveDateBounds({
        datePreset: 'custom',
        startDate: '2026-12-01',
        endDate: '2026-11-01',
      })
    ).toThrow();
  });

  it('7. Validates SavedReportModel & ReportScheduleModel schemas against allowlists', () => {
    const validReport = new SavedReportModel({
      name: 'Pipeline Summary',
      category: 'Sales & Revenue',
      dataset: 'deals',
      selectedFields: ['dealCode', 'stage'],
      visualization: 'bar',
      ownerEmployeeId: new Types.ObjectId(),
    });
    expect(validReport.validateSync()).toBeUndefined();

    const invalidDataset = new SavedReportModel({
      name: 'Malicious',
      category: 'Custom Reports',
      dataset: 'users', // not in allowlist
      selectedFields: ['passwordHash'],
    });
    expect(invalidDataset.validateSync()?.errors.dataset).toBeDefined();

    const validSchedule = new ReportScheduleModel({
      reportId: 'sys-lead-source-analysis',
      reportName: 'Lead Source Analysis',
      scheduleName: 'Weekly Digest',
      frequency: 'weekly',
      deliveryTime: '09:00',
      startDate: '2026-12-02',
      createdByEmployeeId: new Types.ObjectId(),
    });
    expect(validSchedule.validateSync()).toBeUndefined();
  });
});

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { DealModel, DealActivityModel, LeadModel } from '../src/models/crm/index.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../src/models/access/index.js';
import { SYSTEM_ROLES_SEED } from '../src/database/seeds/seedData/canonicalData.js';
import { seedCanonicalDeals } from '../src/database/seeds/seedData/canonicalDealsSeed.js';
import { createAuthenticatedSession } from '../src/modules/auth/session.service.js';

const TEST_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

const STRONG_PASS = 'DreamByte#Admin38!';

function extractCookie(headers: string[] | string | undefined, name: string): string {
  const list = Array.isArray(headers) ? headers : typeof headers === 'string' ? [headers] : [];
  const match = list.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

describe('Phase 3 — Sales Pipeline & Opportunity Management (Integration Tests)', () => {
  let app: ReturnType<typeof createApp>;
  let superAdminCookie: string;
  let csrfToken: string;
  let adminEmployeeId: string;

  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
    });
    app = createApp();

    // Clean test collections
    await DealModel.deleteMany({});
    await DealActivityModel.deleteMany({});
    await EmployeeModel.deleteMany({});
    await UserModel.deleteMany({});
    await RoleModel.deleteMany({});

    // Seed Roles
    for (const roleSeed of SYSTEM_ROLES_SEED) {
      await RoleModel.create({
        code: roleSeed.code,
        name: roleSeed.name,
        description: roleSeed.description,
        type: 'System',
        isSystem: true,
        isProtected: true,
        category: roleSeed.category,
        permissions: roleSeed.permissions,
      });
    }

    const superAdminRole = await RoleModel.findOne({ code: 'SUPER_ADMIN' });

    // Seed Admin Employee & User
    const adminEmp = await EmployeeModel.create({
      employeeCode: 'EMP-TEST-001',
      fullName: 'Super Admin',
      workEmail: 'deals.admin@dreambytesolutions.com',
      workPhone: '+91 99999 11111',
      department: 'Development',
      designation: 'Managing Director',
      employmentStatus: 'Active',
      location: 'Bengaluru HQ',
      joinDate: '01 Jan 2024',
      initials: 'SA',
    });
    adminEmployeeId = adminEmp._id.toString();

    const user = await UserModel.create({
      employeeId: adminEmp._id,
      email: 'deals.admin@dreambytesolutions.com',
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      failedLoginAttempts: 0,
      mustChangePassword: false,
      mfaConfigured: false,
      passwordHash: await import('argon2').then((a) => a.hash(STRONG_PASS)),
    });

    adminEmp.userId = user._id;
    await adminEmp.save();

    await EmployeeRoleAssignmentModel.create({
      employeeId: adminEmp._id,
      roleId: superAdminRole!._id,
      roleCode: 'SUPER_ADMIN',
      userId: user._id,
      isPrimary: true,
      status: 'Active',
      assignedBy: adminEmp._id,
      assignedAt: new Date(),
    });

    const session = await createAuthenticatedSession({
      userId: user._id,
      primaryRole: 'SUPER_ADMIN',
      assuranceLevel: 'MFA_VERIFIED',
      ipAddress: '127.0.0.1',
      userAgent: 'test-agent',
    });

    superAdminCookie = session.rawSessionToken;
    csrfToken = session.rawCsrfToken;
  }, 30000);

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('1. Successfully seeds canonical opportunities into MongoDB', async () => {
    const count = await seedCanonicalDeals();
    expect(count).toBeGreaterThanOrEqual(10);
  });

  it('2. GET /deals/kpis returns exact Layout 3 metrics and live counts', async () => {
    const res = await request(app)
      .get('/api/v1/deals/kpis')
      .set('Cookie', [`dbs_session=${superAdminCookie}`]);

    if (res.status !== 200) {
      console.log('GET /deals/kpis error:', res.status, res.body);
    }
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.kpis).toBeDefined();
    expect(res.body.data.kpis.totalOpportunities).toBeGreaterThanOrEqual(10);
    expect(res.body.data.kpis.pipelineValueRupees).toBeGreaterThan(0);
    expect(res.body.data.kpis.weightedForecastRupees).toBeGreaterThan(0);
    expect(res.body.data.kpis.typeCounts).toBeDefined();
  });

  it('3. GET /deals queries opportunities with pagination and search', async () => {
    const res = await request(app)
      .get('/api/v1/deals?page=1&limit=5&search=Nexora')
      .set('Cookie', [`dbs_session=${superAdminCookie}`]);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.deals).toBeInstanceOf(Array);
    expect(res.body.data.deals.length).toBeGreaterThanOrEqual(1);
    // Search matches title OR associated company/contact fields; the seeded
    // Nexora deal is titled 'CRM Implementation' with companyName 'Nexora Tech Pvt. Ltd.'
    const first = res.body.data.deals[0];
    const matchesNexora = [first.title, first.companyName, first.dealCode]
      .filter(Boolean)
      .some((v: string) => v.includes('Nexora'));
    expect(matchesNexora).toBe(true);
  });

  it('4. POST /deals creates a new deal with sequential DEAL-2026 code & weighted calculation', async () => {
    const res = await request(app)
      .post('/api/v1/deals')
      .set('Cookie', [`dbs_session=${superAdminCookie}`])
      .set('x-csrf-token', csrfToken)
      .send({
        title: 'Cloud Security Audit 2026',
        companyName: 'Fintech Solutions Ltd',
        serviceType: 'IT Consulting',
        stage: 'Discovery',
        dealValueRupees: 2500000,
        probability: 40,
        expectedCloseDate: '2026-12-31',
        description: 'ISO 27001 readiness review and penetration testing',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.deal.dealCode).toMatch(/^DEAL-2026-\d{4}$/);
    expect(res.body.data.deal.weightedValueRupees).toBe(1000000); // 25,00,000 * 40% = 10,00,000
    expect(res.body.data.deal.status).toBe('Open');
  });

  it('5. PATCH /deals/:id/stage updates stage and creates stage history', async () => {
    const deal = await DealModel.findOne({ title: 'Cloud Security Audit 2026' });
    expect(deal).toBeDefined();

    const res = await request(app)
      .patch(`/api/v1/deals/${deal!._id}/stage`)
      .set('Cookie', [`dbs_session=${superAdminCookie}`])
      .set('x-csrf-token', csrfToken)
      .send({
        stage: 'Proposal Sent',
        probability: 60,
        notes: 'Delivered technical architecture blueprint',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.deal.stage).toBe('Proposal Sent');
    expect(res.body.data.deal.probability).toBe(60);
    expect(res.body.data.deal.weightedValueRupees).toBe(1500000); // 25,00,000 * 60%

    // Verify stage history
    const updated = await DealModel.findById(deal!._id);
    expect(updated?.stageHistory?.length).toBeGreaterThan(1);
  });

  it('6. POST /deals/:id/won marks deal as Won and sets probability to 100%', async () => {
    const deal = await DealModel.findOne({ title: 'Cloud Security Audit 2026' });

    const res = await request(app)
      .post(`/api/v1/deals/${deal!._id}/won`)
      .set('Cookie', [`dbs_session=${superAdminCookie}`])
      .set('x-csrf-token', csrfToken)
      .send({ notes: 'Contract signed by CFO' });

    expect(res.status).toBe(200);
    expect(res.body.data.deal.status).toBe('Won');
    expect(res.body.data.deal.stage).toBe('Closed Won');
    expect(res.body.data.deal.probability).toBe(100);
  });

  it('7. POST /deals/:id/notes and POST /deals/:id/tasks persist interactive data', async () => {
    const deal = await DealModel.findOne({ title: 'Cloud Security Audit 2026' });

    // Add note
    const noteRes = await request(app)
      .post(`/api/v1/deals/${deal!._id}/notes`)
      .set('Cookie', [`dbs_session=${superAdminCookie}`])
      .set('x-csrf-token', csrfToken)
      .send({ text: 'Client requested onboarding meeting on Monday.' });

    expect(noteRes.status).toBe(200);
    expect(noteRes.body.data.deal.notes.length).toBeGreaterThan(0);

    // Add task
    const taskRes = await request(app)
      .post(`/api/v1/deals/${deal!._id}/tasks`)
      .set('Cookie', [`dbs_session=${superAdminCookie}`])
      .set('x-csrf-token', csrfToken)
      .send({
        title: 'Schedule kick-off call',
        dueDate: '2026-12-08',
        priority: 'High',
      });

    expect(taskRes.status).toBe(200);
    expect(taskRes.body.data.deal.tasks.length).toBeGreaterThan(0);
  });

  it('8. GET /deals/forecast computes monthly and stage aggregations', async () => {
    const res = await request(app)
      .get('/api/v1/deals/forecast')
      .set('Cookie', [`dbs_session=${superAdminCookie}`]);

    expect(res.status).toBe(200);
    expect(res.body.data.forecast).toBeDefined();
    expect(res.body.data.forecast.byMonth).toBeInstanceOf(Array);
    expect(res.body.data.forecast.byStage).toBeInstanceOf(Array);
  });
});

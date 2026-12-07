import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { ClientModel } from '../src/models/crm/index.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../src/models/access/index.js';
import { SYSTEM_ROLES_SEED } from '../src/database/seeds/seedData/canonicalData.js';
import { seedCanonicalClients } from '../src/database/seeds/seedData/canonicalClientsSeed.js';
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

describe('Phase 3 — Client Management / Accounts (Integration Tests)', () => {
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
    await ClientModel.deleteMany({});
    await EmployeeModel.deleteMany({});
    await UserModel.deleteMany({});
    await RoleModel.deleteMany({});

    // Seed Roles
    for (const roleSeed of SYSTEM_ROLES_SEED) {
      await RoleModel.create({
        ...roleSeed,
        _id: new Types.ObjectId(),
      });
    }

    // Create Super Admin Employee
    const adminEmployee = await EmployeeModel.create({
      employeeCode: 'EMP-ADMIN-01',
      fullName: 'Deepansh Tyagi',
      initials: 'DT',
      workEmail: 'admin.clienttest@dreambyte.ai',
      department: 'Sales & Business Development',
      designation: 'Managing Director',
      employmentStatus: 'Active',
      employmentType: 'Full-time Permanent',
      joinDate: '2024-01-01',
      location: 'Noida',
    });
    adminEmployeeId = String(adminEmployee._id);

    // Create Super Admin User
    const adminUser = await UserModel.create({
      email: 'admin.clienttest@dreambyte.ai',
      passwordHash: 'dummyhash',
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      employeeId: adminEmployee._id,
      mfaConfigured: false,
    });

    adminEmployee.userId = adminUser._id;
    await adminEmployee.save();

    const superAdminRole = await RoleModel.findOne({ code: 'SUPER_ADMIN' });
    if (superAdminRole) {
      await EmployeeRoleAssignmentModel.create({
        employeeId: adminEmployee._id,
        userId: adminUser._id,
        roleId: superAdminRole._id,
        roleCode: 'SUPER_ADMIN',
        isPrimary: true,
        status: 'Active',
        assignedBy: adminUser._id,
        assignedAt: new Date(),
      });
    }

    // Authenticated session
    const sessionResult = await createAuthenticatedSession({
      userId: adminUser._id,
      primaryRole: 'SUPER_ADMIN',
      assuranceLevel: 'MFA_VERIFIED',
      ipAddress: '127.0.0.1',
      userAgent: 'IntegrationTest/1.0',
    });
    superAdminCookie = `dbs_session=${sessionResult.rawSessionToken}`;
    csrfToken = sessionResult.rawCsrfToken;

    // Seed Canonical Clients
    await seedCanonicalClients();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('GET /api/v1/clients/kpis returns exact account KPI counts', async () => {
    const res = await request(app)
      .get('/api/v1/clients/kpis')
      .set('Cookie', superAdminCookie)
      .set('x-csrf-token', csrfToken);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const kpis = res.body.data.kpis;
    expect(kpis.totalAccounts.value).toBe(48);
    expect(kpis.activeAccounts.value).toBe(36);
    expect(kpis.onboarding.value).toBe(6);
    expect(kpis.onHold.value).toBe(3);
    expect(kpis.renewalsDue.value).toBe(8);
  });

  it('GET /api/v1/clients queries accounts with pagination and filters', async () => {
    const res = await request(app)
      .get('/api/v1/clients?page=1&limit=10')
      .set('Cookie', superAdminCookie)
      .set('x-csrf-token', csrfToken);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.clients).toHaveLength(10);
    expect(res.body.data.pagination.total).toBe(48);
    expect(res.body.data.typeCounts.all).toBe(48);
    expect(res.body.data.typeCounts.customers).toBe(36);
    expect(res.body.data.typeCounts.prospects).toBe(5);
    expect(res.body.data.typeCounts.partners).toBe(3);
    expect(res.body.data.typeCounts.vendors).toBe(2);
    expect(res.body.data.typeCounts.others).toBe(2);
  });

  it('GET /api/v1/clients?search=Nexora returns matching account', async () => {
    const res = await request(app)
      .get('/api/v1/clients?search=Nexora')
      .set('Cookie', superAdminCookie)
      .set('x-csrf-token', csrfToken);

    expect(res.status).toBe(200);
    expect(res.body.data.clients.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.clients[0].companyName).toContain('Nexora');
  });

  it('GET /api/v1/clients/:id returns full client details and associated records', async () => {
    const listRes = await request(app)
      .get('/api/v1/clients?limit=1')
      .set('Cookie', superAdminCookie);
    const clientId = listRes.body.data.clients[0]._id;

    const res = await request(app)
      .get(`/api/v1/clients/${clientId}`)
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.client._id).toBe(clientId);
    expect(res.body.data.client.contacts).toBeDefined();
    expect(res.body.data.client.tasks).toBeDefined();
    expect(res.body.data.client.notes).toBeDefined();
  });

  it('POST /api/v1/clients creates a new account with audit trail', async () => {
    const res = await request(app)
      .post('/api/v1/clients')
      .set('Cookie', superAdminCookie)
      .set('x-csrf-token', csrfToken)
      .send({
        companyName: 'Test Automation Innovations Pvt Ltd',
        accountType: 'Customer',
        industry: 'Technology',
        location: 'Bengaluru, KA',
        status: 'Active',
        accountHealth: 'Healthy',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.client.companyName).toBe('Test Automation Innovations Pvt Ltd');
    expect(res.body.data.client.clientCode).toMatch(/^CL-/);
    expect(res.body.data.client.activities).toHaveLength(1);
  });

  it('PATCH /api/v1/clients/:id/status updates lifecycle status', async () => {
    const listRes = await request(app)
      .get('/api/v1/clients?limit=1')
      .set('Cookie', superAdminCookie);
    const clientId = listRes.body.data.clients[0]._id;

    const res = await request(app)
      .patch(`/api/v1/clients/${clientId}/status`)
      .set('Cookie', superAdminCookie)
      .set('x-csrf-token', csrfToken)
      .send({
        status: 'On Hold',
        notes: 'Temporarily on hold for test verification',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.client.status).toBe('On Hold');
  });

  it('POST /api/v1/clients/:id/contacts adds a contact to the account', async () => {
    const listRes = await request(app)
      .get('/api/v1/clients?limit=1')
      .set('Cookie', superAdminCookie);
    const clientId = listRes.body.data.clients[0]._id;

    const res = await request(app)
      .post(`/api/v1/clients/${clientId}/contacts`)
      .set('Cookie', superAdminCookie)
      .set('x-csrf-token', csrfToken)
      .send({
        fullName: 'Shikha Bansal',
        email: 'shikha.bansal@company.com',
        phone: '+91 98765 43210',
        designation: 'VP Operations',
        isPrimary: false,
      });

    expect(res.status).toBe(200);
    const contacts = res.body.data.client.contacts;
    expect(contacts.some((c: any) => c.fullName === 'Shikha Bansal')).toBe(true);
  });

  it('GET /api/v1/clients/export exports CSV with proper headers', async () => {
    const res = await request(app)
      .get('/api/v1/clients/export')
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('Client Code,Account Name,Account Type,Industry');
    expect(res.text).toContain('Nexora Tech Pvt. Ltd.');
  });
});

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { ProjectModel } from '../src/models/projects/index.js';
import { ClientModel, DealModel } from '../src/models/crm/index.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../src/models/access/index.js';
import { SYSTEM_ROLES_SEED } from '../src/database/seeds/seedData/canonicalData.js';
import { createAuthenticatedSession } from '../src/modules/auth/session.service.js';

const TEST_URI =
  process.env.TEST_MONGODB_URI ||
  process.env.MONGODB_URI ||
  'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = process.env.TEST_MONGODB_DB_NAME || 'dream_byte_crm_integration_test';

function extractCookie(headers: string[] | string | undefined, name: string): string {
  const list = Array.isArray(headers) ? headers : typeof headers === 'string' ? [headers] : [];
  const match = list.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

describe('Client Management → Project Management integration', () => {
  let app: ReturnType<typeof createApp>;
  let superAdminCookie: string;
  let csrfToken: string;
  let adminEmployeeId: Types.ObjectId;
  let clientA: any;
  let clientB: any;
  let wonDeal: any;
  let otherClientDeal: any;

  beforeAll(async () => {
    await connectDatabase({ uri: TEST_URI, dbName: TEST_DB });
    app = createApp();

    await ProjectModel.deleteMany({ projectCode: /^PRJ-LINK-/ });
    await DealModel.deleteMany({ dealCode: /^DEAL-LINK-/ });
    await ClientModel.deleteMany({ clientCode: /^CL-LINK-/ });
    await EmployeeModel.deleteMany({ employeeCode: 'EMP-LINK-01' });
    await UserModel.deleteMany({ email: 'admin.linktest@dreambyte.ai' });
    await RoleModel.deleteMany({});

    for (const roleSeed of SYSTEM_ROLES_SEED) {
      await RoleModel.create({ ...roleSeed, _id: new Types.ObjectId() });
    }

    const adminEmployee = await EmployeeModel.create({
      employeeCode: 'EMP-LINK-01',
      fullName: 'Link Test Admin',
      workEmail: 'admin.linktest@dreambyte.ai',
      department: 'Project Operations',
      designation: 'Super Administrator',
      employmentStatus: 'Active',
      location: 'Noida, UP',
      joinDate: '2025-01-01',
      initials: 'LT',
    });
    adminEmployeeId = adminEmployee._id;

    const superAdminRole = await RoleModel.findOne({ code: 'SUPER_ADMIN' });
    const adminUser = await UserModel.create({
      email: 'admin.linktest@dreambyte.ai',
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      failedLoginAttempts: 0,
      passwordHash: 'dummyhash',
    });
    adminEmployee.userId = adminUser._id;
    await adminEmployee.save();

    if (superAdminRole) {
      await EmployeeRoleAssignmentModel.create({
        employeeId: adminEmployee._id,
        roleId: superAdminRole._id,
        roleCode: 'SUPER_ADMIN',
        userId: adminUser._id,
        isPrimary: true,
        status: 'Active',
        assignedBy: adminEmployee._id,
        assignedAt: new Date(),
      });
    }

    const authSession = await createAuthenticatedSession({
      userId: adminUser._id,
      primaryRole: 'SUPER_ADMIN',
      assuranceLevel: 'MFA_VERIFIED',
      ipAddress: '127.0.0.1',
      userAgent: 'vitest-agent',
    });
    superAdminCookie = `dbs_session=${authSession.rawSessionToken}`;
    csrfToken = authSession.rawCsrfToken;

    clientA = await ClientModel.create({
      clientCode: 'CL-LINK-001',
      companyName: 'Proxy Website Client',
      status: 'Active',
      accountHealth: 'Healthy',
    });
    clientB = await ClientModel.create({
      clientCode: 'CL-LINK-002',
      companyName: 'Other Corp Ltd',
      status: 'Active',
      accountHealth: 'Healthy',
    });

    wonDeal = await DealModel.create({
      dealCode: 'DEAL-LINK-001',
      title: 'Proxy Website implementation',
      companyName: 'Proxy Website Client',
      ownerId: adminEmployeeId,
      ownerName: 'Link Test Admin',
      stage: 'Won',
      status: 'Won',
      expectedValuePaise: 5000000, // ₹50,000
      clientId: clientA._id,
      convertedClientId: clientA._id,
    });

    otherClientDeal = await DealModel.create({
      dealCode: 'DEAL-LINK-002',
      title: 'Other Corp engagement',
      companyName: 'Other Corp Ltd',
      ownerId: adminEmployeeId,
      ownerName: 'Link Test Admin',
      stage: 'Won',
      status: 'Won',
      expectedValuePaise: 9000000,
      clientId: clientB._id,
      convertedClientId: clientB._id,
    });
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  const validPayload = {
    title: 'Proxy Website implementation',
    projectCode: 'PRJ-LINK-001',
    projectType: 'Web Development',
    projectManagerId: '', // filled in beforeAll via closure below
    projectManagerName: 'Link Test Admin',
    status: 'Planning',
    priority: 'Medium',
    budgetPaise: 5000000,
    startDate: '2026-12-01',
    deadline: '2027-01-30',
  };

  it('1. creates a project with a real clientId and linked Won opportunity', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Cookie', superAdminCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        ...validPayload,
        clientId: clientA._id.toString(),
        clientName: 'Proxy Website Client',
        originatingDealId: wonDeal._id.toString(),
        projectManagerId: adminEmployeeId.toString(),
      });

    expect(res.status).toBe(201);
    const project = res.body.data.project;
    expect(String(project.clientId)).toBe(clientA._id.toString());
    expect(project.clientName).toBe('Proxy Website Client');
    expect(String(project.originatingDealId)).toBe(wonDeal._id.toString());
    expect(project.budgetPaise).toBe(5000000);
    expect(String(project.projectManagerId)).toBe(adminEmployeeId.toString());
  });

  it('2. rejects a duplicate project for the same originating opportunity', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Cookie', superAdminCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        ...validPayload,
        projectCode: 'PRJ-LINK-002',
        clientId: clientA._id.toString(),
        clientName: 'Proxy Website Client',
        originatingDealId: wonDeal._id.toString(),
        projectManagerId: adminEmployeeId.toString(),
      });

    expect(res.status).toBe(409);
  });

  it('3. rejects an invalid / unauthorized client reference', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Cookie', superAdminCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        ...validPayload,
        projectCode: 'PRJ-LINK-003',
        clientId: new Types.ObjectId().toString(),
        clientName: 'Ghost Client',
        projectManagerId: adminEmployeeId.toString(),
      });

    expect(res.status).toBe(400);
  });

  it('4. rejects an unknown client name instead of fabricating a client', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Cookie', superAdminCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        ...validPayload,
        projectCode: 'PRJ-LINK-004',
        clientName: 'Nexora Tech Pvt. Ltd. (nonexistent)',
        projectManagerId: adminEmployeeId.toString(),
      });

    expect(res.status).toBe(400);
  });

  it('5. rejects an opportunity that belongs to a different client', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Cookie', superAdminCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        ...validPayload,
        projectCode: 'PRJ-LINK-005',
        clientId: clientA._id.toString(),
        clientName: 'Proxy Website Client',
        originatingDealId: otherClientDeal._id.toString(),
        projectManagerId: adminEmployeeId.toString(),
      });

    expect(res.status).toBe(400);
  });

  it('6. resolves a real client by exact company name when only clientName is sent', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Cookie', superAdminCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        ...validPayload,
        projectCode: 'PRJ-LINK-006',
        title: 'Other Corp engagement',
        clientName: 'Other Corp Ltd',
        originatingDealId: otherClientDeal._id.toString(),
        budgetPaise: 9000000,
        projectManagerId: adminEmployeeId.toString(),
      });

    expect(res.status).toBe(201);
    const project = res.body.data.project;
    expect(String(project.clientId)).toBe(clientB._id.toString());
    expect(project.clientName).toBe('Other Corp Ltd');
  });

  it('7. Client Details returns the linked project (bidirectional display)', async () => {
    const res = await request(app)
      .get(`/api/v1/clients/${clientA._id}`)
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    const linked = res.body.data.client.linkedProjects || res.body.data.linkedProjects;
    const titles = (linked || []).map((p: any) => p.title);
    expect(titles).toContain('Proxy Website implementation');
  });

  it('8. Deal Details returns the linked project', async () => {
    const res = await request(app)
      .get(`/api/v1/deals/${wonDeal._id}`)
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    const deal = res.body.data.deal;
    expect(deal.linkedProject).toBeTruthy();
    expect(deal.linkedProject.projectCode).toBe('PRJ-LINK-001');
    expect(String(deal.clientId)).toBe(clientA._id.toString());
  });
});

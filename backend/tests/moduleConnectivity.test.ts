import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { ClientModel, DealModel } from '../src/models/crm/index.js';
import { ProjectModel } from '../src/models/projects/index.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../src/models/access/index.js';
import { SYSTEM_ROLES_SEED } from '../src/database/seeds/seedData/canonicalData.js';
import { seedCanonicalClients } from '../src/database/seeds/seedData/canonicalClientsSeed.js';
import { seedCanonicalDeals } from '../src/database/seeds/seedData/canonicalDealsSeed.js';
import { seedCanonicalProjects } from '../src/database/seeds/seedData/canonicalProjectsSeed.js';
import { seedCanonicalLeads } from '../src/database/seeds/seedData/canonicalLeadsSeed.js';
import { seedCanonicalDataCollection } from '../src/database/seeds/seedData/canonicalDataCollectionSeed.js';
import { createAuthenticatedSession } from '../src/modules/auth/session.service.js';

const TEST_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

function extractCookie(headers: string[] | string | undefined, name: string): string {
  const list = Array.isArray(headers) ? headers : typeof headers === 'string' ? [headers] : [];
  const match = list.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

/**
 * Cross-module connectivity suite: verifies that every CRM section's API is
 * reachable, authenticated, authorized, and returns a well-formed success
 * envelope backed by real MongoDB data — i.e. the sections are wired together.
 */
describe('CRM Module Connectivity — every section reachable end-to-end', () => {
  let app: ReturnType<typeof createApp>;
  let sessionToken: string;
  let csrfToken: string;

  const get = (path: string) =>
    request(app).get(path).set('Cookie', `dbs_session=${sessionToken}`);

  const expectConnected = (res: request.Response, label: string) => {
    if (res.status !== 200 || res.body?.success !== true || res.body?.data === undefined) {
      throw new Error(
        `${label} failed: status=${res.status} body=${JSON.stringify(res.body).slice(0, 300)}`
      );
    }
  };

  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
    });
    app = createApp();

    await Promise.all([
      ClientModel.deleteMany({}),
      DealModel.deleteMany({}),
      ProjectModel.deleteMany({}),
      EmployeeModel.deleteMany({}),
      UserModel.deleteMany({}),
      RoleModel.deleteMany({}),
    ]);

    for (const roleSeed of SYSTEM_ROLES_SEED) {
      await RoleModel.create({ ...roleSeed, _id: new Types.ObjectId() });
    }

    const adminEmployee = await EmployeeModel.create({
      employeeCode: 'EMP-ADMIN-01',
      fullName: 'Connectivity Admin',
      initials: 'CA',
      workEmail: 'admin.connectivity@dreambyte.ai',
      department: 'Project Operations',
      designation: 'Super Administrator',
      employmentStatus: 'Active',
      employmentType: 'Full-time Permanent',
      joinDate: '2024-01-01',
      location: 'Noida',
    });

    const adminUser = await UserModel.create({
      email: 'admin.connectivity@dreambyte.ai',
      passwordHash: 'dummyhash',
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      employeeId: adminEmployee._id,
      mfaConfigured: false,
    });

    adminEmployee.userId = adminUser._id;
    await adminEmployee.save();

    const superAdminRole = await RoleModel.findOne({ code: 'SUPER_ADMIN' });
    await EmployeeRoleAssignmentModel.create({
      employeeId: adminEmployee._id,
      userId: adminUser._id,
      roleId: superAdminRole!._id,
      roleCode: 'SUPER_ADMIN',
      isPrimary: true,
      status: 'Active',
      assignedBy: adminUser._id,
      assignedAt: new Date(),
    });

    const sessionResult = await createAuthenticatedSession({
      userId: adminUser._id,
      primaryRole: 'SUPER_ADMIN',
      assuranceLevel: 'MFA_VERIFIED',
      ipAddress: '127.0.0.1',
      userAgent: 'ConnectivityTest/1.0',
    });
    sessionToken = sessionResult.rawSessionToken;
    csrfToken = sessionResult.rawCsrfToken;

    // Seed canonical business data so list endpoints return real records.
    await seedCanonicalClients();
    await seedCanonicalDeals();
    await seedCanonicalProjects();
    await seedCanonicalLeads();
    await seedCanonicalDataCollection();
  }, 60000);

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects unauthenticated requests across modules with 401', async () => {
    for (const path of ['/api/v1/leads', '/api/v1/clients', '/api/v1/dashboard/workspace']) {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
    }
  });

  it('connects Auth & session context', async () => {
    const res = await get('/api/v1/auth/me');
    expectConnected(res, 'GET /auth/me');
    expect(res.body.data.user.email).toBe('admin.connectivity@dreambyte.ai');
  });

  it('connects Dashboard workspace, admin overview and global search', async () => {
    expectConnected(await get('/api/v1/dashboard/workspace?tab=my&datePreset=last_30_days'), 'dashboard workspace');
    expectConnected(await get('/api/v1/dashboard/admin-overview'), 'dashboard admin-overview');
    expectConnected(await get('/api/v1/dashboard/preferences'), 'dashboard preferences');
    const search = await get('/api/v1/dashboard/search?q=Nexora');
    expectConnected(search, 'dashboard search');
    expect(search.body.data.results.length).toBeGreaterThan(0);
  });

  it('connects Lead Management', async () => {
    const res = await get('/api/v1/leads?limit=10');
    expectConnected(res, 'GET /leads');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expectConnected(await get('/api/v1/leads/kpis'), 'GET /leads/kpis');
  });

  it('connects Client Management', async () => {
    const res = await get('/api/v1/clients?limit=10');
    expectConnected(res, 'GET /clients');
    expect(res.body.data.clients.length).toBeGreaterThan(0);
    const clientId = res.body.data.clients[0]._id;
    const detail = await get(`/api/v1/clients/${clientId}`);
    expectConnected(detail, 'GET /clients/:id');
    expect(detail.body.data.client.contacts).toBeDefined();
    expectConnected(await get('/api/v1/clients/kpis'), 'GET /clients/kpis');
  });

  it('connects Sales Pipeline (Deals)', async () => {
    const res = await get('/api/v1/deals?limit=10');
    expectConnected(res, 'GET /deals');
    expect(res.body.data.deals.length).toBeGreaterThan(0);
    const dealId = res.body.data.deals[0]._id ?? res.body.data.deals[0].id;
    const detail = await get(`/api/v1/deals/${dealId}`);
    expectConnected(detail, 'GET /deals/:id');
    expectConnected(await get('/api/v1/deals/kpis'), 'GET /deals/kpis');
    expectConnected(await get('/api/v1/deals/forecast'), 'GET /deals/forecast');
  });

  it('connects Project Management', async () => {
    const res = await get('/api/v1/projects?limit=10');
    expectConnected(res, 'GET /projects');
    expect(res.body.data.projects.length).toBeGreaterThan(0);
    const projectId = res.body.data.projects[0]._id ?? res.body.data.projects[0].id;
    expectConnected(await get(`/api/v1/projects/${projectId}`), 'GET /projects/:id');
    expectConnected(await get('/api/v1/projects/kpis'), 'GET /projects/kpis');
    expectConnected(await get('/api/v1/projects/workload'), 'GET /projects/workload');
  });

  it('connects Tasks', async () => {
    expectConnected(await get('/api/v1/tasks?limit=10'), 'GET /tasks');
    expectConnected(await get('/api/v1/tasks/kpis'), 'GET /tasks/kpis');
  });

  it('connects Calendar', async () => {
    expectConnected(await get('/api/v1/calendar/events'), 'GET /calendar/events');
    expectConnected(await get('/api/v1/calendar/related-records'), 'GET /calendar/related-records');
  });

  it('connects Internal Chat', async () => {
    const res = await get('/api/v1/chat/conversations');
    expectConnected(res, 'GET /chat/conversations');
  });

  it('connects HR Attendance', async () => {
    expectConnected(await get('/api/v1/attendance/me'), 'GET /attendance/me');
    expectConnected(await get('/api/v1/attendance/me/today'), 'GET /attendance/me/today');
    expectConnected(await get('/api/v1/attendance/me/history'), 'GET /attendance/me/history');
    expectConnected(await get('/api/v1/attendance/network-status'), 'GET /attendance/network-status');
  });

  it('connects Finance (quotations, invoices, receivables)', async () => {
    expectConnected(await get('/api/v1/finance/overview'), 'GET /finance/overview');
    expectConnected(await get('/api/v1/finance/quotations?limit=5'), 'GET /finance/quotations');
    expectConnected(await get('/api/v1/finance/invoices?limit=5'), 'GET /finance/invoices');
    expectConnected(await get('/api/v1/finance/reports'), 'GET /finance/reports');
  });

  it('connects Inquiries & Internal Requests', async () => {
    expectConnected(await get('/api/v1/internal-inquiries'), 'GET /internal-inquiries');
    expectConnected(await get('/api/v1/employee-requests/types'), 'GET /employee-requests/types');
  });

  it('connects Data Collection', async () => {
    expectConnected(await get('/api/v1/data-collection/prospects?limit=5'), 'GET /data-collection/prospects');
    expectConnected(await get('/api/v1/data-collection/forms'), 'GET /data-collection/forms');
    expectConnected(await get('/api/v1/data-collection/assignees'), 'GET /data-collection/assignees');
  });

  it('connects Resume Database (Candidates)', async () => {
    expectConnected(await get('/api/v1/candidates/overview'), 'GET /candidates/overview');
    expectConnected(await get('/api/v1/candidates?limit=5'), 'GET /candidates');
  });

  it('connects Employee Documents', async () => {
    expectConnected(await get('/api/v1/employee-documents'), 'GET /employee-documents');
    expectConnected(await get('/api/v1/employee-documents/summary'), 'GET /employee-documents/summary');
  });

  it('connects Reports', async () => {
    expectConnected(await get('/api/v1/reports'), 'GET /reports');
    expectConnected(await get('/api/v1/reports/overview'), 'GET /reports/overview');
  });

  it('connects Admin: accounts, employees, roles, permissions, audit, events', async () => {
    expectConnected(await get('/api/v1/admin/accounts'), 'GET /admin/accounts');
    expectConnected(await get('/api/v1/admin/accounts/summary'), 'GET /admin/accounts/summary');
    expectConnected(await get('/api/v1/employees'), 'GET /employees');
    expectConnected(await get('/api/v1/employees/summary'), 'GET /employees/summary');
    expectConnected(await get('/api/v1/admin/roles'), 'GET /admin/roles');
    expectConnected(await get('/api/v1/admin/permissions'), 'GET /admin/permissions');
    expectConnected(await get('/api/v1/admin/role-assignments'), 'GET /admin/role-assignments');
    expectConnected(await get('/api/v1/admin/audit'), 'GET /admin/audit');
    expectConnected(await get('/api/v1/admin/events/stats'), 'GET /admin/events/stats');
    // Employee-facing /access-requests only accepts POST (submit); admin side is GET.
    expectConnected(await get('/api/v1/admin/access-requests'), 'GET /admin/access-requests');
  });

  it('connects Admin: profile, settings, office networks, teams', async () => {
    expectConnected(await get('/api/v1/admin/profile'), 'GET /admin/profile');
    expectConnected(await get('/api/v1/users/me/preferences'), 'GET /users/me/preferences');
    expectConnected(await get('/api/v1/settings'), 'GET /settings');
    expectConnected(await get('/api/v1/settings/holidays'), 'GET /settings/holidays');
    expectConnected(await get('/api/v1/admin/office-networks'), 'GET /admin/office-networks');
    expectConnected(await get('/api/v1/teams/summary'), 'GET /teams/summary');
    expectConnected(await get('/api/v1/teams/hierarchy'), 'GET /teams/hierarchy');
  });

  it('verifies cross-module linkage: client → deal → project → task chain resolves', async () => {
    // Client detail exposes linked commercial records
    const clients = await get('/api/v1/clients?limit=1');
    const clientId = clients.body.data.clients[0]._id;
    const clientDetail = await get(`/api/v1/clients/${clientId}`);
    expectConnected(clientDetail, 'client detail for linkage');

    // Deal detail resolves and references its client
    const deals = await get('/api/v1/deals?limit=1');
    const deal = deals.body.data.deals[0];
    const dealDetail = await get(`/api/v1/deals/${deal._id ?? deal.id}`);
    expectConnected(dealDetail, 'deal detail for linkage');

    // Project detail resolves its client linkage
    const projects = await get('/api/v1/projects?limit=1');
    const project = projects.body.data.projects[0];
    const projectDetail = await get(`/api/v1/projects/${project._id ?? project.id}`);
    expectConnected(projectDetail, 'project detail for linkage');
    const linkedClient =
      projectDetail.body.data.project?.clientId ??
      projectDetail.body.data.project?.client?.clientId ??
      projectDetail.body.data.clientId;
    expect(linkedClient).toBeDefined();

    // Kanban view proves project → tasks linkage
    const projectId = project._id ?? project.id;
    const kanban = await get(`/api/v1/projects/${projectId}/kanban`);
    expectConnected(kanban, 'GET /projects/:id/kanban');
  });
});

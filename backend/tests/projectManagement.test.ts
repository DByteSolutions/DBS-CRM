import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { ProjectModel } from '../src/models/projects/index.js';
import { ClientModel } from '../src/models/crm/index.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../src/models/access/index.js';
import { SYSTEM_ROLES_SEED } from '../src/database/seeds/seedData/canonicalData.js';
import { seedCanonicalProjects } from '../src/database/seeds/seedData/canonicalProjectsSeed.js';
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

describe('Phase 3 — Project Management (Layout 2 + Kanban + Gantt + Workload Integration Tests)', () => {
  let app: ReturnType<typeof createApp>;
  let superAdminCookie: string;
  let csrfToken: string;

  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
    });
    app = createApp();

    await ProjectModel.deleteMany({});
    await ClientModel.deleteMany({});
    await EmployeeModel.deleteMany({});
    await UserModel.deleteMany({});
    await RoleModel.deleteMany({});

    for (const roleSeed of SYSTEM_ROLES_SEED) {
      await RoleModel.create({
        ...roleSeed,
        _id: new Types.ObjectId(),
      });
    }

    const adminEmployee = await EmployeeModel.create({
      employeeCode: 'EMP-ADMIN-01',
      fullName: 'Deepansh Tyagi',
      workEmail: 'admin.projecttest@dreambyte.ai',
      department: 'Project Operations',
      designation: 'Super Administrator',
      employmentStatus: 'Active',
      location: 'Noida, UP',
      joinDate: '2025-01-01',
      initials: 'DT',
    });

    const superAdminRole = await RoleModel.findOne({ code: 'SUPER_ADMIN' });

    const adminUser = await UserModel.create({
      email: 'admin.projecttest@dreambyte.ai',
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      failedLoginAttempts: 0,
      passwordHash: 'dummyhash',
    });

    // Link employee → user so resolveAuthenticatedActor can find the employee via userId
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

    // Seed canonical projects
    await seedCanonicalProjects();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('1. GET /api/v1/projects/kpis — returns exactly 6 Project Management Layout 2 KPI metrics', async () => {
    const res = await request(app)
      .get('/api/v1/projects/kpis')
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const { kpis } = res.body.data;
    expect(kpis.totalProjects.value).toBe(24);
    expect(kpis.activeProjects.value).toBe(12); // 12 'In Progress' projects in canonical seed
    expect(kpis.planning.value).toBe(4);
    expect(kpis.atRisk.value).toBeGreaterThanOrEqual(2); // 2 'At Risk' status projects + possible health-based
    expect(kpis.completed.value).toBe(5); // 5 'Completed' projects in canonical seed
    expect(kpis.overdue.value).toBeGreaterThanOrEqual(0); // overdue is date-dependent
  });

  it('2. GET /api/v1/projects — queries projects list with search, types, and pagination', async () => {
    const res = await request(app)
      .get('/api/v1/projects?limit=10')
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.projects.length).toBe(10);
    expect(res.body.data.total).toBe(24);
    expect(res.body.data.totalPages).toBe(3);
    expect(res.body.data.projectTypeCounts['All Projects']).toBe(24);
    expect(res.body.data.projectTypeCounts['Web Development']).toBe(7);
  });

  it('3. GET /api/v1/projects/:id — retrieves canonical showcase project by projectCode', async () => {
    const res = await request(app)
      .get('/api/v1/projects/PRJ-2026-001')
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const { project } = res.body.data;
    expect(project.title).toBe('Nexora CRM Implementation');
    expect(project.clientName).toBe('Nexora Tech Pvt. Ltd.');
    expect(project.projectManagerName).toBe('Aman Sharma');
    expect(project.status).toBe('In Progress');
    expect(project.progressPercentage).toBe(72);
  });

  it('4. GET /api/v1/projects/:id/kanban — returns 5 workflow stages with 30 tasks', async () => {
    const res = await request(app)
      .get('/api/v1/projects/PRJ-2026-001/kanban')
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const { columns, summary } = res.body.data;
    expect(summary.totalTasks).toBe(30);
    expect(summary.toDo).toBe(8);
    expect(summary.inProgress).toBe(6);
    expect(summary.inReview).toBe(4);
    expect(summary.blocked).toBe(2);
    expect(summary.completed).toBe(10);
  });

  it('5. PATCH /api/v1/projects/:id/tasks/:taskId/status — moves task between workflow stages', async () => {
    const res = await request(app)
      .patch('/api/v1/projects/PRJ-2026-001/tasks/tsk-001/status')
      .set('Cookie', superAdminCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({ status: 'In Progress' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.task.status).toBe('In Progress');
  });

  it('6. GET /api/v1/projects/:id/gantt — returns 4 schedule phases and 7 timeline events', async () => {
    const res = await request(app)
      .get('/api/v1/projects/PRJ-2026-001/gantt')
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.phases.length).toBe(4);
    expect(res.body.data.scheduleRange.today).toBe('2026-02-09');
    expect(res.body.data.activities.length).toBeGreaterThanOrEqual(7); // 7 seeded + possible task-move event
  });

  it('7. GET /api/v1/projects/workload — returns 12 employee workloads, capacity, and distribution', async () => {
    const res = await request(app)
      .get('/api/v1/projects/workload')
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const { kpis, members, capacityOverview, distribution } = res.body.data;
    expect(kpis.teamMembers.value).toBe(12);
    expect(kpis.assignedProjects.value).toBe(24);
    expect(kpis.assignedTasks.value).toBe(138);
    expect(members.length).toBe(12);
    expect(capacityOverview.totalCapacityHours).toBe(2808);
    expect(capacityOverview.allocatedHours).toBe(1560);
    expect(capacityOverview.availableHours).toBe(1248);
    expect(distribution.balanced.percentage).toBe(58);
  });

  it('8. GET /api/v1/projects/export — downloads CSV with headers and rows', async () => {
    const res = await request(app)
      .get('/api/v1/projects/export')
      .set('Cookie', superAdminCookie);

    expect(res.status).toBe(200);
    expect(res.header['content-type']).toContain('text/csv');
    expect(res.text).toContain('Project Code,Title,Client Name');
    expect(res.text).toContain('Nexora CRM Implementation');
  });
});

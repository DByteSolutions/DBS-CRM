import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { UserModel, EmployeeModel } from '../src/models/identity/index.js';
import {
  AuditLogModel,
  EmployeeRoleAssignmentModel,
  RoleModel,
  SessionModel,
} from '../src/models/access/index.js';
import { hashPassword } from '../src/modules/auth/password.service.js';
import {
  encryptTotpSecret,
  generateTotpCodeForStep,
  generateTotpSecretBase32,
} from '../src/modules/auth/mfa.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';
const STRONG_PASS = 'DreamByte#Roles39!';

function extractCookie(headers: string[], name: string): string {
  const match = headers.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

describe('Phase 3 — Step 3.9: Roles & Permissions Backend, Assignments & Live Revocation', () => {
  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
    await Promise.all([
      UserModel.init(),
      EmployeeModel.init(),
      RoleModel.init(),
      EmployeeRoleAssignmentModel.init(),
      SessionModel.init(),
      AuditLogModel.init(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({ roleCode: /^(TEST_39_|CUSTOM_)/ }),
      UserModel.deleteMany({ email: /step39-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T39-/ }),
      RoleModel.deleteMany({ code: /^(TEST_39_|CUSTOM_)/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t39-/ }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({ roleCode: /^(TEST_39_|CUSTOM_)/ }),
      UserModel.deleteMany({ email: /step39-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T39-/ }),
      RoleModel.deleteMany({ code: /^(TEST_39_|CUSTOM_)/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t39-/ }),
    ]);
    await disconnectDatabase();
  });

  async function seedActorAndLogin(
    app: ReturnType<typeof createApp>,
    opts: {
      primaryRole: 'SUPER_ADMIN' | 'HR' | 'EMPLOYEE';
      email: string;
      empCode: string;
      permissions: Record<string, { actions: string[]; scope: string }>;
      sensitiveGrants: string[];
      totpEnabled?: boolean;
    }
  ) {
    const passwordHash = await hashPassword(STRONG_PASS);
    const role = await RoleModel.create({
      code: `TEST_39_${opts.empCode}`,
      name: `Test Role ${opts.empCode}`,
      description: 'Step 3.9 test role',
      type: 'Custom',
      isSystem: false,
      isProtected: false,
      status: 'Active',
      permissions: new Map(Object.entries(opts.permissions)),
      sensitiveGrants: opts.sensitiveGrants,
    });

    const needsMfa = opts.primaryRole === 'SUPER_ADMIN' || opts.primaryRole === 'HR';
    const mfaSecret = needsMfa ? generateTotpSecretBase32() : null;
    const user = await UserModel.create({
      email: opts.email,
      passwordHash,
      primaryRole: opts.primaryRole,
      status: 'ACTIVE',
      isEmailVerified: true,
      totpEnabled: Boolean(opts.totpEnabled ?? needsMfa),
      ...(mfaSecret ? { totpSecretEncrypted: encryptTotpSecret(mfaSecret) } : {}),
    });

    const emp = await EmployeeModel.create({
      employeeCode: opts.empCode,
      userId: user._id,
      fullName: `Tester ${opts.empCode}`,
      workEmail: opts.email,
      department: 'Development',
      designation: 'Tester',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-01-01',
      initials: 'TT',
    });

    const assignment = await EmployeeRoleAssignmentModel.create({
      employeeId: emp._id,
      userId: user._id,
      roleId: role._id,
      roleCode: role.code,
      isPrimary: true,
      status: 'Active',
    });

    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    const csrfInit = csrfRes.body.data.csrfToken as string;
    const totpCode = mfaSecret
      ? generateTotpCodeForStep(mfaSecret, Math.floor(Date.now() / 1000 / 30))
      : undefined;
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${csrfInit}`)
      .set('X-CSRF-Token', csrfInit)
      .send({
        email: opts.email,
        password: STRONG_PASS,
        ...(totpCode ? { totpCode } : {}),
      });

    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const sessionToken = extractCookie(cookies, 'dbs_session');
    const csrfToken = extractCookie(cookies, 'dbs_csrf');

    return {
      user,
      emp,
      role,
      assignment,
      sessionToken,
      csrfToken,
      cookieHeader: `dbs_session=${sessionToken}; dbs_csrf=${csrfToken}`,
    };
  }

  it('1–10. Custom role lifecycle: create, edit, duplicate, disable, reject unknown permissions & protect system roles', async () => {
    const app = createApp();
    const admin = await seedActorAndLogin(app, {
      primaryRole: 'SUPER_ADMIN',
      email: 'step39-admin1@dreambyte.in',
      empCode: 'EMP-T39-ADM1',
      permissions: {
        permissions: { actions: ['view', 'create', 'edit', 'assign', 'manage'], scope: 'all' },
      },
      sensitiveGrants: ['admin:manage_roles', 'admin:assign_roles', 'admin:view_history'],
    });

    // Registry endpoint
    const regRes = await request(app)
      .get('/api/v1/admin/permissions')
      .set('Cookie', admin.cookieHeader);
    expect(regRes.status).toBe(200);
    expect(regRes.body.data.modules).toHaveLength(24);

    const summaryRes = await request(app)
      .get('/api/v1/admin/roles/summary')
      .set('Cookie', admin.cookieHeader);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totalRoles).toBeGreaterThan(0);
    expect(summaryRes.body.data.assignedUsers).toBeGreaterThan(0);
    expect(summaryRes.body.data.systemRoles).toBeGreaterThanOrEqual(0);
    expect(summaryRes.body.data.customRoles).toBeGreaterThan(0);

    // Reject unknown permission module
    const badPerm = await request(app)
      .post('/api/v1/admin/roles')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        code: 'TEST_39_BAD',
        name: 'Bad Role',
        description: 'Invalid permission module',
        permissions: { fake_module: { actions: ['view'], scope: 'own' } },
      });
    expect(badPerm.status).toBe(400);

    // Create custom role
    const createRes = await request(app)
      .post('/api/v1/admin/roles')
      .set('X-Request-Id', 'req-t39-create-role')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        code: 'TEST_39_QA_LEAD',
        name: 'QA Lead Custom',
        description: 'Quality Assurance Team Lead',
        permissions: {
          projects: { actions: ['view', 'approve'], scope: 'team' },
        },
        sensitiveGrants: [],
      });
    expect(createRes.status).toBe(201);
    const customRoleId = createRes.body.data.role.id as string;

    // Duplicate role code rejected (409)
    const dupCode = await request(app)
      .post('/api/v1/admin/roles')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        code: 'TEST_39_QA_LEAD',
        name: 'Duplicate Code',
        description: 'Should fail',
      });
    expect(dupCode.status).toBe(409);

    // Edit custom role
    const editRes = await request(app)
      .patch(`/api/v1/admin/roles/${customRoleId}`)
      .set('X-Request-Id', 'req-t39-edit-role')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        description: 'Updated QA Lead permissions',
        permissions: {
          projects: { actions: ['view', 'approve', 'edit'], scope: 'team' },
        },
        reason: 'Expand QA edit rights',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.role.permissions.projects.actions).toContain('edit');

    // Duplicate role
    const dupRes = await request(app)
      .post(`/api/v1/admin/roles/${customRoleId}/duplicate`)
      .set('X-Request-Id', 'req-t39-dup-role')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'QA Lead Copy', code: 'TEST_39_QA_COPY' });
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.role.type).toBe('Custom');

    // Disable custom role
    const disableRes = await request(app)
      .patch(`/api/v1/admin/roles/${customRoleId}/status`)
      .set('X-Request-Id', 'req-t39-disable-role')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'Inactive', reason: 'Temporary pause' });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.data.role.status).toBe('Inactive');

    // Protected system role cannot be modified or disabled
    const sysRole = await RoleModel.create({
      code: 'TEST_39_SYS_PROT',
      name: 'Protected System Role',
      description: 'Protected',
      type: 'System',
      isSystem: true,
      isProtected: true,
      status: 'Active',
      permissions: new Map(),
      sensitiveGrants: [],
    });
    const sysEdit = await request(app)
      .patch(`/api/v1/admin/roles/${sysRole._id.toHexString()}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'Hacked System Role' });
    expect(sysEdit.status).toBe(403);

    // Role history recorded
    const histRes = await request(app)
      .get(`/api/v1/admin/roles/${customRoleId}/history`)
      .set('Cookie', admin.cookieHeader);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.history.length).toBeGreaterThanOrEqual(3);
  });

  it('11–17 & 37–38. Role assignment, immediate permission revocation on active session, and account/employee separation', async () => {
    const app = createApp();
    const admin = await seedActorAndLogin(app, {
      primaryRole: 'SUPER_ADMIN',
      email: 'step39-admin2@dreambyte.in',
      empCode: 'EMP-T39-ADM2',
      permissions: {
        super_admin: { actions: ['view'], scope: 'all' },
        permissions: { actions: ['view', 'create', 'edit', 'assign', 'manage'], scope: 'all' },
      },
      sensitiveGrants: ['admin:view_dashboard', 'admin:manage_roles', 'admin:assign_roles'],
    });

    // Target user starts with dashboard-only role
    const target = await seedActorAndLogin(app, {
      primaryRole: 'EMPLOYEE',
      email: 'step39-emp1@dreambyte.in',
      empCode: 'EMP-T39-EMP1',
      permissions: { dashboard: { actions: ['view'], scope: 'own' } },
      sensitiveGrants: [],
    });

    // Extra role granting teams:view
    const teamsRole = await RoleModel.create({
      code: 'TEST_39_TEAM_VIEW',
      name: 'Team Viewer',
      description: 'Can view teams',
      type: 'Custom',
      isSystem: false,
      isProtected: false,
      status: 'Active',
      permissions: new Map([['teams', { actions: ['view'], scope: 'team' }]]),
      sensitiveGrants: [],
    });

    // Initially target cannot access /api/v1/employees
    const beforeAssign = await request(app)
      .get('/api/v1/employees')
      .set('Cookie', target.cookieHeader);
    expect(beforeAssign.status).toBe(403);

    // Assign teamsRole to target employee
    const assignRes = await request(app)
      .post('/api/v1/admin/role-assignments')
      .set('X-Request-Id', 'req-t39-assign')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        employeeId: target.emp._id.toHexString(),
        roleId: teamsRole._id.toHexString(),
      });
    expect(assignRes.status).toBe(201);
    const assignmentId = assignRes.body.data.assignment.id as string;

    // Duplicate assignment rejected (409)
    const dupAssign = await request(app)
      .post('/api/v1/admin/role-assignments')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        employeeId: target.emp._id.toHexString(),
        roleId: teamsRole._id.toHexString(),
      });
    expect(dupAssign.status).toBe(409);

    // Existing active session immediately gains access without re-login
    const afterAssign = await request(app)
      .get('/api/v1/employees')
      .set('Cookie', target.cookieHeader);
    expect(afterAssign.status).toBe(200);

    // Effective permissions endpoint reflects both roles
    const effRes = await request(app)
      .get(`/api/v1/admin/accounts/${target.user._id.toHexString()}/effective-permissions`)
      .set('Cookie', admin.cookieHeader);
    expect(effRes.status).toBe(200);
    expect(effRes.body.data.effectiveGrants.modules.teams).toBeDefined();

    // Revoke assignment -> existing active session IMMEDIATELY loses access (403)
    const revokeRes = await request(app)
      .delete(`/api/v1/admin/role-assignments/${assignmentId}`)
      .set('X-Request-Id', 'req-t39-revoke')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(revokeRes.status).toBe(200);

    const afterRevoke = await request(app)
      .get('/api/v1/employees')
      .set('Cookie', target.cookieHeader);
    expect(afterRevoke.status).toBe(403);

    // Employee without login account can still be assigned a role without auto-creating a User
    const noAccountEmp = await EmployeeModel.create({
      employeeCode: 'EMP-T39-NOACC',
      fullName: 'No Login Staff',
      workEmail: 'step39-noacc@dreambyte.in',
      department: 'Development',
      designation: 'Intern',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-02-01',
      initials: 'NL',
    });
    const noAccAssign = await request(app)
      .post('/api/v1/admin/role-assignments')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        employeeId: noAccountEmp._id.toHexString(),
        roleId: teamsRole._id.toHexString(),
      });
    expect(noAccAssign.status).toBe(201);
    expect(noAccAssign.body.data.assignment.hasAccount).toBe(false);
    expect(await UserModel.countDocuments({ email: 'step39-noacc@dreambyte.in' })).toBe(0);
  });

  it('30 & 36. Prevents privilege escalation and self-role-assignment', async () => {
    const app = createApp();
    // HR manager has permissions:create/assign but NOT finance or SUPER_ADMIN
    const hrActor = await seedActorAndLogin(app, {
      primaryRole: 'HR',
      email: 'step39-hr@dreambyte.in',
      empCode: 'EMP-T39-HR1',
      permissions: {
        permissions: { actions: ['view', 'create', 'assign'], scope: 'all' },
      },
      sensitiveGrants: ['admin:manage_roles', 'admin:assign_roles'],
    });

    // HR attempts to create a role granting finance:void_invoice -> blocked (403)
    const escalateRole = await request(app)
      .post('/api/v1/admin/roles')
      .set('X-Request-Id', 'req-t39-esc1')
      .set('Cookie', hrActor.cookieHeader)
      .set('X-CSRF-Token', hrActor.csrfToken)
      .send({
        code: 'TEST_39_ESCALATE',
        name: 'Escalated Finance Role',
        description: 'Should be blocked',
        permissions: { invoices: { actions: ['view', 'delete'], scope: 'all' } },
        sensitiveGrants: ['finance:void_invoice'],
      });
    expect(escalateRole.status).toBe(403);

    // HR attempts self-assignment -> blocked (403)
    const selfAssign = await request(app)
      .post('/api/v1/admin/role-assignments')
      .set('X-Request-Id', 'req-t39-self')
      .set('Cookie', hrActor.cookieHeader)
      .set('X-CSRF-Token', hrActor.csrfToken)
      .send({
        employeeId: hrActor.emp._id.toHexString(),
        roleId: hrActor.role._id.toHexString(),
      });
    expect(selfAssign.status).toBe(403);
  });

  it('34. Enforces MFA fail-closed for role management mutations when totpEnabled is true', async () => {
    const app = createApp();
    const admin = await seedActorAndLogin(app, {
      primaryRole: 'SUPER_ADMIN',
      email: 'step39-mfa@dreambyte.in',
      empCode: 'EMP-T39-MFA',
      permissions: {
        permissions: { actions: ['view', 'create'], scope: 'all' },
      },
      sensitiveGrants: ['admin:manage_roles'],
    });

    await SessionModel.updateMany(
      { userId: admin.user._id },
      { $set: { assuranceLevel: 'PASSWORD' } }
    );

    const blocked = await request(app)
      .post('/api/v1/admin/roles')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        code: 'TEST_39_MFA_BLOCKED',
        name: 'MFA Blocked Role',
        description: 'Should require MFA',
      });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('MFA_REQUIRED');
  });
});

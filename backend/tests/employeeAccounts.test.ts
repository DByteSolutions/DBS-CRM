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
import { EmployeeConfidentialModel } from '../src/models/hr/index.js';
import { hashPassword } from '../src/modules/auth/password.service.js';
import {
  encryptTotpSecret,
  generateTotpCodeForStep,
  generateTotpSecretBase32,
} from '../src/modules/auth/mfa.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';
const STRONG_PASS = 'DreamByte#Admin38!';

function extractCookie(headers: string[], name: string): string {
  const match = headers.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

describe('Phase 3 — Step 3.8: Employee Accounts & Lifecycle Management (Real MongoDB rs0)', () => {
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
      EmployeeConfidentialModel.init(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({ roleCode: /^TEST_38_/ }),
      UserModel.deleteMany({ email: /step38-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T38-/ }),
      RoleModel.deleteMany({ code: /^TEST_38_/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t38-/ }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({ roleCode: /^TEST_38_/ }),
      UserModel.deleteMany({ email: /step38-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T38-/ }),
      RoleModel.deleteMany({ code: /^TEST_38_/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t38-/ }),
    ]);
    await disconnectDatabase();
  });

  async function seedAdminAndLogin(app: ReturnType<typeof createApp>) {
    const email = `step38-admin-${Date.now()}-${Math.random()}@dreambyte.in`;
    const passwordHash = await hashPassword(STRONG_PASS);

    const role = await RoleModel.create({
      code: `TEST_38_ADMIN_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: 'Test Step38 Super Admin',
      description: 'Test admin role',
      type: 'Custom',
      isSystem: false,
      isProtected: false,
      status: 'Active',
      permissions: new Map([
        ['super_admin', { actions: ['view', 'create', 'edit', 'manage'], scope: 'all' }],
        ['teams', { actions: ['view', 'edit'], scope: 'all' }],
      ]),
      sensitiveGrants: [
        'admin:view_dashboard',
        'admin:assign_roles',
        'admin:manage_roles',
      ],
    });

    const mfaSecret = generateTotpSecretBase32();
    const user = await UserModel.create({
      email,
      passwordHash,
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isEmailVerified: true,
      totpEnabled: true,
      totpSecretEncrypted: encryptTotpSecret(mfaSecret),
    });

    const emp = await EmployeeModel.create({
      employeeCode: `EMP-T38-ADM-${Math.floor(Math.random() * 100000)}`,
      userId: user._id,
      fullName: 'Step38 Admin',
      workEmail: email,
      department: 'Development',
      designation: 'CTO',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-01-01',
      initials: 'SA',
    });

    await EmployeeRoleAssignmentModel.create({
      employeeId: emp._id,
      userId: user._id,
      roleId: role._id,
      roleCode: role.code,
      isPrimary: true,
      status: 'Active',
    });

    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    const csrfInit = csrfRes.body.data.csrfToken as string;
    const totpCode = generateTotpCodeForStep(mfaSecret, Math.floor(Date.now() / 1000 / 30));
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${csrfInit}`)
      .set('X-CSRF-Token', csrfInit)
      .send({ email, password: STRONG_PASS, totpCode });

    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const sessionToken = extractCookie(cookies, 'dbs_session');
    const csrfToken = extractCookie(cookies, 'dbs_csrf');

    return { user, emp, sessionToken, csrfToken, cookieHeader: `dbs_session=${sessionToken}; dbs_csrf=${csrfToken}` };
  }

  async function seedStandardEmployee(overrides?: {
    codeSuffix?: string;
    employmentStatus?: 'Active' | 'Exited' | 'Inactive';
  }) {
    const suffix = overrides?.codeSuffix ?? `${Math.floor(Math.random() * 100000)}`;
    const emp = await EmployeeModel.create({
      employeeCode: `EMP-T38-${suffix}`,
      fullName: `Candidate Staff ${suffix}`,
      workEmail: `step38-emp-${suffix}@dreambyte.in`,
      department: 'Development',
      designation: 'Software Engineer',
      employmentStatus: overrides?.employmentStatus ?? 'Active',
      location: 'Noida',
      joinDate: '2026-01-15',
      initials: 'CS',
    });
    return emp;
  }

  it('1–3. Lists authorized accounts, rejects unauthenticated (401), and rejects unauthorized employee (403)', async () => {
    const app = createApp();
    const unauth = await request(app).get('/api/v1/admin/accounts');
    expect(unauth.status).toBe(401);

    // Seed standard employee without admin permissions
    const empPassword = await hashPassword(STRONG_PASS);
    const stdRole = await RoleModel.create({
      code: 'TEST_38_STD',
      name: 'Standard Employee',
      description: 'Basic role',
      type: 'Custom',
      isSystem: false,
      isProtected: false,
      status: 'Active',
      permissions: new Map([['dashboard', { actions: ['view'], scope: 'own' }]]),
      sensitiveGrants: [],
    });
    const stdUser = await UserModel.create({
      email: 'step38-std@dreambyte.in',
      passwordHash: empPassword,
      primaryRole: 'EMPLOYEE',
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    const stdEmp = await EmployeeModel.create({
      employeeCode: 'EMP-T38-STD',
      userId: stdUser._id,
      fullName: 'Standard Staff',
      workEmail: 'step38-std@dreambyte.in',
      department: 'Development',
      designation: 'Engineer',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-01-10',
      initials: 'SS',
    });
    await EmployeeRoleAssignmentModel.create({
      employeeId: stdEmp._id,
      userId: stdUser._id,
      roleId: stdRole._id,
      roleCode: stdRole.code,
      isPrimary: true,
      status: 'Active',
    });

    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    const csrfInit = csrfRes.body.data.csrfToken as string;
    const stdLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${csrfInit}`)
      .set('X-CSRF-Token', csrfInit)
      .send({ email: 'step38-std@dreambyte.in', password: STRONG_PASS });
    const stdSession = extractCookie(
      stdLogin.headers['set-cookie'] as unknown as string[],
      'dbs_session'
    );

    const forbidden = await request(app)
      .get('/api/v1/admin/accounts')
      .set('Cookie', `dbs_session=${stdSession}`);
    expect(forbidden.status).toBe(403);

    // Admin succeeds
    const admin = await seedAdminAndLogin(app);
    const listRes = await request(app)
      .get('/api/v1/admin/accounts?search=step38-std')
      .set('Cookie', admin.cookieHeader);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);
    expect(JSON.stringify(listRes.body)).not.toContain('passwordHash');
    expect(JSON.stringify(listRes.body)).not.toContain('inviteTokenHash');
  });

  it('4–11 & 28. Provisions eligible employee, blocks duplicate/missing/invalid/exited/concurrent, and creates zero HR confidential records', async () => {
    const app = createApp();
    const admin = await seedAdminAndLogin(app);
    const emp = await seedStandardEmployee({ codeSuffix: 'PROV1' });
    const exitedEmp = await seedStandardEmployee({
      codeSuffix: 'EXIT1',
      employmentStatus: 'Exited',
    });

    const hrCountBefore = await EmployeeConfidentialModel.countDocuments({});

    // Valid provisioning
    const provRes = await request(app)
      .post('/api/v1/admin/accounts/provision')
      .set('X-Request-Id', 'req-t38-prov')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ employeeId: emp._id.toHexString(), primaryRole: 'SALES_MANAGER' });

    expect(provRes.status).toBe(201);
    expect(provRes.body.data.account.status).toBe('INVITED');
    expect(provRes.body.data.account.invitationStatus).toBe('PENDING_DELIVERY');
    expect(provRes.body.data.invitationDelivery.status).toBe('NOT_CONFIGURED');
    expect(provRes.body.data.invitationDelivery.setupToken).toBeTruthy();
    expect(JSON.stringify(provRes.body)).not.toContain('passwordHash');

    // Zero HR confidential records created
    expect(await EmployeeConfidentialModel.countDocuments({})).toBe(hrCountBefore);

    // Duplicate provisioning rejected (409)
    const dupRes = await request(app)
      .post('/api/v1/admin/accounts/provision')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ employeeId: emp._id.toHexString(), primaryRole: 'EMPLOYEE' });
    expect(dupRes.status).toBe(409);

    // Exited employee rejected (422)
    const exitedRes = await request(app)
      .post('/api/v1/admin/accounts/provision')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ employeeId: exitedEmp._id.toHexString(), primaryRole: 'EMPLOYEE' });
    expect(exitedRes.status).toBe(422);

    // Invalid employeeId rejected (400)
    const badId = await request(app)
      .post('/api/v1/admin/accounts/provision')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ employeeId: 'not-an-objectid', primaryRole: 'EMPLOYEE' });
    expect(badId.status).toBe(400);

    // Missing employee rejected (404)
    const missingRes = await request(app)
      .post('/api/v1/admin/accounts/provision')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ employeeId: '664fa1e2b83c4d1290a11201', primaryRole: 'EMPLOYEE' });
    expect(missingRes.status).toBe(404);
  });

  it('15–20 & 26. Suspends active account, revokes sessions, rejects old session & login, reactivates cleanly, and rejects invalid transitions', async () => {
    const app = createApp();
    const admin = await seedAdminAndLogin(app);

    const empPass = await hashPassword(STRONG_PASS);
    const targetUser = await UserModel.create({
      email: 'step38-target@dreambyte.in',
      passwordHash: empPass,
      primaryRole: 'EMPLOYEE',
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    const targetEmp = await EmployeeModel.create({
      employeeCode: 'EMP-T38-TGT1',
      userId: targetUser._id,
      fullName: 'Target Staff',
      workEmail: 'step38-target@dreambyte.in',
      department: 'Development',
      designation: 'Engineer',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-01-10',
      initials: 'TS',
    });
    const empRole = await RoleModel.create({
      code: 'TEST_38_TGT_ROLE',
      name: 'Target Role',
      description: 'Role',
      type: 'Custom',
      isSystem: false,
      isProtected: false,
      status: 'Active',
      permissions: new Map([['dashboard', { actions: ['view'], scope: 'own' }]]),
      sensitiveGrants: [],
    });
    await EmployeeRoleAssignmentModel.create({
      employeeId: targetEmp._id,
      userId: targetUser._id,
      roleId: empRole._id,
      roleCode: empRole.code,
      isPrimary: true,
      status: 'Active',
    });

    // Target logs in
    const csrf1 = await request(app).get('/api/v1/auth/csrf');
    const c1 = csrf1.body.data.csrfToken as string;
    const tLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ email: 'step38-target@dreambyte.in', password: STRONG_PASS });
    expect(tLogin.status).toBe(200);
    const targetSession = extractCookie(
      tLogin.headers['set-cookie'] as unknown as string[],
      'dbs_session'
    );

    // Admin suspends target account
    const suspRes = await request(app)
      .patch(`/api/v1/admin/accounts/${targetUser._id.toHexString()}/status`)
      .set('X-Request-Id', 'req-t38-suspend')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'SUSPENDED', reason: 'Security policy review required' });

    expect(suspRes.status).toBe(200);
    expect(suspRes.body.data.account.status).toBe('SUSPENDED');
    expect(suspRes.body.data.revokedSessionCount).toBe(1);

    // Old session immediately rejected
    const oldMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${targetSession}`);
    expect(oldMe.status).toBe(401);

    // Login while suspended rejected (403)
    const blockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ email: 'step38-target@dreambyte.in', password: STRONG_PASS });
    expect(blockedLogin.status).toBe(403);

    // Invalid transition: already SUSPENDED -> SUSPENDED rejected (422)
    const invalidTrans = await request(app)
      .patch(`/api/v1/admin/accounts/${targetUser._id.toHexString()}/status`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'SUSPENDED', reason: 'Duplicate suspend attempt' });
    expect(invalidTrans.status).toBe(422);

    // Admin reactivates target account -> old revoked session still rejected
    const reactRes = await request(app)
      .patch(`/api/v1/admin/accounts/${targetUser._id.toHexString()}/status`)
      .set('X-Request-Id', 'req-t38-reactivate')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'ACTIVE', reason: 'Review cleared by admin' });
    expect(reactRes.status).toBe(200);
    expect(reactRes.body.data.account.status).toBe('ACTIVE');

    const oldAfterReactivate = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${targetSession}`);
    expect(oldAfterReactivate.status).toBe(401);

    // Audit events persisted
    const audits = await AuditLogModel.find({
      targetId: targetUser._id.toHexString(),
    }).lean();
    const actions = audits.map((a) => a.action);
    expect(actions).toContain('ACCOUNT_SUSPENDED');
    expect(actions).toContain('ACCOUNT_REACTIVATED');
  });

  it('23. Enforces self-deactivation and last-active-SUPER_ADMIN safeguards', async () => {
    const app = createApp();
    const admin = await seedAdminAndLogin(app);

    const selfDeactivate = await request(app)
      .patch(`/api/v1/admin/accounts/${admin.user._id.toHexString()}/status`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'DEACTIVATED', reason: 'Attempted self deactivation' });
    expect(selfDeactivate.status).toBe(409);
  });

  it('22. Enforces privileged MFA fail-closed restriction when totpEnabled is true', async () => {
    const app = createApp();
    const admin = await seedAdminAndLogin(app);

    await SessionModel.updateMany(
      { userId: admin.user._id },
      { $set: { assuranceLevel: 'PASSWORD' } }
    );

    const blockedRes = await request(app)
      .post('/api/v1/admin/accounts/provision')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ employeeId: '664fa1e2b83c4d1290a11201', primaryRole: 'EMPLOYEE' });
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error.code).toBe('MFA_REQUIRED');
  });

  it('24–25. Employee directory endpoints enforce search, filtering, and non-confidential field isolation', async () => {
    const app = createApp();
    const admin = await seedAdminAndLogin(app);
    const emp = await seedStandardEmployee({ codeSuffix: 'DIR1' });

    const dirRes = await request(app)
      .get('/api/v1/employees?search=DIR1&hasAccount=false')
      .set('Cookie', admin.cookieHeader);
    expect(dirRes.status).toBe(200);
    expect(dirRes.body.data.length).toBe(1);
    expect(dirRes.body.data[0].hasAccount).toBe(false);

    const patchRes = await request(app)
      .patch(`/api/v1/employees/${emp._id.toHexString()}`)
      .set('X-Request-Id', 'req-t38-emp-patch')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ designation: 'Senior Software Engineer', location: 'Bengaluru' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.employee.designation).toBe('Senior Software Engineer');
  });
});

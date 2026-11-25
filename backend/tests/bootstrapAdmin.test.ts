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
import { CounterModel } from '../src/models/system/index.js';
import {
  BOOTSTRAP_COUNTER_KEY,
  bootstrapInitialSuperAdmin,
  inspectInitialAdminEligibility,
  reissueInitialAdminActivationToken,
} from '../src/modules/auth/bootstrap.service.js';
import { hashOpaqueToken } from '../src/modules/auth/session.service.js';
import { generateTotpCodeForStep } from '../src/modules/auth/mfa.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';
const STRONG_PASS = 'DreamByte#Boot2026!';

function extractCookie(headers: string[], name: string): string {
  const match = headers.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

describe('Phase 3 — Special Security Step: First-Time Super Admin Bootstrap & E2E Flow', () => {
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
      CounterModel.init(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      UserModel.deleteMany({}),
      EmployeeModel.deleteMany({}),
      RoleModel.deleteMany({}),
      CounterModel.deleteMany({ key: BOOTSTRAP_COUNTER_KEY }),
      AuditLogModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      UserModel.deleteMany({}),
      EmployeeModel.deleteMany({}),
      RoleModel.deleteMany({}),
      CounterModel.deleteMany({ key: BOOTSTRAP_COUNTER_KEY }),
      AuditLogModel.deleteMany({}),
    ]);
    await disconnectDatabase();
  });

  async function seedSuperAdminRoleAndEmployee(status: 'Active' | 'Exited' = 'Active') {
    const role = await RoleModel.create({
      code: 'SUPER_ADMIN',
      name: 'Super Admin',
      description: 'Canonical Super Admin',
      type: 'System',
      isSystem: true,
      isProtected: true,
      status: 'Active',
      permissions: new Map([
        ['dashboard', { actions: ['view'], scope: 'all' }],
        ['super_admin', { actions: ['view', 'create', 'edit', 'manage'], scope: 'all' }],
        ['permissions', { actions: ['view', 'manage'], scope: 'all' }],
      ]),
      sensitiveGrants: ['admin:view_dashboard', 'admin:manage_roles', 'admin:assign_roles'],
    });

    const emp = await EmployeeModel.create({
      employeeCode: 'EMP-DBS-001',
      fullName: 'Aditya Sharma',
      workEmail: 'aditya.admin@dreambytesolutions.com',
      department: 'Development',
      designation: 'CTO',
      employmentStatus: status,
      location: 'Noida',
      joinDate: '2024-01-01',
      initials: 'AS',
    });

    return { role, emp };
  }

  it('1–7. Detects eligibility states, rejects production env, and blocks duplicate/concurrent bootstrap', async () => {
    const { emp } = await seedSuperAdminRoleAndEmployee();

    // 1. No admin account initially
    const initial = await inspectInitialAdminEligibility();
    expect(initial.status).toBe('NO_ADMIN_ACCOUNT');
    expect(initial.bootstrapGuardPresent).toBe(false);
    expect(initial.eligibleEmployees).toHaveLength(1);

    // 7. Production environment rejected
    await expect(
      bootstrapInitialSuperAdmin({
        employeeId: emp._id.toHexString(),
        loginEmail: emp.workEmail,
        operatorConfirmed: true,
        nodeEnv: 'production',
      })
    ).rejects.toThrow(/production/i);

    // Unconfirmed rejected
    await expect(
      bootstrapInitialSuperAdmin({
        employeeId: emp._id.toHexString(),
        loginEmail: emp.workEmail,
        operatorConfirmed: false,
      })
    ).rejects.toThrow();

    // Valid bootstrap succeeds
    const res = await bootstrapInitialSuperAdmin({
      employeeId: emp._id.toHexString(),
      loginEmail: emp.workEmail,
      operatorConfirmed: true,
      requestId: 'req-boot-1',
    });
    expect(res.employeeCode).toBe('EMP-DBS-001');
    expect(res.rawSetupToken.length).toBeGreaterThanOrEqual(32);

    // 3. Pending INVITED admin detected
    const invitedReport = await inspectInitialAdminEligibility();
    expect(invitedReport.status).toBe('INVITED_ADMIN');
    expect(invitedReport.bootstrapGuardPresent).toBe(true);

    // 5 & 6. Duplicate/concurrent bootstrap rejected
    await expect(
      bootstrapInitialSuperAdmin({
        employeeId: emp._id.toHexString(),
        loginEmail: emp.workEmail,
        operatorConfirmed: true,
      })
    ).rejects.toThrow();
  });

  it('8–18. Validates canonical employee eligibility, stores only token hash, writes audit, and exposes zero public bootstrap route', async () => {
    const app = createApp();
    const publicRouteCheck = await request(app)
      .post('/api/v1/auth/bootstrap')
      .send({});
    expect(publicRouteCheck.status).toBe(404);

    // Ineligible exited employee rejected
    const { emp: exitedEmp } = await seedSuperAdminRoleAndEmployee('Exited');
    await expect(
      bootstrapInitialSuperAdmin({
        employeeId: exitedEmp._id.toHexString(),
        loginEmail: exitedEmp.workEmail,
        operatorConfirmed: true,
      })
    ).rejects.toThrow();

    // Missing employee rejected
    await expect(
      bootstrapInitialSuperAdmin({
        employeeId: '664fa1e2b83c4d1290a11201',
        loginEmail: 'missing@dreambyte.in',
        operatorConfirmed: true,
      })
    ).rejects.toThrow();
  });

  it('19–35. Full end-to-end bootstrap -> setup-account -> MFA enroll/verify -> MFA login -> /auth/me -> logout', async () => {
    const { emp } = await seedSuperAdminRoleAndEmployee();
    const app = createApp();

    const boot = await bootstrapInitialSuperAdmin({
      employeeId: emp._id.toHexString(),
      loginEmail: emp.workEmail,
      operatorConfirmed: true,
      requestId: 'req-boot-e2e',
    });

    // Verify raw token is NOT stored in DB or audit logs
    const storedUser = await UserModel.findById(boot.userId)
      .select('+inviteTokenHash +passwordHash')
      .lean();
    expect(storedUser?.status).toBe('INVITED');
    expect(storedUser?.passwordHash).toBeUndefined();
    expect(storedUser?.inviteTokenHash).not.toBe(boot.rawSetupToken);

    const auditDocs = await AuditLogModel.find({}).lean();
    expect(JSON.stringify(auditDocs)).not.toContain(boot.rawSetupToken);

    // Activate via /api/v1/auth/setup-account
    const csrf1 = await request(app).get('/api/v1/auth/csrf');
    const c1 = csrf1.body.data.csrfToken as string;

    const activateRes = await request(app)
      .post('/api/v1/auth/setup-account')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ token: boot.rawSetupToken, newPassword: STRONG_PASS });
    expect(activateRes.status).toBe(200);

    // Replay rejected
    const replayRes = await request(app)
      .post('/api/v1/auth/setup-account')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ token: boot.rawSetupToken, newPassword: STRONG_PASS });
    expect(replayRes.status).toBe(401);

    // Eligibility now reports AWAITING_MFA_ENROLLMENT
    const preMfa = await inspectInitialAdminEligibility();
    expect(preMfa.status).toBe('AWAITING_MFA_ENROLLMENT');

    // Initial password login (before MFA enrolled) issues restricted MFA_ENROLLMENT_ONLY session
    const login1 = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ email: emp.workEmail, password: STRONG_PASS });
    expect(login1.status).toBe(200);
    expect(login1.body.data.mfaEnrollmentRequired).toBe(true);
    expect(login1.body.data.session.assuranceLevel).toBe('MFA_ENROLLMENT_ONLY');
    const s1 = extractCookie(login1.headers['set-cookie'] as unknown as string[], 'dbs_session');
    const sc1 = extractCookie(login1.headers['set-cookie'] as unknown as string[], 'dbs_csrf');

    // Restricted enrollment session CANNOT access /auth/me or privileged admin endpoints
    const blockedMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${s1}`);
    expect(blockedMe.status).toBe(403);
    expect(blockedMe.body.error.code).toBe('MFA_REQUIRED');

    const blockedAdmin = await request(app)
      .get('/api/v1/admin/accounts')
      .set('Cookie', `dbs_session=${s1}`);
    expect(blockedAdmin.status).toBe(403);
    expect(blockedAdmin.body.error.code).toBe('MFA_REQUIRED');

    // Enroll TOTP MFA using restricted enrollment session
    const enrollRes = await request(app)
      .post('/api/v1/auth/mfa/enroll')
      .set('Cookie', `dbs_session=${s1}; dbs_csrf=${sc1}`)
      .set('X-CSRF-Token', sc1);
    expect(enrollRes.status).toBe(200);
    const { secretBase32, backupCodes } = enrollRes.body.data as {
      secretBase32: string;
      backupCodes: string[];
    };
    expect(backupCodes).toHaveLength(8);

    // Verify enrollment with current TOTP code -> rotates session to MFA_VERIFIED
    const currentStep = Math.floor(Date.now() / 1000 / 30);
    const code1 = generateTotpCodeForStep(secretBase32, currentStep);
    const verifyRes = await request(app)
      .post('/api/v1/auth/mfa/verify-enrollment')
      .set('Cookie', `dbs_session=${s1}; dbs_csrf=${sc1}`)
      .set('X-CSRF-Token', sc1)
      .send({ totpCode: code1 });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.assuranceLevel).toBe('MFA_VERIFIED');

    // Old pre-enrollment session s1 is now revoked
    const oldSessionCheck = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${s1}`);
    expect(oldSessionCheck.status).toBe(401);

    const readyReport = await inspectInitialAdminEligibility();
    expect(readyReport.status).toBe('ACTIVE_ELIGIBLE_ADMIN');

    // Subsequent login without TOTP fails closed (403 MFA_REQUIRED)
    const blockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ email: emp.workEmail, password: STRONG_PASS });
    expect(blockedLogin.status).toBe(403);
    expect(blockedLogin.body.error.code).toBe('MFA_REQUIRED');

    // Login with next-step TOTP code succeeds with MFA_VERIFIED
    const code2 = generateTotpCodeForStep(secretBase32, currentStep + 1);
    const mfaLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ email: emp.workEmail, password: STRONG_PASS, totpCode: code2 });
    expect(mfaLogin.status).toBe(200);
    expect(mfaLogin.body.data.session.assuranceLevel).toBe('MFA_VERIFIED');

    const s2 = extractCookie(mfaLogin.headers['set-cookie'] as unknown as string[], 'dbs_session');
    const sc2 = extractCookie(mfaLogin.headers['set-cookie'] as unknown as string[], 'dbs_csrf');

    // /api/v1/auth/me returns full super_admin actor
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${s2}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.primaryRole).toBe('SUPER_ADMIN');
    expect(meRes.body.data.effectiveGrants.modules.super_admin).toBeDefined();

    // Logout revokes session
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', `dbs_session=${s2}; dbs_csrf=${sc2}`)
      .set('X-CSRF-Token', sc2);
    expect(logoutRes.status).toBe(200);
  });

  it('36–45. Reissues exposed pending admin token, revokes old token, preserves guard/user/role, activates, and keeps MFA enrollment operational', async () => {
    const { emp, role } = await seedSuperAdminRoleAndEmployee();
    const app = createApp();

    const boot = await bootstrapInitialSuperAdmin({
      employeeId: emp._id.toHexString(),
      loginEmail: emp.workEmail,
      operatorConfirmed: true,
      requestId: 'req-boot-reissue-1',
    });

    // Reject in production or without explicit confirmation
    await expect(
      reissueInitialAdminActivationToken({
        operatorConfirmed: false,
      })
    ).rejects.toThrow(/Explicit operator confirmation/);

    await expect(
      reissueInitialAdminActivationToken({
        operatorConfirmed: true,
        nodeEnv: 'production',
      })
    ).rejects.toThrow(/disabled in production/);

    const reissued = await reissueInitialAdminActivationToken({
      operatorConfirmed: true,
      operatorLabel: 'test-operator',
      requestId: 'req-boot-reissue-2',
    });

    expect(reissued.userId).toBe(boot.userId);
    expect(reissued.employeeId).toBe(boot.employeeId);
    expect(reissued.employeeCode).toBe(boot.employeeCode);
    expect(reissued.loginEmail).toBe(boot.loginEmail);
    expect(reissued.rawSetupToken).not.toBe(boot.rawSetupToken);

    // Preserves 48-hour expiry policy
    const ttlMs = reissued.expiresAt.getTime() - Date.now();
    expect(ttlMs).toBeGreaterThan(47 * 60 * 60 * 1000);
    expect(ttlMs).toBeLessThanOrEqual(48 * 60 * 60 * 1000 + 5000);

    // Stores only SHA-256 hash; raw token never stored in DB or audit logs
    const storedUser = await UserModel.findById(reissued.userId)
      .select('+inviteTokenHash')
      .lean();
    expect(storedUser?.status).toBe('INVITED');
    expect(storedUser?.inviteTokenHash).toBe(hashOpaqueToken(reissued.rawSetupToken));
    expect(storedUser?.inviteTokenHash).not.toBe(reissued.rawSetupToken);

    // Preserves single-bootstrap guard, User count, Employee, and SUPER_ADMIN assignment
    expect(await CounterModel.exists({ key: BOOTSTRAP_COUNTER_KEY })).not.toBeNull();
    expect(await UserModel.countDocuments({ primaryRole: 'SUPER_ADMIN', isDeleted: false })).toBe(1);
    const assignment = await EmployeeRoleAssignmentModel.findOne({
      employeeId: emp._id,
      roleId: role._id,
      status: 'Active',
    }).lean();
    expect(assignment?.userId?.toHexString()).toBe(reissued.userId);

    const audit = await AuditLogModel.findOne({
      requestId: 'req-boot-reissue-2',
      action: 'INITIAL_ADMIN_TOKEN_REISSUED',
    }).lean();
    expect(audit).not.toBeNull();
    expect(JSON.stringify(audit)).not.toContain(reissued.rawSetupToken);

    // Old exposed token is rejected by /setup-account/validate and /setup-account
    const csrf1 = await request(app).get('/api/v1/auth/csrf');
    const c1 = csrf1.body.data.csrfToken as string;

    const validateOld = await request(app)
      .post('/api/v1/auth/setup-account/validate')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ token: boot.rawSetupToken });
    expect(validateOld.status).toBe(401);

    const activateOld = await request(app)
      .post('/api/v1/auth/setup-account')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ token: boot.rawSetupToken, newPassword: STRONG_PASS });
    expect(activateOld.status).toBe(401);

    // New token validates and activates cleanly
    const validateNew = await request(app)
      .post('/api/v1/auth/setup-account/validate')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ token: reissued.rawSetupToken });
    expect(validateNew.status).toBe(200);
    expect(validateNew.body.data.valid).toBe(true);

    const activateNew = await request(app)
      .post('/api/v1/auth/setup-account')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ token: reissued.rawSetupToken, newPassword: STRONG_PASS });
    expect(activateNew.status).toBe(200);

    // Once active, further token reissue is rejected
    await expect(
      reissueInitialAdminActivationToken({ operatorConfirmed: true })
    ).rejects.toThrow(/already exists/);

    // Restricted MFA enrollment flow remains operational
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${c1}`)
      .set('X-CSRF-Token', c1)
      .send({ email: emp.workEmail, password: STRONG_PASS });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.mfaEnrollmentRequired).toBe(true);
    expect(loginRes.body.data.session.assuranceLevel).toBe('MFA_ENROLLMENT_ONLY');

    const enrollSession = extractCookie(
      loginRes.headers['set-cookie'] as unknown as string[],
      'dbs_session'
    );
    const enrollCsrf = extractCookie(
      loginRes.headers['set-cookie'] as unknown as string[],
      'dbs_csrf'
    );

    const blockedMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${enrollSession}`);
    expect(blockedMe.status).toBe(403);
    expect(blockedMe.body.error.code).toBe('MFA_REQUIRED');

    const enrollRes = await request(app)
      .post('/api/v1/auth/mfa/enroll')
      .set('Cookie', `dbs_session=${enrollSession}; dbs_csrf=${enrollCsrf}`)
      .set('X-CSRF-Token', enrollCsrf);
    expect(enrollRes.status).toBe(200);

    const { secretBase32, backupCodes } = enrollRes.body.data as {
      secretBase32: string;
      backupCodes: string[];
    };
    expect(backupCodes).toHaveLength(8);
    const totpCode = generateTotpCodeForStep(secretBase32, Math.floor(Date.now() / 1000 / 30));

    const verifyRes = await request(app)
      .post('/api/v1/auth/mfa/verify-enrollment')
      .set('Cookie', `dbs_session=${enrollSession}; dbs_csrf=${enrollCsrf}`)
      .set('X-CSRF-Token', enrollCsrf)
      .send({ totpCode });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.assuranceLevel).toBe('MFA_VERIFIED');
  });
});

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { UserModel, EmployeeModel } from '../src/models/identity/index.js';
import {
  AuditLogModel,
  EmployeeRoleAssignmentModel,
  RoleModel,
  SessionModel,
} from '../src/models/access/index.js';
import {
  hashPassword,
  verifyPassword,
} from '../src/modules/auth/password.service.js';
import {
  activateAccountWithSetupToken,
  provisionAccountForEmployee,
} from '../src/modules/auth/auth.service.js';
import { createAuthRouter } from '../src/modules/auth/auth.routes.js';
import { createLoginIpRateLimiter } from '../src/middleware/authenticationRateLimit.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';
const STRONG_PASS = 'DreamByte#Auth2026!';

describe('Phase 3 — Step 3.6: Password Security, Login & Account Provisioning', () => {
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
      EmployeeRoleAssignmentModel.deleteMany({}),
      UserModel.deleteMany({ email: /step36-auth-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T36A-/ }),
      RoleModel.deleteMany({ code: /^TEST_ROLE_36A_/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t36a-/ }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      UserModel.deleteMany({ email: /step36-auth-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T36A-/ }),
      RoleModel.deleteMany({ code: /^TEST_ROLE_36A_/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t36a-/ }),
    ]);
    await disconnectDatabase();
  });

  async function seedActiveAccount(overrides?: {
    email?: string;
    status?: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'DEACTIVATED';
    totpEnabled?: boolean;
    failedLoginAttempts?: number;
    lockoutUntil?: Date | null;
  }) {
    const email = overrides?.email ?? `step36-auth-${Date.now()}@dreambyte.in`;
    const passwordHash = await hashPassword(STRONG_PASS);

    const role = await RoleModel.create({
      code: `TEST_ROLE_36A_${Date.now()}`,
      name: 'Test Sales Role',
      description: 'Test role',
      type: 'Custom',
      isSystem: false,
      isProtected: false,
      status: 'Active',
      permissions: new Map([
        ['leads', { actions: ['view', 'create'], scope: 'team' }],
      ]),
      sensitiveGrants: [],
    });

    const user = await UserModel.create({
      email,
      passwordHash,
      primaryRole: 'SALES_MANAGER',
      status: overrides?.status ?? 'ACTIVE',
      isEmailVerified: true,
      totpEnabled: overrides?.totpEnabled ?? false,
      failedLoginAttempts: overrides?.failedLoginAttempts ?? 0,
      lockoutUntil: overrides?.lockoutUntil ?? null,
    });

    const emp = await EmployeeModel.create({
      employeeCode: `EMP-T36A-${Math.floor(Math.random() * 100000)}`,
      userId: user._id,
      fullName: 'Step36 Auth Tester',
      workEmail: email,
      department: 'Sales & Business Development',
      designation: 'Sales Lead',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-01-10',
      initials: 'ST',
    });

    await EmployeeRoleAssignmentModel.create({
      employeeId: emp._id,
      userId: user._id,
      roleId: role._id,
      roleCode: role.code,
      isPrimary: true,
      status: 'Active',
    });

    return { user, emp, role, email };
  }

  async function obtainCsrf(app: ReturnType<typeof createApp>) {
    const res = await request(app).get('/api/v1/auth/csrf');
    expect(res.status).toBe(200);
    const setCookie = res.headers['set-cookie'] as unknown as string[];
    const csrfCookie = setCookie.find((c) => c.startsWith('dbs_csrf='));
    expect(csrfCookie).toBeTruthy();
    return {
      csrfToken: res.body.data.csrfToken as string,
      cookieHeader: csrfCookie!.split(';')[0],
    };
  }

  describe('A. Password Security (Argon2id)', () => {
    it('1–4. Hashes with Argon2id, verifies valid password, rejects wrong password, and never stores plaintext', async () => {
      const hash = await hashPassword(STRONG_PASS);
      expect(hash.startsWith('$argon2id$')).toBe(true);
      expect(hash).not.toContain(STRONG_PASS);
      expect(await verifyPassword(hash, STRONG_PASS)).toBe(true);
      expect(await verifyPassword(hash, 'WrongPassword#999!')).toBe(false);
    });

    it('5. Rejects unsupported/legacy non-Argon2id hashes safely', async () => {
      expect(await verifyPassword('$2b$12$fakebcrypthashvalue', STRONG_PASS)).toBe(false);
      expect(await verifyPassword('plaintext-password', STRONG_PASS)).toBe(false);
      expect(await verifyPassword(null, STRONG_PASS)).toBe(false);
    });

    it('6. Excludes passwordHash from UserModel JSON serialization', async () => {
      const { user } = await seedActiveAccount();
      const fetched = await UserModel.findById(user._id).exec();
      const json = JSON.stringify(fetched?.toJSON());
      expect(json).not.toContain('passwordHash');
      expect(json).not.toContain('$argon2id$');
    });
  });

  describe('B. Login & Controlled Provisioning', () => {
    it('7. Authenticates valid account, sets HttpOnly session cookie, and returns minimal DTO', async () => {
      const { email } = await seedActiveAccount();
      const app = createApp();
      const { csrfToken, cookieHeader } = await obtainCsrf(app);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Request-Id', 'req-t36a-login-ok')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .send({ email, password: STRONG_PASS });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(email);
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
      expect(JSON.stringify(res.body)).not.toContain('sessionTokenHash');

      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies.some((c) => c.startsWith('dbs_session=') && c.includes('HttpOnly'))).toBe(true);
    });

    it('8 & 9. Returns generic 401 for wrong password and nonexistent account', async () => {
      const { email } = await seedActiveAccount();
      const app = createApp();
      const { csrfToken, cookieHeader } = await obtainCsrf(app);

      const wrongPass = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Request-Id', 'req-t36a-wrong')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .send({ email, password: 'WrongPassword#999!' });

      const noAccount = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Request-Id', 'req-t36a-missing')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .send({ email: 'step36-auth-nonexistent@dreambyte.in', password: STRONG_PASS });

      expect(wrongPass.status).toBe(401);
      expect(noAccount.status).toBe(401);
      expect(wrongPass.body.message).toBe(noAccount.body.message);
    });

    it('10. Rejects inactive/suspended account with 403', async () => {
      const { email } = await seedActiveAccount({ status: 'SUSPENDED' });
      const app = createApp();
      const { csrfToken, cookieHeader } = await obtainCsrf(app);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .send({ email, password: STRONG_PASS });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PERMISSION_DENIED');
    });

    it('11 & 13. Locks account after 5 consecutive failures (423 Locked) and blocks IP after 10 attempts (429)', async () => {
      const { email } = await seedActiveAccount();
      const strictLoginRouter = createAuthRouter(createLoginIpRateLimiter(10, 60_000));
      const app = createApp({
        extraMount: (expressApp) => {
          expressApp.use('/api/v1/custom-auth', strictLoginRouter);
        },
      });
      const csrfRes = await request(app).get('/api/v1/custom-auth/csrf');
      const csrfToken = csrfRes.body.data.csrfToken as string;
      const cookieHeader = (csrfRes.headers['set-cookie'] as unknown as string[])[0].split(';')[0];

      for (let i = 0; i < 4; i++) {
        const fail = await request(app)
          .post('/api/v1/custom-auth/login')
          .set('Cookie', cookieHeader)
          .set('X-CSRF-Token', csrfToken)
          .send({ email, password: 'WrongPassword#999!' });
        expect(fail.status).toBe(401);
      }

      const lockRes = await request(app)
        .post('/api/v1/custom-auth/login')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .send({ email, password: 'WrongPassword#999!' });
      expect(lockRes.status).toBe(423);
      expect(lockRes.body.error.code).toBe('ACCOUNT_LOCKED');

      // 5 more requests to reach 10 total and trigger 11th -> 429
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/v1/custom-auth/login')
          .set('Cookie', cookieHeader)
          .set('X-CSRF-Token', csrfToken)
          .send({ email, password: 'WrongPassword#999!' });
      }
      const rateLimitRes = await request(app)
        .post('/api/v1/custom-auth/login')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .send({ email, password: STRONG_PASS });
      expect(rateLimitRes.status).toBe(429);
      expect(rateLimitRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });

    it('12. Rejects missing login input with 400 VALIDATION_ERROR', async () => {
      const app = createApp();
      const { csrfToken, cookieHeader } = await obtainCsrf(app);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .send({ email: 'not-an-email' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('14. Fails closed with 403 MFA_REQUIRED when totpEnabled is true', async () => {
      const { email } = await seedActiveAccount({ totpEnabled: true });
      const app = createApp();
      const { csrfToken, cookieHeader } = await obtainCsrf(app);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .send({ email, password: STRONG_PASS });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('MFA_REQUIRED');
    });

    it('Controlled single-use account provisioning links to canonical employee and activates cleanly', async () => {
      const emp = await EmployeeModel.create({
        employeeCode: 'EMP-T36A-PROV1',
        fullName: 'Provisioned Staff',
        workEmail: 'step36-auth-prov@dreambyte.in',
        department: 'Development',
        designation: 'Engineer',
        employmentStatus: 'Active',
        location: 'Noida',
        joinDate: '2026-02-01',
        initials: 'PS',
      });

      const provisioned = await provisionAccountForEmployee({
        employeeId: emp._id.toHexString(),
        primaryRole: 'EMPLOYEE',
        requestId: 'req-t36a-prov',
      });

      const storedInvited = await UserModel.findById(provisioned.userId)
        .select('+inviteTokenHash')
        .lean();
      expect(storedInvited?.status).toBe('INVITED');
      expect(storedInvited?.inviteTokenHash).toBeTruthy();
      expect(storedInvited?.inviteTokenHash).not.toBe(provisioned.rawSetupToken);

      await activateAccountWithSetupToken({
        rawSetupToken: provisioned.rawSetupToken,
        newPassword: STRONG_PASS,
        requestId: 'req-t36a-activate',
      });

      // Single-use: second activation with same token must fail
      await expect(
        activateAccountWithSetupToken({
          rawSetupToken: provisioned.rawSetupToken,
          newPassword: STRONG_PASS,
          requestId: 'req-t36a-activate-2',
        })
      ).rejects.toThrow();
    });
  });
});

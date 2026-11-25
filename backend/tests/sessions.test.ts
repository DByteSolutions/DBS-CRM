import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { env } from '../src/config/env.js';
import { UserModel, EmployeeModel } from '../src/models/identity/index.js';
import {
  AuditLogModel,
  EmployeeRoleAssignmentModel,
  RoleModel,
  SessionModel,
} from '../src/models/access/index.js';
import { hashPassword } from '../src/modules/auth/password.service.js';
import {
  buildSessionCookieOptions,
  hashOpaqueToken,
} from '../src/modules/auth/session.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';
const STRONG_PASS = 'DreamByte#Sess2026!';

function extractCookieValue(setCookieHeaders: string[], name: string): string {
  const match = setCookieHeaders.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

describe('Phase 3 — Step 3.6: Session Lifecycle, Expiration, Fixation & Revocation', () => {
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
      UserModel.deleteMany({ email: /step36-sess-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T36S-/ }),
      RoleModel.deleteMany({ code: /^TEST_ROLE_36S_/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t36s-/ }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      UserModel.deleteMany({ email: /step36-sess-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T36S-/ }),
      RoleModel.deleteMany({ code: /^TEST_ROLE_36S_/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t36s-/ }),
    ]);
    await disconnectDatabase();
  });

  async function seedUserAndLogin(app: ReturnType<typeof createApp>) {
    const email = `step36-sess-${Date.now()}-${Math.random()}@dreambyte.in`;
    const passwordHash = await hashPassword(STRONG_PASS);
    const role = await RoleModel.create({
      code: `TEST_ROLE_36S_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: 'Session Tester Role',
      description: 'Test role',
      type: 'Custom',
      isSystem: false,
      isProtected: false,
      status: 'Active',
      permissions: new Map([['dashboard', { actions: ['view'], scope: 'own' }]]),
      sensitiveGrants: [],
    });

    const user = await UserModel.create({
      email,
      passwordHash,
      primaryRole: 'EMPLOYEE',
      status: 'ACTIVE',
      isEmailVerified: true,
    });

    const emp = await EmployeeModel.create({
      employeeCode: `EMP-T36S-${Math.floor(Math.random() * 100000)}`,
      userId: user._id,
      fullName: 'Session Tester',
      workEmail: email,
      department: 'Development',
      designation: 'Developer',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-01-01',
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

    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    const csrfInit = csrfRes.body.data.csrfToken as string;
    const csrfCookie = extractCookieValue(csrfRes.headers['set-cookie'] as unknown as string[], 'dbs_csrf');

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Request-Id', 'req-t36s-login')
      .set('Cookie', `dbs_csrf=${csrfCookie}`)
      .set('X-CSRF-Token', csrfInit)
      .send({ email, password: STRONG_PASS });

    expect(loginRes.status).toBe(200);
    const setCookies = loginRes.headers['set-cookie'] as unknown as string[];
    const sessionToken = extractCookieValue(setCookies, 'dbs_session');
    const sessionCsrf = extractCookieValue(setCookies, 'dbs_csrf');

    return { user, emp, email, sessionToken, sessionCsrf, setCookies };
  }

  it('15–19. Stores only SHA-256 hash in MongoDB, sets HttpOnly cookie, and enforces Secure in production', async () => {
    const app = createApp();
    const { user, sessionToken, setCookies } = await seedUserAndLogin(app);

    const sessionCookieHeader = setCookies.find((c) => c.startsWith('dbs_session='))!;
    expect(sessionCookieHeader).toContain('HttpOnly');
    expect(sessionCookieHeader).toContain('SameSite=Lax');

    const stored = await SessionModel.findOne({ userId: user._id })
      .select('+sessionTokenHash +csrfTokenHash')
      .lean();
    expect(stored).not.toBeNull();
    expect(stored?.sessionTokenHash).toBe(hashOpaqueToken(sessionToken));
    expect(stored?.sessionTokenHash).not.toBe(sessionToken);

    const mutableEnv = env as { NODE_ENV: 'development' | 'production' | 'test' };
    const prev = mutableEnv.NODE_ENV;
    mutableEnv.NODE_ENV = 'production';
    try {
      expect(buildSessionCookieOptions(60_000).secure).toBe(true);
    } finally {
      mutableEnv.NODE_ENV = prev;
    }
  });

  it('20–22. Immediately rejects idle-expired and absolute-expired sessions even before Mongo TTL cleanup', async () => {
    const app = createApp();
    const { user, sessionToken } = await seedUserAndLogin(app);

    // Idle timeout exceeded
    await SessionModel.updateOne(
      { userId: user._id },
      { $set: { expiresAt: new Date(Date.now() - 10_000) } }
    );
    const idleRes = await request(app)
      .get('/api/v1/auth/me')
      .set('X-Request-Id', 'req-t36s-idle')
      .set('Cookie', `dbs_session=${sessionToken}`);
    expect(idleRes.status).toBe(401);

    // Fresh login then absolute timeout exceeded
    const second = await seedUserAndLogin(app);
    await SessionModel.updateOne(
      { userId: second.user._id },
      { $set: { absoluteExpiresAt: new Date(Date.now() - 5_000) } }
    );
    const absRes = await request(app)
      .get('/api/v1/auth/me')
      .set('X-Request-Id', 'req-t36s-abs')
      .set('Cookie', `dbs_session=${second.sessionToken}`);
    expect(absRes.status).toBe(401);
  });

  it('23, 24 & 26. Logout revokes current session; logout-all revokes all concurrent sessions; revoked sessions are rejected', async () => {
    const app = createApp();
    const s1 = await seedUserAndLogin(app);

    // Create second concurrent session for same user
    const csrf2 = await request(app).get('/api/v1/auth/csrf');
    const c2Token = csrf2.body.data.csrfToken as string;
    const login2 = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_csrf=${c2Token}`)
      .set('X-CSRF-Token', c2Token)
      .send({ email: s1.email, password: STRONG_PASS });
    expect(login2.status).toBe(200);
    const s2Token = extractCookieValue(login2.headers['set-cookie'] as unknown as string[], 'dbs_session');
    const s2Csrf = extractCookieValue(login2.headers['set-cookie'] as unknown as string[], 'dbs_csrf');

    // List active sessions -> 2 concurrent sessions
    const listRes = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Cookie', `dbs_session=${s1.sessionToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.sessions).toHaveLength(2);

    // Single logout revokes s1, leaves s2 active
    const logout1 = await request(app)
      .post('/api/v1/auth/logout')
      .set('X-Request-Id', 'req-t36s-logout')
      .set('Cookie', `dbs_session=${s1.sessionToken}; dbs_csrf=${s1.sessionCsrf}`)
      .set('X-CSRF-Token', s1.sessionCsrf);
    expect(logout1.status).toBe(200);

    const me1After = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${s1.sessionToken}`);
    expect(me1After.status).toBe(401);

    const me2StillValid = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${s2Token}`);
    expect(me2StillValid.status).toBe(200);

    // Logout-all revokes s2
    const logoutAll = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('X-Request-Id', 'req-t36s-logout-all')
      .set('Cookie', `dbs_session=${s2Token}; dbs_csrf=${s2Csrf}`)
      .set('X-CSRF-Token', s2Csrf);
    expect(logoutAll.status).toBe(200);
    expect(logoutAll.body.data.revokedCount).toBe(1);

    const me2After = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${s2Token}`);
    expect(me2After.status).toBe(401);

    // Audit records persisted
    const auditLogs = await AuditLogModel.find({ actorUserId: s1.user._id }).lean();
    const actions = auditLogs.map((a) => a.action);
    expect(actions).toContain('LOGIN_SUCCEEDED');
    expect(actions).toContain('LOGOUT');
    expect(actions).toContain('LOGOUT_ALL');
  });

  it('25. Prevents session fixation by rotating session token on login and revoking the prior token', async () => {
    const app = createApp();
    const first = await seedUserAndLogin(app);

    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    // Submit login while carrying an existing session cookie
    const reLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `dbs_session=${first.sessionToken}; dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: first.email, password: STRONG_PASS });

    expect(reLogin.status).toBe(200);
    const rotatedToken = extractCookieValue(
      reLogin.headers['set-cookie'] as unknown as string[],
      'dbs_session'
    );
    expect(rotatedToken).not.toBe(first.sessionToken);

    // Old pre-login session must now be rejected
    const oldMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${first.sessionToken}`);
    expect(oldMe.status).toBe(401);
  });

  it('27. Deactivating a user account immediately invalidates active sessions', async () => {
    const app = createApp();
    const s = await seedUserAndLogin(app);

    await UserModel.updateOne(
      { _id: s.user._id },
      { $set: { status: 'DEACTIVATED' } }
    );

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `dbs_session=${s.sessionToken}`);
    expect(meRes.status).toBe(403);
  });
});

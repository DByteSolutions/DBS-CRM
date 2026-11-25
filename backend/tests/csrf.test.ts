import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { env } from '../src/config/env.js';
import { UserModel, EmployeeModel } from '../src/models/identity/index.js';
import {
  EmployeeRoleAssignmentModel,
  RoleModel,
  SessionModel,
} from '../src/models/access/index.js';
import { hashPassword } from '../src/modules/auth/password.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';
const STRONG_PASS = 'DreamByte#Csrf2026!';

describe('Phase 3 — Step 3.6: CSRF Protection & Origin Validation', () => {
  const allowedOrigin = env.FRONTEND_ORIGINS[0];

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
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      UserModel.deleteMany({ email: /step36-csrf-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T36C-/ }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      SessionModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      UserModel.deleteMany({ email: /step36-csrf-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T36C-/ }),
    ]);
    await disconnectDatabase();
  });

  async function seedUser() {
    const email = `step36-csrf-${Date.now()}@dreambyte.in`;
    const passwordHash = await hashPassword(STRONG_PASS);
    const user = await UserModel.create({
      email,
      passwordHash,
      primaryRole: 'EMPLOYEE',
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    await EmployeeModel.create({
      employeeCode: `EMP-T36C-${Math.floor(Math.random() * 100000)}`,
      userId: user._id,
      fullName: 'CSRF Tester',
      workEmail: email,
      department: 'Development',
      designation: 'Engineer',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-01-01',
      initials: 'CT',
    });
    return email;
  }

  it('29–34. Enforces authorized Origin, rejects invalid Origin, requires valid CSRF token on login and logout', async () => {
    const email = await seedUser();
    const app = createApp();

    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    // 30. Invalid Origin rejected
    const badOrigin = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', 'https://malicious.example.com')
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email, password: STRONG_PASS });
    expect(badOrigin.status).toBe(403);

    // 31. Missing CSRF token rejected
    const missingCsrf = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', allowedOrigin)
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .send({ email, password: STRONG_PASS });
    expect(missingCsrf.status).toBe(403);
    expect(missingCsrf.body.error.code).toBe('CSRF_INVALID');

    // 32. Mismatched CSRF token rejected
    const wrongCsrf = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', allowedOrigin)
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', 'wrong-token-value-123456')
      .send({ email, password: STRONG_PASS });
    expect(wrongCsrf.status).toBe(403);
    expect(wrongCsrf.body.error.code).toBe('CSRF_INVALID');

    // 33. Valid Origin + matching CSRF token succeeds
    const okLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', allowedOrigin)
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email, password: STRONG_PASS });
    expect(okLogin.status).toBe(200);
    expect(okLogin.headers['access-control-allow-origin']).toBe(allowedOrigin);

    const setCookies = okLogin.headers['set-cookie'] as unknown as string[];
    const sessionToken = setCookies.find((c) => c.startsWith('dbs_session='))!.split(';')[0];
    const sessionCsrf = setCookies.find((c) => c.startsWith('dbs_csrf='))!.split(';')[0].slice('dbs_csrf='.length);

    // Authenticated state-changing logout without CSRF token must fail
    const badLogout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', allowedOrigin)
      .set('Cookie', sessionToken);
    expect(badLogout.status).toBe(403);
    expect(badLogout.body.error.code).toBe('CSRF_INVALID');

    // Authenticated logout with session-bound CSRF token succeeds
    const okLogout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', allowedOrigin)
      .set('Cookie', `${sessionToken}; dbs_csrf=${sessionCsrf}`)
      .set('X-CSRF-Token', sessionCsrf);
    expect(okLogout.status).toBe(200);
  });
});

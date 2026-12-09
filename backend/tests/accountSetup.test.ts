import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { UserModel, EmployeeModel } from '../src/models/identity/index.js';
import { AuditLogModel } from '../src/models/access/index.js';
import {
  EmployeeRoleAssignmentModel,
  RoleModel,
} from '../src/models/access/index.js';
import {
  getAssignedRoles,
  getEffectivePermissions,
} from '../src/authorization/roleResolver.js';
import { provisionAccountForEmployee } from '../src/modules/auth/auth.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';
const STRONG_PASS = 'DreamByte#Setup2026!';

describe('Phase 3 — Step 3.7: Account Setup HTTP Lifecycle', () => {
  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
    await Promise.all([UserModel.init(), EmployeeModel.init(), AuditLogModel.init()]);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({ email: /step37-setup-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T37S-/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t37s-/ }),
      EmployeeRoleAssignmentModel.deleteMany({ roleCode: 'EMPLOYEE' }),
      RoleModel.deleteMany({ code: 'EMPLOYEE' }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      UserModel.deleteMany({ email: /step37-setup-/i }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T37S-/ }),
      AuditLogModel.deleteMany({ requestId: /^req-t37s-/ }),
      EmployeeRoleAssignmentModel.deleteMany({ roleCode: 'EMPLOYEE' }),
      RoleModel.deleteMany({ code: 'EMPLOYEE' }),
    ]);
    await disconnectDatabase();
  });

  it('Validates setup token, activates account once, and rejects replay or expired tokens', async () => {
    const emp = await EmployeeModel.create({
      employeeCode: 'EMP-T37S-001',
      fullName: 'Setup Tester',
      workEmail: 'step37-setup-1@dreambyte.in',
      department: 'Development',
      designation: 'Engineer',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-02-01',
      initials: 'ST',
    });

    const provisioned = await provisionAccountForEmployee({
      employeeId: emp._id.toHexString(),
      primaryRole: 'EMPLOYEE',
      requestId: 'req-t37s-prov',
    });

    const app = createApp();
    const csrfRes = await request(app).get('/api/v1/auth/csrf');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    // 1. Validate token succeeds
    const validRes = await request(app)
      .post('/api/v1/auth/setup-account/validate')
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ token: provisioned.rawSetupToken });
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.valid).toBe(true);

    // 2. Weak password rejected
    const weakRes = await request(app)
      .post('/api/v1/auth/setup-account')
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ token: provisioned.rawSetupToken, newPassword: 'weak' });
    expect(weakRes.status).toBe(400);

    // 3. Activate succeeds
    const actRes = await request(app)
      .post('/api/v1/auth/setup-account')
      .set('X-Request-Id', 'req-t37s-activate')
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ token: provisioned.rawSetupToken, newPassword: STRONG_PASS });
    expect(actRes.status).toBe(200);
    expect(actRes.body.data.activated).toBe(true);

    // 4. Replay rejected
    const replayRes = await request(app)
      .post('/api/v1/auth/setup-account')
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ token: provisioned.rawSetupToken, newPassword: STRONG_PASS });
    expect(replayRes.status).toBe(401);

    // 5. Expired token rejected
    const emp2 = await EmployeeModel.create({
      employeeCode: 'EMP-T37S-002',
      fullName: 'Expired Setup Tester',
      workEmail: 'step37-setup-2@dreambyte.in',
      department: 'Development',
      designation: 'Engineer',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-02-01',
      initials: 'ES',
    });
    const prov2 = await provisionAccountForEmployee({
      employeeId: emp2._id.toHexString(),
      primaryRole: 'EMPLOYEE',
      requestId: 'req-t37s-prov2',
    });
    await UserModel.updateOne(
      { _id: prov2.userId },
      { $set: { inviteExpiresAt: new Date(Date.now() - 60_000) } }
    );
    const expiredRes = await request(app)
      .post('/api/v1/auth/setup-account/validate')
      .set('Cookie', `dbs_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ token: prov2.rawSetupToken });
    expect(expiredRes.status).toBe(401);
  });

  it('Assigns the baseline EMPLOYEE role on provisioning so Internal Chat is granted by default', async () => {
    // Seed the canonical EMPLOYEE system role (mirrors production seed data).
    await RoleModel.create({
      code: 'EMPLOYEE',
      name: 'Standard Employee',
      description: 'Operational staff member.',
      type: 'System',
      isSystem: true,
      isProtected: true,
      category: 'Operations',
      status: 'Active',
      permissions: new Map([
        ['dashboard', { actions: ['view'], scope: 'own' }],
        ['chat', { actions: ['view', 'create', 'edit'], scope: 'own' }],
        ['tasks', { actions: ['view', 'create', 'edit'], scope: 'assigned' }],
      ]),
      sensitiveGrants: [],
    });

    const emp = await EmployeeModel.create({
      employeeCode: 'EMP-T37S-003',
      fullName: 'Baseline Role Tester',
      workEmail: 'step37-setup-3@dreambyte.in',
      department: 'Development',
      designation: 'Engineer',
      employmentStatus: 'Active',
      location: 'Noida',
      joinDate: '2026-02-01',
      initials: 'BR',
    });

    await provisionAccountForEmployee({
      employeeId: emp._id.toHexString(),
      primaryRole: 'EMPLOYEE',
      requestId: 'req-t37s-baseline',
    });

    // A primary EMPLOYEE role assignment must exist for the new account.
    const assignment = await EmployeeRoleAssignmentModel.findOne({
      employeeId: emp._id,
      roleCode: 'EMPLOYEE',
      status: 'Active',
    }).lean();
    expect(assignment).toBeTruthy();
    expect(assignment?.isPrimary).toBe(true);
    expect(assignment?.userId?.toHexString()).toBeTruthy();

    // Effective grants resolved from assignments must include chat view/create.
    const roles = await getAssignedRoles(emp._id);
    const grants = getEffectivePermissions(roles);
    const chatGrant = grants.modules.chat;
    expect(chatGrant).toBeDefined();
    expect(chatGrant?.actions).toEqual(
      expect.arrayContaining(['view', 'create'])
    );
    // Baseline must not include administrative chat capabilities.
    expect(chatGrant?.actions).not.toContain('delete');
    expect(chatGrant?.actions).not.toContain('manage');
  });
});

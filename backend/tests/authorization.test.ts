import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import {
  AuthenticatedActor,
  PermissionAction,
  PermissionModuleId,
  USER_ROLES,
} from '@dream-byte/shared';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { UserModel, EmployeeModel } from '../src/models/identity/index.js';
import {
  EmployeeRoleAssignmentModel,
  RoleModel,
} from '../src/models/access/index.js';
import {
  getAssignedRoles,
  getEffectivePermissions,
} from '../src/authorization/roleResolver.js';
import {
  assertModulePermission,
  assertSensitivePermission,
  hasModulePermission,
  hasSensitivePermission,
} from '../src/authorization/permissionEvaluator.js';
import {
  canAccessCandidateRecord,
  canAccessChatConversation,
  canAccessEmployeeConfidential,
  canAccessFinanceRecord,
  canAccessLead,
  canAccessProject,
  canAccessTask,
} from '../src/authorization/resourcePolicies.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

function makeActor(overrides: {
  employeeId?: string;
  primaryRole?: AuthenticatedActor['user']['primaryRole'];
  modules?: AuthenticatedActor['effectiveGrants']['modules'];
  sensitiveGrants?: AuthenticatedActor['effectiveGrants']['sensitiveGrants'];
}): AuthenticatedActor {
  return {
    user: {
      id: new Types.ObjectId().toHexString(),
      email: 'actor@dreambyte.in',
      primaryRole: overrides.primaryRole ?? 'EMPLOYEE',
      status: 'ACTIVE',
      isEmailVerified: true,
      mfaEnabled: false,
    },
    employee: {
      id: overrides.employeeId ?? 'emp-test-1',
      employeeCode: 'EMP-DBS-999',
      fullName: 'Test Actor',
      workEmail: 'actor@dreambyte.in',
      department: 'Development',
      designation: 'Engineer',
      employmentStatus: 'Active',
    },
    roleAssignments: [],
    effectiveGrants: {
      modules: overrides.modules ?? {},
      sensitiveGrants: overrides.sensitiveGrants ?? [],
    },
    session: {
      sessionId: new Types.ObjectId().toHexString(),
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      idleExpiresAt: new Date(Date.now() + 1800_000).toISOString(),
      assuranceLevel: 'PASSWORD',
    },
  };
}

describe('Phase 3 — Step 3.6: RBAC, Custom Roles & ReBAC Authorization', () => {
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
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      EmployeeRoleAssignmentModel.deleteMany({ roleCode: /^TEST_RBAC_36_/ }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T36R-/ }),
      RoleModel.deleteMany({ code: /^TEST_RBAC_36_/ }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      EmployeeRoleAssignmentModel.deleteMany({ roleCode: /^TEST_RBAC_36_/ }),
      EmployeeModel.deleteMany({ employeeCode: /^EMP-T36R-/ }),
      RoleModel.deleteMany({ code: /^TEST_RBAC_36_/ }),
    ]);
    await disconnectDatabase();
  });

  describe('E. RBAC & Custom Roles', () => {
    it('37. Recognizes all 6 canonical system roles', () => {
      expect(USER_ROLES).toEqual([
        'SUPER_ADMIN',
        'SALES_MANAGER',
        'PROJECT_MANAGER',
        'EMPLOYEE',
        'HR',
        'FINANCE',
      ]);
    });

    it('38–44. Resolves custom roles, multi-role additive union, ignores disabled roles, and enforces revocation', async () => {
      const emp = await EmployeeModel.create({
        employeeCode: 'EMP-T36R-001',
        fullName: 'RBAC Tester',
        workEmail: 'step36-rbac@dreambyte.in',
        department: 'Development',
        designation: 'QA Engineer',
        employmentStatus: 'Active',
        location: 'Noida',
        joinDate: '2026-01-01',
        initials: 'RT',
      });

      const baseRole = await RoleModel.create({
        code: 'TEST_RBAC_36_BASE',
        name: 'Base Role',
        description: 'Base',
        type: 'Custom',
        isSystem: false,
        isProtected: false,
        status: 'Active',
        permissions: new Map([
          ['projects', { actions: ['view'], scope: 'own' }],
        ]),
        sensitiveGrants: [],
      });

      const qaLeadRole = await RoleModel.create({
        code: 'TEST_RBAC_36_QALEAD',
        name: 'QA Lead Role',
        description: 'Custom QA Lead',
        type: 'Custom',
        isSystem: false,
        isProtected: false,
        status: 'Active',
        permissions: new Map([
          ['projects', { actions: ['approve'], scope: 'team' }],
          ['tasks', { actions: ['view', 'assign'], scope: 'team' }],
        ]),
        sensitiveGrants: ['recruitment:view_candidates'],
      });

      const disabledRole = await RoleModel.create({
        code: 'TEST_RBAC_36_DISABLED',
        name: 'Disabled Role',
        description: 'Inactive role',
        type: 'Custom',
        isSystem: false,
        isProtected: false,
        status: 'Inactive',
        permissions: new Map([
          ['hr_records', { actions: ['view', 'edit'], scope: 'all' }],
        ]),
        sensitiveGrants: ['hr:view_compensation'],
      });

      await EmployeeRoleAssignmentModel.create([
        {
          employeeId: emp._id,
          roleId: baseRole._id,
          roleCode: baseRole.code,
          isPrimary: true,
          status: 'Active',
        },
        {
          employeeId: emp._id,
          roleId: qaLeadRole._id,
          roleCode: qaLeadRole.code,
          isPrimary: false,
          status: 'Active',
        },
        {
          employeeId: emp._id,
          roleId: disabledRole._id,
          roleCode: disabledRole.code,
          isPrimary: false,
          status: 'Active',
        },
      ]);

      const roles = await getAssignedRoles(emp._id);
      // Disabled role must be ignored
      expect(roles.map((r) => r.code)).toEqual([
        'TEST_RBAC_36_BASE',
        'TEST_RBAC_36_QALEAD',
      ]);

      const grants = getEffectivePermissions(roles);
      expect(grants.modules.projects).toEqual({
        actions: ['view', 'approve'],
        scope: 'team',
      });
      expect(grants.modules.hr_records).toBeUndefined();
      expect(grants.sensitiveGrants).toEqual(['recruitment:view_candidates']);

      // Revoking qaLeadRole immediately removes its grants on next evaluation
      await EmployeeRoleAssignmentModel.updateOne(
        { employeeId: emp._id, roleId: qaLeadRole._id },
        { $set: { status: 'Revoked', revokedAt: new Date() } }
      );
      const afterRevoke = getEffectivePermissions(await getAssignedRoles(emp._id));
      expect(afterRevoke.modules.projects).toEqual({
        actions: ['view'],
        scope: 'own',
      });
      expect(afterRevoke.sensitiveGrants).toEqual([]);
    });

    it('39, 43 & 45. Default-denies empty grants, sensitive actions, and unknown module/action names', () => {
      const noRoleActor = makeActor({});
      expect(hasModulePermission(noRoleActor, 'leads', 'view')).toBe(false);
      expect(() => assertModulePermission(noRoleActor, 'leads', 'view')).toThrow();
      expect(hasSensitivePermission(noRoleActor, 'finance:void_invoice')).toBe(false);
      expect(() =>
        assertSensitivePermission(noRoleActor, 'finance:void_invoice')
      ).toThrow();

      expect(
        hasModulePermission(
          noRoleActor,
          'unknown_module' as PermissionModuleId,
          'view'
        )
      ).toBe(false);
      expect(
        hasModulePermission(
          noRoleActor,
          'leads',
          'unknown_action' as PermissionAction
        )
      ).toBe(false);
    });
  });

  describe('F. ReBAC Resource Policies', () => {
    it('46–48. Leads & Tasks enforce ownership, assigned, and team scopes', () => {
      const empId = 'emp-sales-1';
      const salesRep = makeActor({
        employeeId: empId,
        modules: {
          leads: { actions: ['view', 'edit'], scope: 'assigned' },
          tasks: { actions: ['view'], scope: 'team' },
        },
      });

      expect(
        canAccessLead(salesRep, { assignedToEmployeeId: empId }, 'view')
      ).toBe(true);
      expect(
        canAccessLead(salesRep, { assignedToEmployeeId: 'emp-other' }, 'view')
      ).toBe(false);

      expect(
        canAccessTask(
          salesRep,
          { teamId: 'team-alpha' },
          'view',
          { teamIds: ['team-alpha'] }
        )
      ).toBe(true);
      expect(
        canAccessTask(
          salesRep,
          { teamId: 'team-beta' },
          'view',
          { teamIds: ['team-alpha'] }
        )
      ).toBe(false);
    });

    it('49. Projects enforce project manager and team membership', () => {
      const dev = makeActor({
        employeeId: 'emp-dev-1',
        modules: {
          projects: { actions: ['view'], scope: 'assigned' },
        },
      });

      expect(
        canAccessProject(dev, { teamMemberIds: ['emp-dev-1'] }, 'view')
      ).toBe(true);
      expect(
        canAccessProject(dev, { teamMemberIds: ['emp-dev-2'] }, 'view')
      ).toBe(false);
    });

    it('50 & 51. Internal Chat denies non-members, including SUPER_ADMIN without membership', () => {
      const superAdmin = makeActor({
        primaryRole: 'SUPER_ADMIN',
        modules: {
          chat: { actions: ['view', 'create'], scope: 'all' },
        },
      });

      expect(canAccessChatConversation(superAdmin, false)).toBe(false);
      expect(canAccessChatConversation(superAdmin, true)).toBe(true);
    });

    it('52–54. Confidential HR, Finance sensitive actions, and Candidate private notes require explicit sensitive grants', () => {
      const financeOfficer = makeActor({
        primaryRole: 'FINANCE',
        modules: {
          invoices: { actions: ['view', 'create', 'edit'], scope: 'all' },
          payments: { actions: ['view', 'create'], scope: 'all' },
          hr_records: { actions: ['view'], scope: 'all' },
          resumes: { actions: ['view'], scope: 'all' },
        },
        sensitiveGrants: ['finance:record_payment'],
      });

      expect(
        canAccessFinanceRecord(
          financeOfficer,
          {},
          'payments',
          'create',
          'finance:record_payment'
        )
      ).toBe(true);
      expect(
        canAccessFinanceRecord(
          financeOfficer,
          {},
          'payments',
          'create',
          'finance:reverse_payment'
        )
      ).toBe(false);

      expect(
        canAccessEmployeeConfidential(financeOfficer, 'hr:view_compensation')
      ).toBe(false);

      expect(
        canAccessCandidateRecord(
          financeOfficer,
          {},
          { includeRestrictedNotes: true }
        )
      ).toBe(false);
    });
  });
});

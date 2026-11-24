/**
 * Dream Byte Solutions — Roles & Permissions Deterministic Test Suite
 * Phase 2 — Step 2.16A Verification
 *
 * Usage: npx tsx src/lib/runPermissionTests.ts
 */

import {
  INITIAL_ROLES,
  INITIAL_EMPLOYEE_ASSIGNMENTS,
  INITIAL_PERMISSION_HISTORY,
} from '../mocks/permissions';
import {
  getAssignedRoles,
  hasPermission,
  canAccessModule,
  hasSensitivePermission,
  getEffectivePermissions,
  getPermissionScope,
  canAccessRecord,
  derivePermissionsKpis,
} from './permissionSelectors';
import {
  CRMRole,
  EmployeeRoleAssignment,
  PermissionChangeEvent,
} from '../types/permissions';
import { CRM_MODULE_REGISTRY, SENSITIVE_PERMISSIONS_REGISTRY } from './permissionRegistry';

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, testName: string, extra?: string) {
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passCount++;
  } else {
    console.error(`❌ [FAIL] ${testName}${extra ? ` - ${extra}` : ''}`);
    failCount++;
  }
}

console.log('================================================================');
console.log('  DREAM BYTE SOLUTIONS — ROLES & PERMISSIONS VERIFICATION SUITE');
console.log('================================================================\n');

// Test 1: Exactly 6 System Roles exist
const systemRoles = INITIAL_ROLES.filter((r) => r.isSystem || r.type === 'System');
assert(
  systemRoles.length === 6,
  'Test 1: Exactly 6 Predefined System Roles exist',
  `Found ${systemRoles.length}`
);

// Test 2: System roles have exact canonical IDs
const expectedSystemRoleIds = [
  'SUPER_ADMIN',
  'SALES_MANAGER',
  'PROJECT_MANAGER',
  'EMPLOYEE',
  'HR',
  'FINANCE',
];
const hasAllSystemRoleIds = expectedSystemRoleIds.every((id) =>
  systemRoles.some((r) => r.id === id)
);
assert(
  hasAllSystemRoleIds,
  'Test 2: All 6 canonical system role IDs are present',
  expectedSystemRoleIds.join(', ')
);

// Test 3: System roles are marked as non-deletable
const allSystemRolesNonDeletable = systemRoles.every(
  (r) => (r.isSystem === true || r.type === 'System') && r.status === 'Active' && r.isProtected === true
);
assert(
  allSystemRolesNonDeletable,
  'Test 3: System roles are active and immutable against structural deletion'
);

// Test 4: All 12 canonical employees are initialized with role assignments
assert(
  INITIAL_EMPLOYEE_ASSIGNMENTS.length === 12,
  'Test 4: Exactly 12 canonical employees have role assignments',
  `Found ${INITIAL_EMPLOYEE_ASSIGNMENTS.length}`
);

// Test 5: Super Admin (emp-aditya) has full company-wide access to all 23 modules
const superAdminEff = getEffectivePermissions('emp-aditya', INITIAL_EMPLOYEE_ASSIGNMENTS, INITIAL_ROLES);
const superAdminAllModules = CRM_MODULE_REGISTRY.every((mod) => {
  const perm = superAdminEff.moduleAccess[mod.id];
  return perm && perm.actions.length > 0 && perm.scope === 'all';
});
assert(
  superAdminAllModules,
  'Test 5: Super Admin has full company-wide access to all 23 CRM modules'
);

// Test 6: Super Admin holds all sensitive privileged permissions
const allSensitiveIds = SENSITIVE_PERMISSIONS_REGISTRY.map((s) => s.id);
const superAdminHasAllSensitive = allSensitiveIds.every((id) =>
  superAdminEff.sensitiveGrants.includes(id)
);
assert(
  superAdminHasAllSensitive,
  'Test 6: Super Admin has all sensitive administrative grants'
);

// Test 7: Sales Manager (emp-priya) access boundaries
const salesEff = getEffectivePermissions('emp-priya', INITIAL_EMPLOYEE_ASSIGNMENTS, INITIAL_ROLES);
assert(
  salesEff.moduleAccess['leads']?.actions.includes('create') &&
    salesEff.moduleAccess['deals']?.actions.includes('approve') &&
    salesEff.moduleAccess['quotations']?.actions.includes('create'),
  'Test 7A: Sales Manager has lead creation, deal approval and quote authoring'
);
assert(
  !salesEff.moduleAccess['hr_records']?.actions.includes('view') &&
    !salesEff.moduleAccess['invoices']?.actions.includes('create') &&
    !salesEff.sensitiveGrants.includes('finance:issue_invoice'),
  'Test 7B: Sales Manager is segregated from confidential HR and tax invoice issuance'
);

// Test 8: Finance (emp-kavita) access boundaries
const finEff = getEffectivePermissions('emp-kavita', INITIAL_EMPLOYEE_ASSIGNMENTS, INITIAL_ROLES);
assert(
  finEff.moduleAccess['invoices']?.actions.includes('create') &&
    finEff.moduleAccess['payments']?.actions.includes('create') &&
    finEff.sensitiveGrants.includes('finance:record_payment'),
  'Test 8A: Finance has invoice creation, payment recording and ledger access'
);
assert(
  !finEff.sensitiveGrants.includes('finance:reverse_payment'),
  'Test 8B: Finance officer cannot reverse recorded payments (Critical risk segregation of duties)'
);

// Test 9: Standard Employee (emp-rahul) baseline default-deny
const empEff = getEffectivePermissions('emp-rahul', INITIAL_EMPLOYEE_ASSIGNMENTS, INITIAL_ROLES);
assert(
  empEff.moduleAccess['tasks']?.actions.includes('view') &&
    empEff.moduleAccess['tasks']?.scope === 'assigned',
  'Test 9A: Standard Employee has task visibility with assigned scope'
);
assert(
  !empEff.moduleAccess['finance_overview']?.actions.includes('view') &&
    !empEff.moduleAccess['hr_records']?.actions.includes('view') &&
    empEff.sensitiveGrants.length === 0,
  'Test 9B: Standard Employee has zero sensitive grants and cannot view finance or HR'
);

// Test 10: Multi-role Additive Union evaluation (emp-arjun has EMPLOYEE + role-qa-lead)
const arjunRoles = getAssignedRoles('emp-arjun', INITIAL_EMPLOYEE_ASSIGNMENTS, INITIAL_ROLES);
assert(
  arjunRoles.length === 2,
  'Test 10A: emp-arjun holds dual roles (EMPLOYEE + role-qa-lead)'
);
const arjunEff = getEffectivePermissions('emp-arjun', INITIAL_EMPLOYEE_ASSIGNMENTS, INITIAL_ROLES);
assert(
  arjunEff.moduleAccess['projects']?.actions.includes('approve') &&
    arjunEff.moduleAccess['projects']?.scope === 'team',
  'Test 10B: Dual-role additive union grants project approval with team scope to emp-arjun'
);

// Test 11: Scope hierarchy ranking ('all' > 'team' > 'assigned' > 'own')
const testRole1: CRMRole = {
  id: 'r1',
  name: 'R1',
  description: '',
  type: 'Custom',
  isSystem: false,
  category: 'Custom',
  status: 'Active',
  isProtected: false,
  assignedEmployeeCount: 1,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  permissions: {
    projects: { actions: ['view'], scope: 'own' },
  },
  sensitiveGrants: [],
};
const testRole2: CRMRole = {
  id: 'r2',
  name: 'R2',
  description: '',
  type: 'Custom',
  isSystem: false,
  category: 'Custom',
  status: 'Active',
  isProtected: false,
  assignedEmployeeCount: 1,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  permissions: {
    projects: { actions: ['edit'], scope: 'team' },
  },
  sensitiveGrants: [],
};
const testAssignment: EmployeeRoleAssignment = {
  employeeId: 'emp-test',
  employeeName: 'Test Emp',
  department: 'Engineering',
  designation: 'Engineer',
  assignedRoleIds: ['r1', 'r2'],
  assignedRoles: [
    { roleId: 'r1', roleName: 'R1', assignedAt: '2026-01-01', assignedBy: 'Super Admin' },
    { roleId: 'r2', roleName: 'R2', assignedAt: '2026-01-01', assignedBy: 'Super Admin' },
  ],
  primaryRoleId: 'r1',
  status: 'Active',
  assignedAt: '2026-01-01',
  lastModifiedAt: '2026-01-01',
};
const testEff = getEffectivePermissions('emp-test', [testAssignment], [testRole1, testRole2]);
assert(
  testEff.moduleAccess['projects']?.scope === 'team' &&
    testEff.moduleAccess['projects']?.actions.includes('view') &&
    testEff.moduleAccess['projects']?.actions.includes('edit'),
  'Test 11: Additive union elevates scope to highest rank (team > own) and unions actions'
);

// Test 12: Inactive role does not contribute permissions
const inactiveRole: CRMRole = {
  ...testRole2,
  id: 'r2_inactive',
  status: 'Inactive',
};
const testAssignmentInactive: EmployeeRoleAssignment = {
  ...testAssignment,
  assignedRoleIds: ['r1', 'r2_inactive'],
  assignedRoles: [
    { roleId: 'r1', roleName: 'R1', assignedAt: '2026-01-01', assignedBy: 'Super Admin' },
    { roleId: 'r2_inactive', roleName: 'R2', assignedAt: '2026-01-01', assignedBy: 'Super Admin' },
  ],
};
const testEffInactive = getEffectivePermissions('emp-test', [testAssignmentInactive], [testRole1, inactiveRole]);
assert(
  testEffInactive.moduleAccess['projects']?.scope === 'own' &&
    !testEffInactive.moduleAccess['projects']?.actions.includes('edit'),
  'Test 12: Inactive role permissions are strictly ignored during evaluation'
);

// Test 13: ReBAC Record-Level Access Evaluation - 'own' scope
assert(
  canAccessRecord([testAssignment], [testRole1], 'emp-test', 'projects', 'view', { ownerId: 'emp-test' }),
  'Test 13A: ReBAC permits own-scope record when ownerId matches'
);
assert(
  !canAccessRecord([testAssignment], [testRole1], 'emp-test', 'projects', 'view', { ownerId: 'other-emp' }),
  'Test 13B: ReBAC denies own-scope record when ownerId does not match'
);

// Test 14: ReBAC Record-Level Access Evaluation - 'assigned' scope
const assignedRole: CRMRole = {
  id: 'r_assigned',
  name: 'RA',
  description: '',
  type: 'Custom',
  isSystem: false,
  category: 'Custom',
  status: 'Active',
  isProtected: false,
  assignedEmployeeCount: 1,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  permissions: {
    tasks: { actions: ['view'], scope: 'assigned' },
  },
  sensitiveGrants: [],
};
const assignedAssignment: EmployeeRoleAssignment = {
  employeeId: 'emp-test',
  employeeName: 'Test Emp',
  department: 'Engineering',
  designation: 'Engineer',
  assignedRoleIds: ['r_assigned'],
  assignedRoles: [{ roleId: 'r_assigned', roleName: 'RA', assignedAt: '2026-01-01', assignedBy: 'Admin' }],
  primaryRoleId: 'r_assigned',
  status: 'Active',
  assignedAt: '2026-01-01',
  lastModifiedAt: '2026-01-01',
};
assert(
  canAccessRecord([assignedAssignment], [assignedRole], 'emp-test', 'tasks', 'view', { assignedStaffIds: ['emp-test', 'emp-other'] }),
  'Test 14A: ReBAC permits assigned-scope record when employee is in assignedStaffIds'
);
assert(
  !canAccessRecord([assignedAssignment], [assignedRole], 'emp-test', 'tasks', 'view', { assignedStaffIds: ['emp-other'] }),
  'Test 14B: ReBAC denies assigned-scope record when employee is not in assignedStaffIds'
);

// Test 15: ReBAC Record-Level Access Evaluation - 'team' scope
assert(
  canAccessRecord([testAssignment], [testRole1, testRole2], 'emp-test', 'projects', 'edit', { teamId: 'Engineering' }),
  'Test 15A: ReBAC permits team-scope record when team matches employee department'
);
assert(
  !canAccessRecord([testAssignment], [testRole1, testRole2], 'emp-test', 'projects', 'edit', { teamId: 'Sales' }),
  'Test 15B: ReBAC denies team-scope record when team does not match employee department'
);

// Test 16: ReBAC Record-Level Access Evaluation - 'all' scope
assert(
  canAccessRecord(INITIAL_EMPLOYEE_ASSIGNMENTS, INITIAL_ROLES, 'emp-aditya', 'invoices', 'view', { teamId: 'Finance', ownerId: 'emp-kavita' }),
  'Test 16: Super Admin company-wide all-scope accesses records across any department or owner'
);

// Test 17: KPI derivation accuracy
const kpis = derivePermissionsKpis(INITIAL_ROLES, INITIAL_EMPLOYEE_ASSIGNMENTS, INITIAL_PERMISSION_HISTORY);
assert(
  kpis.totalRoles === INITIAL_ROLES.length,
  'Test 17A: KPI totalRoles matches roles count',
  `Expected ${INITIAL_ROLES.length}, got ${kpis.totalRoles}`
);
assert(
  kpis.customRoles === INITIAL_ROLES.filter((r) => !r.isSystem && r.type !== 'System').length,
  'Test 17B: KPI customRoles count matches non-system roles',
  `Expected ${INITIAL_ROLES.filter((r) => !r.isSystem && r.type !== 'System').length}, got ${kpis.customRoles}`
);
assert(
  kpis.employeesWithAssignedRoles === 12 && kpis.employeesWithoutRoleAssignment === 0,
  'Test 17C: KPI reflects 12 assigned employees with zero unassigned'
);

// Test 18: Last Super Admin safety guard simulation
const superAdminAssignments = INITIAL_EMPLOYEE_ASSIGNMENTS.filter((a) =>
  a.assignedRoleIds.includes('SUPER_ADMIN')
);
assert(
  superAdminAssignments.length === 1 && superAdminAssignments[0].employeeId === 'emp-aditya',
  'Test 18: Sole active Super Admin is emp-aditya (Safety guard prohibits revocation)'
);

// Test 19: All 24 CRM modules registered
assert(
  CRM_MODULE_REGISTRY.length === 24,
  'Test 19: Centralized registry contains all 24 CRM modules',
  `Found ${CRM_MODULE_REGISTRY.length}`
);

// Test 20: High security module flags correctly placed
const highSecurityModules = CRM_MODULE_REGISTRY.filter((m) => m.isHighSecurity).map((m) => m.id);
const expectedHighSecurity = [
  'chat',
  'quotations',
  'hr_records',
  'hr_documents',
  'resumes',
  'attendance',
  'invoices',
  'payments',
  'finance_overview',
  'super_admin',
  'permissions',
  'audit_logs',
  'settings',
];
const matchesHighSecurity = expectedHighSecurity.every((id) => highSecurityModules.includes(id));
assert(
  matchesHighSecurity,
  'Test 20: High security confidential modules properly flagged',
  highSecurityModules.join(', ')
);

console.log('\n================================================================');
console.log(`  VERIFICATION RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}

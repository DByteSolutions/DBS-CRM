/**
 * Dream Byte Solutions — Roles & Permissions Governance Types
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

import { UserRole } from '@dream-byte/shared';

export type SystemRoleId = UserRole;

export type RoleType = 'System' | 'Custom';

export type RoleStatus = 'Active' | 'Inactive';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export'
  | 'assign'
  | 'manage';

export const PERMISSION_ACTIONS: readonly PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'export',
  'assign',
  'manage',
] as const;

export type DataAccessScope = 'own' | 'assigned' | 'team' | 'all';

export const DATA_ACCESS_SCOPES: readonly DataAccessScope[] = [
  'own',
  'assigned',
  'team',
  'all',
] as const;

export type SensitivePermission =
  // Finance
  | 'finance:view_summary'
  | 'finance:create_quotation'
  | 'finance:approve_quotation'
  | 'finance:create_invoice'
  | 'finance:issue_invoice'
  | 'finance:record_payment'
  | 'finance:reverse_payment'
  | 'finance:void_invoice'
  | 'finance:export_records'
  // HR
  | 'hr:view_record'
  | 'hr:edit_employment'
  | 'hr:view_compensation'
  | 'hr:update_compensation'
  | 'hr:view_confidential_notes'
  | 'hr:review_documents'
  | 'hr:manage_metadata'
  // Recruitment
  | 'recruitment:view_candidates'
  | 'recruitment:add_candidate'
  | 'recruitment:edit_candidate'
  | 'recruitment:manage_stages'
  | 'recruitment:view_restricted_notes'
  | 'recruitment:export_metadata'
  // Administration
  | 'admin:view_dashboard'
  | 'admin:manage_roles'
  | 'admin:assign_roles'
  | 'admin:view_history';

export interface ModulePermissionRule {
  moduleId: string;
  actions: PermissionAction[];
  scope: DataAccessScope;
}

export interface CRMRole {
  id: string; // 'SUPER_ADMIN' or 'role-custom-...'
  name: string;
  description: string;
  type: RoleType;
  isSystem?: boolean; // Convenience flag: true if type === 'System'
  category: string; // 'Executive' | 'Sales & Commercial' | 'Engineering & Delivery' | 'Human Resources' | 'Finance & Billing' | 'Custom'
  status: RoleStatus;
  isProtected: boolean; // True for system roles
  permissions: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }>;
  sensitiveGrants: SensitivePermission[];
  assignedEmployeeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AssignedRoleRef {
  roleId: string;
  roleName: string;
  assignedAt: string;
  assignedBy: string;
}

export interface EmployeeRoleAssignment {
  employeeId: string; // Canonical e.g. 'emp-aditya'
  employeeName: string;
  department: string;
  designation: string;
  primaryRoleId: string;
  assignedRoleIds: string[];
  assignedRoles: AssignedRoleRef[];
  status: 'Active' | 'On Leave' | 'Probation' | 'Notice Period' | 'Inactive';
  assignedAt: string;
  lastModifiedAt: string;
}

export type PermissionChangeAction =
  | 'Role Created'
  | 'Role Updated'
  | 'Role Deactivated'
  | 'Role Activated'
  | 'Role Deleted'
  | 'Role Duplicated'
  | 'Permissions Modified'
  | 'Role Assigned'
  | 'Role Removed'
  | 'Primary Role Changed';

export interface PermissionChangeEvent {
  id: string;
  actorId: string;
  actorName: string;
  targetType: 'Role' | 'Employee' | 'Permission';
  targetId: string;
  targetName: string;
  action: PermissionChangeAction;
  actionType?: string; // Machine-readable uppercase e.g. 'CREATE_ROLE'
  details?: string; // Human-readable explanation
  description: string;
  previousValue?: string;
  newValue?: string;
  timestamp: string; // ISO / IST
}

export interface PermissionsKpiSummary {
  totalRoles: number;
  customRoles: number;
  employeesWithRoles: number;
  employeesWithAssignedRoles: number;
  employeesWithoutRoles: number;
  employeesWithoutRoleAssignment: number;
  activeRoles: number;
  recentChangesCount: number;
}

export interface AccessibleModuleSummary {
  moduleId: string;
  moduleName: string;
  category: string;
  actions: PermissionAction[];
  scope: DataAccessScope;
  scopeLabel: string;
}

export interface RestrictedModuleSummary {
  moduleId: string;
  moduleName: string;
  category: string;
  reason: string;
}

export interface SensitivePermissionEvaluation {
  permission: SensitivePermission;
  label: string;
  category: 'Finance' | 'HR' | 'Recruitment' | 'Administration';
  description: string;
  granted: boolean;
}

export interface EffectiveEmployeePermissions {
  employeeId: string;
  employeeName: string;
  roles: CRMRole[];
  accessibleModules: AccessibleModuleSummary[];
  restrictedModules: RestrictedModuleSummary[];
  sensitivePermissions: SensitivePermissionEvaluation[];
  moduleAccess: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }>;
  sensitiveGrants: SensitivePermission[];
}

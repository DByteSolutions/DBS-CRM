/**
 * Dream Byte Solutions — Shared Permission & Module Contracts
 * Phase 3 — Step 3.2: Canonical Permission Registry Alignment
 */

export type UserRole =
  | 'SUPER_ADMIN'
  | 'SALES_MANAGER'
  | 'PROJECT_MANAGER'
  | 'EMPLOYEE'
  | 'HR'
  | 'FINANCE';

export const USER_ROLES: readonly UserRole[] = [
  'SUPER_ADMIN',
  'SALES_MANAGER',
  'PROJECT_MANAGER',
  'EMPLOYEE',
  'HR',
  'FINANCE',
] as const;

export type RoleId = UserRole | (string & {});

/**
 * Canonical 24 CRM Module Identifiers (aligned 1-to-1 with frontend/src/lib/permissionRegistry.ts)
 */
export type PermissionModuleId =
  | 'dashboard'
  | 'calendar'
  | 'tasks'
  | 'chat'
  | 'data_collection'
  | 'leads'
  | 'daily_updates'
  | 'deals'
  | 'clients'
  | 'quotations'
  | 'projects'
  | 'teams'
  | 'reports'
  | 'hr_records'
  | 'hr_documents'
  | 'resumes'
  | 'attendance'
  | 'invoices'
  | 'payments'
  | 'finance_overview'
  | 'super_admin'
  | 'permissions'
  | 'audit_logs'
  | 'settings';

export const PERMISSION_MODULE_IDS: readonly PermissionModuleId[] = [
  'dashboard',
  'calendar',
  'tasks',
  'chat',
  'data_collection',
  'leads',
  'daily_updates',
  'deals',
  'clients',
  'quotations',
  'projects',
  'teams',
  'reports',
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
] as const;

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

export type PermissionScope = 'own' | 'assigned' | 'team' | 'all';

export const PERMISSION_SCOPES: readonly PermissionScope[] = [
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

export const SENSITIVE_PERMISSIONS: readonly SensitivePermission[] = [
  'finance:view_summary',
  'finance:create_quotation',
  'finance:approve_quotation',
  'finance:create_invoice',
  'finance:issue_invoice',
  'finance:record_payment',
  'finance:reverse_payment',
  'finance:void_invoice',
  'finance:export_records',
  'hr:view_record',
  'hr:edit_employment',
  'hr:view_compensation',
  'hr:update_compensation',
  'hr:view_confidential_notes',
  'hr:review_documents',
  'hr:manage_metadata',
  'recruitment:view_candidates',
  'recruitment:add_candidate',
  'recruitment:edit_candidate',
  'recruitment:manage_stages',
  'recruitment:view_restricted_notes',
  'recruitment:export_metadata',
  'admin:view_dashboard',
  'admin:manage_roles',
  'admin:assign_roles',
  'admin:view_history',
] as const;

export interface ModulePermissionGrant {
  actions: PermissionAction[];
  scope: PermissionScope;
}

export interface EffectiveGrants {
  modules: Partial<Record<PermissionModuleId, ModulePermissionGrant>>;
  sensitiveGrants: SensitivePermission[];
}

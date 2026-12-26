import {
  ActiveRoleAssignment,
  EffectiveGrants,
  PermissionAction,
  PermissionModuleId,
  UserRole,
} from '@dream-byte/shared';
import { NavItem } from '@/types/navigation';
import { ALL_NAV_ITEMS } from './navigation';

export const NAV_ID_TO_MODULE_MAP: Record<string, PermissionModuleId> = {
  dashboard: 'dashboard',
  leads: 'leads',
  'data-collection': 'data_collection',
  clients: 'clients',
  deals: 'deals',
  team: 'teams',
  tasks: 'tasks',
  calendar: 'calendar',
  projects: 'projects',
  chat: 'chat',
  reports: 'reports',
  // requests is intentionally not mapped to a module - visible to all roles initially
  'admin-dashboard': 'super_admin',
  'admin-accounts': 'super_admin',
  'admin-employees': 'hr_records',
  'admin-documents': 'hr_documents',
  'admin-resumes': 'resumes',
  'admin-attendance': 'attendance',
  'admin-finance': 'finance_overview',
  'admin-quotations': 'quotations',
  'admin-invoices': 'invoices',
  'admin-permissions': 'permissions',
  'admin-settings': 'settings',
  'admin-audit': 'audit_logs',
};

const ROUTE_PREFIX_MODULE_RULES: Array<{
  prefix: string;
  moduleId: PermissionModuleId;
}> = [
  // requests is intentionally not mapped - accessible to all roles initially
  { prefix: '/admin/employees', moduleId: 'hr_records' },
  { prefix: '/admin/documents', moduleId: 'hr_documents' },
  { prefix: '/admin/resumes', moduleId: 'resumes' },
  { prefix: '/admin/attendance', moduleId: 'attendance' },
  { prefix: '/admin/finance', moduleId: 'finance_overview' },
  { prefix: '/admin/quotations', moduleId: 'quotations' },
  { prefix: '/admin/invoices', moduleId: 'invoices' },
  { prefix: '/admin/permissions', moduleId: 'permissions' },
  { prefix: '/admin/settings', moduleId: 'settings' },
  { prefix: '/admin/audit', moduleId: 'audit_logs' },
  { prefix: '/admin/accounts', moduleId: 'super_admin' },
  { prefix: '/admin', moduleId: 'super_admin' },
  { prefix: '/dashboard', moduleId: 'dashboard' },
  { prefix: '/leads', moduleId: 'leads' },
  { prefix: '/data-collection', moduleId: 'data_collection' },
  { prefix: '/clients', moduleId: 'clients' },
  { prefix: '/deals', moduleId: 'deals' },
  { prefix: '/team', moduleId: 'teams' },
  { prefix: '/tasks', moduleId: 'tasks' },
  { prefix: '/calendar', moduleId: 'calendar' },
  { prefix: '/projects', moduleId: 'projects' },
  { prefix: '/chat', moduleId: 'chat' },
  { prefix: '/reports', moduleId: 'reports' },
];

export function getRequiredModuleForRoute(
  pathname: string
): PermissionModuleId | null {
  for (const rule of ROUTE_PREFIX_MODULE_RULES) {
    if (pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)) {
      return rule.moduleId;
    }
  }
  return null;
}

export function hasModuleViewPermission(
  effectiveGrants: EffectiveGrants | null | undefined,
  moduleId: PermissionModuleId
): boolean {
  if (!effectiveGrants) {
    return false;
  }
  const grant = effectiveGrants.modules[moduleId];
  return Boolean(grant && grant.actions.includes('view'));
}

export function hasModuleActionPermission(
  effectiveGrants: EffectiveGrants | null | undefined,
  moduleId: PermissionModuleId,
  action: PermissionAction
): boolean {
  if (!effectiveGrants) {
    return false;
  }
  const grant = effectiveGrants.modules[moduleId];
  return Boolean(grant && grant.actions.includes(action));
}

export function canAccessRoute(
  pathname: string,
  effectiveGrants: EffectiveGrants | null | undefined,
  primaryRole?: UserRole
): boolean {
  const requiredModule = getRequiredModuleForRoute(pathname);
  // Allow access to self-service routes (/requests, /my-attendance, /my-salary, /inquiries) for all authenticated users
  if (
    pathname === '/requests' ||
    pathname.startsWith('/requests/') ||
    pathname === '/my-attendance' ||
    pathname.startsWith('/my-attendance/') ||
    pathname === '/my-salary' ||
    pathname.startsWith('/my-salary/') ||
    pathname === '/inquiries' ||
    pathname.startsWith('/inquiries/')
  ) {
    return true;
  }
  if (!requiredModule) {
    return false;
  }
  if (!hasModuleViewPermission(effectiveGrants, requiredModule)) {
    return false;
  }
  if (primaryRole && primaryRole !== 'SUPER_ADMIN') {
    const matchingItem = ALL_NAV_ITEMS.find(
      (item) => item.href === pathname || (item.href !== '/dashboard' && item.href !== '/admin' && pathname.startsWith(`${item.href}/`))
    );
    if (matchingItem && !matchingItem.allowedRoles.includes(primaryRole)) {
      return false;
    }
  }
  return true;
}

export function filterNavByPermissions(
  items: readonly NavItem[],
  effectiveGrants: EffectiveGrants | null | undefined,
  primaryRole?: UserRole
): NavItem[] {
  if (!effectiveGrants) {
    return [];
  }
  return items.filter((item) => {
    if (primaryRole && primaryRole !== 'SUPER_ADMIN' && !item.allowedRoles.includes(primaryRole)) {
      return false;
    }
    const moduleId = NAV_ID_TO_MODULE_MAP[item.id];
    // Skip module permission check if no moduleId is mapped (e.g., for requests)
    if (!moduleId) {
      return true;
    }
    return hasModuleViewPermission(effectiveGrants, moduleId);
  });
}

const ROLE_PREFERRED_ROUTES: Record<UserRole, string[]> = {
  SUPER_ADMIN: ['/admin', '/dashboard'],
  SALES_MANAGER: ['/deals', '/leads', '/dashboard'],
  PROJECT_MANAGER: ['/projects', '/tasks', '/dashboard'],
  HR: ['/admin/employees', '/admin/attendance', '/dashboard'],
  FINANCE: ['/admin/finance', '/admin/invoices', '/dashboard'],
  EMPLOYEE: ['/dashboard', '/tasks', '/projects'],
};

/**
 * Selects a deterministic landing route that the authenticated user
 * actually has permission to view. Never routes to an unauthorized page.
 */
export function getDefaultLandingRoute(params: {
  primaryRole: UserRole;
  roleAssignments: readonly ActiveRoleAssignment[];
  effectiveGrants: EffectiveGrants;
}): string {
  const preferred = ROLE_PREFERRED_ROUTES[params.primaryRole] ?? ['/dashboard'];

  for (const candidate of preferred) {
    if (canAccessRoute(candidate, params.effectiveGrants, params.primaryRole)) {
      return candidate;
    }
  }

  for (const item of ALL_NAV_ITEMS) {
    if (canAccessRoute(item.href, params.effectiveGrants, params.primaryRole)) {
      return item.href;
    }
  }

  return '/dashboard';
}

const PUBLIC_AUTH_ROUTES = new Set([
  '/login',
  '/forgot-password',
  '/reset-password',
  '/setup-account',
]);

export function sanitizeReturnUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  const pathOnly = trimmed.split('?')[0].split('#')[0];
  if (PUBLIC_AUTH_ROUTES.has(pathOnly)) {
    return null;
  }
  return trimmed;
}

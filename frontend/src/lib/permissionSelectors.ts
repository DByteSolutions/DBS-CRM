/**
 * Dream Byte Solutions — Permission Selectors & Evaluation Engine
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 *
 * Implements dual RBAC + ReBAC additive union evaluation, default-deny policy,
 * data access scope resolution, and effective permission auditing.
 */

import {
  CRMRole,
  EmployeeRoleAssignment,
  PermissionChangeEvent,
  PermissionsKpiSummary,
  PermissionAction,
  DataAccessScope,
  SensitivePermission,
  EffectiveEmployeePermissions,
  AccessibleModuleSummary,
  RestrictedModuleSummary,
  SensitivePermissionEvaluation,
} from '@/types/permissions';
import {
  CRM_MODULE_REGISTRY,
  SENSITIVE_PERMISSIONS_REGISTRY,
  DATA_ACCESS_SCOPE_LABELS,
} from './permissionRegistry';

/**
 * Derive KPI counts for the Roles & Permissions Dashboard
 */
export function derivePermissionsKpis(
  roles: CRMRole[],
  assignments: EmployeeRoleAssignment[],
  history: PermissionChangeEvent[]
): PermissionsKpiSummary {
  const totalRoles = roles.length;
  const customRoles = roles.filter((r) => r.type === 'Custom').length;
  const activeRoles = roles.filter((r) => r.status === 'Active').length;

  const employeesWithRoles = assignments.filter((a) => {
    const roleIds = a.assignedRoleIds || (a.assignedRoles ? a.assignedRoles.map((r) => r.roleId) : []);
    return roleIds.length > 0;
  }).length;

  const employeesWithoutRoles = assignments.filter((a) => {
    const roleIds = a.assignedRoleIds || (a.assignedRoles ? a.assignedRoles.map((r) => r.roleId) : []);
    return roleIds.length === 0;
  }).length;

  return {
    totalRoles,
    customRoles,
    employeesWithRoles,
    employeesWithAssignedRoles: employeesWithRoles,
    employeesWithoutRoles,
    employeesWithoutRoleAssignment: employeesWithoutRoles,
    activeRoles,
    recentChangesCount: history.length,
  };
}

/**
 * Get all active CRMRole objects assigned to an employee
 */
export function getAssignedRoles(
  employeeId: string,
  assignments: EmployeeRoleAssignment[],
  roles: CRMRole[]
): CRMRole[] {
  const assignment = assignments.find((a) => a.employeeId === employeeId);
  if (!assignment) return [];

  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const roleIds = assignment.assignedRoleIds || (assignment.assignedRoles ? assignment.assignedRoles.map((r) => r.roleId) : []);
  return roleIds
    .map((rId) => roleMap.get(rId))
    .filter((r): r is CRMRole => Boolean(r && r.status === 'Active'));
}

/**
 * Check if an actor has coarse permission on a module action via Additive Union
 */
export function hasPermission(
  assignments: EmployeeRoleAssignment[],
  roles: CRMRole[],
  employeeId: string,
  moduleId: string,
  action: PermissionAction
): boolean {
  if (!employeeId || !moduleId || !action) return false;

  const activeRoles = getAssignedRoles(employeeId, assignments, roles);
  if (activeRoles.length === 0) return false;

  // Additive union: permitted if ANY active assigned role grants the action
  for (const role of activeRoles) {
    const modConfig = role.permissions[moduleId];
    if (modConfig && modConfig.actions.includes(action)) {
      return true;
    }
  }

  return false;
}

/**
 * Check if an actor can view/access a module at all
 */
export function canAccessModule(
  assignments: EmployeeRoleAssignment[],
  roles: CRMRole[],
  employeeId: string,
  moduleId: string
): boolean {
  return hasPermission(assignments, roles, employeeId, moduleId, 'view');
}

/**
 * Resolve maximum granted data access scope across assigned roles
 * Priority: all > team > assigned > own
 */
export function getPermissionScope(
  assignments: EmployeeRoleAssignment[],
  roles: CRMRole[],
  employeeId: string,
  moduleId: string
): DataAccessScope | null {
  const activeRoles = getAssignedRoles(employeeId, assignments, roles);
  if (activeRoles.length === 0) return null;

  const scopeRank: Record<DataAccessScope, number> = {
    own: 1,
    assigned: 2,
    team: 3,
    all: 4,
  };

  let highestScope: DataAccessScope | null = null;
  let highestRank = 0;

  for (const role of activeRoles) {
    const modConfig = role.permissions[moduleId];
    if (modConfig && modConfig.actions.length > 0) {
      const rank = scopeRank[modConfig.scope] || 0;
      if (rank > highestRank) {
        highestRank = rank;
        highestScope = modConfig.scope;
      }
    }
  }

  return highestScope;
}

/**
 * Check if actor possesses a specific sensitive permission grant
 */
export function hasSensitivePermission(
  assignments: EmployeeRoleAssignment[],
  roles: CRMRole[],
  employeeId: string,
  sensitivePermission: SensitivePermission
): boolean {
  const activeRoles = getAssignedRoles(employeeId, assignments, roles);
  for (const role of activeRoles) {
    if (role.sensitiveGrants.includes(sensitivePermission)) {
      return true;
    }
  }
  return false;
}

/**
 * Relationship-Based Access Control (ReBAC) Record Evaluation
 */
export function canAccessRecord(
  assignments: EmployeeRoleAssignment[],
  roles: CRMRole[],
  employeeId: string,
  moduleId: string,
  action: PermissionAction,
  record: {
    ownerEmployeeId?: string;
    ownerId?: string;
    assignedEmployeeId?: string;
    assignedStaffIds?: string[];
    teamId?: string;
    department?: string;
    createdById?: string;
  },
  actorContext?: {
    teamId?: string;
    department?: string;
  }
): boolean {
  // 1. RBAC check first
  if (!hasPermission(assignments, roles, employeeId, moduleId, action)) {
    return false;
  }

  // 2. ReBAC scope resolution
  const scope = getPermissionScope(assignments, roles, employeeId, moduleId);
  if (!scope) return false;

  if (scope === 'all') {
    return true;
  }

  // Resolved department / team check
  const assignment = assignments.find((a) => a.employeeId === employeeId);
  const employeeDept = actorContext?.department || assignment?.department;

  const isOwner =
    record.ownerEmployeeId === employeeId ||
    record.ownerId === employeeId ||
    record.createdById === employeeId;

  const isAssigned =
    record.assignedEmployeeId === employeeId ||
    (Array.isArray(record.assignedStaffIds) && record.assignedStaffIds.includes(employeeId));

  if (scope === 'team') {
    if (
      actorContext?.teamId &&
      record.teamId &&
      actorContext.teamId === record.teamId
    ) {
      return true;
    }
    if (
      employeeDept &&
      (record.department === employeeDept || record.teamId === employeeDept)
    ) {
      return true;
    }
    // Fallback to assigned/own check within team scope
    return isOwner || isAssigned;
  }

  if (scope === 'assigned') {
    return isOwner || isAssigned;
  }

  if (scope === 'own') {
    return isOwner;
  }

  return false;
}

/**
 * Generate a comprehensive effective permissions audit preview for an employee
 */
export function getEffectivePermissions(
  employeeId: string,
  assignments: EmployeeRoleAssignment[],
  roles: CRMRole[]
): EffectiveEmployeePermissions {
  const assignment = assignments.find((a) => a.employeeId === employeeId);
  const activeRoles = getAssignedRoles(employeeId, assignments, roles);

  const accessibleModules: AccessibleModuleSummary[] = [];
  const restrictedModules: RestrictedModuleSummary[] = [];

  for (const mod of CRM_MODULE_REGISTRY) {
    const actionsSet = new Set<PermissionAction>();
    let maxScope: DataAccessScope | null = null;
    const scopeRank: Record<DataAccessScope, number> = {
      own: 1,
      assigned: 2,
      team: 3,
      all: 4,
    };
    let currentRank = 0;

    for (const r of activeRoles) {
      const grant = r.permissions[mod.id];
      if (grant) {
        grant.actions.forEach((act) => actionsSet.add(act));
        const rRank = scopeRank[grant.scope] || 0;
        if (rRank > currentRank) {
          currentRank = rRank;
          maxScope = grant.scope;
        }
      }
    }

    if (actionsSet.size > 0 && maxScope) {
      accessibleModules.push({
        moduleId: mod.id,
        moduleName: mod.name,
        category: mod.category,
        actions: Array.from(actionsSet),
        scope: maxScope,
        scopeLabel: DATA_ACCESS_SCOPE_LABELS[maxScope].label,
      });
    } else {
      let reason = 'No role grant assigned for this functional area.';
      if (mod.isHighSecurity) {
        reason = 'Restricted domain requiring dedicated high-security role authorization.';
      }
      restrictedModules.push({
        moduleId: mod.id,
        moduleName: mod.name,
        category: mod.category,
        reason,
      });
    }
  }

  // Sensitive permissions evaluation
  const sensitivePermissions: SensitivePermissionEvaluation[] =
    SENSITIVE_PERMISSIONS_REGISTRY.map((sp) => {
      const granted = activeRoles.some((r) => r.sensitiveGrants.includes(sp.id));
      return {
        permission: sp.id,
        label: sp.label,
        category: sp.category,
        description: sp.description,
        granted,
      };
    });

  const moduleAccess: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }> = {};
  accessibleModules.forEach((m) => {
    moduleAccess[m.moduleId] = {
      actions: m.actions,
      scope: m.scope,
    };
  });

  const sensitiveGrants = sensitivePermissions
    .filter((sp) => sp.granted)
    .map((sp) => sp.permission);

  return {
    employeeId,
    employeeName: assignment?.employeeName || employeeId,
    roles: activeRoles,
    accessibleModules,
    restrictedModules,
    sensitivePermissions,
    moduleAccess,
    sensitiveGrants,
  };
}

/**
 * Filter roles by search keyword, type and status
 */
export function filterRoles(
  roles: CRMRole[],
  query: string,
  typeFilter: 'All' | 'System' | 'Custom',
  statusFilter: 'All' | 'Active' | 'Inactive'
): CRMRole[] {
  const q = query.trim().toLowerCase();

  return roles.filter((role) => {
    if (typeFilter !== 'All' && role.type !== typeFilter) {
      return false;
    }
    if (statusFilter !== 'All' && role.status !== statusFilter) {
      return false;
    }
    if (q) {
      const nameMatch = role.name.toLowerCase().includes(q);
      const descMatch = role.description.toLowerCase().includes(q);
      const catMatch = role.category.toLowerCase().includes(q);
      return nameMatch || descMatch || catMatch;
    }
    return true;
  });
}

/**
 * Filter employee assignments by search keyword, department and role
 */
export function filterAssignments(
  assignments: EmployeeRoleAssignment[],
  query: string,
  departmentFilter: string,
  roleFilter: string
): EmployeeRoleAssignment[] {
  const q = query.trim().toLowerCase();

  return assignments.filter((item) => {
    if (departmentFilter !== 'All' && item.department !== departmentFilter) {
      return false;
    }
    if (roleFilter !== 'All') {
      const hasRole = item.assignedRoleIds.includes(roleFilter);
      if (!hasRole) return false;
    }
    if (q) {
      const nameMatch = item.employeeName.toLowerCase().includes(q);
      const idMatch = item.employeeId.toLowerCase().includes(q);
      const desigMatch = item.designation.toLowerCase().includes(q);
      return nameMatch || idMatch || desigMatch;
    }
    return true;
  });
}

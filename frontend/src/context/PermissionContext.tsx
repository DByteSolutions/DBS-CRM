/**
 * Dream Byte Solutions — Centralized Roles & Permissions Context
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';
import {
  CRMRole,
  EmployeeRoleAssignment,
  PermissionChangeEvent,
  PermissionAction,
  DataAccessScope,
  SensitivePermission,
  EffectiveEmployeePermissions,
  PermissionsKpiSummary,
} from '@/types/permissions';
import {
  INITIAL_ROLES,
  INITIAL_EMPLOYEE_ASSIGNMENTS,
  INITIAL_PERMISSION_HISTORY,
} from '@/mocks/permissions';
import {
  derivePermissionsKpis,
  getAssignedRoles,
  hasPermission,
  canAccessModule,
  hasSensitivePermission,
  getEffectivePermissions,
  getPermissionScope,
} from '@/lib/permissionSelectors';
import { useRolePreview } from '@/context/RolePreviewContext';

interface CreateRolePayload {
  name: string;
  description: string;
  category?: string;
  templateRoleId?: string;
  initialEmployeeIds?: string[];
}

interface PermissionContextValue {
  roles: CRMRole[];
  assignments: EmployeeRoleAssignment[];
  history: PermissionChangeEvent[];
  kpis: PermissionsKpiSummary;

  // Role Management
  createRole: (payload: CreateRolePayload) => { success: boolean; roleId?: string; error?: string };
  updateRole: (roleId: string, updates: { name?: string; description?: string; category?: string }) => { success: boolean; error?: string };
  toggleRoleStatus: (roleId: string) => { success: boolean; error?: string };
  deleteCustomRole: (roleId: string) => { success: boolean; error?: string };
  duplicateRole: (roleId: string, newRoleName: string) => { success: boolean; newRoleId?: string; error?: string };
  updateRolePermissions: (
    roleId: string,
    permissions: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }>,
    sensitiveGrants: SensitivePermission[],
    reason?: string
  ) => { success: boolean; error?: string };

  // Employee Assignment Management
  assignRoleToEmployee: (employeeId: string, roleId: string, isPrimary?: boolean) => { success: boolean; error?: string };
  removeEmployeeRole: (employeeId: string, roleId: string) => { success: boolean; error?: string };
  changePrimaryRole: (employeeId: string, roleId: string) => { success: boolean; error?: string };

  // Live Permission Evaluations
  checkPermission: (employeeId: string, moduleId: string, action: PermissionAction) => boolean;
  checkModuleAccess: (employeeId: string, moduleId: string) => boolean;
  checkSensitivePermission: (employeeId: string, sensitivePermission: SensitivePermission) => boolean;
  getEmployeeEffectivePermissions: (employeeId: string) => EffectiveEmployeePermissions;
  getEmployeeRoles: (employeeId: string) => CRMRole[];
  getEmployeeScope: (employeeId: string, moduleId: string) => DataAccessScope | null;

  // Active User Context
  currentUserEmployeeId: string;
  canManagePermissions: boolean;
}

const PermissionContext = createContext<PermissionContextValue | undefined>(undefined);

// Helper to format ISO timestamp in Asia/Kolkata
function getNowInKolkata(): string {
  const d = new Date();
  return d.toISOString();
}

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const { role: activePreviewRole } = useRolePreview();
  const [roles, setRoles] = useState<CRMRole[]>(INITIAL_ROLES);
  const [assignments, setAssignments] = useState<EmployeeRoleAssignment[]>(INITIAL_EMPLOYEE_ASSIGNMENTS);
  const [history, setHistory] = useState<PermissionChangeEvent[]>(INITIAL_PERMISSION_HISTORY);

  // Map preview role to canonical employee ID
  const currentUserEmployeeId = useMemo(() => {
    switch (activePreviewRole) {
      case 'SUPER_ADMIN':
        return 'emp-aditya';
      case 'SALES_MANAGER':
        return 'emp-priya';
      case 'PROJECT_MANAGER':
        return 'emp-rohan';
      case 'EMPLOYEE':
        return 'emp-ananya';
      case 'HR':
        return 'emp-neha';
      case 'FINANCE':
        return 'emp-vikram';
      default:
        return 'emp-aditya';
    }
  }, [activePreviewRole]);

  const canManagePermissions = activePreviewRole === 'SUPER_ADMIN';

  // Recalculate KPIs
  const kpis = useMemo(() => {
    return derivePermissionsKpis(roles, assignments, history);
  }, [roles, assignments, history]);

  // Recalculate role assigned counts
  const syncRoleCounts = (currentRoles: CRMRole[], currentAssignments: EmployeeRoleAssignment[]): CRMRole[] => {
    const counts: Record<string, number> = {};
    for (const a of currentAssignments) {
      for (const rId of a.assignedRoleIds) {
        counts[rId] = (counts[rId] || 0) + 1;
      }
    }
    return currentRoles.map((r) => ({
      ...r,
      assignedEmployeeCount: counts[r.id] || 0,
    }));
  };

  // 1. Create Custom Role
  const createRole = (payload: CreateRolePayload): { success: boolean; roleId?: string; error?: string } => {
    const trimmedName = payload.name.trim();
    if (!trimmedName) {
      return { success: false, error: 'Role name cannot be empty.' };
    }

    const existingName = roles.some(
      (r) => r.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (existingName) {
      return { success: false, error: `A role named "${trimmedName}" already exists.` };
    }

    const slug = trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const newRoleId = `role-custom-${slug}-${Date.now().toString().slice(-4)}`;

    let initialPermissions: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }> = {};
    let initialSensitive: SensitivePermission[] = [];

    // Optional copy-from template
    if (payload.templateRoleId) {
      const template = roles.find((r) => r.id === payload.templateRoleId);
      if (template) {
        initialPermissions = JSON.parse(JSON.stringify(template.permissions));
        initialSensitive = [...template.sensitiveGrants];
      }
    }

    const now = getNowInKolkata();
    const newRole: CRMRole = {
      id: newRoleId,
      name: trimmedName,
      description: payload.description.trim() || 'Custom organizational permission role.',
      type: 'Custom',
      category: payload.category || 'Custom',
      status: 'Active',
      isProtected: false,
      permissions: initialPermissions,
      sensitiveGrants: initialSensitive,
      assignedEmployeeCount: payload.initialEmployeeIds?.length || 0,
      createdAt: now.split('T')[0],
      updatedAt: now.split('T')[0],
    };

    // Update assignments if initial employees specified
    let nextAssignments = assignments;
    if (payload.initialEmployeeIds && payload.initialEmployeeIds.length > 0) {
      nextAssignments = assignments.map((a) => {
        if (payload.initialEmployeeIds?.includes(a.employeeId)) {
          if (!a.assignedRoleIds.includes(newRoleId)) {
            return {
              ...a,
              assignedRoleIds: [...a.assignedRoleIds, newRoleId],
              lastModifiedAt: now,
            };
          }
        }
        return a;
      });
      setAssignments(nextAssignments);
    }

    const updatedRoles = syncRoleCounts([...roles, newRole], nextAssignments);
    setRoles(updatedRoles);

    // Audit Event
    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Role',
      targetId: newRoleId,
      targetName: trimmedName,
      action: 'Role Created',
      description: `Created custom role "${trimmedName}" (${newRole.category}). Initial permissions: ${Object.keys(initialPermissions).length} modules.`,
      newValue: trimmedName,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true, roleId: newRoleId };
  };

  // 2. Update Role Information
  const updateRole = (
    roleId: string,
    updates: { name?: string; description?: string; category?: string }
  ): { success: boolean; error?: string } => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Role not found.' };
    }

    if (existing.isProtected && updates.name && updates.name !== existing.name) {
      return { success: false, error: 'System roles cannot be renamed to preserve architectural integrity.' };
    }

    const now = getNowInKolkata();
    const prevName = existing.name;
    const newName = updates.name?.trim() || existing.name;

    setRoles((prev) =>
      prev.map((r) => {
        if (r.id === roleId) {
          return {
            ...r,
            name: newName,
            description: updates.description?.trim() ?? r.description,
            category: updates.category ?? r.category,
            updatedAt: now.split('T')[0],
          };
        }
        return r;
      })
    );

    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Role',
      targetId: roleId,
      targetName: newName,
      action: 'Role Updated',
      description: `Updated role metadata for "${newName}".`,
      previousValue: prevName,
      newValue: newName,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true };
  };

  // 3. Toggle Role Status (Activate / Deactivate)
  const toggleRoleStatus = (roleId: string): { success: boolean; error?: string } => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Role not found.' };
    }

    if (roleId === 'SUPER_ADMIN') {
      return { success: false, error: 'The Super Administrator role cannot be deactivated.' };
    }

    const nextStatus = existing.status === 'Active' ? 'Inactive' : 'Active';
    const now = getNowInKolkata();

    setRoles((prev) =>
      prev.map((r) => (r.id === roleId ? { ...r, status: nextStatus, updatedAt: now.split('T')[0] } : r))
    );

    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Role',
      targetId: roleId,
      targetName: existing.name,
      action: nextStatus === 'Active' ? 'Role Activated' : 'Role Deactivated',
      description: `Role "${existing.name}" status changed to ${nextStatus}.`,
      previousValue: existing.status,
      newValue: nextStatus,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true };
  };

  // 4. Delete Custom Role
  const deleteCustomRole = (roleId: string): { success: boolean; error?: string } => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Role not found.' };
    }

    if (existing.isProtected || existing.type === 'System') {
      return { success: false, error: 'System roles cannot be deleted.' };
    }

    // Safety guard: check if any employees are currently assigned
    const assignedCount = assignments.filter((a) => a.assignedRoleIds.includes(roleId)).length;
    if (assignedCount > 0) {
      return {
        success: false,
        error: `Cannot delete role "${existing.name}". ${assignedCount} employee(s) are currently assigned to this role. Please reassign them first.`,
      };
    }

    setRoles((prev) => prev.filter((r) => r.id !== roleId));

    const now = getNowInKolkata();
    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Role',
      targetId: roleId,
      targetName: existing.name,
      action: 'Role Deleted',
      description: `Permanently removed custom role "${existing.name}".`,
      previousValue: existing.name,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true };
  };

  // 5. Duplicate Role
  const duplicateRole = (roleId: string, newRoleName: string): { success: boolean; newRoleId?: string; error?: string } => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Source role not found.' };
    }

    const trimmedName = newRoleName.trim();
    if (!trimmedName) {
      return { success: false, error: 'Duplicate role name cannot be empty.' };
    }

    const nameExists = roles.some((r) => r.name.toLowerCase() === trimmedName.toLowerCase());
    if (nameExists) {
      return { success: false, error: `A role named "${trimmedName}" already exists.` };
    }

    const slug = trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const newRoleId = `role-custom-${slug}-${Date.now().toString().slice(-4)}`;
    const now = getNowInKolkata();

    const cloned: CRMRole = {
      id: newRoleId,
      name: trimmedName,
      description: `Cloned from ${existing.name}. ${existing.description}`,
      type: 'Custom',
      category: existing.category,
      status: 'Active',
      isProtected: false,
      permissions: JSON.parse(JSON.stringify(existing.permissions)),
      sensitiveGrants: [...existing.sensitiveGrants],
      assignedEmployeeCount: 0,
      createdAt: now.split('T')[0],
      updatedAt: now.split('T')[0],
    };

    setRoles((prev) => [...prev, cloned]);

    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Role',
      targetId: newRoleId,
      targetName: trimmedName,
      action: 'Role Duplicated',
      description: `Cloned role "${trimmedName}" from template "${existing.name}". Assigned employees: 0.`,
      newValue: trimmedName,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true, newRoleId };
  };

  // 6. Update Role Permissions (Matrix Modification)
  const updateRolePermissions = (
    roleId: string,
    permissions: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }>,
    sensitiveGrants: SensitivePermission[],
    reason?: string
  ): { success: boolean; error?: string } => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Role not found.' };
    }

    const now = getNowInKolkata();
    const beforeCount = Object.keys(existing.permissions).length;
    const afterCount = Object.keys(permissions).length;

    setRoles((prev) =>
      prev.map((r) => {
        if (r.id === roleId) {
          return {
            ...r,
            permissions,
            sensitiveGrants,
            updatedAt: now.split('T')[0],
          };
        }
        return r;
      })
    );

    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Permission',
      targetId: roleId,
      targetName: existing.name,
      action: 'Permissions Modified',
      description: `Updated module-level permissions for role "${existing.name}". Modules configured: ${afterCount}. Sensitive grants: ${sensitiveGrants.length}.${reason ? ` Reason: ${reason}` : ''}`,
      previousValue: `${beforeCount} modules, ${existing.sensitiveGrants.length} sensitive`,
      newValue: `${afterCount} modules, ${sensitiveGrants.length} sensitive`,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true };
  };

  // 7. Assign Role to Employee
  const assignRoleToEmployee = (
    employeeId: string,
    roleId: string,
    isPrimary?: boolean
  ): { success: boolean; error?: string } => {
    const emp = assignments.find((a) => a.employeeId === employeeId);
    if (!emp) {
      return { success: false, error: 'Employee assignment record not found.' };
    }

    const targetRole = roles.find((r) => r.id === roleId);
    if (!targetRole) {
      return { success: false, error: 'Target role not found.' };
    }

    if (emp.assignedRoleIds.includes(roleId) && !isPrimary) {
      return { success: false, error: `Employee ${emp.employeeName} already possesses role "${targetRole.name}".` };
    }

    const now = getNowInKolkata();
    const nextRoleIds = emp.assignedRoleIds.includes(roleId)
      ? emp.assignedRoleIds
      : [...emp.assignedRoleIds, roleId];

    const nextPrimary = isPrimary ? roleId : emp.primaryRoleId || roleId;

    const nextAssignments = assignments.map((a) => {
      if (a.employeeId === employeeId) {
        return {
          ...a,
          assignedRoleIds: nextRoleIds,
          primaryRoleId: nextPrimary,
          lastModifiedAt: now,
        };
      }
      return a;
    });

    setAssignments(nextAssignments);
    setRoles((prev) => syncRoleCounts(prev, nextAssignments));

    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Employee',
      targetId: employeeId,
      targetName: emp.employeeName,
      action: 'Role Assigned',
      description: `Assigned role "${targetRole.name}" to ${emp.employeeName}${isPrimary ? ' (Set as Primary)' : ''}.`,
      newValue: targetRole.name,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true };
  };

  // 8. Remove Role from Employee
  const removeEmployeeRole = (
    employeeId: string,
    roleId: string
  ): { success: boolean; error?: string } => {
    const emp = assignments.find((a) => a.employeeId === employeeId);
    if (!emp) {
      return { success: false, error: 'Employee not found.' };
    }

    // Safety guard: Cannot remove the last Super Admin in the organization
    if (roleId === 'SUPER_ADMIN') {
      const superAdminCount = assignments.filter((a) => a.assignedRoleIds.includes('SUPER_ADMIN')).length;
      if (superAdminCount <= 1) {
        return {
          success: false,
          error: 'Safety Guard: Cannot remove the last active Super Administrator role from the organization.',
        };
      }
    }

    if (!emp.assignedRoleIds.includes(roleId)) {
      return { success: false, error: 'Employee does not possess this role.' };
    }

    const now = getNowInKolkata();
    const nextRoleIds = emp.assignedRoleIds.filter((rId) => rId !== roleId);
    const nextPrimary = emp.primaryRoleId === roleId ? nextRoleIds[0] || '' : emp.primaryRoleId;

    const nextAssignments = assignments.map((a) => {
      if (a.employeeId === employeeId) {
        return {
          ...a,
          assignedRoleIds: nextRoleIds,
          primaryRoleId: nextPrimary,
          lastModifiedAt: now,
        };
      }
      return a;
    });

    setAssignments(nextAssignments);
    setRoles((prev) => syncRoleCounts(prev, nextAssignments));

    const targetRole = roles.find((r) => r.id === roleId);
    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Employee',
      targetId: employeeId,
      targetName: emp.employeeName,
      action: 'Role Removed',
      description: `Removed role "${targetRole?.name || roleId}" from ${emp.employeeName}.`,
      previousValue: targetRole?.name || roleId,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true };
  };

  // 9. Change Primary Role
  const changePrimaryRole = (
    employeeId: string,
    roleId: string
  ): { success: boolean; error?: string } => {
    const emp = assignments.find((a) => a.employeeId === employeeId);
    if (!emp) {
      return { success: false, error: 'Employee not found.' };
    }

    if (!emp.assignedRoleIds.includes(roleId)) {
      return { success: false, error: 'Employee must be assigned to a role before setting it as primary.' };
    }

    const prevPrimary = emp.primaryRoleId;
    const now = getNowInKolkata();

    setAssignments((prev) =>
      prev.map((a) => (a.employeeId === employeeId ? { ...a, primaryRoleId: roleId, lastModifiedAt: now } : a))
    );

    const roleName = roles.find((r) => r.id === roleId)?.name || roleId;
    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: 'Aditya Sharma',
      targetType: 'Employee',
      targetId: employeeId,
      targetName: emp.employeeName,
      action: 'Primary Role Changed',
      description: `Changed primary role for ${emp.employeeName} to "${roleName}".`,
      previousValue: prevPrimary,
      newValue: roleId,
      timestamp: now,
    };
    setHistory((prev) => [event, ...prev]);

    return { success: true };
  };

  // Live evaluation helpers
  const checkPermission = (employeeId: string, moduleId: string, action: PermissionAction): boolean => {
    return hasPermission(assignments, roles, employeeId, moduleId, action);
  };

  const checkModuleAccess = (employeeId: string, moduleId: string): boolean => {
    return canAccessModule(assignments, roles, employeeId, moduleId);
  };

  const checkSensitivePermission = (employeeId: string, sensitivePermission: SensitivePermission): boolean => {
    return hasSensitivePermission(assignments, roles, employeeId, sensitivePermission);
  };

  const getEmployeeEffectivePermissions = (employeeId: string): EffectiveEmployeePermissions => {
    return getEffectivePermissions(employeeId, assignments, roles);
  };

  const getEmployeeRoles = (employeeId: string): CRMRole[] => {
    return getAssignedRoles(employeeId, assignments, roles);
  };

  const getEmployeeScope = (employeeId: string, moduleId: string): DataAccessScope | null => {
    return getPermissionScope(assignments, roles, employeeId, moduleId);
  };

  return (
    <PermissionContext.Provider
      value={{
        roles,
        assignments,
        history,
        kpis,
        createRole,
        updateRole,
        toggleRoleStatus,
        deleteCustomRole,
        duplicateRole,
        updateRolePermissions,
        assignRoleToEmployee,
        removeEmployeeRole,
        changePrimaryRole,
        checkPermission,
        checkModuleAccess,
        checkSensitivePermission,
        getEmployeeEffectivePermissions,
        getEmployeeRoles,
        getEmployeeScope,
        currentUserEmployeeId,
        canManagePermissions,
      }}
    >
      {children}
    </PermissionContext.Provider>
  );
}

export function usePermissions() {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error('usePermissions must be used within a PermissionProvider');
  }
  return context;
}

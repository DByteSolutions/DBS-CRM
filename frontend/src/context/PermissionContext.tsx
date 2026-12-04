/**
 * Dream Byte Solutions — Centralized Roles & Permissions Context
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { createContext, useCallback, useContext, useState, useMemo, useEffect } from 'react';
import { usePathname } from 'next/navigation';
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
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import { fetchEmployeeDirectory } from '@/lib/accountsApi';
import {
  assignBackendRole,
  createBackendRole,
  duplicateBackendRole,
  fetchRoleAssignments,
  fetchRoleHistory,
  fetchRolesDirectory,
  revokeBackendRoleAssignment,
  updateBackendRole,
  updateBackendRoleStatus,
} from '@/lib/rolesApi';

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
  isLoading: boolean;
  backendError: string | null;
  reloadPermissions: () => Promise<void>;

  // Role Management
  createRole: (payload: CreateRolePayload) => Promise<{ success: boolean; roleId?: string; error?: string }>;
  updateRole: (roleId: string, updates: { name?: string; description?: string; category?: string }) => Promise<{ success: boolean; error?: string }>;
  toggleRoleStatus: (roleId: string) => Promise<{ success: boolean; error?: string }>;
  deleteCustomRole: (roleId: string) => Promise<{ success: boolean; error?: string }>;
  duplicateRole: (roleId: string, newRoleName: string) => Promise<{ success: boolean; newRoleId?: string; error?: string }>;
  updateRolePermissions: (
    roleId: string,
    permissions: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }>,
    sensitiveGrants: SensitivePermission[],
    reason?: string
  ) => Promise<{ success: boolean; error?: string }>;

  // Employee Assignment Management
  assignRoleToEmployee: (employeeId: string, roleId: string, isPrimary?: boolean) => Promise<{ success: boolean; error?: string }>;
  removeEmployeeRole: (employeeId: string, roleId: string) => Promise<{ success: boolean; error?: string }>;
  changePrimaryRole: (employeeId: string, roleId: string) => Promise<{ success: boolean; error?: string }>;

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
  const { user, effectiveGrants, isAuthenticated, refreshSession } = useAuth();
  const [roles, setRoles] = useState<CRMRole[]>(INITIAL_ROLES);
  const [assignments, setAssignments] = useState<EmployeeRoleAssignment[]>(INITIAL_EMPLOYEE_ASSIGNMENTS);
  const [history, setHistory] = useState<PermissionChangeEvent[]>(INITIAL_PERMISSION_HISTORY);
  const [backendRoleIdMap, setBackendRoleIdMap] = useState<Record<string, string>>({});
  const [backendAssignmentIdMap, setBackendAssignmentIdMap] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  const currentUserEmployeeId = user?.employee.id ?? '';
  const currentActorName = user?.employee.fullName ?? 'Administrator';
  const canManagePermissions = Boolean(
    isAuthenticated &&
      effectiveGrants?.modules.permissions?.actions.includes('view')
  );
  const canViewHistory = Boolean(
    isAuthenticated &&
      effectiveGrants?.sensitiveGrants.includes('admin:view_history')
  );

  const formatApiError = (err: unknown, fallback: string): string => {
    if (err instanceof ApiClientError) {
      if (err.code === 'MFA_REQUIRED') {
        return 'MFA verification is required for this security operation. Please sign in with MFA.';
      }
      return err.message || fallback;
    }
    if (err instanceof Error && err.message) {
      return err.message;
    }
    return fallback;
  };

  const reloadFromBackend = useCallback(async () => {
    if (!isAuthenticated || !canManagePermissions) {
      return;
    }

    setIsLoading(true);
    setBackendError(null);
    try {
      const [backendRoles, backendAssignments, directoryEmployees] = await Promise.all([
        fetchRolesDirectory(),
        fetchRoleAssignments(),
        fetchEmployeeDirectory({ limit: 100 })
          .then((res) => res.items)
          .catch(() => []),
      ]);

      const roleIdLookup: Record<string, string> = {};
      const mappedRoles: CRMRole[] = backendRoles.map((r) => {
        const uiId = r.isSystem ? r.code : r.id;
        roleIdLookup[uiId] = r.id;
        return {
          id: uiId,
          name: r.name,
          description: r.description,
          type: r.type,
          category: r.category,
          status: r.status,
          isProtected: r.isProtected,
          permissions: r.permissions as CRMRole['permissions'],
          sensitiveGrants: r.sensitiveGrants as SensitivePermission[],
          assignedEmployeeCount: r.assignedCount,
          createdAt: r.createdAt ?? new Date().toISOString(),
          updatedAt: r.updatedAt ?? new Date().toISOString(),
        };
      });

      const assignIdLookup: Record<string, string> = {};
      const grouped = new Map<string, EmployeeRoleAssignment>();
      for (const a of backendAssignments) {
        const roleUiId = a.isSystem ? a.roleCode : a.roleId;
        assignIdLookup[`${a.employeeId}::${roleUiId}`] = a.id;
        const existing = grouped.get(a.employeeId);
        if (!existing) {
          grouped.set(a.employeeId, {
            employeeId: a.employeeId,
            employeeName: a.employeeName,
            department: a.department,
            designation: '',
            primaryRoleId: roleUiId,
            status: 'Active',
            assignedAt: a.assignedAt,
            lastModifiedAt: a.assignedAt,
            assignedRoleIds: [roleUiId],
            assignedRoles: [
              {
                roleId: roleUiId,
                roleName: a.roleName,
                assignedBy: 'Administrator',
                assignedAt: a.assignedAt,
              },
            ],
          });
        } else {
          if (a.isPrimary) {
            existing.primaryRoleId = roleUiId;
          }
          existing.assignedRoleIds.push(roleUiId);
          existing.assignedRoles.push({
            roleId: roleUiId,
            roleName: a.roleName,
            assignedBy: 'Administrator',
            assignedAt: a.assignedAt,
          });
        }
      }

      // Include employees without active role assignments so they can be assigned roles in UI
      for (const emp of directoryEmployees) {
        const existing = grouped.get(emp.id);
        if (!existing) {
          grouped.set(emp.id, {
            employeeId: emp.id,
            employeeName: emp.fullName,
            department: emp.department,
            designation: emp.designation,
            primaryRoleId: '',
            status: emp.employmentStatus === 'Active' ? 'Active' : 'Inactive',
            assignedAt: new Date().toISOString(),
            lastModifiedAt: new Date().toISOString(),
            assignedRoleIds: [],
            assignedRoles: [],
          });
        } else if (!existing.designation) {
          existing.designation = emp.designation;
        }
      }

      if (mappedRoles.length > 0) {
        setBackendRoleIdMap(roleIdLookup);
        setBackendAssignmentIdMap(assignIdLookup);
        setRoles(mappedRoles);
        setAssignments([...grouped.values()]);
      }

      if (canViewHistory && backendRoles.length > 0) {
        const historyLists = await Promise.all(
          backendRoles.slice(0, 12).map((r) =>
            fetchRoleHistory(r.id)
              .then((res) =>
                res.history.map((h): PermissionChangeEvent => ({
                  id: h.id,
                  actorId: h.actorRole,
                  actorName: h.actorRole,
                  targetType: 'Role',
                  targetId: r.isSystem ? r.code : r.id,
                  targetName: r.name,
                  action:
                    h.action === 'ROLE_CREATED'
                      ? 'Role Created'
                      : h.action === 'ROLE_DUPLICATED'
                      ? 'Role Duplicated'
                      : h.action === 'ROLE_PERMISSIONS_UPDATED'
                      ? 'Permissions Modified'
                      : h.action === 'ROLE_STATUS_CHANGED'
                      ? 'Role Updated'
                      : 'Role Updated',
                  description: `${h.action} on ${r.name} (req: ${h.requestId})`,
                  timestamp: h.timestamp,
                }))
              )
              .catch(() => [] as PermissionChangeEvent[])
          )
        );
        const mergedHistory = historyLists
          .flat()
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        if (mergedHistory.length > 0) {
          setHistory(mergedHistory);
        } else {
          setHistory([]);
        }
      }
    } catch (err) {
      setBackendError(formatApiError(err, 'Failed to load roles and permissions from server.'));
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, canManagePermissions, canViewHistory]);

  const pathname = usePathname();
  useEffect(() => {
    if (pathname?.startsWith('/admin')) {
      void reloadFromBackend();
    }
  }, [pathname, reloadFromBackend]);

  const resolveBackendRoleId = (uiRoleId: string): string => {
    return backendRoleIdMap[uiRoleId] || uiRoleId;
  };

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
  const createRole = async (
    payload: CreateRolePayload
  ): Promise<{ success: boolean; roleId?: string; error?: string }> => {
    const trimmedName = payload.name.trim();
    if (!trimmedName) {
      return { success: false, error: 'Role name cannot be empty.' };
    }

    if (isAuthenticated && canManagePermissions) {
      try {
        const templateBackendId = payload.templateRoleId
          ? resolveBackendRoleId(payload.templateRoleId)
          : undefined;
        const created = await createBackendRole({
          name: trimmedName,
          description:
            payload.description.trim() || 'Custom organizational permission role.',
          category: payload.category || 'Custom',
          templateRoleId: templateBackendId,
        });
        if (payload.initialEmployeeIds && payload.initialEmployeeIds.length > 0) {
          for (const empId of payload.initialEmployeeIds) {
            await assignBackendRole({
              employeeId: empId,
              roleId: created.role.id,
              isPrimary: false,
            });
          }
        }
        await reloadFromBackend();
        await refreshSession();
        return { success: true, roleId: created.role.id };
      } catch (err) {
        return {
          success: false,
          error: formatApiError(err, 'Failed to create custom role.'),
        };
      }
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

    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: currentActorName,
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
  const updateRole = async (
    roleId: string,
    updates: { name?: string; description?: string; category?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Role not found.' };
    }

    if (existing.isProtected && updates.name && updates.name !== existing.name) {
      return { success: false, error: 'System roles cannot be renamed to preserve architectural integrity.' };
    }

    if (isAuthenticated && canManagePermissions) {
      try {
        await updateBackendRole(resolveBackendRoleId(roleId), {
          name: updates.name?.trim(),
          description: updates.description?.trim(),
          category: updates.category,
        });
        await reloadFromBackend();
        await refreshSession();
        return { success: true };
      } catch (err) {
        return { success: false, error: formatApiError(err, 'Failed to update role.') };
      }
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
      actorName: currentActorName,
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
  const toggleRoleStatus = async (
    roleId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Role not found.' };
    }

    if (roleId === 'SUPER_ADMIN') {
      return { success: false, error: 'The Super Administrator role cannot be deactivated.' };
    }

    const nextStatus = existing.status === 'Active' ? 'Inactive' : 'Active';

    if (isAuthenticated && canManagePermissions) {
      try {
        await updateBackendRoleStatus(resolveBackendRoleId(roleId), nextStatus);
        await reloadFromBackend();
        await refreshSession();
        return { success: true };
      } catch (err) {
        return {
          success: false,
          error: formatApiError(err, 'Failed to update role status.'),
        };
      }
    }

    const now = getNowInKolkata();

    setRoles((prev) =>
      prev.map((r) => (r.id === roleId ? { ...r, status: nextStatus, updatedAt: now.split('T')[0] } : r))
    );

    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: currentActorName,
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

  // 4. Delete Custom Role (in backend, custom roles are deactivated rather than hard-deleted)
  const deleteCustomRole = async (
    roleId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Role not found.' };
    }

    if (existing.isProtected || existing.type === 'System') {
      return { success: false, error: 'System roles cannot be deleted.' };
    }

    const assignedCount = assignments.filter((a) => a.assignedRoleIds.includes(roleId)).length;
    if (assignedCount > 0) {
      return {
        success: false,
        error: `Cannot delete role "${existing.name}". ${assignedCount} employee(s) are currently assigned to this role. Please reassign them first.`,
      };
    }

    if (isAuthenticated && canManagePermissions) {
      try {
        await updateBackendRoleStatus(
          resolveBackendRoleId(roleId),
          'Inactive',
          'Deactivated custom role from directory'
        );
        await reloadFromBackend();
        await refreshSession();
        return { success: true };
      } catch (err) {
        return {
          success: false,
          error: formatApiError(err, 'Failed to deactivate custom role.'),
        };
      }
    }

    setRoles((prev) => prev.filter((r) => r.id !== roleId));

    const now = getNowInKolkata();
    const event: PermissionChangeEvent = {
      id: `pch-${Date.now()}`,
      actorId: currentUserEmployeeId,
      actorName: currentActorName,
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
  const duplicateRole = async (
    roleId: string,
    newRoleName: string
  ): Promise<{ success: boolean; newRoleId?: string; error?: string }> => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Source role not found.' };
    }

    const trimmedName = newRoleName.trim();
    if (!trimmedName) {
      return { success: false, error: 'Duplicate role name cannot be empty.' };
    }

    if (isAuthenticated && canManagePermissions) {
      try {
        const res = await duplicateBackendRole(resolveBackendRoleId(roleId), {
          name: trimmedName,
          description: `Duplicated from ${existing.name}`,
        });
        await reloadFromBackend();
        await refreshSession();
        return { success: true, newRoleId: res.role.id };
      } catch (err) {
        return {
          success: false,
          error: formatApiError(err, 'Failed to duplicate role.'),
        };
      }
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
      actorName: currentActorName,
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
  const updateRolePermissions = async (
    roleId: string,
    permissions: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }>,
    sensitiveGrants: SensitivePermission[],
    reason?: string
  ): Promise<{ success: boolean; error?: string }> => {
    const existing = roles.find((r) => r.id === roleId);
    if (!existing) {
      return { success: false, error: 'Role not found.' };
    }

    if (isAuthenticated && canManagePermissions) {
      try {
        await updateBackendRole(resolveBackendRoleId(roleId), {
          permissions,
          sensitiveGrants,
          reason,
        });
        await reloadFromBackend();
        await refreshSession();
        return { success: true };
      } catch (err) {
        return {
          success: false,
          error: formatApiError(err, 'Failed to update role permissions.'),
        };
      }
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
      actorName: currentActorName,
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
  const assignRoleToEmployee = async (
    employeeId: string,
    roleId: string,
    isPrimary?: boolean
  ): Promise<{ success: boolean; error?: string }> => {
    const emp = assignments.find((a) => a.employeeId === employeeId);
    if (!emp) {
      return { success: false, error: 'Employee assignment record not found.' };
    }

    const targetRole = roles.find((r) => r.id === roleId);
    if (!targetRole) {
      return { success: false, error: 'Target role not found.' };
    }

    if (isAuthenticated && canManagePermissions) {
      try {
        await assignBackendRole({
          employeeId,
          roleId: resolveBackendRoleId(roleId),
          isPrimary: Boolean(isPrimary),
        });
        await reloadFromBackend();
        await refreshSession();
        return { success: true };
      } catch (err) {
        return {
          success: false,
          error: formatApiError(err, 'Failed to assign role.'),
        };
      }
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
      actorName: currentActorName,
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
  const removeEmployeeRole = async (
    employeeId: string,
    roleId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const emp = assignments.find((a) => a.employeeId === employeeId);
    if (!emp) {
      return { success: false, error: 'Employee not found.' };
    }

    if (roleId === 'SUPER_ADMIN') {
      const superAdminCount = assignments.filter((a) => a.assignedRoleIds.includes('SUPER_ADMIN')).length;
      if (superAdminCount <= 1) {
        return {
          success: false,
          error: 'Safety Guard: Cannot remove the last active Super Administrator role from the organization.',
        };
      }
    }

    if (isAuthenticated && canManagePermissions) {
      const assignmentId = backendAssignmentIdMap[`${employeeId}::${roleId}`];
      if (!assignmentId) {
        return { success: false, error: 'Active role assignment record not found.' };
      }
      try {
        await revokeBackendRoleAssignment(assignmentId);
        await reloadFromBackend();
        await refreshSession();
        return { success: true };
      } catch (err) {
        return {
          success: false,
          error: formatApiError(err, 'Failed to revoke role assignment.'),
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
      actorName: currentActorName,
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
  const changePrimaryRole = async (
    employeeId: string,
    roleId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const emp = assignments.find((a) => a.employeeId === employeeId);
    if (!emp) {
      return { success: false, error: 'Employee not found.' };
    }

    if (!emp.assignedRoleIds.includes(roleId)) {
      return { success: false, error: 'Employee must be assigned to a role before setting it as primary.' };
    }

    if (isAuthenticated && canManagePermissions) {
      const assignmentId = backendAssignmentIdMap[`${employeeId}::${roleId}`];
      if (!assignmentId) {
        return { success: false, error: 'Active role assignment record not found.' };
      }
      try {
        await revokeBackendRoleAssignment(assignmentId);
        await assignBackendRole({
          employeeId,
          roleId: resolveBackendRoleId(roleId),
          isPrimary: true,
        });
        await reloadFromBackend();
        await refreshSession();
        return { success: true };
      } catch (err) {
        return {
          success: false,
          error: formatApiError(err, 'Failed to change primary role.'),
        };
      }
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
      actorName: currentActorName,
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
        isLoading,
        backendError,
        reloadPermissions: reloadFromBackend,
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

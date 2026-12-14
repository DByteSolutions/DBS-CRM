'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Crown,
  Database,
  History,
  KeyRound,
  Layers,
  LockKeyhole,
  MoreVertical,
  Monitor,
  Pencil,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Settings,
  TrendingUp,
  Users,
  UserRound,
  UserRoundCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';
import { usePermissions } from '@/context/PermissionContext';
import { PermissionsAccessRestricted } from '@/components/modules/permissions/PermissionsAccessRestricted';
import { PermissionMatrix } from '@/components/modules/permissions/PermissionMatrix';
import { EmployeeRoleDirectory } from '@/components/modules/permissions/EmployeeRoleDirectory';
import { EmployeeAccessPreview } from '@/components/modules/permissions/EmployeeAccessPreview';
import { PermissionsHistory } from '@/components/modules/permissions/PermissionsHistory';
import { AssignRoleModal } from '@/components/modules/permissions/AssignRoleModal';
import { RoleFormModal } from '@/components/modules/permissions/RoleFormModal';
import {
  assignBackendRole,
  BackendRoleAssignmentRecord,
  BackendRoleHistoryRecord,
  BackendRoleRecord,
  BackendRoleSummary,
  createBackendRole,
  fetchRoleAssignments,
  fetchRoleHistory,
  fetchRoleSummary,
  fetchRolesDirectory,
  revokeBackendRoleAssignment,
  updateBackendRole,
  updateBackendRoleStatus,
} from '@/lib/rolesApi';
import {
  EmployeeDirectoryRecord,
  fetchEmployeeDirectory,
} from '@/lib/accountsApi';
import {
  CRM_MODULE_REGISTRY,
  ModuleRegistryItem,
} from '@/lib/permissionRegistry';
import {
  DataAccessScope,
  PermissionAction,
  CRMRole,
} from '@/types/permissions';

type MainTab = 'roles' | 'templates' | 'assignment';
type DetailTab = 'permissions' | 'users' | 'details';
type PermissionMap = Record<
  string,
  { actions: PermissionAction[]; scope: DataAccessScope }
>;
type GroupDefinition = {
  name: string;
  modules: string[];
};

const ROLE_GROUPS: GroupDefinition[] = [
  { name: 'Workspace', modules: ['dashboard', 'calendar', 'chat'] },
  { name: 'Sales', modules: ['data_collection', 'leads', 'daily_updates', 'deals'] },
  { name: 'Clients & Delivery', modules: ['clients', 'projects', 'tasks'] },
  { name: 'Team & People', modules: ['teams', 'hr_records', 'hr_documents', 'attendance', 'resumes'] },
  { name: 'Finance', modules: ['finance_overview', 'quotations', 'invoices', 'payments'] },
  { name: 'Administration', modules: ['permissions', 'settings', 'audit_logs', 'super_admin'] },
  { name: 'Reports & Analytics', modules: ['reports'] },
];

const GROUP_ICONS: Record<string, LucideIcon> = {
  Workspace: Monitor,
  Sales: TrendingUp,
  'Clients & Delivery': Briefcase,
  'Team & People': Users,
  Finance: Database,
  Administration: Settings,
  'Reports & Analytics': BarChart3,
};

const VISIBLE_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'manage',
];
const ADVANCED_ACTIONS: PermissionAction[] = ['approve', 'export', 'assign'];

const ACTION_LABELS: Record<PermissionAction, string> = {
  view: 'View',
  create: 'Create',
  edit: 'Edit',
  delete: 'Delete',
  manage: 'Manage',
  approve: 'Approve',
  export: 'Export',
  assign: 'Assign',
};

const EMPTY_SUMMARY: BackendRoleSummary = {
  totalRoles: 0,
  assignedUsers: 0,
  systemRoles: 0,
  customRoles: 0,
};

function emptyPermissions(): PermissionMap {
  return Object.fromEntries(
    CRM_MODULE_REGISTRY.map((module) => [
      module.id,
      { actions: [], scope: module.defaultScope },
    ])
  );
}

function clonePermissions(source: BackendRoleRecord['permissions']): PermissionMap {
  const result = emptyPermissions();
  for (const [moduleId, grant] of Object.entries(source)) {
    result[moduleId] = { actions: [...grant.actions], scope: grant.scope };
  }
  return result;
}

function toDraftMap(
  source: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }>
): PermissionMap {
  return Object.fromEntries(
    Object.entries(source).map(([id, grant]) => [
      id,
      { actions: [...grant.actions], scope: grant.scope },
    ])
  );
}

function getModule(moduleId: string): ModuleRegistryItem | undefined {
  return CRM_MODULE_REGISTRY.find((module) => module.id === moduleId);
}

function getAssignmentsForRole(
  assignments: BackendRoleAssignmentRecord[],
  roleId: string
): BackendRoleAssignmentRecord[] {
  return assignments.filter((assignment) => assignment.roleId === roleId);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function formatDate(value?: string): string {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
}

function moduleGroups(): Array<{ name: string; modules: ModuleRegistryItem[] }> {
  const allModules = new Map(CRM_MODULE_REGISTRY.map((module) => [module.id, module]));
  const groups = ROLE_GROUPS.map((group) => ({
    name: group.name,
    modules: group.modules
      .map((id) => allModules.get(id))
      .filter((module): module is ModuleRegistryItem => Boolean(module)),
  }));
  const included = new Set(ROLE_GROUPS.flatMap((group) => group.modules));
  const remaining = CRM_MODULE_REGISTRY.filter((module) => !included.has(module.id));
  if (remaining.length) groups.push({ name: 'Other Modules', modules: remaining });
  return groups;
}

function PermissionGrid({
  permissions,
  readOnly,
  onToggle,
  compact = false,
}: {
  permissions: PermissionMap;
  readOnly: boolean;
  onToggle: (moduleId: string, action: PermissionAction) => void;
  compact?: boolean;
}) {
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
  const [showAdvancedActions, setShowAdvancedActions] = useState(false);
  const actions = showAdvancedActions
    ? [...VISIBLE_ACTIONS, ...ADVANCED_ACTIONS]
    : VISIBLE_ACTIONS;

  return (
    <div className="space-y-2">
      <label className="flex w-fit items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
        <input
          type="checkbox"
          checked={showAdvancedActions}
          onChange={(event) => setShowAdvancedActions(event.target.checked)}
          className="h-3.5 w-3.5 rounded border-slate-300 accent-blue-600"
        />
        Show advanced actions
      </label>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
      <table className={cn('w-full border-collapse text-sm', showAdvancedActions ? 'min-w-[900px]' : 'min-w-[690px]')}>
        <thead className="sticky top-0 z-[1] bg-slate-50 dark:bg-slate-800">
          <tr className="border-b border-slate-200 dark:border-slate-700">
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
              CRM Module
            </th>
            {actions.map((action) => (
              <th
                key={action}
                className="px-3 py-3 text-center text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {ACTION_LABELS[action]}
              </th>
            ))}
          </tr>
        </thead>
        {moduleGroups().map((group) => {
          const expanded = expandedGroups.includes(group.name);
          const GroupIcon = GROUP_ICONS[group.name] ?? Layers;
          return (
            <tbody key={group.name}>
              <tr className="border-b border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900">
                <td className={cn('px-4', compact ? 'py-2' : 'py-2.5')}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() =>
                      setExpandedGroups((current) =>
                        expanded
                          ? current.filter((name) => name !== group.name)
                          : [...current, group.name]
                      )
                    }
                    className="flex w-full items-center gap-2 text-left"
                  >
                    <GroupIcon className="h-4 w-4 shrink-0 text-slate-700 dark:text-slate-300" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-slate-900 dark:text-white">{group.name}</span>
                      <span className="mt-0.5 block truncate text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        {group.modules.map((module) => module.name).join(', ')}
                      </span>
                    </span>
                    <ChevronDown className={cn('h-4 w-4 shrink-0 text-slate-400 transition-transform', !expanded && '-rotate-90')} />
                  </button>
                </td>
                {actions.map((action) => {
                  const supportedModules = group.modules.filter((module) =>
                    module.supportedActions.includes(action)
                  );
                  const grantedCount = supportedModules.filter((module) =>
                    permissions[module.id]?.actions.includes(action)
                  ).length;
                  const fullyGranted =
                    supportedModules.length > 0 &&
                    grantedCount === supportedModules.length;
                  const partiallyGranted = grantedCount > 0 && !fullyGranted;
                  return (
                    <td key={action} className="px-3 py-2 text-center">
                      <span
                        aria-label={`${group.name}: ${ACTION_LABELS[action]} ${fullyGranted ? 'for all supported modules' : partiallyGranted ? 'for some supported modules' : 'not granted'}`}
                        className={cn(
                          'mx-auto flex h-4 w-4 items-center justify-center rounded border',
                          fullyGranted
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : partiallyGranted
                              ? 'border-blue-500 text-blue-600 dark:text-blue-300'
                              : 'border-slate-300 dark:border-slate-600'
                        )}
                      >
                        {fullyGranted ? <Check className="h-3 w-3" /> : partiallyGranted ? <span className="text-xs font-bold">-</span> : null}
                      </span>
                    </td>
                  );
                })}
              </tr>
              {expanded && group.modules.map((module) => {
                const grant = permissions[module.id] ?? {
                  actions: [],
                  scope: module.defaultScope,
                };
                return (
                  <tr
                    key={module.id}
                    className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                    title={module.description}
                  >
                    <td className={cn('pl-10 pr-4 text-slate-800 dark:text-slate-200', compact ? 'py-2' : 'py-2.5')}>
                      <span className="font-semibold">{module.name}</span>
                    </td>
                    {actions.map((action) => {
                      const supported = module.supportedActions.includes(action);
                      const checked = grant.actions.includes(action);
                      return (
                        <td key={action} className="px-3 py-2 text-center">
                          {supported ? (
                            <input
                              aria-label={`${module.name}: ${ACTION_LABELS[action]}`}
                              type="checkbox"
                              checked={checked}
                              disabled={readOnly}
                              onChange={() => onToggle(module.id, action)}
                              className="h-4 w-4 rounded border-slate-300 text-blue-600 accent-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-70 dark:border-slate-600"
                            />
                          ) : (
                            <span className="text-slate-300 dark:text-slate-700" aria-label="Not supported">-</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
      </div>
    </div>
  );
}

export function RolesPermissionsWorkspace() {
  const {
    canManagePermissions,
    roles: governanceRoles,
    assignments: governanceAssignments,
    reloadPermissions,
    deleteCustomRole,
  } = usePermissions();
  const [roles, setRoles] = useState<BackendRoleRecord[]>([]);
  const [summary, setSummary] = useState<BackendRoleSummary>(EMPTY_SUMMARY);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [mainTab, setMainTab] = useState<MainTab>('roles');
  const [detailTab, setDetailTab] = useState<DetailTab>('permissions');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleType, setRoleType] = useState<'All Roles' | 'System Roles' | 'Custom Roles'>('All Roles');
  const [roleStatus, setRoleStatus] = useState<'All Statuses' | 'Active' | 'Inactive'>('All Statuses');
  const [rolePage, setRolePage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [draftPermissions, setDraftPermissions] = useState<PermissionMap>({});
  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState('');
  const [createMode, setCreateMode] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [createRoleType, setCreateRoleType] = useState<'System Role' | 'Custom Role'>('Custom Role');
  const [createTemplateId, setCreateTemplateId] = useState('');
  const [createStatus, setCreateStatus] = useState<'Active' | 'Inactive'>('Active');
  const [createPermissions, setCreatePermissions] = useState<PermissionMap>(emptyPermissions);
  const [createError, setCreateError] = useState('');
  const [assignments, setAssignments] = useState<BackendRoleAssignmentRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeDirectoryRecord[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');
  const [assignmentRoleFilter, setAssignmentRoleFilter] = useState('All Roles');
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignEmployeeId, setAssignEmployeeId] = useState('');
  const [assignRoleId, setAssignRoleId] = useState('');
  const [assignError, setAssignError] = useState('');
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [matrixRoleIds, setMatrixRoleIds] = useState<string[]>([]);
  const [history, setHistory] = useState<BackendRoleHistoryRecord[]>([]);
  const [showAdvancedMatrix, setShowAdvancedMatrix] = useState(false);
  const [assignmentView, setAssignmentView] = useState<'directory' | 'preview' | 'role-assignments'>('directory');
  const [previewEmployeeId, setPreviewEmployeeId] = useState('');
  const [assignModalEmployeeId, setAssignModalEmployeeId] = useState('');
  const [contextAssignModalOpen, setContextAssignModalOpen] = useState(false);
  const [roleFormModalOpen, setRoleFormModalOpen] = useState(false);
  const [showFullHistory, setShowFullHistory] = useState(false);

  const selectedRole = roles.find((role) => role.id === selectedRoleId) ?? null;
  const selectedGovernanceRole: CRMRole | undefined = selectedRole
    ? governanceRoles.find(
        (role) => role.id === (selectedRole.isSystem ? selectedRole.code : selectedRole.id)
      )
    : undefined;

  useEffect(() => {
    setShowAdvancedMatrix(false);
  }, [selectedRoleId]);

  const loadRoles = useCallback(async (preferredRoleId?: string) => {
    setError('');
    try {
      const [roleList, roleSummary] = await Promise.all([
        fetchRolesDirectory(),
        fetchRoleSummary(),
      ]);
      setRoles(roleList);
      setSummary(roleSummary);
      setSelectedRoleId((current) => {
        const preferred = preferredRoleId ?? current;
        return roleList.some((role) => role.id === preferred)
          ? preferred
          : roleList[0]?.id ?? '';
      });
      return roleList;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load roles.');
      return [];
    }
  }, []);

  useEffect(() => {
    if (
      selectedRole &&
      selectedGovernanceRole &&
      selectedRole.updatedAt !== selectedGovernanceRole.updatedAt
    ) {
      void loadRoles(selectedRole.id);
    }
  }, [loadRoles, selectedGovernanceRole?.updatedAt, selectedRole?.id, selectedRole?.updatedAt]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([fetchRolesDirectory(), fetchRoleSummary()])
      .then(([roleList, roleSummary]) => {
        if (!active) return;
        setRoles(roleList);
        setSummary(roleSummary);
        setSelectedRoleId((current) =>
          roleList.some((role) => role.id === current)
            ? current
            : roleList[0]?.id ?? ''
        );
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load roles.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedRole) {
      setDraftPermissions({});
      return;
    }
    setDraftPermissions(clonePermissions(selectedRole.permissions));
    setDraftName(selectedRole.name);
    setDraftDescription(selectedRole.description);
    setEditing(false);
    setDetailTab('permissions');
  }, [selectedRoleId, selectedRole?.updatedAt]);

  const loadAssignments = useCallback(async () => {
    setAssignmentsLoading(true);
    try {
      const assignmentResult: BackendRoleAssignmentRecord[] = [];
      const employeeResult: EmployeeDirectoryRecord[] = [];
      const [firstAssignments, firstEmployees] = await Promise.all([
        fetchRoleAssignments(),
        fetchEmployeeDirectory({ page: 1, limit: 100, hasAccount: 'true' }),
      ]);
      assignmentResult.push(...firstAssignments);
      employeeResult.push(...firstEmployees.items);
      for (let page = 2; page <= firstEmployees.pagination.totalPages; page += 1) {
        const result = await fetchEmployeeDirectory({ page, limit: 100, hasAccount: 'true' });
        employeeResult.push(...result.items);
      }
      setAssignments(assignmentResult);
      setEmployees(employeeResult);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to load role assignments.');
    } finally {
      setAssignmentsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mainTab === 'roles' && detailTab === 'users') {
      void loadAssignments();
    }
  }, [mainTab, detailTab, selectedRoleId, loadAssignments]);

  useEffect(() => {
    if (mainTab === 'assignment') {
      void loadRoles(selectedRoleId);
      void loadAssignments();
    }
  }, [governanceAssignments, mainTab, loadAssignments, loadRoles, selectedRoleId]);

  useEffect(() => {
    if (mainTab !== 'roles' || detailTab !== 'details' || !selectedRole) return;
    let active = true;
    void fetchRoleHistory(selectedRole.id)
      .then((result) => {
        if (active) setHistory(result.history);
      })
      .catch(() => {
        if (active) setHistory([]);
      });
    return () => {
      active = false;
    };
  }, [mainTab, detailTab, selectedRoleId, selectedRole]);

  const visibleRoles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return roles.filter((role) => {
      const matchesSearch =
        !query ||
        role.name.toLowerCase().includes(query) ||
        role.description.toLowerCase().includes(query);
      const matchesType =
        roleType === 'All Roles' ||
        (roleType === 'System Roles' ? role.isSystem : !role.isSystem);
      const matchesStatus = roleStatus === 'All Statuses' || role.status === roleStatus;
      return matchesSearch && matchesType && matchesStatus;
    });
  }, [roles, search, roleType, roleStatus]);

  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(visibleRoles.length / pageSize));
  const pageRoles = visibleRoles.slice((rolePage - 1) * pageSize, rolePage * pageSize);

  useEffect(() => {
    setRolePage(1);
  }, [search, roleType, roleStatus]);

  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees]
  );

  const roleAssignments = selectedRole
    ? getAssignmentsForRole(assignments, selectedRole.id)
    : [];

  const filteredAssignments = useMemo(() => {
    const query = assignmentSearch.trim().toLowerCase();
    return assignments.filter((assignment) => {
      const employee = employeeById.get(assignment.employeeId);
      const matchesSearch =
        !query ||
        assignment.employeeName.toLowerCase().includes(query) ||
        assignment.employeeCode.toLowerCase().includes(query) ||
        assignment.roleName.toLowerCase().includes(query) ||
        (employee?.account?.email ?? employee?.workEmail ?? '').toLowerCase().includes(query);
      const matchesDepartment =
        departmentFilter === 'All Departments' ||
        assignment.department === departmentFilter;
      const matchesRole =
        assignmentRoleFilter === 'All Roles' ||
        assignment.roleId === assignmentRoleFilter;
      return matchesSearch && matchesDepartment && matchesRole;
    });
  }, [assignments, assignmentSearch, departmentFilter, assignmentRoleFilter, employeeById]);

  const departments = useMemo(
    () => ['All Departments', ...new Set(employees.map((employee) => employee.department).filter(Boolean))],
    [employees]
  );

  const togglePermission = (
    current: PermissionMap,
    moduleId: string,
    action: PermissionAction
  ): PermissionMap => {
    const module = getModule(moduleId);
    if (!module || !module.supportedActions.includes(action)) return current;
    const previous = current[moduleId] ?? {
      actions: [],
      scope: module.defaultScope,
    };
    const actions = new Set(previous.actions);
    if (actions.has(action)) {
      actions.delete(action);
      if (action === 'view') actions.clear();
    } else {
      actions.add(action);
      if (action !== 'view' && module.supportedActions.includes('view')) {
        actions.add('view');
      }
    }
    return {
      ...current,
      [moduleId]: { ...previous, actions: [...actions] },
    };
  };

  const handleDetailToggle = (moduleId: string, action: PermissionAction) => {
    setDraftPermissions((current) => togglePermission(current, moduleId, action));
  };

  const handleCreateToggle = (moduleId: string, action: PermissionAction) => {
    setCreatePermissions((current) => togglePermission(current, moduleId, action));
  };

  const applyBulkPermission = (action: string, target: 'edit' | 'create') => {
    const setPermissions = target === 'edit' ? setDraftPermissions : setCreatePermissions;
    const currentPermissions = target === 'edit' ? draftPermissions : createPermissions;
    if (action !== 'view' && !window.confirm(`Apply ${action === 'clear' ? 'clear all permissions' : `all ${action} permissions`} to this role?`)) {
      setBulkAction('');
      return;
    }
    if (action === 'clear') {
      setPermissions(emptyPermissions());
    } else {
      const updated = toDraftMap(currentPermissions);
      CRM_MODULE_REGISTRY.forEach((module) => {
        if (action === 'view') {
          if (module.supportedActions.includes('view')) {
            updated[module.id] = {
              ...updated[module.id],
            actions: [...new Set([...updated[module.id].actions, 'view' as PermissionAction])],
            };
          }
        } else if (module.supportedActions.includes(action as PermissionAction)) {
          updated[module.id] = {
            ...updated[module.id],
            actions: [...new Set([
              ...updated[module.id].actions,
              ...(module.supportedActions.includes('view') ? ['view' as PermissionAction] : []),
              action as PermissionAction,
            ])],
          };
        }
      });
      setPermissions(updated);
    }
    setBulkAction('');
  };

  const saveRoleChanges = async () => {
    if (!selectedRole || selectedRole.isSystem || selectedRole.isProtected) return;
    setSaving(true);
    setNotice('');
    try {
      const result = await updateBackendRole(selectedRole.id, {
        name: draftName.trim(),
        description: draftDescription.trim(),
        permissions: draftPermissions,
        sensitiveGrants: selectedRole.sensitiveGrants,
        reason: 'Updated from Roles & Permissions.',
      });
      setRoles((current) =>
        current.map((role) => (role.id === result.role.id ? result.role : role))
      );
      await reloadPermissions();
      setEditing(false);
      setNotice('Role changes saved.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to save role changes.');
    } finally {
      setSaving(false);
    }
  };

  const beginCreate = (template?: BackendRoleRecord) => {
    setCreateMode(true);
    setCreateName('');
    setCreateDescription('');
    setCreateRoleType('Custom Role');
    setCreateError('');
    setCreateStatus('Active');
    setCreateTemplateId(template?.id ?? '');
    setCreatePermissions(template ? clonePermissions(template.permissions) : emptyPermissions());
  };

  const createRole = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateError('');
    if (createName.trim().length < 2) {
      setCreateError('Role name must be at least 2 characters.');
      return;
    }
    if (createDescription.trim().length < 5) {
      setCreateError('Please enter a description of at least 5 characters.');
      return;
    }
    setSaving(true);
    try {
      const template = roles.find((role) => role.id === createTemplateId);
      const result = await createBackendRole({
        name: createName.trim(),
        description: createDescription.trim(),
        category: createRoleType === 'System Role' ? 'System' : 'Custom',
        status: createStatus,
        ...(createTemplateId ? { templateRoleId: createTemplateId } : {}),
        permissions: createPermissions,
        sensitiveGrants: template?.sensitiveGrants ?? [],
      });
      await Promise.all([loadRoles(result.role.id), reloadPermissions()]);
      setSelectedRoleId(result.role.id);
      setCreateMode(false);
      setMainTab('roles');
      setNotice('Role created successfully.');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create role.');
    } finally {
      setSaving(false);
    }
  };

  const chooseTemplate = (templateId: string) => {
    setCreateTemplateId(templateId);
    const template = roles.find((role) => role.id === templateId);
    setCreatePermissions(template ? clonePermissions(template.permissions) : emptyPermissions());
  };

  const handleAssign = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAssignError('');
    if (!assignEmployeeId || !assignRoleId) {
      setAssignError('Choose an employee and a role.');
      return;
    }
    try {
      await assignBackendRole({
        employeeId: assignEmployeeId,
        roleId: assignRoleId,
        isPrimary: false,
      });
      setAssignModalOpen(false);
      await Promise.all([loadAssignments(), loadRoles(selectedRoleId), reloadPermissions()]);
      setNotice('Role assigned successfully.');
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Unable to assign role.');
    }
  };

  const handleRevoke = async (assignment: BackendRoleAssignmentRecord) => {
    const confirmed = window.confirm(
      `Remove ${assignment.roleName} from ${assignment.employeeName}?`
    );
    if (!confirmed) return;
    try {
      await revokeBackendRoleAssignment(assignment.id);
      await Promise.all([loadAssignments(), loadRoles(selectedRoleId), reloadPermissions()]);
      setNotice('Role assignment removed.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to remove role assignment.');
    }
  };

  const openContextAssignment = (employeeId?: string) => {
    const targetEmployeeId = employeeId ?? governanceAssignments[0]?.employeeId;
    if (!targetEmployeeId) {
      setNotice('No employee records are available for role assignment.');
      return;
    }
    setAssignModalEmployeeId(targetEmployeeId);
    setContextAssignModalOpen(true);
  };

  const handleRetireSelectedRole = async () => {
    if (!selectedRole || !selectedGovernanceRole || selectedRole.isSystem) return;
    const confirmed = window.confirm(
      `Retire ${selectedRole.name}? The role must have no assigned users.`
    );
    if (!confirmed) return;
    setMenuOpen(false);
    const result = await deleteCustomRole(selectedGovernanceRole.id);
    if (!result.success) {
      setNotice(result.error ?? 'Unable to retire role.');
      return;
    }
    await loadRoles();
    setNotice('Custom role retired.');
  };

  const handleRoleMetadataSuccess = (roleId: string) => {
    setRoleFormModalOpen(false);
    setDetailTab('permissions');
    setShowAdvancedMatrix(true);
    void Promise.all([loadRoles(roleId), reloadPermissions()]);
    setNotice('Role details updated.');
  };

  const handleRoleStatus = async () => {
    if (!selectedRole || selectedRole.isSystem || selectedRole.isProtected) return;
    const nextStatus = selectedRole.status === 'Active' ? 'Inactive' : 'Active';
    const confirmed = window.confirm(`${nextStatus === 'Inactive' ? 'Deactivate' : 'Activate'} ${selectedRole.name}?`);
    if (!confirmed) return;
    setMenuOpen(false);
    try {
      const result = await updateBackendRoleStatus(
        selectedRole.id,
        nextStatus,
        `Status changed from Roles & Permissions.`
      );
      setRoles((current) =>
        current.map((role) => (role.id === result.role.id ? result.role : role))
      );
      await reloadPermissions();
      setNotice(`Role ${nextStatus.toLowerCase()}.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to change role status.');
    }
  };

  const startEditing = () => {
    if (!selectedRole || selectedRole.isSystem || selectedRole.isProtected) return;
    setDraftPermissions(clonePermissions(selectedRole.permissions));
    setDraftName(selectedRole.name);
    setDraftDescription(selectedRole.description);
    setEditing(true);
  };

  const cancelEditing = () => {
    if (!selectedRole) return;
    setDraftPermissions(clonePermissions(selectedRole.permissions));
    setDraftName(selectedRole.name);
    setDraftDescription(selectedRole.description);
    setEditing(false);
  };

  const openMatrix = () => {
    setMatrixRoleIds(selectedRole ? [selectedRole.id] : roles.slice(0, 3).map((role) => role.id));
    setMatrixOpen(true);
  };

  const getCellActions = (role: BackendRoleRecord, moduleId: string) => {
    const grant = role.permissions[moduleId];
    const module = getModule(moduleId);
    return module
      ? module.supportedActions.filter((action) => grant?.actions.includes(action))
      : [];
  };

  const pageHeader = (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
          {createMode ? <Shield className="h-6 w-6" /> : <Shield className="h-6 w-6" />}
        </div>
        <div>
          <h1 className="text-2xl font-bold leading-tight text-slate-950 dark:text-slate-100">
            {createMode ? 'Create Role' : 'Roles & Permissions'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {createMode
              ? 'Define a new CRM role, configure permissions, and control access to CRM modules.'
              : 'Create and manage CRM roles, configure module-level permissions, and control user access across the platform.'}
          </p>
        </div>
      </div>
      {!createMode && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={openMatrix}>
            <Layers className="h-4 w-4" />
            View Role Matrix
          </Button>
          <Button onClick={() => beginCreate()}>
            <Plus className="h-4 w-4" />
            Create Role
          </Button>
        </div>
      )}
    </div>
  );

  if (!canManagePermissions) {
    return (
      <PageContainer>
        <PermissionsAccessRestricted />
      </PageContainer>
    );
  }

  return (
    <PageContainer maxWidth="full" className="px-4 py-5 sm:px-6 lg:px-7">
      <div className="space-y-5">
        {pageHeader}

        {createMode ? (
          <form onSubmit={createRole} className="space-y-4">
            {createError && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                {createError}
              </div>
            )}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">1</span>
                <h2 className="text-lg font-bold text-slate-950 dark:text-white">Role Information</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Role Name <span className="text-rose-500">*</span>
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={createName}
                    onChange={(event) => setCreateName(event.target.value)}
                    placeholder="e.g., Sales Manager"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
                <label className="space-y-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Role Type <span className="text-rose-500">*</span>
                  <select
                    value={createRoleType}
                    onChange={(event) => setCreateRoleType(event.target.value as 'System Role' | 'Custom Role')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="Custom Role">Custom Role</option>
                    <option value="System Role">System Role</option>
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 md:col-span-2">
                  Role Description <span className="text-rose-500">*</span>
                  <textarea
                    required
                    minLength={5}
                    maxLength={250}
                    rows={3}
                    value={createDescription}
                    onChange={(event) => setCreateDescription(event.target.value)}
                    placeholder="Describe the purpose and level of access for this role..."
                    className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <span className="block text-right text-xs font-normal text-slate-500">{createDescription.length} / 250</span>
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">2</span>
                  <div>
                    <h2 className="text-lg font-bold text-slate-950 dark:text-white">Permission Configuration</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Select the modules and actions this role can access.</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300" htmlFor="role-template">Base Template</label>
                  <select
                    id="role-template"
                    value={createTemplateId}
                    onChange={(event) => chooseTemplate(event.target.value)}
                    className="max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="">Select a template (optional)</option>
                    {roles.map((role) => <option key={role.id} value={role.id}>{role.name} ({role.type})</option>)}
                  </select>
                  <select
                    aria-label="Set all permissions"
                    value={bulkAction}
                    onChange={(event) => {
                      if (event.target.value) applyBulkPermission(event.target.value, 'create');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="">Set All Permissions</option>
                    <option value="view">Select all View</option>
                    <option value="create">Select all Create</option>
                    <option value="edit">Select all Edit</option>
                    <option value="delete">Select all Delete</option>
                    <option value="manage">Select all Manage</option>
                    <option value="clear">Clear permissions</option>
                  </select>
                </div>
              </div>
              <PermissionGrid permissions={createPermissions} readOnly={false} onToggle={handleCreateToggle} compact />
            </section>

            <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">3</span>
                <div>
                  <h2 className="font-bold text-slate-950 dark:text-white">Role Status</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Set whether this role is available for assignment.</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={createStatus === 'Active'}
                aria-label="Role active status"
                onClick={() => setCreateStatus((status) => status === 'Active' ? 'Inactive' : 'Active')}
                className={cn(
                  'inline-flex items-center gap-3 rounded-full px-2 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                  createStatus === 'Active'
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-300'
                )}
              >
                <span className={cn('relative h-6 w-12 rounded-full transition-colors', createStatus === 'Active' ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700')}>
                  <span className={cn('absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-transform', createStatus === 'Active' ? 'translate-x-7' : 'translate-x-1')} />
                </span>
                <span className="text-sm font-semibold">{createStatus}</span>
              </button>
            </section>

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setCreateMode(false)}>Cancel</Button>
              <Button type="submit" isLoading={saving}><Plus className="h-4 w-4" />Create Role</Button>
            </div>
          </form>
        ) : (
          <>
            <nav aria-label="Role management sections" className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2 dark:border-slate-800">
              {([
                { id: 'roles', label: 'Roles', icon: ShieldCheck },
                { id: 'templates', label: 'Permission Templates', icon: Layers },
                { id: 'assignment', label: 'Role Assignment', icon: Users },
              ] as const).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMainTab(tab.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                      mainTab === tab.id
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-sm'
                        : 'bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    )}
                  >
                    <Icon className="h-4 w-4" />{tab.label}
                  </button>
                );
              })}
            </nav>

            {notice && (
              <div role="status" className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
                <span>{notice}</span>
                <button type="button" aria-label="Dismiss notification" onClick={() => setNotice('')}><X className="h-4 w-4" /></button>
              </div>
            )}

            {mainTab === 'roles' && (
              <>
                <section aria-label="Role summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                  {[
                    { label: 'Total Roles', value: summary.totalRoles, icon: Users, style: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300' },
                    { label: 'Assigned Users', value: summary.assignedUsers, icon: UserRoundCheck, style: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
                    { label: 'System Roles', value: summary.systemRoles, icon: Shield, style: 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' },
                    { label: 'Custom Roles', value: summary.customRoles, icon: Layers, style: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' },
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <div key={card.label} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
                        <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', card.style)}><Icon className="h-6 w-6" /></div>
                        <div>
                          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">{card.label}</p>
                          {loading ? <div className="mt-1 h-7 w-10"><Skeleton className="h-6 w-10" /></div> : <p className="text-2xl font-bold text-slate-950 dark:text-white">{card.value}</p>}
                        </div>
                      </div>
                    );
                  })}
                </section>

                {error && (
                  <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                    <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" />{error}</span>
                    <Button size="sm" variant="outline" onClick={() => void loadRoles()}>Retry</Button>
                  </div>
                )}

                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(285px,0.35fr)_minmax(0,0.65fr)]">
                  <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="relative min-w-0 flex-1">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          aria-label="Search roles"
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder="Search roles..."
                          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </div>
                      <select
                        aria-label="Filter roles"
                        value={roleType}
                        onChange={(event) => setRoleType(event.target.value as typeof roleType)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option>All Roles</option><option>System Roles</option><option>Custom Roles</option>
                      </select>
                      <select
                        aria-label="Filter roles by status"
                        value={roleStatus}
                        onChange={(event) => setRoleStatus(event.target.value as typeof roleStatus)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option>All Statuses</option><option>Active</option><option>Inactive</option>
                      </select>
                    </div>
                    <div className="min-h-[340px] space-y-1">
                      {loading ? (
                        <div className="space-y-2">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-[62px] w-full rounded-xl" />)}</div>
                      ) : pageRoles.length === 0 ? (
                        <div className="py-14 text-center text-sm text-slate-500">No matching roles found.</div>
                      ) : pageRoles.map((role) => (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => { setSelectedRoleId(role.id); setDetailTab('permissions'); }}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                            role.id === selectedRoleId
                              ? 'border-blue-300 bg-blue-50/80 dark:border-blue-800 dark:bg-blue-950/35'
                              : 'border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800/70'
                          )}
                        >
                          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', role.isSystem ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300')}>
                            {role.isSystem ? <Crown className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-sm font-bold text-slate-900 dark:text-white">{role.name}</span>
                              {role.isSystem && (
                                <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
                                  System
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">{role.description}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300"><UserRound className="h-4 w-4" />{role.assignedCount}</span>
                        </button>
                      ))}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                      <span>Showing {visibleRoles.length ? (rolePage - 1) * pageSize + 1 : 0}–{Math.min(rolePage * pageSize, visibleRoles.length)} of {visibleRoles.length} roles</span>
                      <div className="flex items-center gap-1">
                        <button type="button" disabled={rolePage <= 1} onClick={() => setRolePage((page) => Math.max(1, page - 1))} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
                        <span className="min-w-8 rounded-lg bg-blue-600 px-2.5 py-2 text-center font-bold text-white">{rolePage}</span>
                        <button type="button" disabled={rolePage >= pageCount} onClick={() => setRolePage((page) => Math.min(pageCount, page + 1))} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
                      </div>
                    </div>
                  </section>

                  {selectedRole ? (
                    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', selectedRole.isSystem ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300')}>
                            {selectedRole.isSystem ? <Crown className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-xl font-bold text-slate-950 dark:text-white">{editing ? 'Edit Role' : selectedRole.name}</h2>
                              <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', selectedRole.isSystem ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200' : 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200')}>{selectedRole.isSystem ? 'System Role' : 'Custom Role'}</span>
                            </div>
                            {!editing && <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">{selectedRole.description}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {selectedRole.status === 'Active' && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">Active</span>}
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={selectedRole.isSystem || selectedRole.isProtected}
                            onClick={editing ? cancelEditing : startEditing}
                            title={selectedRole.isSystem || selectedRole.isProtected ? 'System roles cannot be edited. Create a custom role instead.' : 'Edit role permissions'}
                          >
                            <Pencil className="h-3.5 w-3.5" />{editing ? 'Cancel Edit' : 'Edit Role'}
                          </Button>
                          <div className="relative">
                            <button data-action-dropdown-trigger aria-expanded={menuOpen} type="button" aria-label="More role actions" onClick={() => setMenuOpen((open) => !open)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><MoreVertical className="h-4 w-4" /></button>
                            {menuOpen && (
                              <ActionDropdownPanel
                                onDismiss={() => setMenuOpen(false)}
                                className="w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                              >
                                <button
                                  type="button"
                                  disabled={selectedRole.isSystem || selectedRole.isProtected}
                                  onClick={handleRoleStatus}
                                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
                                  title={selectedRole.isSystem || selectedRole.isProtected ? 'System roles cannot be deactivated' : 'Deactivate or activate this role'}
                                >
                                  {selectedRole.status === 'Active' ? 'Deactivate role' : 'Activate role'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { beginCreate(selectedRole); setMenuOpen(false); }}
                                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"
                                  title="Create a copy of this role as a custom role"
                                >
                                  Duplicate as custom role
                                </button>
                                <button
                                  type="button"
                                  disabled={selectedRole.isSystem || selectedRole.isProtected}
                                  onClick={() => void handleRetireSelectedRole()}
                                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-40 dark:text-rose-300 dark:hover:bg-rose-950/30"
                                  title={selectedRole.isSystem || selectedRole.isProtected ? 'System roles cannot be retired' : 'Permanently retire this custom role'}
                                >
                                  Retire custom role
                                </button>
                              </ActionDropdownPanel>
                            )}
                          </div>
                        </div>
                      </div>

                      {editing && (
                        <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60 md:grid-cols-2">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Role Name
                            <input value={draftName} onChange={(event) => setDraftName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                          </label>
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Role Description
                            <input value={draftDescription} onChange={(event) => setDraftDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                          </label>
                        </div>
                      )}

                      <div className="mt-5 flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
                        {([
                          { id: 'permissions', label: 'Permissions', icon: KeyRound },
                          { id: 'users', label: `Assigned Users (${selectedRole.assignedCount})`, icon: Users },
                          { id: 'details', label: 'Role Details', icon: CircleUserRound },
                        ] as const).map((tab) => {
                          const Icon = tab.icon;
                          return (
                            <button key={tab.id} type="button" onClick={() => setDetailTab(tab.id)} className={cn('inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold', detailTab === tab.id ? 'border-blue-600 text-blue-700 dark:text-blue-300' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200')}>
                              <Icon className="h-4 w-4" />{tab.label}
                            </button>
                          );
                        })}
                      </div>

                      {detailTab === 'permissions' && (
                        <div className="pt-4">
                          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                            <div>
                              <h3 className="font-bold text-slate-900 dark:text-white">Module Permissions</h3>
                              <p className="text-xs text-slate-500 dark:text-slate-400">{editing ? 'Update supported module actions, then save to apply them.' : 'Actual underlying modules and supported actions for this role.'}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                aria-label="Set all permissions"
                                disabled={!editing}
                                value={bulkAction}
                                onChange={(event) => {
                                  if (event.target.value) applyBulkPermission(event.target.value, 'edit');
                                }}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                              >
                                <option value="">Set All Permissions</option>
                                <option value="view">Select all View</option>
                                <option value="create">Select all Create</option>
                                <option value="edit">Select all Edit</option>
                                <option value="delete">Select all Delete</option>
                                <option value="manage">Select all Manage</option>
                                <option value="clear">Clear permissions</option>
                              </select>
                              <Button variant="outline" size="sm" onClick={openMatrix}><Layers className="h-3.5 w-3.5" />Compare Roles</Button>
                            </div>
                          </div>
                          {selectedRole.isSystem && <p className="mb-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"><LockKeyhole className="h-4 w-4" />Protected system role. Permissions are read-only.</p>}
                          <PermissionGrid permissions={editing ? draftPermissions : clonePermissions(selectedRole.permissions)} readOnly={!editing} onToggle={handleDetailToggle} compact />
                          <div className="mt-4">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setShowAdvancedMatrix((visible) => !visible)}
                            >
                              <KeyRound className="h-4 w-4" />
                              {showAdvancedMatrix ? 'Hide advanced permission editor' : 'Open full permission editor'}
                            </Button>
                          </div>
                          {showAdvancedMatrix && selectedGovernanceRole && (
                            <div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-800">
                              <PermissionMatrix
                                key={selectedGovernanceRole.id}
                                initialRoleId={selectedGovernanceRole.id}
                              />
                            </div>
                          )}
                          {editing && (
                            <div className="mt-4 flex justify-end gap-2">
                              <Button variant="outline" onClick={cancelEditing}>Cancel</Button>
                              <Button isLoading={saving} onClick={() => void saveRoleChanges()}><Check className="h-4 w-4" />Save Changes</Button>
                            </div>
                          )}
                        </div>
                      )}

                      {detailTab === 'users' && (
                        <div className="pt-4">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <div><h3 className="font-bold text-slate-900 dark:text-white">Assigned Users</h3><p className="text-xs text-slate-500 dark:text-slate-400">Canonical employee and CRM account data.</p></div>
                            <Button size="sm" onClick={() => { setAssignRoleId(selectedRole.id); setAssignModalOpen(true); }}><Plus className="h-4 w-4" />Assign User</Button>
                          </div>
                          {assignmentsLoading ? <Skeleton className="h-32 w-full" /> : roleAssignments.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500 dark:border-slate-700">No active users assigned to this role.</div>
                          ) : (
                            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                              <table className="w-full min-w-[620px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400"><tr><th className="px-3 py-3">User</th><th className="px-3 py-3">Employee ID</th><th className="px-3 py-3">Department</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Assigned</th></tr></thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                  {roleAssignments.map((assignment) => {
                                    const employee = employeeById.get(assignment.employeeId);
                                    return <tr key={assignment.id}><td className="px-3 py-3"><div className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">{initials(assignment.employeeName)}</span><div><p className="font-semibold text-slate-900 dark:text-white">{assignment.employeeName}</p><p className="text-xs text-slate-500">{employee?.account?.email ?? employee?.workEmail ?? 'Email unavailable'}</p></div></div></td><td className="px-3 py-3 text-slate-600 dark:text-slate-300">{assignment.employeeCode}</td><td className="px-3 py-3 text-slate-600 dark:text-slate-300">{assignment.department}</td><td className="px-3 py-3"><span className={cn('rounded-full px-2 py-1 text-xs font-semibold', assignment.accountStatus === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{assignment.accountStatus ?? 'No account'}</span></td><td className="px-3 py-3 text-slate-600 dark:text-slate-300">{formatDate(assignment.assignedAt)}</td></tr>;
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {detailTab === 'details' && (
                        <div className="grid gap-5 pt-5 xl:grid-cols-[minmax(0,1fr)_minmax(250px,0.8fr)]">
                          <dl className="grid gap-3 sm:grid-cols-2">
                            {[
                              ['Role Name', selectedRole.name],
                              ['Role Identifier', selectedRole.code],
                              ['Role Type', selectedRole.isSystem ? 'System Role' : 'Custom Role'],
                              ['Status', selectedRole.status],
                              ['Assigned Users', String(selectedRole.assignedCount)],
                              ['Category', selectedRole.category],
                              ['Created At', formatDate(selectedRole.createdAt)],
                              ['Last Modified', formatDate(selectedRole.updatedAt)],
                            ].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70"><dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-900 dark:text-white">{value}</dd></div>)}
                          </dl>
                          <div>
                            <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-white"><History className="h-4 w-4" />Recent Audit History</h3>
                            {history.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800">No role history available.</p> : <ul className="space-y-2">{history.slice(0, 5).map((item) => <li key={item.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800"><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{item.action.replaceAll('_', ' ')}</p><p className="mt-1 text-xs text-slate-500">{formatDate(item.timestamp)} · {item.actorRole}</p></li>)}</ul>}
                            <div className="mt-4 flex flex-wrap gap-2">
                              <Button variant="outline" size="sm" disabled={!selectedGovernanceRole} onClick={() => setRoleFormModalOpen(true)}>
                                <Pencil className="h-3.5 w-3.5" />Edit role details
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => setShowFullHistory((visible) => !visible)}>
                                <History className="h-3.5 w-3.5" />{showFullHistory ? 'Hide full audit history' : 'View full audit history'}
                              </Button>
                            </div>
                          </div>
                          {showFullHistory && (
                            <div className="xl:col-span-2">
                              <PermissionsHistory />
                            </div>
                          )}
                        </div>
                      )}
                    </section>
                  ) : (
                    <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                      <EmptyState icon={Shield} title="Select a role" description="Choose a role from the directory to view its permissions and assignments." />
                    </div>
                  )}
                </div>
              </>
            )}

            {mainTab === 'templates' && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div><h2 className="text-xl font-bold text-slate-950 dark:text-white">Permission Templates</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Use an existing role’s permissions as a starting template. Templates reuse canonical role grants rather than creating a second permission system.</p></div>
                  <div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Search templates" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search templates..." className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" /></div>
                </div>
                {loading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-44 rounded-xl" />)}</div> : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {roles.filter((role) => !search || `${role.name} ${role.description}`.toLowerCase().includes(search.toLowerCase())).map((role) => (
                      <article key={role.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                        <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-2"><span className="rounded-lg bg-indigo-50 p-2 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"><Layers className="h-4 w-4" /></span><div><h3 className="font-bold text-slate-900 dark:text-white">{role.name}</h3><p className="text-xs text-slate-500">{role.isSystem ? 'System role template' : 'Custom role template'}</p></div></div><span className="text-xs text-slate-500">{Object.keys(role.permissions).length} modules</span></div>
                        <p className="mt-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{role.description}</p>
                        <div className="mt-4 flex justify-end"><Button variant="outline" size="sm" onClick={() => beginCreate(role)}>Use Template</Button></div>
                      </article>
                    ))}
                    {roles.length === 0 && <p className="col-span-full py-10 text-center text-sm text-slate-500">No roles are available to use as templates.</p>}
                  </div>
                )}
              </section>
            )}

            {mainTab === 'assignment' && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div><h2 className="text-xl font-bold text-slate-950 dark:text-white">Role Assignment</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Manage access for existing employee accounts.</p></div>
                </div>
                <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                  {([
                    { id: 'directory', label: 'Employee Role Directory' },
                    { id: 'preview', label: 'Live Access Preview' },
                    { id: 'role-assignments', label: 'Role Assignments' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAssignmentView(tab.id)}
                      className={cn(
                        'rounded-lg px-3 py-2 text-sm font-semibold',
                        assignmentView === tab.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                  <Button className="ml-auto" size="sm" onClick={() => openContextAssignment()}>
                    <Plus className="h-4 w-4" />Assign Role
                  </Button>
                </div>
                {assignmentView === 'directory' && (
                  <EmployeeRoleDirectory
                    onInspectEmployee={(employeeId) => {
                      setPreviewEmployeeId(employeeId);
                      setAssignmentView('preview');
                    }}
                  />
                )}
                {assignmentView === 'preview' && (
                  <EmployeeAccessPreview
                    initialEmployeeId={previewEmployeeId}
                    onOpenManageRoles={openContextAssignment}
                  />
                )}
                {assignmentView === 'role-assignments' && (
                <>
                <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div><h3 className="text-base font-bold text-slate-950 dark:text-white">Role Assignments</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Filter and review active assignments.</p></div>
                  <div className="flex flex-wrap gap-2">
                    <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Search assignments" value={assignmentSearch} onChange={(event) => setAssignmentSearch(event.target.value)} placeholder="Search users..." className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" /></div>
                    <select aria-label="Filter by department" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white">{departments.map((department) => <option key={department}>{department}</option>)}</select>
                    <select aria-label="Filter by role" value={assignmentRoleFilter} onChange={(event) => setAssignmentRoleFilter(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"><option>All Roles</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select>
                  </div>
                </div>
                {assignmentsLoading ? <Skeleton className="h-64 w-full" /> : filteredAssignments.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-500">No role assignments match your filters.</div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full min-w-[900px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"><tr><th className="px-4 py-3">User Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Employee ID</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Current Role</th><th className="px-4 py-3">Role Status</th><th className="px-4 py-3">Updated On</th><th className="px-4 py-3">Actions</th></tr></thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredAssignments.map((assignment) => {
                          const employee = employeeById.get(assignment.employeeId);
                          const role = roles.find((item) => item.id === assignment.roleId);
                          return <tr key={assignment.id}><td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{assignment.employeeName}</td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{employee?.account?.email ?? employee?.workEmail ?? 'Email unavailable'}</td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{assignment.employeeCode}</td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{assignment.department}</td><td className="px-4 py-3 text-slate-800 dark:text-slate-200">{assignment.roleName}{assignment.isPrimary && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">Primary</span>}</td><td className="px-4 py-3"><span className={cn('rounded-full px-2 py-1 text-xs font-semibold', role?.status === 'Active' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{role?.status ?? 'Unknown'}</span></td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(assignment.assignedAt)}</td><td className="px-4 py-3"><button type="button" onClick={() => void handleRevoke(assignment)} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40">Revoke</button></td></tr>;
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                </>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {matrixOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="role-matrix-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6">
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-200 p-5 dark:border-slate-800"><div><h2 id="role-matrix-title" className="text-xl font-bold text-slate-950 dark:text-white">Role Permission Matrix</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Compare the stored permissions for selected roles.</p></div><button type="button" onClick={() => setMatrixOpen(false)} aria-label="Close role matrix" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button></div>
            <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4 dark:border-slate-800">
              {roles.map((role) => <label key={role.id} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"><input type="checkbox" checked={matrixRoleIds.includes(role.id)} onChange={(event) => setMatrixRoleIds((current) => event.target.checked ? [...current, role.id] : current.filter((id) => id !== role.id))} className="rounded text-blue-600 accent-blue-600" />{role.name}</label>)}
            </div>
            <div className="flex-1 overflow-auto p-4">
              {matrixRoleIds.length === 0 ? <p className="py-12 text-center text-sm text-slate-500">Select at least one role to compare.</p> : (
                <table className="w-full min-w-[720px] border-collapse text-sm"><thead className="sticky top-0 bg-slate-50 dark:bg-slate-800"><tr><th className="px-3 py-3 text-left">CRM Module</th>{matrixRoleIds.map((id) => <th key={id} className="px-3 py-3 text-left">{roles.find((role) => role.id === id)?.name}</th>)}</tr></thead><tbody>{CRM_MODULE_REGISTRY.map((module) => <tr key={module.id} className="border-t border-slate-100 dark:border-slate-800"><td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-200">{module.name}</td>{matrixRoleIds.map((id) => { const role = roles.find((item) => item.id === id); const actions = role ? getCellActions(role, module.id) : []; return <td key={id} className="px-3 py-3 text-xs text-slate-600 dark:text-slate-300">{actions.length ? actions.map((action) => ACTION_LABELS[action]).join(', ') : 'No access'}</td>; })}</tr>)}</tbody></table>
              )}
            </div>
            <div className="flex justify-end border-t border-slate-200 p-4 dark:border-slate-800"><Button variant="outline" onClick={() => setMatrixOpen(false)}>Close</Button></div>
          </div>
        </div>
      )}

      {assignModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="assign-role-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleAssign} className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-6">
            <div className="mb-5 flex items-start justify-between"><div><h2 id="assign-role-title" className="text-xl font-bold text-slate-950 dark:text-white">Assign Role</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Select an existing employee account and active CRM role.</p></div><button type="button" aria-label="Close dialog" onClick={() => setAssignModalOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button></div>
            {assignError && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">{assignError}</p>}
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">User Account
                <select required value={assignEmployeeId} onChange={(event) => setAssignEmployeeId(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal dark:border-slate-700 dark:bg-slate-950 dark:text-white"><option value="">Select an active employee account</option>{employees.filter((employee) => employee.hasAccount && employee.account?.status === 'ACTIVE' && employee.employmentStatus === 'Active').map((employee) => <option key={employee.id} value={employee.id}>{employee.fullName} · {employee.employeeCode} · {employee.department}</option>)}</select>
              </label>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">Role
                <select required value={assignRoleId} onChange={(event) => setAssignRoleId(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal dark:border-slate-700 dark:bg-slate-950 dark:text-white"><option value="">Select an active role</option>{roles.filter((role) => role.status === 'Active').map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select>
              </label>
              <p className="text-xs text-slate-500">Protected role assignment, self-promotion, and final Super Admin safeguards are enforced by the backend.</p>
            </div>
            <div className="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setAssignModalOpen(false)}>Cancel</Button><Button type="submit"><UserRoundCheck className="h-4 w-4" />Assign Role</Button></div>
          </form>
        </div>
      )}
      {contextAssignModalOpen && (
        <AssignRoleModal
          isOpen={contextAssignModalOpen}
          onClose={() => setContextAssignModalOpen(false)}
          employeeId={assignModalEmployeeId}
        />
      )}
      {roleFormModalOpen && selectedGovernanceRole && (
        <RoleFormModal
          isOpen={roleFormModalOpen}
          onClose={() => setRoleFormModalOpen(false)}
          mode="edit"
          targetRole={selectedGovernanceRole}
          onSuccess={handleRoleMetadataSuccess}
        />
      )}
    </PageContainer>
  );
}

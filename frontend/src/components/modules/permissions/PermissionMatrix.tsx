/**
 * Dream Byte Solutions — Roles & Permissions Matrix Editor
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Shield,
  AlertTriangle,
  CheckCircle2,
  Lock,
  RotateCcw,
  Sparkles,
  Info,
  ChevronDown,
  Save,
  Check,
  X,
  Sliders,
  AlertOctagon,
  HelpCircle,
} from 'lucide-react';
import { usePermissions } from '@/context/PermissionContext';
import {
  CRMRole,
  PermissionAction,
  DataAccessScope,
  DATA_ACCESS_SCOPES,
  SensitivePermission,
} from '@/types/permissions';
import {
  CRM_MODULE_REGISTRY,
  SENSITIVE_PERMISSIONS_REGISTRY,
  DATA_ACCESS_SCOPE_LABELS,
  ModuleRegistryItem,
  SensitivePermissionMeta,
} from '@/lib/permissionRegistry';

const ALL_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'export',
  'assign',
  'manage',
];

const ACTION_LABELS: Record<PermissionAction, string> = {
  view: 'View',
  create: 'Create',
  edit: 'Edit',
  delete: 'Delete',
  approve: 'Approve',
  export: 'Export',
  assign: 'Assign',
  manage: 'Manage',
};

interface PermissionMatrixProps {
  initialRoleId?: string;
}

export function PermissionMatrix({ initialRoleId }: PermissionMatrixProps) {
  const { roles, updateRolePermissions, history } = usePermissions();

  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    initialRoleId || roles[0]?.id || 'SUPER_ADMIN'
  );

  // If initialRoleId changes externally, sync
  useEffect(() => {
    if (initialRoleId && roles.some((r) => r.id === initialRoleId)) {
      setSelectedRoleId(initialRoleId);
    }
  }, [initialRoleId, roles]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0],
    [roles, selectedRoleId]
  );

  // Local draft state for editing permissions before save
  const [draftPermissions, setDraftPermissions] = useState<
    Record<string, { actions: PermissionAction[]; scope: DataAccessScope }>
  >({});
  const [draftSensitive, setDraftSensitive] = useState<SensitivePermission[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Sync draft when selectedRole changes or reset is called
  useEffect(() => {
    if (selectedRole) {
      const perms: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }> = {};
      Object.entries(selectedRole.permissions).forEach(([modId, modPerm]) => {
        perms[modId] = {
          actions: [...modPerm.actions],
          scope: modPerm.scope,
        };
      });
      setDraftPermissions(perms);
      setDraftSensitive([...selectedRole.sensitiveGrants]);
      setIsDirty(false);
      setSaveSuccessMessage(null);
    }
  }, [selectedRole]);

  // Handle action toggle for a module
  const handleToggleAction = (moduleId: string, action: PermissionAction) => {
    setDraftPermissions((prev) => {
      const current = prev[moduleId] || {
        actions: [],
        scope: CRM_MODULE_REGISTRY.find((m) => m.id === moduleId)?.defaultScope || 'own',
      };
      const exists = current.actions.includes(action);
      const newActions = exists
        ? current.actions.filter((a) => a !== action)
        : [...current.actions, action];

      // If granting any write/edit action, ensure 'view' is also granted
      if (!exists && action !== 'view' && !newActions.includes('view')) {
        newActions.unshift('view');
      }
      // If revoking 'view', also revoke all dependent actions
      if (exists && action === 'view') {
        return {
          ...prev,
          [moduleId]: {
            actions: [],
            scope: current.scope,
          },
        };
      }

      return {
        ...prev,
        [moduleId]: {
          ...current,
          actions: newActions,
        },
      };
    });
    setIsDirty(true);
  };

  // Handle scope change for a module
  const handleScopeChange = (moduleId: string, newScope: DataAccessScope) => {
    setDraftPermissions((prev) => {
      const current = prev[moduleId] || {
        actions: [],
        scope: 'own',
      };
      return {
        ...prev,
        [moduleId]: {
          ...current,
          scope: newScope,
        },
      };
    });
    setIsDirty(true);
  };

  // Handle sensitive permission toggle
  const handleToggleSensitive = (permId: SensitivePermission) => {
    setDraftSensitive((prev) => {
      const exists = prev.includes(permId);
      return exists ? prev.filter((p) => p !== permId) : [...prev, permId];
    });
    setIsDirty(true);
  };

  // Quick action: Grant all read
  const handleGrantAllRead = () => {
    const updated = { ...draftPermissions };
    CRM_MODULE_REGISTRY.forEach((mod) => {
      const curr = updated[mod.id] || { actions: [], scope: mod.defaultScope };
      if (!curr.actions.includes('view')) {
        updated[mod.id] = {
          ...curr,
          actions: [...curr.actions, 'view'],
        };
      }
    });
    setDraftPermissions(updated);
    setIsDirty(true);
  };

  // Quick action: Grant all applicable
  const handleGrantFullApplicable = () => {
    const updated = { ...draftPermissions };
    CRM_MODULE_REGISTRY.forEach((mod) => {
      updated[mod.id] = {
        actions: [...mod.supportedActions],
        scope: 'all',
      };
    });
    setDraftPermissions(updated);
    setDraftSensitive(SENSITIVE_PERMISSIONS_REGISTRY.map((s) => s.id));
    setIsDirty(true);
  };

  // Quick action: Clear optional / revoke all
  const handleClearAll = () => {
    const updated: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }> = {};
    CRM_MODULE_REGISTRY.forEach((mod) => {
      updated[mod.id] = {
        actions: [],
        scope: mod.defaultScope,
      };
    });
    setDraftPermissions(updated);
    setDraftSensitive([]);
    setIsDirty(true);
  };

  // Quick action: Reset to role saved defaults
  const handleResetToSaved = () => {
    if (selectedRole) {
      const perms: Record<string, { actions: PermissionAction[]; scope: DataAccessScope }> = {};
      Object.entries(selectedRole.permissions).forEach(([modId, modPerm]) => {
        perms[modId] = {
          actions: [...modPerm.actions],
          scope: modPerm.scope,
        };
      });
      setDraftPermissions(perms);
      setDraftSensitive([...selectedRole.sensitiveGrants]);
      setIsDirty(false);
      setSaveSuccessMessage(null);
    }
  };

  // Save handler
  const handleSaveDraft = async () => {
    if (!selectedRole) return;
    const res = await updateRolePermissions(
      selectedRole.id,
      draftPermissions,
      draftSensitive,
      `Super Admin updated permissions for role ${selectedRole.name}`
    );
    if (res.success) {
      setIsDirty(false);
      setShowConfirmModal(false);
      setSaveSuccessMessage(`Successfully updated permissions for ${selectedRole.name}.`);
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } else {
      setShowConfirmModal(false);
      setSaveSuccessMessage(res.error || 'Failed to update role permissions.');
    }
  };

  // Filter modules
  const filteredModules = useMemo(() => {
    return CRM_MODULE_REGISTRY.filter((mod) => {
      const matchesCategory =
        categoryFilter === 'all' || mod.category.toLowerCase() === categoryFilter.toLowerCase();
      const matchesSearch =
        searchQuery.trim() === '' ||
        mod.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        mod.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [categoryFilter, searchQuery]);

  // Group modules by category
  const groupedModules = useMemo(() => {
    const groups: Record<string, ModuleRegistryItem[]> = {};
    filteredModules.forEach((mod) => {
      if (!groups[mod.category]) {
        groups[mod.category] = [];
      }
      groups[mod.category].push(mod);
    });
    return groups;
  }, [filteredModules]);

  // Sensitive permissions grouped
  const sensitiveByCategory = useMemo(() => {
    const groups: Record<string, SensitivePermissionMeta[]> = {};
    SENSITIVE_PERMISSIONS_REGISTRY.forEach((p) => {
      if (!groups[p.category]) groups[p.category] = [];
      groups[p.category].push(p);
    });
    return groups;
  }, []);

  if (!selectedRole) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
        No role selected.
      </div>
    );
  }

  const isSystemRole = selectedRole.isSystem;
  const isSuperAdminRole = selectedRole.id === 'SUPER_ADMIN';

  return (
    <div className="space-y-6">
      {/* Top Selector & Role Summary Banner */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 min-w-[280px]">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Select Role to Configure
            </label>
            <div className="relative">
              <select
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className="w-full appearance-none pl-4 pr-10 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg text-sm font-semibold text-slate-800 transition focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <optgroup label="Predefined System Roles (Standard)">
                  {roles
                    .filter((r) => r.isSystem)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.id}) — {r.assignedEmployeeCount} assigned
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Custom Roles (Departmental / Functional)">
                  {roles
                    .filter((r) => !r.isSystem)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.id}) — {r.status}
                      </option>
                    ))}
                </optgroup>
              </select>
              <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Quick Stats & Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGrantAllRead}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
              title={`Grant view permission to all ${CRM_MODULE_REGISTRY.length} CRM modules`}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              Grant All Read
            </button>
            <button
              type="button"
              onClick={handleGrantFullApplicable}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
              title="Grant all supported actions and all-scope across all modules"
            >
              <Sliders className="w-3.5 h-3.5 text-amber-600" />
              Full Access Preset
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
              title="Clear all granted actions (Default Deny)"
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
              Clear All (Default Deny)
            </button>
            {isDirty && (
              <button
                type="button"
                onClick={handleResetToSaved}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-medium rounded-lg transition"
              >
                Reset Draft
              </button>
            )}
            <button
              type="button"
              disabled={!isDirty}
              onClick={() => {
                if (isSystemRole || draftSensitive.some((s) => s.includes('reverse') || s.includes('void'))) {
                  setShowConfirmModal(true);
                } else {
                  handleSaveDraft();
                }
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg shadow-sm transition ${
                isDirty
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
              }`}
            >
              <Save className="w-4 h-4" />
              Save Permissions {isDirty && '(Unsaved Changes)'}
            </button>
          </div>
        </div>

        {/* Selected Role Meta Header */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-md font-semibold ${
                selectedRole.isSystem
                  ? 'bg-purple-100 text-purple-700 border border-purple-200'
                  : 'bg-blue-100 text-blue-700 border border-blue-200'
              }`}
            >
              {selectedRole.isSystem ? 'System Defined Role' : 'Custom Defined Role'}
            </span>
            <span
              className={`px-2.5 py-1 rounded-md font-medium ${
                selectedRole.status === 'Active'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              Status: {selectedRole.status}
            </span>
            <span className="text-slate-500 font-medium">
              Assigned Staff: <strong className="text-slate-700">{selectedRole.assignedEmployeeCount} members</strong>
            </span>
          </div>
          <p className="text-slate-600 italic max-w-xl truncate">{selectedRole.description}</p>
        </div>

        {/* Alerts / Success Feedback */}
        {saveSuccessMessage && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{saveSuccessMessage}</span>
          </div>
        )}

        {isSystemRole && (
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 bg-amber-50/70 border border-amber-200/80 rounded-lg text-amber-900 text-xs">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Notice for System Roles:</span> This is a standard system-defined role.
              While its baseline permissions and scopes can be customized for your organization, system roles cannot be
              deleted or renamed. Changes made here will take effect for all assigned staff across the CRM.
            </div>
          </div>
        )}
      </div>

      {/* Filter and Search Bar for Matrix */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: `All Modules (${CRM_MODULE_REGISTRY.length})` },
            { id: 'core operations', label: 'Core Operations' },
            { id: 'sales & commercial', label: 'Sales & Commercial' },
            { id: 'delivery & projects', label: 'Delivery & Projects' },
            { id: 'people & administration', label: 'People & Admin' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                categoryFilter === cat.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px]">
          <input
            type="text"
            placeholder="Filter modules by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-8 py-1.5 text-xs bg-white border border-slate-200 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Module Permissions Matrix Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-600" />
              Module Permissions Matrix
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Check actions to permit. Data access scope controls visibility across staff, squads, or the organization.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-600 inline-block"></span>
              Granted Action
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-100 border border-slate-300 inline-block"></span>
              Not Supported
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4 w-[280px]">CRM Module</th>
                {ALL_ACTIONS.map((action) => (
                  <th key={action} className="py-3 px-2 text-center w-[75px]">
                    {ACTION_LABELS[action]}
                  </th>
                ))}
                <th className="py-3 px-4 w-[160px] text-right">Data Access Scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {Object.entries(groupedModules).map(([category, modules]) => (
                <React.Fragment key={category}>
                  {/* Category Banner Row */}
                  <tr className="bg-slate-50/80 font-bold text-slate-800 border-t border-b border-slate-200">
                    <td colSpan={10} className="py-2 px-4 text-xs tracking-wide uppercase text-indigo-950">
                      {category} ({modules.length})
                    </td>
                  </tr>

                  {/* Module Rows */}
                  {modules.map((mod) => {
                    const currentPerm = draftPermissions[mod.id] || {
                      actions: [],
                      scope: mod.defaultScope,
                    };
                    const isViewGranted = currentPerm.actions.includes('view');

                    return (
                      <tr
                        key={mod.id}
                        className={`hover:bg-slate-50/70 transition ${
                          isViewGranted ? 'bg-white' : 'bg-slate-50/30'
                        }`}
                      >
                        {/* Module Info */}
                        <td className="py-3 px-4 align-middle">
                          <div className="flex items-start gap-2">
                            <div>
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                {mod.name}
                                {mod.isHighSecurity && (
                                  <span
                                    title="High security module — governed by confidential boundaries"
                                    className="inline-flex items-center text-[10px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 font-bold"
                                  >
                                    RESTRICTED
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                {mod.description}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Action Checkboxes */}
                        {ALL_ACTIONS.map((action) => {
                          const isSupported = mod.supportedActions.includes(action);
                          const isGranted = currentPerm.actions.includes(action);

                          if (!isSupported) {
                            return (
                              <td key={action} className="py-3 px-2 text-center align-middle">
                                <span className="inline-block w-4 h-4 rounded bg-slate-100 border border-slate-200/60 cursor-not-allowed" />
                              </td>
                            );
                          }

                          return (
                            <td key={action} className="py-3 px-2 text-center align-middle">
                              <label
                                className={`inline-flex items-center justify-center w-5 h-5 rounded cursor-pointer transition ${
                                  isGranted
                                    ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-500'
                                    : 'bg-white border border-slate-300 hover:border-slate-400'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isGranted}
                                  onChange={() => handleToggleAction(mod.id, action)}
                                  className="sr-only"
                                />
                                {isGranted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                              </label>
                            </td>
                          );
                        })}

                        {/* Scope Selector */}
                        <td className="py-3 px-4 text-right align-middle">
                          <div className="relative inline-block w-full max-w-[140px]">
                            <select
                              value={currentPerm.scope}
                              disabled={!isViewGranted}
                              onChange={(e) =>
                                handleScopeChange(mod.id, e.target.value as DataAccessScope)
                              }
                              className={`w-full appearance-none pl-2.5 pr-7 py-1 text-xs rounded border transition font-medium focus:outline-none ${
                                isViewGranted
                                  ? 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100 cursor-pointer focus:ring-1 focus:ring-indigo-500'
                                  : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              <option value="own">Own Only</option>
                              <option value="assigned">Assigned</option>
                              <option value="team">Team / Squad</option>
                              <option value="all">Company-wide (All)</option>
                            </select>
                            <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Advanced Sensitive Permissions Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Advanced Sensitive Permissions & Segregation of Duties
            </h3>
            <span className="text-xs text-slate-500 font-medium">
              Granted for {selectedRole.name}:{' '}
              <strong className="text-indigo-600 font-bold">{draftSensitive.length}</strong> of{' '}
              {SENSITIVE_PERMISSIONS_REGISTRY.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            These privileged operations carry significant financial, legal, or privacy impact. By default, they are
            restricted from standard roles.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(sensitiveByCategory).map(([catName, perms]) => (
            <div key={catName} className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  {catName} Privileges
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {perms.filter((p) => draftSensitive.includes(p.id)).length} / {perms.length} Active
                </span>
              </div>

              <div className="space-y-2.5">
                {perms.map((p) => {
                  const isGranted = draftSensitive.includes(p.id);
                  const isCritical = p.riskLevel === 'Critical';
                  const isHigh = p.riskLevel === 'High';

                  return (
                    <div
                      key={p.id}
                      onClick={() => handleToggleSensitive(p.id)}
                      className={`p-2.5 rounded-lg border cursor-pointer transition flex items-start justify-between gap-3 ${
                        isGranted
                          ? isCritical
                            ? 'bg-rose-50/80 border-rose-300 shadow-xs'
                            : 'bg-indigo-50/80 border-indigo-300 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{p.label}</span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                              isCritical
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : isHigh
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : 'bg-blue-100 text-blue-800 border border-blue-200'
                            }`}
                          >
                            {p.riskLevel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{p.description}</p>
                      </div>

                      <div className="shrink-0 mt-0.5">
                        <div
                          className={`w-9 h-5 flex items-center rounded-full p-0.5 transition duration-200 ease-in-out ${
                            isGranted
                              ? isCritical
                                ? 'bg-rose-600'
                                : 'bg-indigo-600'
                              : 'bg-slate-300'
                          }`}
                        >
                          <div
                            className={`bg-white w-4 h-4 rounded-full shadow-md transform transition duration-200 ease-in-out ${
                              isGranted ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Confirmation Modal for Sensitive Changes */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-amber-100 text-amber-700 shrink-0">
                <AlertOctagon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Confirm Permission Matrix Updates
                </h4>
                <p className="text-xs text-slate-600 mt-1">
                  You are updating permissions for <strong className="text-slate-800">{selectedRole.name}</strong>.
                  {isSystemRole && (
                    <span className="block mt-1 text-amber-700 font-medium">
                      Note: This is a system-defined role. Modified permissions will immediately apply to all assigned
                      employees.
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5 text-slate-700">
              <div className="flex justify-between">
                <span>Active Modules with Access:</span>
                <strong>
                  {
                    Object.values(draftPermissions).filter((p) => p.actions.includes('view'))
                      .length
                  }{' '}
                  / 23
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Sensitive Grants:</span>
                <strong>{draftSensitive.length} privileges</strong>
              </div>
              <div className="flex justify-between">
                <span>Affected Active Employees:</span>
                <strong>{selectedRole.assignedEmployeeCount} members</strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition"
              >
                Confirm & Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

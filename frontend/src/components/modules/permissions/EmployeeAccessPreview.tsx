/**
 * Dream Byte Solutions — Live Employee Permission Inspector & Access Preview
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { useState, useMemo } from 'react';
import {
  Shield,
  Eye,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lock,
  Unlock,
  ChevronDown,
  Info,
  Sliders,
  User,
  Star,
  Check,
} from 'lucide-react';
import { usePermissions } from '@/context/PermissionContext';
import { CRM_MODULE_REGISTRY, SENSITIVE_PERMISSIONS_REGISTRY } from '@/lib/permissionRegistry';
import { PermissionAction, DataAccessScope } from '@/types/permissions';

const SCOPE_EXPLANATIONS: Record<DataAccessScope, string> = {
  own: 'Restricted strictly to personal records created by this employee.',
  assigned: 'Can access records explicitly assigned to this employee or their direct tasks.',
  team: 'Can access records belonging to their department, squad, or team members.',
  all: 'Full company-wide visibility across all clients, squads, and employees.',
};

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

interface EmployeeAccessPreviewProps {
  initialEmployeeId?: string;
  onOpenManageRoles?: (employeeId: string) => void;
}

export function EmployeeAccessPreview({
  initialEmployeeId,
  onOpenManageRoles,
}: EmployeeAccessPreviewProps) {
  const { assignments, getEmployeeEffectivePermissions, roles } = usePermissions();

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    initialEmployeeId || assignments[0]?.employeeId || 'emp-aditya'
  );

  // Sync if initialEmployeeId changes externally
  React.useEffect(() => {
    if (initialEmployeeId && assignments.some((a) => a.employeeId === initialEmployeeId)) {
      setSelectedEmployeeId(initialEmployeeId);
    }
  }, [initialEmployeeId, assignments]);

  const selectedEmployee = useMemo(
    () => assignments.find((a) => a.employeeId === selectedEmployeeId) || assignments[0],
    [assignments, selectedEmployeeId]
  );

  const effectivePerms = useMemo(() => {
    if (!selectedEmployee) return null;
    return getEmployeeEffectivePermissions(selectedEmployee.employeeId);
  }, [selectedEmployee, getEmployeeEffectivePermissions]);

  if (!selectedEmployee || !effectivePerms) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
        No employee selected.
      </div>
    );
  }

  // Split modules into accessible vs restricted
  const accessibleModules = CRM_MODULE_REGISTRY.filter((mod) => {
    const perm = effectivePerms.moduleAccess[mod.id];
    return perm && perm.actions.length > 0;
  });

  const restrictedModules = CRM_MODULE_REGISTRY.filter((mod) => {
    const perm = effectivePerms.moduleAccess[mod.id];
    return !perm || perm.actions.length === 0;
  });

  return (
    <div className="space-y-6">
      {/* Employee Selector & Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 min-w-[280px]">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Select Employee to Inspect Access
            </label>
            <div className="relative">
              <select
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="w-full appearance-none pl-4 pr-10 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg text-sm font-semibold text-slate-800 transition focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {assignments.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.employeeName} — {emp.designation} ({emp.department})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {onOpenManageRoles && (
            <button
              type="button"
              onClick={() => onOpenManageRoles(selectedEmployee.employeeId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg transition"
            >
              <Sliders className="w-3.5 h-3.5 text-indigo-600" />
              Manage Roles for {selectedEmployee.employeeName.split(' ')[0]}
            </button>
          )}
        </div>

        {/* Selected Employee Dossier Banner */}
        <div className="pt-4 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-800 text-white font-bold text-base flex items-center justify-center shadow-sm">
              {selectedEmployee.employeeName
                .split(' ')
                .map((n) => n[0])
                .join('')}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {selectedEmployee.employeeName}
                </h3>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {selectedEmployee.employeeId}
                </span>
              </div>
              <div className="text-xs text-slate-500">
                {selectedEmployee.designation} • <strong>{selectedEmployee.department}</strong>
              </div>
            </div>
          </div>

          {/* Assigned Roles Pillbox */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 font-semibold mr-1">Active Roles:</span>
            {selectedEmployee.assignedRoles.map((r) => {
              const isPrimary = r.roleId === selectedEmployee.primaryRoleId;
              return (
                <span
                  key={r.roleId}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold ${
                    isPrimary
                      ? 'bg-indigo-100 text-indigo-800 border border-indigo-300'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  {isPrimary && <Star className="w-3 h-3 fill-indigo-600 text-indigo-600" />}
                  {r.roleName}
                  {isPrimary && ' (Primary)'}
                </span>
              );
            })}
          </div>
        </div>

        {/* Evaluation Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
            <span className="text-slate-500 text-[11px] block">Accessible Modules</span>
            <strong className="text-sm font-bold text-slate-900">
              {accessibleModules.length} / {CRM_MODULE_REGISTRY.length}
            </strong>
          </div>
          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
            <span className="text-slate-500 text-[11px] block">Restricted Modules</span>
            <strong className="text-sm font-bold text-rose-700">
              {restrictedModules.length} Modules
            </strong>
          </div>
          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
            <span className="text-slate-500 text-[11px] block">Privileged Grants</span>
            <strong className="text-sm font-bold text-amber-700">
              {effectivePerms.sensitiveGrants.length} Grants
            </strong>
          </div>
          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
            <span className="text-slate-500 text-[11px] block">Union Evaluation</span>
            <strong className="text-sm font-bold text-indigo-700">RBAC + ReBAC</strong>
          </div>
        </div>
      </div>

      {/* Accessible Modules Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-emerald-50/60 border-b border-emerald-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Unlock className="w-4 h-4 text-emerald-600" />
            <h4 className="text-sm font-bold text-emerald-950">
              Accessible CRM Modules ({accessibleModules.length})
            </h4>
          </div>
          <span className="text-xs text-emerald-800 font-medium">
            Active permissions combined from all assigned roles
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {accessibleModules.length === 0 ? (
            <div className="p-6 text-center text-slate-400 text-xs">
              This employee currently has no accessible CRM modules (Default Deny).
            </div>
          ) : (
            accessibleModules.map((mod) => {
              const perm = effectivePerms.moduleAccess[mod.id];
              const scope = perm.scope;

              return (
                <div key={mod.id} className="p-4 hover:bg-slate-50/60 transition">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{mod.name}</span>
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {mod.category}
                        </span>
                        {mod.isHighSecurity && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            Strict Confidential
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{mod.description}</p>
                    </div>

                    {/* Scope Badge & Plain Language Explanation */}
                    <div className="shrink-0 text-left md:text-right">
                      <span
                        className={`inline-block px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wider ${
                          scope === 'all'
                            ? 'bg-purple-100 text-purple-800 border border-purple-200'
                            : scope === 'team'
                            ? 'bg-blue-100 text-blue-800 border border-blue-200'
                            : scope === 'assigned'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-800 border border-slate-200'
                        }`}
                      >
                        Scope: {scope.toUpperCase()}
                      </span>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-xs md:ml-auto">
                        {SCOPE_EXPLANATIONS[scope]}
                      </p>
                    </div>
                  </div>

                  {/* Allowed Action Pills */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 mr-1">
                      Allowed Actions:
                    </span>
                    {perm.actions.map((act) => (
                      <span
                        key={act}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700"
                      >
                        <Check className="w-3 h-3 text-emerald-600 stroke-[2.5]" />
                        {ACTION_LABELS[act]}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Restricted Modules Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-rose-50/60 border-b border-rose-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-600" />
            <h4 className="text-sm font-bold text-rose-950">
              Restricted CRM Modules ({restrictedModules.length})
            </h4>
          </div>
          <span className="text-xs text-rose-800 font-medium">
            Explicitly blocked or withheld by Default Deny policy
          </span>
        </div>

        <div className="divide-y divide-slate-100 text-xs">
          {restrictedModules.length === 0 ? (
            <div className="p-6 text-center text-slate-500">
              No restricted modules. This employee has company-wide access across all CRM sections.
            </div>
          ) : (
            restrictedModules.map((mod) => (
              <div
                key={mod.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">{mod.name}</span>
                    <span className="text-[10px] text-slate-500 font-medium">({mod.category})</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{mod.description}</p>
                </div>
                <div className="shrink-0 flex items-center gap-1.5 text-rose-700 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200 text-[11px] font-medium">
                  <XCircle className="w-3.5 h-3.5 text-rose-500" />
                  <span>Access Denied by Active Role Policies</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Privileged / Sensitive Grants Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Sensitive Operations & Privileged Grants
          </h4>
          <span className="text-xs font-semibold text-slate-600">
            {effectivePerms.sensitiveGrants.length} of {SENSITIVE_PERMISSIONS_REGISTRY.length} Grants
          </span>
        </div>

        {effectivePerms.sensitiveGrants.length === 0 ? (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center gap-2.5">
            <Info className="w-4 h-4 text-slate-500 shrink-0" />
            <span>
              Standard baseline security: No privileged financial, payroll, or administrative actions have been
              granted to {selectedEmployee.employeeName}.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {effectivePerms.sensitiveGrants.map((grantId) => {
              const meta = SENSITIVE_PERMISSIONS_REGISTRY.find((p) => p.id === grantId);
              if (!meta) return null;

              const isCritical = meta.riskLevel === 'Critical';

              return (
                <div
                  key={meta.id}
                  className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                    isCritical
                      ? 'bg-rose-50/70 border-rose-300 text-rose-950'
                      : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isCritical ? 'text-rose-600' : 'text-indigo-600'
                    }`}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{meta.label}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded uppercase ${
                          isCritical ? 'bg-rose-200 text-rose-900' : 'bg-indigo-200 text-indigo-900'
                        }`}
                      >
                        {meta.riskLevel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{meta.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

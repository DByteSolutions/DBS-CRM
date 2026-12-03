'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Eye,
  Pencil,
  Shield,
  ShieldCheck,
  Users,
  KeyRound,
  Power,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import {
  EmployeePermissionsConfig,
  fetchEmployeePermissionsConfig,
  resolveAvatarSrc,
  updateEmployeePermissionsConfig,
} from '@/lib/employeeAdminApi';

type ActionKey = 'view' | 'create' | 'edit' | 'delete' | 'export' | 'manage';
type ScopeKey = 'own' | 'assigned' | 'team' | 'all';

const CORE_MODULE_ROWS: Array<{
  moduleId: string;
  label: string;
  description: string;
  color: string;
}> = [
  {
    moduleId: 'leads',
    label: 'CRM Records (Leads & Deals)',
    description: 'Allow access to view, create, edit and delete CRM records.',
    color: 'bg-[#EAF0FF] text-[#3546F3]',
  },
  {
    moduleId: 'projects',
    label: 'Projects & Tasks',
    description: 'Allow modification of project milestones, tasks and deliverables.',
    color: 'bg-[#E5F8F3] text-[#0CA58A]',
  },
  {
    moduleId: 'teams',
    label: 'Manage Employees',
    description: 'Allow creating, updating and managing employee directory records.',
    color: 'bg-[#F3E8FF] text-[#7C3AED]',
  },
  {
    moduleId: 'permissions',
    label: 'Manage Permissions',
    description: 'Allow assigning roles and configuring access permissions for users.',
    color: 'bg-[#FEF3C7] text-[#D97706]',
  },
  {
    moduleId: 'finance',
    label: 'Finance & Billing',
    description: 'Allow access to quotations, invoices, payments and receivables.',
    color: 'bg-[#E0F2FE] text-[#0284C7]',
  },
  {
    moduleId: 'super_admin',
    label: 'Reset Passwords & Deactivate Accounts',
    description: 'Allow administrative account security actions (password reset & deactivation).',
    color: 'bg-[#FFEAF0] text-[#DC526A]',
  },
];

export default function ManageEmployeePermissionsPage() {
  const params = useParams();
  const router = useRouter();
  const employeeId = String(params?.id || '');

  const [config, setConfig] = useState<EmployeePermissionsConfig | null>(null);
  const [selectedRoleCode, setSelectedRoleCode] = useState('');
  const [moduleMatrix, setModuleMatrix] = useState<
    Record<string, { actions: ActionKey[]; scope: ScopeKey }>
  >({});
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const hydrateFromConfig = useCallback((data: EmployeePermissionsConfig) => {
    const primary = data.assignedRoles[0]?.code || data.account?.primaryRole || 'EMPLOYEE';
    setSelectedRoleCode(primary);
    const nextMatrix: Record<string, { actions: ActionKey[]; scope: ScopeKey }> = {};
    for (const row of CORE_MODULE_ROWS) {
      const existing = data.effectiveModules[row.moduleId];
      nextMatrix[row.moduleId] = existing
        ? { actions: [...existing.actions], scope: existing.scope }
        : { actions: [], scope: 'own' };
    }
    setModuleMatrix(nextMatrix);
  }, []);

  const loadConfig = useCallback(async () => {
    if (!employeeId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await fetchEmployeePermissionsConfig(employeeId);
      setConfig(data);
      hydrateFromConfig(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load permissions.');
    } finally {
      setLoading(false);
    }
  }, [employeeId, hydrateFromConfig]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const applyTemplateRole = (roleCode: string) => {
    setSelectedRoleCode(roleCode);
    const role = config?.availableRoles.find((r) => r.code === roleCode);
    if (!role) return;
    const nextMatrix: Record<string, { actions: ActionKey[]; scope: ScopeKey }> = {};
    for (const row of CORE_MODULE_ROWS) {
      const grant = role.permissions[row.moduleId];
      nextMatrix[row.moduleId] = grant
        ? { actions: [...grant.actions], scope: grant.scope }
        : { actions: [], scope: 'own' };
    }
    setModuleMatrix(nextMatrix);
  };

  const toggleAction = (moduleId: string, action: ActionKey) => {
    setModuleMatrix((prev) => {
      const current = prev[moduleId] ?? { actions: [], scope: 'own' as ScopeKey };
      const exists = current.actions.includes(action);
      const actions = exists
        ? current.actions.filter((a) => a !== action)
        : [...current.actions, action];
      return { ...prev, [moduleId]: { ...current, actions } };
    });
  };

  const changeScope = (moduleId: string, scope: ScopeKey) => {
    setModuleMatrix((prev) => {
      const current = prev[moduleId] ?? { actions: [], scope: 'own' as ScopeKey };
      return { ...prev, [moduleId]: { ...current, scope } };
    });
  };

  const handleSave = async () => {
    if (!selectedRoleCode) return;
    try {
      setSaving(true);
      setError(null);
      setSuccessMsg(null);
      const updated = await updateEmployeePermissionsConfig(employeeId, {
        primaryRoleCode: selectedRoleCode,
        customModuleOverrides: moduleMatrix,
        reason: reason.trim() || undefined,
      });
      setConfig(updated);
      hydrateFromConfig(updated);
      setSuccessMsg('Employee permissions and role assignment saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save permissions.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !config) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-56 bg-[#EDF1FA] rounded" />
          <div className="h-72 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  const { employee, availableRoles } = config;
  const avatarSrc = resolveAvatarSrc(employee.avatarUrl);

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#64718A] mb-1.5">
              <Link href="/admin/employees" className="hover:text-[#3546F3]">
                Employee Management
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link href={`/admin/employees/${employee.id}`} className="hover:text-[#3546F3]">
                {employee.fullName}
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#202844]">Manage Permissions</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] text-[#3546F3] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#202844]">Manage Employee Permissions</h1>
                <p className="text-xs text-[#64718A]">
                  Grant, update or revoke access permissions for the selected employee.
                </p>
              </div>
            </div>
          </div>

          <Link
            href="/admin/employees"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Employees
          </Link>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-xs text-[#DC526A] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-xl bg-[#E5F8F3] border border-[#B6EDE1] text-xs text-[#0CA58A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
          </div>
        )}

        {/* Employee Identity Card + Current Role */}
        <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={employee.fullName}
                className="w-16 h-16 rounded-2xl object-cover border border-[#E6E9F5]"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#3546F3] to-[#0CA58A] text-white flex items-center justify-center text-xl font-bold">
                {employee.initials}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#202844]">{employee.fullName}</h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E5F8F3] text-[#0CA58A]">
                  {employee.employmentStatus}
                </span>
              </div>
              <p className="text-xs text-[#64718A]">
                {employee.employeeCode} · {employee.designation} · {employee.department}
              </p>
              <p className="text-xs text-[#64718A]">{employee.workEmail}</p>
            </div>
          </div>

          <div className="min-w-[230px]">
            <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
              Current Role
            </label>
            <select
              value={selectedRoleCode}
              onChange={(e) => applyTemplateRole(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844]"
            >
              {availableRoles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 2-Column Main Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Permission Settings Matrix */}
          <div className="xl:col-span-2 bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F1F3FA]">
              <div>
                <h3 className="text-sm font-bold text-[#202844]">Permission Settings</h3>
                <p className="text-[11px] text-[#64718A]">
                  Configure what this employee can access and manage in the CRM.
                </p>
              </div>
              <div className="min-w-[220px]">
                <label className="block text-[10px] font-semibold text-[#64718A] mb-1">
                  Select Permission Template
                </label>
                <select
                  value={selectedRoleCode}
                  onChange={(e) => applyTemplateRole(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844]"
                >
                  {availableRoles.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name} ({r.type})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="divide-y divide-[#F1F3FA]">
              {CORE_MODULE_ROWS.map((row) => {
                const grant = moduleMatrix[row.moduleId] ?? { actions: [], scope: 'own' };
                return (
                  <div
                    key={row.moduleId}
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${row.color}`}
                      >
                        <Shield className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#202844]">{row.label}</p>
                        <p className="text-[11px] text-[#64718A]">{row.description}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {(['view', 'create', 'edit', 'delete'] as ActionKey[]).map((act) => (
                        <label
                          key={act}
                          className="inline-flex items-center gap-1.5 cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            checked={grant.actions.includes(act)}
                            onChange={() => toggleAction(row.moduleId, act)}
                            className="rounded border-[#DCE3FA] text-[#3546F3]"
                          />
                          <span className="capitalize text-[#202844] font-medium">
                            {act === 'create' ? 'Add' : act}
                          </span>
                        </label>
                      ))}
                      <select
                        value={grant.scope}
                        onChange={(e) => changeScope(row.moduleId, e.target.value as ScopeKey)}
                        className="px-2 py-1 rounded-lg border border-[#DCE3FA] bg-[#F7F8FF] text-[11px] font-semibold text-[#202844]"
                      >
                        <option value="own">Own</option>
                        <option value="assigned">Assigned</option>
                        <option value="team">Team</option>
                        <option value="all">All</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              <label className="block text-xs font-semibold text-[#202844] mb-1">
                Change Reason (Optional Audit Note)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Promoted to Project Lead with team-level edit rights"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => router.push(`/admin/employees/${employee.id}`)}
                className="px-4 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />{' '}
                {saving ? 'Saving...' : 'Save Permissions'}
              </button>
            </div>
          </div>

          {/* Right Column: Effective Access Summary + Authorization Notice */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#202844] pb-2 border-b border-[#F1F3FA]">
                Effective Access Summary
              </h3>
              <div className="space-y-2.5">
                {CORE_MODULE_ROWS.map((row) => {
                  const grant = moduleMatrix[row.moduleId];
                  const active = Boolean(grant && grant.actions.length > 0);
                  return (
                    <div key={row.moduleId} className="flex items-center gap-2">
                      {active ? (
                        <CheckCircle2 className="w-4 h-4 text-[#0CA58A] shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#DC526A] shrink-0" />
                      )}
                      <span className="text-[#202844] font-medium">
                        {row.label}
                        {active && grant
                          ? ` (${grant.actions.join(', ')} · ${grant.scope})`
                          : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#EEF4FF] rounded-2xl border border-[#D4E2FF] p-5 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-[#2B44B8] font-bold">
                <ShieldCheck className="w-4 h-4" /> Authorization Notice
              </div>
              <p className="text-[#445275] leading-relaxed">
                You are updating permissions for an employee account. Only Super Admin or users
                with permission management rights can make these changes, and self-escalation or
                demoting the final Super Admin is blocked.
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

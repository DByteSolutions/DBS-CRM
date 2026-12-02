/**
 * Dream Byte Solutions — Employee Role Assignment Modal
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { useState, useMemo } from 'react';
import {
  X,
  UserCheck,
  Shield,
  AlertTriangle,
  Plus,
  Trash2,
  Star,
  CheckCircle2,
  AlertOctagon,
} from 'lucide-react';
import { usePermissions } from '@/context/PermissionContext';
import { CRMRole } from '@/types/permissions';

interface AssignRoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeId: string;
}

export function AssignRoleModal({ isOpen, onClose, employeeId }: AssignRoleModalProps) {
  const {
    assignments,
    roles,
    assignRoleToEmployee,
    removeEmployeeRole,
    changePrimaryRole,
    createRole,
  } = usePermissions();

  const [selectedNewRoleId, setSelectedNewRoleId] = useState<string>('');
  const [addingRole, setAddingRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleCategory, setNewRoleCategory] = useState<CRMRole['category']>('Custom');
  const [newRoleTemplateId, setNewRoleTemplateId] = useState('');
  const [creatingRole, setCreatingRole] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const employeeAssignment = useMemo(
    () => assignments.find((a) => a.employeeId === employeeId),
    [assignments, employeeId]
  );

  // Available roles not yet assigned to this employee
  const availableRolesToAdd = useMemo(() => {
    if (!employeeAssignment) return roles.filter((r) => r.status === 'Active');
    const existingIds = new Set(employeeAssignment.assignedRoles.map((r) => r.roleId));
    return roles.filter((r) => !existingIds.has(r.id) && r.status === 'Active');
  }, [roles, employeeAssignment]);

  if (!isOpen || !employeeAssignment) return null;

  const handleAddRole = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!selectedNewRoleId) {
      setErrorMsg('Please select a role to assign.');
      return;
    }
    const res = await assignRoleToEmployee(employeeId, selectedNewRoleId, false);
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to assign role.');
    } else {
      setSelectedNewRoleId('');
      setSuccessMsg('Role assigned successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  const handleRemoveRole = async (roleId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await removeEmployeeRole(employeeId, roleId);
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to remove role.');
    } else {
      setSuccessMsg('Role removed successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  const handleSetPrimary = async (roleId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await changePrimaryRole(employeeId, roleId);
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to update primary role.');
    } else {
      setSuccessMsg('Primary role updated successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  const handleCreateInlineRole = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newRoleName.trim().length < 2) {
      setErrorMsg('Role name must be at least 2 characters.');
      return;
    }
    try {
      setCreatingRole(true);
      const res = await createRole({
        name: newRoleName.trim(),
        description: 'Custom organizational permission role.',
        category: newRoleCategory,
        templateRoleId: newRoleTemplateId || undefined,
      });
      if (!res.success || !res.roleId) {
        setErrorMsg(res.error || 'Failed to create role.');
        return;
      }
      setSelectedNewRoleId(res.roleId);
      setAddingRole(false);
      setNewRoleName('');
      setNewRoleTemplateId('');
      setSuccessMsg('Custom role created and selected. Click Assign to apply it.');
      setTimeout(() => setSuccessMsg(null), 3500);
    } finally {
      setCreatingRole(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-300">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Manage Employee Roles</h3>
              <p className="text-xs text-slate-300">
                {employeeAssignment.employeeName} ({employeeAssignment.department})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-700">
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Current Assigned Roles List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Assigned Roles ({employeeAssignment.assignedRoles.length})
              </span>
              <span className="text-[11px] text-slate-500">Additive Union applies</span>
            </div>

            <div className="space-y-2">
              {employeeAssignment.assignedRoles.map((r) => {
                const isPrimary = r.roleId === employeeAssignment.primaryRoleId;
                const roleDef = roles.find((item) => item.id === r.roleId);

                const handleCreateInlineRole = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newRoleName.trim().length < 2) {
      setErrorMsg('Role name must be at least 2 characters.');
      return;
    }
    try {
      setCreatingRole(true);
      const res = await createRole({
        name: newRoleName.trim(),
        description: 'Custom organizational permission role.',
        category: newRoleCategory,
        templateRoleId: newRoleTemplateId || undefined,
      });
      if (!res.success || !res.roleId) {
        setErrorMsg(res.error || 'Failed to create role.');
        return;
      }
      setSelectedNewRoleId(res.roleId);
      setAddingRole(false);
      setNewRoleName('');
      setNewRoleTemplateId('');
      setSuccessMsg('Custom role created and selected. Click Assign to apply it.');
      setTimeout(() => setSuccessMsg(null), 3500);
    } finally {
      setCreatingRole(false);
    }
  };

  return (
                  <div
                    key={r.roleId}
                    className={`flex items-center justify-between p-3 rounded-lg border transition ${
                      isPrimary
                        ? 'bg-indigo-50/60 border-indigo-200 shadow-xs'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-1.5 rounded-md ${
                          isPrimary
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        <Shield className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{r.roleName}</span>
                          {isPrimary && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-600 text-white">
                              <Star className="w-2.5 h-2.5 fill-white" />
                              Primary
                            </span>
                          )}
                          {roleDef?.isSystem ? (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                              System
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                              Custom
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Assigned on {new Date(r.assignedAt).toLocaleDateString('en-IN')} by {r.assignedBy}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isPrimary && (
                        <button
                          type="button"
                          onClick={() => handleSetPrimary(r.roleId)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-md transition"
                          title="Make this the primary role"
                        >
                          Set Primary
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveRole(r.roleId)}
                        disabled={employeeAssignment.assignedRoles.length <= 1}
                        className={`p-1.5 rounded-md transition ${
                          employeeAssignment.assignedRoles.length <= 1
                            ? 'text-slate-300 cursor-not-allowed'
                            : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                        }`}
                        title={
                          employeeAssignment.assignedRoles.length <= 1
                            ? 'Cannot remove the sole role; an employee must hold at least one role.'
                            : 'Revoke this role assignment'
                        }
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add Additional Role Section */}
          <div className="pt-3 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="block font-bold text-slate-900 text-xs uppercase tracking-wider">
                Assign Additional Role
              </span>
              <button
                type="button"
                onClick={() => {
                  setAddingRole((p) => !p);
                  setErrorMsg(null);
                }}
                className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                {addingRole ? 'Cancel' : '+ Add New Role'}
              </button>
            </div>

            {addingRole ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Role Name *
                    </label>
                    <input
                      type="text"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      placeholder="e.g. AI & ML Lead"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={newRoleCategory}
                      onChange={(e) => setNewRoleCategory(e.target.value as CRMRole['category'])}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs outline-none"
                    >
                      <option value="Custom">Custom</option>
                      <option value="Sales & Commercial">Sales &amp; Commercial</option>
                      <option value="Engineering & Delivery">Engineering &amp; Delivery</option>
                      <option value="Human Resources">Human Resources</option>
                      <option value="Finance & Billing">Finance &amp; Billing</option>
                      <option value="Operations">Operations</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Copy Permissions From (Optional)
                    </label>
                    <select
                      value={newRoleTemplateId}
                      onChange={(e) => setNewRoleTemplateId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs outline-none"
                    >
                      <option value="">-- Start with blank permissions --</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={creatingRole}
                    onClick={handleCreateInlineRole}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {creatingRole ? 'Creating...' : 'Create & Select'}
                  </button>
                </div>
              </div>
            ) : availableRolesToAdd.length === 0 ? (
              <p className="text-slate-500 italic text-xs">
                All available active roles have already been assigned to this employee.
              </p>
            ) : (
              <div className="flex items-center gap-2">
                <select
                  value={selectedNewRoleId}
                  onChange={(e) => {
                    if (e.target.value === '__add_new_role__') {
                      setAddingRole(true);
                      return;
                    }
                    setSelectedNewRoleId(e.target.value);
                  }}
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="">-- Select a role to assign --</option>
                  {availableRolesToAdd.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} {r.isSystem ? '(System)' : '(Custom)'} — {r.category}
                    </option>
                  ))}
                  <option value="__add_new_role__">+ Add new role...</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddRole}
                  disabled={!selectedNewRoleId}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition ${
                    selectedNewRoleId
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Assign
                </button>
              </div>
            )}
          </div>

          {/* Multi-role Notice */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 text-xs">
            <div className="font-semibold mb-0.5">Additive Union Policy:</div>
            When an employee holds multiple roles, their effective permissions equal the union of all granted actions,
            and the broadest data access scope across all active roles applies.
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-100 border-t border-slate-200 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Dream Byte Solutions — Role Create / Edit / Duplicate Modal
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { useState, useEffect } from 'react';
import { X, Shield, Copy, AlertCircle, CheckCircle2 } from 'lucide-react';
import { CRMRole } from '@/types/permissions';
import { usePermissions } from '@/context/PermissionContext';
import { useTeam } from '@/context/TeamContext';

interface RoleFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit' | 'duplicate';
  targetRole?: CRMRole;
  onSuccess?: (roleId: string) => void;
}

const ROLE_CATEGORIES = [
  'Sales & Commercial',
  'Engineering & Delivery',
  'Human Resources',
  'Finance & Billing',
  'General Operations',
  'Executive',
  'Custom',
];

export function RoleFormModal({
  isOpen,
  onClose,
  mode,
  targetRole,
  onSuccess,
}: RoleFormModalProps) {
  const { roles, createRole, updateRole, duplicateRole } = usePermissions();
  const { employees } = useTeam();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Sales & Commercial');
  const [templateRoleId, setTemplateRoleId] = useState('');
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (mode === 'edit' && targetRole) {
        setName(targetRole.name);
        setDescription(targetRole.description);
        setCategory(targetRole.category || 'Custom');
        setTemplateRoleId('');
        setSelectedEmployeeIds([]);
      } else if (mode === 'duplicate' && targetRole) {
        setName(`${targetRole.name} (Copy)`);
        setDescription(`Cloned copy of ${targetRole.name}. ${targetRole.description}`);
        setCategory(targetRole.category || 'Custom');
        setTemplateRoleId(targetRole.id);
        setSelectedEmployeeIds([]);
      } else {
        setName('');
        setDescription('');
        setCategory('Sales & Commercial');
        setTemplateRoleId('');
        setSelectedEmployeeIds([]);
      }
      setError('');
    }
  }, [isOpen, mode, targetRole]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Please provide a valid role name.');
      return;
    }

    if (mode === 'edit' && targetRole) {
      const res = await updateRole(targetRole.id, {
        name: name.trim(),
        description: description.trim(),
        category,
      });
      if (!res.success) {
        setError(res.error || 'Failed to update role.');
        return;
      }
      onSuccess?.(targetRole.id);
      onClose();
    } else if (mode === 'duplicate' && targetRole) {
      const res = await duplicateRole(targetRole.id, name.trim());
      if (!res.success || !res.newRoleId) {
        setError(res.error || 'Failed to duplicate role.');
        return;
      }
      onSuccess?.(res.newRoleId);
      onClose();
    } else {
      const res = await createRole({
        name: name.trim(),
        description: description.trim(),
        category,
        templateRoleId: templateRoleId || undefined,
        initialEmployeeIds: selectedEmployeeIds,
      });
      if (!res.success || !res.roleId) {
        setError(res.error || 'Failed to create custom role.');
        return;
      }
      onSuccess?.(res.roleId);
      onClose();
    }
  };

  const isSystemRole = targetRole?.type === 'System';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {mode === 'edit' ? 'Edit Role Details' : mode === 'duplicate' ? 'Duplicate Role' : 'Create Custom Role'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {mode === 'edit'
                  ? 'Update role description and organizational category'
                  : 'Configure a tailored organizational role for staff members'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Role Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Role Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={mode === 'edit' && isSystemRole}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sales Executive, QA Lead, Recruitment Coordinator"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
            />
            {mode === 'edit' && isSystemRole && (
              <p className="text-[11px] text-slate-400 mt-1">
                System role names are protected and cannot be altered.
              </p>
            )}
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Department Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {ROLE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Role Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Clarify what this role is authorized to perform and which squad it serves..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Template Copy (Create Mode Only) */}
          {mode === 'create' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Copy Permission Grants From Template (Optional)
              </label>
              <select
                value={templateRoleId}
                onChange={(e) => setTemplateRoleId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Start with zero permissions (Default Deny)</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    Copy from: {r.name} ({r.type})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 mt-1">
                If left blank, this role will have zero permissions until you configure the matrix.
              </p>
            </div>
          )}

          {/* Initial Staff Assignment (Create Mode Only) */}
          {mode === 'create' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Initial Employee Assignments (Optional)
              </label>
              <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl p-2 space-y-1.5 bg-slate-50/50 dark:bg-slate-850">
                {employees.map((emp) => {
                  const isSelected = selectedEmployeeIds.includes(emp.id);

                  return (
                    <label
                      key={emp.id}
                      className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-800 cursor-pointer text-xs transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedEmployeeIds((prev) => [...prev, emp.id]);
                          } else {
                            setSelectedEmployeeIds((prev) => prev.filter((id) => id !== emp.id));
                          }
                        }}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {emp.fullName}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        ({emp.department})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              {mode === 'edit' ? 'Save Changes' : mode === 'duplicate' ? 'Create Clone' : 'Create Role'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

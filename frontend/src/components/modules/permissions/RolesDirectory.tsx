/**
 * Dream Byte Solutions — Roles Directory Component
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { useState } from 'react';
import {
  Shield,
  Layers,
  Search,
  Filter,
  MoreVertical,
  Edit2,
  Copy,
  Trash2,
  Power,
  Grid,
  List,
  CheckCircle2,
  AlertTriangle,
  Lock,
  ArrowRight,
  UserCheck,
} from 'lucide-react';
import { CRMRole } from '@/types/permissions';
import { usePermissions } from '@/context/PermissionContext';
import { filterRoles } from '@/lib/permissionSelectors';

interface RolesDirectoryProps {
  onSelectRoleForMatrix: (roleId: string) => void;
  onEditRoleClick: (role: CRMRole) => void;
  onDuplicateRoleClick: (role: CRMRole) => void;
  onAssignRoleClick: (roleId: string) => void;
}

export function RolesDirectory({
  onSelectRoleForMatrix,
  onEditRoleClick,
  onDuplicateRoleClick,
  onAssignRoleClick,
}: RolesDirectoryProps) {
  const { roles, toggleRoleStatus, deleteCustomRole } = usePermissions();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | 'System' | 'Custom'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [activeMenuRoleId, setActiveMenuRoleId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string>('');

  const filteredRoles = filterRoles(roles, searchQuery, typeFilter, statusFilter);

  const handleDelete = (role: CRMRole) => {
    setDeleteError('');
    const confirmed = window.confirm(
      `Are you sure you want to delete the custom role "${role.name}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    void deleteCustomRole(role.id).then((res) => {
      if (!res.success) {
        setDeleteError(res.error || 'Failed to delete role.');
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Search and Filters Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search roles by title, category, description..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | 'System' | 'Custom')}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="All">All Types</option>
            <option value="System">System Built-in</option>
            <option value="Custom">Custom Roles</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Active' | 'Inactive')}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-700 p-0.5 rounded-xl self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'table'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Table View"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('card')}
            className={`p-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'card'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Card View"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {deleteError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{deleteError}</span>
          </div>
          <button
            type="button"
            onClick={() => setDeleteError('')}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Directory Content */}
      {filteredRoles.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-12 text-center text-xs text-slate-500 space-y-2">
          <Shield className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="font-semibold text-slate-700 dark:text-slate-300">No roles match your filter criteria.</p>
          <p className="text-[11px] text-slate-400">Try adjusting your search terms or clearing status filters.</p>
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Role Title & Type</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Assigned Staff</th>
                  <th className="py-3 px-4">Configured Grants</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRoles.map((role) => {
                  const moduleCount = Object.keys(role.permissions).length;
                  const isSystem = role.type === 'System';

                  return (
                    <tr
                      key={role.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-850/60 transition-colors group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                              isSystem
                                ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400'
                                : 'bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400'
                            }`}
                          >
                            {isSystem ? <Shield className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {role.name}
                              </span>
                              <span
                                className={`px-2 py-0.2 rounded text-[10px] font-bold uppercase tracking-wider ${
                                  isSystem
                                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300'
                                    : 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300'
                                }`}
                              >
                                {role.type}
                              </span>
                              {role.isProtected && (
                                <span
                                  className="text-slate-400"
                                  title="Protected System Role (Cannot delete or rename)"
                                >
                                  <Lock className="w-3 h-3" />
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-slate-500 line-clamp-1 mt-0.5 max-w-md">
                              {role.description}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {role.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {role.assignedEmployeeCount}
                        </span>{' '}
                        <span className="text-[11px] text-slate-400">staff</span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {moduleCount}
                        </span>{' '}
                        <span className="text-[11px] text-slate-400">modules</span>
                        {role.sensitiveGrants.length > 0 && (
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 ml-1 font-semibold">
                            (+{role.sensitiveGrants.length} sensitive)
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            role.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              role.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {role.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectRoleForMatrix(role.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 font-semibold text-xs transition-colors"
                          >
                            <span>Permissions</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditRoleClick(role)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Edit Role Metadata"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDuplicateRoleClick(role)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Duplicate Role"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {!isSystem && (
                            <>
                              <button
                                type="button"
                                onClick={() => void toggleRoleStatus(role.id)}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  role.status === 'Active'
                                    ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                                    : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                                }`}
                                title={role.status === 'Active' ? 'Deactivate Role' : 'Activate Role'}
                              >
                                <Power className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDelete(role)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                title="Delete Custom Role"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CARD VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRoles.map((role) => {
            const moduleCount = Object.keys(role.permissions).length;
            const isSystem = role.type === 'System';

            return (
              <div
                key={role.id}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:border-blue-300 dark:hover:border-blue-700 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`p-2 rounded-xl shrink-0 ${
                          isSystem
                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400'
                            : 'bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400'
                        }`}
                      >
                        {isSystem ? <Shield className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                          {role.name}
                        </h4>
                        <span className="text-[11px] text-slate-400">
                          {role.category}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        isSystem
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300'
                          : 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300'
                      }`}
                    >
                      {role.type}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {role.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Assigned Staff</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {role.assignedEmployeeCount} members
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Configured Grants</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {moduleCount} modules
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditRoleClick(role)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateRoleClick(role)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {!isSystem && (
                      <button
                        type="button"
                        onClick={() => handleDelete(role)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectRoleForMatrix(role.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition-colors"
                  >
                    <span>Edit Permissions</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

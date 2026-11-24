/**
 * Dream Byte Solutions — Employee Role Assignment Directory
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Filter,
  Shield,
  Star,
  CheckCircle2,
  Edit2,
  Eye,
  Sliders,
  ChevronRight,
  UserCheck,
} from 'lucide-react';
import { usePermissions } from '@/context/PermissionContext';
import { AssignRoleModal } from './AssignRoleModal';
import { EmployeeRoleAssignment } from '@/types/permissions';

interface EmployeeRoleDirectoryProps {
  onInspectEmployee?: (employeeId: string) => void;
}

export function EmployeeRoleDirectory({ onInspectEmployee }: EmployeeRoleDirectoryProps) {
  const { assignments, roles } = usePermissions();

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');

  // Modal state
  const [selectedEmployeeIdForModal, setSelectedEmployeeIdForModal] = useState<string | null>(null);

  // Departments list
  const departments = useMemo(() => {
    const set = new Set(assignments.map((a) => a.department));
    return ['all', ...Array.from(set)];
  }, [assignments]);

  // Filtered employees
  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      const matchesSearch =
        searchQuery.trim() === '' ||
        a.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.designation.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.employeeId.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDept =
        departmentFilter === 'all' || a.department.toLowerCase() === departmentFilter.toLowerCase();

      const matchesRole =
        roleFilter === 'all' ||
        a.assignedRoles.some((r) => r.roleId === roleFilter || r.roleName.toLowerCase() === roleFilter.toLowerCase());

      return matchesSearch && matchesDept && matchesRole;
    });
  }, [assignments, searchQuery, departmentFilter, roleFilter]);

  return (
    <div className="space-y-6">
      {/* Search and Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1 relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search employees by name, role or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Dept:</span>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'all' ? 'All Departments' : d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>Role:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none"
            >
              <option value="all">All Roles</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Employee Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Employee Role Directory ({filteredAssignments.length} Members)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Multi-role assignments evaluated with Additive Union RBAC
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department & Designation</th>
                <th className="py-3 px-4">Primary Role</th>
                <th className="py-3 px-4">Additional Roles</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No employees matching the search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredAssignments.map((emp) => {
                  const primaryRole = emp.assignedRoles.find(
                    (r) => r.roleId === emp.primaryRoleId
                  ) || emp.assignedRoles[0];
                  const secondaryRoles = emp.assignedRoles.filter(
                    (r) => r.roleId !== emp.primaryRoleId
                  );

                  return (
                    <tr key={emp.employeeId} className="hover:bg-slate-50/70 transition">
                      {/* Name & ID */}
                      <td className="py-3 px-4 align-middle">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs">
                            {emp.employeeName
                              .split(' ')
                              .map((n) => n[0])
                              .join('')}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{emp.employeeName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {emp.employeeId}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Dept & Designation */}
                      <td className="py-3 px-4 align-middle">
                        <div className="font-medium text-slate-800">{emp.designation}</div>
                        <div className="text-[11px] text-slate-500">{emp.department}</div>
                      </td>

                      {/* Primary Role Badge */}
                      <td className="py-3 px-4 align-middle">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-50 border border-indigo-200 text-indigo-700">
                          <Star className="w-3 h-3 fill-indigo-600 text-indigo-600" />
                          {primaryRole?.roleName || 'None'}
                        </span>
                      </td>

                      {/* Secondary Roles Badges */}
                      <td className="py-3 px-4 align-middle">
                        {secondaryRoles.length === 0 ? (
                          <span className="text-slate-400 italic text-[11px]">None</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {secondaryRoles.map((r) => (
                              <span
                                key={r.roleId}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 border border-slate-200 text-slate-700"
                              >
                                <Shield className="w-2.5 h-2.5 text-slate-500" />
                                {r.roleName}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3 px-4 text-right align-middle">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedEmployeeIdForModal(emp.employeeId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition"
                            title="Assign or revoke roles"
                          >
                            <Sliders className="w-3.5 h-3.5 text-slate-500" />
                            Manage Roles
                          </button>
                          {onInspectEmployee && (
                            <button
                              type="button"
                              onClick={() => onInspectEmployee(emp.employeeId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-md transition"
                              title="Inspect effective permissions for this employee"
                            >
                              <Eye className="w-3.5 h-3.5 text-indigo-600" />
                              Inspect
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Assignment Modal */}
      {selectedEmployeeIdForModal && (
        <AssignRoleModal
          isOpen={true}
          onClose={() => setSelectedEmployeeIdForModal(null)}
          employeeId={selectedEmployeeIdForModal}
        />
      )}
    </div>
  );
}

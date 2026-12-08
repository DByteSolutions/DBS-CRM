'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  Filter,
  X,
  Phone,
  Mail,
  User,
  Building2,
  Layers,
  ArrowUpDown,
  Eye,
  MessageSquare,
  Briefcase,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import {
  Employee,
  Department,
  DEPARTMENTS,
  EmployeeStatus,
  EMPLOYEE_STATUSES,
  Team,
} from '@/types/team';
import { Pagination } from '@/components/ui/Pagination';
import { ActionDropdown } from '@/components/ui/ActionDropdown';

interface EmployeeDirectoryProps {
  employees: Employee[];
  teams: Team[];
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

type SortField = 'fullName' | 'department' | 'designation' | 'status';
type SortOrder = 'asc' | 'desc';

export function EmployeeDirectory({
  employees,
  teams,
  onResetFilters,
  hasActiveFilters,
}: EmployeeDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<Department | 'All'>('All');
  const [selectedTeam, setSelectedTeam] = useState<string | 'All'>('All');
  const [selectedStatus, setSelectedStatus] = useState<EmployeeStatus | 'All'>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<SortField>('fullName');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Filter Logic
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesName = emp.fullName.toLowerCase().includes(query);
        const matchesCode = emp.employeeCode.toLowerCase().includes(query);
        const matchesDesig = emp.designation.toLowerCase().includes(query);
        const matchesDept = emp.department.toLowerCase().includes(query);
        const matchesEmail = emp.workEmail.toLowerCase().includes(query);
        const matchesSkills = emp.skills.some((s) => s.toLowerCase().includes(query));

        if (!matchesName && !matchesCode && !matchesDesig && !matchesDept && !matchesEmail && !matchesSkills) {
          return false;
        }
      }

      // 2. Department Filter
      if (selectedDept !== 'All' && emp.department !== selectedDept) {
        return false;
      }

      // 3. Team Filter
      if (selectedTeam !== 'All' && !emp.teamIds.includes(selectedTeam)) {
        return false;
      }

      // 4. Status Filter
      if (selectedStatus !== 'All' && emp.status !== selectedStatus) {
        return false;
      }

      return true;
    });
  }, [employees, searchQuery, selectedDept, selectedTeam, selectedStatus]);

  // Sort Logic
  const sortedEmployees = useMemo(() => {
    return [...filteredEmployees].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'fullName') {
        comparison = a.fullName.localeCompare(b.fullName);
      } else if (sortField === 'department') {
        comparison = a.department.localeCompare(b.department);
      } else if (sortField === 'designation') {
        comparison = a.designation.localeCompare(b.designation);
      } else {
        comparison = a.status.localeCompare(b.status);
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [filteredEmployees, sortField, sortOrder]);

  // Pagination
  const totalPages = Math.ceil(sortedEmployees.length / pageSize) || 1;
  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedEmployees.slice(start, start + pageSize);
  }, [sortedEmployees, currentPage, pageSize]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const renderStatusBadge = (status: EmployeeStatus) => {
    switch (status) {
      case 'In Office':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            In Office
          </span>
        );
      case 'Remote':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
            Remote
          </span>
        );
      case 'Active':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Active
          </span>
        );
      case 'On Leave':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            On Leave
          </span>
        );
    }
  };

  const getTeamNames = (teamIds: string[]) => {
    return teamIds
      .map((id) => teams.find((t) => t.id === id)?.name)
      .filter(Boolean) as string[];
  };

  return (
    <div className="space-y-4">
      {/* Search & Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-3.5 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Instant Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search directory by employee name, ID, job role, department, team, or skills..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-slate-50/60 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Department Filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value as Department | 'All')}
              className="px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <select
              value={selectedTeam}
              onChange={(e) => setSelectedTeam(e.target.value)}
              className="px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as EmployeeStatus | 'All')}
              className="px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Statuses</option>
              {EMPLOYEE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {(searchQuery || selectedDept !== 'All' || selectedTeam !== 'All' || selectedStatus !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedDept('All');
                  setSelectedTeam('All');
                  setSelectedStatus('All');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                title="Reset filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Counter */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-100">
          <span>
            Showing <strong className="text-slate-700">{filteredEmployees.length}</strong> of{' '}
            <strong>{employees.length}</strong> team members
          </span>
          <span className="text-[10px] text-slate-400 italic">
            General Directory • Confidential HR data restricted
          </span>
        </div>
      </div>

      {/* =========================================================================
          Desktop Responsive Table
          ========================================================================= */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th
                  onClick={() => handleSort('fullName')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Staff Member</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('designation')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Designation</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('department')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Department</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4">Assigned Team(s)</th>
                <th className="py-3 px-4">Reporting Manager</th>
                <th className="py-3 px-4">Work Contact</th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Status</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {paginatedEmployees.map((emp, index) => {
                const empTeams = getTeamNames(emp.teamIds);
                const isLastThreeRows = index >= paginatedEmployees.length - 3;

                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-indigo-50/30 transition-colors group"
                  >
                    {/* Employee Name & Code */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                          {emp.initials}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/team/${emp.id}`}
                            className="font-bold text-navy-900 hover:text-indigo-600 transition-colors block truncate max-w-[170px]"
                            title={emp.fullName}
                          >
                            {emp.fullName}
                          </Link>
                          <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded font-semibold">
                            {emp.employeeCode}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Designation */}
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-800 block truncate max-w-[160px]">
                        {emp.designation}
                      </span>
                      <span className="text-[10px] text-slate-400 block">{emp.location}</span>
                    </td>

                    {/* Department */}
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200/80 truncate max-w-[150px]">
                        {emp.department}
                      </span>
                    </td>

                    {/* Teams */}
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-[180px]">
                        {empTeams.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">None assigned</span>
                        ) : (
                          empTeams.map((tName, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100 truncate"
                            >
                              {tName}
                            </span>
                          ))
                        )}
                      </div>
                    </td>

                    {/* Reporting Manager */}
                    <td className="py-3.5 px-4">
                      {emp.reportingManagerName ? (
                        <span className="text-slate-700 font-medium truncate block max-w-[130px]">
                          {emp.reportingManagerName}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">Executive Board</span>
                      )}
                    </td>

                    {/* Work Contact */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <a
                          href={`mailto:${emp.workEmail}`}
                          className="text-slate-600 hover:text-indigo-600 flex items-center gap-1 text-[11px] truncate max-w-[160px] transition-colors"
                          title={emp.workEmail}
                        >
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{emp.workEmail}</span>
                        </a>
                        <a
                          href={`tel:${emp.workPhone}`}
                          className="text-slate-500 hover:text-indigo-600 flex items-center gap-1 text-[11px] transition-colors"
                        >
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{emp.workPhone}</span>
                        </a>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      {renderStatusBadge(emp.status)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right align-top">
                      <ActionDropdown
                        items={[
                          {
                            label: 'View Profile',
                            icon: <Eye className="w-4 h-4" />,
                            onClick: () => {
                              window.location.href = `/team/${emp.id}`;
                            },
                          },
                          {
                            label: 'Message',
                            icon: <MessageSquare className="w-4 h-4" />,
                            onClick: () => {
                              window.location.href = `/chat?recipient=${emp.id}`;
                            },
                          },
                        ]}
                        forceUpwards={isLastThreeRows}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* =========================================================================
          Mobile Stacked Cards (Hidden on md+)
          ========================================================================= */}
      <div className="md:hidden space-y-3">
        {paginatedEmployees.map((emp) => {
          const empTeams = getTeamNames(emp.teamIds);

          return (
            <div
              key={emp.id}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                    {emp.initials}
                  </div>
                  <div>
                    <Link
                      href={`/team/${emp.id}`}
                      className="font-bold text-navy-900 hover:text-indigo-600 text-sm leading-tight block"
                    >
                      {emp.fullName}
                    </Link>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded font-semibold">
                        {emp.employeeCode}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {emp.designation}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">{renderStatusBadge(emp.status)}</div>
              </div>

              {/* Department & Teams */}
              <div className="p-2.5 bg-slate-50 rounded-lg text-xs space-y-1">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-semibold">{emp.department}</span>
                  <span className="text-slate-500">{emp.location}</span>
                </div>
                {empTeams.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-200/60">
                    {empTeams.map((t, idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Contact Shortcuts */}
              <div className="flex items-center justify-between text-xs pt-1">
                <a
                  href={`mailto:${emp.workEmail}`}
                  className="text-indigo-600 flex items-center gap-1 truncate max-w-[180px]"
                >
                  <Mail className="w-3 h-3 shrink-0" />
                  <span className="truncate">{emp.workEmail}</span>
                </a>
                <a
                  href={`tel:${emp.workPhone}`}
                  className="text-indigo-600 flex items-center gap-1"
                >
                  <Phone className="w-3 h-3 shrink-0" />
                  <span>{emp.workPhone}</span>
                </a>
              </div>

              {/* Actions */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <Link
                  href={`/team/${emp.id}`}
                  className="py-1.5 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold text-center transition-colors flex items-center justify-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Profile</span>
                </Link>
                <Link
                  href={`/chat?recipient=${emp.id}`}
                  className="py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium text-center transition-colors flex items-center justify-center gap-1"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Message</span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={sortedEmployees.length}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
}

'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Users,
  FolderKanban,
  CheckSquare,
  Clock,
  BatteryCharging,
  AlertTriangle,
  Search,
  Filter,
  RotateCcw,
  Plus,
  Download,
  ChevronDown,
  ChevronRight,
  UserCheck,
  TrendingUp,
  BarChart2,
  Calendar,
  AlertCircle,
  Kanban,
  GanttChart,
  CalendarClock,
} from 'lucide-react';
import { fetchTeamWorkload } from '@/lib/projectsApi';
import { TeamWorkloadResponse, TeamWorkloadMember } from '@/types/projects';

interface TeamWorkloadViewProps {
  onTabChange: (tab: 'projects' | 'kanban' | 'gantt' | 'timeline' | 'resources') => void;
  onOpenAssignModal?: () => void;
}

export function TeamWorkloadView({
  onTabChange,
  onOpenAssignModal,
}: TeamWorkloadViewProps) {
  const [data, setData] = useState<TeamWorkloadResponse | null>(null);
  const [search, setSearch] = useState<string>('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState<boolean>(false);
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState<boolean>(false);
  const [openMemberMenuId, setOpenMemberMenuId] = useState<string | null>(null);
  const [minUtilization, setMinUtilization] = useState<number>(0);
  const [overallocatedOnly, setOverallocatedOnly] = useState<boolean>(false);

  const moreActionsRef = useRef<HTMLDivElement | null>(null);
  const advancedFiltersRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetchTeamWorkload({
      search,
      department: departmentFilter === 'All' ? undefined : departmentFilter,
      role: roleFilter === 'All' ? undefined : roleFilter,
      status: statusFilter === 'All' ? undefined : statusFilter,
    })
      .then((res) => setData(res))
      .catch((err) => console.error('Failed to fetch workload:', err));
  }, [search, departmentFilter, roleFilter, statusFilter, reloadKey]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (moreActionsRef.current && !moreActionsRef.current.contains(event.target as Node)) {
        setIsMoreActionsOpen(false);
      }
      if (advancedFiltersRef.current && !advancedFiltersRef.current.contains(event.target as Node)) {
        setIsAdvancedFiltersOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const members = data?.members || [];

  const visibleMembers = useMemo(() => {
    return members.filter((m) => {
      if (overallocatedOnly && m.status !== 'Overloaded') return false;
      if (m.workloadPercentage < minUtilization) return false;
      return true;
    });
  }, [members, overallocatedOnly, minUtilization]);

  const resetAllFilters = () => {
    setSearch('');
    setDepartmentFilter('All');
    setRoleFilter('All');
    setStatusFilter('All');
    setMinUtilization(0);
    setOverallocatedOnly(false);
  };

  const handleExportReport = () => {
    const rows = [
      [
        'Employee',
        'Role',
        'Department',
        'Active Projects',
        'Assigned Tasks',
        'Weekly Hours',
        'Max Weekly Hours',
        'Workload %',
        'Status',
      ],
      ...visibleMembers.map((m) => [
        m.name,
        m.role,
        m.department,
        String(m.activeProjectsCount),
        String(m.assignedTasksCount),
        String(m.weeklyHours),
        String(m.maxWeeklyHours),
        `${m.workloadPercentage}%`,
        m.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'team-workload-report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: 'Overloaded' | 'Balanced' | 'Underallocated') => {
    switch (status) {
      case 'Overloaded':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">Overloaded</span>;
      case 'Balanced':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">Balanced</span>;
      case 'Underallocated':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">Underallocated</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">{status}</span>;
    }
  };

  const getBarColor = (status: 'Overloaded' | 'Balanced' | 'Underallocated') => {
    switch (status) {
      case 'Overloaded':
        return 'bg-rose-500';
      case 'Balanced':
        return 'bg-emerald-500';
      case 'Underallocated':
        return 'bg-blue-500';
      default:
        return 'bg-slate-400';
    }
  };

  return (
    <div className="space-y-5 pb-20">
      {/* 1. Header Section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Team Workload & Resource Management
            </h1>
            <p className="text-xs text-slate-500">
              Monitor team allocation, task distribution, and capacity planning across all active projects.
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <button
            onClick={() => onOpenAssignModal ? onOpenAssignModal() : alert('Assign Team Member modal')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Assign Team Member</span>
          </button>

          <button
            onClick={handleExportReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-sm transition-colors"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export Report</span>
          </button>

          <div className="relative" ref={moreActionsRef}>
            <button
              onClick={() => setIsMoreActionsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-sm transition-colors"
            >
              <span>••• More Actions</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {isMoreActionsOpen && (
              <div className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-20">
                <button
                  onClick={() => {
                    setReloadKey((prev) => prev + 1);
                    setIsMoreActionsOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  Refresh Data
                </button>
                <button
                  onClick={() => {
                    handleExportReport();
                    setIsMoreActionsOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  Export Report
                </button>
                <button
                  onClick={() => {
                    resetAllFilters();
                    setIsMoreActionsOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  Reset All Filters
                </button>
                <button
                  onClick={() => {
                    onTabChange('kanban');
                    setIsMoreActionsOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  View Kanban Board
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Six KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Team Members */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Team Members</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{data?.kpis?.teamMembers?.value ?? 12}</div>
            <div className="text-[11px] font-medium text-emerald-600 mt-0.5">
              ↑ {data?.kpis?.teamMembers?.trend ?? '100% active'}
            </div>
          </div>
        </div>

        {/* Assigned Projects */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Assigned Projects</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{data?.kpis?.assignedProjects?.value ?? 24}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              {data?.kpis?.assignedProjects?.trend ?? 'across 6 types'}
            </div>
          </div>
        </div>

        {/* Assigned Tasks */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Assigned Tasks</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <CheckSquare className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{data?.kpis?.assignedTasks?.value ?? 138}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              {data?.kpis?.assignedTasks?.trend ?? '82 in progress'}
            </div>
          </div>
        </div>

        {/* Estimated Hours */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Estimated Hours</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{data?.kpis?.estimatedHours?.value ?? '1,560 h'}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              {data?.kpis?.estimatedHours?.trend ?? 'this month'}
            </div>
          </div>
        </div>

        {/* Available Capacity */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Available Capacity</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <BatteryCharging className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{data?.kpis?.availableCapacity?.value ?? '1,248 h'}</div>
            <div className="text-[11px] font-medium text-emerald-600 mt-0.5">
              {data?.kpis?.availableCapacity?.trend ?? '44% available'}
            </div>
          </div>
        </div>

        {/* Overallocated */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Overallocated</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{data?.kpis?.overallocated?.value ?? 2}</div>
            <div className="text-[11px] font-medium text-rose-600 mt-0.5">
              {data?.kpis?.overallocated?.trend ?? 'needs rebalancing'}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Navigation View Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => onTabChange('projects')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
        >
          <FolderKanban className="w-4 h-4" />
          <span>All Projects</span>
        </button>

        <button
          onClick={() => onTabChange('kanban')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
        >
          <Kanban className="w-4 h-4" />
          <span>Kanban Board</span>
        </button>

        <button
          onClick={() => onTabChange('gantt')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
        >
          <GanttChart className="w-4 h-4" />
          <span>Gantt Chart</span>
        </button>

        <button
          onClick={() => onTabChange('timeline')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
        >
          <CalendarClock className="w-4 h-4" />
          <span>Timeline</span>
        </button>

        <button
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow-sm"
        >
          <Users className="w-4 h-4" />
          <span>Resources</span>
        </button>
      </div>

      {/* 4. Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[260px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team member by name, role, department..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
          >
            <option value="All">Department: All</option>
            <option value="Engineering">Engineering</option>
            <option value="Project Management">Project Management</option>
            <option value="Product & Analysis">Product & Analysis</option>
            <option value="Quality Assurance">Quality Assurance</option>
            <option value="Design & Product">Design & Product</option>
            <option value="Infrastructure">Infrastructure</option>
            <option value="Database Ops">Database Ops</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
          >
            <option value="All">Role: All</option>
            <option value="Senior Project Manager">Senior Project Manager</option>
            <option value="Tech Lead & Full Stack">Tech Lead & Full Stack</option>
            <option value="Senior QA Engineer">Senior QA Engineer</option>
            <option value="Backend Lead">Backend Lead</option>
            <option value="Full Stack Developer">Full Stack Developer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
          >
            <option value="All">Workload Status: All</option>
            <option value="Overloaded">Overloaded</option>
            <option value="Balanced">Balanced</option>
            <option value="Underallocated">Underallocated</option>
          </select>

          <button
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>

        <div className="relative" ref={advancedFiltersRef}>
          <button
            onClick={() => setIsAdvancedFiltersOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
          >
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Advanced Filters</span>
          </button>
          {isAdvancedFiltersOpen && (
            <div className="absolute right-0 mt-1 w-64 bg-white border border-slate-200 rounded-lg shadow-lg p-3 space-y-3 z-20">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Minimum Utilization: {minUtilization}%
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={minUtilization}
                  onChange={(e) => setMinUtilization(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={overallocatedOnly}
                  onChange={(e) => setOverallocatedOnly(e.target.checked)}
                />
                <span>Show only overallocated members</span>
              </label>
              <button
                onClick={() => {
                  setMinUtilization(0);
                  setOverallocatedOnly(false);
                }}
                className="w-full text-xs text-slate-500 hover:text-slate-800 text-left"
              >
                Clear advanced filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 5. Two-Column Layout: Left (8 cols Table) + Right (4 cols Widgets) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (8 cols): Team Allocation Table */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800">
              Team Allocation ({visibleMembers.length} Members)
            </h3>
            <span className="text-[11px] text-slate-500">Max standard capacity: 40h / week</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-3.5 min-w-[170px]">Employee</th>
                  <th className="py-2.5 px-3 min-w-[170px]">Role / Department</th>
                  <th className="py-2.5 px-2.5 text-center min-w-[80px]">Active Projects</th>
                  <th className="py-2.5 px-2.5 text-center min-w-[70px]">Assigned Tasks</th>
                  <th className="py-2.5 px-3 min-w-[95px]">Weekly Hours</th>
                  <th className="py-2.5 px-3 min-w-[120px]">Workload %</th>
                  <th className="py-2.5 px-3 min-w-[95px]">Status</th>
                  <th className="py-2.5 px-2 text-center min-w-[50px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {visibleMembers.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-xs text-slate-400">
                      No team members match the current filters.
                    </td>
                  </tr>
                )}
                {visibleMembers.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Employee */}
                    <td className="py-3 px-3.5">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-full ${m.avatarColor || 'bg-blue-600'} text-white text-[10px] font-bold flex items-center justify-center shrink-0 shadow-xs`}
                        >
                          {m.initials}
                        </div>
                        <span className="font-semibold text-slate-900">{m.name}</span>
                      </div>
                    </td>

                    {/* Role / Department */}
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800">{m.role}</div>
                      <div className="text-[10px] text-slate-400">{m.department}</div>
                    </td>

                    {/* Active Projects */}
                    <td className="py-3 px-2.5 text-center font-semibold text-slate-800">
                      {m.activeProjectsCount}
                    </td>

                    {/* Assigned Tasks */}
                    <td className="py-3 px-2.5 text-center font-semibold text-slate-800">
                      {m.assignedTasksCount}
                    </td>

                    {/* Weekly Hours */}
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">{m.weeklyHours}h/w</div>
                      <div className="text-[10px] text-slate-400">Max {m.maxWeeklyHours}h</div>
                    </td>

                    {/* Workload % */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${getBarColor(m.status)}`}
                            style={{ width: `${Math.min(100, m.workloadPercentage)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-slate-800">
                          {m.workloadPercentage}%
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3">
                      {getStatusBadge(m.status)}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-2 text-center relative">
                      <button
                        onClick={() =>
                          setOpenMemberMenuId((prev) => (prev === m.id ? null : m.id))
                        }
                        className="text-slate-400 hover:text-slate-700 p-1"
                      >
                        •••
                      </button>
                      {openMemberMenuId === m.id && (
                        <div className="absolute right-2 mt-1 w-44 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-20 text-left">
                          <button
                            onClick={() => {
                              onOpenAssignModal?.();
                              setOpenMemberMenuId(null);
                            }}
                            className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            Adjust Allocation
                          </button>
                          <button
                            onClick={() => {
                              onTabChange('kanban');
                              setOpenMemberMenuId(null);
                            }}
                            className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            View Tasks in Kanban
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column (4 cols): Workload Distribution + Capacity + Deadlines */}
        <div className="lg:col-span-4 space-y-4">
          {/* Card 1: Workload Distribution */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-800">Workload Distribution</h3>

            {/* Donut representation */}
            <div className="flex items-center justify-center py-2">
              <div className="w-32 h-32 rounded-full border-8 border-emerald-500 border-t-rose-500 border-r-blue-500 flex flex-col items-center justify-center">
                <span className="text-xl font-bold text-slate-900">12</span>
                <span className="text-[10px] text-slate-400">Members</span>
              </div>
            </div>

            {/* Distribution legend */}
            <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                  <span className="text-slate-600">Balanced (75% - 100%)</span>
                </div>
                <span className="font-semibold text-slate-800">58% (7 members)</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block"></span>
                  <span className="text-slate-600">Underallocated (&lt; 75%)</span>
                </div>
                <span className="font-semibold text-slate-800">25% (3 members)</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                  <span className="text-slate-600">Overloaded (&gt; 100%)</span>
                </div>
                <span className="font-semibold text-rose-600">17% (2 members)</span>
              </div>
            </div>
          </div>

          {/* Card 2: Team Capacity Overview */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-800">Team Capacity Overview</h3>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">Total Capacity</span>
                <span className="font-bold text-slate-900">2,808 h</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Allocated Hours</span>
                <span className="font-bold text-slate-900">1,560 h</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Available Hours</span>
                <span className="font-bold text-emerald-600">1,248 h</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Utilization Rate</span>
                <span className="font-bold text-blue-600">56%</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                <span>Capacity Utilized</span>
                <span>56%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                <div className="bg-blue-600 h-2 rounded-full" style={{ width: '56%' }} />
              </div>
            </div>
          </div>

          {/* Card 3: Upcoming Deadlines */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800">Upcoming Deadlines (Next 7 Days)</h3>
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
            </div>

            <div className="space-y-2 text-xs">
              {(data?.upcomingDeadlines || [
                {
                  id: 'd-1',
                  title: 'Data Migration',
                  project: 'Nexora CRM',
                  dueDate: 'Feb 09',
                  status: 'Overdue',
                  severity: 'danger',
                },
                {
                  id: 'd-2',
                  title: 'CRM Setup & Configuration',
                  project: 'Nexora CRM',
                  dueDate: 'Feb 12',
                  status: 'Completed',
                  severity: 'success',
                },
                {
                  id: 'd-3',
                  title: 'Customization & Integrations',
                  project: 'Nexora CRM',
                  dueDate: 'Feb 13',
                  status: 'Due in 1 day',
                  severity: 'warning',
                },
                {
                  id: 'd-4',
                  title: 'Mobile Wireframes',
                  project: 'TravelExpertz',
                  dueDate: 'Feb 16',
                  status: 'Due in 4 days',
                  severity: 'info',
                },
              ]).map((dl) => (
                <div
                  key={dl.id}
                  className="flex items-center justify-between p-2 rounded-lg border border-slate-100 bg-slate-50/50"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{dl.title}</div>
                    <div className="text-[10px] text-slate-400">{dl.project} • {dl.dueDate}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      dl.severity === 'danger'
                        ? 'bg-rose-100 text-rose-800'
                        : dl.severity === 'success'
                        ? 'bg-emerald-100 text-emerald-800'
                        : dl.severity === 'warning'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {dl.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

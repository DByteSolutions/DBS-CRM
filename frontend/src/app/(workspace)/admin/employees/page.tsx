'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Users,
  UserCheck,
  UserPlus,
  CalendarOff,
  UserX,
  Search,
  Filter,
  GitBranch,
  Plus,
  FileText,
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  Mail,
  ShieldCheck,
  ClipboardList,
  Building2,
  ArrowUpDown,
  Send,
  Layers,
  Eye,
  Pencil,
  Shield,
  KeyRound,
  Power,
  DollarSign,
  Trash2,
} from 'lucide-react';
import { deleteEmployeePermanentlyAdmin } from '@/lib/employeeAdminApi';
import { getMergedCatalog } from '@/lib/employeeCatalogs';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useHR } from '@/context/HRContext';
import { deriveHRKpis } from '@/lib/hrSelectors';
import { HRKpiCards } from '@/components/modules/hr/HRKpiCards';
import { HREmployeeDirectory } from '@/components/modules/hr/HREmployeeDirectory';
import { HRAccessRestricted } from '@/components/modules/hr/HRAccessRestricted';
import { HRRecordFormModal } from '@/components/modules/hr/HRRecordFormModal';
import { CreateEmployeeModal } from '@/components/modules/hr/CreateEmployeeModal';
import { OnboardingProgressPanel } from '@/components/modules/hr/OnboardingProgressPanel';
import { TeamsReportingTab } from '@/components/modules/hr/TeamsReportingTab';
import { OnboardingTab } from '@/components/modules/hr/OnboardingTab';
import { PageContainer } from '@/components/layout/PageContainer';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { Pagination } from '@/components/ui/Pagination';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import { useDismissable } from '@/hooks/useDismissable';
import { apiRequest } from '@/lib/apiClient';
import {
  EmployeeDirectoryRecord,
  EmployeeDirectorySummary,
  bulkUpdateEmployeeStatus,
  bulkUpdateEmployeeTeam,
  fetchEmployeeDirectory,
  fetchEmployeeDirectorySummary,
  updateEmployeeDirectoryRecord,
} from '@/lib/accountsApi';
import { fetchTeams, TeamRecord } from '@/lib/teamsApi';

type TabId = 'directory' | 'hr' | 'teams' | 'onboarding';

const DEPARTMENTS = [
  'Development',
  'Sales & Business Development',
  'Design',
  'Project Operations',
  'Human Resources',
  'Finance',
] as const;

const STATUS_OPTIONS = ['Active', 'Probation', 'Notice Period', 'Inactive', 'Exited'] as const;
const ROLE_OPTIONS = [
  'SUPER_ADMIN',
  'SALES_MANAGER',
  'PROJECT_MANAGER',
  'EMPLOYEE',
  'HR',
  'FINANCE',
] as const;

const AVATAR_TONES = [
  'bg-[#EAF0FF] text-[#4655F5]',
  'bg-[#F2EDFF] text-[#8556F6]',
  'bg-[#E5F8F3] text-[#0CA58A]',
  'bg-[#FFEAF0] text-[#DC526A]',
  'bg-[#FFF4E0] text-[#D98218]',
];

export default function AdminEmployeesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { role } = useRolePreview();
  const { isAuthorizedForHR, hrRecords, documents } = useHR();

  const initialTab = (searchParams.get('tab') as TabId) || 'directory';
  const [activeTab, setActiveTab] = useState<TabId>(
    ['directory', 'hr', 'teams', 'onboarding'].includes(initialTab) ? initialTab : 'directory'
  );

  // HR tab state
  const [activeKpiFilter, setActiveKpiFilter] = useState<string>('all');
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState<boolean>(false);
  const [isCreateEmployeeOpen, setIsCreateEmployeeOpen] = useState<boolean>(false);
  const [preselectedEmpId, setPreselectedEmpId] = useState<string | undefined>(undefined);

  // Canonical Employee Directory state
  const [directoryItems, setDirectoryItems] = useState<EmployeeDirectoryRecord[]>([]);
  const [summary, setSummary] = useState<EmployeeDirectorySummary | null>(null);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Search & Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [hrStatusFilter, setHrStatusFilter] = useState<'' | 'Enrolled' | 'Not Enrolled'>('');
  const [hasAccountFilter, setHasAccountFilter] = useState<'' | 'true' | 'false'>('');
  const [managerFilter, setManagerFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  // Selection & Onboarding focus
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [focusedEmployee, setFocusedEmployee] = useState<EmployeeDirectoryRecord | null>(null);

  // Floating popovers (all wired with useDismissable)
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [openRowActionId, setOpenRowActionId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    fullName: string;
    workEmail?: string;
    employeeCode?: string;
  } | null>(null);
  const [isDeletingEmployee, setIsDeletingEmployee] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showBulkTeamMenu, setShowBulkTeamMenu] = useState(false);
  const [showBulkStatusMenu, setShowBulkStatusMenu] = useState(false);
  const [showBulkMoreMenu, setShowBulkMoreMenu] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const moreFiltersRef = useRef<HTMLDivElement>(null);
  const moreFiltersBtnRef = useRef<HTMLButtonElement>(null);
  const bulkTeamRef = useRef<HTMLDivElement>(null);
  const bulkStatusRef = useRef<HTMLDivElement>(null);
  const bulkMoreRef = useRef<HTMLDivElement>(null);

  const closeMoreFilters = useCallback(() => setShowMoreFilters(false), []);
  const closeBulkTeam = useCallback(() => setShowBulkTeamMenu(false), []);
  const closeBulkStatus = useCallback(() => setShowBulkStatusMenu(false), []);
  const closeBulkMore = useCallback(() => setShowBulkMoreMenu(false), []);

  useDismissable(showMoreFilters, closeMoreFilters, moreFiltersRef, {
    returnFocusRef: moreFiltersBtnRef,
  });
  useDismissable(showBulkTeamMenu, closeBulkTeam, bulkTeamRef);
  useDismissable(showBulkStatusMenu, closeBulkStatus, bulkStatusRef);
  useDismissable(showBulkMoreMenu, closeBulkMore, bulkMoreRef);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  const switchTab = (next: TabId) => {
    setActiveTab(next);
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', next);
    router.replace(`/admin/employees?${params.toString()}`, { scroll: false });
  };

  const loadDirectory = useCallback(async () => {
    try {
      setDirectoryLoading(true);
      setDirectoryError(null);
      const [dirRes, sumRes] = await Promise.all([
        fetchEmployeeDirectory({
          page,
          limit,
          search: debouncedSearch || undefined,
          department: departmentFilter || undefined,
          teamId: teamFilter || undefined,
          employmentStatus: statusFilter || undefined,
          roleCode: roleFilter || undefined,
          hrStatus: hrStatusFilter || undefined,
          hasAccount: hasAccountFilter || undefined,
          reportingManagerId: managerFilter || undefined,
          sortBy: 'employeeCode',
          sortOrder,
        }),
        fetchEmployeeDirectorySummary(),
      ]);
      const items = dirRes.items || [];
      setDirectoryItems(items);
      setTotalCount(dirRes.pagination?.totalCount ?? items.length);
      setTotalPages(Math.max(1, dirRes.pagination?.totalPages ?? 1));
      setSummary(sumRes);
      setFocusedEmployee((prev) =>
        prev ? items.find((i) => i.id === prev.id) ?? prev : null
      );
    } catch (err: any) {
      setDirectoryError(err?.message || 'Unable to load employee directory.');
    } finally {
      setDirectoryLoading(false);
    }
  }, [
    page,
    debouncedSearch,
    departmentFilter,
    teamFilter,
    statusFilter,
    roleFilter,
    hrStatusFilter,
    hasAccountFilter,
    managerFilter,
    sortOrder,
  ]);

  useEffect(() => {
    if (isAuthorizedForHR) {
      loadDirectory();
    }
  }, [isAuthorizedForHR, loadDirectory]);

  useEffect(() => {
    if (!isAuthorizedForHR) return;
    fetchTeams({ limit: 50, status: 'Active' })
      .then((res) => setTeams(res.items || []))
      .catch(() => {});
  }, [isAuthorizedForHR]);

  const kpis = useMemo(() => deriveHRKpis(hrRecords, documents), [hrRecords, documents]);

  if (!isAuthorizedForHR) {
    return <HRAccessRestricted currentRole={role} />;
  }

  const allPageSelected =
    directoryItems.length > 0 && directoryItems.every((e) => selectedIds.has(e.id));

  const toggleSelectAllPage = () => {
    if (allPageSelected) {
      const next = new Set(selectedIds);
      directoryItems.forEach((e) => next.delete(e.id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      directoryItems.forEach((e) => next.add(e.id));
      setSelectedIds(next);
    }
  };

  const toggleRowSelect = (emp: EmployeeDirectoryRecord) => {
    const next = new Set(selectedIds);
    if (next.has(emp.id)) {
      next.delete(emp.id);
    } else {
      next.add(emp.id);
    }
    setSelectedIds(next);
    setFocusedEmployee(emp);
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setDepartmentFilter('');
    setTeamFilter('');
    setStatusFilter('');
    setRoleFilter('');
    setHrStatusFilter('');
    setHasAccountFilter('');
    setManagerFilter('');
    setPage(1);
    setShowMoreFilters(false);
  };

  const handleExport = async (format: ExportFormat) => {
    const headers = [
      'Employee Code',
      'Full Name',
      'Work Email',
      'Department',
      'Designation',
      'Team',
      'Reports To',
      'HR Record',
      'CRM Access',
      'Status',
    ];
    const rows = directoryItems.map((e) => [
      e.employeeCode,
      e.fullName,
      e.workEmail,
      e.department,
      e.designation,
      e.team?.name || 'Unassigned',
      e.reportingManager?.fullName || 'Unassigned',
      e.hrStatus || 'Not Enrolled',
      e.account?.status || 'Not Provisioned',
      e.isOnLeave ? 'On Leave' : e.employmentStatus,
    ]);
    await exportTabularData({
      format,
      filenamePrefix: 'dream-byte-employee-directory',
      title: 'Employee Directory Export',
      headers,
      rows,
    });
  };

  const handleBulkStatus = async (employmentStatus: string) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      setBulkBusy(true);
      setShowBulkStatusMenu(false);
      const res = await bulkUpdateEmployeeStatus({ employeeIds: ids, employmentStatus });
      setActionBanner(`Updated status to ${employmentStatus} for ${res.updated} employee(s).`);
      setSelectedIds(new Set());
      await loadDirectory();
    } catch (err: any) {
      setActionBanner(err?.message || 'Bulk status update failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkTeam = async (teamId: string) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      setBulkBusy(true);
      setShowBulkTeamMenu(false);
      const res = await bulkUpdateEmployeeTeam({ employeeIds: ids, teamId });
      setActionBanner(`Updated team membership for ${res.updated} employee(s).`);
      setSelectedIds(new Set());
      await loadDirectory();
    } catch (err: any) {
      setActionBanner(err?.message || 'Bulk team update failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkSendInvite = () => {
    const selectedEmployees = directoryItems.filter((e) => selectedIds.has(e.id));
    const eligible = selectedEmployees.filter((e) => e.account?.status === 'INVITED');
    if (eligible.length === 0) {
      setActionBanner(
        'No selected employees have an INVITED CRM account. Provision CRM accounts first via CRM User Accounts.'
      );
    } else {
      setActionBanner(
        `${eligible.length} selected account(s) are in INVITED state. Outbound invitation email delivery is not configured in this environment.`
      );
    }
  };

  const handleSingleStatusUpdate = async (empId: string, employmentStatus: string) => {
    try {
      setOpenRowActionId(null);
      await updateEmployeeDirectoryRecord(empId, { employmentStatus });
      setActionBanner(`Updated employee status to ${employmentStatus}.`);
      await loadDirectory();
    } catch (err: any) {
      setActionBanner(err?.message || 'Unable to update employee status.');
    }
  };

  const selectedSingle =
    focusedEmployee ??
    (selectedIds.size === 1
      ? directoryItems.find((e) => selectedIds.has(e.id)) ?? null
      : null);

  const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, totalCount);

  return (
    <PageContainer>
      <div className="space-y-5">
      {/* Page Heading & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-[#4655F5] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-[20px] font-bold text-[#202844] leading-tight">
              Employee Management
            </h1>
            <p className="text-xs text-[#64718A] mt-0.5">
              Manage people, organizational structure and onboarding.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/team/hierarchy"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs transition-colors"
          >
            <GitBranch className="w-3.5 h-3.5 text-[#4655F5]" />
            <span>View Hierarchy</span>
          </Link>

          <ExportDropdown onExport={handleExport} label="Export" />

          <button
            type="button"
            onClick={() => setIsCreateEmployeeOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Employee</span>
          </button>
        </div>
      </div>

      {/* 4 Horizontal Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'directory' as const, label: 'Employee Directory', icon: Users },
          { id: 'hr' as const, label: 'HR Records', icon: FileText },
          { id: 'teams' as const, label: 'Teams & Reporting', icon: Building2 },
          { id: 'onboarding' as const, label: 'Onboarding', icon: ClipboardList },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#2F6BFF] text-white shadow-sm'
                  : 'bg-white/85 border border-[#E6E9F5] text-[#64718A] hover:text-[#202844] hover:bg-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {actionBanner && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-xs text-[#202844]">
          <span>{actionBanner}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-[#4655F5] font-semibold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: EMPLOYEE DIRECTORY */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          {/* 5 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <button
              type="button"
              onClick={resetAllFilters}
              className="crm-glass-card rounded-2xl p-4 text-left hover:border-[#D9DEF0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F2EDFF] text-[#8556F6] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64718A]">Total Employees</p>
                  <p className="text-xl font-bold text-[#202844]">
                    {summary?.totalEmployees ?? totalCount}
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('Active');
                setPage(1);
              }}
              className="crm-glass-card rounded-2xl p-4 text-left hover:border-[#D9DEF0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E5F8F3] text-[#0CA58A] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64718A]">Active</p>
                  <p className="text-xl font-bold text-[#202844]">{summary?.active ?? 0}</p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => switchTab('onboarding')}
              className="crm-glass-card rounded-2xl p-4 text-left hover:border-[#D9DEF0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF4E0] text-[#E8A23D] flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64718A]">Pending Onboarding</p>
                  <p className="text-xl font-bold text-[#202844]">
                    {summary?.pendingOnboarding ?? 0}
                  </p>
                </div>
              </div>
            </button>

            <div className="crm-glass-card rounded-2xl p-4 text-left">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] text-[#4655F5] flex items-center justify-center shrink-0">
                  <CalendarOff className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64718A]">On Leave</p>
                  <p className="text-xl font-bold text-[#202844]">{summary?.onLeave ?? 0}</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('Inactive');
                setPage(1);
              }}
              className="crm-glass-card rounded-2xl p-4 text-left hover:border-[#D9DEF0] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFEAF0] text-[#DC526A] flex items-center justify-center shrink-0">
                  <UserX className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64718A]">Inactive</p>
                  <p className="text-xl font-bold text-[#202844]">{summary?.inactive ?? 0}</p>
                </div>
              </div>
            </button>
          </div>

          {/* Main Directory + Right Onboarding Progress Panel */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left: Filters + Table + Bulk Actions */}
            <div className="xl:col-span-9 crm-glass-card rounded-2xl overflow-visible">
              {/* Filter Toolbar */}
              <div className="p-3.5 border-b border-[#E6E9F5] flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search name, email or employee ID..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-xs text-[#202844] placeholder-[#7C879B] focus:outline-none focus:border-[#4655F5]"
                  />
                </div>

                <select
                  aria-label="Filter by Department"
                  value={departmentFilter}
                  onChange={(e) => {
                    setDepartmentFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844] focus:outline-none"
                >
                  <option value="">Department: All</option>
                  {getMergedCatalog('departments', directoryItems.map((e) => e.department)).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Team"
                  value={teamFilter}
                  onChange={(e) => {
                    setTeamFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844] focus:outline-none"
                >
                  <option value="">Team: All</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844] focus:outline-none"
                >
                  <option value="">Status: All</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Role"
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844] focus:outline-none"
                >
                  <option value="">Role: All</option>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>

                <div ref={moreFiltersRef} className="relative">
                  <button
                    ref={moreFiltersBtnRef}
                    type="button"
                    onClick={() => setShowMoreFilters((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] cursor-pointer"
                  >
                    <Filter className="w-3.5 h-3.5 text-[#4655F5]" />
                    <span>More Filters</span>
                  </button>

                  {showMoreFilters && (
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#E6E9F5] p-3.5 z-40 space-y-3 text-xs">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                          HR Record Status
                        </label>
                        <select
                          value={hrStatusFilter}
                          onChange={(e) => {
                            setHrStatusFilter(e.target.value as any);
                            setPage(1);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white text-xs"
                        >
                          <option value="">All</option>
                          <option value="Enrolled">Enrolled</option>
                          <option value="Not Enrolled">Not Enrolled</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                          CRM Account Provisioning
                        </label>
                        <select
                          value={hasAccountFilter}
                          onChange={(e) => {
                            setHasAccountFilter(e.target.value as any);
                            setPage(1);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white text-xs"
                        >
                          <option value="">All</option>
                          <option value="true">Provisioned</option>
                          <option value="false">Not Provisioned</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#E6E9F5]">
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="text-xs font-semibold text-[#64718A] hover:text-[#202844] cursor-pointer"
                        >
                          Reset All
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowMoreFilters(false)}
                          className="px-3 py-1 rounded-lg bg-[#2F6BFF] text-white text-xs font-semibold cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Employee Table */}
              {directoryError ? (
                <div className="p-8 text-center text-xs text-[#DC526A]">{directoryError}</div>
              ) : directoryLoading && directoryItems.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64718A]">
                  Loading employee directory...
                </div>
              ) : directoryItems.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <p className="text-xs font-semibold text-[#202844]">No employees found</p>
                  <p className="text-[11px] text-[#64718A]">
                    Try adjusting your filters or create a new canonical employee.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF]/80 text-[11px] font-semibold text-[#64718A]">
                        <th className="py-3 pl-4 pr-2 w-8">
                          <input
                            type="checkbox"
                            aria-label="Select all employees on page"
                            checked={allPageSelected}
                            onChange={toggleSelectAllPage}
                            className="rounded border-[#D9DEF0] cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-2.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                            className="inline-flex items-center gap-1 hover:text-[#202844] cursor-pointer"
                          >
                            <span>Employee</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-3 px-2.5 whitespace-nowrap">Department &amp; Designation</th>
                        <th className="py-3 px-2.5 whitespace-nowrap">Team</th>
                        <th className="py-3 px-2.5 whitespace-nowrap">Reports To</th>
                        <th className="py-3 px-2.5 whitespace-nowrap">HR Record</th>
                        <th className="py-3 px-2.5 whitespace-nowrap">CRM Access</th>
                        <th className="py-3 px-2.5 whitespace-nowrap">Status</th>
                        <th className="py-3 pr-4 pl-2 text-right whitespace-nowrap">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1FA] text-xs">
                      {directoryItems.map((emp, idx) => {
                        const isChecked = selectedIds.has(emp.id);
                        const accStatus = emp.account?.status;
                        return (
                          <tr
                            key={emp.id}
                            onClick={() => setFocusedEmployee(emp)}
                            className={`hover:bg-[#F7F8FF] transition-colors cursor-pointer ${
                              focusedEmployee?.id === emp.id ? 'bg-[#F4F7FF]' : ''
                            }`}
                          >
                            <td
                              className="py-3 pl-4 pr-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                aria-label={`Select ${emp.fullName}`}
                                checked={isChecked}
                                onChange={() => toggleRowSelect(emp)}
                                className="rounded border-[#D9DEF0] cursor-pointer"
                              />
                            </td>
                            <td className="py-3 px-2.5 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`w-8 h-8 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 ${
                                    AVATAR_TONES[idx % AVATAR_TONES.length]
                                  }`}
                                >
                                  {emp.initials}
                                </div>
                                <div className="min-w-0 max-w-[140px]">
                                  <Link
                                    href={`/admin/employees/${emp.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="font-semibold text-[#202844] hover:text-[#4655F5] block truncate"
                                  >
                                    {emp.fullName}
                                  </Link>
                                  <span className="text-[11px] text-[#7C879B] font-mono block truncate">
                                    {emp.employeeCode}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-2.5 max-w-[160px]">
                              <div className="font-semibold text-[#202844] truncate">
                                {emp.department}
                              </div>
                              <div className="text-[11px] text-[#64718A] truncate">
                                {emp.designation}
                              </div>
                            </td>
                            <td className="py-3 px-2.5 text-[#202844] whitespace-nowrap max-w-[120px] truncate">
                              {emp.team ? emp.team.name : <span className="text-[#7C879B]">—</span>}
                            </td>
                            <td className="py-3 px-2.5 text-[#202844] whitespace-nowrap max-w-[120px] truncate">
                              {emp.reportingManager ? (
                                emp.reportingManager.fullName
                              ) : (
                                <span className="text-[#7C879B]">—</span>
                              )}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              {emp.hrStatus === 'Enrolled' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Enrolled
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFEAF0] text-[#DC526A] text-[11px] font-semibold">
                                  <XCircle className="w-3 h-3" />
                                  Not Enrolled
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              {accStatus === 'ACTIVE' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#0CA58A]" />
                                  Active
                                </span>
                              ) : accStatus === 'INVITED' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[11px] font-semibold">
                                  <Mail className="w-3 h-3" />
                                  Invited
                                </span>
                              ) : accStatus ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
                                  {accStatus}
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full bg-[#F4F6FC] text-[#64718A] text-[11px] font-semibold">
                                  Not Provisioned
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              {emp.isOnLeave ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF4E0] text-[#D98218] text-[11px] font-semibold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#D98218]" />
                                  On Leave
                                </span>
                              ) : emp.employmentStatus === 'Active' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#0CA58A]" />
                                  Active
                                </span>
                              ) : emp.employmentStatus === 'Inactive' ||
                                emp.employmentStatus === 'Exited' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFEAF0] text-[#DC526A] text-[11px] font-semibold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#DC526A]" />
                                  {emp.employmentStatus}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[11px] font-semibold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#4655F5]" />
                                  {emp.employmentStatus}
                                </span>
                              )}
                            </td>
                            <td
                              className={`py-3 pr-4 pl-2 text-right relative whitespace-nowrap ${
                                openRowActionId === emp.id ? 'z-40' : ''
                              }`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center justify-end gap-0.5">
                                <Link
                                  href={`/admin/employees/${emp.id}`}
                                  title="View Profile"
                                  className="p-1.5 rounded-lg text-[#64718A] hover:text-[#3546F3] hover:bg-[#EAF0FF] transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </Link>
                                <Link
                                  href={`/admin/employees/${emp.id}/edit`}
                                  title="Edit Employee"
                                  className="p-1.5 rounded-lg text-[#64718A] hover:text-[#3546F3] hover:bg-[#EAF0FF] transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </Link>
                                <Link
                                  href={`/admin/employees/${emp.id}/permissions`}
                                  title="Manage Permissions"
                                  className="p-1.5 rounded-lg text-[#64718A] hover:text-[#0CA58A] hover:bg-[#E5F8F3] transition-colors"
                                >
                                  <Shield className="w-3.5 h-3.5" />
                                </Link>
                                <Link
                                  href={`/admin/employees/${emp.id}/reset-password`}
                                  title="Reset Password"
                                  className="p-1.5 rounded-lg text-[#64718A] hover:text-[#D97706] hover:bg-[#FEF3C7] transition-colors"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </Link>
                                <Link
                                  href={`/admin/employees/${emp.id}/deactivate`}
                                  title={
                                    emp.employmentStatus === 'Inactive' ||
                                    emp.employmentStatus === 'Exited'
                                      ? 'Reactivate / Account Status'
                                      : 'Deactivate Employee'
                                  }
                                  className="p-1.5 rounded-lg text-[#64718A] hover:text-[#DC526A] hover:bg-[#FFEAF0] transition-colors"
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </Link>
                                <div
                                  className="relative inline-block"
                                >
                                  <button
                                    data-action-dropdown-trigger
                                    aria-expanded={openRowActionId === emp.id}
                                    type="button"
                                    onClick={() =>
                                      setOpenRowActionId((prev) =>
                                        prev === emp.id ? null : emp.id
                                      )
                                    }
                                    className="p-1.5 rounded-lg text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] cursor-pointer"
                                    aria-label={`Actions for ${emp.fullName}`}
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </button>

                                  {openRowActionId === emp.id && (
                                    <ActionDropdownPanel
                                      onDismiss={() => setOpenRowActionId(null)}
                                      className="w-52 bg-white rounded-xl shadow-2xl border border-[#DCE3FA] py-1.5 text-left text-xs"
                                    >
                                      <Link
                                        href={`/admin/employees/${emp.id}`}
                                        onClick={() => setOpenRowActionId(null)}
                                        className="flex items-center gap-2 px-3.5 py-2 hover:bg-[#F7F8FF] text-[#202844] font-medium"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-[#64718A]" />
                                        View Profile
                                      </Link>
                                      <Link
                                        href={`/admin/employees/${emp.id}/edit`}
                                        onClick={() => setOpenRowActionId(null)}
                                        className="flex items-center gap-2 px-3.5 py-2 hover:bg-[#F7F8FF] text-[#202844] font-medium"
                                      >
                                        <Pencil className="w-3.5 h-3.5 text-[#3546F3]" />
                                        Edit Employee
                                      </Link>
                                      <Link
                                        href={`/admin/employees/${emp.id}/permissions`}
                                        onClick={() => setOpenRowActionId(null)}
                                        className="flex items-center gap-2 px-3.5 py-2 hover:bg-[#F7F8FF] text-[#202844] font-medium"
                                      >
                                        <Shield className="w-3.5 h-3.5 text-[#0CA58A]" />
                                        Manage Permissions
                                      </Link>
                                      <Link
                                        href={`/admin/payroll/salary-setup/${emp.id}`}
                                        onClick={() => setOpenRowActionId(null)}
                                        className="flex items-center gap-2 px-3.5 py-2 hover:bg-[#F7F8FF] text-[#202844] font-medium"
                                      >
                                        <DollarSign className="w-3.5 h-3.5 text-[#3546F3]" />
                                        Salary & Payroll
                                      </Link>
                                      <Link
                                        href={`/admin/employees/${emp.id}/reset-password`}
                                        onClick={() => setOpenRowActionId(null)}
                                        className="flex items-center gap-2 px-3.5 py-2 hover:bg-[#F7F8FF] text-[#202844] font-medium"
                                      >
                                        <KeyRound className="w-3.5 h-3.5 text-[#D97706]" />
                                        Reset Password
                                      </Link>
                                      {emp.hasAccount && emp.account?.status === 'INVITED' && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            setOpenRowActionId(null);
                                            try {
                                              await apiRequest(`/employees/${emp.id}/resend-activation`, {
                                                method: 'POST',
                                              });
                                              setActionBanner('Activation email resent successfully.');
                                            } catch (err) {
                                              setActionBanner('Failed to resend activation email.');
                                            }
                                          }}
                                          className="flex items-center gap-2 px-3.5 py-2 hover:bg-[#F7F8FF] text-[#202844] font-medium w-full text-left"
                                        >
                                          <Mail className="w-3.5 h-3.5 text-[#4655F5]" />
                                          Resend Activation Email
                                        </button>
                                      )}
                                      <Link
                                        href={`/admin/employees/${emp.id}/deactivate`}
                                        onClick={() => setOpenRowActionId(null)}
                                        className="flex items-center gap-2 px-3.5 py-2 hover:bg-[#FFEAF0] text-[#DC526A] font-medium"
                                      >
                                        <Power className="w-3.5 h-3.5 text-[#DC526A]" />
                                        {emp.employmentStatus === 'Inactive' ||
                                        emp.employmentStatus === 'Exited'
                                          ? 'Deactivate / Reactivate'
                                          : 'Deactivate'}
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenRowActionId(null);
                                          setDeleteError(null);
                                          setDeleteTarget({
                                            id: emp.id,
                                            fullName: emp.fullName,
                                            workEmail: emp.workEmail,
                                            employeeCode: emp.employeeCode,
                                          });
                                        }}
                                        className="flex items-center gap-2 px-3.5 py-2 hover:bg-[#FEE2E2] text-[#DC2626] font-medium w-full text-left cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                                        Delete Employee
                                      </button>
                                      <div className="my-1 border-t border-[#F1F3FA]" />
                                      {emp.hrStatus !== 'Enrolled' && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenRowActionId(null);
                                            setPreselectedEmpId(emp.id);
                                            setIsEnrollModalOpen(true);
                                          }}
                                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#4655F5] font-medium cursor-pointer"
                                        >
                                          Enroll HR Record
                                        </button>
                                      )}
                                      <Link
                                        href={
                                          emp.hasAccount
                                            ? '/admin/accounts'
                                            : `/admin/accounts?employeeId=${emp.id}`
                                        }
                                        onClick={() => setOpenRowActionId(null)}
                                        className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844]"
                                      >
                                        {emp.hasAccount ? 'Manage CRM Account' : 'Provision CRM Account'}
                                      </Link>
                                      <Link
                                        href="/team/hierarchy"
                                        onClick={() => setOpenRowActionId(null)}
                                        className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844]"
                                      >
                                        View Reporting Hierarchy
                                      </Link>
                                    </ActionDropdownPanel>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Bottom Bulk Actions & Pagination */}
              <div className="px-4 py-3 border-t border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3 bg-white/60 rounded-b-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#64718A] font-medium">
                    {selectedIds.size} of {directoryItems.length} selected
                  </span>

                  <button
                    type="button"
                    onClick={toggleSelectAllPage}
                    className="px-2.5 py-1 rounded-lg bg-[#F4F6FC] hover:bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer transition-colors"
                    title={allPageSelected ? 'Clear page selection' : 'Select all on page'}
                  >
                    Bulk Actions
                  </button>

                  <button
                    type="button"
                    disabled={selectedIds.size === 0 || bulkBusy}
                    onClick={handleBulkSendInvite}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-medium disabled:opacity-45 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>Send Invite</span>
                  </button>

                  <div ref={bulkTeamRef} className="relative">
                    <button
                      type="button"
                      disabled={selectedIds.size === 0 || bulkBusy}
                      onClick={() => {
                        setShowBulkTeamMenu((p) => !p);
                        setShowBulkStatusMenu(false);
                        setShowBulkMoreMenu(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-medium disabled:opacity-45 cursor-pointer"
                    >
                      <Layers className="w-3 h-3" />
                      <span>Update Team</span>
                    </button>
                    {showBulkTeamMenu && (
                      <div className="absolute left-0 bottom-full mb-1.5 w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1 z-40 max-h-56 overflow-y-auto">
                        {teams.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleBulkTeam(t.id)}
                            className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#F7F8FF] text-[#202844]"
                          >
                            {t.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div ref={bulkStatusRef} className="relative">
                    <button
                      type="button"
                      disabled={selectedIds.size === 0 || bulkBusy}
                      onClick={() => {
                        setShowBulkStatusMenu((p) => !p);
                        setShowBulkTeamMenu(false);
                        setShowBulkMoreMenu(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-medium disabled:opacity-45 cursor-pointer"
                    >
                      <span>Update Status</span>
                    </button>
                    {showBulkStatusMenu && (
                      <div className="absolute left-0 bottom-full mb-1.5 w-40 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1 z-40">
                        {STATUS_OPTIONS.map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleBulkStatus(st)}
                            className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#F7F8FF] text-[#202844]"
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div ref={bulkMoreRef} className="relative">
                    <button
                      type="button"
                      disabled={selectedIds.size === 0}
                      onClick={() => {
                        setShowBulkMoreMenu((p) => !p);
                        setShowBulkTeamMenu(false);
                        setShowBulkStatusMenu(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-medium disabled:opacity-45 cursor-pointer"
                    >
                      <span>More</span>
                    </button>
                    {showBulkMoreMenu && (
                      <div className="absolute left-0 bottom-full mb-1.5 w-36 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1 z-40">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedIds(new Set());
                            setShowBulkMoreMenu(false);
                          }}
                          className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#F7F8FF] text-[#202844]"
                        >
                          Clear Selection
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Pagination */}
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={setPage}
                  totalItems={totalCount}
                  pageSize={limit}
                  onPageSizeChange={setLimit}
                />
              </div>
            </div>

            {/* Right: Onboarding Progress Panel */}
            <div className="xl:col-span-3">
              <OnboardingProgressPanel
                selectedEmployee={selectedSingle}
                onCreateEmployee={() => setIsCreateEmployeeOpen(true)}
                onEnrollHr={(empId) => {
                  setPreselectedEmpId(empId);
                  setIsEnrollModalOpen(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRESERVED CONFIDENTIAL HR RECORDS */}
      {activeTab === 'hr' && (
        <div className="space-y-4">
          <div className="crm-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#4655F5]" />
              <span className="text-xs font-bold text-[#202844]">
                Confidential HR Records &amp; Personnel Administration
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F2EDFF] text-[#8556F6] text-[10px] font-semibold">
                Confidential HR Records
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/documents"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E9F5] bg-white px-3 py-1.5 text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF]"
              >
                <FileText className="h-3.5 w-3.5 text-[#4655F5]" />
                <span>Document Vault →</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setPreselectedEmpId(undefined);
                  setIsEnrollModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#4655F5] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3546E8] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Enroll HR Record</span>
              </button>
            </div>
          </div>

          <HRKpiCards
            kpis={kpis}
            onFilterClick={(filterType) => setActiveKpiFilter(filterType)}
            activeFilter={activeKpiFilter}
          />
          <HREmployeeDirectory externalStatusFilter={activeKpiFilter} />
        </div>
      )}

      {/* TAB 3: TEAMS & REPORTING */}
      {activeTab === 'teams' && <TeamsReportingTab />}

      {/* TAB 4: ONBOARDING */}
      {activeTab === 'onboarding' && (
        <OnboardingTab
          employees={directoryItems}
          summary={summary}
          onEnrollHr={(empId) => {
            setPreselectedEmpId(empId);
            setIsEnrollModalOpen(true);
          }}
        />
      )}

      {/* Create New Canonical Employee Modal */}
      <CreateEmployeeModal
        open={isCreateEmployeeOpen}
        onClose={() => setIsCreateEmployeeOpen(false)}
        onCreated={() => {
          loadDirectory();
        }}
        onEnrollHrRecord={(emp) => {
          setPreselectedEmpId(emp.id);
          setIsEnrollModalOpen(true);
        }}
      />

      {/* Enroll HR Record Modal */}
      <HRRecordFormModal
        isOpen={isEnrollModalOpen}
        preselectedEmployeeId={preselectedEmpId}
        onSaved={() => {
          loadDirectory();
        }}
        onClose={() => {
          setIsEnrollModalOpen(false);
          setPreselectedEmpId(undefined);
        }}
      />

      {/* Permanent Delete Employee Confirmation Modal */}
      {deleteTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-employee-modal-title"
          >
            <div
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm"
              onClick={() => {
                if (!isDeletingEmployee) setDeleteTarget(null);
              }}
            />
            <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-2xl border border-[#DCE3FA] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="delete-employee-modal-title"
                    className="text-base font-bold text-[#202844]"
                  >
                    Permanently Delete Employee
                  </h3>
                  <p className="text-xs text-[#64718A] mt-0.5">
                    {deleteTarget.fullName}
                    {deleteTarget.employeeCode ? ` (${deleteTarget.employeeCode})` : ''}
                    {deleteTarget.workEmail ? ` · ${deleteTarget.workEmail}` : ''}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#4B5565] leading-relaxed bg-red-50/70 border border-red-200 rounded-xl p-3">
                This action is <strong>irreversible</strong>. It will permanently delete this
                employee&apos;s profile, CRM login account, sessions, permissions, HR &amp;
                confidential records, documents, attendance, leave requests, payroll entries, and
                personal workspace data.
              </p>

              {deleteError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {deleteError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isDeletingEmployee}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingEmployee}
                  onClick={async () => {
                    setIsDeletingEmployee(true);
                    setDeleteError(null);
                    try {
                      await deleteEmployeePermanentlyAdmin(deleteTarget.id);
                      const deletedName = deleteTarget.fullName;
                      setDeleteTarget(null);
                      setActionBanner(
                        `Employee "${deletedName}" and all associated CRM data were permanently deleted.`
                      );
                      loadDirectory();
                    } catch (err: any) {
                      setDeleteError(
                        err?.message || 'Failed to permanently delete employee.'
                      );
                    } finally {
                      setIsDeletingEmployee(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-red-600 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                >
                  {isDeletingEmployee ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    </PageContainer>
  );
}

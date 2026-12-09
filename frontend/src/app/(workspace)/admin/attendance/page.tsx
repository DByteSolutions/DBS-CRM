'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Calendar,
  CalendarCheck,
  Users,
  UserCheck,
  UserX,
  Clock,
  CalendarOff,
  MoreHorizontal,
  Settings,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  ArrowUpDown,
  ArrowRight,
  ClipboardList,
  User,
  History,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import { useAuth } from '@/context/AuthContext';
import { useDismissable } from '@/hooks/useDismissable';
import {
  AttendanceCorrectionItem,
  DailyAttendanceResponse,
  DailyAttendanceRow,
  bulkMarkEmployeeAttendance,
  fetchAllDailyAttendance,
  fetchAttendanceCorrections,
  fetchDailyAttendance,
} from '@/lib/attendanceApi';
import { fetchTeams, TeamRecord } from '@/lib/teamsApi';
import { MarkAttendanceModal } from '@/components/modules/attendance/AttendanceActionModals';
import { AttendanceMonthlyTab } from '@/components/modules/attendance/AttendanceMonthlyTab';
import { MyAttendanceTab } from '@/components/modules/attendance/MyAttendanceTab';
import { CorrectionsHistoryTab } from '@/components/modules/attendance/CorrectionsHistoryTab';

type TabId = 'daily' | 'monthly' | 'me' | 'corrections';

const DEPARTMENTS = [
  'Development',
  'Sales & Business Development',
  'Design',
  'Project Operations',
  'Human Resources',
  'Finance',
] as const;

const AVATAR_TONES = [
  'bg-[#EAF0FF] text-[#4655F5]',
  'bg-[#F2EDFF] text-[#8556F6]',
  'bg-[#E5F8F3] text-[#0CA58A]',
  'bg-[#FFEAF0] text-[#DC526A]',
  'bg-[#FFF4E0] text-[#D98218]',
];

function todayIstStr(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function shiftDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function formatDisplayDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatDuration(mins: number | null): string {
  if (mins === null || mins === undefined) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatTime12(hhmm: string | null): string {
  if (!hhmm) return '—';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${suffix}`;
}

export default function AdminAttendancePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { effectiveGrants } = useAuth();

  const attGrant = effectiveGrants?.modules?.attendance;
  const canViewAttendance = Boolean(attGrant?.actions?.includes('view'));
  const canMarkAttendance = Boolean(attGrant?.actions?.includes('create'));
  const canCorrectAttendance = Boolean(attGrant?.actions?.includes('edit'));
  const canViewSettings = Boolean(effectiveGrants?.modules?.settings?.actions?.includes('view'));

  const initialTab = (searchParams.get('tab') as TabId) || (canViewAttendance ? 'daily' : 'me');
  const [activeTab, setActiveTab] = useState<TabId>(
    ['daily', 'monthly', 'me', 'corrections'].includes(initialTab)
      ? initialTab
      : canViewAttendance
      ? 'daily'
      : 'me'
  );

  const todayStr = useMemo(() => todayIstStr(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [department, setDepartment] = useState('');
  const [teamId, setTeamId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [hasCheckIn, setHasCheckIn] = useState<'' | 'true' | 'false'>('');
  const [missingCheckOut, setMissingCheckOut] = useState<'' | 'true'>('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [dailyData, setDailyData] = useState<DailyAttendanceResponse | null>(null);
  const [allEmployees, setAllEmployees] = useState<DailyAttendanceRow[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [recentCorrections, setRecentCorrections] = useState<AttendanceCorrectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Selection & Modals
  const [selectedEmpIds, setSelectedEmpIds] = useState<Set<string>>(new Set());
  const [isMarkModalOpen, setIsMarkModalOpen] = useState(false);
  const [modalPreselectedIds, setModalPreselectedIds] = useState<string[]>([]);
  const [correctionsFilter, setCorrectionsFilter] = useState<{
    employeeId: string;
    employeeName: string;
  } | null>(null);

  // Quick Mark Panel state
  const [quickEmpOpen, setQuickEmpOpen] = useState(false);
  const [quickEmpSearch, setQuickEmpSearch] = useState('');
  const [quickEmpIds, setQuickEmpIds] = useState<string[]>([]);
  const [quickStatus, setQuickStatus] = useState<'Present' | 'Absent' | 'Late' | 'On Leave'>(
    'Present'
  );
  const [quickCheckIn, setQuickCheckIn] = useState('');
  const [quickCheckOut, setQuickCheckOut] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);

  // Floating popovers (useDismissable)
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [showBulkMenu, setShowBulkMenu] = useState(false);

  const moreFiltersRef = useRef<HTMLDivElement>(null);
  const moreFiltersBtnRef = useRef<HTMLButtonElement>(null);
  const bulkMenuRef = useRef<HTMLDivElement>(null);
  const quickEmpRef = useRef<HTMLDivElement>(null);

  const closeMoreFilters = useCallback(() => setShowMoreFilters(false), []);
  const closeBulkMenu = useCallback(() => setShowBulkMenu(false), []);
  const closeQuickEmp = useCallback(() => setQuickEmpOpen(false), []);

  useDismissable(showMoreFilters, closeMoreFilters, moreFiltersRef, {
    returnFocusRef: moreFiltersBtnRef,
  });
  useDismissable(showBulkMenu, closeBulkMenu, bulkMenuRef);
  useDismissable(quickEmpOpen, closeQuickEmp, quickEmpRef);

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
    router.replace(`/admin/attendance?${params.toString()}`, { scroll: false });
  };

  const loadDaily = useCallback(async () => {
    if (!canViewAttendance) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const [dailyRes, corrRes] = await Promise.all([
        fetchDailyAttendance({
          date: selectedDate,
          department: department || undefined,
          teamId: teamId || undefined,
          status: statusFilter || undefined,
          search: debouncedSearch || undefined,
          hasCheckIn: hasCheckIn || undefined,
          missingCheckOut: missingCheckOut || undefined,
          page,
          limit,
        }),
        fetchAttendanceCorrections({ limit: 4, page: 1 }),
      ]);
      setDailyData(dailyRes);
      setRecentCorrections(corrRes.items || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load daily attendance.');
    } finally {
      setLoading(false);
    }
  }, [
    canViewAttendance,
    selectedDate,
    department,
    teamId,
    statusFilter,
    debouncedSearch,
    hasCheckIn,
    missingCheckOut,
    page,
    limit,
  ]);

  useEffect(() => {
    loadDaily();
  }, [loadDaily]);

  useEffect(() => {
    if (!canViewAttendance) return;
    fetchTeams({ limit: 50, status: 'Active' })
      .then((res) => setTeams(res.items || []))
      .catch(() => {});
  }, [canViewAttendance]);

  // Load the full roster (all pages) when marking attendance, so every employee
  // is available in the Mark Attendance modal and Quick Mark panel regardless of
  // which page the register table is currently on.
  useEffect(() => {
    if (!canViewAttendance) return;
    if (!isMarkModalOpen && !quickEmpOpen) return;
    let cancelled = false;
    fetchAllDailyAttendance({
      date: selectedDate,
      department: department || undefined,
      teamId: teamId || undefined,
      status: statusFilter || undefined,
      search: debouncedSearch || undefined,
      hasCheckIn: hasCheckIn || undefined,
      missingCheckOut: missingCheckOut || undefined,
    })
      .then((all) => {
        if (!cancelled) setAllEmployees(all);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    canViewAttendance,
    isMarkModalOpen,
    quickEmpOpen,
    selectedDate,
    department,
    teamId,
    statusFilter,
    debouncedSearch,
    hasCheckIn,
    missingCheckOut,
  ]);

  const items = dailyData?.items || [];
  const markModalEmployees = allEmployees.length > 0 ? allEmployees : items;
  const summary = dailyData?.summary || {
    totalEmployees: 0,
    present: 0,
    absent: 0,
    late: 0,
    onLeave: 0,
    notMarked: 0,
    halfDay: 0,
    nonWorking: 0,
  };

  const allPageSelected = items.length > 0 && items.every((r) => selectedEmpIds.has(r.employeeId));

  const toggleSelectAllPage = () => {
    const next = new Set(selectedEmpIds);
    if (allPageSelected) {
      items.forEach((r) => next.delete(r.employeeId));
    } else {
      items.forEach((r) => next.add(r.employeeId));
    }
    setSelectedEmpIds(next);
  };

  const toggleRow = (empId: string) => {
    const next = new Set(selectedEmpIds);
    if (next.has(empId)) next.delete(empId);
    else next.add(empId);
    setSelectedEmpIds(next);
  };

  const handleExport = async (format: ExportFormat) => {
    const headers = [
      'Employee Code',
      'Employee Name',
      'Department',
      'Team',
      'Shift',
      'Date',
      'Check In',
      'Check Out',
      'Working Hours',
      'Status',
    ];
    const rows = items.map((r) => [
      r.employeeCode,
      r.fullName,
      r.department,
      r.team?.name || 'Unassigned',
      `${r.shift.name} (${r.shift.start} - ${r.shift.end})`,
      r.attendanceDate,
      formatTime12(r.checkInTime),
      formatTime12(r.checkOutTime),
      formatDuration(r.workDurationMinutes),
      r.primaryStatus,
    ]);
    await exportTabularData({
      format,
      filenamePrefix: `attendance-daily-${selectedDate}`,
      title: `Daily Attendance Register (${selectedDate})`,
      headers,
      rows,
    });
  };

  const handleQuickUpdate = async () => {
    if (quickEmpIds.length === 0) {
      setBanner('Select at least one employee in Quick Mark Attendance.');
      return;
    }
    try {
      setQuickBusy(true);
      const res = await bulkMarkEmployeeAttendance({
        employeeIds: quickEmpIds,
        attendanceDate: selectedDate,
        status: quickStatus,
        checkInTime: quickCheckIn || undefined,
        checkOutTime: quickCheckOut || undefined,
        workArrangement: 'In Office',
      });
      const failNote =
        res.failed.length > 0
          ? ` (${res.failed.length} skipped — historical/finalized records require Correction)`
          : '';
      setBanner(`Updated attendance to ${quickStatus} for ${res.marked} employee(s)${failNote}.`);
      setQuickEmpIds([]);
      setQuickCheckIn('');
      setQuickCheckOut('');
      await loadDaily();
    } catch (err: any) {
      setBanner(err?.message || 'Unable to update attendance.');
    } finally {
      setQuickBusy(false);
    }
  };

  const handleBulkActionStatus = async (status: string) => {
    const ids = Array.from(selectedEmpIds);
    if (ids.length === 0) return;
    try {
      setShowBulkMenu(false);
      const res = await bulkMarkEmployeeAttendance({
        employeeIds: ids,
        attendanceDate: selectedDate,
        status,
        workArrangement: 'In Office',
      });
      setBanner(`Bulk marked ${res.marked} employee(s) as ${status}.`);
      setSelectedEmpIds(new Set());
      await loadDaily();
    } catch (err: any) {
      setBanner(err?.message || 'Bulk attendance update failed.');
    }
  };

  // Donut segments
  const totalRoster = summary.totalEmployees || 0;
  const donutSegments = [
    { label: 'Present', count: summary.present, color: '#16A36A' },
    { label: 'Absent', count: summary.absent, color: '#DC526A' },
    { label: 'Late', count: summary.late, color: '#E8A23D' },
    { label: 'On Leave', count: summary.onLeave, color: '#4655F5' },
    { label: 'Not Marked', count: summary.notMarked, color: '#CBD5E1' },
  ];

  const totalCount = dailyData?.pagination?.totalCount ?? items.length;
  const totalPages = Math.max(1, dailyData?.pagination?.totalPages ?? 1);
  const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, totalCount);

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-[#4655F5] flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[20px] font-bold text-[#202844] leading-tight">
                Employee Attendance
              </h1>
              <p className="text-xs text-[#64718A] mt-0.5">
                Manage daily check-ins, attendance records and team schedules.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E6E9F5] text-xs font-semibold text-[#202844] shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-[#4655F5]" />
              <span>{formatDisplayDate(selectedDate)} (IST)</span>
            </div>

            {canViewAttendance && <ExportDropdown onExport={handleExport} label="Export" />}

            {canViewSettings && (
              <Link
                href="/admin/settings"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs"
              >
                <Settings className="w-3.5 h-3.5 text-[#64718A]" />
                <span>Attendance Settings</span>
              </Link>
            )}

            {canMarkAttendance && (
              <button
                type="button"
                onClick={() => {
                  setModalPreselectedIds(Array.from(selectedEmpIds));
                  setIsMarkModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Mark Attendance</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Main Horizontal Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            ...(canViewAttendance
              ? [
                  { id: 'daily' as const, label: 'Daily Attendance', icon: CalendarCheck },
                  { id: 'monthly' as const, label: 'Monthly Register', icon: ClipboardList },
                ]
              : []),
            { id: 'me' as const, label: 'My Attendance', icon: User },
            ...(canViewAttendance
              ? [{ id: 'corrections' as const, label: 'Corrections & History', icon: History }]
              : []),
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

        {banner && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-xs text-[#202844]">
            <span>{banner}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-[#4655F5] font-semibold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: DAILY ATTENDANCE */}
        {activeTab === 'daily' && canViewAttendance && (
          <div className="space-y-4">
            {/* 6 KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                {
                  label: 'Total Employees',
                  value: summary.totalEmployees,
                  icon: Users,
                  bg: 'bg-[#F2EDFF] text-[#8556F6]',
                  filterVal: '',
                },
                {
                  label: 'Present',
                  value: summary.present,
                  icon: UserCheck,
                  bg: 'bg-[#E5F8F3] text-[#0CA58A]',
                  filterVal: 'Present',
                },
                {
                  label: 'Absent',
                  value: summary.absent,
                  icon: UserX,
                  bg: 'bg-[#FFEAF0] text-[#DC526A]',
                  filterVal: 'Absent',
                },
                {
                  label: 'Late',
                  value: summary.late,
                  icon: Clock,
                  bg: 'bg-[#FFF4E0] text-[#E8A23D]',
                  filterVal: 'Late',
                },
                {
                  label: 'On Leave',
                  value: summary.onLeave,
                  icon: CalendarOff,
                  bg: 'bg-[#EAF0FF] text-[#4655F5]',
                  filterVal: 'On Leave',
                },
                {
                  label: 'Not Marked',
                  value: summary.notMarked,
                  icon: MoreHorizontal,
                  bg: 'bg-slate-100 text-[#64718A]',
                  filterVal: 'Not Marked',
                },
              ].map((card) => {
                const Icon = card.icon;
                const active = statusFilter === card.filterVal && card.filterVal !== '';
                return (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() => {
                      setStatusFilter(card.filterVal);
                      setPage(1);
                    }}
                    className={`crm-glass-card rounded-2xl p-3.5 text-left transition-all cursor-pointer ${
                      active ? 'ring-2 ring-[#4655F5]' : 'hover:border-[#D9DEF0]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${card.bg}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#64718A] truncate">
                          {card.label}
                        </p>
                        <p className="text-lg font-bold text-[#202844]">{card.value}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Main Grid: Daily Register (9 cols) + Summary & Quick Mark (3 cols) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* Left: Daily Attendance Register */}
              <div className="xl:col-span-9 crm-glass-card rounded-2xl overflow-visible">
                {/* Register Header + Date Nav */}
                <div className="p-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15px] font-bold text-[#202844]">
                      Attendance Register – {formatDisplayDate(selectedDate)}
                    </h2>
                    {dailyData?.isHoliday && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                        Holiday
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate((d) => shiftDate(d, -1));
                        setPage(1);
                      }}
                      className="p-1.5 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] cursor-pointer"
                      aria-label="Previous day"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="date"
                      max={todayStr}
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) {
                          setSelectedDate(e.target.value);
                          setPage(1);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white font-semibold text-[#202844]"
                    />
                    <button
                      type="button"
                      disabled={selectedDate >= todayStr}
                      onClick={() => {
                        setSelectedDate((d) => shiftDate(d, 1));
                        setPage(1);
                      }}
                      className="p-1.5 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] disabled:opacity-40 cursor-pointer"
                      aria-label="Next day"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(todayStr);
                        setPage(1);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] font-semibold text-[#202844] cursor-pointer"
                    >
                      Today
                    </button>
                  </div>
                </div>

                {/* Search & Filters */}
                <div className="p-3.5 border-b border-[#E6E9F5] flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search employee by name, email or employee ID..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-xs text-[#202844] placeholder-[#7C879B] focus:outline-none focus:border-[#4655F5]"
                    />
                  </div>

                  <select
                    value={department}
                    onChange={(e) => {
                      setDepartment(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844]"
                  >
                    <option value="">Department: All</option>
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>

                  <select
                    value={teamId}
                    onChange={(e) => {
                      setTeamId(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844]"
                  >
                    <option value="">Team: All</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844]"
                  >
                    <option value="">Status: All</option>
                    <option value="Present">Present</option>
                    <option value="Absent">Absent</option>
                    <option value="Late">Late</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Not Marked">Not Marked</option>
                    <option value="Half Day">Half Day</option>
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
                      <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-[#E6E9F5] p-3.5 z-40 space-y-3 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                            Has Check-In
                          </label>
                          <select
                            value={hasCheckIn}
                            onChange={(e) => {
                              setHasCheckIn(e.target.value as any);
                              setPage(1);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                          >
                            <option value="">All</option>
                            <option value="true">Has Check-In</option>
                            <option value="false">No Check-In</option>
                          </select>
                        </div>

                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={missingCheckOut === 'true'}
                            onChange={(e) => {
                              setMissingCheckOut(e.target.checked ? 'true' : '');
                              setPage(1);
                            }}
                            className="rounded border-[#D9DEF0]"
                          />
                          <span className="font-medium text-[#202844]">Missing Check-Out Only</span>
                        </label>

                        <div className="flex items-center justify-between pt-2 border-t border-[#E6E9F5]">
                          <button
                            type="button"
                            onClick={() => {
                              setDepartment('');
                              setTeamId('');
                              setStatusFilter('');
                              setHasCheckIn('');
                              setMissingCheckOut('');
                              setSearchInput('');
                              setPage(1);
                              setShowMoreFilters(false);
                            }}
                            className="text-xs font-semibold text-[#64718A] hover:text-[#202844] cursor-pointer"
                          >
                            Reset All
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowMoreFilters(false)}
                            className="px-3 py-1 rounded-lg bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Attendance Table */}
                {error ? (
                  <div className="p-8 text-center text-xs text-[#DC526A]">{error}</div>
                ) : loading && items.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#64718A]">
                    Loading attendance register...
                  </div>
                ) : items.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#64718A]">
                    No employees matched the selected filters.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF]/80 text-[11px] font-semibold text-[#64718A]">
                          <th className="py-3 pl-4 pr-2 w-8">
                            <input
                              type="checkbox"
                              checked={allPageSelected}
                              onChange={toggleSelectAllPage}
                              className="rounded border-[#D9DEF0] cursor-pointer"
                            />
                          </th>
                          <th className="py-3 px-3">
                            <span className="inline-flex items-center gap-1">
                              Employee <ArrowUpDown className="w-3 h-3" />
                            </span>
                          </th>
                          <th className="py-3 px-3">Team / Department</th>
                          <th className="py-3 px-3">Shift</th>
                          <th className="py-3 px-3">Check In</th>
                          <th className="py-3 px-3">Check Out</th>
                          <th className="py-3 px-3">Working Hours</th>
                          <th className="py-3 px-3">Attendance Status</th>
                          <th className="py-3 pr-4 pl-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF1FA] text-xs">
                        {items.map((row, idx) => {
                          const statusBadge =
                            row.primaryStatus === 'Present'
                              ? 'bg-[#E5F8F3] text-[#0CA58A]'
                              : row.primaryStatus === 'Absent'
                              ? 'bg-[#FFEAF0] text-[#DC526A]'
                              : row.primaryStatus === 'Late'
                              ? 'bg-[#FFF4E0] text-[#D98218]'
                              : row.primaryStatus === 'On Leave'
                              ? 'bg-[#EAF0FF] text-[#4655F5]'
                              : 'bg-slate-100 text-[#64718A]';

                          return (
                            <tr key={row.employeeId} className="hover:bg-[#F7F8FF]">
                              <td className="py-3 pl-4 pr-2">
                                <input
                                  type="checkbox"
                                  checked={selectedEmpIds.has(row.employeeId)}
                                  onChange={() => toggleRow(row.employeeId)}
                                  className="rounded border-[#D9DEF0] cursor-pointer"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className={`w-8 h-8 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 ${
                                      AVATAR_TONES[idx % AVATAR_TONES.length]
                                    }`}
                                  >
                                    {row.initials}
                                  </div>
                                  <div className="min-w-0">
                                    <Link
                                      href={`/admin/employees/${row.employeeId}`}
                                      className="font-semibold text-[#202844] hover:text-[#4655F5] block truncate"
                                    >
                                      {row.fullName}
                                    </Link>
                                    <span className="text-[11px] text-[#7C879B] font-mono">
                                      {row.employeeCode}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-semibold text-[#202844]">
                                  {row.team?.name || 'Unassigned'}
                                </div>
                                <div className="text-[11px] text-[#64718A]">{row.department}</div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <div className="font-semibold text-[#4655F5]">{row.shift.name}</div>
                                <div className="text-[10px] text-[#7C879B]">
                                  ({formatTime12(row.shift.start)} – {formatTime12(row.shift.end)})
                                </div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {row.checkInTime ? (
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                      row.isLateArrival
                                        ? 'bg-[#FFF4E0] text-[#D98218]'
                                        : 'bg-[#E5F8F3] text-[#0CA58A]'
                                    }`}
                                  >
                                    {formatTime12(row.checkInTime)}
                                  </span>
                                ) : (
                                  <span className="text-[#7C879B]">—</span>
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap font-medium text-[#202844]">
                                {formatTime12(row.checkOutTime)}
                              </td>
                              <td
                                className="py-3 px-3 whitespace-nowrap font-semibold text-[#202844]"
                                title={
                                  row.elapsedMinutes != null
                                    ? `Elapsed ${formatDuration(row.elapsedMinutes)}`
                                    : undefined
                                }
                              >
                                {formatDuration(row.workDurationMinutes)}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadge}`}
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                    {row.primaryStatus}
                                  </span>
                                  {row.statusOverride && (
                                    <span
                                      className="px-1.5 py-0.5 rounded bg-[#EAF0FF] text-[#4655F5] text-[9px] font-bold uppercase tracking-wide"
                                      title="Status set by authorized HR/Admin correction"
                                    >
                                      HR
                                    </span>
                                  )}
                                  {(canMarkAttendance || canCorrectAttendance) &&
                                    (row.primaryStatus === 'Not Marked' ||
                                      row.primaryStatus === 'Absent') && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setModalPreselectedIds([row.employeeId]);
                                          setIsMarkModalOpen(true);
                                        }}
                                        className="px-2 py-0.5 rounded-md bg-[#EAF0FF] text-[#4655F5] hover:bg-[#DCE6FF] text-[10px] font-semibold cursor-pointer"
                                      >
                                        Mark
                                      </button>
                                    )}
                                </div>
                              </td>
                              <td className="py-3 pr-4 pl-2 text-right relative">
                                <div
                                  className="relative inline-block"
                                >
                                  <button
                                    data-action-dropdown-trigger
                                    aria-expanded={openRowMenuId === row.employeeId}
                                    aria-label="More actions"
                                    type="button"
                                    onClick={() =>
                                      setOpenRowMenuId((p) =>
                                        p === row.employeeId ? null : row.employeeId
                                      )
                                    }
                                    className="p-1.5 rounded-lg text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] cursor-pointer"
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </button>

                                  {openRowMenuId === row.employeeId && (
                                    <ActionDropdownPanel
                                      onDismiss={() => setOpenRowMenuId(null)}
                                      className="w-44 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 text-left text-xs"
                                    >
                                      {(canMarkAttendance || canCorrectAttendance) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenRowMenuId(null);
                                            setModalPreselectedIds([row.employeeId]);
                                            setIsMarkModalOpen(true);
                                          }}
                                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#4655F5] font-semibold cursor-pointer"
                                        >
                                          {row.recordId ? 'Edit Attendance' : 'Mark Attendance'}
                                        </button>
                                      )}
                                      <Link
                                        href={`/admin/employees/${row.employeeId}`}
                                        onClick={() => setOpenRowMenuId(null)}
                                        className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844]"
                                      >
                                        View Employee Profile
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenRowMenuId(null);
                                          setCorrectionsFilter({
                                            employeeId: row.employeeId,
                                            employeeName: row.fullName,
                                          });
                                          switchTab('corrections');
                                        }}
                                        className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                                      >
                                        View Correction History
                                      </button>
                                    </ActionDropdownPanel>
                                  )}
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
                <div className="px-4 py-3 border-t border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3 bg-white/60 rounded-b-2xl text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[#64718A] font-medium">
                      {selectedEmpIds.size} of {items.length} selected
                    </span>

                    {canMarkAttendance && (
                      <div ref={bulkMenuRef} className="relative">
                        <button
                          type="button"
                          disabled={selectedEmpIds.size === 0}
                          onClick={() => setShowBulkMenu((p) => !p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-semibold disabled:opacity-45 cursor-pointer"
                        >
                          <span>Bulk Actions</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        {showBulkMenu && (
                          <div className="absolute left-0 bottom-full mb-1.5 w-40 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1 z-40">
                            {['Present', 'Absent', 'Late', 'On Leave'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleBulkActionStatus(st)}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#F7F8FF] text-[#202844]"
                              >
                                Mark {st}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="inline-flex items-center gap-1.5 text-[#64718A]">
                      <span>Show</span>
                      <select
                        value={limit}
                        onChange={(e) => {
                          setLimit(Number(e.target.value));
                          setPage(1);
                        }}
                        className="px-2 py-1 rounded-lg border border-[#E6E9F5] bg-white text-[#202844] font-semibold"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                      <span>per page</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[#64718A] font-medium">
                      {startItem} – {endItem} of {totalCount}
                    </span>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="p-1.5 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                        const pNum = i + 1;
                        return (
                          <button
                            key={pNum}
                            type="button"
                            onClick={() => setPage(pNum)}
                            className={`w-7 h-7 rounded-lg font-semibold cursor-pointer ${
                              page === pNum
                                ? 'bg-[#2F6BFF] text-white'
                                : 'bg-white border border-[#E6E9F5] text-[#64718A] hover:bg-[#F7F8FF]'
                            }`}
                          >
                            {pNum}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="p-1.5 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Today's Attendance Summary + Quick Mark Attendance */}
              <div className="xl:col-span-3 space-y-4">
                {/* Summary Donut Card */}
                <div className="crm-glass-card rounded-2xl p-4">
                  <h3 className="text-sm font-bold text-[#202844] mb-3">
                    {selectedDate === todayStr
                      ? "Today's Attendance Summary"
                      : `Attendance Summary`}
                  </h3>

                  <div className="flex items-center gap-3">
                    <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                        <circle
                          cx="60"
                          cy="60"
                          r="44"
                          fill="none"
                          stroke="#F1F4FC"
                          strokeWidth="14"
                        />
                        {(() => {
                          const circumference = 2 * Math.PI * 44;
                          let offset = 0;
                          return donutSegments.map((seg) => {
                            const frac = totalRoster > 0 ? seg.count / totalRoster : 0;
                            const dash = frac * circumference;
                            const el = (
                              <circle
                                key={seg.label}
                                cx="60"
                                cy="60"
                                r="44"
                                fill="none"
                                stroke={seg.color}
                                strokeWidth="14"
                                strokeDasharray={`${dash} ${circumference - dash}`}
                                strokeDashoffset={-offset}
                              />
                            );
                            offset += dash;
                            return el;
                          });
                        })()}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                        <span className="text-base font-bold text-[#202844]">{totalRoster}</span>
                        <span className="text-[10px] text-[#64718A]">Employees</span>
                      </div>
                    </div>

                    <div className="flex-1 space-y-1.5 text-[11px]">
                      {donutSegments.map((seg) => {
                        const pct =
                          totalRoster > 0 ? ((seg.count / totalRoster) * 100).toFixed(1) : '0.0';
                        return (
                          <div key={seg.label} className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: seg.color }}
                              />
                              <span className="text-[#202844] truncate">{seg.label}</span>
                            </div>
                            <span className="font-semibold text-[#202844] shrink-0">
                              {seg.count}{' '}
                              <span className="text-[#7C879B] font-normal">({pct}%)</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Quick Mark Attendance Card */}
                {canMarkAttendance && (
                  <div className="crm-glass-card rounded-2xl p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#202844]">Quick Mark Attendance</h3>
                      <p className="text-[11px] text-[#64718A]">For authorized HR/Admin</p>
                    </div>

                    <div ref={quickEmpRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setQuickEmpOpen((p) => !p)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-[#F8F9FF] text-xs text-left flex items-center justify-between cursor-pointer"
                      >
                        <span className="truncate text-[#202844] font-medium">
                          {quickEmpIds.length > 0
                            ? `${quickEmpIds.length} employee(s) selected`
                            : 'Select Employee(s)'}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-[#64718A] shrink-0" />
                      </button>

                      {quickEmpOpen && (
                        <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-[#E6E9F5] p-2 z-40 text-xs">
                          <input
                            type="text"
                            value={quickEmpSearch}
                            onChange={(e) => setQuickEmpSearch(e.target.value)}
                            placeholder="Search employee..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] mb-1.5 text-xs"
                          />
                          <div className="max-h-40 overflow-y-auto space-y-0.5">
                            {markModalEmployees
                              .filter((e) =>
                                e.fullName
                                  .toLowerCase()
                                  .includes(quickEmpSearch.trim().toLowerCase())
                              )
                              .map((e) => {
                                const picked = quickEmpIds.includes(e.employeeId);
                                return (
                                  <button
                                    key={e.employeeId}
                                    type="button"
                                    onClick={() =>
                                      setQuickEmpIds((prev) =>
                                        picked
                                          ? prev.filter((id) => id !== e.employeeId)
                                          : [...prev, e.employeeId]
                                      )
                                    }
                                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[#F7F8FF] text-left"
                                  >
                                    <span className="truncate text-[#202844] font-medium">
                                      {e.fullName}
                                    </span>
                                    {picked && <Check className="w-3.5 h-3.5 text-[#4655F5]" />}
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-[#64718A] mb-1.5">Mark As</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['Present', 'Absent', 'Late', 'On Leave'] as const).map((st) => {
                          const active = quickStatus === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setQuickStatus(st)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#EAF0FF] border-[#4655F5] text-[#4655F5]'
                                  : 'bg-white border-[#E6E9F5] text-[#64718A] hover:bg-[#F7F8FF]'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-[#64718A] mb-0.5">
                          Check In
                        </label>
                        <input
                          type="time"
                          value={quickCheckIn}
                          onChange={(e) => setQuickCheckIn(e.target.value)}
                          className="w-full px-2 py-1 rounded-lg border border-[#E6E9F5] bg-white text-[11px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[#64718A] mb-0.5">
                          Check Out
                        </label>
                        <input
                          type="time"
                          value={quickCheckOut}
                          onChange={(e) => setQuickCheckOut(e.target.value)}
                          className="w-full px-2 py-1 rounded-lg border border-[#E6E9F5] bg-white text-[11px]"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={quickBusy}
                      onClick={handleQuickUpdate}
                      className="w-full py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{quickBusy ? 'Updating...' : 'Update Attendance'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Panel: Attendance Corrections (Recent) */}
            <div className="crm-glass-card rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E6E9F5] flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#202844]">
                  Attendance Corrections (Recent)
                </h3>
                <button
                  type="button"
                  onClick={() => switchTab('corrections')}
                  className="text-xs font-semibold text-[#4655F5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>View All Corrections</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {recentCorrections.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64718A]">
                  No attendance corrections found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Employee</th>
                        <th className="py-2.5 px-4">Change</th>
                        <th className="py-2.5 px-4">Updated By</th>
                        <th className="py-2.5 px-4">Reason</th>
                        <th className="py-2.5 px-4">Updated At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1FA]">
                      {recentCorrections.map((c) => (
                        <tr key={c.id} className="hover:bg-[#F7F8FF]">
                          <td className="py-2.5 px-4 font-medium text-[#202844] whitespace-nowrap">
                            {c.attendanceDate}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-[#202844]">{c.employeeName}</span>{' '}
                            <span className="text-[11px] text-[#7C879B]">({c.employeeCode})</span>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-full bg-[#FFEAF0] text-[#DC526A] text-[11px] font-semibold">
                                {c.previousStatus}
                              </span>
                              <ArrowRight className="w-3 h-3 text-[#7C879B]" />
                              <span className="px-2 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                                {c.newStatus}
                              </span>
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#202844]">
                            {c.correctedByName}
                          </td>
                          <td className="py-2.5 px-4 text-[#64718A] truncate max-w-xs">
                            {c.correctionReason}
                          </td>
                          <td className="py-2.5 px-4 text-[#7C879B] whitespace-nowrap">
                            {new Date(c.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                              timeZone: 'Asia/Kolkata',
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MONTHLY REGISTER */}
        {activeTab === 'monthly' && canViewAttendance && (
          <AttendanceMonthlyTab
            teams={teams}
            canEdit={canCorrectAttendance || canMarkAttendance}
            onCellClick={(empId, dateStr) => {
              setSelectedDate(dateStr);
              setModalPreselectedIds([empId]);
              setIsMarkModalOpen(true);
            }}
          />
        )}

        {/* TAB 3: MY ATTENDANCE */}
        {activeTab === 'me' && <MyAttendanceTab />}

        {/* TAB 4: CORRECTIONS & HISTORY */}
        {activeTab === 'corrections' && canViewAttendance && (
          <CorrectionsHistoryTab
            employeeId={correctionsFilter?.employeeId}
            employeeName={correctionsFilter?.employeeName}
            onClearEmployeeFilter={() => setCorrectionsFilter(null)}
          />
        )}
      </div>

      {/* Mark / Correct Attendance Modal */}
      <MarkAttendanceModal
        open={isMarkModalOpen}
        date={selectedDate}
        todayStr={todayStr}
        employees={markModalEmployees}
        preselectedEmployeeIds={modalPreselectedIds}
        onClose={() => setIsMarkModalOpen(false)}
        onSaved={(msg) => {
          setBanner(msg);
          loadDaily();
        }}
      />
    </PageContainer>
  );
}

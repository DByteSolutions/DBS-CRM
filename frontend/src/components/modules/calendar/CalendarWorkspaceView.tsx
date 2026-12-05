'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useDismissable } from '@/hooks/useDismissable';
import {
  Calendar as CalendarIcon,
  Plus,
  Video,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Phone,
  CalendarClock,
  Check,
  MoreVertical,
  User,
  Building2,
  FileText,
  Star,
  RotateCcw,
  ExternalLink,
  Layers,
  X,
} from 'lucide-react';
import {
  CalendarActivity,
  CalendarActivityCategory,
  CalendarRelatedRecordsMap,
  CalendarSummaryKpis,
  fetchCalendarEvents,
  fetchCalendarRelatedRecords,
  completeCalendarEvent,
  cancelCalendarEvent,
  fetchCalendarMyAttendance,
  CalendarAttendanceDay,
} from '@/lib/calendarApi';
import {
  ATTENDANCE_STATUS_COLORS,
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_LEGEND_ITEMS,
  getAttendanceColor,
} from '@/lib/attendanceColors';
import { fetchEmployeesList } from '@/lib/leadsApi';
import { useAuth } from '@/context/AuthContext';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import { ScheduleActivityModal, RescheduleActivityModal } from './CalendarModals';

type MainViewMode = 'month' | 'week' | 'day' | 'agenda';
type TableRange = 'next7' | 'next30' | 'all' | 'past7';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getTodayKolkataStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDaysStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function getCategoryStyle(category: CalendarActivityCategory) {
  switch (category) {
    case 'Meeting':
      return {
        dot: 'bg-blue-500',
        pill: 'bg-blue-50 text-blue-800 border-blue-200',
        badge: 'bg-blue-100 text-blue-700',
      };
    case 'Call':
      return {
        dot: 'bg-emerald-500',
        pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        badge: 'bg-emerald-100 text-emerald-700',
      };
    case 'Follow-up':
      return {
        dot: 'bg-purple-500',
        pill: 'bg-purple-50 text-purple-800 border-purple-200',
        badge: 'bg-purple-100 text-purple-700',
      };
    case 'Deadline':
      return {
        dot: 'bg-rose-500',
        pill: 'bg-rose-50 text-rose-800 border-rose-200',
        badge: 'bg-rose-100 text-rose-700',
      };
    case 'Demo':
      return {
        dot: 'bg-cyan-500',
        pill: 'bg-cyan-50 text-cyan-800 border-cyan-200',
        badge: 'bg-cyan-100 text-cyan-700',
      };
    case 'Project Milestone':
      return {
        dot: 'bg-amber-500',
        pill: 'bg-amber-50 text-amber-800 border-amber-200',
        badge: 'bg-amber-100 text-amber-700',
      };
    case 'HR Request':
      return {
        dot: 'bg-teal-500',
        pill: 'bg-teal-50 text-teal-800 border-teal-200',
        badge: 'bg-teal-100 text-teal-700',
      };
    case 'Holiday':
      return {
        dot: 'bg-slate-500',
        pill: 'bg-slate-100 text-slate-700 border-slate-200',
        badge: 'bg-slate-200 text-slate-700',
      };
    default:
      return {
        dot: 'bg-indigo-500',
        pill: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        badge: 'bg-indigo-100 text-indigo-700',
      };
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Completed':
    case 'Confirmed':
      return 'bg-emerald-100 text-emerald-700';
    case 'Scheduled':
      return 'bg-blue-100 text-blue-700';
    case 'Overdue':
      return 'bg-rose-100 text-rose-700';
    case 'Cancelled':
      return 'bg-slate-100 text-slate-500';
    default:
      return 'bg-amber-100 text-amber-700';
  }
}

export function CalendarWorkspaceView() {
  const { user } = useAuth();
  const todayStr = useMemo(() => getTodayKolkataStr(), []);
  const [todayYear, todayMonth] = useMemo(() => {
    const [y, m] = todayStr.split('-').map(Number);
    return [y, m - 1];
  }, [todayStr]);

  const [currentYear, setCurrentYear] = useState(todayYear);
  const [currentMonth, setCurrentMonth] = useState(todayMonth);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewMode, setViewMode] = useState<MainViewMode>('month');

  // Data
  const [activities, setActivities] = useState<CalendarActivity[]>([]);
  const [kpis, setKpis] = useState<CalendarSummaryKpis>({
    totalActivities: 0,
    todaysMeetings: 0,
    followUpsDue: 0,
    overdueTasks: 0,
  });
  const [employees, setEmployees] = useState<Array<{ id: string; fullName: string; designation?: string }>>([]);
  const [relatedRecords, setRelatedRecords] = useState<CalendarRelatedRecordsMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [attendanceByDate, setAttendanceByDate] = useState<Map<string, string>>(new Map());

  // Filters
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All Types');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [quickFilter, setQuickFilter] = useState<'today' | 'upcoming' | 'overdue' | 'completed' | ''>('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['my', 'team', 'clients', 'projects']);
  const [savedView, setSavedView] = useState('');
  const [tableRange, setTableRange] = useState<TableRange>('next7');
  const [mySchedulesOpen, setMySchedulesOpen] = useState(true);
  const [savedViewsOpen, setSavedViewsOpen] = useState(true);

  // UI & Modals
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [scheduleModalMode, setScheduleModalMode] = useState<'activity' | 'meeting' | null>(null);
  const [modalDefaultDate, setModalDefaultDate] = useState<string | undefined>(undefined);
  const [rescheduleTarget, setRescheduleTarget] = useState<CalendarActivity | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [tableRowMenuId, setTableRowMenuId] = useState<string | null>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const activeTableRowMenuRef = useRef<HTMLDivElement>(null);
  const closeMoreMenu = useCallback(() => setMoreMenuOpen(false), []);
  const closeTableRowMenu = useCallback(() => setTableRowMenuId(null), []);
  useDismissable(moreMenuOpen, closeMoreMenu, moreMenuRef, { returnFocusRef: moreBtnRef });
  useDismissable(Boolean(tableRowMenuId), closeTableRowMenu, activeTableRowMenuRef);

  const loadMeta = useCallback(async () => {
    try {
      const [empList, relRes] = await Promise.all([
        fetchEmployeesList(),
        fetchCalendarRelatedRecords(),
      ]);
      setEmployees(
        (empList || []).map((e: any) => ({
          id: e._id || e.id,
          fullName: e.fullName,
          designation: e.designation,
        }))
      );
      setRelatedRecords(relRes?.records || null);
    } catch (err) {
      console.error('Failed to load calendar metadata:', err);
    }
  }, []);

  const loadEvents = useCallback(async () => {
    try {
      setLoading(true);
      // Bounded range covering the visible month +- 10 days for smooth week rollover
      const monthStart = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
      const startDate = addDaysStr(monthStart, -7);
      const endDate = addDaysStr(monthStart, 45);

      const res = await fetchCalendarEvents({
        startDate,
        endDate,
        ownerId: ownerFilter !== 'All' ? ownerFilter : undefined,
        activityType: typeFilter !== 'All Types' ? typeFilter : undefined,
        status: statusFilter !== 'All Statuses' ? statusFilter : undefined,
        quickFilter: quickFilter || undefined,
        scopes: selectedScopes,
        savedView: savedView || undefined,
        search: search.trim() || undefined,
      });

      setActivities(res.activities || []);
      if (res.kpis) setKpis(res.kpis);
    } catch (err) {
      console.error('Failed to load calendar events:', err);
    } finally {
      setLoading(false);
    }
  }, [currentYear, currentMonth, ownerFilter, typeFilter, statusFilter, quickFilter, selectedScopes, savedView, search]);

  const loadAttendance = useCallback(async () => {
    try {
      const monthStart = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
      const startDate = addDaysStr(monthStart, -7);
      const endDate = addDaysStr(monthStart, 45);

      const res = await fetchCalendarMyAttendance({ startDate, endDate });
      const map = new Map<string, string>();
      (res?.days || []).forEach((d: CalendarAttendanceDay) => {
        map.set(d.date, d.status);
      });
      setAttendanceByDate(map);
    } catch (err) {
      // Attendance coloring is non-critical; keep the calendar fully functional.
      console.error('Failed to load calendar attendance:', err);
      setAttendanceByDate(new Map());
    }
  }, [currentYear, currentMonth]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  // Selected Activity for Right Panel
  const selectedActivity = useMemo(() => {
    if (selectedActivityId) {
      const found = activities.find((a) => a.id === selectedActivityId);
      if (found) return found;
    }
    const forDay = activities.find((a) => a.date === selectedDate && a.sourceType !== 'HOLIDAY' && a.sourceType !== 'EMPLOYEE_REQUEST');
    if (forDay) return forDay;
    return activities.find((a) => a.date >= todayStr && a.status !== 'Completed') || activities[0] || null;
  }, [activities, selectedActivityId, selectedDate, todayStr]);

  // Today's Agenda (selectedDate)
  const dayAgenda = useMemo(() => {
    return activities.filter((a) => a.date === selectedDate);
  }, [activities, selectedDate]);

  // Bottom Scheduled Activities Table filtered by tableRange
  const scheduledTableItems = useMemo(() => {
    const start = tableRange === 'past7' ? addDaysStr(todayStr, -7) : todayStr;
    const end =
      tableRange === 'next7'
        ? addDaysStr(todayStr, 7)
        : tableRange === 'next30'
        ? addDaysStr(todayStr, 30)
        : tableRange === 'past7'
        ? todayStr
        : addDaysStr(todayStr, 365);

    return activities.filter(
      (a) => a.sourceType !== 'HOLIDAY' && a.date >= start && a.date <= end
    );
  }, [activities, tableRange, todayStr]);

  // Days that have events (for mini calendar dots)
  const datesWithEvents = useMemo(() => {
    const set = new Set<string>();
    activities.forEach((a) => set.add(a.date));
    return set;
  }, [activities]);

  // Month grid cells (6 rows x 7 cols = 42 days)
  const monthGridDays = useMemo(() => {
    const firstDayOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1));
    const startWeekday = firstDayOfMonth.getUTCDay();
    const gridStart = new Date(Date.UTC(currentYear, currentMonth, 1 - startWeekday));
    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(gridStart.getTime());
      d.setUTCDate(gridStart.getUTCDate() + idx);
      const iso = d.toISOString().slice(0, 10);
      return {
        iso,
        dayNum: d.getUTCDate(),
        inCurrentMonth: d.getUTCMonth() === currentMonth,
      };
    });
  }, [currentYear, currentMonth]);

  // Week days around selectedDate
  const weekDays = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayOfWeek = dt.getUTCDay();
    const start = new Date(Date.UTC(y, m - 1, d - dayOfWeek));
    return Array.from({ length: 7 }, (_, i) => {
      const cur = new Date(start.getTime());
      cur.setUTCDate(start.getUTCDate() + i);
      return cur.toISOString().slice(0, 10);
    });
  }, [selectedDate]);

  const handlePrev = () => {
    if (viewMode === 'month') {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear((y) => y - 1);
      } else {
        setCurrentMonth((m) => m - 1);
      }
    } else if (viewMode === 'week') {
      const next = addDaysStr(selectedDate, -7);
      setSelectedDate(next);
      const [y, m] = next.split('-').map(Number);
      setCurrentYear(y);
      setCurrentMonth(m - 1);
    } else {
      const next = addDaysStr(selectedDate, -1);
      setSelectedDate(next);
      const [y, m] = next.split('-').map(Number);
      setCurrentYear(y);
      setCurrentMonth(m - 1);
    }
  };

  const handleNext = () => {
    if (viewMode === 'month') {
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear((y) => y + 1);
      } else {
        setCurrentMonth((m) => m + 1);
      }
    } else if (viewMode === 'week') {
      const next = addDaysStr(selectedDate, 7);
      setSelectedDate(next);
      const [y, m] = next.split('-').map(Number);
      setCurrentYear(y);
      setCurrentMonth(m - 1);
    } else {
      const next = addDaysStr(selectedDate, 1);
      setSelectedDate(next);
      const [y, m] = next.split('-').map(Number);
      setCurrentYear(y);
      setCurrentMonth(m - 1);
    }
  };

  const handleToday = () => {
    setSelectedDate(todayStr);
    setCurrentYear(todayYear);
    setCurrentMonth(todayMonth);
  };

  const handleSelectDate = (iso: string) => {
    setSelectedDate(iso);
    const [y, m] = iso.split('-').map(Number);
    setCurrentYear(y);
    setCurrentMonth(m - 1);
  };

  const toggleScope = (scopeKey: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scopeKey) ? prev.filter((s) => s !== scopeKey) : [...prev, scopeKey]
    );
  };

  const handleComplete = async (activity: CalendarActivity) => {
    try {
      await completeCalendarEvent(activity.id);
      await loadEvents();
    } catch (err: any) {
      alert(err?.message || 'Unable to mark activity complete.');
    }
  };

  const handleCancel = async (activity: CalendarActivity) => {
    if (!window.confirm(`Cancel "${activity.title}"?`)) return;
    try {
      await cancelCalendarEvent(activity.id);
      await loadEvents();
    } catch (err: any) {
      alert(err?.message || 'Unable to cancel activity.');
    }
  };

  const handleExport = (format: ExportFormat) => {
    exportTabularData({
      filenamePrefix: 'calendar-schedule',
      title: `Calendar & Scheduling (${MONTH_NAMES[currentMonth]} ${currentYear})`,
      headers: ['Date', 'Time', 'Subject', 'Type', 'Related CRM Record', 'Owner', 'Status'],
      rows: activities.map((a) => [
        a.date,
        a.isAllDay ? 'All Day' : `${a.startTime || '—'} - ${a.endTime || '—'}`,
        a.title,
        a.rawType,
        a.relatedEntity ? `${a.relatedEntity.entityType}: ${a.relatedEntity.label}` : '—',
        a.ownerName,
        a.status,
      ]),
      format,
    });
  };

  const handleCycleNextUpcoming = () => {
    const upcoming = activities.filter((a) => a.date >= todayStr && a.status !== 'Completed');
    if (upcoming.length === 0) return;
    const idx = upcoming.findIndex((a) => a.id === selectedActivity?.id);
    const next = upcoming[(idx + 1) % upcoming.length];
    setSelectedActivityId(next.id);
    setSelectedDate(next.date);
  };

  const clearAllFilters = () => {
    setSearch('');
    setOwnerFilter('All');
    setTypeFilter('All Types');
    setStatusFilter('All Statuses');
    setQuickFilter('');
    setSavedView('');
    setSelectedScopes(['my', 'team', 'clients', 'projects']);
  };

  return (
    <div className="space-y-4">
      {/* 1. Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 leading-tight">Calendar & Scheduling</h1>
            <p className="text-xs text-slate-500">
              Track meetings, follow-ups, demos, calls, and internal schedules efficiently.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setModalDefaultDate(selectedDate);
              setScheduleModalMode('activity');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Activity</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setModalDefaultDate(selectedDate);
              setScheduleModalMode('meeting');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-2xs transition-colors cursor-pointer"
          >
            <Video className="w-4 h-4 text-blue-600" />
            <span>Create Meeting</span>
          </button>

          <ExportDropdown onExport={handleExport} />

          <div ref={moreMenuRef} className="relative">
            <button
              ref={moreBtnRef}
              type="button"
              onClick={() => setMoreMenuOpen((p) => !p)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-2xs cursor-pointer"
            >
              <span>More Actions</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {moreMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-40 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      loadEvents();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                    <span>Refresh Schedule</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleToday();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700"
                  >
                    Jump to Today
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      clearAllFilters();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-blue-600 font-medium"
                  >
                    Clear All Filters
                  </button>
                </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Top Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xs flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activities, meetings, notes..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <select
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium"
        >
          <option value="All">Owner: All Owners</option>
          <option value="me">My Activities</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.fullName}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium"
        >
          <option value="All Types">Activity Type: All Types</option>
          <option value="Meeting">Meeting</option>
          <option value="Call">Call</option>
          <option value="Follow-up">Follow-up</option>
          <option value="Demo">Demo</option>
          <option value="Deadline">Deadline</option>
          <option value="Project Milestone">Project Milestone</option>
          <option value="Project Task">Project Task</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium"
        >
          <option value="All Statuses">Status: All Statuses</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Scheduled">Scheduled</option>
          <option value="Pending">Pending</option>
          <option value="Overdue">Overdue</option>
          <option value="Completed">Completed</option>
        </select>

        <div className="flex items-center gap-1 ml-auto">
          {(
            [
              { key: 'today', label: 'Today' },
              { key: 'upcoming', label: 'Upcoming' },
              { key: 'overdue', label: 'Overdue' },
              { key: 'completed', label: 'Completed' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setQuickFilter(quickFilter === pill.key ? '' : pill.key)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                quickFilter === pill.key
                  ? 'bg-blue-100 text-blue-700 font-semibold'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Four KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          onClick={() => setQuickFilter('')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex items-center gap-3.5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Total Activities</div>
            <div className="text-2xl font-bold text-slate-900">{kpis.totalActivities}</div>
          </div>
        </div>

        <div
          onClick={() => {
            setQuickFilter('today');
            setTypeFilter('Meeting');
          }}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex items-center gap-3.5 cursor-pointer hover:border-emerald-300 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Today&apos;s Meetings</div>
            <div className="text-2xl font-bold text-slate-900">{kpis.todaysMeetings}</div>
          </div>
        </div>

        <div
          onClick={() => {
            setQuickFilter('');
            setTypeFilter('Follow-up');
          }}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex items-center gap-3.5 cursor-pointer hover:border-purple-300 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Follow-ups Due</div>
            <div className="text-2xl font-bold text-slate-900">{kpis.followUpsDue}</div>
          </div>
        </div>

        <div
          onClick={() => setQuickFilter('overdue')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex items-center gap-3.5 cursor-pointer hover:border-rose-300 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Overdue Tasks</div>
            <div className="text-2xl font-bold text-slate-900">{kpis.overdueTasks}</div>
          </div>
        </div>
      </div>

      {/* Attendance Status Legend */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="text-xs font-bold text-slate-800">Attendance Status:</span>
          {ATTENDANCE_LEGEND_ITEMS.map((status) => (
            <div key={status} className="flex items-center gap-1.5">
              <span
                className="w-3.5 h-3.5 rounded-sm border border-black/10 shrink-0"
                style={{ backgroundColor: ATTENDANCE_STATUS_COLORS[status] }}
              />
              <span className="text-[11px] font-medium text-slate-600">
                {ATTENDANCE_STATUS_LABELS[status]}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Three-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[240px_1fr_300px] gap-4 items-start">
        {/* LEFT COLUMN: Mini Calendar + My Schedules + Saved Views + Legend */}
        <div className="space-y-3.5">
          {/* Mini Calendar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
            <div className="text-xs font-bold text-slate-800 mb-2">Mini Calendar</div>
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => {
                  if (currentMonth === 0) {
                    setCurrentMonth(11);
                    setCurrentYear((y) => y - 1);
                  } else {
                    setCurrentMonth((m) => m - 1);
                  }
                }}
                className="p-1 hover:bg-slate-100 rounded text-slate-500 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-semibold text-slate-800">
                {MONTH_NAMES[currentMonth]} {currentYear}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (currentMonth === 11) {
                    setCurrentMonth(0);
                    setCurrentYear((y) => y + 1);
                  } else {
                    setCurrentMonth((m) => m + 1);
                  }
                }}
                className="p-1 hover:bg-slate-100 rounded text-slate-500 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-slate-400 mb-1">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center">
              {monthGridDays.map((cell) => {
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayStr;
                const hasEvent = datesWithEvents.has(cell.iso);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => handleSelectDate(cell.iso)}
                    className={`relative h-7 rounded-full text-[11px] flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white font-bold'
                        : isToday
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : cell.inCurrentMonth
                        ? 'text-slate-700 hover:bg-slate-100'
                        : 'text-slate-300'
                    }`}
                  >
                    <span>{cell.dayNum}</span>
                    {hasEvent && !isSelected && (
                      <span className="w-1 h-1 rounded-full bg-blue-500 absolute bottom-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* My Schedules */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setMySchedulesOpen((p) => !p)}
              className="w-full flex items-center justify-between text-xs font-bold text-slate-800 mb-2 cursor-pointer"
            >
              <span>My Schedules</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${mySchedulesOpen ? '' : '-rotate-90'}`} />
            </button>
            {mySchedulesOpen && (
              <div className="space-y-1.5 text-xs">
                {[
                  { key: 'my', label: 'My Activities', color: 'text-blue-600' },
                  { key: 'team', label: 'Team Activities', color: 'text-indigo-600' },
                  { key: 'clients', label: 'Client Meetings', color: 'text-emerald-600' },
                  { key: 'projects', label: 'Project Milestones', color: 'text-amber-600' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-2 cursor-pointer py-0.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedScopes.includes(item.key)}
                      onChange={() => toggleScope(item.key)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Saved Views */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setSavedViewsOpen((p) => !p)}
              className="w-full flex items-center justify-between text-xs font-bold text-slate-800 mb-2 cursor-pointer"
            >
              <span>Saved Views</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${savedViewsOpen ? '' : '-rotate-90'}`} />
            </button>
            {savedViewsOpen && (
              <div className="space-y-1 text-xs">
                {[
                  'All My Meetings',
                  'Pending Follow-ups',
                  "This Week's Schedule",
                  'Client Demos',
                ].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSavedView(savedView === v ? '' : v)}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                      savedView === v ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{v}</span>
                    <Star className={`w-3.5 h-3.5 shrink-0 ${savedView === v ? 'text-blue-500 fill-blue-500' : 'text-slate-300'}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Activity Types Legend */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs">
            <div className="text-xs font-bold text-slate-800 mb-2">Legend (Activity Types)</div>
            <div className="space-y-1.5 text-[11px] text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
                <span className="font-medium text-slate-800">Meeting</span>
                <span className="text-slate-400 truncate">— Client / internal</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="font-medium text-slate-800">Call</span>
                <span className="text-slate-400 truncate">— Sales / discussion</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shrink-0" />
                <span className="font-medium text-slate-800">Follow-up</span>
                <span className="text-slate-400 truncate">— Lead / client</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                <span className="font-medium text-slate-800">Deadline</span>
                <span className="text-slate-400 truncate">— Due / delivery</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                <span className="font-medium text-slate-800">Milestone</span>
                <span className="text-slate-400 truncate">— Project milestone</span>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: Main Calendar */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          {/* Calendar Toolbar */}
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <h2 className="text-base font-bold text-slate-900 ml-1">
                {viewMode === 'day'
                  ? formatDisplayDate(selectedDate)
                  : `${MONTH_NAMES[currentMonth]} ${currentYear}`}
              </h2>
              <button
                type="button"
                onClick={handleToday}
                className="ml-2 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Today
              </button>
            </div>

            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg">
              {(['month', 'week', 'day', 'agenda'] as MainViewMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                    viewMode === m
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* MONTH VIEW */}
          {viewMode === 'month' && (
            <div>
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-2 px-2 text-center text-xs font-semibold text-slate-500">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthGridDays.map((cell) => {
                  const dayEvents = activities.filter((a) => a.date === cell.iso);
                  const isToday = cell.iso === todayStr;
                  const isSelected = cell.iso === selectedDate;
                  const attendanceColor = getAttendanceColor(attendanceByDate.get(cell.iso));
                  return (
                    <div
                      key={cell.iso}
                      onClick={() => handleSelectDate(cell.iso)}
                      onDoubleClick={() => {
                        setModalDefaultDate(cell.iso);
                        setScheduleModalMode('activity');
                      }}
                      className={`min-h-[104px] p-1.5 border-b border-r border-slate-100 transition-colors cursor-pointer ${
                        attendanceColor
                          ? 'hover:brightness-[0.97]'
                          : cell.inCurrentMonth
                          ? 'bg-white hover:bg-slate-50/60'
                          : 'bg-slate-50/40 text-slate-400'
                      } ${isSelected ? 'ring-1 ring-inset ring-blue-400' : ''}`}
                      style={attendanceColor ? { backgroundColor: attendanceColor } : undefined}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full ${
                            isToday
                              ? 'bg-blue-600 text-white'
                              : cell.inCurrentMonth
                              ? 'text-slate-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => {
                          const st = getCategoryStyle(ev.category);
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedActivityId(ev.id);
                                setSelectedDate(ev.date);
                              }}
                              className={`w-full text-left px-1.5 py-1 rounded border text-[10px] leading-tight truncate flex items-center gap-1 cursor-pointer ${st.pill}`}
                              title={`${ev.title} (${ev.startTime || 'All Day'})`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}`} />
                              <span className="truncate font-medium">
                                {ev.title}
                              </span>
                              {ev.startTime && !ev.isAllDay && (
                                <span className="ml-auto text-[9px] opacity-75 shrink-0">{ev.startTime}</span>
                              )}
                            </button>
                          );
                        })}
                        {dayEvents.length > 2 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDate(cell.iso);
                              setViewMode('day');
                            }}
                            className="text-[10px] font-semibold text-blue-600 hover:underline pl-1 cursor-pointer"
                          >
                            +{dayEvents.length - 2} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* WEEK VIEW */}
          {viewMode === 'week' && (
            <div className="overflow-x-auto">
              <div className="grid grid-cols-[60px_repeat(7,minmax(110px,1fr))] border-b border-slate-200 bg-slate-50/70">
                <div className="py-2 px-2 text-[11px] font-semibold text-slate-400">IST</div>
                {weekDays.map((iso) => {
                  const isToday = iso === todayStr;
                  const attendanceColor = getAttendanceColor(attendanceByDate.get(iso));
                  return (
                    <div
                      key={iso}
                      onClick={() => setSelectedDate(iso)}
                      className={`py-2 px-2 text-center text-xs font-semibold cursor-pointer ${
                        isToday ? 'text-blue-600' : 'text-slate-600'
                      }`}
                      style={attendanceColor ? { backgroundColor: attendanceColor } : undefined}
                    >
                      {formatDisplayDate(iso).split(',')[0]} {iso.slice(8)}
                    </div>
                  );
                })}
              </div>
              <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
                {Array.from({ length: 12 }, (_, idx) => 8 + idx).map((hour) => {
                  const hourPrefix = String(hour).padStart(2, '0');
                  return (
                    <div key={hour} className="grid grid-cols-[60px_repeat(7,minmax(110px,1fr))] min-h-[54px]">
                      <div className="py-2 px-2 text-[11px] text-slate-400 border-r border-slate-100">
                        {hourPrefix}:00
                      </div>
                      {weekDays.map((iso) => {
                        const slotEvents = activities.filter(
                          (a) => a.date === iso && (a.startTime || '10:00').startsWith(hourPrefix)
                        );
                        const attendanceColor = getAttendanceColor(attendanceByDate.get(iso));
                        return (
                          <div
                            key={iso}
                            className="p-1 border-r border-slate-100 space-y-1"
                            style={attendanceColor ? { backgroundColor: attendanceColor } : undefined}
                          >
                            {slotEvents.map((ev) => {
                              const st = getCategoryStyle(ev.category);
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedActivityId(ev.id);
                                    setSelectedDate(ev.date);
                                  }}
                                  className={`w-full text-left px-1.5 py-1 rounded border text-[10px] truncate cursor-pointer ${st.pill}`}
                                >
                                  <div className="font-semibold truncate">{ev.title}</div>
                                  <div className="text-[9px] opacity-75">{ev.startTime}</div>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DAY VIEW */}
          {viewMode === 'day' && (
            <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
              {Array.from({ length: 13 }, (_, idx) => 8 + idx).map((hour) => {
                const hourPrefix = String(hour).padStart(2, '0');
                const slotEvents = dayAgenda.filter((a) =>
                  (a.startTime || '10:00').startsWith(hourPrefix)
                );
                const attendanceColor = getAttendanceColor(attendanceByDate.get(selectedDate));
                return (
                  <div key={hour} className="grid grid-cols-[75px_1fr] min-h-[56px]">
                    <div className="py-2.5 px-3 text-xs font-medium text-slate-400 border-r border-slate-100">
                      {hourPrefix}:00
                    </div>
                    <div
                      className="p-2 space-y-1.5"
                      style={attendanceColor ? { backgroundColor: attendanceColor } : undefined}
                    >
                      {slotEvents.map((ev) => {
                        const st = getCategoryStyle(ev.category);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setSelectedActivityId(ev.id)}
                            className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-3 cursor-pointer ${st.pill}`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{ev.title}</div>
                              <div className="text-[11px] opacity-80">
                                {ev.ownerName} {ev.relatedEntity ? `• ${ev.relatedEntity.label}` : ''}
                              </div>
                            </div>
                            <span className="text-xs font-semibold shrink-0">{ev.startTime}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* AGENDA VIEW */}
          {viewMode === 'agenda' && (
            <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
              {activities.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  No activities match your current filters.
                </div>
              ) : (
                activities.map((ev) => {
                  const st = getCategoryStyle(ev.category);
                  return (
                    <div
                      key={ev.id}
                      onClick={() => {
                        setSelectedActivityId(ev.id);
                        setSelectedDate(ev.date);
                      }}
                      className="p-3.5 hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${st.dot}`} />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">{ev.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatDisplayDate(ev.date)} • {ev.isAllDay ? 'All Day' : ev.startTime} • {ev.ownerName}
                          </div>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${getStatusBadgeClass(ev.status)}`}>
                        {ev.status}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Today's Agenda + Upcoming Activity Details */}
        <div className="space-y-4">
          {/* Today's Agenda */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold text-slate-900">Today&apos;s Agenda</h3>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                {formatDisplayDate(selectedDate)}
              </span>
            </div>

            {dayAgenda.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                No activities are scheduled for this date.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {dayAgenda.map((item) => {
                  const st = getCategoryStyle(item.category);
                  const isSel = selectedActivity?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedActivityId(item.id)}
                      className={`w-full text-left p-2 rounded-lg border transition-colors cursor-pointer flex items-start gap-2 ${
                        isSel ? 'border-blue-400 bg-blue-50/40' : 'border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${st.dot}`} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-slate-800 truncate">{item.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {item.isAllDay ? 'All Day' : `${item.startTime}${item.endTime ? ` – ${item.endTime}` : ''}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Activity Details */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">Upcoming Activity Details</h3>
              <button
                type="button"
                onClick={handleCycleNextUpcoming}
                className="px-2 py-0.5 rounded bg-blue-50 text-blue-600 text-[10px] font-semibold hover:bg-blue-100 cursor-pointer"
              >
                Next
              </button>
            </div>

            {!selectedActivity ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Select an activity to view its details.
              </div>
            ) : (
              <>
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <CalendarIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 leading-snug">
                      {selectedActivity.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {selectedActivity.rawType}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs border-t border-slate-100 pt-3">
                  {selectedActivity.relatedEntity && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5" />
                        {selectedActivity.relatedEntity.entityType}
                      </span>
                      <Link
                        href={selectedActivity.relatedEntity.href}
                        className="font-semibold text-blue-600 hover:underline truncate flex items-center gap-1"
                      >
                        <span>{selectedActivity.relatedEntity.label}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </Link>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      Assigned Owner
                    </span>
                    <span className="font-semibold text-slate-800 truncate">{selectedActivity.ownerName}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Date &amp; Time
                    </span>
                    <span className="font-semibold text-slate-800">
                      {formatDisplayDate(selectedActivity.date)}
                      {!selectedActivity.isAllDay && selectedActivity.startTime ? `, ${selectedActivity.startTime}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Status</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(selectedActivity.status)}`}>
                      {selectedActivity.status}
                    </span>
                  </div>

                  {selectedActivity.meetingMode && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5" />
                        Meeting Mode
                      </span>
                      <span className="font-medium text-slate-800">{selectedActivity.meetingMode}</span>
                    </div>
                  )}
                </div>

                {selectedActivity.description && (
                  <div className="bg-slate-50 border border-slate-100 rounded-lg p-2.5 text-[11px] text-slate-600">
                    <div className="font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      Notes
                    </div>
                    <p className="whitespace-pre-line">{selectedActivity.description}</p>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!selectedActivity.phone}
                    onClick={() => {
                      if (selectedActivity.phone) window.open(`tel:${selectedActivity.phone}`, '_self');
                    }}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call</span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedActivity.canEdit}
                    onClick={() => setRescheduleTarget(selectedActivity)}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Reschedule</span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedActivity.canEdit || selectedActivity.status === 'Completed'}
                    onClick={() => handleComplete(selectedActivity)}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark Done</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 5. Bottom Section — Scheduled Activities Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Scheduled Activities ({tableRange === 'next7' ? 'Next 7 Days' : tableRange === 'next30' ? 'Next 30 Days' : tableRange === 'past7' ? 'Past 7 Days' : 'All Upcoming'})
            </h2>
          </div>
          <select
            value={tableRange}
            onChange={(e) => setTableRange(e.target.value as TableRange)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium"
          >
            <option value="next7">View: Next 7 Days</option>
            <option value="next30">View: Next 30 Days</option>
            <option value="all">View: All Upcoming</option>
            <option value="past7">View: Past 7 Days</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
              <tr>
                <th className="py-2.5 px-4">Subject</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Client / Company</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4">Scheduled For</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && scheduledTableItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Loading scheduled activities...
                  </td>
                </tr>
              ) : scheduledTableItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No scheduled activities in this range.
                  </td>
                </tr>
              ) : (
                scheduledTableItems.map((item) => {
                  const st = getCategoryStyle(item.category);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setSelectedActivityId(item.id);
                        setSelectedDate(item.date);
                      }}
                      className="hover:bg-slate-50/70 cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-semibold text-blue-700">{item.title}</td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${st.badge}`}>
                          {item.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {item.relatedEntity ? (
                          <Link
                            href={item.relatedEntity.href}
                            onClick={(e) => e.stopPropagation()}
                            className="hover:text-blue-600 hover:underline"
                          >
                            {item.relatedEntity.label}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{item.ownerName}</td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {formatDisplayDate(item.date)}
                        {!item.isAllDay && item.startTime ? `, ${item.startTime}` : ''}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(item.status)}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div
                          ref={tableRowMenuId === item.id ? activeTableRowMenuRef : undefined}
                          className="relative inline-block"
                        >
                          <button
                            type="button"
                            onClick={() => setTableRowMenuId(tableRowMenuId === item.id ? null : item.id)}
                            className="p-1 rounded hover:bg-slate-100 text-slate-400 cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {tableRowMenuId === item.id && (
                            <div className="absolute right-0 mt-1 w-40 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-30 text-left">
                                {item.canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTableRowMenuId(null);
                                      setRescheduleTarget(item);
                                    }}
                                    className="w-full px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                                  >
                                    Reschedule
                                  </button>
                                )}
                                {item.canEdit && item.status !== 'Completed' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTableRowMenuId(null);
                                      handleComplete(item);
                                    }}
                                    className="w-full px-3 py-1.5 text-xs text-emerald-700 hover:bg-emerald-50"
                                  >
                                    Mark Done
                                  </button>
                                )}
                                {item.canEdit && item.status !== 'Cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTableRowMenuId(null);
                                      handleCancel(item);
                                    }}
                                    className="w-full px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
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

      {/* Modals */}
      <ScheduleActivityModal
        isOpen={scheduleModalMode !== null}
        mode={scheduleModalMode || 'activity'}
        defaultDate={modalDefaultDate}
        employees={employees}
        relatedRecords={relatedRecords}
        onClose={() => setScheduleModalMode(null)}
        onSuccess={loadEvents}
      />

      <RescheduleActivityModal
        activity={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSuccess={loadEvents}
      />
    </div>
  );
}

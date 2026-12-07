'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Calendar,
  Briefcase,
  FileText,
  ChevronLeft,
  ChevronRight,
  Search,
  MoreVertical,
  AlertCircle,
  X,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { cn } from '@/lib/utils';
import {
  fetchPersonalAttendanceHistory,
  PersonalAttendanceHistoryRow,
  PersonalAttendanceSummary,
} from '@/lib/attendanceApi';
import { listEmployeeRequests, EmployeeRequest } from '@/lib/employeeRequestsApi';

// ─── Types ───────────────────────────────────────────────────────────────────

type TabId = 'history' | 'monthly' | 'work-mode' | 'requests';

// ─── Exact 7 canonical attendance colors ─────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  Present:    '#86EFAC',
  Absent:     '#FCA5A5',
  Late:       '#FCD878',
  'Half Day': '#93C5FD',
  'On Leave': '#C4B5FD',
  'Weekly Off': '#CBD5E1',
  Holiday:    '#FDBA74',
};

const STATUS_ICON_COLOR: Record<string, { bg: string; text: string; icon: string }> = {
  Present:     { bg: 'bg-green-50',   text: 'text-green-600',  icon: 'text-green-500' },
  Late:        { bg: 'bg-amber-50',   text: 'text-amber-600',  icon: 'text-amber-500' },
  'Half Day':  { bg: 'bg-blue-50',    text: 'text-blue-600',   icon: 'text-blue-500' },
  'On Leave':  { bg: 'bg-violet-50',  text: 'text-violet-600', icon: 'text-violet-500' },
  'Weekly Off':{ bg: 'bg-slate-50',   text: 'text-slate-600',  icon: 'text-slate-500' },
  Holiday:     { bg: 'bg-orange-50',  text: 'text-orange-600', icon: 'text-orange-500' },
};

const ATTENDANCE_BADGE: Record<string, { bg: string; text: string }> = {
  Present:    { bg: 'bg-green-100',  text: 'text-green-800' },
  Absent:     { bg: 'bg-red-100',    text: 'text-red-800' },
  Late:       { bg: 'bg-amber-100',  text: 'text-amber-800' },
  'Half Day': { bg: 'bg-blue-100',   text: 'text-blue-800' },
  'On Leave': { bg: 'bg-violet-100', text: 'text-violet-800' },
  'Weekly Off':{ bg: 'bg-slate-100', text: 'text-slate-700' },
  Holiday:    { bg: 'bg-orange-100', text: 'text-orange-800' },
};

const FINALIZATION_BADGE: Record<string, { label: string; cls: string }> = {
  PROVISIONAL:    { label: 'Provisional',      cls: 'bg-amber-100 text-amber-700' },
  PENDING_REVIEW: { label: 'Pending HR Review', cls: 'bg-blue-100 text-blue-700' },
  FINALIZED:      { label: 'Finalized',         cls: 'bg-emerald-100 text-emerald-700' },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function todayISTStr(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}
function currentISTMonth(): string {
  return todayISTStr().slice(0, 7);
}
function formatTime12(hhmm: string | null): string {
  if (!hhmm) return '—';
  const [h, m] = hhmm.split(':').map(Number);
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}
function formatDuration(mins: number | null): string {
  if (mins == null) return '—';
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
}
function formatDateDisplay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}
function getDayName(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
}
function getMonthLabel(yyyyMM: string): string {
  const [y, m] = yyyyMM.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
function getDaysInMonth(yyyyMM: string): number {
  const [y, m] = yyyyMM.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
function getFirstDayOfWeek(yyyyMM: string): number {
  const [y, m] = yyyyMM.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).getDay();
}

// ─── Personal Calendar ───────────────────────────────────────────────────────

function PersonalCalendar({
  month,
  calendarDays,
  selectedDate,
  onSelectDate,
}: {
  month: string;
  calendarDays: Array<{ date: string; status: string }>;
  selectedDate: string | null;
  onSelectDate: (d: string) => void;
}) {
  const days = getDaysInMonth(month);
  const offset = getFirstDayOfWeek(month);
  const statusMap = new Map(calendarDays.map((c) => [c.date, c.status]));
  const today = todayISTStr();

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 mb-2">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="text-center text-[11px] font-semibold text-slate-400 py-1">{d}</div>
        ))}
      </div>

      {/* Date cells */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {/* Leading blanks */}
        {Array.from({ length: offset }).map((_, i) => (
          <div key={`blank-${i}`} className="h-8" />
        ))}

        {Array.from({ length: days }, (_, i) => {
          const dateStr = `${month}-${String(i + 1).padStart(2, '0')}`;
          const status = statusMap.get(dateStr);
          const isToday = dateStr === today;
          const isSelected = dateStr === selectedDate;
          const bgColor = status ? STATUS_COLORS[status] : undefined;
          const isFuture = dateStr > today;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => !isFuture && onSelectDate(dateStr)}
              disabled={isFuture}
              className={cn(
                'relative flex items-center justify-center rounded-lg text-xs font-medium h-8 w-full transition-all',
                isFuture && 'opacity-40 cursor-default',
                !isFuture && !bgColor && 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400',
                isSelected && 'ring-2 ring-offset-1 ring-blue-500',
                isToday && !isSelected && 'ring-2 ring-offset-1 ring-slate-400'
              )}
              style={bgColor ? { backgroundColor: bgColor, color: '#1e293b' } : undefined}
              title={status || undefined}
              aria-label={`${dateStr}${status ? `: ${status}` : ''}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
          Attendance Status (Color Reference)
        </p>
        <div className="space-y-1.5">
          {Object.entries(STATUS_COLORS).map(([status, color]) => (
            <div key={status} className="flex items-center gap-2.5">
              <span
                className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/10"
                style={{ backgroundColor: color }}
              />
              <span className="text-xs text-slate-600 dark:text-slate-400">{status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Summary Cards ────────────────────────────────────────────────────────────

function SummaryCards({ summary }: { summary: PersonalAttendanceSummary }) {
  const cards = [
    {
      label: 'Present',
      value: summary.present,
      Icon: CheckCircle2,
      colors: STATUS_ICON_COLOR['Present'],
    },
    {
      label: 'Late',
      value: summary.late,
      Icon: Clock,
      colors: STATUS_ICON_COLOR['Late'],
    },
    {
      label: 'Half Day',
      value: summary.halfDay,
      Icon: Calendar,
      colors: STATUS_ICON_COLOR['Half Day'],
    },
    {
      label: 'On Leave',
      value: summary.onLeave,
      Icon: CalendarCheck,
      colors: STATUS_ICON_COLOR['On Leave'],
    },
    {
      label: 'Weekly Off',
      value: summary.weeklyOff,
      Icon: CalendarCheck,
      colors: STATUS_ICON_COLOR['Weekly Off'],
    },
    {
      label: 'Holiday',
      value: summary.holiday,
      Icon: CalendarCheck,
      colors: STATUS_ICON_COLOR['Holiday'],
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {cards.map(({ label, value, Icon, colors }) => (
        <div
          key={label}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-2.5"
        >
          <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', colors.bg)}>
            <Icon className={cn('w-5 h-5', colors.icon)} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
            <p className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
              {value}{' '}
              <span className="text-sm font-medium text-slate-400">Days</span>
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Attendance History Table ─────────────────────────────────────────────────

function HistoryTable({
  items,
  loading,
  selectedDate,
  onSelectRecord,
}: {
  items: PersonalAttendanceHistoryRow[];
  loading: boolean;
  selectedDate: string | null;
  onSelectRecord: (row: PersonalAttendanceHistoryRow) => void;
}) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const h = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [openMenuId]);

  if (loading) {
    return (
      <div className="space-y-2.5 p-4">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-2">
        <CalendarCheck className="w-10 h-10 opacity-30" />
        <p className="text-sm font-medium">No attendance records</p>
        <p className="text-xs text-slate-400">Try adjusting the filters or selecting a different month</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[700px]">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800">
            {['Date', 'Day', 'Check-in', 'Check-out', 'Work Mode', 'Working Hours', 'Attendance', 'Record Status', ''].map((h) => (
              <th
                key={h}
                className="px-3 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap first:pl-5 last:pr-5"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((row, idx) => {
            const fin = FINALIZATION_BADGE[row.finalizationState] ?? FINALIZATION_BADGE.PROVISIONAL;
            const att = ATTENDANCE_BADGE[row.status] ?? { bg: 'bg-slate-100', text: 'text-slate-600' };
            const isHighlighted = row.attendanceDate === selectedDate;
            const workModeLabel =
              row.workArrangement === 'Work From Home'
                ? 'Work From Home'
                : row.workArrangement === 'Field Work'
                ? 'Field Work'
                : 'Work From Office';

            return (
              <tr
                key={row.id}
                className={cn(
                  'transition-colors',
                  isHighlighted
                    ? 'bg-blue-50/60 dark:bg-blue-950/20'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                )}
              >
                <td className="px-3 py-3 pl-5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {formatDateDisplay(row.attendanceDate)}
                </td>
                <td className="px-3 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {getDayName(row.attendanceDate)}
                </td>
                <td className="px-3 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {formatTime12(row.checkInTime)}
                </td>
                <td className="px-3 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {formatTime12(row.checkOutTime)}
                </td>
                <td className="px-3 py-3 text-slate-600 dark:text-slate-400 whitespace-nowrap text-xs">
                  {row.checkInTime ? workModeLabel : '—'}
                </td>
                <td className="px-3 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {row.checkOutTime ? formatDuration(row.workDurationMinutes) : (row.checkInTime ? 'Pending' : '—')}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold', att.bg, att.text)}>
                    {row.status}
                  </span>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold', fin.cls)}>
                    {fin.label}
                  </span>
                </td>
                <td className="px-3 py-3 pr-5">
                  <div className="relative" ref={openMenuId === row.id ? menuRef : undefined}>
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(openMenuId === row.id ? null : row.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      aria-label="Row actions"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {openMenuId === row.id && (
                      <div
                        className={cn(
                          'absolute right-0 z-30 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1',
                          idx >= items.length - 2 ? 'bottom-8' : 'top-8'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => { onSelectRecord(row); setOpenMenuId(null); }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <CalendarCheck className="w-3.5 h-3.5" /> View Details
                        </button>
                        <Link
                          href="/requests"
                          onClick={() => setOpenMenuId(null)}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <FileText className="w-3.5 h-3.5" /> Request Regularization
                        </Link>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Record Details Modal ─────────────────────────────────────────────────────

function RecordDetailsModal({
  row,
  onClose,
}: {
  row: PersonalAttendanceHistoryRow;
  onClose: () => void;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const fin = FINALIZATION_BADGE[row.finalizationState] ?? FINALIZATION_BADGE.PROVISIONAL;
  const att = ATTENDANCE_BADGE[row.status] ?? { bg: 'bg-slate-100', text: 'text-slate-600' };

  const fields = [
    { label: 'Attendance Date', value: formatDateDisplay(row.attendanceDate) },
    { label: 'Day', value: getDayName(row.attendanceDate) },
    { label: 'Check-in Time', value: formatTime12(row.checkInTime) },
    { label: 'Check-out Time', value: formatTime12(row.checkOutTime) },
    { label: 'Work Mode', value: row.checkInTime ? (row.workArrangement === 'Work From Home' ? 'Work From Home' : row.workArrangement === 'Field Work' ? 'Field Work' : 'Work From Office') : '—' },
    { label: 'Working Duration', value: row.checkOutTime ? formatDuration(row.workDurationMinutes) : (row.checkInTime ? 'Pending' : '—') },
    { label: 'Check-in Source', value: row.checkInSource === 'CRM_AUTO_LOGIN' || row.exceptionCodes?.includes('CRM_AUTO_LOGIN') ? 'Automatic (CRM Login)' : (row.checkInTime ? 'HR Manual' : '—') },
    { label: 'Checkout Source', value: row.checkOutTime ? (row.checkOutSource === 'EMPLOYEE_MANUAL' ? 'Employee Manual Checkout' : 'HR / System') : '—' },
    { label: 'HR Correction Status', value: (row.correctionCount ?? 0) > 0 ? `Corrected (${row.correctionCount}x)` : 'No HR Corrections' },
    { label: 'Exception Codes', value: row.exceptionCodes?.length ? row.exceptionCodes.join(', ') : 'None' },
    { label: 'Remarks', value: row.remarks || '—' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Attendance Record</h2>
            <p className="text-xs text-slate-500">{formatDateDisplay(row.attendanceDate)}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={cn('px-2.5 py-0.5 rounded-full text-xs font-semibold', att.bg, att.text)}>
              {row.status}
            </span>
            <span className={cn('px-2.5 py-0.5 rounded-full text-xs font-semibold', fin.cls)}>
              {fin.label}
            </span>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {/* Body */}
        <div className="px-6 py-4 space-y-3">
          {fields.map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-4 text-sm">
              <span className="text-slate-500 dark:text-slate-400 shrink-0 w-40">{label}</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 text-right">{value}</span>
            </div>
          ))}
        </div>
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800">
          <Link
            href="/requests"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            <FileText className="w-4 h-4" /> Request Attendance Regularization
          </Link>
        </div>
      </div>
    </div>
  );
}

// ─── Monthly Summary Tab ──────────────────────────────────────────────────────

function MonthlySummaryTab({ summary }: { summary: PersonalAttendanceSummary | null }) {
  if (!summary) {
    return <div className="p-10 text-center text-slate-400 text-sm">Loading summary…</div>;
  }

  const totalHours = Math.floor(summary.totalWorkMinutes / 60);
  const totalMins = summary.totalWorkMinutes % 60;
  const attendancePct = summary.scheduledWorkingDays > 0
    ? Math.round(((summary.present + summary.late + summary.halfDay * 0.5) / summary.scheduledWorkingDays) * 100)
    : 0;

  const rows = [
    ['Total Scheduled Working Days', summary.scheduledWorkingDays, 'days'],
    ['Present Days', summary.present, 'days'],
    ['Late Days', summary.late, 'days'],
    ['Absent Days', summary.absent, 'days'],
    ['Half Days', summary.halfDay, 'days'],
    ['Approved Leave Days', summary.onLeave, 'days'],
    ['Weekly Off Days', summary.weeklyOff, 'days'],
    ['Holidays', summary.holiday, 'days'],
    ['Total Recorded Working Hours', `${totalHours}h ${String(totalMins).padStart(2, '0')}m`, ''],
    ['Records Pending HR Review', summary.pendingReview, ''],
  ] as const;

  return (
    <div className="space-y-5">
      {/* Attendance rate banner */}
      <div className="flex items-center gap-6 p-5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800">
        <div className="text-4xl font-bold text-blue-700 dark:text-blue-300 tabular-nums">{attendancePct}%</div>
        <div>
          <p className="text-sm font-bold text-blue-800 dark:text-blue-200">Monthly Attendance Rate</p>
          <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">
            {summary.present + summary.late} of {summary.scheduledWorkingDays} scheduled working days
          </p>
        </div>
      </div>
      {/* Detail table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map(([label, value, suffix]) => (
              <tr key={label} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">{label}</td>
                <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-slate-100 text-right">
                  {value} {suffix}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Work Mode History Tab ────────────────────────────────────────────────────

function WorkModeHistoryTab({ month }: { month: string }) {
  const [workItems, setWorkItems] = useState<PersonalAttendanceHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPersonalAttendanceHistory({ month, limit: 31, page: 1 })
      .then((res) => {
        if (!active) return;
        setWorkItems((res.items ?? []).filter((r) => Boolean(r.checkInTime)));
      })
      .catch(() => {
        if (active) setWorkItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);

  if (loading) {
    return (
      <div className="space-y-2 p-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
    );
  }

  if (workItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-2">
        <Briefcase className="w-10 h-10 opacity-30" />
        <p className="text-sm font-medium">No work mode records this month</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <th className="px-4 py-3 text-left">Date</th>
            <th className="px-4 py-3 text-left">Day</th>
            <th className="px-4 py-3 text-left">Assigned Work Mode</th>
            <th className="px-4 py-3 text-left">Check-in / Check-out</th>
            <th className="px-4 py-3 text-left">Source</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {workItems.map((row) => {
            const workModeLabel =
              row.workArrangement === 'Work From Home' ? 'Work From Home (WFH)'
              : row.workArrangement === 'Field Work' ? 'Field Work'
              : 'Work From Office (WFO)';
            const sourceLabel =
              row.checkInSource === 'CRM_AUTO_LOGIN' || row.exceptionCodes?.includes('CRM_AUTO_LOGIN')
                ? 'CRM Auto Login'
                : 'HR / Request';
            return (
              <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {formatDateDisplay(row.attendanceDate)}
                </td>
                <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {getDayName(row.attendanceDate)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-xs font-semibold text-blue-700 dark:text-blue-300">
                    <Briefcase className="w-3 h-3" />
                    {workModeLabel}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {formatTime12(row.checkInTime)}{row.checkOutTime ? ` – ${formatTime12(row.checkOutTime)}` : ' (open)'}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {sourceLabel}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Attendance Requests Tab ──────────────────────────────────────────────────

const REQUEST_TYPE_LABELS: Record<string, string> = {
  WFH: 'Work From Home', WFO: 'Work From Office', FIELD_WORK: 'Field Work',
  HYBRID_CHANGE: 'Hybrid Schedule', HALF_DAY: 'Half Day', LEAVE: 'Leave Application',
  SHORT_LEAVE: 'Short Leave', LATE_ARRIVAL: 'Late Arrival',
  ATTENDANCE_REGULARIZATION: 'Attendance Regularization',
  COMP_OFF: 'Compensatory Off', OPTIONAL_HOLIDAY: 'Optional Holiday',
  WORK_ON_OFF_DAY: 'Work on Holiday / Weekly Off', OTHER: 'Other HR Request',
};

const ATTENDANCE_REQUEST_TYPES = new Set([
  'ATTENDANCE_REGULARIZATION', 'LEAVE', 'HALF_DAY', 'LATE_ARRIVAL',
  'SHORT_LEAVE', 'WFH', 'WFO', 'FIELD_WORK', 'WORK_ON_OFF_DAY', 'COMP_OFF',
]);

const REQ_STATUS_CLS: Record<string, string> = {
  Pending:          'bg-amber-100 text-amber-700',
  Approved:         'bg-emerald-100 text-emerald-700',
  Rejected:         'bg-rose-100 text-rose-700',
  Cancelled:        'bg-slate-100 text-slate-600',
  MoreInfoRequired: 'bg-blue-100 text-blue-700',
};

function AttendanceRequestsTab() {
  const [requests, setRequests] = useState<EmployeeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    listEmployeeRequests({ view: 'mine', limit: 50 })
      .then((res) => {
        setRequests((res.items ?? []).filter((r) => ATTENDANCE_REQUEST_TYPES.has(r.requestType)));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load requests.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 p-4 text-sm text-rose-700">
        <AlertCircle className="w-4 h-4 shrink-0" /> {error}
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-2">
        <FileText className="w-10 h-10 opacity-30" />
        <p className="text-sm font-medium">No attendance requests found</p>
        <Link href="/requests" className="mt-2 text-xs font-semibold text-blue-600 hover:underline">
          Submit a Request →
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          Showing {requests.length} attendance &amp; work arrangement request(s)
        </span>
        <Link
          href="/requests"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
        >
          <FileText className="w-3.5 h-3.5" /> Request Attendance Regularization
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[680px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="px-4 py-3 text-left">Request ID</th>
              <th className="px-4 py-3 text-left">Request Type</th>
              <th className="px-4 py-3 text-left">Requested Date</th>
              <th className="px-4 py-3 text-left">Submitted On</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Approver</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {requests.map((req) => (
              <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {req.requestId}
                </td>
                <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {REQUEST_TYPE_LABELS[req.requestType] ?? req.requestType}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {req.startDate === req.endDate ? req.startDate : `${req.startDate} – ${req.endDate}`}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {new Date(req.submittedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className={cn('px-2.5 py-0.5 rounded-full text-xs font-semibold', REQ_STATUS_CLS[req.status] ?? 'bg-slate-100 text-slate-600')}>
                    {req.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {req.assignedApproverName || 'HR / Manager'}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Link
                    href="/requests"
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    View Request →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function MyAttendancePage() {
  const [activeTab, setActiveTab] = useState<TabId>('history');
  const [month, setMonth] = useState(currentISTMonth());
  const [workModeFilter, setWorkModeFilter] = useState('All Work Modes');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<PersonalAttendanceHistoryRow[]>([]);
  const [summary, setSummary] = useState<PersonalAttendanceSummary | null>(null);
  const [calendarDays, setCalendarDays] = useState<Array<{ date: string; status: string }>>([]);
  const [pagination, setPagination] = useState<{
    page: number; limit: number; totalCount: number; totalPages: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(todayISTStr());
  const [detailRecord, setDetailRecord] = useState<PersonalAttendanceHistoryRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPersonalAttendanceHistory({
        month,
        workMode: workModeFilter !== 'All Work Modes' ? workModeFilter : undefined,
        status: statusFilter !== 'All Status' ? statusFilter : undefined,
        search: search.trim() || undefined,
        page,
        limit: 7,
      });
      setItems(res.items ?? []);
      setSummary(res.summary ?? null);
      setCalendarDays(res.calendarDays ?? []);
      setPagination(res.pagination ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance records.');
    } finally {
      setLoading(false);
    }
  }, [month, workModeFilter, statusFilter, search, page]);

  useEffect(() => { void load(); }, [load]);

  // Sync with header checkout or window focus
  useEffect(() => {
    const onFocus = () => { void load(); };
    window.addEventListener('focus', onFocus);
    window.addEventListener('dbs-attendance-updated', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('dbs-attendance-updated', onFocus);
    };
  }, [load]);

  // Reset page when filters change
  const changeFilter = useCallback((setter: (v: string) => void) => (v: string) => {
    setter(v);
    setPage(1);
  }, []);

  const prevMonth = () => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 2, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    setPage(1);
  };
  const nextMonth = () => {
    const [y, m] = month.split('-').map(Number);
    const candidate = `${new Date(y, m, 1).getFullYear()}-${String(new Date(y, m, 1).getMonth() + 1).padStart(2, '0')}`;
    if (candidate <= currentISTMonth()) { setMonth(candidate); setPage(1); }
  };

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'history',   label: 'Attendance History' },
    { id: 'monthly',   label: 'Monthly Summary' },
    { id: 'work-mode', label: 'Work Mode History' },
    { id: 'requests',  label: 'Attendance Requests' },
  ];

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Breadcrumb + Page heading */}
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#64718A] dark:text-slate-400 mb-2">
            <Link href="/dashboard" className="hover:text-[#3546F3]">Dashboard</Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-semibold text-[#202844] dark:text-slate-200">My Attendance Records</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm shadow-blue-500/25">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold text-[#202844] dark:text-slate-100 leading-tight">
                My Attendance Records
              </h1>
              <p className="text-sm text-[#64718A] dark:text-slate-400 mt-0.5">
                View your daily check-in, check-out, work mode and attendance status.
              </p>
            </div>
          </div>
        </div>

        {/* Tabs — matches screenshot pill style */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'px-5 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap border',
                activeTab === tab.id
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-blue-300 hover:text-blue-600'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Summary cards — history + monthly tabs */}
        {(activeTab === 'history' || activeTab === 'monthly') && summary && (
          <SummaryCards summary={summary} />
        )}

        {/* Monthly Summary tab content */}
        {activeTab === 'monthly' && <MonthlySummaryTab summary={summary} />}

        {/* Work Mode History tab */}
        {activeTab === 'work-mode' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <WorkModeHistoryTab month={month} />
          </div>
        )}

        {/* Attendance Requests tab */}
        {activeTab === 'requests' && <AttendanceRequestsTab />}

        {/* History tab — main two-column layout */}
        {activeTab === 'history' && (
          <div className="flex flex-col lg:flex-row gap-5 items-start">
            {/* Left — calendar + legend */}
            <div className="w-full lg:w-[260px] shrink-0 space-y-3">
              {/* Month navigation */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={prevMonth}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {getMonthLabel(month)}
                </span>
                <button
                  type="button"
                  onClick={nextMonth}
                  disabled={month >= currentISTMonth()}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30 disabled:cursor-not-allowed"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <PersonalCalendar
                month={month}
                calendarDays={calendarDays}
                selectedDate={selectedDate}
                onSelectDate={(d) => {
                  setSelectedDate(d);
                  setSearch(d);
                  setPage(1);
                }}
              />
              {search && /^\d{4}-\d{2}-\d{2}$/.test(search) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedDate(null);
                    setPage(1);
                  }}
                  className="w-full py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
                >
                  Showing {formatDateDisplay(search)} · Clear date filter
                </button>
              )}
            </div>

            {/* Right — filters + table */}
            <div className="flex-1 min-w-0 space-y-4">
              {/* Filter bar */}
              <div className="flex flex-wrap gap-3">
                {/* Month filter */}
                <div className="flex flex-col gap-1 min-w-[150px]">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Month</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                    <select
                      value={month}
                      onChange={(e) => { setMonth(e.target.value); setPage(1); }}
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-300 appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                    >
                      {Array.from({ length: 12 }, (_, i) => {
                        const d = new Date(Date.now() + 330 * 60 * 1000);
                        d.setMonth(d.getMonth() - i);
                        const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                        return (
                          <option key={val} value={val}>
                            {d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* Work mode filter */}
                <div className="flex flex-col gap-1 min-w-[150px]">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Work Mode</label>
                  <select
                    value={workModeFilter}
                    onChange={(e) => changeFilter(setWorkModeFilter)(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                  >
                    <option value="All Work Modes">All Work Modes</option>
                    <option value="In Office">Work From Office</option>
                    <option value="Work From Home">Work From Home</option>
                    <option value="Field Work">Field Work</option>
                  </select>
                </div>

                {/* Status filter */}
                <div className="flex flex-col gap-1 min-w-[130px]">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Attendance</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => changeFilter(setStatusFilter)(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                  >
                    <option value="All Status">All Status</option>
                    {['Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                {/* Search */}
                <div className="flex flex-col gap-1 flex-1 min-w-[180px]">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">&nbsp;</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                      placeholder="Search by date or status…"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-300 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                    />
                  </div>
                </div>
              </div>

              {/* Error banner */}
              {error && (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => void load()}
                    className="ml-auto text-xs font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Table */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <HistoryTable
                  items={items}
                  loading={loading}
                  selectedDate={selectedDate}
                  onSelectRecord={setDetailRecord}
                />

                {/* Pagination */}
                {pagination && (pagination.totalPages > 1 || pagination.totalCount > 0) && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 px-5 py-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Showing{' '}
                      <span className="font-semibold">
                        {items.length === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}–
                        {Math.min(pagination.page * pagination.limit, pagination.totalCount)}
                      </span>{' '}
                      of{' '}
                      <span className="font-semibold">{pagination.totalCount}</span> records
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30 disabled:cursor-not-allowed"
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                        // Show pages around current
                        let start = Math.max(1, page - 2);
                        const end = Math.min(pagination.totalPages, start + 4);
                        start = Math.max(1, end - 4);
                        const p = start + i;
                        if (p > pagination.totalPages) return null;
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setPage(p)}
                            className={cn(
                              'w-7 h-7 rounded-lg text-xs font-semibold transition-colors',
                              page === p
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                            )}
                          >
                            {p}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                        disabled={page === pagination.totalPages}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30 disabled:cursor-not-allowed"
                        aria-label="Next page"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Record details modal */}
      {detailRecord && (
        <RecordDetailsModal row={detailRecord} onClose={() => setDetailRecord(null)} />
      )}
    </PageContainer>
  );
}

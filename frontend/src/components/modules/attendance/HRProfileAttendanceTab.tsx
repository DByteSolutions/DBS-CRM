'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, History, Loader2 } from 'lucide-react';
import {
  EmployeeAttendanceHistoryResponse,
  fetchEmployeeAttendanceHistory,
} from '@/lib/attendanceApi';

function currentMonthIst(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 7);
}

function formatTime12(hhmm: string | null): string {
  if (!hhmm) return '—';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${suffix}`;
}

function formatDuration(mins: number | null | undefined): string {
  if (mins === null || mins === undefined) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00+05:30`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'Present':
      return 'bg-[#E5F8F3] text-[#0CA58A]';
    case 'Late':
      return 'bg-[#FFF4E0] text-[#D98218]';
    case 'Absent':
      return 'bg-[#FFEAF0] text-[#DC526A]';
    case 'On Leave':
      return 'bg-[#EAF0FF] text-[#4655F5]';
    case 'Half Day':
      return 'bg-[#FFF4E0] text-[#B45309]';
    default:
      return 'bg-slate-100 text-[#64718A]';
  }
}

interface HRProfileAttendanceTabProps {
  employeeId: string;
}

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

/**
 * Real-data attendance history for the HR employee profile.
 * Reads the authoritative attendance_records via /attendance/employee-history
 * (scope-checked server-side) — replaces the legacy mock-data view.
 */
export function HRProfileAttendanceTab({ employeeId }: HRProfileAttendanceTabProps) {
  const [month, setMonth] = useState(currentMonthIst());
  const [data, setData] = useState<EmployeeAttendanceHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isCanonicalId = OBJECT_ID_RE.test(employeeId);

  const load = useCallback(async () => {
    if (!isCanonicalId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const res = await fetchEmployeeAttendanceHistory({ employeeId, month });
      setData(res);
    } catch (err: any) {
      setData(null);
      setError(err?.message || 'Unable to load attendance history.');
    } finally {
      setLoading(false);
    }
  }, [employeeId, month, isCanonicalId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!isCanonicalId) {
    return (
      <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#64718A]">
        Attendance history is available for canonical employee records synced with the HR database.
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="crm-glass-card rounded-2xl p-8 flex items-center justify-center gap-2 text-xs text-[#64718A]">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading attendance history…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#DC526A]">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { summary, history, corrections, employee } = data;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="crm-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-[#4655F5] flex items-center justify-center font-bold text-xs shrink-0">
            {employee.initials || 'EM'}
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#202844]">{employee.fullName}</h3>
            <p className="text-[11px] text-[#64718A]">
              {employee.designation} • {employee.department} • {employee.employeeCode}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Calendar className="w-3.5 h-3.5 text-[#4655F5]" />
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-[#E6E9F5] bg-white font-semibold text-[#202844]"
          />
        </div>
      </div>

      {/* Summary chips */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Present', value: summary.present, cls: 'text-[#0CA58A]' },
          { label: 'Late', value: summary.late, cls: 'text-[#D98218]' },
          { label: 'Absent', value: summary.absent, cls: 'text-[#DC526A]' },
          { label: 'On Leave', value: summary.onLeave, cls: 'text-[#4655F5]' },
          {
            label: 'Net Hours',
            value: formatDuration(summary.totalMinutes),
            cls: 'text-[#202844]',
          },
        ].map((c) => (
          <div key={c.label} className="crm-glass-card rounded-2xl p-3.5">
            <p className="text-[11px] font-medium text-[#64718A]">{c.label}</p>
            <p className={`text-lg font-bold mt-0.5 ${c.cls}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* History table */}
      <div className="crm-glass-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6E9F5]">
          <h4 className="text-sm font-bold text-[#202844]">Attendance Register — {month}</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF]/80 text-[11px] font-semibold text-[#64718A]">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Check In</th>
                <th className="py-2.5 px-3">Check Out</th>
                <th className="py-2.5 px-3">Working Hours</th>
                <th className="py-2.5 px-3">Arrangement</th>
                <th className="py-2.5 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1FA]">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#64718A]">
                    No attendance records for {month}.
                  </td>
                </tr>
              ) : (
                history.map((r) => {
                  const breakdown =
                    r.elapsedMinutes != null
                      ? `Elapsed ${formatDuration(r.elapsedMinutes)}` +
                        (r.unpaidBreakMinutes
                          ? ` − ${formatDuration(r.unpaidBreakMinutes)} unpaid break`
                          : '') +
                        ` = ${formatDuration(r.netWorkMinutes)} net`
                      : undefined;
                  return (
                    <tr key={r.id} className="hover:bg-[#F7F8FF]">
                      <td className="py-2.5 px-4 font-semibold text-[#202844] whitespace-nowrap">
                        {formatDate(r.attendanceDate)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${statusBadgeClass(r.status)}`}
                        >
                          {r.status}
                        </span>
                        {r.statusOverride && (
                          <span
                            className="ml-1 px-1.5 py-0.5 rounded bg-[#EAF0FF] text-[#4655F5] text-[9px] font-bold uppercase"
                            title="Status set by authorized HR/Admin correction"
                          >
                            HR
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{formatTime12(r.checkInTime)}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{formatTime12(r.checkOutTime)}</td>
                      <td
                        className="py-2.5 px-3 whitespace-nowrap font-semibold text-[#202844]"
                        title={breakdown}
                      >
                        {r.checkOutTime ? formatDuration(r.workDurationMinutes) : r.checkInTime ? 'Pending' : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-[#64718A] whitespace-nowrap">
                        {r.workArrangement}
                      </td>
                      <td className="py-2.5 px-4 text-[#64718A] truncate max-w-[220px]">
                        {r.remarks || '—'}
                        {r.correctionCount > 0 && (
                          <span className="ml-1 text-[10px] text-[#4655F5] font-semibold">
                            ({r.correctionCount} correction{r.correctionCount > 1 ? 's' : ''})
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Correction history */}
      {corrections.length > 0 && (
        <div className="crm-glass-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E6E9F5] flex items-center gap-2">
            <History className="w-4 h-4 text-[#4655F5]" />
            <h4 className="text-sm font-bold text-[#202844]">
              Correction History ({corrections.length})
            </h4>
          </div>
          <div className="divide-y divide-[#EEF1FA] text-xs">
            {corrections.map((c) => (
              <div key={c.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[#202844]">
                    {formatDate(c.attendanceDate)}:{' '}
                    <span className="text-[#DC526A] line-through">{c.previousStatus}</span>
                    {' → '}
                    <span className="text-[#0CA58A]">{c.newStatus}</span>
                    {(c.previousCheckIn !== c.newCheckIn || c.previousCheckOut !== c.newCheckOut) && (
                      <span className="ml-2 text-[11px] text-[#64718A] font-normal">
                        {formatTime12(c.previousCheckIn)}/{formatTime12(c.previousCheckOut)} →{' '}
                        {formatTime12(c.newCheckIn)}/{formatTime12(c.newCheckOut)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64718A] mt-0.5 italic">
                    Reason: "{c.correctionReason}"
                  </p>
                </div>
                <div className="text-[10px] text-[#7C879B] sm:text-right shrink-0">
                  By {c.correctedByName} ·{' '}
                  {new Date(c.createdAt).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'Asia/Kolkata',
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

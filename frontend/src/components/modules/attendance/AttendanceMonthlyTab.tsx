'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import {
  MonthlyRegisterResponse,
  fetchMonthlyAttendance,
} from '@/lib/attendanceApi';
import { TeamRecord } from '@/lib/teamsApi';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';

interface AttendanceMonthlyTabProps {
  teams: TeamRecord[];
  canEdit: boolean;
  onCellClick?: (employeeId: string, dateStr: string) => void;
}

const CODE_BADGE: Record<string, string> = {
  P: 'bg-[#E5F8F3] text-[#0CA58A]',
  A: 'bg-[#FFEAF0] text-[#DC526A]',
  L: 'bg-[#FFF4E0] text-[#D98218]',
  LV: 'bg-[#EAF0FF] text-[#4655F5]',
  HD: 'bg-[#F2EDFF] text-[#8556F6]',
  WO: 'bg-slate-100 text-slate-500',
  H: 'bg-indigo-50 text-indigo-600',
  NM: 'bg-slate-50 text-slate-400',
  '—': 'text-slate-300',
};

function currentIstMonth(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 7);
}

export function AttendanceMonthlyTab({
  teams,
  canEdit,
  onCellClick,
}: AttendanceMonthlyTabProps) {
  const [month, setMonth] = useState(currentIstMonth());
  const [department, setDepartment] = useState('');
  const [teamId, setTeamId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MonthlyRegisterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMonthly = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchMonthlyAttendance({
        month,
        department: department || undefined,
        teamId: teamId || undefined,
        search: search.trim() || undefined,
        page,
        limit: 15,
      });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load monthly attendance register.');
    } finally {
      setLoading(false);
    }
  }, [month, department, teamId, search, page]);

  useEffect(() => {
    loadMonthly();
  }, [loadMonthly]);

  const handleExport = async (format: ExportFormat) => {
    if (!data) return;
    const headers = [
      'Employee Code',
      'Full Name',
      'Department',
      'Present',
      'Absent',
      'Late',
      'Leave',
      'Not Marked',
      'Total Hours',
    ];
    const rows = data.items.map((item) => [
      item.employeeCode,
      item.fullName,
      item.department,
      item.totals.present,
      item.totals.absent,
      item.totals.late,
      item.totals.onLeave,
      item.totals.notMarked,
      `${Math.floor(item.totals.totalMinutes / 60)}h ${item.totals.totalMinutes % 60}m`,
    ]);
    await exportTabularData({
      format,
      filenamePrefix: `monthly-attendance-${month}`,
      title: `Monthly Attendance Register (${month})`,
      headers,
      rows,
    });
  };

  const daysArr = data ? Array.from({ length: data.daysInMonth }, (_, i) => i + 1) : [];

  return (
    <div className="space-y-4">
      <div className="crm-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#202844]">Monthly Attendance Register</h2>
          <p className="text-[11px] text-[#64718A]">
            P = Present, A = Absent, L = Late, LV = On Leave, NM = Not Marked, WO = Weekly Off, H = Holiday
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search employee..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-[#F8F9FF] text-xs w-44"
            />
          </div>

          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-xs font-medium text-[#202844]"
          />

          <select
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-xs text-[#202844]"
          >
            <option value="">Department: All</option>
            <option value="Development">Development</option>
            <option value="Sales & Business Development">Sales &amp; Business Development</option>
            <option value="Design">Design</option>
            <option value="Project Operations">Project Operations</option>
            <option value="Human Resources">Human Resources</option>
            <option value="Finance">Finance</option>
          </select>

          <select
            value={teamId}
            onChange={(e) => {
              setTeamId(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-xs text-[#202844]"
          >
            <option value="">Team: All</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <ExportDropdown onExport={handleExport} label="Export" />
        </div>
      </div>

      <div className="crm-glass-card rounded-2xl overflow-hidden">
        {error ? (
          <div className="p-8 text-center text-xs text-[#DC526A]">{error}</div>
        ) : loading && !data ? (
          <div className="p-8 text-center text-xs text-[#64718A]">
            Loading monthly attendance matrix...
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64718A]">
            No employees found for the selected filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[10px] font-semibold text-[#64718A]">
                    <th className="py-2.5 px-3 sticky left-0 bg-[#F8F9FF] z-10 min-w-[170px]">
                      Employee
                    </th>
                    {daysArr.map((d) => (
                      <th key={d} className="py-2.5 px-1 text-center min-w-[26px]">
                        {d}
                      </th>
                    ))}
                    <th className="py-2.5 px-2 text-center text-[#0CA58A]">P</th>
                    <th className="py-2.5 px-2 text-center text-[#DC526A]">A</th>
                    <th className="py-2.5 px-2 text-center text-[#D98218]">L</th>
                    <th className="py-2.5 px-2 text-center text-[#4655F5]">LV</th>
                    <th className="py-2.5 px-2 text-right">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1FA]">
                  {data.items.map((emp) => {
                    const hrs = Math.floor(emp.totals.totalMinutes / 60);
                    const mins = emp.totals.totalMinutes % 60;
                    return (
                      <tr key={emp.employeeId} className="hover:bg-[#F7F8FF]">
                        <td className="py-2 px-3 sticky left-0 bg-white z-10 border-r border-[#F1F3FA]">
                          <div className="font-semibold text-[#202844] truncate max-w-[160px]">
                            {emp.fullName}
                          </div>
                          <div className="text-[10px] text-[#7C879B] font-mono">
                            {emp.employeeCode}
                          </div>
                        </td>
                        {daysArr.map((d) => {
                          const cell = emp.days[d] || { status: 'Not Marked', code: 'NM' };
                          const dateStr = `${data.month}-${String(d).padStart(2, '0')}`;
                          const clickable = canEdit && cell.code !== '—';
                          return (
                            <td key={d} className="py-1.5 px-0.5 text-center">
                              <button
                                type="button"
                                disabled={!clickable}
                                onClick={() => clickable && onCellClick?.(emp.employeeId, dateStr)}
                                title={`${dateStr}: ${cell.status}`}
                                className={`w-6 h-6 rounded-md text-[10px] font-bold inline-flex items-center justify-center ${
                                  CODE_BADGE[cell.code] || CODE_BADGE.NM
                                } ${clickable ? 'hover:ring-1 hover:ring-[#4655F5] cursor-pointer' : 'cursor-default'}`}
                              >
                                {cell.code}
                              </button>
                            </td>
                          );
                        })}
                        <td className="py-2 px-2 text-center font-bold text-[#0CA58A]">
                          {emp.totals.present}
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-[#DC526A]">
                          {emp.totals.absent}
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-[#D98218]">
                          {emp.totals.late}
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-[#4655F5]">
                          {emp.totals.onLeave}
                        </td>
                        <td className="py-2 px-2 text-right font-semibold text-[#202844] whitespace-nowrap">
                          {hrs}h {mins}m
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-[#E6E9F5] flex items-center justify-between text-xs">
              <span className="text-[#64718A]">
                Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.totalCount} employees)
              </span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-[#E6E9F5] bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-[#E6E9F5] bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

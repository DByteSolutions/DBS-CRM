/**
 * Dream Byte Solutions — Monthly Attendance Register Matrix Component
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarOff,
  Coffee,
  AlertCircle,
  HelpCircle,
  ArrowRight,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { useTeam } from '@/context/TeamContext';
import { useHR } from '@/context/HRContext';
import {
  AttendanceRecord,
  AttendanceStatus,
  STATUS_TO_CODE,
} from '@/types/attendance';
import { getDaysInMonth, isWeeklyOffDate, getHolidayForDate } from '@/lib/attendanceDateUtils';
import { isEmployeeEligibleForDate } from '@/lib/attendanceSelectors';

interface MonthlyAttendanceRegisterProps {
  onSelectDayRecord?: (record: AttendanceRecord) => void;
  onViewEmployeeHistory?: (employeeId: string) => void;
}

export function MonthlyAttendanceRegister({
  onSelectDayRecord,
  onViewEmployeeHistory,
}: MonthlyAttendanceRegisterProps) {
  const {
    records,
    selectedMonth,
    setSelectedMonth,
    holidays,
    schedule,
    monthlySummaries,
  } = useAttendance();

  const { employees } = useTeam();
  const { hrRecords } = useHR();

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');

  // Month stepping (-1 / +1 month)
  const handleStepMonth = (step: number) => {
    const [yStr, mStr] = selectedMonth.split('-');
    let y = parseInt(yStr, 10);
    let m = parseInt(mStr, 10) + step;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    const newMonth = `${y}-${String(m).padStart(2, '0')}`;
    setSelectedMonth(newMonth);
  };

  const daysInMonth = useMemo(() => {
    return getDaysInMonth(selectedMonth);
  }, [selectedMonth]);

  const departments = useMemo(() => {
    const set = new Set(employees.map((e) => e.department));
    return ['All', ...Array.from(set)];
  }, [employees]);

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const matchesSearch =
        searchQuery.trim() === '' ||
        emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.id.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDept =
        departmentFilter === 'All' || emp.department === departmentFilter;

      return matchesSearch && matchesDept;
    });
  }, [employees, searchQuery, departmentFilter]);

  // Quick lookup map: `${empId}_${date}` -> record
  const recordsLookup = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    records.forEach((r) => {
      if (r.date.startsWith(selectedMonth)) {
        map.set(`${r.employeeId}_${r.date}`, r);
      }
    });
    return map;
  }, [records, selectedMonth]);

  return (
    <div className="space-y-4">
      {/* Filters and Month Picker Header */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Month Stepper */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 rounded-lg p-1">
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              className="p-1.5 hover:bg-white text-slate-600 rounded-md transition shadow-2xs"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="px-3 text-xs font-bold text-slate-900 min-w-[120px] text-center font-mono">
              {selectedMonth}
            </div>
            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              className="p-1.5 hover:bg-white text-slate-600 rounded-md transition shadow-2xs"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <span className="text-xs text-slate-500 font-medium hidden sm:inline">
            ({daysInMonth.length} calendar days)
          </span>
        </div>

        {/* Search & Dept */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search employee..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Code Legend */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="font-semibold text-slate-800 text-[11px] uppercase tracking-wider">
          Legend:
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              P
            </span>
            <span>Present</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-rose-100 text-rose-800 border border-rose-300">
              A
            </span>
            <span>Absent</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-amber-100 text-amber-900 border border-amber-300">
              HD
            </span>
            <span>Half Day</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-blue-100 text-blue-800 border border-blue-300">
              L
            </span>
            <span>Leave</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-slate-200 text-slate-700 border border-slate-300">
              WO
            </span>
            <span>Weekly Off</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-purple-100 text-purple-800 border border-purple-300">
              H
            </span>
            <span>Holiday</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-slate-100 text-slate-400 border border-slate-200">
              —
            </span>
            <span>Not Marked</span>
          </span>
        </div>
        <div className="text-[11px] text-slate-500">
          Click any day cell to inspect/correct entry
        </div>
      </div>

      {/* Monthly Matrix Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto max-h-[650px]">
          <table className="w-full text-left border-collapse min-w-[1200px]">
            <thead className="sticky top-0 z-10 bg-slate-100 shadow-2xs">
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-2.5 px-3 sticky left-0 z-20 bg-slate-100 w-[200px] border-r border-slate-200">
                  Employee
                </th>
                {daysInMonth.map((dateStr) => {
                  const dayNum = dateStr.slice(-2);
                  const isWO = isWeeklyOffDate(dateStr, schedule.weeklyOffDays);
                  const hol = getHolidayForDate(dateStr, holidays);

                  return (
                    <th
                      key={dateStr}
                      className={`py-2 px-1 text-center w-8 text-[10px] ${
                        hol
                          ? 'bg-purple-100/70 text-purple-900 font-bold'
                          : isWO
                          ? 'bg-slate-200/60 text-slate-500 font-normal'
                          : 'text-slate-700'
                      }`}
                      title={hol ? `Holiday: ${hol.name}` : isWO ? 'Weekly Off' : dateStr}
                    >
                      <div>{dayNum}</div>
                      <div className="text-[8px] font-normal opacity-75">
                        {new Date(dateStr + 'T12:00:00+05:30').toLocaleDateString('en-IN', {
                          weekday: 'narrow',
                        })}
                      </div>
                    </th>
                  );
                })}
                {/* Summary Metric Headers */}
                <th className="py-2.5 px-2 text-center text-[10px] bg-emerald-50 text-emerald-900 border-l border-slate-200 w-10">
                  P
                </th>
                <th className="py-2.5 px-2 text-center text-[10px] bg-rose-50 text-rose-900 w-10">
                  A
                </th>
                <th className="py-2.5 px-2 text-center text-[10px] bg-amber-50 text-amber-900 w-10">
                  HD
                </th>
                <th className="py-2.5 px-2 text-center text-[10px] bg-blue-50 text-blue-900 w-10">
                  L
                </th>
                <th className="py-2.5 px-2 text-center text-[10px] bg-slate-100 text-slate-800 w-10">
                  Sched
                </th>
                <th className="py-2.5 px-3 text-right text-[10px] bg-indigo-50 text-indigo-900 w-16">
                  Rate %
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredEmployees.map((emp) => {
                const summary = monthlySummaries.find((s) => s.employeeId === emp.id);
                const hr = hrRecords.find((h) => h.employeeId === emp.id);

                return (
                  <tr key={emp.id} className="hover:bg-slate-50/70 transition">
                    {/* Employee sticky cell */}
                    <td className="py-2 px-3 sticky left-0 z-10 bg-white hover:bg-slate-50 border-r border-slate-200">
                      <div
                        onClick={() => onViewEmployeeHistory?.(emp.id)}
                        className="cursor-pointer group"
                      >
                        <div className="font-semibold text-slate-900 group-hover:text-indigo-600 transition truncate text-xs">
                          {emp.fullName}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {emp.department} • {emp.id}
                        </div>
                      </div>
                    </td>

                    {/* Day Cells */}
                    {daysInMonth.map((dateStr) => {
                      const eligibility = isEmployeeEligibleForDate(emp, hr, dateStr);
                      if (!eligibility.eligible) {
                        return (
                          <td
                            key={dateStr}
                            className="py-1 px-0.5 text-center bg-slate-100/40 text-slate-300 text-[10px]"
                            title="Ineligible (prior to joining or post-relieving)"
                          >
                            ×
                          </td>
                        );
                      }

                      const key = `${emp.id}_${dateStr}`;
                      const rec = recordsLookup.get(key);
                      const isWO = isWeeklyOffDate(dateStr, schedule.weeklyOffDays);
                      const hol = getHolidayForDate(dateStr, holidays);

                      let status: AttendanceStatus = 'Not Marked';
                      if (rec) {
                        status = rec.status;
                      } else if (hol) {
                        status = 'Holiday';
                      } else if (isWO) {
                        status = 'Weekly Off';
                      }

                      const code = STATUS_TO_CODE[status] || '—';

                      const chipClasses = {
                        Present: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-emerald-300',
                        Absent: 'bg-rose-100 text-rose-800 hover:bg-rose-200 border-rose-300',
                        'Half Day': 'bg-amber-100 text-amber-900 hover:bg-amber-200 border-amber-300',
                        'On Leave': 'bg-blue-100 text-blue-800 hover:bg-blue-200 border-blue-300',
                        'Weekly Off': 'bg-slate-100 text-slate-500 border-slate-200',
                        Holiday: 'bg-purple-100 text-purple-800 border-purple-200',
                        'Not Marked': 'bg-slate-50 text-slate-300 hover:bg-slate-100 border-slate-200',
                      }[status];

                      return (
                        <td key={dateStr} className="p-0.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              if (rec && onSelectDayRecord) {
                                onSelectDayRecord(rec);
                              }
                            }}
                            disabled={!rec}
                            className={`w-6 h-6 rounded flex items-center justify-center font-bold text-[10px] mx-auto border transition ${chipClasses}`}
                            title={`${emp.fullName} on ${dateStr}: ${status}${
                              rec?.remarks ? ` (${rec.remarks})` : ''
                            }`}
                          >
                            {code}
                          </button>
                        </td>
                      );
                    })}

                    {/* Summary Metric Cells */}
                    <td className="py-2 px-2 text-center font-bold text-emerald-700 bg-emerald-50/40 border-l border-slate-200">
                      {summary?.presentDays || 0}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-rose-700 bg-rose-50/40">
                      {summary?.absentDays || 0}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-amber-700 bg-amber-50/40">
                      {summary?.halfDays || 0}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-blue-700 bg-blue-50/40">
                      {summary?.leaveDays || 0}
                    </td>
                    <td className="py-2 px-2 text-center font-medium text-slate-600 bg-slate-50">
                      {summary?.totalScheduledWorkingDays || 0}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-indigo-700 bg-indigo-50/40">
                      {summary?.attendanceRate || 0}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

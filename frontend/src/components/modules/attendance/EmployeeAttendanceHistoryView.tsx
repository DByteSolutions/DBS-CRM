/**
 * Dream Byte Solutions — Employee Attendance History & Profile View
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React, { useState, useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarOff,
  Percent,
  History,
  ChevronDown,
  Edit2,
  AlertCircle,
  Coffee,
  HelpCircle,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { useTeam } from '@/context/TeamContext';
import { useHR } from '@/context/HRContext';
import { AttendanceRecord, AttendanceStatus, STATUS_TO_CODE } from '@/types/attendance';
import {
  getDaysInMonth,
  isWeeklyOffDate,
  getHolidayForDate,
  formatDisplayDate,
  formatMinutesToHours,
} from '@/lib/attendanceDateUtils';

interface EmployeeAttendanceHistoryViewProps {
  initialEmployeeId?: string;
  onOpenCorrectionModal?: (record: AttendanceRecord) => void;
  hideEmployeeSelector?: boolean; // When embedded in HR Profile
}

export function EmployeeAttendanceHistoryView({
  initialEmployeeId,
  onOpenCorrectionModal,
  hideEmployeeSelector = false,
}: EmployeeAttendanceHistoryViewProps) {
  const {
    records,
    corrections,
    holidays,
    schedule,
    selectedMonth,
    setSelectedMonth,
    monthlySummaries,
    canCorrectAttendance,
  } = useAttendance();

  const { employees } = useTeam();
  const { hrRecords } = useHR();

  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    initialEmployeeId || employees[0]?.id || 'emp-aditya'
  );

  // Sync if prop changes
  React.useEffect(() => {
    if (initialEmployeeId) {
      setSelectedEmpId(initialEmployeeId);
    }
  }, [initialEmployeeId]);

  const employee = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || employees[0],
    [employees, selectedEmpId]
  );

  const hrRecord = useMemo(
    () => hrRecords.find((h) => h.employeeId === selectedEmpId),
    [hrRecords, selectedEmpId]
  );

  const daysInMonth = useMemo(() => {
    return getDaysInMonth(selectedMonth);
  }, [selectedMonth]);

  const empMonthSummary = useMemo(() => {
    return monthlySummaries.find(
      (s) => s.employeeId === selectedEmpId && s.month === selectedMonth
    );
  }, [monthlySummaries, selectedEmpId, selectedMonth]);

  // Employee's historical records for selected month
  const monthRecords = useMemo(() => {
    return records
      .filter((r) => r.employeeId === selectedEmpId && r.date.startsWith(selectedMonth))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [records, selectedEmpId, selectedMonth]);

  // Employee's recent corrections
  const empCorrections = useMemo(() => {
    return corrections.filter((c) => c.employeeId === selectedEmpId);
  }, [corrections, selectedEmpId]);

  if (!employee) return null;

  return (
    <div className="space-y-6">
      {/* Top Selector Card (if not hidden) */}
      {!hideEmployeeSelector && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 min-w-[260px]">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Select Employee Profile
            </label>
            <div className="relative">
              <select
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className="w-full appearance-none pl-3 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} — {emp.designation} ({emp.department})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-800 font-medium focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Employee Dossier Banner */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-800 text-white font-bold text-base flex items-center justify-center shadow-2xs shrink-0">
            {employee.fullName
              .split(' ')
              .map((n) => n[0])
              .join('')}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">{employee.fullName}</h3>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {employee.id}
              </span>
            </div>
            <div className="text-xs text-slate-500">
              {employee.designation} • <strong>{employee.department}</strong> • Joined:{' '}
              {employee.joinDate || hrRecord?.dateOfJoining || '2024-01-01'}
            </div>
          </div>
        </div>

        {/* Rate Badge */}
        <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2.5">
          <Percent className="w-5 h-5 text-indigo-600" />
          <div>
            <span className="text-[10px] uppercase font-bold text-indigo-900 block">
              Monthly Attendance Rate
            </span>
            <div className="text-lg font-extrabold text-indigo-700">
              {empMonthSummary?.attendanceRate || 0}%
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Metrics Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Scheduled Days
          </span>
          <div className="text-lg font-bold text-slate-900 mt-1">
            {empMonthSummary?.totalScheduledWorkingDays || 0}
          </div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider block">
            Present
          </span>
          <div className="text-lg font-bold text-emerald-700 mt-1">
            {empMonthSummary?.presentDays || 0}
          </div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider block">
            Absent
          </span>
          <div className="text-lg font-bold text-rose-700 mt-1">
            {empMonthSummary?.absentDays || 0}
          </div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider block">
            Half Day
          </span>
          <div className="text-lg font-bold text-amber-700 mt-1">
            {empMonthSummary?.halfDays || 0}
          </div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider block">
            On Leave
          </span>
          <div className="text-lg font-bold text-blue-700 mt-1">
            {empMonthSummary?.leaveDays || 0}
          </div>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Weekly Off / Hol
          </span>
          <div className="text-lg font-bold text-slate-700 mt-1">
            {(empMonthSummary?.weeklyOffDays || 0) + (empMonthSummary?.holidays || 0)}
          </div>
        </div>
      </div>

      {/* Monthly Calendar Mini-Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-indigo-600" />
            Monthly Attendance Calendar ({selectedMonth})
          </h4>
          <span className="text-[11px] text-slate-500">
            Click any day to correct entry
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 pt-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div
              key={d}
              className="text-center font-bold text-[11px] text-slate-500 uppercase pb-1"
            >
              {d}
            </div>
          ))}

          {daysInMonth.map((dateStr) => {
            const dateObj = new Date(dateStr + 'T12:00:00+05:30');
            const dayNum = dateObj.getDate();
            const rec = records.find(
              (r) => r.employeeId === selectedEmpId && r.date === dateStr
            );
            const isWO = isWeeklyOffDate(dateStr, schedule.weeklyOffDays);
            const hol = getHolidayForDate(dateStr, holidays);

            let status: AttendanceStatus = 'Not Marked';
            if (rec) status = rec.status;
            else if (hol) status = 'Holiday';
            else if (isWO) status = 'Weekly Off';

            const chipColor = {
              Present: 'bg-emerald-50 text-emerald-800 border-emerald-300',
              Absent: 'bg-rose-50 text-rose-800 border-rose-300',
              'Half Day': 'bg-amber-50 text-amber-900 border-amber-300',
              'On Leave': 'bg-blue-50 text-blue-800 border-blue-300',
              'Weekly Off': 'bg-slate-100 text-slate-500 border-slate-200',
              Holiday: 'bg-purple-50 text-purple-800 border-purple-200',
              'Not Marked': 'bg-slate-50 text-slate-400 border-slate-200',
            }[status];

            return (
              <div
                key={dateStr}
                onClick={() => {
                  if (rec && onOpenCorrectionModal && canCorrectAttendance) {
                    onOpenCorrectionModal(rec);
                  }
                }}
                className={`p-2 rounded-lg border text-center transition cursor-pointer hover:shadow-2xs ${chipColor}`}
              >
                <div className="text-xs font-bold">{dayNum}</div>
                <div className="text-[10px] font-semibold mt-0.5">
                  {STATUS_TO_CODE[status]}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chronological Table of Entries for this Month */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Attendance Log Entries ({monthRecords.length} Records in {selectedMonth})
          </h4>
          <span className="text-[11px] text-slate-500">Historical chronological register</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px] text-xs">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Punches</th>
                <th className="py-2.5 px-3">Work Duration</th>
                <th className="py-2.5 px-4">Remarks</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {monthRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No attendance records logged for this employee in {selectedMonth}.
                  </td>
                </tr>
              ) : (
                monthRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {formatDisplayDate(r.date)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                          r.status === 'Present'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'Absent'
                            ? 'bg-rose-100 text-rose-800'
                            : r.status === 'Half Day'
                            ? 'bg-amber-100 text-amber-900'
                            : r.status === 'On Leave'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                      {r.checkInTime && r.checkOutTime
                        ? `${r.checkInTime} - ${r.checkOutTime}`
                        : r.checkInTime
                        ? `${r.checkInTime} (In)`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                      {formatMinutesToHours(r.workDurationMinutes)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 truncate max-w-xs">
                      {r.remarks || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {canCorrectAttendance && (
                        <button
                          type="button"
                          onClick={() => onOpenCorrectionModal?.(r)}
                          className="p-1 text-slate-400 hover:text-indigo-600 transition"
                          title="Correct attendance record"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Corrections Audit Box */}
      {empCorrections.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            Audit Trail of Corrections ({empCorrections.length})
          </h4>
          <div className="divide-y divide-slate-100 text-xs">
            {empCorrections.map((c) => (
              <div key={c.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-800">
                    {formatDisplayDate(c.attendanceDate)}: Changed from{' '}
                    <span className="text-rose-700 line-through">{c.previousStatus}</span> to{' '}
                    <span className="text-emerald-700 font-bold">{c.newStatus}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 italic">
                    Reason: "{c.correctionReason}"
                  </p>
                </div>
                <div className="text-[10px] text-slate-500 sm:text-right shrink-0">
                  By {c.correctedBy} on {new Date(c.timestamp).toLocaleDateString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

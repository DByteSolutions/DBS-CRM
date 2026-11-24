/**
 * Dream Byte Solutions — Attendance Reports & Analytics View
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Building2,
  Users,
  Percent,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarOff,
  Info,
  Calendar,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { generateAttendanceCSV } from '@/lib/attendanceSelectors';

export function AttendanceReportsView() {
  const {
    monthlySummaries,
    departmentSummaries,
    selectedMonth,
    setSelectedMonth,
    selectedDate,
    records,
    canExportAttendance,
  } = useAttendance();

  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  // Trigger download helper
  const triggerCSVDownload = (csvText: string, filename: string) => {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setDownloadSuccess(`Downloaded ${filename}`);
    setTimeout(() => setDownloadSuccess(null), 3000);
  };

  const handleExportDaily = () => {
    const dailyRecords = records.filter((r) => r.date === selectedDate);
    const csv = generateAttendanceCSV('daily', { dailyRecords, dateOrMonth: selectedDate });
    triggerCSVDownload(csv, `attendance_daily_${selectedDate}.csv`);
  };

  const handleExportMonthly = () => {
    const csv = generateAttendanceCSV('monthly', {
      monthlySummaries,
      dateOrMonth: selectedMonth,
    });
    triggerCSVDownload(csv, `attendance_monthly_summary_${selectedMonth}.csv`);
  };

  const handleExportDepartment = () => {
    const csv = generateAttendanceCSV('department', {
      departmentSummaries,
      dateOrMonth: selectedMonth,
    });
    triggerCSVDownload(csv, `attendance_department_summary_${selectedMonth}.csv`);
  };

  return (
    <div className="space-y-6">
      {/* Download Alert */}
      {downloadSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{downloadSuccess}</span>
        </div>
      )}

      {/* Top Controls Banner */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            Attendance Reports & Organizational Analytics
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Cross-department attendance aggregates, absence rates, and authorized CSV downloads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 mr-2">
            <span className="text-xs font-semibold text-slate-600">Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-800 font-medium focus:outline-none"
            />
          </div>

          {canExportAttendance && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportMonthly}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-2xs transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Monthly Summary</span>
              </button>
              <button
                type="button"
                onClick={handleExportDepartment}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg shadow-2xs transition"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Export Dept Breakdown</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Documented Attendance Rate Formula Box */}
      <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 text-xs text-indigo-950 space-y-2">
        <div className="flex items-start gap-2 font-bold text-indigo-900">
          <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <span>Documented Attendance Rate Formulation:</span>
        </div>
        <p className="text-[11px] leading-relaxed text-indigo-900">
          Attendance Rate ={' '}
          <code className="bg-white/80 px-2 py-0.5 rounded font-mono font-bold text-indigo-800 border border-indigo-200">
            ((Present Days + 0.5 × Half Days) / Total Scheduled Working Days) × 100
          </code>
        </p>
        <ul className="list-disc list-inside text-[11px] text-indigo-800 space-y-0.5 pl-1">
          <li>
            <strong>Non-working days excluded:</strong> Holidays and Weekly Off days are strictly excluded
            from the scheduled denominator.
          </li>
          <li>
            <strong>Unmarked integrity:</strong> Days with 'Not Marked' status are unrecorded and not assumed
            absent.
          </li>
          <li>
            <strong>Disciplinary disclaimer:</strong> This metric represents physical presence accounting and is not
            an automatic evaluation of employee productivity or performance.
          </li>
        </ul>
      </div>

      {/* Department-Wise Breakdown Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-600" />
            Departmental Attendance Breakdown ({selectedMonth})
          </h4>
          <span className="text-[11px] text-slate-500 font-medium">Aggregated by operational squads</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[750px] text-xs">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-3 text-center">Staff Count</th>
                <th className="py-3 px-3 text-center text-emerald-700">Present (P)</th>
                <th className="py-3 px-3 text-center text-rose-700">Absent (A)</th>
                <th className="py-3 px-3 text-center text-amber-700">Half Day (HD)</th>
                <th className="py-3 px-3 text-center text-blue-700">Leave (L)</th>
                <th className="py-3 px-3 text-center text-slate-500">Not Marked</th>
                <th className="py-3 px-4 text-right">Avg Attendance Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {departmentSummaries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No departmental summaries available for {selectedMonth}.
                  </td>
                </tr>
              ) : (
                departmentSummaries.map((dept) => (
                  <tr key={dept.department} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 font-bold text-slate-900">{dept.department}</td>
                    <td className="py-3 px-3 text-center font-medium">{dept.employeeCount}</td>
                    <td className="py-3 px-3 text-center font-semibold text-emerald-700">
                      {dept.presentCount}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-rose-700">
                      {dept.absentCount}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-amber-700">
                      {dept.halfDayCount}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-blue-700">
                      {dept.leaveCount}
                    </td>
                    <td className="py-3 px-3 text-center text-slate-400 font-medium">
                      {dept.notMarkedCount}
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-indigo-700">
                      {dept.averageAttendanceRate}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee-Level Monthly Summary Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            Employee Roster Monthly Totals ({monthlySummaries.length} Staff)
          </h4>
          <span className="text-[11px] text-slate-500 font-medium">Monthly working days accounting</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px] text-xs">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-2 text-center text-slate-600">Sched</th>
                <th className="py-3 px-2 text-center text-emerald-700">P</th>
                <th className="py-3 px-2 text-center text-rose-700">A</th>
                <th className="py-3 px-2 text-center text-amber-700">HD</th>
                <th className="py-3 px-2 text-center text-blue-700">L</th>
                <th className="py-3 px-2 text-center text-slate-500">WO</th>
                <th className="py-3 px-2 text-center text-purple-700">H</th>
                <th className="py-3 px-2 text-center text-slate-400">—</th>
                <th className="py-3 px-4 text-right">Attendance Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {monthlySummaries.map((emp) => (
                <tr key={emp.employeeId} className="hover:bg-slate-50/70 transition">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-slate-900">{emp.employeeName}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{emp.employeeId}</div>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-600">{emp.department}</td>
                  <td className="py-2.5 px-2 text-center font-medium text-slate-700">
                    {emp.totalScheduledWorkingDays}
                  </td>
                  <td className="py-2.5 px-2 text-center font-bold text-emerald-700">
                    {emp.presentDays}
                  </td>
                  <td className="py-2.5 px-2 text-center font-bold text-rose-700">
                    {emp.absentDays}
                  </td>
                  <td className="py-2.5 px-2 text-center font-bold text-amber-700">
                    {emp.halfDays}
                  </td>
                  <td className="py-2.5 px-2 text-center font-bold text-blue-700">
                    {emp.leaveDays}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-500">
                    {emp.weeklyOffDays}
                  </td>
                  <td className="py-2.5 px-2 text-center text-purple-700">
                    {emp.holidays}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-400">
                    {emp.notMarkedDays}
                  </td>
                  <td className="py-2.5 px-4 text-right font-extrabold text-indigo-700">
                    {emp.attendanceRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

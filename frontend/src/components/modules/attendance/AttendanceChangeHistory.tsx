/**
 * Dream Byte Solutions — Attendance Change History & Corrections Audit Trail
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React, { useState, useMemo } from 'react';
import {
  History,
  Search,
  Filter,
  ArrowRight,
  Clock,
  User,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { formatDisplayDate } from '@/lib/attendanceDateUtils';

export function AttendanceChangeHistory() {
  const { corrections } = useAttendance();

  const [searchQuery, setSearchQuery] = useState('');

  const filteredCorrections = useMemo(() => {
    return corrections.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        item.employeeName.toLowerCase().includes(q) ||
        item.employeeId.toLowerCase().includes(q) ||
        item.correctedBy.toLowerCase().includes(q) ||
        item.correctionReason.toLowerCase().includes(q) ||
        item.attendanceDate.includes(q)
      );
    });
  }, [corrections, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Search Header */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search corrections by employee, supervisor, or reason..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
          />
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Total Recorded Corrections: <strong className="text-slate-800">{corrections.length}</strong>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            Append-Only Corrections Audit Trail ({filteredCorrections.length} Events)
          </h4>
          <span className="text-[11px] text-slate-500 font-medium">
            Strict HR accountability and audit integrity
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px] text-xs">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-3 px-4 w-[160px]">Timestamp (IST)</th>
                <th className="py-3 px-4 w-[200px]">Employee</th>
                <th className="py-3 px-3 w-[120px]">Target Date</th>
                <th className="py-3 px-3 w-[180px]">Status Transition</th>
                <th className="py-3 px-4">Correction Reason</th>
                <th className="py-3 px-4 w-[180px]">Corrected By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredCorrections.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No attendance correction events recorded matching the criteria.
                  </td>
                </tr>
              ) : (
                filteredCorrections.map((item) => {
                  const dateObj = new Date(item.timestamp);
                  const formattedTime = dateObj.toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const formattedDate = dateObj.toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  });

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{formattedDate}</div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                          {formattedTime}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900">{item.employeeName}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{item.employeeId}</div>
                      </td>

                      <td className="py-3 px-3 align-top font-medium text-slate-800 whitespace-nowrap">
                        {formatDisplayDate(item.attendanceDate)}
                      </td>

                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-rose-700 line-through text-[11px]">
                            {item.previousStatus}
                          </span>
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px]">
                            {item.newStatus}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top">
                        <p className="text-slate-800 italic leading-relaxed">
                          "{item.correctionReason}"
                        </p>
                      </td>

                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900">{item.correctedBy}</div>
                        <div className="text-[10px] text-slate-500">Authorized HR Officer</div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

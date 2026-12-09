'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Calendar, CheckCircle2, AlertCircle } from 'lucide-react';
import { MyAttendanceResponse, fetchMyAttendance } from '@/lib/attendanceApi';

export function MyAttendanceTab() {
  const [month, setMonth] = useState(
    new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 7)
  );
  const [data, setData] = useState<MyAttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetchMyAttendance(month);
        if (active) setData(res);
      } catch (err: any) {
        if (active) setError(err?.message || 'Unable to load your attendance.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [month]);

  if (loading && !data) {
    return (
      <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#64718A]">
        Loading your personal attendance...
      </div>
    );
  }

  if (error) {
    return (
      <div className="crm-glass-card rounded-2xl p-6 text-center text-xs text-[#DC526A]">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const totalHrs = Math.floor(data.summary.totalMinutes / 60);
  const totalMins = data.summary.totalMinutes % 60;

  return (
    <div className="space-y-4">
      {/* Today & Schedule Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-[11px] font-medium text-[#64718A]">Today&apos;s Status ({data.today})</div>
          <div className="text-lg font-bold text-[#202844] mt-1">
            {data.todayRecord?.status || 'Not Marked'}
          </div>
          <div className="text-[11px] text-[#7C879B] mt-0.5">
            {data.todayRecord?.workArrangement || '—'}
          </div>
        </div>

        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-[11px] font-medium text-[#64718A]">Assigned Shift</div>
          <div className="text-lg font-bold text-[#4655F5] mt-1">
            {data.schedule.shiftName}
          </div>
          <div className="text-[11px] text-[#7C879B] mt-0.5">
            {data.schedule.workdayStart} – {data.schedule.workdayEnd} (Grace {data.schedule.lateGraceMinutes}m)
          </div>
        </div>

        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-[11px] font-medium text-[#64718A]">Today&apos;s Check-In / Out</div>
          <div className="text-sm font-bold text-[#202844] mt-1.5 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0CA58A]" />
            <span>
              {data.todayRecord?.checkInTime || '—'} → {data.todayRecord?.checkOutTime || '—'}
            </span>
          </div>
        </div>

        <div className="crm-glass-card rounded-2xl p-4">
          <div className="text-[11px] font-medium text-[#64718A]">Month Summary ({month})</div>
          <div className="text-sm font-bold text-[#202844] mt-1.5">
            {data.summary.present}P • {data.summary.late}L • {data.summary.absent}A • {totalHrs}h {totalMins}m
          </div>
        </div>
      </div>

      {/* Personal History */}
      <div className="crm-glass-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E6E9F5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#4655F5]" />
            <h2 className="text-sm font-bold text-[#202844]">My Attendance History</h2>
          </div>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-xs font-medium"
          />
        </div>

        {data.history.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64718A]">
            No attendance records recorded for {month}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Check In</th>
                  <th className="py-2.5 px-4">Check Out</th>
                  <th className="py-2.5 px-4">Working Hours</th>
                  <th className="py-2.5 px-4">Arrangement</th>
                  <th className="py-2.5 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1FA]">
                {data.history.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F7F8FF]">
                    <td className="py-2.5 px-4 font-semibold text-[#202844]">{row.attendanceDate}</td>
                    <td className="py-2.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">{row.checkInTime || '—'}</td>
                    <td className="py-2.5 px-4">{row.checkOutTime || '—'}</td>
                    <td
                      className="py-2.5 px-4"
                      title={
                        row.elapsedMinutes != null
                          ? `Elapsed ${Math.floor(row.elapsedMinutes / 60)}h ${row.elapsedMinutes % 60}m`
                          : undefined
                      }
                    >
                      {row.workDurationMinutes !== null
                        ? `${Math.floor(row.workDurationMinutes / 60)}h ${row.workDurationMinutes % 60}m`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-[#64718A]">{row.workArrangement}</td>
                    <td className="py-2.5 px-4 text-[#64718A]">{row.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data.corrections.length > 0 && (
        <div className="crm-glass-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#202844]">
            <AlertCircle className="w-4 h-4 text-[#4655F5]" />
            <span>My Recent Attendance Corrections</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {data.corrections.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between py-1.5 border-b border-[#F1F3FA] last:border-b-0"
              >
                <span>
                  <strong>{c.attendanceDate}</strong>: {c.previousStatus} → {c.newStatus}
                </span>
                <span className="text-[#64718A]">{c.correctionReason}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

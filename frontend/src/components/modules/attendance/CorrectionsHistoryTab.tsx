'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import {
  AttendanceCorrectionItem,
  fetchAttendanceCorrections,
} from '@/lib/attendanceApi';

export function CorrectionsHistoryTab({
  employeeId,
  employeeName,
  onClearEmployeeFilter,
}: {
  employeeId?: string | null;
  employeeName?: string | null;
  onClearEmployeeFilter?: () => void;
} = {}) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AttendanceCorrectionItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCorrections = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchAttendanceCorrections({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        employeeId: employeeId || undefined,
        page,
        limit: 15,
      });
      setItems(res.items || []);
      setTotalPages(Math.max(1, res.pagination?.totalPages ?? 1));
      setTotalCount(res.pagination?.totalCount ?? res.items.length);
    } catch (err: any) {
      setError(err?.message || 'Unable to load attendance corrections.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, employeeId, page]);

  useEffect(() => {
    loadCorrections();
  }, [loadCorrections]);

  return (
    <div className="space-y-4">
      <div className="crm-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#202844]">Attendance Corrections &amp; Audit History</h2>
          <p className="text-[11px] text-[#64718A]">
            Immutable audit log of attendance corrections, before/after values, actors, and reasons.
          </p>
          {employeeId && employeeName && (
            <span className="inline-flex items-center gap-1.5 mt-1.5 px-2 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[11px] font-semibold">
              Filtered: {employeeName}
              {onClearEmployeeFilter && (
                <button
                  type="button"
                  onClick={onClearEmployeeFilter}
                  className="hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[#E6E9F5] bg-white"
          />
          <span className="text-[#7C879B]">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[#E6E9F5] bg-white"
          />
        </div>
      </div>

      <div className="crm-glass-card rounded-2xl overflow-hidden">
        {error ? (
          <div className="p-8 text-center text-xs text-[#DC526A]">{error}</div>
        ) : loading && items.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64718A]">
            Loading correction audit history...
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64718A]">
            No attendance corrections found.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Change</th>
                    <th className="py-3 px-4">Times (Before → After)</th>
                    <th className="py-3 px-4">Updated By</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Updated At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1FA]">
                  {items.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F7F8FF]">
                      <td className="py-3 px-4 font-medium text-[#202844] whitespace-nowrap">
                        {c.attendanceDate}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-[#202844]">{c.employeeName}</span>{' '}
                        <span className="text-[11px] text-[#7C879B] font-mono">
                          ({c.employeeCode})
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-[#FFEAF0] text-[#DC526A] text-[11px] font-semibold">
                            {c.previousStatus}
                          </span>
                          <ArrowRight className="w-3 h-3 text-[#7C879B]" />
                          <span className="px-2 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                            {c.newStatus}
                          </span>
                        </span>
                        {c.previousWorkArrangement &&
                          c.newWorkArrangement &&
                          c.previousWorkArrangement !== c.newWorkArrangement && (
                            <span className="block mt-1 text-[10px] text-[#7C879B]">
                              {c.previousWorkArrangement} → {c.newWorkArrangement}
                            </span>
                          )}
                      </td>
                      <td className="py-3 px-4 text-[#64718A] whitespace-nowrap">
                        {c.previousCheckIn || '—'} / {c.previousCheckOut || '—'} →{' '}
                        {c.newCheckIn || '—'} / {c.newCheckOut || '—'}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#202844]">{c.correctedByName}</td>
                      <td className="py-3 px-4 text-[#64718A] max-w-xs truncate">
                        {c.correctionReason}
                      </td>
                      <td className="py-3 px-4 text-[#7C879B] whitespace-nowrap">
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

            <div className="px-4 py-3 border-t border-[#E6E9F5] flex items-center justify-between text-xs">
              <span className="text-[#64718A]">
                Page {page} of {totalPages} ({totalCount} corrections)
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
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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

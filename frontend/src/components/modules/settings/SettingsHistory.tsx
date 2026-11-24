/**
 * Dream Byte Solutions — Settings Change History Audit Trail
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React from 'react';
import { useSettings } from '@/context/SettingsContext';
import { History, Shield, CheckCircle2 } from 'lucide-react';

export const SettingsHistory: React.FC = () => {
  const { activityHistory } = useSettings();

  return (
    <div className="space-y-6">
      {/* Category Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <History className="h-5 w-5 text-indigo-600" />
              Settings Change History & Audit Trail
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Append-only chronological record of all company profile, branding, shift schedules, and financial preset modifications.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 border border-slate-200 self-end sm:self-center">
            <Shield className="h-3.5 w-3.5 text-indigo-600" />
            {activityHistory.length} Events Recorded
          </span>
        </div>
      </div>

      {/* History Table Card */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 bg-slate-50/50 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Audit Activity Log
          </span>
          <span className="text-[11px] text-slate-500">
            Timezone: <strong className="text-slate-800">Asia/Kolkata (IST)</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-600">
                <th className="py-2.5 px-4">Timestamp (IST)</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Parameter Changed</th>
                <th className="py-2.5 px-4">Previous Value</th>
                <th className="py-2.5 px-4">New Value</th>
                <th className="py-2.5 px-4">Changed By</th>
                <th className="py-2.5 px-4">Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activityHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No settings modifications recorded in this session.
                  </td>
                </tr>
              ) : (
                activityHistory.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50/50 transition">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {evt.timestamp}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-200/80 whitespace-nowrap">
                        {evt.categoryLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {evt.fieldName}
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-[140px] truncate" title={evt.previousValue}>
                      {evt.previousValue}
                    </td>
                    <td className="py-3 px-4 font-medium text-emerald-700 max-w-[140px] truncate" title={evt.newValue}>
                      {evt.newValue}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap font-medium">
                      {evt.changedBy}
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-[200px] truncate" title={evt.reason}>
                      {evt.reason || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Audit Compliance Footer */}
        <div className="border-t border-slate-100 bg-slate-50/50 p-4 text-xs text-slate-500 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-slate-400 shrink-0" />
          <span>
            Settings change history maintains an immutable in-memory ledger across all configuration domains during the active session.
          </span>
        </div>
      </div>
    </div>
  );
};

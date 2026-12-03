'use client';

import React from 'react';
import { FileUp, Activity } from 'lucide-react';
import { CandidateActivityItem, ResumeImportBatchItem } from '@/lib/candidatesApi';

export function ImportsActivityTab({
  batches,
  activities,
}: {
  batches: ResumeImportBatchItem[];
  activities: CandidateActivityItem[];
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 crm-glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E6E9F5] flex items-center gap-2">
          <FileUp className="w-4 h-4 text-[#4655F5]" />
          <h2 className="text-sm font-bold text-[#202844]">Resume Import Batches</h2>
        </div>

        {batches.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64718A]">
            No bulk resume imports recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                  <th className="py-2.5 px-4">Batch</th>
                  <th className="py-2.5 px-4">Imported By</th>
                  <th className="py-2.5 px-4">Files</th>
                  <th className="py-2.5 px-4">Results</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1FA]">
                {batches.map((b) => (
                  <tr key={b._id} className="hover:bg-[#F7F8FF]">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#202844]">
                      {b.batchCode}
                    </td>
                    <td className="py-2.5 px-4 text-[#64718A]">{b.importedByName}</td>
                    <td className="py-2.5 px-4 font-semibold">{b.totalFiles}</td>
                    <td className="py-2.5 px-4 text-[11px] text-[#64718A]">
                      {b.importedCount} imported • {b.duplicateCount} dup • {b.reviewCount} review
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[10px] font-semibold">
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="lg:col-span-5 crm-glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E6E9F5] flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#0CA58A]" />
          <h2 className="text-sm font-bold text-[#202844]">Recent Sourcing Activity</h2>
        </div>

        {activities.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64718A]">No activity recorded yet.</div>
        ) : (
          <div className="divide-y divide-[#EEF1FA] max-h-96 overflow-y-auto">
            {activities.map((a) => (
              <div key={a.id} className="px-4 py-3 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#202844]">
                    {a.candidateName}{' '}
                    <span className="text-[10px] font-mono text-[#7C879B]">
                      ({a.candidateCode})
                    </span>
                  </span>
                  <span className="text-[10px] text-[#7C879B]">
                    {new Date(a.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      timeZone: 'Asia/Kolkata',
                    })}
                  </span>
                </div>
                <p className="text-[11px] text-[#64718A]">{a.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

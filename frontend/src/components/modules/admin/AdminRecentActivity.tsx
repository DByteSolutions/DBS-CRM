'use client';

import React from 'react';
import Link from 'next/link';
import { Activity, ArrowRight } from 'lucide-react';
import { AdminActivityItem } from '@/types/admin';

interface AdminRecentActivityProps {
  activities: AdminActivityItem[];
}

export const AdminRecentActivity: React.FC<AdminRecentActivityProps> = ({ activities }) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-purple-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Recent CRM Activity</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live operational event feed across business departments
            </p>
          </div>
        </div>

        <span className="text-[11px] font-medium text-slate-400">
          Operational Log (In-Memory)
        </span>
      </div>

      <div className="divide-y divide-slate-100 p-2 sm:p-3">
        {activities.map((act) => (
          <div
            key={act.id}
            className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50/80 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-600 uppercase">
                {act.module.charAt(0)}
              </span>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {act.targetName}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-medium text-slate-600">
                    {act.module}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {act.action} · by <span className="font-medium text-slate-700">{act.actorName}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-shrink-0 ml-4">
              <span className="text-[10px] text-slate-400 hidden sm:inline">{act.timestamp}</span>
              <Link
                href={act.href}
                className="text-slate-400 hover:text-indigo-600 transition p-1"
                title="View Record"
              >
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

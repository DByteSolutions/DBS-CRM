'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, BarChart3, Calendar } from 'lucide-react';
import { getNowInIST } from '@/lib/reportDateUtils';

export const AdminDashboardHeader: React.FC = () => {
  const nowIST = getNowInIST();
  const dateStr = nowIST.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="flex flex-col gap-4 border-b border-slate-200 bg-white p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
      {/* Title & Description */}
      <div>
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-100 text-purple-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Super Admin Dashboard
          </h1>
          <span className="rounded-full bg-purple-50 border border-purple-200/80 px-2.5 py-0.5 text-xs font-semibold text-purple-700">
            Super Admin Governance
          </span>
        </div>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          Monitor company operations, review priorities and manage administrative activities.
        </p>
      </div>

      {/* Date & Actions */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        {/* Date pill */}
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700 shadow-2xs font-medium">
          <Calendar className="h-3.5 w-3.5 text-slate-500" />
          <span>{dateStr} (IST)</span>
        </div>

        {/* Link to Reports */}
        <Link
          href="/reports"
          className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 transition hover:bg-indigo-100 shadow-2xs"
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Open Full Reports →</span>
        </Link>
      </div>
    </div>
  );
};

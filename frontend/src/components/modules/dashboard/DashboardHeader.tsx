'use client';

import React, { useMemo } from 'react';
import { Sparkles, Calendar, ShieldCheck } from 'lucide-react';
import { DashboardPeriod } from '@/mocks/dashboard';
import { UserRole } from '@dream-byte/shared';

export interface DashboardHeaderProps {
  userName: string;
  role: UserRole;
  summaryGreeting: string;
  selectedPeriod: DashboardPeriod;
  onPeriodChange: (period: DashboardPeriod) => void;
}

export function DashboardHeader({
  userName,
  role,
  summaryGreeting,
  selectedPeriod,
  onPeriodChange,
}: DashboardHeaderProps) {
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const formattedDate = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date());
  }, []);

  const periods: Array<{ id: DashboardPeriod; label: string }> = [
    { id: 'today', label: 'Today' },
    { id: 'this_week', label: 'This Week' },
    { id: 'this_month', label: 'This Month' },
    { id: 'this_quarter', label: 'This Quarter' },
  ];

  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-5 sm:p-6 bg-white rounded-2xl border border-surface-border shadow-sm">
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="flex items-center gap-1 font-medium">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            {formattedDate}
          </span>
          <span className="text-slate-300">•</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
            <ShieldCheck className="w-3 h-3 text-indigo-600" />
            {role.replace('_', ' ')} View
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-navy-900">
          {greeting}, {userName}!
        </h1>

        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
          {summaryGreeting}
        </p>
      </div>

      {/* Period Filter Tabs */}
      <div className="flex items-center bg-slate-100 p-1 rounded-xl self-start lg:self-center flex-shrink-0">
        {periods.map((p) => {
          const isSelected = selectedPeriod === p.id;
          return (
            <button
              key={p.id}
              onClick={() => onPeriodChange(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                isSelected
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

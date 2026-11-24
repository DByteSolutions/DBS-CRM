'use client';

import React from 'react';
import { Download, RefreshCw, Calendar as CalendarIcon } from 'lucide-react';
import { ReportPeriod, REPORT_PERIODS, DateRange } from '@/types/reports';

interface ReportsHeaderProps {
  selectedPeriod: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  customStartDate?: string;
  customEndDate?: string;
  onCustomDateChange?: (start: string, end: string) => void;
  dateRange: DateRange;
  onExport: () => void;
  onReset: () => void;
}

export const ReportsHeader: React.FC<ReportsHeaderProps> = ({
  selectedPeriod,
  onPeriodChange,
  customStartDate,
  customEndDate,
  onCustomDateChange,
  dateRange,
  onExport,
  onReset,
}) => {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-200 bg-white p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
      {/* Title & Description */}
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Reports & Analytics
          </h1>
          <span className="rounded-full bg-indigo-50 border border-indigo-200/80 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
            IST (Asia/Kolkata)
          </span>
        </div>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          Understand business performance, track progress and make informed decisions.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Period Selector */}
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 shadow-2xs">
          <CalendarIcon className="h-4 w-4 text-slate-500" />
          <select
            value={selectedPeriod}
            onChange={(e) => onPeriodChange(e.target.value as ReportPeriod)}
            className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
          >
            {REPORT_PERIODS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {/* Custom Date Pickers */}
        {selectedPeriod === 'custom' && onCustomDateChange && (
          <div className="flex items-center gap-1.5 text-xs">
            <input
              type="date"
              value={customStartDate || dateRange.startDate}
              onChange={(e) =>
                onCustomDateChange(e.target.value, customEndDate || dateRange.endDate)
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={customEndDate || dateRange.endDate}
              onChange={(e) =>
                onCustomDateChange(customStartDate || dateRange.startDate, e.target.value)
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        )}

        {/* Reset Filters */}
        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          title="Reset to This Month"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        {/* Export CSV Button */}
        <button
          type="button"
          onClick={onExport}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          title="Export currently filtered report to CSV"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      </div>
    </div>
  );
};

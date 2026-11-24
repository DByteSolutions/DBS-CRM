'use client';

import React, { useState } from 'react';
import { Search, Filter, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { LeadFilterState, LeadStatus, LeadPriority, FollowUpStatus, LEAD_STATUSES, LEAD_PRIORITIES } from '@/types/leads';
import { SALES_TEAM_MEMBERS, LEAD_SOURCES } from '@/mocks/leadsDataConstants';
import { Button } from '@/components/ui/Button';

interface LeadFiltersProps {
  filterState: LeadFilterState;
  onChange: (updates: Partial<LeadFilterState>) => void;
  onReset: () => void;
  isFiltered: boolean;
  totalFilteredCount: number;
  totalCount: number;
}

export function LeadFilters({
  filterState,
  onChange,
  onReset,
  isFiltered,
  totalFilteredCount,
  totalCount,
}: LeadFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="bg-white p-4 rounded-xl border border-surface-border shadow-xs space-y-3.5">
      {/* Top Search & Primary Status Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Instant Search Bar */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={filterState.searchQuery}
            onChange={(e) => onChange({ searchQuery: e.target.value })}
            placeholder="Search by lead, company, phone, email, or rep..."
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-navy-900 placeholder:text-slate-400"
          />
        </div>

        {/* Quick Actions (Advanced toggle + Reset) */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="gap-1.5 text-xs font-semibold"
          >
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span>Filters</span>
            {showAdvanced ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </Button>

          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="gap-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </Button>
          )}

          <div className="text-xs text-slate-400 ml-1">
            Showing <strong className="text-navy-900">{totalFilteredCount}</strong> of {totalCount}
          </div>
        </div>
      </div>

      {/* Quick Status Pill Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
          Status:
        </span>
        <button
          type="button"
          onClick={() => onChange({ status: 'All' })}
          className={`px-3 py-1 rounded-full font-semibold transition-all whitespace-nowrap ${
            filterState.status === 'All'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          All
        </button>
        {LEAD_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => onChange({ status: st })}
            className={`px-2.5 py-1 rounded-full font-semibold transition-all whitespace-nowrap ${
              filterState.status === st
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Collapsible Advanced Filters Section */}
      {showAdvanced && (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Priority Filter */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-600">Priority Level</label>
            <select
              value={filterState.priority}
              onChange={(e) => onChange({ priority: e.target.value as LeadPriority | 'All' })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Priorities</option>
              {LEAD_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* Assigned Sales Rep */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-600">Assigned Sales Rep</label>
            <select
              value={filterState.assignedEmployeeId}
              onChange={(e) => onChange({ assignedEmployeeId: e.target.value })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Team Members</option>
              {SALES_TEAM_MEMBERS.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.role.split(' ')[0]})</option>
              ))}
            </select>
          </div>

          {/* Lead Source */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-600">Lead Source</label>
            <select
              value={filterState.source}
              onChange={(e) => onChange({ source: e.target.value })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Inbound / Outbound Sources</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Follow-up Timing */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-600">Follow-up Schedule</label>
            <select
              value={filterState.followUpStatus}
              onChange={(e) => onChange({ followUpStatus: e.target.value as FollowUpStatus | 'All' })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Schedules</option>
              <option value="Due Today">Due Today</option>
              <option value="Overdue">Overdue Follow-ups</option>
              <option value="Upcoming">Upcoming Touchpoints</option>
              <option value="Completed">Completed History</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
}

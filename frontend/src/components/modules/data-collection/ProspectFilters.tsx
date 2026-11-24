'use client';

import React, { useState } from 'react';
import { Search, Filter, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import {
  ProspectFilterState,
  ProspectStatus,
  ProspectIndustry,
  PROSPECT_STATUSES,
  PROSPECT_INDUSTRIES,
} from '@/types/prospects';
import { SALES_TEAM_MEMBERS, LEAD_SOURCES } from '@/mocks/leadsDataConstants';
import { Button } from '@/components/ui/Button';

interface ProspectFiltersProps {
  filterState: ProspectFilterState;
  onChange: (updates: Partial<ProspectFilterState>) => void;
  onReset: () => void;
  isFiltered: boolean;
  totalFilteredCount: number;
  totalCount: number;
}

export function ProspectFilters({
  filterState,
  onChange,
  onReset,
  isFiltered,
  totalFilteredCount,
  totalCount,
}: ProspectFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="bg-white p-4 rounded-xl border border-surface-border shadow-xs space-y-3.5">
      {/* Top Search & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Instant Search Bar */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={filterState.searchQuery}
            onChange={(e) => onChange({ searchQuery: e.target.value })}
            placeholder="Search company, contact, phone, email, website domain, or rep..."
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-navy-900 placeholder:text-slate-400"
          />
        </div>

        {/* Action Buttons */}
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

      {/* Verification Status Pill Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
          Status:
        </span>
        <button
          type="button"
          onClick={() => onChange({ verificationStatus: 'All' })}
          className={`px-3 py-1 rounded-full font-semibold transition-all whitespace-nowrap ${
            filterState.verificationStatus === 'All'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          All
        </button>
        {PROSPECT_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => onChange({ verificationStatus: st })}
            className={`px-2.5 py-1 rounded-full font-semibold transition-all whitespace-nowrap ${
              filterState.verificationStatus === st
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Collapsible Advanced Filters */}
      {showAdvanced && (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Industry Vertical */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-600">Industry Vertical</label>
            <select
              value={filterState.industry}
              onChange={(e) => onChange({ industry: e.target.value as ProspectIndustry | 'All' })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Industry Sectors</option>
              {PROSPECT_INDUSTRIES.map((ind) => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>
          </div>

          {/* Lead Source */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-600">Data Source</label>
            <select
              value={filterState.source}
              onChange={(e) => onChange({ source: e.target.value })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Sources</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
              <option value="CSV Bulk Import">CSV Bulk Import</option>
            </select>
          </div>

          {/* Assigned Staff */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-600">Assigned Employee</label>
            <select
              value={filterState.assignedEmployeeId}
              onChange={(e) => onChange({ assignedEmployeeId: e.target.value })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Staff</option>
              {SALES_TEAM_MEMBERS.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.role.split(' ')[0]})</option>
              ))}
            </select>
          </div>

          {/* Conversion Status */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-600">Conversion Pipeline Status</label>
            <select
              value={filterState.conversionFilter}
              onChange={(e) => onChange({ conversionFilter: e.target.value as any })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Records</option>
              <option value="Converted">Promoted into Leads</option>
              <option value="Unconverted">Unconverted Staging Pool</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
}

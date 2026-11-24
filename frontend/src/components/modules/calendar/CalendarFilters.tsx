'use client';

import React from 'react';
import {
  Search,
  Filter,
  X,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CalendarFilterState,
  CalendarEventType,
  RelatedCRMModule,
  CALENDAR_EVENT_TYPES,
} from '@/types/calendar';
import { Employee, Team } from '@/types/team';

interface CalendarFiltersProps {
  filterState: CalendarFilterState;
  onFilterChange: (updates: Partial<CalendarFilterState>) => void;
  onResetFilters: () => void;
  employees: Employee[];
  teams: Team[];
}

export function CalendarFilters({
  filterState,
  onFilterChange,
  onResetFilters,
  employees,
  teams,
}: CalendarFiltersProps) {
  const hasActiveFilters =
    filterState.searchQuery !== '' ||
    filterState.selectedEventType !== 'All' ||
    filterState.selectedEmployeeId !== 'All' ||
    filterState.selectedTeamId !== 'All' ||
    filterState.selectedModule !== 'All';

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-3 sm:p-3.5 shadow-xs space-y-2.5">
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterState.searchQuery}
            onChange={(e) => onFilterChange({ searchQuery: e.target.value })}
            placeholder="Search events by title, attendee, location, or related record..."
            className="w-full pl-9 pr-9 py-1.5 text-xs sm:text-sm bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-lg text-navy-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
          {filterState.searchQuery && (
            <button
              type="button"
              onClick={() => onFilterChange({ searchQuery: '' })}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              title="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Quick Selectors */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Event Type Filter */}
          <select
            value={filterState.selectedEventType}
            onChange={(e) => onFilterChange({ selectedEventType: e.target.value as any })}
            className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="All">All Event Types</option>
            {CALENDAR_EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {/* Employee Filter */}
          <select
            value={filterState.selectedEmployeeId}
            onChange={(e) => onFilterChange({ selectedEmployeeId: e.target.value })}
            className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="All">All Staff</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName}
              </option>
            ))}
          </select>

          {/* Related Module Filter */}
          <select
            value={filterState.selectedModule}
            onChange={(e) => onFilterChange({ selectedModule: e.target.value as any })}
            className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="All">All Linked Modules</option>
            <option value="Lead">Leads</option>
            <option value="Deal">Deals</option>
            <option value="Client">Clients</option>
            <option value="Task">Tasks</option>
            <option value="Project">Projects</option>
          </select>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors border border-transparent"
              title="Reset all filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

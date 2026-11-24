'use client';

import React, { useState } from 'react';
import {
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Building2,
  Users,
  Briefcase,
  AlertTriangle,
  FolderGit2,
} from 'lucide-react';
import {
  ClientFilterState,
  ClientStatus,
  CLIENT_STATUSES,
  CLIENT_SERVICE_CATEGORIES,
} from '@/types/clients';
import { SALES_TEAM_MEMBERS } from '@/mocks/leadsDataConstants';

interface ClientFiltersProps {
  filterState: ClientFilterState;
  onFilterChange: <K extends keyof ClientFilterState>(key: K, value: ClientFilterState[K]) => void;
  onResetFilters: () => void;
  totalFilteredCount: number;
  totalAllCount: number;
}

export function ClientFilters({
  filterState,
  onFilterChange,
  onResetFilters,
  totalFilteredCount,
  totalAllCount,
}: ClientFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Calculate active filter count (excluding default values)
  const activeFilterCount = [
    filterState.status !== 'All',
    filterState.serviceCategory !== 'All',
    filterState.assignedManagerId !== 'All',
    filterState.needsAttentionOnly,
    filterState.projectStatus !== 'All',
    filterState.createdPeriod !== 'All',
    filterState.searchQuery.trim().length > 0,
  ].filter(Boolean).length;

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-3.5 space-y-3">
      {/* Search & Top Action Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Instant Search Bar */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filterState.searchQuery}
            onChange={(e) => onFilterChange('searchQuery', e.target.value)}
            placeholder="Search by company, contact person, phone, email, website, service category, or manager..."
            className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-slate-50/60 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
          />
          {filterState.searchQuery && (
            <button
              type="button"
              onClick={() => onFilterChange('searchQuery', '')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Action Buttons: Advanced toggle & Reset */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          {/* Advanced Filters Toggle */}
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              showAdvanced || activeFilterCount > 0
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
            {showAdvanced ? (
              <ChevronUp className="w-3.5 h-3.5 ml-0.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 ml-0.5" />
            )}
          </button>

          {/* Reset Filters */}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
              title="Reset all search queries and active filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Primary Status Quick-Pills Row */}
      <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100">
        <span className="text-[11px] font-semibold text-slate-400 mr-1 flex items-center gap-1">
          <Building2 className="w-3 h-3" /> Status:
        </span>
        <button
          type="button"
          onClick={() => onFilterChange('status', 'All')}
          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
            filterState.status === 'All'
              ? 'bg-indigo-600 text-white shadow-xs font-semibold'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          All
        </button>
        {CLIENT_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => onFilterChange('status', st)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              filterState.status === st
                ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {st}
          </button>
        ))}

        {/* Needs Attention Quick-Pill */}
        <button
          type="button"
          onClick={() => onFilterChange('needsAttentionOnly', !filterState.needsAttentionOnly)}
          className={`ml-auto px-2.5 py-1 rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1.5 border ${
            filterState.needsAttentionOnly
              ? 'bg-amber-500 border-amber-600 text-white font-semibold'
              : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
          }`}
        >
          <AlertTriangle className="w-3 h-3" />
          <span>Needs Attention Only</span>
        </button>
      </div>

      {/* Collapsible Advanced Filters Tray */}
      {showAdvanced && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
          {/* Service Category Dropdown */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <Briefcase className="w-3 h-3 text-indigo-500" /> Service Category
            </label>
            <select
              value={filterState.serviceCategory}
              onChange={(e) => onFilterChange('serviceCategory', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Categories</option>
              {CLIENT_SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Assigned Account Manager */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <Users className="w-3 h-3 text-indigo-500" /> Account Manager
            </label>
            <select
              value={filterState.assignedManagerId}
              onChange={(e) => onFilterChange('assignedManagerId', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Account Managers</option>
              {SALES_TEAM_MEMBERS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>

          {/* Related Project Status */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <FolderGit2 className="w-3 h-3 text-indigo-500" /> Related Project Status
            </label>
            <select
              value={filterState.projectStatus}
              onChange={(e) => onFilterChange('projectStatus', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Project Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="In Planning">In Planning</option>
              <option value="Completed">Completed</option>
              <option value="On Hold">On Hold</option>
            </select>
          </div>
        </div>
      )}

      {/* Filter Result Counter */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
        <span>
          Showing <strong className="text-slate-700">{totalFilteredCount}</strong> of{' '}
          <strong>{totalAllCount}</strong> client accounts
        </span>
        {totalFilteredCount < totalAllCount && (
          <span className="text-indigo-600 font-medium">Filtered view active</span>
        )}
      </div>
    </div>
  );
}

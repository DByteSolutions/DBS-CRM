'use client';

/**
 * Dream Byte Solutions — Candidate Advanced Filtering Component
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React, { useState } from 'react';
import {
  Search,
  Filter,
  X,
  RotateCcw,
  Sparkles,
  MapPin,
  Briefcase,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  CandidateFilterState,
  RecruitmentStage,
  CandidateSource,
  RECRUITMENT_STAGES,
  CANDIDATE_SOURCES,
} from '@/types/candidates';

interface CandidateFiltersProps {
  filters: CandidateFilterState;
  onFilterChange: (filters: CandidateFilterState) => void;
  availableSkills: string[];
  availableLocations: string[];
  totalFilteredCount: number;
}

export function CandidateFilters({
  filters,
  onFilterChange,
  availableSkills,
  availableLocations,
  totalFilteredCount,
}: CandidateFiltersProps) {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFilterChange({
      ...filters,
      searchQuery: e.target.value,
    });
  };

  const handleToggleSkill = (skill: string) => {
    const isSelected = filters.skills.includes(skill);
    const updatedSkills = isSelected
      ? filters.skills.filter((s) => s !== skill)
      : [...filters.skills, skill];

    onFilterChange({
      ...filters,
      skills: updatedSkills,
    });
  };

  const handleClearSkill = (skill: string) => {
    onFilterChange({
      ...filters,
      skills: filters.skills.filter((s) => s !== skill),
    });
  };

  const handleToggleMatchMode = () => {
    onFilterChange({
      ...filters,
      skillsMatchMode: filters.skillsMatchMode === 'ALL' ? 'ANY' : 'ALL',
    });
  };

  const handleResetFilters = () => {
    onFilterChange({
      searchQuery: '',
      skills: [],
      skillsMatchMode: 'ANY',
      stage: 'All',
      source: 'All',
      minExperience: '',
      maxExperience: '',
      location: 'All',
      recruiterId: 'All',
      sortBy: 'updatedAt',
      sortDirection: 'desc',
    });
  };

  const activeFilterCount =
    (filters.searchQuery ? 1 : 0) +
    (filters.skills.length > 0 ? 1 : 0) +
    (filters.stage !== 'All' ? 1 : 0) +
    (filters.source !== 'All' ? 1 : 0) +
    (filters.location !== 'All' ? 1 : 0) +
    (filters.minExperience !== '' ? 1 : 0) +
    (filters.maxExperience !== '' ? 1 : 0);

  // Popular quick-pick skills
  const popularSkills = [
    'React',
    'Next.js',
    'TypeScript',
    'Node.js',
    'Figma',
    'AWS',
    'Docker',
    'Go',
    'Python',
    'Playwright',
    'Enterprise Sales',
  ];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3.5">
      {/* Primary Search & Quick Toggle Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={handleSearchChange}
            placeholder="Search candidates by name, code, role, company, skills, or email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => onFilterChange({ ...filters, searchQuery: '' })}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Stage Dropdown */}
          <select
            value={filters.stage}
            onChange={(e) =>
              onFilterChange({
                ...filters,
                stage: e.target.value as RecruitmentStage | 'All',
              })
            }
            className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="All">All Stages</option>
            {RECRUITMENT_STAGES.map((stg) => (
              <option key={stg} value={stg}>
                Stage: {stg}
              </option>
            ))}
          </select>

          {/* Expand Filters Toggle Button */}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
              isExpanded || activeFilterCount > 0
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900'
                : 'bg-slate-50/70 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">
                {activeFilterCount}
              </span>
            )}
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 ml-0.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 ml-0.5" />
            )}
          </button>

          {/* Reset Filters */}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              title="Reset all filters"
              className="p-2.5 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Skills Bar (Always visible) */}
      <div className="flex items-center gap-2 flex-wrap pt-1">
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 mr-1">
          <Sparkles className="w-3 h-3 text-amber-500" />
          Skill Filters:
        </span>

        {popularSkills.map((sk) => {
          const isSelected = filters.skills.includes(sk);
          return (
            <button
              key={sk}
              type="button"
              onClick={() => handleToggleSkill(sk)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {sk}
            </button>
          );
        })}

        {/* Selected skills pill count & ALL / ANY mode toggle */}
        {filters.skills.length > 0 && (
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Match:
            </span>
            <button
              type="button"
              onClick={handleToggleMatchMode}
              className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
            >
              {filters.skillsMatchMode === 'ALL' ? 'ALL Skills (AND)' : 'ANY Skill (OR)'}
            </button>
          </div>
        )}
      </div>

      {/* Active Selected Skills Chips */}
      {filters.skills.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <span className="text-[11px] text-slate-400">Active ({filters.skills.length}):</span>
          {filters.skills.map((sk) => (
            <span
              key={sk}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900"
            >
              {sk}
              <button
                type="button"
                onClick={() => handleClearSkill(sk)}
                className="hover:text-blue-900 dark:hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => onFilterChange({ ...filters, skills: [] })}
            className="text-[10px] text-rose-500 hover:underline font-medium ml-1"
          >
            Clear Skills
          </button>
        </div>
      )}

      {/* Expanded Multi-attribute Filters Panel */}
      {isExpanded && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-in fade-in duration-100">
          {/* Sourcing Channel */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Sourcing Channel
            </label>
            <select
              value={filters.source}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  source: e.target.value as CandidateSource | 'All',
                })
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="All">All Sources</option>
              {CANDIDATE_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          {/* Current Location */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Current Location
            </label>
            <select
              value={filters.location}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  location: e.target.value,
                })
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="All">All Locations</option>
              {availableLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {/* Min Experience */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Min Experience (Years)
            </label>
            <input
              type="number"
              min={0}
              max={25}
              step={0.5}
              value={filters.minExperience}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  minExperience: e.target.value === '' ? '' : Number(e.target.value),
                })
              }
              placeholder="e.g. 3"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Max Experience */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Max Experience (Years)
            </label>
            <input
              type="number"
              min={0}
              max={30}
              step={0.5}
              value={filters.maxExperience}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  maxExperience: e.target.value === '' ? '' : Number(e.target.value),
                })
              }
              placeholder="e.g. 8"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>
      )}

      {/* Filter Results Summary Footnote */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
        <span>
          Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{totalFilteredCount}</span> candidate{totalFilteredCount === 1 ? '' : 's'} matching criteria
        </span>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 hover:underline font-medium"
          >
            Reset All Filters
          </button>
        )}
      </div>
    </div>
  );
}

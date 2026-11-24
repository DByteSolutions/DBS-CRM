'use client';

/**
 * Dream Byte Solutions — Candidate Directory (Table & Card Views)
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React, { useState } from 'react';
import Link from 'next/link';
import {
  LayoutList,
  LayoutGrid,
  ArrowUpDown,
  Mail,
  Phone,
  Building,
  Briefcase,
  MapPin,
  Calendar,
  FileText,
  GitBranch,
  ChevronRight,
  ExternalLink,
  User,
  Clock,
  Sparkles,
  Inbox,
} from 'lucide-react';
import {
  CandidateRecord,
  RecruitmentStage,
  CandidateFilterState,
} from '@/types/candidates';
import {
  getRecruitmentStageBadge,
  getSourceBadge,
  formatCandidateSalaryINR,
} from '@/lib/candidateSelectors';

interface CandidateDirectoryProps {
  candidates: CandidateRecord[];
  filters: CandidateFilterState;
  onFilterChange: (filters: CandidateFilterState) => void;
  onOpenStageModal: (candidate: CandidateRecord) => void;
  onOpenInterviewModal: (candidate: CandidateRecord) => void;
}

export function CandidateDirectory({
  candidates,
  filters,
  onFilterChange,
  onOpenStageModal,
  onOpenInterviewModal,
}: CandidateDirectoryProps) {
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');

  const handleSortChange = (sortBy: CandidateFilterState['sortBy']) => {
    if (filters.sortBy === sortBy) {
      onFilterChange({
        ...filters,
        sortDirection: filters.sortDirection === 'asc' ? 'desc' : 'asc',
      });
    } else {
      onFilterChange({
        ...filters,
        sortBy,
        sortDirection: 'desc',
      });
    }
  };

  if (candidates.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 text-slate-400">
          <Inbox className="w-7 h-7" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
          No candidates found matching current filters
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-5">
          Try clearing your search query, switching skills matching to &quot;ANY&quot;, or removing stage filters to see more results.
        </p>
        <button
          type="button"
          onClick={() =>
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
            })
          }
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
        >
          Reset All Filters
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Directory Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-2.5 shadow-sm">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span className="text-slate-900 dark:text-white font-bold">{candidates.length}</span> Active Candidates
        </div>

        <div className="flex items-center gap-2.5">
          {/* Sort Selector */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>Sort by:</span>
            <select
              value={filters.sortBy}
              onChange={(e) =>
                onFilterChange({
                  ...filters,
                  sortBy: e.target.value as CandidateFilterState['sortBy'],
                })
              }
              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              <option value="updatedAt">Recently Updated</option>
              <option value="createdAt">Date Sourced</option>
              <option value="experience">Years of Experience</option>
              <option value="name">Candidate Name</option>
            </select>
            <button
              type="button"
              onClick={() =>
                onFilterChange({
                  ...filters,
                  sortDirection: filters.sortDirection === 'asc' ? 'desc' : 'asc',
                })
              }
              title={`Sort direction: ${filters.sortDirection.toUpperCase()}`}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-4 w-px bg-slate-200 dark:border-slate-800" />

          {/* View Toggle */}
          <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Table View"
            >
              <LayoutList className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('card')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${
                viewMode === 'card'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Card View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* View Mode: Table View */}
      {viewMode === 'table' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Target Role & Company</th>
                  <th className="px-4 py-3">Experience</th>
                  <th className="px-4 py-3">Key Skills</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Expected CTC</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {candidates.map((candidate) => {
                  const stageBadge = getRecruitmentStageBadge(candidate.stage);
                  const sourceBadge = getSourceBadge(candidate.source);

                  return (
                    <tr
                      key={candidate.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group"
                    >
                      {/* Candidate Column */}
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/admin/resumes/${candidate.id}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1.5 transition-colors"
                        >
                          {candidate.fullName}
                          <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400" />
                        </Link>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {candidate.candidateCode}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[180px]">
                          {candidate.email}
                        </div>
                      </td>

                      {/* Target Role & Current Company */}
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {candidate.targetRole}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Building className="w-3 h-3 text-slate-400" />
                          <span className="truncate max-w-[160px]">{candidate.currentCompany}</span>
                        </div>
                      </td>

                      {/* Experience & Notice */}
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {candidate.totalExperienceYears} Years
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {candidate.noticePeriod}
                        </div>
                      </td>

                      {/* Skills Chips */}
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-[220px]">
                          {candidate.primarySkills.slice(0, 3).map((sk) => (
                            <span
                              key={sk}
                              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-medium"
                            >
                              {sk}
                            </span>
                          ))}
                          {candidate.primarySkills.length > 3 && (
                            <span className="text-[10px] text-slate-400 font-semibold self-center">
                              +{candidate.primarySkills.length - 3}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Sourcing Channel */}
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${sourceBadge.bg} ${sourceBadge.text}`}
                        >
                          {sourceBadge.label}
                        </span>
                      </td>

                      {/* Expected CTC */}
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {formatCandidateSalaryINR(candidate.expectedSalaryINR)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Current: {formatCandidateSalaryINR(candidate.currentSalaryINR)}
                        </div>
                      </td>

                      {/* Stage Badge */}
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${stageBadge.bg} ${stageBadge.text} ${stageBadge.border}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${stageBadge.dot}`} />
                          {stageBadge.label}
                        </span>
                      </td>

                      {/* Quick Action Buttons */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenStageModal(candidate)}
                            title="Update recruitment stage"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                          >
                            <GitBranch className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenInterviewModal(candidate)}
                            title="Schedule or record interview"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-colors"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            href={`/admin/resumes/${candidate.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-[11px] font-semibold transition-colors"
                          >
                            Profile
                            <ChevronRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* View Mode: Card Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {candidates.map((candidate) => {
            const stageBadge = getRecruitmentStageBadge(candidate.stage);
            const sourceBadge = getSourceBadge(candidate.source);

            return (
              <div
                key={candidate.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm hover:shadow transition-shadow flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                        {candidate.fullName.charAt(0)}
                      </div>
                      <div>
                        <Link
                          href={`/admin/resumes/${candidate.id}`}
                          className="font-bold text-sm text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        >
                          {candidate.fullName}
                        </Link>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {candidate.candidateCode} • {candidate.targetRole}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${stageBadge.bg} ${stageBadge.text} ${stageBadge.border}`}
                    >
                      <span className={`w-1 h-1 rounded-full ${stageBadge.dot}`} />
                      {stageBadge.label}
                    </span>
                  </div>

                  {/* Summary Rows */}
                  <div className="space-y-1.5 py-2.5 border-y border-slate-100 dark:border-slate-800/80 text-xs">
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span className="flex items-center gap-1 text-[11px]">
                        <Building className="w-3 h-3 text-slate-400" />
                        Company:
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                        {candidate.currentCompany}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span className="flex items-center gap-1 text-[11px]">
                        <Briefcase className="w-3 h-3 text-slate-400" />
                        Experience:
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {candidate.totalExperienceYears} Yrs ({candidate.noticePeriod})
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span className="flex items-center gap-1 text-[11px]">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        Location:
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {candidate.currentLocation}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span className="flex items-center gap-1 text-[11px]">
                        CTC Expected:
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatCandidateSalaryINR(candidate.expectedSalaryINR)}
                      </span>
                    </div>
                  </div>

                  {/* Skills tags */}
                  <div className="pt-3 flex flex-wrap gap-1">
                    {candidate.primarySkills.map((sk) => (
                      <span
                        key={sk}
                        className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Card Actions Bottom */}
                <div className="flex items-center justify-between gap-2 pt-4 mt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${sourceBadge.bg} ${sourceBadge.text}`}
                  >
                    {sourceBadge.label}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenStageModal(candidate)}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      Stage
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInterviewModal(candidate)}
                      className="px-2 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-300 text-[11px] font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                    >
                      Interview
                    </button>
                    <Link
                      href={`/admin/resumes/${candidate.id}`}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition-colors"
                    >
                      View
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

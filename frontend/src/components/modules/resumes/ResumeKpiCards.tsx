'use client';

/**
 * Dream Byte Solutions — Resume Database KPI Cards
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React from 'react';
import {
  Users,
  UserCheck,
  Calendar,
  Award,
  AlertTriangle,
  Compass,
} from 'lucide-react';
import { CandidateKpiSummary, RecruitmentStage } from '@/types/candidates';

interface ResumeKpiCardsProps {
  kpis: CandidateKpiSummary;
  activeStageFilter: RecruitmentStage | 'All' | 'Duplicates';
  onSelectFilter: (stage: RecruitmentStage | 'All' | 'Duplicates') => void;
}

export function ResumeKpiCards({
  kpis,
  activeStageFilter,
  onSelectFilter,
}: ResumeKpiCardsProps) {
  const cards = [
    {
      id: 'All' as const,
      label: 'Total Sourced',
      count: kpis.totalCandidates,
      subtext: 'Active talent database',
      icon: Users,
      color: 'blue',
      activeBorder: 'border-blue-500 ring-2 ring-blue-500/20',
      badgeBg: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300',
    },
    {
      id: 'Screening' as const,
      label: 'New & Screening',
      count: kpis.newCandidates + kpis.screeningCandidates,
      subtext: `${kpis.newCandidates} new, ${kpis.screeningCandidates} screening`,
      icon: Compass,
      color: 'amber',
      activeBorder: 'border-amber-500 ring-2 ring-amber-500/20',
      badgeBg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300',
    },
    {
      id: 'Shortlisted' as const,
      label: 'Shortlisted',
      count: kpis.shortlistedCandidates,
      subtext: 'Passed initial resume review',
      icon: UserCheck,
      color: 'purple',
      activeBorder: 'border-purple-500 ring-2 ring-purple-500/20',
      badgeBg: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300',
    },
    {
      id: 'Interview' as const,
      label: 'In Interview',
      count: kpis.interviewCandidates,
      subtext: 'Active evaluations & technical rounds',
      icon: Calendar,
      color: 'indigo',
      activeBorder: 'border-indigo-500 ring-2 ring-indigo-500/20',
      badgeBg: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
    },
    {
      id: 'Offered' as const,
      label: 'Offered & Hired',
      count: kpis.offeredCandidates + kpis.hiredCandidates,
      subtext: `${kpis.offeredCandidates} offers, ${kpis.hiredCandidates} hired`,
      icon: Award,
      color: 'emerald',
      activeBorder: 'border-emerald-500 ring-2 ring-emerald-500/20',
      badgeBg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
    },
    {
      id: 'Duplicates' as const,
      label: 'Potential Duplicates',
      count: kpis.potentialDuplicatesCount,
      subtext: kpis.potentialDuplicatesCount > 0 ? 'Requires recruiter review' : 'No duplicate alerts',
      icon: AlertTriangle,
      color: kpis.potentialDuplicatesCount > 0 ? 'rose' : 'slate',
      activeBorder: 'border-rose-500 ring-2 ring-rose-500/20',
      badgeBg:
        kpis.potentialDuplicatesCount > 0
          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = activeStageFilter === card.id;

        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectFilter(card.id)}
            className={`flex flex-col justify-between p-4 rounded-xl text-left bg-white dark:bg-slate-800/90 border transition-all duration-150 hover:shadow-sm ${
              isActive
                ? card.activeBorder
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between w-full mb-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 truncate">
                {card.label}
              </span>
              <div className={`p-1.5 rounded-lg ${card.badgeBg}`}>
                <Icon className="w-3.5 h-3.5" />
              </div>
            </div>

            <div>
              <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {card.count}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {card.subtext}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

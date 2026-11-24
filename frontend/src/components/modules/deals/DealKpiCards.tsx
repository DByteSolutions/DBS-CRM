'use client';

import React from 'react';
import {
  TrendingUp,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  XCircle,
  DollarSign,
  Clock,
  Sparkles,
  Info,
} from 'lucide-react';
import { DealKpiMetrics, DealStage } from '@/types/deals';
import { formatINR } from '@/lib/currency';

interface DealKpiCardsProps {
  kpis: DealKpiMetrics;
  activeStageFilter: DealStage | 'All' | 'Active';
  onFilterSelect: (type: 'stage' | 'followup', value: string) => void;
}

export function DealKpiCards({
  kpis,
  activeStageFilter,
  onFilterSelect,
}: DealKpiCardsProps) {
  const cards = [
    {
      id: 'kpi-total-deals',
      title: 'Total Deals',
      value: kpis.totalDeals,
      formattedSubtext: `${kpis.activeDeals} in active pipeline`,
      icon: Briefcase,
      colorClass: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      isActive: activeStageFilter === 'All',
      onClick: () => onFilterSelect('stage', 'All'),
    },
    {
      id: 'kpi-active-deals',
      title: 'Active Pipeline Deals',
      value: kpis.activeDeals,
      formattedSubtext: 'Qual, Disc, Prop, Neg',
      icon: TrendingUp,
      colorClass: 'text-blue-600 bg-blue-50 border-blue-100',
      isActive: activeStageFilter === 'Active',
      onClick: () => onFilterSelect('stage', 'Active'),
    },
    {
      id: 'kpi-pipeline-value',
      title: 'Active Pipeline Volume',
      value: formatINR(kpis.totalActivePipelineValueRupees),
      formattedSubtext: 'Gross unclosed value',
      icon: DollarSign,
      colorClass: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      isActive: false,
      onClick: () => onFilterSelect('stage', 'Active'),
    },
    {
      id: 'kpi-negotiation',
      title: 'In Negotiation',
      value: kpis.dealsInNegotiation,
      formattedSubtext: '80% closing probability',
      icon: AlertCircle,
      colorClass: 'text-purple-600 bg-purple-50 border-purple-100',
      isActive: activeStageFilter === 'Negotiation',
      onClick: () => onFilterSelect('stage', 'Negotiation'),
    },
    {
      id: 'kpi-won',
      title: 'Won Deals',
      value: kpis.wonDeals,
      formattedSubtext: `${formatINR(kpis.wonDealValueRupees)} closed revenue`,
      icon: CheckCircle2,
      colorClass: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      isActive: activeStageFilter === 'Won',
      onClick: () => onFilterSelect('stage', 'Won'),
    },
    {
      id: 'kpi-lost',
      title: 'Lost Deals',
      value: kpis.lostDeals,
      formattedSubtext: `Win rate: ${kpis.winRatePercent}%`,
      icon: XCircle,
      colorClass: 'text-rose-600 bg-rose-50 border-rose-100',
      isActive: activeStageFilter === 'Lost',
      onClick: () => onFilterSelect('stage', 'Lost'),
    },
  ];

  return (
    <div className="space-y-2.5">
      {/* Primary 6 Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={card.onClick}
              className={`text-left rounded-xl p-3 sm:p-4 border transition-all duration-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 ${
                card.isActive
                  ? 'bg-white border-indigo-500 shadow-md ring-2 ring-indigo-500/20'
                  : 'bg-white/80 hover:bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">
                  {card.title}
                </span>
                <div className={`p-1.5 rounded-lg border ${card.colorClass}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-lg sm:text-xl font-bold text-navy-900 tracking-tight truncate">
                {card.value}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 truncate">
                {card.formattedSubtext}
              </p>
            </button>
          );
        })}
      </div>

      {/* Secondary Metrics Bar (Forecast & Overdue Insights) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
        {/* Weighted Forecast */}
        <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200/80">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
            <div>
              <span className="text-slate-500 font-medium">Weighted Forecast:</span>
              <span className="font-bold text-slate-900 ml-1.5">
                {formatINR(kpis.expectedClosingValueRupees)}
              </span>
            </div>
          </div>
          <span className="text-[10px] text-slate-400 italic">Probability-adjusted</span>
        </div>

        {/* Closed Won Revenue */}
        <div className="flex items-center justify-between p-2.5 bg-emerald-50/50 rounded-xl border border-emerald-100">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <span className="text-emerald-800 font-medium">Closed Won Revenue:</span>
              <span className="font-bold text-emerald-950 ml-1.5">
                {formatINR(kpis.wonDealValueRupees)}
              </span>
            </div>
          </div>
          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
            {kpis.winRatePercent}% Win Rate
          </span>
        </div>

        {/* Overdue Deal Follow-ups */}
        <div
          onClick={() => onFilterSelect('followup', 'Overdue')}
          className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-colors ${
            kpis.overdueFollowUps > 0
              ? 'bg-amber-50/70 border-amber-200 hover:bg-amber-100/70'
              : 'bg-slate-50 border-slate-200/80'
          }`}
        >
          <div className="flex items-center gap-2">
            <Clock className={`w-4 h-4 ${kpis.overdueFollowUps > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
            <div>
              <span className={`${kpis.overdueFollowUps > 0 ? 'text-amber-900 font-semibold' : 'text-slate-500'}`}>
                Overdue Follow-ups:
              </span>
              <span className={`font-bold ml-1.5 ${kpis.overdueFollowUps > 0 ? 'text-amber-950' : 'text-slate-900'}`}>
                {kpis.overdueFollowUps} deals
              </span>
            </div>
          </div>
          {kpis.overdueFollowUps > 0 && (
            <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-1.5 py-0.2 rounded">
              Action Required
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

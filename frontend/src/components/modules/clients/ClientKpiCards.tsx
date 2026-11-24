'use client';

import React from 'react';
import {
  Building2,
  CheckCircle2,
  Sparkles,
  UserCheck,
  PauseCircle,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { ClientKpiMetrics, ClientStatus } from '@/types/clients';
import { Card } from '@/components/ui/Card';

interface ClientKpiCardsProps {
  kpis: ClientKpiMetrics;
  activeStatusFilter: ClientStatus | 'All';
  isNeedsAttentionOnly: boolean;
  onFilterSelect: (type: 'status' | 'needsAttention', value: string) => void;
}

export function ClientKpiCards({
  kpis,
  activeStatusFilter,
  isNeedsAttentionOnly,
  onFilterSelect,
}: ClientKpiCardsProps) {
  const cards = [
    {
      id: 'kpi-total',
      title: 'Total Clients',
      value: kpis.totalClients,
      icon: Building2,
      colorClass: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      description: 'All corporate accounts',
      isActive: activeStatusFilter === 'All' && !isNeedsAttentionOnly,
      onClick: () => {
        onFilterSelect('needsAttention', 'false');
        onFilterSelect('status', 'All');
      },
    },
    {
      id: 'kpi-active',
      title: 'Active Clients',
      value: kpis.activeClients,
      icon: CheckCircle2,
      colorClass: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      description: 'Engaged & ongoing delivery',
      isActive: activeStatusFilter === 'Active' && !isNeedsAttentionOnly,
      onClick: () => {
        onFilterSelect('needsAttention', 'false');
        onFilterSelect('status', 'Active');
      },
    },
    {
      id: 'kpi-new',
      title: 'New Clients',
      value: kpis.newClients,
      icon: Sparkles,
      colorClass: 'text-purple-600 bg-purple-50 border-purple-100',
      description: 'Recently signed accounts',
      isActive: activeStatusFilter === 'Onboarding' && !isNeedsAttentionOnly,
      onClick: () => {
        onFilterSelect('needsAttention', 'false');
        onFilterSelect('status', 'Onboarding');
      },
    },
    {
      id: 'kpi-onboarding',
      title: 'Onboarding Clients',
      value: kpis.onboardingClients,
      icon: UserCheck,
      colorClass: 'text-blue-600 bg-blue-50 border-blue-100',
      description: 'Kickoff & setup phase',
      isActive: activeStatusFilter === 'Onboarding' && !isNeedsAttentionOnly,
      onClick: () => {
        onFilterSelect('needsAttention', 'false');
        onFilterSelect('status', 'Onboarding');
      },
    },
    {
      id: 'kpi-onhold',
      title: 'Clients on Hold',
      value: kpis.onHoldClients,
      icon: PauseCircle,
      colorClass: 'text-slate-600 bg-slate-100 border-slate-200',
      description: 'Paused or budget reviews',
      isActive: activeStatusFilter === 'On Hold' && !isNeedsAttentionOnly,
      onClick: () => {
        onFilterSelect('needsAttention', 'false');
        onFilterSelect('status', 'On Hold');
      },
    },
    {
      id: 'kpi-attention',
      title: 'Needs Attention',
      value: kpis.needsAttentionClients,
      icon: AlertTriangle,
      colorClass: 'text-amber-600 bg-amber-50 border-amber-200',
      description: 'Overdue task or flagged account',
      isActive: isNeedsAttentionOnly,
      hasDocumentation: true,
      onClick: () => {
        onFilterSelect('status', 'All');
        onFilterSelect('needsAttention', (!isNeedsAttentionOnly).toString());
      },
    },
  ];

  return (
    <div className="space-y-2">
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
              <div className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                {card.value}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 truncate">
                {card.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Needs Attention Definition & Transparency Notice */}
      <div className="flex items-start gap-2 px-3 py-2 bg-slate-50/80 rounded-lg border border-slate-200/60 text-[11px] text-slate-500">
        <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-700">What does &ldquo;Needs Attention&rdquo; mean?</span> A client is flagged as Needing Attention if there is an overdue follow-up action date, a pending onboarding compliance prerequisite, or an explicit account flag requiring manager review. No arbitrary black-box scores are used.
        </div>
      </div>
    </div>
  );
}

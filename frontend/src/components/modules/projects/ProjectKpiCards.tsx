'use client';

/**
 * Dream Byte Solutions — Project KPI Summary Cards
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React from 'react';
import {
  FolderKanban,
  Activity,
  CheckCircle2,
  Clock,
  AlertTriangle,
  AlertCircle,
  IndianRupee,
  Info,
} from 'lucide-react';
import { useProjects } from '@/context/ProjectContext';
import { formatINR } from '@/lib/currency';

export function ProjectKpiCards() {
  const { kpis, filters, setFilters, canViewBudget } = useProjects();

  const handleKpiClick = (type: string) => {
    switch (type) {
      case 'all':
        setFilters((prev) => ({ ...prev, status: 'All', health: 'All' }));
        break;
      case 'active':
        setFilters((prev) => ({ ...prev, status: 'Active', health: 'All' }));
        break;
      case 'completed':
        setFilters((prev) => ({ ...prev, status: 'Completed', health: 'All' }));
        break;
      case 'dueSoon':
        setFilters((prev) => ({ ...prev, status: 'Active', health: 'All' }));
        break;
      case 'overdue':
        setFilters((prev) => ({ ...prev, health: 'Overdue' }));
        break;
      case 'attention':
        setFilters((prev) => ({ ...prev, health: 'Needs Attention' }));
        break;
      default:
        break;
    }
  };

  const cards = [
    {
      id: 'all',
      title: 'Total Projects',
      value: kpis.totalProjects,
      description: 'Total contracted projects',
      icon: FolderKanban,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50 border-indigo-200',
      hoverBorder: 'hover:border-indigo-400',
      isActive: filters.status === 'All' && filters.health === 'All',
    },
    {
      id: 'active',
      title: 'Active Projects',
      value: kpis.activeProjects,
      description: 'Currently in delivery',
      icon: Activity,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50 border-blue-200',
      hoverBorder: 'hover:border-blue-400',
      isActive: filters.status === 'Active',
    },
    {
      id: 'completed',
      title: 'Completed',
      value: kpis.completedProjects,
      description: 'Delivered & signed off',
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50 border-emerald-200',
      hoverBorder: 'hover:border-emerald-400',
      isActive: filters.status === 'Completed',
    },
    {
      id: 'dueSoon',
      title: 'Due Soon',
      value: kpis.dueSoonProjects,
      description: 'Deadlines within 7 days',
      icon: Clock,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50 border-amber-200',
      hoverBorder: 'hover:border-amber-400',
      isActive: false,
    },
    {
      id: 'overdue',
      title: 'Overdue',
      value: kpis.overdueProjects,
      description: 'Past target delivery date',
      icon: AlertCircle,
      color: 'text-rose-600',
      bgColor: 'bg-rose-50 border-rose-200',
      hoverBorder: 'hover:border-rose-400',
      isActive: filters.health === 'Overdue',
    },
    {
      id: 'attention',
      title: 'Needs Attention',
      value: kpis.needsAttentionProjects,
      description: 'Overdue milestones or on hold',
      icon: AlertTriangle,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50 border-orange-200',
      hoverBorder: 'hover:border-orange-400',
      isActive: filters.health === 'Needs Attention',
      tooltip: 'Projects with delayed milestones, pending critical blockers, or placed On Hold',
    },
  ];

  return (
    <div className="space-y-3">
      {/* 6 KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              onClick={() => handleKpiClick(card.id)}
              className={`p-3 rounded-xl border bg-white cursor-pointer transition-all ${
                card.hoverBorder
              } ${
                card.isActive
                  ? 'ring-2 ring-indigo-500 shadow-sm border-indigo-300'
                  : 'shadow-2xs border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-600 truncate">
                  {card.title}
                </span>
                <div className={`p-1.5 rounded-lg border ${card.bgColor} ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold text-slate-900">
                  {card.value}
                </span>
              </div>

              <p className="text-[11px] text-slate-500 mt-0.5 truncate" title={card.tooltip || card.description}>
                {card.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Secondary Financial & Health Context Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <Info className="w-4 h-4 text-indigo-500 shrink-0" />
          <span>
            <strong className="text-slate-800 font-semibold">Health Criteria:</strong> Projects are flagged as{' '}
            <span className="text-orange-700 font-medium">Needs Attention</span> if any milestone is overdue, delayed, or if delivery is placed on hold. Completed or cancelled projects are excluded from overdue calculations.
          </span>
        </div>

        {canViewBudget && (
          <div className="flex items-center gap-2 self-start sm:self-auto bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-2xs">
            <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
            <span className="text-slate-500">Total Portfolio Value:</span>
            <span className="font-bold text-slate-900">
              {formatINR(kpis.totalBudgetRupees)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

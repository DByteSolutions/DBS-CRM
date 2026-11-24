'use client';

import React from 'react';
import { Database, Clock, CheckCircle2, ArrowRightCircle, AlertTriangle, CalendarPlus } from 'lucide-react';
import { ProspectKpiMetrics, ProspectStatus } from '@/types/prospects';
import { Card } from '@/components/ui/Card';

interface ProspectKpiCardsProps {
  kpis: ProspectKpiMetrics;
  activeStatusFilter: ProspectStatus | 'All';
  isAddedTodayOnly: boolean;
  onFilterSelect: (type: 'status' | 'today', value: string) => void;
}

export function ProspectKpiCards({
  kpis,
  activeStatusFilter,
  isAddedTodayOnly,
  onFilterSelect,
}: ProspectKpiCardsProps) {
  const cards = [
    {
      id: 'kpi-total',
      title: 'Total Prospects',
      value: kpis.totalProspects,
      icon: Database,
      colorClass: 'text-blue-600 bg-blue-50 border-blue-100',
      description: 'Harvested staging pool',
      isActive: activeStatusFilter === 'All' && !isAddedTodayOnly,
      onClick: () => {
        onFilterSelect('status', 'All');
        onFilterSelect('today', 'false');
      },
    },
    {
      id: 'kpi-pending',
      title: 'Pending Review',
      value: kpis.pendingReview,
      icon: Clock,
      colorClass: 'text-amber-600 bg-amber-50 border-amber-100',
      description: 'Awaiting verification',
      isActive: activeStatusFilter === 'Collected' || activeStatusFilter === 'Under Review',
      onClick: () => onFilterSelect('status', 'Under Review'),
    },
    {
      id: 'kpi-verified',
      title: 'Verified Prospects',
      value: kpis.verifiedProspects,
      icon: CheckCircle2,
      colorClass: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      description: 'Ready for lead conversion',
      isActive: activeStatusFilter === 'Verified',
      onClick: () => onFilterSelect('status', 'Verified'),
    },
    {
      id: 'kpi-converted',
      title: 'Converted Leads',
      value: kpis.convertedLeads,
      icon: ArrowRightCircle,
      colorClass: 'text-purple-600 bg-purple-50 border-purple-100',
      description: 'Promoted to active pipeline',
      isActive: activeStatusFilter === 'Converted to Lead',
      onClick: () => onFilterSelect('status', 'Converted to Lead'),
    },
    {
      id: 'kpi-duplicate',
      title: 'Duplicate Review',
      value: kpis.duplicateReviewCount,
      icon: AlertTriangle,
      colorClass: 'text-red-600 bg-red-50 border-red-100',
      description: 'Requires conflict check',
      isActive: activeStatusFilter === 'Potential Duplicate',
      onClick: () => onFilterSelect('status', 'Potential Duplicate'),
    },
    {
      id: 'kpi-today',
      title: 'Added Today',
      value: kpis.prospectsAddedToday,
      icon: CalendarPlus,
      colorClass: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      description: 'New ingested records',
      isActive: isAddedTodayOnly,
      onClick: () => onFilterSelect('today', isAddedTodayOnly ? 'false' : 'true'),
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
      {cards.map((c) => {
        const IconComponent = c.icon;
        return (
          <button
            key={c.id}
            type="button"
            onClick={c.onClick}
            className={`text-left group transition-all duration-150 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              c.isActive ? 'ring-2 ring-indigo-600 shadow-sm' : ''
            }`}
          >
            <Card className="p-3.5 sm:p-4 hover:border-indigo-300 hover:shadow-xs transition-all h-full flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                  {c.title}
                </span>
                <div
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 ${c.colorClass}`}
                >
                  <IconComponent className="w-3.5 h-3.5 stroke-[2.2]" />
                </div>
              </div>

              <div className="mt-2.5">
                <div className="text-xl sm:text-2xl font-extrabold text-navy-900 group-hover:text-indigo-600 transition-colors">
                  {c.value}
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400 truncate mt-0.5">
                  {c.description}
                </p>
              </div>
            </Card>
          </button>
        );
      })}
    </div>
  );
}

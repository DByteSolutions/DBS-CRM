'use client';

import React from 'react';
import {
  Users,
  UserCheck,
  Clock,
  AlertCircle,
  FileSearch,
  FileWarning,
} from 'lucide-react';
import { HRKpiSummary } from '@/types/hr';

interface HRKpiCardsProps {
  kpis: HRKpiSummary;
  onFilterClick?: (filterType: 'all' | 'active' | 'probation' | 'notice' | 'pendingDocs' | 'expiringDocs') => void;
  activeFilter?: string;
}

export const HRKpiCards: React.FC<HRKpiCardsProps> = ({
  kpis,
  onFilterClick,
  activeFilter = 'all',
}) => {
  const cards = [
    {
      id: 'all',
      title: 'Total HR Records',
      value: kpis.totalRecords,
      subtitle: 'Enrolled employees in HR',
      icon: Users,
      color: 'slate',
      bgClass: 'bg-slate-50 text-slate-700 border-slate-200',
      activeRing: activeFilter === 'all' ? 'ring-2 ring-slate-400' : '',
    },
    {
      id: 'active',
      title: 'Active Staff',
      value: kpis.activeEmployees,
      subtitle: `${kpis.activeEmployees} active personnel`,
      icon: UserCheck,
      color: 'emerald',
      bgClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      activeRing: activeFilter === 'active' ? 'ring-2 ring-emerald-500' : '',
    },
    {
      id: 'probation',
      title: 'In Probation',
      value: kpis.inProbation,
      subtitle: 'Under initial probation',
      icon: Clock,
      color: 'amber',
      bgClass: 'bg-amber-50 text-amber-700 border-amber-200',
      activeRing: activeFilter === 'probation' ? 'ring-2 ring-amber-500' : '',
    },
    {
      id: 'notice',
      title: 'In Notice Period',
      value: kpis.inNoticePeriod,
      subtitle: 'Serving resignation notice',
      icon: AlertCircle,
      color: 'purple',
      bgClass: 'bg-purple-50 text-purple-700 border-purple-200',
      activeRing: activeFilter === 'notice' ? 'ring-2 ring-purple-500' : '',
    },
    {
      id: 'pendingDocs',
      title: 'Pending Reviews',
      value: kpis.pendingDocumentReviews,
      subtitle: 'Documents awaiting HR review',
      icon: FileSearch,
      color: 'rose',
      bgClass: 'bg-rose-50 text-rose-700 border-rose-200',
      activeRing: activeFilter === 'pendingDocs' ? 'ring-2 ring-rose-500' : '',
    },
    {
      id: 'expiringDocs',
      title: 'Expiring Soon',
      value: kpis.documentsExpiringSoon,
      subtitle: 'Docs expiring in ≤ 60 days',
      icon: FileWarning,
      color: 'orange',
      bgClass: 'bg-orange-50 text-orange-700 border-orange-200',
      activeRing: activeFilter === 'expiringDocs' ? 'ring-2 ring-orange-500' : '',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        const isClickable = Boolean(onFilterClick);

        return (
          <div
            key={card.id}
            onClick={() => onFilterClick && onFilterClick(card.id as any)}
            className={`flex flex-col justify-between rounded-xl border bg-white p-3.5 shadow-2xs transition-all ${
              isClickable ? 'cursor-pointer hover:shadow-sm hover:border-slate-300' : ''
            } ${card.activeRing}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                {card.title}
              </span>
              <div className={`flex h-7 w-7 items-center justify-center rounded-lg border ${card.bgClass}`}>
                <Icon className="h-3.5 w-3.5" />
              </div>
            </div>

            <div className="mt-2">
              <div className="text-2xl font-bold tracking-tight text-slate-900">
                {card.value}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                {card.subtitle}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

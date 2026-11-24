'use client';

import React from 'react';
import { Users, UserPlus, Clock, HeartHandshake, CheckCircle2, AlertTriangle } from 'lucide-react';
import { LeadKpiMetrics, LeadStatus, FollowUpStatus } from '@/types/leads';
import { Card } from '@/components/ui/Card';

interface LeadKpiCardsProps {
  kpis: LeadKpiMetrics;
  activeStatusFilter: LeadStatus | 'All';
  activeFollowUpFilter: FollowUpStatus | 'All';
  onFilterSelect: (type: 'status' | 'followup', value: string) => void;
}

export function LeadKpiCards({
  kpis,
  activeStatusFilter,
  activeFollowUpFilter,
  onFilterSelect,
}: LeadKpiCardsProps) {
  const cards = [
    {
      id: 'kpi-total',
      title: 'Total Leads',
      value: kpis.totalLeads,
      icon: Users,
      colorClass: 'text-blue-600 bg-blue-50 border-blue-100',
      description: 'Active database pipeline',
      isActive: activeStatusFilter === 'All' && activeFollowUpFilter === 'All',
      onClick: () => {
        onFilterSelect('status', 'All');
        onFilterSelect('followup', 'All');
      },
    },
    {
      id: 'kpi-new',
      title: 'New Leads',
      value: kpis.newLeads,
      icon: UserPlus,
      colorClass: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      description: 'Awaiting initial outreach',
      isActive: activeStatusFilter === 'New',
      onClick: () => onFilterSelect('status', 'New'),
    },
    {
      id: 'kpi-due',
      title: 'Follow-ups Due',
      value: kpis.followUpsDue,
      icon: Clock,
      colorClass: 'text-amber-600 bg-amber-50 border-amber-100',
      description: 'Scheduled for action today',
      isActive: activeFollowUpFilter === 'Due Today',
      onClick: () => onFilterSelect('followup', 'Due Today'),
    },
    {
      id: 'kpi-interested',
      title: 'Interested / In Negotiation',
      value: kpis.interestedLeads,
      icon: HeartHandshake,
      colorClass: 'text-purple-600 bg-purple-50 border-purple-100',
      description: 'High-intent sales prospects',
      isActive: activeStatusFilter === 'Interested',
      onClick: () => onFilterSelect('status', 'Interested'),
    },
    {
      id: 'kpi-won',
      title: 'Won Leads',
      value: kpis.wonLeads,
      icon: CheckCircle2,
      colorClass: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      description: 'Converted commercial deals',
      isActive: activeStatusFilter === 'Won',
      onClick: () => onFilterSelect('status', 'Won'),
    },
    {
      id: 'kpi-overdue',
      title: 'Overdue Follow-ups',
      value: kpis.overdueFollowUps,
      icon: AlertTriangle,
      colorClass: 'text-red-600 bg-red-50 border-red-100',
      description: 'Requires immediate attention',
      isActive: activeFollowUpFilter === 'Overdue',
      onClick: () => onFilterSelect('followup', 'Overdue'),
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

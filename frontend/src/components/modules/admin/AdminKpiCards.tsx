'use client';

import React from 'react';
import Link from 'next/link';
import {
  Users,
  UserCheck,
  TrendingUp,
  FolderKanban,
  Briefcase,
  CheckSquare,
  Database,
  ArrowRight,
} from 'lucide-react';
import { AdminKpiSummary } from '@/types/admin';
import { formatINR } from '@/lib/currency';

interface AdminKpiCardsProps {
  kpis: AdminKpiSummary;
}

export const AdminKpiCards: React.FC<AdminKpiCardsProps> = ({ kpis }) => {
  const cards = [
    {
      id: 'kpi-emp',
      title: 'Company Staff',
      value: kpis.totalEmployees,
      subtitle: `${kpis.activeEmployees} active in office / remote`,
      icon: <Users className="h-4 w-4 text-purple-600" />,
      href: '/team',
      badge: { text: 'Roster', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    },
    {
      id: 'kpi-leads',
      title: 'Commercial Leads',
      value: kpis.totalLeads,
      subtitle: `${kpis.interestedLeads} high-intent interested`,
      icon: <UserCheck className="h-4 w-4 text-indigo-600" />,
      href: '/leads',
      badge: { text: 'Inbound', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    },
    {
      id: 'kpi-pipeline',
      title: 'Active Pipeline',
      value: formatINR(kpis.activePipelineValueINR),
      subtitle: `${kpis.activeDeals} deals in negotiation`,
      icon: <TrendingUp className="h-4 w-4 text-emerald-600" />,
      href: '/deals',
      badge: { text: 'Commercial', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    },
    {
      id: 'kpi-won',
      title: 'Won Deal Value',
      value: formatINR(kpis.wonDealValueINR),
      subtitle: `${kpis.wonDeals} closed contracts`,
      icon: <TrendingUp className="h-4 w-4 text-blue-600" />,
      href: '/deals',
      badge: { text: 'Closed Won', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    },
    {
      id: 'kpi-projects',
      title: 'Project Deliveries',
      value: kpis.activeProjects,
      subtitle: kpis.overdueProjects > 0 ? `${kpis.overdueProjects} past deadline` : `${kpis.completedProjects} delivered`,
      icon: <FolderKanban className="h-4 w-4 text-amber-600" />,
      href: '/projects',
      badge: {
        text: kpis.overdueProjects > 0 ? `${kpis.overdueProjects} Overdue` : 'Delivery',
        color: kpis.overdueProjects > 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-700 border-amber-200',
      },
    },
    {
      id: 'kpi-clients',
      title: 'Active Clients',
      value: kpis.activeClients,
      subtitle: kpis.clientsNeedingAttention > 0 ? `${kpis.clientsNeedingAttention} flagged with issues` : 'Retained accounts',
      icon: <Briefcase className="h-4 w-4 text-cyan-600" />,
      href: '/clients',
      badge: {
        text: kpis.clientsNeedingAttention > 0 ? 'Action Needed' : 'Accounts',
        color: kpis.clientsNeedingAttention > 0 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-cyan-50 text-cyan-700 border-cyan-200',
      },
    },
    {
      id: 'kpi-tasks',
      title: 'Pending Tasks',
      value: kpis.pendingTasks,
      subtitle: kpis.overdueTasks > 0 ? `${kpis.overdueTasks} overdue tasks` : `${kpis.tasksDueToday} due today`,
      icon: <CheckSquare className="h-4 w-4 text-rose-600" />,
      href: '/tasks',
      badge: {
        text: kpis.overdueTasks > 0 ? `${kpis.overdueTasks} Overdue` : 'Tasks',
        color: kpis.overdueTasks > 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-slate-100 text-slate-700 border-slate-200',
      },
    },
    {
      id: 'kpi-prospects',
      title: 'Prospect Intake',
      value: kpis.totalProspects,
      subtitle: `${kpis.pendingProspectVerifications} awaiting verification`,
      icon: <Database className="h-4 w-4 text-violet-600" />,
      href: '/data-collection',
      badge: { text: 'Intake', color: 'bg-violet-50 text-violet-700 border-violet-200' },
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Link
          key={card.id}
          href={card.href}
          className="group relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-indigo-300 hover:shadow-xs"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{card.title}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${card.badge.color}`}>
                {card.badge.text}
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-2xl font-bold tracking-tight text-slate-900">
                {card.value}
              </span>
              <div className="rounded-lg bg-slate-50 p-1.5 transition group-hover:bg-indigo-50">
                {card.icon}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400">
            <span className="truncate">{card.subtitle}</span>
            <ArrowRight className="h-3 w-3 text-slate-400 opacity-0 transition group-hover:opacity-100 group-hover:text-indigo-600" />
          </div>
        </Link>
      ))}
    </div>
  );
};

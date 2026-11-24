'use client';

import React from 'react';
import {
  Users,
  UserCheck,
  Layers,
  Building2,
  CheckSquare,
  Activity,
  Info,
} from 'lucide-react';
import { TeamKpiMetrics, Department } from '@/types/team';

interface TeamKpiCardsProps {
  kpis: TeamKpiMetrics;
  onFilterDepartment?: (dept: Department | 'All') => void;
  onFilterStatus?: (status: 'Active' | 'All') => void;
}

export function TeamKpiCards({
  kpis,
  onFilterDepartment,
  onFilterStatus,
}: TeamKpiCardsProps) {
  const cards = [
    {
      id: 'kpi-total-emp',
      title: 'Total Employees',
      value: kpis.totalEmployees,
      subtext: 'Across 6 departments',
      icon: Users,
      colorClass: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      onClick: () => onFilterStatus?.('All'),
    },
    {
      id: 'kpi-active-emp',
      title: 'Active Staff',
      value: kpis.activeEmployees,
      subtext: 'In Office & Remote',
      icon: UserCheck,
      colorClass: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      onClick: () => onFilterStatus?.('Active'),
    },
    {
      id: 'kpi-total-teams',
      title: 'Total Teams',
      value: kpis.totalTeams,
      subtext: 'Functional squads',
      icon: Layers,
      colorClass: 'text-purple-600 bg-purple-50 border-purple-100',
      onClick: () => onFilterDepartment?.('All'),
    },
    {
      id: 'kpi-departments',
      title: 'Departments',
      value: kpis.totalDepartments,
      subtext: 'Org divisions',
      icon: Building2,
      colorClass: 'text-blue-600 bg-blue-50 border-blue-100',
      onClick: () => onFilterDepartment?.('All'),
    },
    {
      id: 'kpi-assigned-tasks',
      title: 'Assigned Work Deliverables',
      value: kpis.assignedTasksCount,
      subtext: 'Active CRM assignments',
      icon: CheckSquare,
      colorClass: 'text-amber-600 bg-amber-50 border-amber-100',
      onClick: () => {},
    },
    {
      id: 'kpi-team-activity',
      title: 'CRM Work Activities',
      value: kpis.teamActivitiesTodayCount,
      subtext: 'Audit interactions logged',
      icon: Activity,
      colorClass: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      onClick: () => {},
    },
  ];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              onClick={card.onClick}
              className="bg-white/80 hover:bg-white rounded-xl p-3 sm:p-4 border border-slate-200/80 hover:border-slate-300 shadow-xs transition-all text-left cursor-pointer"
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
                {card.subtext}
              </p>
            </div>
          );
        })}
      </div>

      {/* Transparency Note */}
      <div className="flex items-start gap-2 px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200/60 text-[11px] text-slate-500">
        <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-700">Notice on CRM Work Activity:</span> Team activity metrics reflect operational CRM events (customer calls, meetings, proposal discussions, deal updates) and do not represent formal payroll attendance or timesheet hours.
        </div>
      </div>
    </div>
  );
}

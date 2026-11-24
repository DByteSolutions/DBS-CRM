'use client';

import React from 'react';
import {
  Calendar,
  Clock,
  Video,
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Info,
} from 'lucide-react';
import { CalendarKpis } from '@/types/calendar';

interface CalendarKpiCardsProps {
  kpis: CalendarKpis;
  onFilterClick?: (type: 'today' | 'meetings' | 'followUps' | 'overdue' | 'tasksThisWeek' | 'completed') => void;
}

export function CalendarKpiCards({ kpis, onFilterClick }: CalendarKpiCardsProps) {
  const cards = [
    {
      id: 'kpi-today-events',
      title: "Today's Events",
      value: kpis.todayEvents,
      subtext: 'Scheduled for 24 Nov',
      icon: Calendar,
      colorClass: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      actionType: 'today' as const,
    },
    {
      id: 'kpi-upcoming-meetings',
      title: 'Upcoming Meetings',
      value: kpis.upcomingMeetings,
      subtext: 'Client & team calls',
      icon: Video,
      colorClass: 'text-blue-600 bg-blue-50 border-blue-100',
      actionType: 'meetings' as const,
    },
    {
      id: 'kpi-follow-ups-today',
      title: 'Follow-ups Due Today',
      value: kpis.followUpsDueToday,
      subtext: 'Lead & client agendas',
      icon: Clock,
      colorClass: 'text-amber-600 bg-amber-50 border-amber-100',
      actionType: 'followUps' as const,
    },
    {
      id: 'kpi-overdue-actions',
      title: 'Overdue Actions',
      value: kpis.overdueActions,
      subtext: 'Past due date items',
      icon: AlertTriangle,
      colorClass: 'text-red-600 bg-red-50 border-red-100',
      actionType: 'overdue' as const,
    },
    {
      id: 'kpi-tasks-this-week',
      title: 'Tasks Due This Week',
      value: kpis.tasksDueThisWeek,
      subtext: 'Workflow deliverables',
      icon: CheckSquare,
      colorClass: 'text-purple-600 bg-purple-50 border-purple-100',
      actionType: 'tasksThisWeek' as const,
    },
    {
      id: 'kpi-completed-actions',
      title: 'Completed Actions',
      value: kpis.completedScheduledActions,
      subtext: 'Executed commitments',
      icon: CheckCircle2,
      colorClass: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      actionType: 'completed' as const,
    },
  ];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              onClick={() => onFilterClick?.(card.actionType)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onFilterClick?.(card.actionType);
                }
              }}
              className="bg-white rounded-xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all text-left group cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
                  {card.title}
                </span>
                <div className={`p-1.5 rounded-lg border ${card.colorClass} group-hover:scale-105 transition-transform`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>

              <div className="space-y-0.5">
                <p className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                  {card.value}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {card.subtext}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Date & Invariant Clarification Banner */}
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/70 text-[11px] text-slate-500">
        <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
        <span>
          Calendar schedules are calculated in IST (<strong className="text-slate-700">Asia/Kolkata</strong>). Completed and cancelled items are permanently excluded from overdue counts.
        </span>
      </div>
    </div>
  );
}

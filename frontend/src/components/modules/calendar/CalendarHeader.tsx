'use client';

import React from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  LayoutGrid,
  Columns,
  List,
  Users,
  User,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CalendarViewType, CalendarScope } from '@/types/calendar';

interface CalendarHeaderProps {
  currentPeriodLabel: string;
  viewMode: CalendarViewType;
  onViewModeChange: (view: CalendarViewType) => void;
  calendarScope: CalendarScope;
  onCalendarScopeChange: (scope: CalendarScope) => void;
  onPrevPeriod: () => void;
  onNextPeriod: () => void;
  onToday: () => void;
  onOpenScheduleModal: () => void;
  canViewTeamCalendar: boolean;
}

export function CalendarHeader({
  currentPeriodLabel,
  viewMode,
  onViewModeChange,
  calendarScope,
  onCalendarScopeChange,
  onPrevPeriod,
  onNextPeriod,
  onToday,
  onOpenScheduleModal,
  canViewTeamCalendar,
}: CalendarHeaderProps) {
  return (
    <div className="space-y-4">
      {/* Top Banner Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight flex items-center gap-2">
              <Calendar className="w-6 h-6 text-indigo-600" />
              <span>Calendar & Scheduling</span>
            </h1>
            <Badge variant="purple" size="sm">Productivity</Badge>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              IST • Asia/Kolkata
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Plan meetings, manage follow-ups and keep track of important deadlines.
          </p>
        </div>

        {/* Action Button */}
        <div className="flex items-center gap-2.5">
          <Button
            variant="primary"
            size="md"
            onClick={onOpenScheduleModal}
            className="shadow-sm font-semibold text-xs gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Event</span>
          </Button>
        </div>
      </div>

      {/* Navigation Controls, Scope & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-xs">
        {/* Date Navigation (Today, Prev, Next, Label) */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={onToday}
            className="text-xs font-semibold px-3 py-1.5 h-auto hover:bg-slate-50"
          >
            Today
          </Button>

          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={onPrevPeriod}
              className="p-1.5 hover:bg-slate-200/80 text-slate-600 rounded-l-lg transition-colors"
              title="Previous period"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNextPeriod}
              className="p-1.5 hover:bg-slate-200/80 text-slate-600 rounded-r-lg transition-colors border-l border-slate-200"
              title="Next period"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <span className="text-sm sm:text-base font-bold text-navy-900 px-2 tracking-tight">
            {currentPeriodLabel}
          </span>
        </div>

        {/* Scope (My vs Team) and View Switcher (Month, Week, Agenda) */}
        <div className="flex items-center gap-2.5 flex-wrap self-end sm:self-auto">
          {/* Calendar Scope Switcher */}
          {canViewTeamCalendar && (
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => onCalendarScopeChange('my_calendar')}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-all ${
                  calendarScope === 'my_calendar'
                    ? 'bg-white text-navy-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>My Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => onCalendarScopeChange('team_calendar')}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-all ${
                  calendarScope === 'team_calendar'
                    ? 'bg-white text-navy-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Team Calendar</span>
              </button>
            </div>
          )}

          {/* View Mode Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => onViewModeChange('month')}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-all ${
                viewMode === 'month'
                  ? 'bg-white text-navy-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Monthly Calendar Grid"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Month</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('week')}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-all ${
                viewMode === 'week'
                  ? 'bg-white text-navy-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Weekly Time Grid"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Week</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('agenda')}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-all ${
                viewMode === 'agenda'
                  ? 'bg-white text-navy-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Chronological Agenda"
            >
              <List className="w-3.5 h-3.5" />
              <span>Agenda</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

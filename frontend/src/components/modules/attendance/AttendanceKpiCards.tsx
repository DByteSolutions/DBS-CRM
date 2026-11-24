/**
 * Dream Byte Solutions — Daily Attendance KPI Summary Cards
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React from 'react';
import {
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarOff,
  HelpCircle,
  Coffee,
  AlertCircle,
  Percent,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { AttendanceStatus } from '@/types/attendance';

interface AttendanceKpiCardsProps {
  onStatusCardClick?: (status: AttendanceStatus | 'All') => void;
}

export function AttendanceKpiCards({ onStatusCardClick }: AttendanceKpiCardsProps) {
  const { dailyKpis, selectedDate } = useAttendance();

  const cards = [
    {
      id: 'eligible',
      title: 'Eligible Employees',
      value: dailyKpis.totalEligibleEmployees,
      subtitle: 'Enrolled staff active on date',
      icon: Users,
      color: 'slate',
      statusTarget: 'All' as const,
    },
    {
      id: 'present',
      title: 'Present',
      value: dailyKpis.presentCount,
      subtitle: `${dailyKpis.lateArrivalCount} recorded with late arrival`,
      icon: CheckCircle2,
      color: 'emerald',
      statusTarget: 'Present' as const,
    },
    {
      id: 'absent',
      title: 'Absent',
      value: dailyKpis.absentCount,
      subtitle: 'Unscheduled absence without leave',
      icon: XCircle,
      color: 'rose',
      statusTarget: 'Absent' as const,
    },
    {
      id: 'half_day',
      title: 'Half Day',
      value: dailyKpis.halfDayCount,
      subtitle: 'Partial scheduled duration',
      icon: Clock,
      color: 'amber',
      statusTarget: 'Half Day' as const,
    },
    {
      id: 'on_leave',
      title: 'On Leave',
      value: dailyKpis.leaveCount,
      subtitle: 'Recorded leave classification',
      icon: CalendarOff,
      color: 'blue',
      statusTarget: 'On Leave' as const,
    },
    {
      id: 'not_marked',
      title: 'Not Marked',
      value: dailyKpis.notMarkedCount,
      subtitle: 'Pending HR register recording',
      icon: HelpCircle,
      color: dailyKpis.notMarkedCount > 0 ? 'orange' : 'slate',
      statusTarget: 'Not Marked' as const,
    },
  ];

  return (
    <div className="space-y-3">
      {/* 6 Core KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((card) => {
          const Icon = card.icon;

          const colorClasses = {
            emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
            rose: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
            amber: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
            blue: 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/20',
            orange: 'bg-amber-100/70 text-amber-900 border-amber-300 ring-amber-600/20',
            slate: 'bg-slate-50 text-slate-700 border-slate-200 ring-slate-500/20',
          }[card.color];

          return (
            <div
              key={card.id}
              onClick={() => onStatusCardClick?.(card.statusTarget)}
              className="bg-white rounded-xl border border-slate-200 shadow-2xs p-3.5 hover:shadow-xs transition cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
                  {card.title}
                </span>
                <div className={`p-1.5 rounded-lg border ${colorClasses}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="mt-2">
                <div className="text-xl font-bold text-slate-900">{card.value}</div>
                <div className="text-[10px] text-slate-500 mt-0.5 truncate">{card.subtitle}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Secondary Contextual Summary Strip */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <Percent className="w-3.5 h-3.5 text-indigo-600" />
            Register Completion:{' '}
            <strong className="text-slate-900 font-bold">
              {dailyKpis.completionPercentage}%
            </strong>
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Late Arrivals:{' '}
            <strong className="text-slate-900 font-bold">
              {dailyKpis.lateArrivalCount} staff
            </strong>
          </span>
          {dailyKpis.weeklyOffCount > 0 && (
            <span className="flex items-center gap-1.5">
              <Coffee className="w-3.5 h-3.5 text-slate-500" />
              Weekly Off Schedule:{' '}
              <strong className="text-slate-900 font-bold">
                {dailyKpis.weeklyOffCount}
              </strong>
            </span>
          )}
          {dailyKpis.holidayCount > 0 && (
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-purple-600" />
              Holiday Recognized:{' '}
              <strong className="text-slate-900 font-bold">
                {dailyKpis.holidayCount}
              </strong>
            </span>
          )}
        </div>

        <div className="text-[11px] text-slate-500">
          Selected Date: <strong className="text-slate-700 font-mono">{selectedDate}</strong>
        </div>
      </div>
    </div>
  );
}

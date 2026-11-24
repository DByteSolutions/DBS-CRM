'use client';

import React from 'react';
import {
  Clock,
  Video,
  CheckCircle2,
  AlertTriangle,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { UnifiedCalendarItem } from '@/types/calendar';
import { timeToMinutes } from '@/lib/calendarSelectors';
import { CANONICAL_TODAY_STR } from '@/lib/calendarSelectors';

interface CalendarWeekViewProps {
  weekDates: string[]; // 7 dates [YYYY-MM-DD, ...]
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  items: UnifiedCalendarItem[];
  onItemClick: (item: UnifiedCalendarItem) => void;
  onTimeSlotClick: (dateStr: string, time: string) => void;
}

export function CalendarWeekView({
  weekDates,
  selectedDate,
  onSelectDate,
  items,
  onItemClick,
  onTimeSlotClick,
}: CalendarWeekViewProps) {
  const timeSlots = [
    '08:00 AM',
    '09:00 AM',
    '10:00 AM',
    '11:00 AM',
    '12:00 PM',
    '01:00 PM',
    '02:00 PM',
    '03:00 PM',
    '04:00 PM',
    '05:00 PM',
    '06:00 PM',
    '07:00 PM',
  ];

  const weekDayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Separate all-day/deadlines from timed events
  const allDayItemsByDate: Record<string, UnifiedCalendarItem[]> = {};
  const timedItemsByDate: Record<string, UnifiedCalendarItem[]> = {};

  for (const date of weekDates) {
    allDayItemsByDate[date] = [];
    timedItemsByDate[date] = [];
  }

  for (const item of items) {
    if (weekDates.includes(item.date)) {
      if (item.isAllDay || !item.startTime) {
        allDayItemsByDate[item.date]?.push(item);
      } else {
        timedItemsByDate[item.date]?.push(item);
      }
    }
  }

  const getItemColor = (item: UnifiedCalendarItem) => {
    if (item.status === 'Completed') {
      return 'bg-emerald-50 text-emerald-800 border-emerald-300';
    }
    if (item.status === 'Cancelled') {
      return 'bg-slate-100 text-slate-400 border-slate-200 line-through';
    }
    switch (item.type) {
      case 'Meeting':
      case 'Client Call':
        return 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100';
      case 'Lead Follow-up':
      case 'Deal Follow-up':
        return 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100';
      case 'Task Deadline':
        return 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100';
      case 'Project Deadline':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100';
      default:
        return 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
      {/* Week Header Row */}
      <div className="grid grid-cols-8 border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
        <div className="p-2.5 text-center text-[11px] text-slate-400 font-bold uppercase tracking-wider border-r border-slate-200">
          Time
        </div>
        {weekDates.map((dateStr, idx) => {
          const isToday = dateStr === CANONICAL_TODAY_STR;
          const isSelected = selectedDate === dateStr;
          const dayNumber = dateStr.split('-')[2];

          return (
            <div
              key={dateStr}
              onClick={() => onSelectDate(dateStr)}
              className={`p-2 text-center cursor-pointer transition-colors border-r border-slate-200 last:border-r-0 ${
                isSelected
                  ? 'bg-indigo-50/80 text-indigo-900 font-bold'
                  : 'hover:bg-slate-100/60'
              }`}
            >
              <div className="text-[10px] uppercase font-bold text-slate-400">
                {weekDayNames[idx]}
              </div>
              <div
                className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center text-xs font-bold my-0.5 ${
                  isToday
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : isSelected
                    ? 'bg-indigo-200 text-indigo-800'
                    : 'text-slate-800'
                }`}
              >
                {dayNumber}
              </div>
            </div>
          );
        })}
      </div>

      {/* All-Day / Deadlines Row */}
      <div className="grid grid-cols-8 border-b border-slate-200/90 bg-slate-50/30 text-xs">
        <div className="p-2 text-center text-[10px] uppercase font-bold text-slate-400 border-r border-slate-200 flex items-center justify-center">
          All-Day / Due
        </div>
        {weekDates.map((dateStr) => {
          const allDayItems = allDayItemsByDate[dateStr] || [];

          return (
            <div
              key={`allday-${dateStr}`}
              className="p-1 border-r border-slate-100 last:border-r-0 min-h-[44px] space-y-1"
            >
              {allDayItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onItemClick(item)}
                  className={`w-full text-left p-1 rounded text-[10px] font-semibold border truncate block transition-all ${getItemColor(
                    item
                  )}`}
                  title={item.title}
                >
                  {item.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      {/* Hourly Time Slots Matrix */}
      <div className="divide-y divide-slate-100 overflow-y-auto max-h-[600px] scrollbar-thin">
        {timeSlots.map((slotTime) => {
          const slotStartMins = timeToMinutes(slotTime) ?? 0;
          const slotEndMins = slotStartMins + 60;

          return (
            <div key={slotTime} className="grid grid-cols-8 min-h-[58px]">
              {/* Left Column: Time Label */}
              <div className="p-2 text-center text-[10px] font-mono text-slate-400 border-r border-slate-100 select-none">
                {slotTime}
              </div>

              {/* 7 Day Slots */}
              {weekDates.map((dateStr) => {
                const dayTimedEvents = timedItemsByDate[dateStr] || [];
                // Filter events that fall in this hour slot
                const matchingEvents = dayTimedEvents.filter((evt) => {
                  const evtStartMins = timeToMinutes(evt.startTime);
                  if (evtStartMins === null) return false;
                  return evtStartMins >= slotStartMins && evtStartMins < slotEndMins;
                });

                return (
                  <div
                    key={`${dateStr}-${slotTime}`}
                    onClick={() => onTimeSlotClick(dateStr, slotTime)}
                    className="p-1 border-r border-slate-100 last:border-r-0 hover:bg-slate-50/70 transition-colors cursor-pointer relative group space-y-1"
                    title={`Click to schedule at ${slotTime} on ${dateStr}`}
                  >
                    {matchingEvents.map((item) => (
                      <div
                        key={item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onItemClick(item);
                        }}
                        className={`p-1.5 rounded-lg border text-[11px] font-semibold shadow-2xs space-y-0.5 cursor-pointer transition-all ${getItemColor(
                          item
                        )}`}
                      >
                        <div className="flex items-center justify-between text-[9px] font-bold opacity-80">
                          <span>{item.startTime}</span>
                          {item.locationOrPlatform && <span>• {item.locationOrPlatform}</span>}
                        </div>
                        <p className="line-clamp-2 leading-tight">{item.title}</p>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Video,
  CheckCircle2,
  AlertTriangle,
  Plus,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';
import { UnifiedCalendarItem, CalendarEventType } from '@/types/calendar';
import { buildMonthGrid, CalendarDayCell } from '@/lib/calendarSelectors';
import { Badge } from '@/components/ui/Badge';

interface CalendarMonthViewProps {
  year: number;
  monthIndex: number; // 0 to 11
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (dateStr: string) => void;
  items: UnifiedCalendarItem[];
  onItemClick: (item: UnifiedCalendarItem) => void;
  onQuickScheduleDate: (dateStr: string) => void;
  weeklyOffDays?: number[]; // day indexes (0=Sun, 1=Mon, ..., 6=Sat)
}

export function CalendarMonthView({
  year,
  monthIndex,
  selectedDate,
  onSelectDate,
  items,
  onItemClick,
  onQuickScheduleDate,
  weeklyOffDays = [0],
}: CalendarMonthViewProps) {
  const [modalDateEvents, setModalDateEvents] = useState<{ date: string; events: UnifiedCalendarItem[] } | null>(null);

  const gridCells = buildMonthGrid(year, monthIndex, weeklyOffDays);
  const weekDayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Map items by date for efficient cell lookup
  const itemsByDate: Record<string, UnifiedCalendarItem[]> = {};
  for (const item of items) {
    if (!itemsByDate[item.date]) {
      itemsByDate[item.date] = [];
    }
    itemsByDate[item.date].push(item);
  }

  const getItemChipColor = (item: UnifiedCalendarItem) => {
    if (item.status === 'Completed') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (item.status === 'Cancelled') {
      return 'bg-slate-100 text-slate-400 border-slate-200 line-through';
    }
    switch (item.type) {
      case 'Meeting':
      case 'Client Call':
        return 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100';
      case 'Lead Follow-up':
      case 'Deal Follow-up':
        return 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100';
      case 'Task Deadline':
        return 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100';
      case 'Project Deadline':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100';
      case 'Team Meeting':
        return 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden space-y-0">
      {/* Weekday Column Headers */}
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-center text-xs font-bold text-slate-600 uppercase py-2.5 tracking-wider">
        {weekDayHeaders.map((day, idx) => (
          <div key={day} className={idx === 0 || idx === 6 ? 'text-slate-400' : ''}>
            {day}
          </div>
        ))}
      </div>

      {/* Monthly Days 7x5 or 7x6 Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
        {gridCells.map((cell) => {
          const dayEvents = itemsByDate[cell.dateStr] || [];
          const isSelected = selectedDate === cell.dateStr;
          const visibleEvents = dayEvents.slice(0, 3);
          const hiddenCount = dayEvents.length - 3;

          return (
            <div
              key={cell.dateStr}
              tabIndex={0}
              role="button"
              aria-label={`Select date ${cell.dateStr}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDate(cell.dateStr);
                }
              }}
              onClick={() => onSelectDate(cell.dateStr)}
              className={`min-h-[110px] sm:min-h-[130px] p-1.5 sm:p-2 transition-all flex flex-col justify-between group cursor-pointer relative ${
                !cell.isCurrentMonth
                  ? 'bg-slate-50/40 text-slate-400'
                  : cell.isWeeklyOff
                  ? 'bg-slate-100 text-slate-500'
                  : 'bg-white text-slate-800'
              } ${
                isSelected
                  ? 'ring-2 ring-indigo-500/80 bg-indigo-50/20 z-10'
                  : 'hover:bg-slate-50/70 focus:outline-hidden focus:ring-2 focus:ring-indigo-400'
              }`}
            >
              {/* Day Header Row */}
              <div className="flex items-center justify-between">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    cell.isToday
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : isSelected
                      ? 'bg-indigo-100 text-indigo-800'
                      : 'text-slate-700'
                  }`}
                >
                  {cell.dayNumber}
                </span>

                {/* Quick Add Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickScheduleDate(cell.dateStr);
                  }}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-0.5 rounded text-slate-400 hover:text-indigo-600 hover:bg-slate-100 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  title={`Schedule event on ${cell.dateStr}`}
                  aria-label={`Schedule event on ${cell.dateStr}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Event Chips List */}
              <div className="space-y-1 my-1 flex-1 overflow-hidden">
                {visibleEvents.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onItemClick(item);
                    }}
                    className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold border truncate flex items-center gap-1 transition-all ${getItemChipColor(
                      item
                    )}`}
                    title={`${item.title} (${item.startTime || 'All Day'})`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                    <span className="truncate">{item.title}</span>
                  </button>
                ))}

                {hiddenCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalDateEvents({ date: cell.dateStr, events: dayEvents });
                    }}
                    className="text-[10px] font-bold text-indigo-600 hover:underline px-1 block"
                  >
                    + {hiddenCount} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* "+ N more" Day Schedule Modal */}
      {modalDateEvents && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/40 backdrop-blur-xs p-4 animate-in fade-in-50"
        >
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600" />
                <span>Events for {modalDateEvents.date}</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalDateEvents(null)}
                className="text-slate-400 hover:text-slate-600 text-xs font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2 divide-y divide-slate-100 scrollbar-thin">
              {modalDateEvents.events.map((evt) => (
                <div
                  key={evt.id}
                  onClick={() => {
                    setModalDateEvents(null);
                    onItemClick(evt);
                  }}
                  className="pt-2 first:pt-0 cursor-pointer hover:bg-slate-50 p-2 rounded-lg transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-navy-900">{evt.title}</span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {evt.startTime || 'All Day'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-indigo-600">{evt.type}</span>
                    {evt.locationOrPlatform && <span>• {evt.locationOrPlatform}</span>}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const date = modalDateEvents.date;
                  setModalDateEvents(null);
                  onQuickScheduleDate(date);
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                + Schedule on this date
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

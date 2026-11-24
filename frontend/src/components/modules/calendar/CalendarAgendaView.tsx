'use client';

import React from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  Video,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  MapPin,
  User,
  Plus,
  Check,
} from 'lucide-react';
import { UnifiedCalendarItem, CalendarEventType } from '@/types/calendar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDisplayDate } from '@/lib/taskSelectors';
import { CANONICAL_TODAY_STR } from '@/lib/calendarSelectors';

interface CalendarAgendaViewProps {
  items: UnifiedCalendarItem[];
  onItemClick: (item: UnifiedCalendarItem) => void;
  onCompleteItem: (itemId: string) => void;
  onOpenScheduleModal: () => void;
}

export function CalendarAgendaView({
  items,
  onItemClick,
  onCompleteItem,
  onOpenScheduleModal,
}: CalendarAgendaViewProps) {
  // Group events by date
  const groupedItems: Record<string, UnifiedCalendarItem[]> = {};
  for (const item of items) {
    if (!groupedItems[item.date]) {
      groupedItems[item.date] = [];
    }
    groupedItems[item.date].push(item);
  }

  const sortedDates = Object.keys(groupedItems).sort((a, b) => a.localeCompare(b));

  const getTypeBadge = (type: CalendarEventType) => {
    switch (type) {
      case 'Meeting':
      case 'Client Call':
        return <Badge variant="info" size="sm">{type}</Badge>;
      case 'Lead Follow-up':
      case 'Deal Follow-up':
        return <Badge variant="warning" size="sm">{type}</Badge>;
      case 'Task Deadline':
        return <Badge variant="purple" size="sm">Task Due</Badge>;
      case 'Project Deadline':
        return <Badge variant="purple" size="sm">Milestone</Badge>;
      case 'Team Meeting':
        return <Badge variant="default" size="sm">Team Sync</Badge>;
      default:
        return <Badge variant="default" size="sm">{type}</Badge>;
    }
  };

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-xs space-y-3">
        <div className="w-12 h-12 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto text-indigo-600">
          <Calendar className="w-6 h-6" />
        </div>
        <h3 className="text-sm sm:text-base font-bold text-navy-900">
          No scheduled agenda items
        </h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          No meetings, follow-ups or task deadlines match your selected filter criteria.
        </p>
        <Button
          variant="primary"
          size="sm"
          onClick={onOpenScheduleModal}
          className="gap-1.5 font-semibold text-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule an Event</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {sortedDates.map((dateStr) => {
        const dayEvents = groupedItems[dateStr];
        const isToday = dateStr === CANONICAL_TODAY_STR;

        return (
          <div key={dateStr} className="space-y-3">
            {/* Date Group Header */}
            <div className="flex items-center gap-2.5 pb-1 border-b border-slate-200">
              <span className="text-xs sm:text-sm font-bold text-navy-900 tracking-tight">
                {formatDisplayDate(dateStr)}
              </span>
              {isToday && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white shadow-2xs">
                  Today
                </span>
              )}
              <span className="text-xs text-slate-400 font-mono">
                ({dayEvents.length} {dayEvents.length === 1 ? 'item' : 'items'})
              </span>
            </div>

            {/* Agenda Item Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dayEvents.map((item) => {
                const isCompleted = item.status === 'Completed';

                return (
                  <div
                    key={item.id}
                    onClick={() => onItemClick(item)}
                    className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all flex flex-col justify-between gap-3 group cursor-pointer"
                  >
                    <div className="space-y-2">
                      {/* Top Badges Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {getTypeBadge(item.type)}
                          {item.priority === 'Urgent' && (
                            <Badge variant="danger" size="sm">Urgent</Badge>
                          )}
                          {isCompleted && (
                            <Badge variant="success" size="sm">Done</Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-1 text-xs font-semibold text-slate-500">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {item.isAllDay ? 'All Day' : item.startTime || 'Scheduled'}
                            {item.endTime ? ` - ${item.endTime}` : ''}
                          </span>
                        </div>
                      </div>

                      {/* Title & Description */}
                      <div className="space-y-1">
                        <h4
                          className={`text-xs sm:text-sm font-bold group-hover:text-indigo-600 transition-colors leading-snug ${
                            isCompleted ? 'line-through text-slate-400' : 'text-navy-900'
                          }`}
                        >
                          {item.title}
                        </h4>
                        {item.description && (
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        )}
                      </div>

                      {/* Location / Meeting link */}
                      {item.locationOrPlatform && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-600">
                          {item.meetingUrl ? (
                            <a
                              href={item.meetingUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 hover:underline font-medium"
                            >
                              <Video className="w-3.5 h-3.5 text-indigo-500" />
                              <span>{item.locationOrPlatform}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <div className="inline-flex items-center gap-1 text-slate-500">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              <span>{item.locationOrPlatform}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Related CRM record chip */}
                      {item.relatedRecord && (
                        <div className="text-[11px] text-slate-500 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100 flex items-center justify-between">
                          <span className="font-semibold text-slate-600 truncate">
                            {item.relatedRecord.module}: {item.relatedRecord.name}
                          </span>
                          {item.relatedRecord.href && (
                            <Link
                              href={item.relatedRecord.href}
                              onClick={(e) => e.stopPropagation()}
                              className="text-indigo-600 hover:underline font-bold text-[10px] uppercase ml-1 shrink-0"
                            >
                              View
                            </Link>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bottom Row: Assignee & Action */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-medium text-slate-700">
                          {item.organizerOrAssigneeName}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {item.canComplete && !isCompleted && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCompleteItem(item.id);
                            }}
                            className="text-[11px] py-0.5 px-2 h-auto text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>Complete</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

'use client';

import React from 'react';
import {
  History,
  CheckCircle2,
  Clock,
  PlayCircle,
  AlertTriangle,
  RotateCcw,
  User,
  MessageSquare,
  Edit2,
  ArrowRight,
} from 'lucide-react';
import { TaskActivityEvent, TaskActivityAction } from '@/types/tasks';

interface TaskActivityTimelineProps {
  activities: TaskActivityEvent[];
}

export function TaskActivityTimeline({ activities }: TaskActivityTimelineProps) {
  const getActionBadge = (action: TaskActivityAction) => {
    switch (action) {
      case 'Task Completed':
        return {
          icon: CheckCircle2,
          color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
        };
      case 'Task Reopened':
        return {
          icon: RotateCcw,
          color: 'text-amber-600 bg-amber-50 border-amber-200',
        };
      case 'Task Reassigned':
      case 'Task Assigned':
        return {
          icon: User,
          color: 'text-blue-600 bg-blue-50 border-blue-200',
        };
      case 'Priority Changed':
      case 'Due Date Modified':
        return {
          icon: Clock,
          color: 'text-purple-600 bg-purple-50 border-purple-200',
        };
      case 'Comment Added':
        return {
          icon: MessageSquare,
          color: 'text-slate-600 bg-slate-50 border-slate-200',
        };
      case 'Task Created':
      default:
        return {
          icon: History,
          color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
        };
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h4 className="text-xs sm:text-sm font-bold text-navy-900 flex items-center gap-2">
          <History className="w-4 h-4 text-indigo-600" />
          <span>Audit Activity History</span>
        </h4>
        <span className="text-[11px] text-slate-400 font-mono">
          Append-only • Chronological
        </span>
      </div>

      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {activities.map((event) => {
          const config = getActionBadge(event.action);
          const Icon = config.icon;

          return (
            <div key={event.id} className="relative space-y-1">
              {/* Dot Icon */}
              <div
                className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full border flex items-center justify-center ${config.color}`}
              >
                <Icon className="w-2.5 h-2.5" />
              </div>

              {/* Event Content */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-xs font-bold text-navy-900">
                  {event.action}
                </span>
                <span className="text-[10px] text-slate-400">
                  {event.timestamp}
                </span>
              </div>

              <div className="text-xs text-slate-600">
                <span className="font-medium text-slate-800">
                  {event.actorName}
                </span>
                {event.previousValue && event.newValue && (
                  <span className="text-slate-500 ml-1">
                    changed from <strong className="text-slate-700">{event.previousValue}</strong> to{' '}
                    <strong className="text-indigo-700">{event.newValue}</strong>
                  </span>
                )}
                {event.note && (
                  <p className="text-[11px] text-slate-500 mt-0.5 italic">
                    &quot;{event.note}&quot;
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

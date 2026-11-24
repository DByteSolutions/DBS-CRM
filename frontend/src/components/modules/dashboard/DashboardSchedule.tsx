import React from 'react';
import Link from 'next/link';
import { Calendar, Clock, Video, ArrowRight, MapPin } from 'lucide-react';
import { DashboardScheduleEvent } from '@/mocks/dashboard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';

interface DashboardScheduleProps {
  events: DashboardScheduleEvent[];
}

export function DashboardSchedule({ events }: DashboardScheduleProps) {
  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div className="space-y-0.5">
          <CardTitle className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <span>Upcoming Schedule & Meetings</span>
          </CardTitle>
          <p className="text-xs text-slate-500">Client appointments, follow-ups and milestone deadlines</p>
        </div>

        <Link
          href="/calendar"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors flex-shrink-0"
        >
          <span>Open Calendar</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </CardHeader>

      <CardContent className="p-0 flex-1">
        <div className="divide-y divide-slate-100">
          {events.map((evt) => (
            <div
              key={evt.id}
              className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-full font-bold text-[10px] uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                    {evt.type}
                  </span>
                  <span className="font-semibold text-slate-600">{evt.date}</span>
                  <span className="text-slate-300">•</span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {evt.time}
                  </span>
                </div>

                <Link
                  href={evt.href}
                  className="text-xs sm:text-sm font-semibold text-navy-900 group-hover:text-indigo-600 transition-colors block"
                >
                  {evt.title}
                </Link>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  {evt.locationOrPlatform && (
                    <span className="flex items-center gap-1 font-medium text-slate-600">
                      <Video className="w-3 h-3 text-indigo-500" />
                      {evt.locationOrPlatform}
                    </span>
                  )}
                  {evt.participants.length > 0 && (
                    <span>With: {evt.participants.join(', ')}</span>
                  )}
                </div>
              </div>

              <Link
                href={evt.href}
                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors self-start sm:self-center flex-shrink-0"
                title="View Event Details"
              >
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

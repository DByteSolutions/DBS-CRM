'use client';

import React from 'react';
import {
  Clock,
  MessageSquare,
  Phone,
  Mail,
  Users,
  FileText,
  Calendar,
  AlertCircle,
  Plus,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { Client, ClientActivity } from '@/types/clients';
import { Button } from '@/components/ui/Button';

interface ClientActivityTimelineProps {
  client: Client;
  onOpenNoteModal: () => void;
}

export function ClientActivityTimeline({
  client,
  onOpenNoteModal,
}: ClientActivityTimelineProps) {
  // Sort activities chronologically (newest first)
  const activities = client.activities;

  const getChannelIcon = (channel?: string) => {
    switch (channel) {
      case 'Phone Call':
        return <Phone className="w-3.5 h-3.5 text-blue-600" />;
      case 'Meeting':
        return <Users className="w-3.5 h-3.5 text-purple-600" />;
      case 'WhatsApp':
        return <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />;
      case 'Email':
        return <Mail className="w-3.5 h-3.5 text-amber-600" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-indigo-600" />;
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>Activity & Communication Timeline</span>
          </h3>
          <p className="text-xs text-slate-500">
            Chronological audit trail of stakeholder calls, meetings, notes, and milestones.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onOpenNoteModal}
          className="text-indigo-600 border-indigo-200 hover:bg-indigo-50"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Add Note / Interaction
        </Button>
      </div>

      {/* Timeline Stream */}
      {activities.length === 0 ? (
        <div className="text-center py-8 text-slate-400 text-xs">
          No interaction history recorded yet. Add the first note above.
        </div>
      ) : (
        <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {activities.map((act) => (
            <div key={act.id} className="relative group">
              {/* Timeline Pin Indicator */}
              <div className="absolute -left-6 top-1.5 w-5 h-5 rounded-full bg-white border-2 border-indigo-500 flex items-center justify-center shadow-xs">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
              </div>

              {/* Event Content Card */}
              <div className="bg-slate-50/80 hover:bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 transition-colors space-y-2">
                {/* Event Header: Action & Timestamp */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="p-1 rounded-md bg-white border border-slate-200 shadow-2xs">
                      {getChannelIcon(act.channel)}
                    </span>
                    <span className="font-bold text-navy-900 text-xs sm:text-sm">
                      {act.action}
                    </span>
                    {act.channel && (
                      <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-slate-200 text-slate-700">
                        {act.channel}
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                    {act.timestamp}
                  </span>
                </div>

                {/* Actor Attribution */}
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <span className="font-semibold text-slate-700">{act.actor}</span>
                  <span>•</span>
                  <span>{act.actorRole}</span>
                </div>

                {/* Details Body */}
                {act.details && (
                  <p className="text-xs text-slate-700 leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200/60">
                    {act.details}
                  </p>
                )}

                {/* Next Action & Follow-up Badges */}
                {(act.nextAction || act.followUpDate) && (
                  <div className="flex items-center gap-2 flex-wrap pt-1 text-[11px]">
                    {act.nextAction && (
                      <div className="inline-flex items-center gap-1 text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md font-medium border border-indigo-100">
                        <ArrowRight className="w-3 h-3 text-indigo-500" />
                        <span>Next Action: {act.nextAction}</span>
                      </div>
                    )}
                    {act.followUpDate && (
                      <div className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md font-medium border border-amber-200">
                        <Calendar className="w-3 h-3 text-amber-600" />
                        <span>Follow-up: {act.followUpDate}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

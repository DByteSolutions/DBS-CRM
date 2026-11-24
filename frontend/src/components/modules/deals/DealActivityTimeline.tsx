'use client';

import React from 'react';
import {
  Clock,
  Phone,
  Mail,
  Users,
  MessageSquare,
  FileText,
  TrendingUp,
  DollarSign,
  Plus,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Calendar,
} from 'lucide-react';
import { Deal, DealTimelineEntry } from '@/types/deals';
import { Button } from '@/components/ui/Button';
import { formatINR } from '@/lib/currency';

interface DealActivityTimelineProps {
  deal: Deal;
  onOpenUpdateModal: () => void;
}

export function DealActivityTimeline({
  deal,
  onOpenUpdateModal,
}: DealActivityTimelineProps) {
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'Phone Call':
        return <Phone className="w-3.5 h-3.5 text-blue-600" />;
      case 'Meeting':
        return <Users className="w-3.5 h-3.5 text-purple-600" />;
      case 'WhatsApp':
        return <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />;
      case 'Email':
        return <Mail className="w-3.5 h-3.5 text-amber-600" />;
      case 'Stage Change':
        return <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />;
      case 'Value Update':
        return <DollarSign className="w-3.5 h-3.5 text-emerald-600" />;
      case 'Client Conversion':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-slate-600" />;
    }
  };

  const getOutcomeBadge = (outcome?: string) => {
    if (!outcome) return null;
    switch (outcome) {
      case 'Won':
        return <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">Closed Won</span>;
      case 'Lost':
        return <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">Closed Lost</span>;
      case 'Positive':
        return <span className="px-2 py-0.2 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">Positive</span>;
      case 'Needs Follow-up':
        return <span className="px-2 py-0.2 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800">Needs Follow-up</span>;
      case 'Negotiation Ongoing':
        return <span className="px-2 py-0.2 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700">Negotiation Ongoing</span>;
      default:
        return <span className="px-2 py-0.2 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">{outcome}</span>;
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-navy-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>Chronological Dealing Timeline</span>
          </h3>
          <p className="text-xs text-slate-500">
            Audit history of pricing milestones, negotiation logs, and stage transitions.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onOpenUpdateModal}
          className="text-indigo-600 border-indigo-200 hover:bg-indigo-50"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          + Add Deal Update
        </Button>
      </div>

      {/* Timeline Entries Stream */}
      {deal.timeline.length === 0 ? (
        <div className="text-center py-8 text-slate-400 text-xs">
          No dealing activities logged yet.
        </div>
      ) : (
        <div className="relative pl-6 space-y-5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {deal.timeline.map((item) => (
            <div key={item.id} className="relative group">
              {/* Timeline Pin */}
              <div className="absolute -left-6 top-1.5 w-5 h-5 rounded-full bg-white border-2 border-indigo-500 flex items-center justify-center shadow-xs">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
              </div>

              {/* Event Content Box */}
              <div className="bg-slate-50/80 hover:bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 transition-colors space-y-2">
                {/* Header: Action & Timestamp */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="p-1 rounded-md bg-white border border-slate-200 shadow-2xs">
                      {getActivityIcon(item.activityType)}
                    </span>
                    <span className="font-bold text-navy-900 text-xs sm:text-sm">
                      {item.action}
                    </span>
                    {getOutcomeBadge(item.discussionOutcome)}
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                    {item.timestamp}
                  </span>
                </div>

                {/* Actor */}
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <span className="font-semibold text-slate-700">{item.actor}</span>
                  <span>•</span>
                  <span>{item.actorRole}</span>
                </div>

                {/* Discussion Note Body */}
                {item.discussionNotes && (
                  <p className="text-xs text-slate-700 leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200/60">
                    {item.discussionNotes}
                  </p>
                )}

                {/* Stage or Value Shift Badges */}
                {(item.previousStage || item.previousValueRupees || item.nextFollowUpDate) && (
                  <div className="flex items-center gap-2 flex-wrap pt-1 text-[11px]">
                    {item.previousStage && item.newStage && (
                      <div className="inline-flex items-center gap-1 text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md font-medium border border-indigo-100">
                        <span>Stage: {item.previousStage}</span>
                        <ArrowRight className="w-3 h-3 text-indigo-500" />
                        <span className="font-bold">{item.newStage}</span>
                      </div>
                    )}
                    {item.previousValueRupees && item.newValueRupees && (
                      <div className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md font-medium border border-emerald-100">
                        <span>Value: {formatINR(item.previousValueRupees)}</span>
                        <ArrowRight className="w-3 h-3 text-emerald-600" />
                        <span className="font-bold">{formatINR(item.newValueRupees)}</span>
                      </div>
                    )}
                    {item.nextFollowUpDate && (
                      <div className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md font-medium border border-amber-200">
                        <Calendar className="w-3 h-3 text-amber-600" />
                        <span>Follow-up: {item.nextFollowUpDate}</span>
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

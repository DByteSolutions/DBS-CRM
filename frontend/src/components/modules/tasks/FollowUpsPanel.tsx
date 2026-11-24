'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Clock,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Filter,
  Check,
  Building2,
  Info,
} from 'lucide-react';
import { UnifiedFollowUp, FollowUpCategory } from '@/types/tasks';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDisplayDate } from '@/lib/taskSelectors';

interface FollowUpsPanelProps {
  followUps: UnifiedFollowUp[];
  onCompleteFollowUp: (followUpId: string) => void;
}

export function FollowUpsPanel({
  followUps,
  onCompleteFollowUp,
}: FollowUpsPanelProps) {
  const [selectedStatus, setSelectedStatus] = useState<FollowUpCategory | 'All'>('All');
  const [selectedModule, setSelectedModule] = useState<'All' | 'Lead' | 'Deal' | 'Client' | 'General'>('All');

  // Filter follow-ups
  const filteredFollowUps = useMemo(() => {
    return followUps.filter((fu) => {
      if (selectedStatus !== 'All' && fu.status !== selectedStatus) return false;
      if (selectedModule !== 'All' && fu.sourceModule !== selectedModule) return false;
      return true;
    });
  }, [followUps, selectedStatus, selectedModule]);

  const overdueCount = followUps.filter((fu) => fu.status === 'Overdue').length;
  const dueTodayCount = followUps.filter((fu) => fu.status === 'Due Today').length;
  const upcomingCount = followUps.filter((fu) => fu.status === 'Upcoming').length;
  const completedCount = followUps.filter((fu) => fu.status === 'Completed').length;

  const getSourceBadge = (source: UnifiedFollowUp['sourceModule']) => {
    switch (source) {
      case 'Lead':
        return <Badge variant="info" size="sm">Lead</Badge>;
      case 'Deal':
        return <Badge variant="purple" size="sm">Deal</Badge>;
      case 'Client':
        return <Badge variant="success" size="sm">Client</Badge>;
      case 'General':
      default:
        return <Badge variant="default" size="sm">Task</Badge>;
    }
  };

  const getStatusBadge = (status: FollowUpCategory) => {
    switch (status) {
      case 'Overdue':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200">
            <AlertTriangle className="w-3 h-3" />
            <span>Overdue</span>
          </span>
        );
      case 'Due Today':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
            <Clock className="w-3 h-3" />
            <span>Due Today</span>
          </span>
        );
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            <span>Completed</span>
          </span>
        );
      case 'Upcoming':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
            <Calendar className="w-3 h-3 text-slate-400" />
            <span>Upcoming</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Category Counters & Module Filters */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Status Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedStatus('All')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedStatus === 'All'
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({followUps.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatus('Overdue')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedStatus === 'Overdue'
                  ? 'bg-red-600 text-white'
                  : 'bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              Overdue ({overdueCount})
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatus('Due Today')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedStatus === 'Due Today'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
              }`}
            >
              Due Today ({dueTodayCount})
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatus('Upcoming')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedStatus === 'Upcoming'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              Upcoming ({upcomingCount})
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatus('Completed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedStatus === 'Completed'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              Completed ({completedCount})
            </button>
          </div>

          {/* Module Source Dropdown */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs text-slate-500 font-medium">Source:</span>
            <select
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value as any)}
              className="px-2.5 py-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Modules</option>
              <option value="Lead">Leads</option>
              <option value="Deal">Sales Pipeline (Deals)</option>
              <option value="Client">Clients</option>
              <option value="General">General Tasks</option>
            </select>
          </div>
        </div>

        {/* Integration Architecture Info Banner */}
        <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-50/60 border border-blue-100 text-[11px] text-blue-700">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>
            Unified follow-ups reflect live actions across Leads, Deals, and Clients without duplicating data. Completed follow-ups synchronize back to their source records.
          </span>
        </div>
      </div>

      {/* Follow-ups List / Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        {filteredFollowUps.length === 0 ? (
          <div className="p-8 sm:p-12 text-center text-slate-500 space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <h4 className="text-sm font-bold text-navy-900">No follow-ups in this view</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              All scheduled actions for this category are up to date. Check upcoming or all follow-ups to plan ahead.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th scope="col" className="py-3 px-4">Subject & Description</th>
                  <th scope="col" className="py-3 px-3">Source</th>
                  <th scope="col" className="py-3 px-3">Related Entity</th>
                  <th scope="col" className="py-3 px-3">Assignee</th>
                  <th scope="col" className="py-3 px-3">Scheduled Date</th>
                  <th scope="col" className="py-3 px-3">Status</th>
                  <th scope="col" className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFollowUps.map((fu) => (
                  <tr key={fu.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Subject */}
                    <td className="py-3 px-4">
                      <div className="space-y-0.5 max-w-sm">
                        <p className={`font-semibold text-xs leading-snug ${
                          fu.isCompleted ? 'line-through text-slate-400' : 'text-navy-900'
                        }`}>
                          {fu.title}
                        </p>
                        {fu.notes && (
                          <p className="text-[11px] text-slate-400 line-clamp-1">
                            {fu.notes}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Source Module */}
                    <td className="py-3 px-3">{getSourceBadge(fu.sourceModule)}</td>

                    {/* Related Entity */}
                    <td className="py-3 px-3">
                      <Link
                        href={fu.relatedEntityHref}
                        className="font-medium text-indigo-600 hover:text-indigo-800 hover:underline inline-flex items-center gap-1"
                      >
                        <span className="truncate max-w-[130px]">{fu.relatedEntityName}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </Link>
                    </td>

                    {/* Assignee */}
                    <td className="py-3 px-3">
                      <span className="font-medium text-slate-800 truncate block max-w-[110px]">
                        {fu.assignedEmployeeName}
                      </span>
                    </td>

                    {/* Scheduled Date & Time */}
                    <td className="py-3 px-3">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-slate-700 block">
                          {formatDisplayDate(fu.scheduledDate)}
                        </span>
                        {fu.scheduledTime && (
                          <span className="text-[10px] text-slate-400 block">
                            {fu.scheduledTime}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3">{getStatusBadge(fu.status)}</td>

                    {/* Action */}
                    <td className="py-3 px-4 text-right">
                      {fu.isCompleted ? (
                        <span className="text-[11px] text-emerald-600 font-semibold inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Done</span>
                        </span>
                      ) : fu.canCompleteDirectly ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onCompleteFollowUp(fu.id)}
                          className="text-[11px] py-1 px-2.5 h-auto text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Complete</span>
                        </Button>
                      ) : (
                        <Link href={fu.relatedEntityHref}>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[11px] py-1 px-2.5 h-auto gap-1"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3" />
                          </Button>
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MoreVertical,
  Calendar,
  Clock,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Building2,
  User,
  Plus,
  Eye,
  FileText,
  RotateCcw,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Deal, DealStage, DEAL_STAGES, DEFAULT_STAGE_PROBABILITIES } from '@/types/deals';
import { formatINR } from '@/lib/currency';

interface DealKanbanBoardProps {
  deals: Deal[];
  onChangeStage: (deal: Deal, newStage: DealStage) => void;
  onOpenStageModal: (deal: Deal) => void;
  onOpenUpdateModal: (deal: Deal) => void;
  onOpenWonModal: (deal: Deal) => void;
  onOpenLostModal: (deal: Deal) => void;
  onOpenCreateModal: () => void;
}

export function DealKanbanBoard({
  deals,
  onChangeStage,
  onOpenStageModal,
  onOpenUpdateModal,
  onOpenWonModal,
  onOpenLostModal,
  onOpenCreateModal,
}: DealKanbanBoardProps) {
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);

  // Group deals by stage
  const dealsByStage = React.useMemo(() => {
    const grouped: Record<DealStage, Deal[]> = {
      Qualification: [],
      Discovery: [],
      Proposal: [],
      Negotiation: [],
      Won: [],
      Lost: [],
    };
    for (const d of deals) {
      if (grouped[d.stage]) {
        grouped[d.stage].push(d);
      }
    }
    return grouped;
  }, [deals]);

  // Priority color styling
  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'Urgent':
        return <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-100 text-rose-800">Urgent</span>;
      case 'High':
        return <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">High</span>;
      case 'Medium':
        return <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-blue-100 text-blue-800">Medium</span>;
      default:
        return <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 text-slate-700">Low</span>;
    }
  };

  // Stage column styling
  const getStageHeaderStyles = (stage: DealStage) => {
    switch (stage) {
      case 'Qualification':
        return { border: 'border-slate-300', bg: 'bg-slate-50', badge: 'bg-slate-200 text-slate-700' };
      case 'Discovery':
        return { border: 'border-blue-200', bg: 'bg-blue-50/40', badge: 'bg-blue-100 text-blue-700' };
      case 'Proposal':
        return { border: 'border-indigo-200', bg: 'bg-indigo-50/40', badge: 'bg-indigo-100 text-indigo-700' };
      case 'Negotiation':
        return { border: 'border-purple-200', bg: 'bg-purple-50/40', badge: 'bg-purple-100 text-purple-700' };
      case 'Won':
        return { border: 'border-emerald-200', bg: 'bg-emerald-50/40', badge: 'bg-emerald-100 text-emerald-800' };
      case 'Lost':
        return { border: 'border-rose-200', bg: 'bg-rose-50/40', badge: 'bg-rose-100 text-rose-800' };
    }
  };

  // Drag and Drop Handlers
  const handleDragStart = (e: React.DragEvent, deal: Deal) => {
    e.dataTransfer.setData('text/plain', deal.id);
    setDraggedDealId(deal.id);
  };

  const handleDragOver = (e: React.DragEvent, stage: DealStage) => {
    e.preventDefault();
    if (dragOverStage !== stage) {
      setDragOverStage(stage);
    }
  };

  const handleDrop = (e: React.DragEvent, targetStage: DealStage) => {
    e.preventDefault();
    const dealId = e.dataTransfer.getData('text/plain');
    setDraggedDealId(null);
    setDragOverStage(null);

    const deal = deals.find((d) => d.id === dealId);
    if (!deal || deal.stage === targetStage) return;

    if (targetStage === 'Won') {
      onOpenWonModal(deal);
    } else if (targetStage === 'Lost') {
      onOpenLostModal(deal);
    } else {
      onChangeStage(deal, targetStage);
    }
  };

  return (
    <div className="overflow-x-auto pb-4">
      {/* 6 Stage Kanban Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 min-w-[320px] lg:min-w-[1240px]">
        {DEAL_STAGES.map((stage) => {
          const stageDeals = dealsByStage[stage];
          const stageTotalRupees = stageDeals.reduce((sum, d) => sum + (d.dealValueRupees || 0), 0);
          const styles = getStageHeaderStyles(stage);
          const isDragOver = dragOverStage === stage;

          return (
            <div
              key={stage}
              onDragOver={(e) => handleDragOver(e, stage)}
              onDragLeave={() => setDragOverStage(null)}
              onDrop={(e) => handleDrop(e, stage)}
              className={`flex flex-col rounded-xl border transition-all min-h-[480px] ${
                isDragOver
                  ? 'border-indigo-500 bg-indigo-50/30 ring-2 ring-indigo-500/20'
                  : `${styles.border} ${styles.bg}`
              }`}
            >
              {/* Column Header */}
              <div className="p-3 border-b border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs sm:text-sm text-navy-900">
                      {stage}
                    </span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${styles.badge}`}>
                      {stageDeals.length}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {DEFAULT_STAGE_PROBABILITIES[stage]}%
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-700">
                  {formatINR(stageTotalRupees)}
                </div>
              </div>

              {/* Deal Cards Container */}
              <div className="p-2 space-y-2.5 flex-1 overflow-y-auto max-h-[620px]">
                {stageDeals.length === 0 ? (
                  <div className="h-28 flex items-center justify-center text-center p-3 text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    No deals in {stage}
                  </div>
                ) : (
                  stageDeals.map((deal) => {
                    const isOverdue =
                      deal.nextFollowUpDate &&
                      deal.stage !== 'Won' &&
                      deal.stage !== 'Lost' &&
                      new Date(deal.nextFollowUpDate) < new Date();

                    return (
                      <div
                        key={deal.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, deal)}
                        className={`bg-white rounded-xl border p-3 shadow-xs hover:shadow-md transition-all space-y-2 cursor-grab active:cursor-grabbing ${
                          draggedDealId === deal.id
                            ? 'opacity-50 ring-2 ring-indigo-500'
                            : 'border-slate-200/80 hover:border-slate-300'
                        }`}
                      >
                        {/* Card Top: Code & Priority */}
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className="font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded font-semibold">
                            {deal.dealCode}
                          </span>
                          {getPriorityBadge(deal.priority)}
                        </div>

                        {/* Title & Company */}
                        <div>
                          <Link
                            href={`/deals/${deal.id}`}
                            className="font-bold text-xs text-navy-900 hover:text-indigo-600 line-clamp-2 leading-snug transition-colors"
                          >
                            {deal.title}
                          </Link>
                          <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-1 truncate">
                            <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{deal.companyName}</span>
                          </div>
                        </div>

                        {/* Deal Value in INR */}
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                          <span className="text-[10px] text-slate-400">Value:</span>
                          <span className="font-bold text-slate-900">
                            {formatINR(deal.dealValueRupees)}
                          </span>
                        </div>

                        {/* Follow-up / Close Date */}
                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                          {deal.nextFollowUpDate ? (
                            <div className={`flex items-center gap-1 truncate ${isOverdue ? 'text-amber-700 font-semibold' : ''}`}>
                              <Clock className={`w-3 h-3 shrink-0 ${isOverdue ? 'text-amber-600' : 'text-slate-400'}`} />
                              <span className="truncate">Next: {deal.nextFollowUpDate}</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 truncate">
                              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">Close: {deal.expectedClosingDate}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1 text-slate-600 font-medium shrink-0">
                            <div className="w-4 h-4 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-[9px] font-bold">
                              {deal.salesOwner.name.substring(0, 1)}
                            </div>
                            <span className="truncate max-w-[60px]">{deal.salesOwner.name.split(' ')[0]}</span>
                          </div>
                        </div>

                        {/* Accessible Non-Drag Stage Transition Dropdown / Actions */}
                        <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-100">
                          {/* Keyboard-accessible Stage Dropdown */}
                          <select
                            value={deal.stage}
                            onChange={(e) => {
                              const newSt = e.target.value as DealStage;
                              if (newSt === 'Won') {
                                onOpenWonModal(deal);
                              } else if (newSt === 'Lost') {
                                onOpenLostModal(deal);
                              } else {
                                onChangeStage(deal, newSt);
                              }
                            }}
                            className="text-[10px] font-semibold py-1 px-1.5 bg-slate-50 border border-slate-200 rounded text-slate-700 hover:bg-slate-100 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 w-full max-w-[120px]"
                            title="Change stage (Accessible keyboard alternative to drag-and-drop)"
                          >
                            {DEAL_STAGES.map((st) => (
                              <option key={st} value={st}>
                                → {st}
                              </option>
                            ))}
                          </select>

                          {/* Quick Actions */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenUpdateModal(deal)}
                              className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                              title="Add Deal Activity Update"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            <Link
                              href={`/deals/${deal.id}`}
                              className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                              title="View Deal Profile & Timeline"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

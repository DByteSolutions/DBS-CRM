'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Building2,
  Calendar,
  Clock,
  User,
  Briefcase,
  AlertTriangle,
  Edit3,
  FileText,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  ExternalLink,
  DollarSign,
  FolderGit2,
  FolderKanban,
} from 'lucide-react';
import { Deal, DealStage } from '@/types/deals';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatINR } from '@/lib/currency';
import { DealActivityTimeline } from './DealActivityTimeline';
import { DealUpdateModal } from './DealUpdateModal';
import { DealStageModal } from './DealStageModal';
import { DealClientConversionModal } from './DealClientConversionModal';
import { DealFormModal } from './DealFormModal';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useProjects } from '@/context/ProjectContext';

interface DealDetailViewProps {
  deal: Deal;
}

export function DealDetailView({ deal }: DealDetailViewProps) {
  const { role } = useRolePreview();
  const { getProjectsForDeal } = useProjects();
  const canEdit = role !== 'HR';

  const relatedProjects = getProjectsForDeal(deal.id);

  // Modals
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [isWonModalOpen, setIsWonModalOpen] = useState(false);
  const [isLostModalOpen, setIsLostModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const isOverdue =
    deal.nextFollowUpDate &&
    deal.stage !== 'Won' &&
    deal.stage !== 'Lost' &&
    new Date(deal.nextFollowUpDate) < new Date();

  return (
    <div className="space-y-6">
      {/* =========================================================================
          Top Breadcrumb & Actions Bar
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <Link
            href="/deals"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sales Pipeline</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {deal.title}
            </h1>
            <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
              {deal.dealCode}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                deal.stage === 'Won'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : deal.stage === 'Lost'
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
              }`}
            >
              {deal.stage} ({deal.probabilityPercent}% Win Prob)
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {deal.stage !== 'Won' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsWonModalOpen(true)}
              className="text-emerald-700 border-emerald-200 hover:bg-emerald-50 font-bold"
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
              Mark Won
            </Button>
          )}

          {deal.stage !== 'Lost' && deal.stage !== 'Won' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsStageModalOpen(true)}
              className="text-slate-700 border-slate-200 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Change Stage
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsUpdateModalOpen(true)}
            className="text-slate-700 border-slate-200 hover:bg-slate-50"
          >
            <FileText className="w-3.5 h-3.5 mr-1" />
            + Add Update
          </Button>

          {deal.stage === 'Won' && (
            <Link
              href={
                relatedProjects.length > 0
                  ? `/projects/${relatedProjects[0].id}`
                  : `/projects`
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>{relatedProjects.length > 0 ? 'Delivery Project' : 'Projects'}</span>
            </Link>
          )}

          {canEdit && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsEditModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              <Edit3 className="w-3.5 h-3.5 mr-1" />
              Edit Deal
            </Button>
          )}
        </div>
      </div>

      {/* =========================================================================
          Deal Overview Metric Cards
          ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Deal Amount
          </span>
          <div className="text-xl font-bold text-navy-900">
            {formatINR(deal.dealValueRupees)}
          </div>
          <span className="text-[11px] text-slate-500">
            Expected Closing: <strong>{deal.expectedClosingDate}</strong>
          </span>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Prospective Company
          </span>
          <div className="text-sm font-bold text-navy-900 truncate" title={deal.companyName}>
            {deal.companyName}
          </div>
          <span className="text-[11px] text-slate-500">
            Contact: {deal.contactPerson.fullName}
          </span>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Sales Owner
          </span>
          <div className="text-sm font-bold text-navy-900">
            {deal.salesOwner.name}
          </div>
          <span className="text-[11px] text-slate-500">{deal.salesOwner.role}</span>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Follow-up Status
          </span>
          <div className="text-sm font-bold">
            {deal.nextFollowUpDate ? (
              <span className={isOverdue ? 'text-amber-700' : 'text-slate-900'}>
                {deal.nextFollowUpDate}
              </span>
            ) : (
              <span className="text-slate-400">None Scheduled</span>
            )}
          </div>
          <span className="text-[11px] text-slate-500">
            Priority: <strong className="text-slate-700">{deal.priority}</strong>
          </span>
        </div>
      </div>

      {/* Overdue Alert if applicable */}
      {isOverdue && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-amber-900 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-semibold">
              Action Overdue: A customer follow-up was scheduled for {deal.nextFollowUpDate}. Please record an update.
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsUpdateModalOpen(true)}
            className="text-amber-900 border-amber-300 bg-amber-100 hover:bg-amber-200 font-semibold"
          >
            Log Follow-up Now
          </Button>
        </div>
      )}

      {/* =========================================================================
          Detailed Scope & Related Pipeline References Card
          ========================================================================= */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-indigo-600" />
          <span>Opportunity Details & Pipeline Lineage</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Service Requirement</span>
            <span className="font-semibold text-slate-800">{deal.serviceCategory}</span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Originating Lead</span>
            {deal.leadId ? (
              <Link
                href={`/leads/${deal.leadId}`}
                className="font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
              >
                <span>{deal.leadCode || deal.leadId}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            ) : (
              <span className="text-slate-400">Direct Opportunity</span>
            )}
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Linked Client Account</span>
            {deal.clientId ? (
              <Link
                href={`/clients/${deal.clientId}`}
                className="font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
              >
                <span>{deal.clientCode || deal.companyName}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            ) : (
              <span className="text-slate-400 italic">Not converted yet</span>
            )}
          </div>
        </div>

        {deal.description && (
          <div className="p-3 bg-slate-50 rounded-lg text-xs text-slate-700 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Deliverable Scope:
            </span>
            <p className="leading-relaxed">{deal.description}</p>
          </div>
        )}

        {deal.lostReason && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 space-y-1">
            <span className="text-[11px] font-bold text-rose-900 uppercase tracking-wider block">
              Closed-Lost Reason:
            </span>
            <p className="leading-relaxed">{deal.lostReason}</p>
          </div>
        )}
      </div>

      {/* =========================================================================
          Dealing Timeline (Mandatory Chronological History)
          ========================================================================= */}
      <DealActivityTimeline
        deal={deal}
        onOpenUpdateModal={() => setIsUpdateModalOpen(true)}
      />

      {/* Modals */}
      <DealUpdateModal
        isOpen={isUpdateModalOpen}
        onClose={() => setIsUpdateModalOpen(false)}
        deal={deal}
        onOpenWonModal={() => setIsWonModalOpen(true)}
      />

      <DealStageModal
        isOpen={isStageModalOpen}
        onClose={() => setIsStageModalOpen(false)}
        deal={deal}
        onOpenWonModal={() => setIsWonModalOpen(true)}
      />

      <DealClientConversionModal
        isOpen={isWonModalOpen}
        onClose={() => setIsWonModalOpen(false)}
        deal={deal}
      />

      <DealFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        dealToEdit={deal}
      />
    </div>
  );
}

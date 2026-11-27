'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  X,
  Phone,
  Mail,
  MessageSquare,
  CalendarPlus,
  Building,
  Target,
  Sparkles,
  User,
  Globe,
  MapPin,
  Calendar,
  Clock,
  ChevronDown,
  ChevronUp,
  Edit2,
  CheckCircle2,
  FileText,
  Flame,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { LeadRecord } from '@/lib/leadsApi';

interface LeadPreviewPanelProps {
  lead: LeadRecord;
  onClose: () => void;
  onOpenLogActivity: () => void;
  onOpenCreateTask: () => void;
  onOpenAddNote: () => void;
}

export function LeadPreviewPanel({
  lead,
  onClose,
  onOpenLogActivity,
  onOpenCreateTask,
  onOpenAddNote,
}: LeadPreviewPanelProps) {
  const [isDetailsOpen, setIsDetailsOpen] = useState(true);

  const initials = lead.contactPerson.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const getStageColor = (stage: string) => {
    switch (stage) {
      case 'New':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Contacted':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'Interested':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Follow-up':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Negotiation':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Won':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Lost':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (score >= 60) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const isHot =
    lead.scores?.classification === 'Hot' ||
    lead.scores?.qualityLevel === 'Hot' ||
    (lead.scores?.lifetimeScore ?? 0) >= 85;

  return (
    <div className="w-[360px] lg:w-[390px] shrink-0 bg-white border-l border-slate-200 flex flex-col h-full overflow-y-auto shadow-sm select-none">
      {/* Top Header & Close */}
      <div className="p-5 pb-3 border-b border-slate-100 relative">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          title="Close panel"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center pt-2">
          {/* Avatar circle */}
          <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-700 font-bold text-xl flex items-center justify-center border-2 border-white shadow-xs mb-3">
            {initials}
          </div>

          <h2 className="text-base font-bold text-navy-900 tracking-tight">
            {lead.contactPerson.name}
          </h2>

          {lead.contactPerson.designation && (
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              {lead.contactPerson.designation}
            </p>
          )}

          <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium mt-1">
            <Building className="w-3.5 h-3.5 text-slate-400" />
            <span>{lead.companyName}</span>
          </div>

          {isHot && (
            <div className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-600 border border-rose-200">
              <Flame className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
              <span>Hot Lead</span>
            </div>
          )}
        </div>

        {/* 4 Action Buttons */}
        <div className="grid grid-cols-4 gap-2 mt-4 pt-2">
          {lead.contactPerson.phone ? (
            <a
              href={`tel:${lead.contactPerson.phone}`}
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 transition-all text-[11px] font-semibold"
            >
              <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center text-slate-600 shadow-2xs border border-slate-200/60">
                <Phone className="w-3.5 h-3.5" />
              </div>
              <span>Call</span>
            </a>
          ) : (
            <button
              onClick={onOpenLogActivity}
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 transition-all text-[11px] font-semibold"
            >
              <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center text-slate-600 shadow-2xs border border-slate-200/60">
                <Phone className="w-3.5 h-3.5" />
              </div>
              <span>Call</span>
            </button>
          )}

          {lead.contactPerson.email ? (
            <a
              href={`mailto:${lead.contactPerson.email}`}
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 transition-all text-[11px] font-semibold"
            >
              <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center text-slate-600 shadow-2xs border border-slate-200/60">
                <Mail className="w-3.5 h-3.5" />
              </div>
              <span>Email</span>
            </a>
          ) : (
            <button
              onClick={onOpenLogActivity}
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 transition-all text-[11px] font-semibold"
            >
              <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center text-slate-600 shadow-2xs border border-slate-200/60">
                <Mail className="w-3.5 h-3.5" />
              </div>
              <span>Email</span>
            </button>
          )}

          <a
            href={
              lead.contactPerson.phone
                ? `https://wa.me/${lead.contactPerson.phone.replace(/[^0-9]/g, '')}`
                : '#'
            }
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200/80 text-emerald-700 transition-all text-[11px] font-semibold"
          >
            <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center text-emerald-600 shadow-2xs border border-emerald-200/60">
              <MessageSquare className="w-3.5 h-3.5" />
            </div>
            <span>WhatsApp</span>
          </a>

          <button
            onClick={onOpenCreateTask}
            className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-blue-50/70 hover:bg-blue-100/70 border border-blue-200/80 text-blue-700 transition-all text-[11px] font-semibold"
          >
            <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center text-blue-600 shadow-2xs border border-blue-200/60">
              <CalendarPlus className="w-3.5 h-3.5" />
            </div>
            <span>Add Task</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Collapsible Lead Details */}
        <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-white shadow-2xs">
          <button
            type="button"
            onClick={() => setIsDetailsOpen(!isDetailsOpen)}
            className="w-full flex items-center justify-between px-4 py-3 bg-slate-50/60 hover:bg-slate-50 transition-colors text-xs font-bold text-navy-900 border-b border-slate-100"
          >
            <span>Lead Details</span>
            {isDetailsOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {isDetailsOpen && (
            <div className="p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-slate-400" />
                  Lead Score
                </span>
                <span
                  className={`font-bold px-2 py-0.5 rounded-full border text-[11px] ${getScoreColor(
                    lead.scores?.lifetimeScore ?? 0
                  )}`}
                >
                  {lead.scores?.lifetimeScore ?? 0}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Lead Stage</span>
                <span
                  className={`font-bold px-2 py-0.5 rounded-full border text-[11px] ${getStageColor(
                    lead.status
                  )}`}
                >
                  {lead.status}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Quality</span>
                <span className="font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 text-[11px]">
                  {lead.scores?.qualityLevel || 'Hot'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Owner</span>
                <div className="flex items-center gap-1.5 font-semibold text-navy-900">
                  <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center justify-center">
                    {lead.assignedTo?.fullName ? lead.assignedTo.fullName[0] : 'A'}
                  </div>
                  <span>{lead.assignedTo?.fullName || 'Aman Verma'}</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Source</span>
                <span className="font-semibold text-slate-800">{lead.source}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Phone</span>
                {lead.contactPerson.phone ? (
                  <a
                    href={`tel:${lead.contactPerson.phone}`}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {lead.contactPerson.phone}
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Email</span>
                {lead.contactPerson.email ? (
                  <a
                    href={`mailto:${lead.contactPerson.email}`}
                    className="font-semibold text-blue-600 hover:underline truncate max-w-[180px]"
                    title={lead.contactPerson.email}
                  >
                    {lead.contactPerson.email}
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Company</span>
                <span className="font-semibold text-slate-800 truncate max-w-[180px]">
                  {lead.companyName}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Location</span>
                <span className="font-semibold text-slate-800">
                  {lead.location || 'Bengaluru, India'}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                <span className="text-slate-400">Created On</span>
                <span className="text-slate-600">Jan 20, 2025, 11:26 AM</span>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Modified On</span>
                <span className="text-slate-600">Jan 27, 2025, 12:18 PM</span>
              </div>
            </div>
          )}
        </div>

        {/* Next Follow-up Card */}
        <div className="p-4 rounded-xl border border-blue-200/80 bg-blue-50/40 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Next Follow-up</span>
            </div>
            <button
              onClick={onOpenLogActivity}
              className="p-1 rounded text-slate-400 hover:text-slate-600"
              title="Edit follow-up"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600">
            <Clock className="w-3.5 h-3.5" />
            <span>Today, Jan 27, 2025 at 4:00 PM</span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {lead.nextFollowUp?.note || 'Finalize proposal & discuss commercial terms'}
          </p>
        </div>

        {/* Recent Activity Card */}
        <div className="border border-slate-200/80 rounded-xl p-4 bg-white space-y-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-navy-900">Recent Activity</span>
            <Link
              href={`/leads/${lead._id}`}
              className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-0.5"
            >
              <span>View All</span>
            </Link>
          </div>

          <div className="space-y-3">
            {/* Activity 1 */}
            <div className="flex items-start gap-2.5 text-xs">
              <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900">Email sent</span>
                  <span className="text-[10px] text-slate-400">Jan 27, 11:45 AM</span>
                </div>
                <p className="text-slate-500 text-[11px] leading-tight mt-0.5">
                  Proposal (v2) shared with the client
                </p>
              </div>
            </div>

            {/* Activity 2 */}
            <div className="flex items-start gap-2.5 text-xs">
              <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                <Phone className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900">Call completed</span>
                  <span className="text-[10px] text-slate-400">Jan 26, 04:20 PM</span>
                </div>
                <p className="text-slate-500 text-[11px] leading-tight mt-0.5">
                  Discussed pricing and next steps
                </p>
              </div>
            </div>

            {/* Activity 3 */}
            <div className="flex items-start gap-2.5 text-xs">
              <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 mt-0.5">
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900">Note added</span>
                  <span className="text-[10px] text-slate-400">Jan 25, 02:10 PM</span>
                </div>
                <p className="text-slate-500 text-[11px] leading-tight mt-0.5">
                  Client is interested, will revert post internal review
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* View full page button */}
        <div className="pt-1">
          <Link
            href={`/leads/${lead._id}`}
            className="w-full py-2 px-3 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 shadow-xs"
          >
            <span>Open Full Lead Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

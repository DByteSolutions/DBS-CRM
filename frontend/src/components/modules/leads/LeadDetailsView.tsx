'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Edit,
  Phone,
  Mail,
  Calendar,
  CheckCircle2,
  Sparkles,
  Building,
  Briefcase,
  Globe,
  MapPin,
  Clock,
  Target,
  Plus,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Paperclip,
  Users,
  Check,
  ExternalLink,
  MessageSquare,
  AlertCircle,
  Share2,
  Copy,
  History,
  ListTodo,
  TrendingUp,
} from 'lucide-react';
import {
  LeadRecord,
  LeadActivity,
  updateLeadTask,
  updateLeadFollowUp,
} from '@/lib/leadsApi';
import {
  LogActivityModal,
  CreateTaskModal,
  AddNoteModal,
  ConvertToDealModal,
  EditLeadModal,
  ScheduleFollowUpModal,
} from './LeadsModals';
import { SendEmailDialog } from '@/components/modules/email/SendEmailDialog';

interface LeadDetailsViewProps {
  lead: LeadRecord;
  activities?: LeadActivity[];
  onRefresh: () => void;
}

export function LeadDetailsView({
  lead: initialLead,
  activities: initialActivities = [],
  onRefresh,
}: LeadDetailsViewProps) {
  const [lead, setLead] = useState<LeadRecord>(initialLead);
  const [activities, setActivities] = useState<LeadActivity[]>(initialActivities);
  const [activeTab, setActiveTab] = useState<
    'Overview' | 'Activities' | 'Tasks' | 'Opportunities' | 'Notes' | 'Documents' | 'Timeline'
  >('Overview');

  // Modals state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isLogActivityOpen, setIsLogActivityOpen] = useState(false);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isAddNoteOpen, setIsAddNoteOpen] = useState(false);
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
  const [isScheduleFollowUpOpen, setIsScheduleFollowUpOpen] = useState(false);
  const [isSendEmailOpen, setIsSendEmailOpen] = useState(false);

  // Dropdowns & Collapsibles
  const [isHeroMenuOpen, setIsHeroMenuOpen] = useState(false);
  const [isScoreExpanded, setIsScoreExpanded] = useState(true);
  const [isAttachmentsExpanded, setIsAttachmentsExpanded] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [taskFilter, setTaskFilter] = useState<'All' | 'Open' | 'Completed'>('All');

  // Follow-up status
  const [isFollowUpDone, setIsFollowUpDone] = useState(
    lead.nextFollowUp?.isCompleted ?? false
  );

  // Sync state with props
  useEffect(() => {
    setLead(initialLead);
    setIsFollowUpDone(initialLead.nextFollowUp?.isCompleted ?? false);
  }, [initialLead]);

  useEffect(() => {
    if (initialActivities.length > 0) {
      setActivities(initialActivities);
    }
  }, [initialActivities]);

  const initials = (lead.contactPerson?.name || 'Contact')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'LP';

  const handleMarkFollowUpDone = async () => {
    try {
      setIsFollowUpDone(true);
      const res = await updateLeadFollowUp(lead._id, { isCompleted: true });
      if (res?.lead) setLead(res.lead);
      onRefresh();
    } catch (err) {
      console.error('Failed to mark follow-up done:', err);
    }
  };

  const handleToggleTaskStatus = async (taskId: string, currentStatus: string) => {
    try {
      const nextStatus = currentStatus === 'Completed' ? 'Open' : 'Completed';
      const res = await updateLeadTask(lead._id, taskId, { status: nextStatus });
      if (res?.lead) {
        setLead(res.lead);
      } else {
        // Optimistically update in local state if lead wasn't returned
        setLead((prev) => ({
          ...prev,
          openTasks: (prev.openTasks || []).map((t) =>
            t.taskId === taskId ? { ...t, status: nextStatus as any } : t
          ),
        }));
      }
      onRefresh();
    } catch (err) {
      console.error('Failed to toggle task status:', err);
    }
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      setIsHeroMenuOpen(false);
    }
  };

  const handleDownloadAttachment = (filename: string) => {
    if (typeof window !== 'undefined') {
      const element = document.createElement('a');
      const file = new Blob([`Dream Byte CRM - Document: ${filename}\nLead: ${lead.contactPerson.name}\nCompany: ${lead.companyName}\nDate: ${new Date().toISOString()}`], {
        type: 'text/plain',
      });
      element.href = URL.createObjectURL(file);
      element.download = filename;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    }
  };

  // Format INR currency
  const formatINR = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const budgetDisplay = lead.budget?.minPaise
    ? `${formatINR(lead.budget.minPaise / 100)} – ${formatINR((lead.budget.maxPaise || lead.budget.minPaise) / 100)}`
    : '₹15,00,000 – ₹25,00,000';

  const expectedValueDisplay = lead.pipeline?.expectedValuePaise
    ? formatINR(lead.pipeline.expectedValuePaise / 100)
    : '₹18,00,000';

  const isConverted = !!lead.convertedDealId || lead.status === 'Won';

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/leads"
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs"
            title="Return to Lead Management"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
            <Link href="/leads" className="hover:text-blue-600 transition-colors">
              Leads
            </Link>
            <span>/</span>
            <span className="font-bold text-navy-900">{lead.contactPerson.name}</span>
          </div>
        </div>

        {/* 4 Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Edit className="w-3.5 h-3.5 text-slate-500" />
            <span>Edit Lead</span>
          </button>

          <button
            type="button"
            onClick={() => setIsLogActivityOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5 text-slate-500" />
            <span>Log Activity</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSendEmailOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5 text-slate-500" />
            <span>Send Email</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateTaskOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span>Create Task</span>
          </button>

          {isConverted ? (
            <Link
              href="/deals"
              className="px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Converted to Deal</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setIsConvertModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Convert to Deal</span>
            </button>
          )}
        </div>
      </div>

      {/* Lead Hero Banner Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-5 relative">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 text-xl font-bold flex items-center justify-center shrink-0 border-2 border-white shadow-xs">
            {initials}
          </div>
          <div>
            <h1 className="text-xl font-bold text-navy-900 tracking-tight">
              {lead.contactPerson.name}
            </h1>
            <div className="flex items-center gap-3 text-xs text-slate-500 font-medium mt-1 flex-wrap">
              {lead.contactPerson.designation && (
                <span className="flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                  <span>{lead.contactPerson.designation}</span>
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-slate-400" />
                <span>{lead.companyName}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Status, Score & Owner pills */}
        <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Status</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                lead.status === 'Won'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : lead.status === 'Negotiation'
                  ? 'bg-purple-50 text-purple-700 border-purple-200'
                  : 'bg-blue-50 text-blue-700 border-blue-200'
              }`}
            >
              {lead.status}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Lead Score</span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {lead.scores?.lifetimeScore ?? 92}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Owner</span>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
              <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center justify-center">
                {lead.assignedTo?.fullName ? lead.assignedTo.fullName[0] : 'A'}
              </div>
              <span>{lead.assignedTo?.fullName || 'Aman Verma'}</span>
            </div>
          </div>

          {/* Quick Communication Buttons */}
          <div className="flex items-center gap-2 border-l border-slate-200 pl-4 relative">
            {lead.contactPerson.phone ? (
              <a
                href={`tel:${lead.contactPerson.phone.replace(/[^0-9+]/g, '')}`}
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 transition-colors"
                title={`Call ${lead.contactPerson.phone}`}
              >
                <Phone className="w-3.5 h-3.5" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setIsLogActivityOpen(true)}
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
                title="Log Call Activity"
              >
                <Phone className="w-3.5 h-3.5" />
              </button>
            )}

            {lead.contactPerson.email ? (
              <a
                href={`mailto:${lead.contactPerson.email}`}
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 transition-colors"
                title={`Email ${lead.contactPerson.email}`}
              >
                <Mail className="w-3.5 h-3.5" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setIsLogActivityOpen(true)}
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
                title="Log Email Activity"
              >
                <Mail className="w-3.5 h-3.5" />
              </button>
            )}

            {lead.contactPerson.phone ? (
              <a
                href={`https://wa.me/${lead.contactPerson.phone.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 transition-colors"
                title={`WhatsApp ${lead.contactPerson.phone}`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setIsLogActivityOpen(true)}
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
                title="No phone for WhatsApp"
              >
                <MessageSquare className="w-3.5 h-3.5" />
              </button>
            )}

            {/* More Actions Dropdown */}
            <div className="relative">
              <button
                data-action-dropdown-trigger
                aria-expanded={isHeroMenuOpen}
                type="button"
                onClick={() => setIsHeroMenuOpen(!isHeroMenuOpen)}
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 transition-colors cursor-pointer"
                title="More Actions"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {isHeroMenuOpen && (
                <ActionDropdownPanel
                  onDismiss={() => setIsHeroMenuOpen(false)}
                  className="w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 text-xs font-medium text-slate-700 animate-in fade-in zoom-in-95"
                >
                  <button
                    onClick={() => {
                      setIsHeroMenuOpen(false);
                      setIsEditModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Edit className="w-3.5 h-3.5 text-slate-400" />
                    <span>Edit Lead</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsHeroMenuOpen(false);
                      setIsCreateTaskOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>Create Task</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsHeroMenuOpen(false);
                      setIsAddNoteOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    <span>Add Note</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsHeroMenuOpen(false);
                      setIsScheduleFollowUpOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Schedule Follow-up</span>
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    onClick={handleCopyLink}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-blue-600"
                  >
                    <Copy className="w-3.5 h-3.5 text-blue-500" />
                    <span>{copiedLink ? 'Copied to Clipboard!' : 'Copy Lead Link'}</span>
                  </button>
                </ActionDropdownPanel>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 7 Horizontal Navigation Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-200 overflow-x-auto scrollbar-none text-xs font-semibold text-slate-500">
        {(
          [
            'Overview',
            'Activities',
            'Tasks',
            'Opportunities',
            'Notes',
            'Documents',
            'Timeline',
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-3 transition-colors relative whitespace-nowrap cursor-pointer ${
                isActive ? 'text-blue-600 font-bold' : 'hover:text-navy-900'
              }`}
            >
              <span>{tab}</span>
              {tab === 'Tasks' && (lead.openTasks?.length || 0) > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] bg-blue-100 text-blue-700">
                  {lead.openTasks?.length}
                </span>
              )}
              {tab === 'Notes' && (lead.notes?.length || 0) > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-600">
                  {lead.notes?.length}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* ======================================================== */}
      {/* TAB 1: OVERVIEW (APPROVED 3-COLUMN REFERENCE LAYOUT) */}
      {/* ======================================================== */}
      {activeTab === 'Overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (4 Cols): Lead Info + Recent Activities */}
          <div className="lg:col-span-4 space-y-5">
            {/* Card: Lead Information */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
              <h3 className="text-sm font-bold text-navy-900 flex items-center justify-between">
                <span>Lead Information</span>
                <button
                  onClick={() => setIsEditModalOpen(true)}
                  className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-semibold"
                >
                  <Edit className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Phone</span>
                  {lead.contactPerson.phone ? (
                    <a
                      href={`tel:${lead.contactPerson.phone.replace(/[^0-9+]/g, '')}`}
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
                      className="font-semibold text-blue-600 hover:underline truncate max-w-[190px]"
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
                  <span className="font-semibold text-navy-900 truncate max-w-[190px]">
                    {lead.companyName}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Website</span>
                  <a
                    href={`https://${lead.website || 'www.nexora.com'}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    <span>{lead.website || 'www.nexora.com'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Location</span>
                  <span className="font-semibold text-slate-800">
                    {lead.location || 'Bengaluru, India'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Source</span>
                  <span className="font-semibold text-slate-800">{lead.source}</span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                  <span className="text-slate-400">Created On</span>
                  <span className="text-slate-600 font-medium">
                    {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Jan 20, 2025'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Modified On</span>
                  <span className="text-slate-600 font-medium">
                    {lead.updatedAt ? new Date(lead.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Jan 27, 2025'}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">Budget</span>
                  <span className="font-semibold text-slate-800">{budgetDisplay}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Team Size</span>
                  <span className="font-semibold text-slate-800">{lead.teamSize || '101 – 250'}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Interested Product</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    {lead.serviceInterest || 'CRM Implementation'}
                  </span>
                </div>
              </div>
            </div>

            {/* Card: Recent Activities Timeline */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                  <span>Recent Activities</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsLogActivityOpen(true)}
                  className="text-xs text-blue-600 hover:underline font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Log Activity</span>
                </button>
              </div>

              {activities.length > 0 ? (
                <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {activities.slice(0, 4).map((act, idx) => (
                    <div key={idx} className="relative">
                      <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center ring-4 ring-white text-[10px]">
                        {act.activityType.includes('Call') ? (
                          <Phone className="w-3 h-3" />
                        ) : act.activityType.includes('Email') ? (
                          <Mail className="w-3 h-3" />
                        ) : act.activityType.includes('Note') ? (
                          <FileText className="w-3 h-3" />
                        ) : (
                          <Calendar className="w-3 h-3" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-navy-900">{act.activityType}</span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {act.createdAt ? new Date(act.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Jan 27'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          {act.summary || act.detailedNotes}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  <p className="font-medium text-slate-500">No activities recorded yet</p>
                  <button
                    onClick={() => setIsLogActivityOpen(true)}
                    className="mt-2 text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Log an activity</span>
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('Activities')}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  View All Activities →
                </button>
              </div>
            </div>
          </div>

          {/* MIDDLE COLUMN (5 Cols): Requirements, Tasks, Notes */}
          <div className="lg:col-span-5 space-y-5">
            {/* Card: Requirement Summary */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                  <Target className="w-4 h-4 text-blue-600" />
                  <span>Requirement Summary</span>
                </h3>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-700">
                {(lead.requirements && lead.requirements.length > 0
                  ? lead.requirements
                  : [
                      'Implement a scalable CRM for sales, marketing, and operations teams.',
                      'Need lead capture from website, campaigns, and partner channels.',
                      'Automate lead assignment, follow-ups, and task management.',
                      'Require deal tracking with a clear pipeline and forecasting.',
                    ]
                ).map((req, i) => (
                  <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Card: Open Tasks */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                  <span>Open Tasks</span>
                  <span className="text-slate-400 font-medium">({lead.openTasks?.length || 0})</span>
                </h3>

                <button
                  type="button"
                  onClick={() => setIsCreateTaskOpen(true)}
                  className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </button>
              </div>

              {lead.openTasks && lead.openTasks.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-semibold text-[11px]">
                        <th className="pb-2 w-8"></th>
                        <th className="pb-2">Task</th>
                        <th className="pb-2">Due Date</th>
                        <th className="pb-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lead.openTasks.map((t) => {
                        const isCompleted = t.status === 'Completed';
                        return (
                          <tr key={t.taskId} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-2.5">
                              <input
                                type="checkbox"
                                checked={isCompleted}
                                onChange={() => handleToggleTaskStatus(t.taskId, t.status)}
                                className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 font-medium text-navy-900 pr-2">
                              <span className={isCompleted ? 'line-through text-slate-400' : ''}>
                                {t.title}
                              </span>
                            </td>
                            <td className="py-2.5 text-slate-500 font-medium whitespace-nowrap">
                              {t.dueDate || 'No due date'}
                            </td>
                            <td className="py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  t.status === 'In Progress'
                                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                    : t.status === 'Completed'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-sky-50 text-sky-700 border border-sky-200'
                                }`}
                              >
                                {t.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  <p className="font-medium text-slate-500">No tasks created yet</p>
                  <button
                    onClick={() => setIsCreateTaskOpen(true)}
                    className="mt-2 text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Create a task</span>
                  </button>
                </div>
              )}
            </div>

            {/* Card: Notes */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                  <span>Notes</span>
                  <span className="text-slate-400 font-medium">({lead.notes?.length || 0})</span>
                </h3>

                <button
                  type="button"
                  onClick={() => setIsAddNoteOpen(true)}
                  className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Note</span>
                </button>
              </div>

              {lead.notes && lead.notes.length > 0 ? (
                <div className="space-y-3.5">
                  {lead.notes.map((n) => (
                    <div
                      key={n.noteId}
                      className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/60 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center justify-center">
                            {n.authorName ? n.authorName[0] : 'U'}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-navy-900 block leading-tight">
                              {n.authorName || 'User'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {n.createdAt ? new Date(n.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{n.text}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  <p className="font-medium text-slate-500">No notes recorded yet</p>
                  <button
                    onClick={() => setIsAddNoteOpen(true)}
                    className="mt-2 text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add first note</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN (3 Cols): Pipeline, Follow-up, Scores, Attachments */}
          <div className="lg:col-span-3 space-y-5">
            {/* Card: Pipeline Snapshot */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Pipeline Snapshot</span>
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Current Stage</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                    {lead.pipeline?.stage || lead.status || 'Negotiation'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Probability</span>
                  <span className="font-bold text-emerald-600">
                    {lead.pipeline?.probability ? `${lead.pipeline.probability}%` : '76%'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Expected Value</span>
                  <span className="font-bold text-navy-900">{expectedValueDisplay}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Expected Close Date</span>
                  <span className="font-semibold text-slate-700">
                    {lead.pipeline?.expectedCloseDate || 'Feb 28, 2025'}
                  </span>
                </div>
              </div>
            </div>

            {/* Card: Next Follow-up */}
            <div className="bg-white rounded-2xl border border-blue-200/80 p-5 shadow-2xs space-y-3 bg-blue-50/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span>Next Follow-up</span>
                </div>
                <button
                  onClick={() => setIsScheduleFollowUpOpen(true)}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Edit Follow-up Date and Note"
                >
                  <Edit className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {lead.nextFollowUp?.scheduledAt
                    ? new Date(lead.nextFollowUp.scheduledAt).toLocaleString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : 'Today, 4:00 PM'}
                </span>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {lead.nextFollowUp?.note || 'Finalize proposal & discuss commercial terms'}
              </p>

              <button
                type="button"
                onClick={handleMarkFollowUpDone}
                disabled={isFollowUpDone}
                className={`w-full py-2 px-3 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isFollowUpDone
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white hover:bg-blue-50 text-blue-600 border-blue-200 shadow-2xs'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isFollowUpDone ? '✓ Follow-up Completed' : '✓ Mark Done'}</span>
              </button>
            </div>

            {/* Card: Lead Score Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
              <div
                onClick={() => setIsScoreExpanded(!isScoreExpanded)}
                className="flex items-center justify-between cursor-pointer select-none"
              >
                <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                  <Target className="w-4 h-4 text-blue-600" />
                  <span>Lead Score Breakdown</span>
                </h3>
                <button type="button" className="p-1 text-slate-400">
                  {isScoreExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>

              {isScoreExpanded && (
                <div className="space-y-3 text-xs animate-in fade-in">
                  <div>
                    <div className="flex items-center justify-between font-semibold mb-1">
                      <span className="text-slate-600">Intent</span>
                      <span className="text-navy-900">
                        {lead.scoreBreakdown?.intentPercent ?? 90}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${lead.scoreBreakdown?.intentPercent ?? 90}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between font-semibold mb-1">
                      <span className="text-slate-600">Engagement</span>
                      <span className="text-navy-900">
                        {lead.scoreBreakdown?.engagementPercent ?? 85}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${lead.scoreBreakdown?.engagementPercent ?? 85}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between font-semibold mb-1">
                      <span className="text-slate-600">Fit</span>
                      <span className="text-navy-900">
                        {lead.scoreBreakdown?.fitPercent ?? 88}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${lead.scoreBreakdown?.fitPercent ?? 88}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between font-semibold mb-1">
                      <span className="text-slate-600">Activity</span>
                      <span className="text-navy-900">
                        {lead.scoreBreakdown?.activityPercent ?? 82}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${lead.scoreBreakdown?.activityPercent ?? 82}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Card: Attachments */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5">
              <div
                onClick={() => setIsAttachmentsExpanded(!isAttachmentsExpanded)}
                className="flex items-center justify-between cursor-pointer select-none"
              >
                <h3 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                  <Paperclip className="w-4 h-4 text-slate-500" />
                  <span>Attachments (3)</span>
                </h3>
                <button type="button" className="p-1 text-slate-400">
                  {isAttachmentsExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>

              {isAttachmentsExpanded && (
                <div className="space-y-2.5 animate-in fade-in">
                  <div className="p-2.5 rounded-xl border border-slate-200/70 hover:bg-slate-50/70 transition-colors flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-red-50 text-red-600 flex items-center justify-center font-bold text-[10px] shrink-0 border border-red-100">
                        PDF
                      </div>
                      <div className="min-w-0 truncate">
                        <span className="font-semibold text-navy-900 block truncate">
                          Nexora_CRM_Proposal.pdf
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          3.4 MB • Jan 27, 2025
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDownloadAttachment('Nexora_CRM_Proposal.pdf')}
                      className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                      title="Download PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-2.5 rounded-xl border border-slate-200/70 hover:bg-slate-50/70 transition-colors flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-[10px] shrink-0 border border-blue-100">
                        PPTX
                      </div>
                      <div className="min-w-0 truncate">
                        <span className="font-semibold text-navy-900 block truncate">
                          Product_Demo_Deck.pptx
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          12.1 MB • Jan 26, 2025
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDownloadAttachment('Product_Demo_Deck.pptx')}
                      className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                      title="Download PPTX"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-2.5 rounded-xl border border-slate-200/70 hover:bg-slate-50/70 transition-colors flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-[10px] shrink-0 border border-emerald-100">
                        XLSX
                      </div>
                      <div className="min-w-0 truncate">
                        <span className="font-semibold text-navy-900 block truncate">
                          Pricing_Summary.xlsx
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          148 KB • Jan 25, 2025
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDownloadAttachment('Pricing_Summary.xlsx')}
                      className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                      title="Download XLSX"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Card: Related People */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-500" />
                <span>Related People</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center">
                      {lead.assignedTo?.fullName ? lead.assignedTo.fullName[0] : 'A'}
                    </div>
                    <div>
                      <span className="font-bold text-navy-900 block leading-tight">
                        {lead.assignedTo?.fullName || 'Aman Verma'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        Account Manager
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    Owner
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center">
                      N
                    </div>
                    <div>
                      <span className="font-bold text-navy-900 block leading-tight">
                        Neha Sharma
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        Solutions Consultant
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                    Team
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: ACTIVITIES TAB */}
      {/* ======================================================== */}
      {activeTab === 'Activities' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">Activity History</h2>
              <p className="text-xs text-slate-500">
                All interactions and touchpoints recorded for {lead.contactPerson.name}
              </p>
            </div>
            <button
              onClick={() => setIsLogActivityOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Activity</span>
            </button>
          </div>

          {activities.length > 0 ? (
            <div className="space-y-4">
              {activities.map((act, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-slate-200/80 hover:bg-slate-50/60 transition-colors flex items-start gap-4"
                >
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                    {act.activityType.includes('Call') ? (
                      <Phone className="w-4 h-4" />
                    ) : act.activityType.includes('Email') ? (
                      <Mail className="w-4 h-4" />
                    ) : act.activityType.includes('Note') ? (
                      <FileText className="w-4 h-4" />
                    ) : (
                      <Calendar className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-navy-900">
                          {act.activityType}
                        </span>
                        {act.scoreImpact ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            +{act.scoreImpact} pts
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs text-slate-400 font-medium">
                        {act.createdAt
                          ? new Date(act.createdAt).toLocaleString('en-US', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : 'Jan 27, 2025'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-700 mt-1 font-medium">{act.summary}</p>
                    {act.detailedNotes && act.detailedNotes !== act.summary && (
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        {act.detailedNotes}
                      </p>
                    )}

                    <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400 font-medium">
                      <span>Logged by: {act.authorName || 'Sales Team'}</span>
                      {act.newStatus && <span>• Stage: {act.newStatus}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
              <p className="font-semibold text-slate-600 text-sm">No activities recorded yet</p>
              <p className="mt-1 text-slate-400">Calls, emails, meetings and notes will appear here.</p>
              <button
                onClick={() => setIsLogActivityOpen(true)}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log First Activity</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: TASKS TAB */}
      {/* ======================================================== */}
      {activeTab === 'Tasks' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">Task Management</h2>
              <p className="text-xs text-slate-500">
                Action items and deliverables for {lead.contactPerson.name}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-slate-100 p-0.5 rounded-xl text-xs font-semibold text-slate-600">
                {(['All', 'Open', 'Completed'] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setTaskFilter(filter)}
                    className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                      taskFilter === filter ? 'bg-white text-navy-900 shadow-2xs' : 'hover:text-slate-900'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setIsCreateTaskOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Task</span>
              </button>
            </div>
          </div>

          {(() => {
            const allTasks = lead.openTasks || [];
            const filteredTasks = allTasks.filter((t) => {
              if (taskFilter === 'Open') return t.status !== 'Completed';
              if (taskFilter === 'Completed') return t.status === 'Completed';
              return true;
            });

            return filteredTasks.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 font-semibold text-[11px]">
                      <th className="pb-3 w-8">Done</th>
                      <th className="pb-3">Task Title</th>
                      <th className="pb-3">Due Date</th>
                      <th className="pb-3">Priority</th>
                      <th className="pb-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTasks.map((t) => {
                      const isCompleted = t.status === 'Completed';
                      return (
                        <tr key={t.taskId} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3">
                            <input
                              type="checkbox"
                              checked={isCompleted}
                              onChange={() => handleToggleTaskStatus(t.taskId, t.status)}
                              className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 font-semibold text-navy-900">
                            <span className={isCompleted ? 'line-through text-slate-400' : ''}>
                              {t.title}
                            </span>
                          </td>
                          <td className="py-3 text-slate-500 font-medium">
                            {t.dueDate || 'No due date'}
                          </td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              {t.priority || 'Medium'}
                            </span>
                          </td>
                          <td className="py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isCompleted
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                <p className="font-semibold text-slate-600 text-sm">No tasks matching {taskFilter}</p>
                <button
                  onClick={() => setIsCreateTaskOpen(true)}
                  className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Task</span>
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 4: OPPORTUNITIES TAB */}
      {/* ======================================================== */}
      {activeTab === 'Opportunities' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">Opportunities & Deals</h2>
              <p className="text-xs text-slate-500">Pipeline forecasting and conversion details</p>
            </div>
            {!isConverted && (
              <button
                onClick={() => setIsConvertModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Convert to Deal</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-xs text-slate-400 font-medium">Expected Value</span>
              <p className="text-lg font-bold text-navy-900">{expectedValueDisplay}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-xs text-slate-400 font-medium">Win Probability</span>
              <p className="text-lg font-bold text-emerald-600">
                {lead.pipeline?.probability ? `${lead.pipeline.probability}%` : '76%'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-xs text-slate-400 font-medium">Expected Close Date</span>
              <p className="text-lg font-bold text-slate-800">
                {lead.pipeline?.expectedCloseDate || 'Feb 28, 2025'}
              </p>
            </div>
          </div>

          {isConverted ? (
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-bold text-sm">Lead is Converted to Deal!</p>
                  <p className="text-emerald-700 text-xs mt-0.5">
                    This lead has been successfully won and moved into the Sales Pipeline.
                  </p>
                </div>
              </div>
              <Link
                href="/deals"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs transition-colors shadow-xs"
              >
                View in Deals →
              </Link>
            </div>
          ) : (
            <div className="p-6 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50 space-y-3">
              <Sparkles className="w-8 h-8 text-blue-600 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-navy-900">Ready to convert this lead?</p>
                <p className="text-xs text-slate-500">
                  Converting creates an active Deal in your sales pipeline with stage tracking.
                </p>
              </div>
              <button
                onClick={() => setIsConvertModalOpen(true)}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Convert to Deal Now</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 5: NOTES TAB */}
      {/* ======================================================== */}
      {activeTab === 'Notes' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">Notes & Discussion</h2>
              <p className="text-xs text-slate-500">
                Internal team observations and discussion notes for {lead.contactPerson.name}
              </p>
            </div>
            <button
              onClick={() => setIsAddNoteOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Note</span>
            </button>
          </div>

          {lead.notes && lead.notes.length > 0 ? (
            <div className="space-y-4">
              {lead.notes.map((n) => (
                <div
                  key={n.noteId}
                  className="p-4 rounded-xl bg-slate-50/80 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                        {n.authorName ? n.authorName[0] : 'U'}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-navy-900 block leading-tight">
                          {n.authorName || 'User'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {n.createdAt ? new Date(n.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Recently'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed font-normal whitespace-pre-wrap">
                    {n.text}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
              <p className="font-semibold text-slate-600 text-sm">No notes added yet</p>
              <p className="mt-1 text-slate-400">Share internal discussion notes with team members.</p>
              <button
                onClick={() => setIsAddNoteOpen(true)}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Note</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 6: DOCUMENTS TAB */}
      {/* ======================================================== */}
      {activeTab === 'Documents' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">Attachments & Documents</h2>
              <p className="text-xs text-slate-500">Commercial proposals, decks and specifications</p>
            </div>
            <button
              onClick={() => handleDownloadAttachment('All_Lead_Documents.zip')}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Download All</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 hover:shadow-sm transition-shadow flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center font-bold text-xs border border-red-100">
                  PDF
                </div>
                <div>
                  <h4 className="text-xs font-bold text-navy-900">Nexora_CRM_Proposal.pdf</h4>
                  <span className="text-[10px] text-slate-400">3.4 MB • Jan 27, 2025</span>
                </div>
              </div>
              <button
                onClick={() => handleDownloadAttachment('Nexora_CRM_Proposal.pdf')}
                className="p-2 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                title="Download"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 hover:shadow-sm transition-shadow flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs border border-blue-100">
                  PPTX
                </div>
                <div>
                  <h4 className="text-xs font-bold text-navy-900">Product_Demo_Deck.pptx</h4>
                  <span className="text-[10px] text-slate-400">12.1 MB • Jan 26, 2025</span>
                </div>
              </div>
              <button
                onClick={() => handleDownloadAttachment('Product_Demo_Deck.pptx')}
                className="p-2 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                title="Download"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 hover:shadow-sm transition-shadow flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs border border-emerald-100">
                  XLSX
                </div>
                <div>
                  <h4 className="text-xs font-bold text-navy-900">Pricing_Summary.xlsx</h4>
                  <span className="text-[10px] text-slate-400">148 KB • Jan 25, 2025</span>
                </div>
              </div>
              <button
                onClick={() => handleDownloadAttachment('Pricing_Summary.xlsx')}
                className="p-2 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                title="Download"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 7: TIMELINE TAB */}
      {/* ======================================================== */}
      {activeTab === 'Timeline' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-navy-900">Lifecycle Timeline</h2>
            <p className="text-xs text-slate-500">
              Chronological history of status updates, score changes and touchpoints
            </p>
          </div>

          <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {isConverted && (
              <div className="relative">
                <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center ring-4 ring-white text-[10px]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-navy-900 block">Lead Converted to Deal</span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Stage updated to Won and deal created.
                  </p>
                </div>
              </div>
            )}

            {activities.map((act, idx) => (
              <div key={idx} className="relative">
                <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center ring-4 ring-white text-[10px]">
                  <Clock className="w-3 h-3" />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-navy-900">{act.activityType}</span>
                    <span className="text-[10px] text-slate-400">
                      {act.createdAt ? new Date(act.createdAt).toLocaleString() : ''}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{act.summary}</p>
                </div>
              </div>
            ))}

            <div className="relative">
              <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center ring-4 ring-white text-[10px]">
                <Plus className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-xs font-bold text-navy-900 block">Lead Captured</span>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lead registered from {lead.source} by system.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action Modals */}
      <EditLeadModal
        isOpen={isEditModalOpen}
        lead={lead}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={(updated) => {
          setLead(updated);
          onRefresh();
        }}
      />

      <LogActivityModal
        isOpen={isLogActivityOpen}
        leadId={lead._id}
        leadName={lead.contactPerson.name}
        onClose={() => setIsLogActivityOpen(false)}
        onSuccess={(updated) => {
          setLead(updated);
          onRefresh();
        }}
      />

      <CreateTaskModal
        isOpen={isCreateTaskOpen}
        leadId={lead._id}
        leadName={lead.contactPerson.name}
        onClose={() => setIsCreateTaskOpen(false)}
        onSuccess={(updated) => {
          setLead(updated);
          onRefresh();
        }}
      />

      <AddNoteModal
        isOpen={isAddNoteOpen}
        leadId={lead._id}
        leadName={lead.contactPerson.name}
        onClose={() => setIsAddNoteOpen(false)}
        onSuccess={(updated) => {
          setLead(updated);
          onRefresh();
        }}
      />

      <ConvertToDealModal
        isOpen={isConvertModalOpen}
        lead={lead}
        onClose={() => setIsConvertModalOpen(false)}
        onSuccess={(updated) => {
          setLead(updated);
          onRefresh();
        }}
      />

      <ScheduleFollowUpModal
        isOpen={isScheduleFollowUpOpen}
        leadId={lead._id}
        leadName={lead.contactPerson.name}
        currentDate={lead.nextFollowUp?.scheduledAt}
        currentNote={lead.nextFollowUp?.note}
        onClose={() => setIsScheduleFollowUpOpen(false)}
        onSuccess={(updated) => {
          setLead(updated);
          onRefresh();
        }}
      />

      <SendEmailDialog
        isOpen={isSendEmailOpen}
        onClose={() => setIsSendEmailOpen(false)}
        relatedModule="lead"
        relatedRecordId={lead._id}
        defaultTo={lead.contactPerson?.email}
        recordLabel={`${lead.leadCode} — ${lead.companyName}`}
        onSent={onRefresh}
      />
    </div>
  );
}

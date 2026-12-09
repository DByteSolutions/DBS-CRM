'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Layers,
  ArrowLeft,
  Edit,
  ChevronDown,
  Building,
  User,
  Calendar,
  Percent,
  TrendingUp,
  Tag,
  Phone,
  Mail,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Send,
  CheckSquare,
  History,
  Paperclip,
  Share2,
  Trash2,
  Sparkles,
  ExternalLink,
  Link2,
  FolderKanban,
} from 'lucide-react';
import {
  fetchDealById,
  DealRecord,
  addDealNote,
  addDealTask,
} from '@/lib/dealsApi';
import {
  ChangeStageModal,
  MarkWonModal,
  MarkLostModal,
} from './OpportunityModals';
import { LinkClientModal } from './LinkClientHandoffModal';
import { CreateProjectModal } from '@/components/modules/projects/ProjectModals';
import { SendEmailDialog } from '@/components/modules/email/SendEmailDialog';

interface OpportunityDetailsViewProps {
  dealId: string;
}

const TABS = [
  'Overview',
  'Activities',
  'Tasks',
  'Notes',
  'Documents',
  'Emails',
  'Linked Leads',
  'History',
] as const;

type TabKey = (typeof TABS)[number];

export function OpportunityDetailsView({ dealId }: OpportunityDetailsViewProps) {
  const router = useRouter();
  const [deal, setDeal] = useState<DealRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('Overview');

  // Modals
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [isWonModalOpen, setIsWonModalOpen] = useState(false);
  const [isLostModalOpen, setIsLostModalOpen] = useState(false);
  const [isLinkClientModalOpen, setIsLinkClientModalOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isSendEmailOpen, setIsSendEmailOpen] = useState(false);
  const [showActionsDropdown, setShowActionsDropdown] = useState(false);

  // New Note state
  const [noteText, setNoteText] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);

  // New Task state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskPriority, setTaskPriority] = useState<'Urgent' | 'High' | 'Medium' | 'Low'>('Medium');
  const [submittingTask, setSubmittingTask] = useState(false);

  const loadDeal = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchDealById(dealId);
      setDeal(res.deal);
    } catch (err: any) {
      setError(err?.message || 'Failed to load opportunity details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (dealId) {
      loadDeal();
    }
  }, [dealId]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    try {
      setSubmittingNote(true);
      await addDealNote(dealId, noteText.trim());
      setNoteText('');
      loadDeal();
    } catch (err: any) {
      alert(err?.message || 'Failed to add note');
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    try {
      setSubmittingTask(true);
      await addDealTask(dealId, {
        title: taskTitle.trim(),
        dueDate: taskDueDate || undefined,
        priority: taskPriority,
      });
      setTaskTitle('');
      setTaskDueDate('');
      loadDeal();
    } catch (err: any) {
      alert(err?.message || 'Failed to add task');
    } finally {
      setSubmittingTask(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center p-8 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
        <p className="text-sm font-semibold text-slate-600">Loading opportunity details...</p>
      </div>
    );
  }

  if (error || !deal) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Opportunity Not Found</h2>
          <p className="text-xs text-slate-500 mt-1">{error || 'This deal does not exist or was deleted.'}</p>
        </div>
        <Link
          href="/deals"
          className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-xl hover:bg-blue-700 transition"
        >
          Return to Sales Pipeline
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link href="/deals" className="hover:text-blue-600 transition flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Sales Pipeline</span>
        </Link>
        <span>/</span>
        <span className="text-slate-800 font-semibold truncate max-w-sm">{deal.title}</span>
      </div>

      {/* Header Banner - Matching Reference 3 */}
      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          {/* Left: Icon, Title, Status */}
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center shadow-inner shrink-0">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{deal.title}</h1>
                <span
                  className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                    deal.status === 'Won'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : deal.status === 'Lost'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-blue-50 text-blue-700 border border-blue-200'
                  }`}
                >
                  {deal.status}
                </span>
                <span className="text-xs font-semibold text-slate-400">({deal.dealCode})</span>
                {deal.status === 'Won' && deal.clientId && (
                  <Link
                    href={`/clients/${deal.clientId}`}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition"
                  >
                    <Link2 className="w-3 h-3" />
                    <span>Linked to Client</span>
                  </Link>
                )}
                {deal.status === 'Won' && !deal.clientId && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    <AlertCircle className="w-3 h-3" />
                    <span>Not linked to a client</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 font-medium">
                {deal.serviceType} &bull; Pipeline: {deal.pipeline}
              </p>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2.5 relative">
            <button
              onClick={() => setIsStageModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-xl transition"
            >
              <span>Change Stage</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            <div className="relative">
              <button
                data-action-dropdown-trigger
                aria-expanded={showActionsDropdown}
                aria-label="More actions"
                type="button"
                onClick={() => setShowActionsDropdown(!showActionsDropdown)}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
              >
                <span>Actions</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {showActionsDropdown && (
                <ActionDropdownPanel
                  onDismiss={() => setShowActionsDropdown(false)}
                  className="w-56 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 animate-in fade-in zoom-in-95 duration-150"
                >
                  <button
                    onClick={() => {
                      setShowActionsDropdown(false);
                      setIsSendEmailOpen(true);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 flex items-center gap-2"
                  >
                    <Send className="w-4 h-4 text-blue-600" />
                    <span>Send Email</span>
                  </button>
                  {deal.status === 'Won' && !deal.clientId && (
                    <button
                      onClick={() => {
                        setShowActionsDropdown(false);
                        setIsLinkClientModalOpen(true);
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 flex items-center gap-2"
                    >
                      <Link2 className="w-4 h-4 text-indigo-600" />
                      <span>Link to Client Management</span>
                    </button>
                  )}
                  {deal.status === 'Won' && deal.clientId && (
                    <>
                      <Link
                        href={`/clients/${deal.clientId}`}
                        onClick={() => setShowActionsDropdown(false)}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
                      >
                        <ExternalLink className="w-4 h-4 text-emerald-600" />
                        <span>View Linked Client</span>
                      </Link>
                      <button
                        onClick={() => {
                          setShowActionsDropdown(false);
                          setIsLinkClientModalOpen(true);
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 flex items-center gap-2"
                      >
                        <Link2 className="w-4 h-4 text-indigo-600" />
                        <span>Manage Linked Client</span>
                      </button>
                    </>
                  )}
                  {deal.status !== 'Won' && (
                    <button
                      onClick={() => {
                        setShowActionsDropdown(false);
                        setIsWonModalOpen(true);
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
                    >
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      <span>Mark as Won</span>
                    </button>
                  )}
                  {deal.status !== 'Lost' && (
                    <button
                      onClick={() => {
                        setShowActionsDropdown(false);
                        setIsLostModalOpen(true);
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                      <span>Mark as Lost</span>
                    </button>
                  )}
                </ActionDropdownPanel>
              )}
            </div>
          </div>
        </div>

        {/* Summary Metrics Bar - Matching Reference 3 */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 pt-6">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Deal Value</span>
            <span className="text-base font-bold text-slate-900">
              ₹ {deal.dealValueRupees.toLocaleString('en-IN')}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Probability</span>
            <span className="text-base font-bold text-slate-900">{deal.probability}%</span>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Expected Close</span>
            <span className="text-base font-bold text-slate-900">
              {deal.expectedCloseDate
                ? new Date(deal.expectedCloseDate).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : 'Not Set'}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Owner</span>
            <span className="text-base font-bold text-slate-900 truncate block">
              {deal.ownerName || 'Unassigned'}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Type</span>
            <span className="text-base font-bold text-slate-900 truncate block">
              {deal.serviceType}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">
              {deal.clientId ? 'Linked Client' : 'Company'}
            </span>
            <span className="text-base font-bold text-slate-900 truncate block">
              {deal.clientId
                ? deal.linkedClient?.companyName || deal.companyName
                : deal.companyName || 'Not linked'}
            </span>
          </div>
        </div>
      </div>

      {deal.status === 'Won' && !deal.clientId && (
        <div className="bg-white rounded-2xl p-5 border border-amber-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Client Handoff</h2>
            <p className="text-xs text-slate-500 mt-1">
              This opportunity is marked as Won. Link it to an existing client or create a new client account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsLinkClientModalOpen(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition"
          >
            Link to Client Management
          </button>
        </div>
      )}

      {deal.status === 'Won' && deal.clientId && (
        <div className="bg-white rounded-2xl p-5 border border-emerald-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900">Linked Client</h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3" />
              Linked to Client
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block">Client Name</span>
              <span className="font-semibold text-slate-800">{deal.linkedClient?.companyName || deal.companyName}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Client ID</span>
              <span className="font-semibold text-slate-800">{deal.linkedClient?.clientCode || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Primary Contact</span>
              <span className="font-semibold text-slate-800">
                {deal.linkedClient?.contacts?.find((c) => c.isPrimary)?.fullName ||
                  deal.linkedClient?.contacts?.[0]?.fullName ||
                  deal.contactPerson?.name ||
                  '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Email</span>
              <span className="font-semibold text-slate-800">
                {deal.linkedClient?.contacts?.find((c) => c.isPrimary)?.email ||
                  deal.linkedClient?.contacts?.[0]?.email ||
                  deal.contactPerson?.email ||
                  '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Phone</span>
              <span className="font-semibold text-slate-800">
                {deal.linkedClient?.contacts?.find((c) => c.isPrimary)?.phone ||
                  deal.linkedClient?.contacts?.[0]?.phone ||
                  deal.contactPerson?.phone ||
                  '—'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/clients/${deal.clientId}`}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition"
            >
              View Client Profile
            </Link>
            {deal.linkedProject ? (
              <Link
                href={`/projects/${deal.linkedProject._id}`}
                className="px-4 py-2 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-700 text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5"
              >
                <FolderKanban className="w-3.5 h-3.5" />
                View Project: {deal.linkedProject.projectCode}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setIsCreateProjectOpen(true)}
                className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5"
              >
                <FolderKanban className="w-3.5 h-3.5" />
                Create Project
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tabs Header */}
      <div className="border-b border-slate-200">
        <div className="flex gap-2 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all whitespace-nowrap ${
                activeTab === tab
                  ? 'border-blue-600 text-blue-600 bg-blue-50/30'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* TAB CONTENT: OVERVIEW (Matching Reference 3) */}
      {activeTab === 'Overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: Opportunity Details Card */}
          <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-6">
            <h2 className="text-base font-bold text-slate-900">Opportunity Details</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6 text-xs">
              <div>
                <span className="text-slate-400 font-medium block mb-1">Opportunity Name</span>
                <span className="text-slate-800 font-semibold">{deal.title}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Associated Lead</span>
                <span className="text-slate-800 font-semibold flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  {deal.sourceLead?.leadCode
                    ? `${deal.sourceLead.leadCode} · ${deal.sourceLead.companyName || deal.companyName}`
                    : deal.leadId
                    ? `Lead ${deal.leadId}`
                    : 'No linked lead'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Contact Person</span>
                <span className="text-slate-800 font-semibold">
                  {deal.contactPerson?.name || 'Not provided'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Current Stage</span>
                <span className="inline-block px-2.5 py-0.5 rounded-full font-bold bg-purple-50 text-purple-700 border border-purple-200">
                  {deal.stage}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Pipeline</span>
                <span className="text-slate-800 font-semibold">{deal.pipeline}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Deal Value (INR)</span>
                <span className="text-slate-900 font-bold">
                  ₹ {deal.dealValueRupees.toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Probability</span>
                <span className="text-slate-800 font-semibold">{deal.probability}%</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Expected Close</span>
                <span className="text-slate-800 font-semibold">
                  {deal.expectedCloseDate
                    ? new Date(deal.expectedCloseDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : 'Not specified'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Lead Source</span>
                <span className="text-slate-800 font-semibold">{deal.source || 'Website'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block mb-1">Priority</span>
                <span className="text-slate-800 font-semibold">{deal.priority}</span>
              </div>
            </div>

            {/* Description */}
            <div className="pt-4 border-t border-slate-100">
              <span className="text-slate-400 font-medium block text-xs mb-1">Description</span>
              <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl">
                {deal.description ||
                  'End-to-end custom development setup with customization, integrations, and ongoing team training.'}
              </p>
            </div>
          </div>

          {/* Right 1 Col: Recent Activities Card */}
          <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Recent Activities</h2>
              <button
                onClick={() => setActiveTab('Activities')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View All
              </button>
            </div>

            <div className="space-y-4">
              {deal.activities && deal.activities.length > 0 ? (
                deal.activities.slice(0, 5).map((act, i) => (
                  <div key={act._id || i} className="flex items-start gap-3 text-xs">
                    <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-slate-800">{act.action}</p>
                      {act.notes && <p className="text-slate-500 text-[11px] mt-0.5">{act.notes}</p>}
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        {new Date(act.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-slate-400 text-xs">
                  No activity logged yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: TASKS */}
      {activeTab === 'Tasks' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Opportunity Tasks</h2>
              <p className="text-xs text-slate-500">Action items, follow-ups, and deliverables</p>
            </div>
          </div>

          {/* Add task input */}
          <form onSubmit={handleAddTask} className="flex flex-wrap items-center gap-3 p-4 bg-slate-50 rounded-xl">
            <input
              type="text"
              placeholder="Add a new task (e.g. Follow up on contract draft)..."
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="flex-1 min-w-[200px] px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as any)}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <button
              type="submit"
              disabled={submittingTask}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          </form>

          {/* Tasks list */}
          <div className="space-y-2">
            {deal.tasks && deal.tasks.length > 0 ? (
              deal.tasks.map((t) => (
                <div
                  key={t.taskId}
                  className="p-3.5 rounded-xl border border-slate-100 hover:border-slate-200 bg-white flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <CheckSquare
                      className={`w-4 h-4 ${
                        t.status === 'Completed' ? 'text-emerald-500' : 'text-slate-300'
                      }`}
                    />
                    <div>
                      <span
                        className={`font-semibold ${
                          t.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {t.title}
                      </span>
                      {t.dueDate && (
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          Due: {new Date(t.dueDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                      t.priority === 'Urgent'
                        ? 'bg-rose-50 text-rose-700'
                        : t.priority === 'High'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.priority}
                  </span>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">No tasks recorded yet.</div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: NOTES */}
      {activeTab === 'Notes' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-6">
          <h2 className="text-base font-bold text-slate-900">Opportunity Notes</h2>

          {/* Add Note Form */}
          <form onSubmit={handleAddNote} className="space-y-3">
            <textarea
              rows={3}
              placeholder="Write a private note, discussion highlights, or internal comment..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingNote || !noteText.trim()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Save Note</span>
              </button>
            </div>
          </form>

          {/* Notes List */}
          <div className="space-y-3 pt-2">
            {deal.notes && deal.notes.length > 0 ? (
              deal.notes.map((n) => (
                <div key={n.noteId} className="p-4 bg-slate-50/80 rounded-xl border border-slate-100 text-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-800">{n.authorName}</span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-700 whitespace-pre-wrap">{n.text}</p>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">No notes recorded yet.</div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: HISTORY */}
      {activeTab === 'History' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">Stage Transition History</h2>

          <div className="space-y-3">
            {deal.stageHistory && deal.stageHistory.length > 0 ? (
              deal.stageHistory.map((h, i) => (
                <div key={i} className="flex items-start gap-3 text-xs p-3 rounded-xl bg-slate-50">
                  <Clock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-slate-800">
                      Moved from <span className="font-bold">{h.fromStage}</span> to{' '}
                      <span className="font-bold text-blue-600">{h.toStage}</span>
                    </p>
                    {h.notes && <p className="text-slate-500 text-[11px] mt-0.5">{h.notes}</p>}
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      By {h.changedByName} on {new Date(h.changedAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                No stage transitions recorded yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: LINKED LEADS */}
      {activeTab === 'Linked Leads' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">Linked Lead Information</h2>
          {deal.leadId ? (
            <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-blue-900">Originated from Lead #{deal.leadId}</p>
                <p className="text-[11px] text-blue-700 mt-0.5">
                  Client: {deal.companyName} &bull; Contact: {deal.contactPerson?.name || 'N/A'}
                </p>
              </div>
              <Link
                href={`/leads`}
                className="px-3 py-1.5 bg-white text-blue-600 text-xs font-semibold rounded-lg border border-blue-200 hover:bg-blue-50 transition flex items-center gap-1"
              >
                <span>View Lead</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs">
              This opportunity was created directly without linking to an existing lead.
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: ACTIVITIES, DOCUMENTS, EMAILS (Fallback) */}
      {['Activities', 'Documents', 'Emails'].includes(activeTab) && (
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">{activeTab}</h2>
          <div className="py-8 text-center text-slate-400 text-xs">
            {activeTab} records will be synchronized in real-time as interactions occur.
          </div>
        </div>
      )}

      {/* Modals */}
      <ChangeStageModal
        deal={deal}
        isOpen={isStageModalOpen}
        onClose={() => setIsStageModalOpen(false)}
        onSuccess={loadDeal}
      />

      <MarkWonModal
        deal={deal}
        isOpen={isWonModalOpen}
        onClose={() => setIsWonModalOpen(false)}
        onSuccess={loadDeal}
      />

      <MarkLostModal
        deal={deal}
        isOpen={isLostModalOpen}
        onClose={() => setIsLostModalOpen(false)}
        onSuccess={loadDeal}
      />

      <LinkClientModal
        deal={deal}
        isOpen={isLinkClientModalOpen}
        onClose={() => setIsLinkClientModalOpen(false)}
        onSuccess={loadDeal}
      />

      <CreateProjectModal
        isOpen={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
        onSuccess={loadDeal}
        prefill={{
          clientId: deal.clientId || undefined,
          clientName: deal.linkedClient?.companyName || deal.companyName,
          originatingDealId: deal._id,
          title: deal.title,
          description: deal.requirements || deal.description || '',
          budgetRupees: deal.dealValueRupees,
        }}
      />

      <SendEmailDialog
        isOpen={isSendEmailOpen}
        onClose={() => setIsSendEmailOpen(false)}
        relatedModule="deal"
        relatedRecordId={deal._id}
        defaultTo={deal.contactPerson?.email ?? ''}
        recordLabel={`${deal.dealCode} — ${deal.title}`}
        onSent={loadDeal}
      />
    </div>
  );
}

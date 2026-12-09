'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  ExternalLink,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Clock,
  User,
  Briefcase,
  AlertTriangle,
  Edit3,
  FileText,
  RotateCcw,
  CheckCircle2,
  ShieldAlert,
  SearchX,
  Plus,
  RefreshCw,
  TrendingUp,
  DollarSign,
  Layers,
  FolderGit2,
  Check,
  Award,
  Share2,
  MoreHorizontal,
  FileCheck,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/Button';
import { IClientAccount, ClientStatus, AccountHealth } from '@/types/clients';
import { fetchClientById, toggleClientTask } from '@/lib/clientsApi';
import {
  CreateAccountModal,
  ChangeAccountStatusModal,
  AddContactModal,
  AddTaskModal,
  AddNoteModal,
} from '@/components/modules/clients/ClientModals';
import { CreateProjectModal } from '@/components/modules/projects/ProjectModals';
import { SendEmailDialog } from '@/components/modules/email/SendEmailDialog';

interface ClientDetailPageProps {
  params: { id: string };
}

export default function ClientDetailPage({ params }: ClientDetailPageProps) {
  const router = useRouter();
  const routeParams = useParams();
  const clientId = (params?.id || (routeParams?.id as string)) || '';

  const [client, setClient] = useState<IClientAccount | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs
  const [activeTab, setActiveTab] = useState<
    'Overview' | 'Activities' | 'Contacts' | 'Related Leads' | 'Opportunities' | 'Notes' | 'Documents' | 'Timeline'
  >('Overview');

  // Modals
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isSendEmailOpen, setIsSendEmailOpen] = useState(false);

  const loadClient = async () => {
    if (!clientId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchClientById(clientId);
      setClient(data);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Client account not found');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadClient();
  }, [clientId]);

  const handleToggleTask = async (taskId: string) => {
    if (!client) return;
    try {
      await toggleClientTask(client._id, taskId);
      loadClient();
    } catch (err) {
      console.error(err);
    }
  };

  if (isLoading) {
    return (
      <PageContainer>
        <div className="py-24 text-center space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">Loading client account from database...</p>
        </div>
      </PageContainer>
    );
  }

  if (error || !client) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto my-12 bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mx-auto">
            <SearchX className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-navy-900">Client Account Not Found</h2>
            <p className="text-sm text-slate-500">
              No corporate account with ID or code{' '}
              <span className="font-mono font-semibold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                &ldquo;{params.id}&rdquo;
              </span>{' '}
              could be located in the current database.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/clients"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Client Directory</span>
            </Link>
          </div>
        </div>
      </PageContainer>
    );
  }

  const renderStatusBadge = (status: ClientStatus) => {
    switch (status) {
      case 'Active':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Active Account
          </span>
        );
      case 'Onboarding':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            Onboarding Phase
          </span>
        );
      case 'On Hold':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Account on Hold
          </span>
        );
      case 'Inactive':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            Inactive Account
          </span>
        );
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs bg-slate-100">{status}</span>;
    }
  };

  const renderHealthBadge = (health: AccountHealth) => {
    switch (health) {
      case 'Healthy':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Healthy ({client.healthScore || 90}%)
          </span>
        );
      case 'At Risk':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            At Risk ({client.healthScore || 65}%)
          </span>
        );
      case 'Needs Attention':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
            Needs Attention ({client.healthScore || 45}%)
          </span>
        );
    }
  };

  return (
    <PageContainer>
      <div className="space-y-5 pb-16">
        {/* =====================================================================
            1. TOP NAVIGATION & HEADER ACTION BAR
            ===================================================================== */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            <Link
              href="/clients"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Client Directory</span>
            </Link>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                {client.companyName}
              </h1>
              <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                {client.clientCode}
              </span>
              {renderStatusBadge(client.status)}
              {renderHealthBadge(client.accountHealth)}
            </div>
            <p className="text-xs text-slate-500">
              {client.accountType} Account • Managed by <span className="font-semibold text-slate-700">{client.accountOwnerName}</span> • {client.location}
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsStatusModalOpen(true)}
              className="text-xs font-semibold text-slate-700 bg-white"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1 text-slate-500" />
              Change Status
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsNoteModalOpen(true)}
              className="text-xs font-semibold text-slate-700 bg-white"
            >
              <FileText className="w-3.5 h-3.5 mr-1 text-slate-500" />
              + Note
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsTaskModalOpen(true)}
              className="text-xs font-semibold text-slate-700 bg-white"
            >
              <Clock className="w-3.5 h-3.5 mr-1 text-slate-500" />
              + Task
            </Button>

            <Link
              href="/deals"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
            >
              <Briefcase className="w-3.5 h-3.5 text-blue-600" />
              <span>+ Opportunity</span>
            </Link>

            <button
              type="button"
              onClick={() => setIsCreateProjectOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
            >
              <FolderGit2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>+ Project</span>
            </button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsSendEmailOpen(true)}
              className="text-xs font-semibold text-slate-700 bg-white"
            >
              <Mail className="w-3.5 h-3.5 mr-1 text-slate-500" />
              Send Email
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsEditModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Edit3 className="w-3.5 h-3.5 mr-1" />
              Edit Client
            </Button>
          </div>
        </div>

        {/* =====================================================================
            2. NAVIGATION TABS (8 Tabs matching Step 3.15 specification)
            ===================================================================== */}
        <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto text-xs font-medium">
          {[
            'Overview',
            'Activities',
            'Contacts',
            'Related Leads',
            'Opportunities',
            'Notes',
            'Documents',
            'Timeline',
          ].map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`px-4 py-2.5 border-b-2 whitespace-nowrap transition-colors font-semibold ${
                  isActive
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab}
                {tab === 'Contacts' && client.contacts?.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-slate-100 text-[10px] text-slate-600 font-bold">
                    {client.contacts.length}
                  </span>
                )}
                {tab === 'Opportunities' && client.linkedDeals && client.linkedDeals.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-blue-100 text-[10px] text-blue-700 font-bold">
                    {client.linkedDeals.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* =====================================================================
            3. TAB CONTENT
            ===================================================================== */}
        {activeTab === 'Overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* ---------------------------------------------------------------
                LEFT COLUMN (4 Cols): Company Info, Contacts, Related Leads
                --------------------------------------------------------------- */}
            <div className="lg:col-span-4 space-y-4">
              {/* Card 1: Company Profile */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    Company Profile
                  </h3>
                  <button
                    onClick={() => setIsEditModalOpen(true)}
                    className="text-slate-400 hover:text-blue-600 text-[11px] font-semibold"
                  >
                    Edit
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block">Industry Sector</span>
                    <span className="font-semibold text-slate-800">{client.industry}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block">Website Domain</span>
                    {client.website ? (
                      <a
                        href={client.website.startsWith('http') ? client.website : `https://${client.website}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <span>{client.website}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-slate-400 italic">Not specified</span>
                    )}
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block">Billing Location</span>
                    <span className="text-slate-700">{client.location}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block">GSTIN / Tax ID</span>
                    <span className="font-mono text-slate-700 font-semibold">
                      {client.gstin || 'Not registered'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Key Stakeholders & Contacts */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-4 h-4 text-blue-600" />
                    Key Contacts ({client.contacts?.length || 0})
                  </h3>
                  <button
                    onClick={() => setIsContactModalOpen(true)}
                    className="text-blue-600 hover:text-blue-700 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  {client.contacts && client.contacts.length > 0 ? (
                    client.contacts.map((contact, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">{contact.fullName}</span>
                          {contact.isPrimary && (
                            <span className="text-[10px] bg-blue-100 text-blue-700 font-bold px-1.5 py-0.2 rounded-full">
                              Primary
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 block">
                          {contact.designation || 'Stakeholder'}
                        </span>
                        <div className="flex items-center gap-1 text-slate-600 text-[11px] pt-0.5">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{contact.email}</span>
                        </div>
                        <div className="flex items-center gap-1 text-slate-600 text-[11px]">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{contact.phone}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-400 italic text-[11px]">No contacts recorded yet.</p>
                  )}
                </div>
              </div>

              {/* Card 3: Associated Leads */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-blue-600" />
                  Originating & Related Leads
                </h3>
                <div className="space-y-2 text-xs">
                  {client.linkedLeads && client.linkedLeads.length > 0 ? (
                    client.linkedLeads.map((lead: any, idx: number) => (
                      <div key={idx} className="p-2 rounded-lg border border-slate-100 bg-slate-50">
                        <span className="font-semibold text-slate-800 block">
                          {lead.leadCode} — {lead.title || lead.company}
                        </span>
                        <span className="text-[11px] text-slate-500 block">
                          Status: {lead.status} • Stage: {lead.pipelineStage || 'Qualified'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-400 italic text-[11px]">
                      Converted directly into account or no active duplicate leads.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* ---------------------------------------------------------------
                MIDDLE COLUMN (4 Cols): Requirements, Tasks, Notes, Activities
                --------------------------------------------------------------- */}
            <div className="lg:col-span-4 space-y-4">
              {/* Requirements Summary */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-2">
                <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-blue-600" />
                  Requirements & SLA Scope
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {client.requirementsSummary ||
                    'Standard corporate enterprise account SLA with periodic milestone reviews and quarterly health audits.'}
                </p>
              </div>

              {/* Open Tasks Checklist */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-blue-600" />
                    Open Account Tasks ({client.tasks?.filter((t) => t.status === 'Pending').length || 0})
                  </h3>
                  <button
                    onClick={() => setIsTaskModalOpen(true)}
                    className="text-blue-600 hover:text-blue-700 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  {client.tasks && client.tasks.length > 0 ? (
                    client.tasks.map((task) => (
                      <div
                        key={task.taskId}
                        className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={task.status === 'Completed'}
                          onChange={() => handleToggleTask(task.taskId)}
                          className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="flex-1">
                          <span
                            className={`font-semibold block ${
                              task.status === 'Completed'
                                ? 'line-through text-slate-400'
                                : 'text-slate-800'
                            }`}
                          >
                            {task.title}
                          </span>
                          <span className="text-[11px] text-slate-400 block">
                            Due: {task.dueDate || 'No date set'} • Priority: {task.priority}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-400 italic text-[11px]">No pending tasks.</p>
                  )}
                </div>
              </div>

              {/* Internal Directives & Notes */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-blue-600" />
                    Internal Account Notes
                  </h3>
                  <button
                    onClick={() => setIsNoteModalOpen(true)}
                    className="text-blue-600 hover:text-blue-700 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Note
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  {client.notes && client.notes.length > 0 ? (
                    client.notes.map((note) => (
                      <div
                        key={note.noteId}
                        className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 space-y-1"
                      >
                        <p className="text-slate-700">{note.text}</p>
                        <span className="text-[10px] text-slate-400 block">
                          By {note.authorName} •{' '}
                          {new Date(note.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-400 italic text-[11px]">No notes logged yet.</p>
                  )}
                </div>
              </div>
            </div>

            {/* ---------------------------------------------------------------
                RIGHT COLUMN (4 Cols): Health Score, Renewal, Opportunities, Docs
                --------------------------------------------------------------- */}
            <div className="lg:col-span-4 space-y-4">
              {/* Account Health Breakdown */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-blue-600" />
                  Account Health & Score
                </h3>

                <div className="flex items-center gap-3">
                  <div className="text-3xl font-extrabold text-navy-900">
                    {client.healthScore || 88}
                    <span className="text-sm font-normal text-slate-400">/100</span>
                  </div>
                  <div>{renderHealthBadge(client.accountHealth)}</div>
                </div>

                <div className="space-y-2 text-xs pt-1 border-t border-slate-100">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-500">Service SLA Compliance</span>
                    <span className="font-semibold text-emerald-600">98% Satisfied</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-500">Communication Frequency</span>
                    <span className="font-semibold text-emerald-600">Active (Weekly)</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-500">Invoice Payment Record</span>
                    <span className="font-semibold text-slate-700">On Time</span>
                  </div>
                </div>
              </div>

              {/* Renewal Snapshot */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                  <RefreshCw className="w-4 h-4 text-blue-600" />
                  Commercial & Renewal Snapshot
                </h3>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500">Annual Contract Value (ACV)</span>
                    <span className="font-bold text-slate-900">
                      ₹{(client.annualContractValueRupees || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500">Next Renewal Date</span>
                    <span className="font-semibold text-slate-800">
                      {client.renewalDate
                        ? new Date(client.renewalDate).toLocaleDateString('en-US', {
                            month: 'short',
                            day: '2-digit',
                            year: 'numeric',
                          })
                        : 'No upcoming renewal'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Renewal Status</span>
                    <span className="font-semibold text-blue-600">
                      {client.renewalStatus || 'Upcoming'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Linked Sales Pipeline Opportunities */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-blue-600" />
                    Sales Pipeline Deals
                  </h3>
                  <Link
                    href="/deals"
                    className="text-blue-600 hover:text-blue-700 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> New Deal
                  </Link>
                </div>

                <div className="space-y-2 text-xs">
                  {client.linkedDeals && client.linkedDeals.length > 0 ? (
                    client.linkedDeals.map((deal: any) => (
                      <div
                        key={deal._id}
                        className="p-2.5 rounded-lg border border-slate-100 hover:border-blue-200 transition-colors bg-white space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <Link
                            href={`/deals/${deal._id}`}
                            className="font-bold text-navy-900 hover:text-blue-600 transition-colors"
                          >
                            {deal.title}
                          </Link>
                          <span className="font-semibold text-slate-800 text-[11px]">
                            ₹{(deal.dealValueRupees || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>Stage: {deal.stage}</span>
                          <span
                            className={`font-semibold ${
                              deal.status === 'Won'
                                ? 'text-emerald-600'
                                : deal.status === 'Lost'
                                ? 'text-rose-600'
                                : 'text-blue-600'
                            }`}
                          >
                            {deal.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4 bg-slate-50 rounded-lg">
                      <p className="text-slate-400 text-[11px] mb-2">No active opportunities linked yet.</p>
                      <Link
                        href="/deals"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                      >
                        <span>Create in Sales Pipeline</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FolderGit2 className="w-4 h-4 text-indigo-600" />
                    Related Projects
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCreateProjectOpen(true)}
                      className="text-indigo-600 hover:text-indigo-700 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> New Project
                    </button>
                    <Link
                      href="/projects"
                      className="text-blue-600 hover:text-blue-700 text-[11px] font-semibold"
                    >
                      Project Management
                    </Link>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  {client.linkedProjects && client.linkedProjects.length > 0 ? (
                    client.linkedProjects.map((project) => (
                      <div key={project._id} className="p-2.5 rounded-lg border border-slate-100">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-navy-900">{project.title}</span>
                          <span className="text-[11px] font-semibold text-slate-500">{project.status}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {project.projectCode || 'Project'} · {project.projectManagerName || 'Unassigned'}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-center py-4 text-slate-400 text-[11px]">No related projects yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* -------------------------------------------------------------------
            OTHER TABS: Activities, Contacts, Opportunities, etc.
            ------------------------------------------------------------------- */}
        {activeTab === 'Activities' && (
          <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-navy-900">Activity History & Audit Trail</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {client.activities && client.activities.length > 0 ? (
                client.activities.map((act) => (
                  <div key={act.activityId} className="py-3 flex items-start justify-between gap-4">
                    <div className="space-y-0.5">
                      <span className="font-bold text-slate-800 block">{act.title}</span>
                      <p className="text-slate-600 text-[11px]">{act.description}</p>
                      <span className="text-[10px] text-slate-400">By {act.performedByName}</span>
                    </div>
                    <span className="text-slate-400 text-[11px] whitespace-nowrap">
                      {new Date(act.timestamp).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-slate-400 italic">No activity recorded yet.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'Contacts' && (
          <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-navy-900">All Registered Stakeholder Contacts</h3>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsContactModalOpen(true)}
                className="bg-blue-600 text-xs text-white"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Contact
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {client.contacts?.map((c, i) => (
                <div key={i} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{c.fullName}</span>
                    {c.isPrimary && (
                      <span className="bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded-full text-[10px]">
                        Primary
                      </span>
                    )}
                  </div>
                  <span className="text-slate-500 block">{c.designation || 'Stakeholder'}</span>
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <p className="text-slate-700 flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{c.email}</span>
                    </p>
                    <p className="text-slate-700 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{c.phone}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'Opportunities' && (
          <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-navy-900">Commercial Opportunities (Deals)</h3>
                <p className="text-xs text-slate-500">Integrated directly with Sales Pipeline</p>
              </div>
              <Link
                href="/deals"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Create Opportunity</span>
              </Link>
            </div>

            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-500 uppercase">
                    <th className="py-2.5 px-3">Opportunity Name</th>
                    <th className="py-2.5 px-3">Service Type</th>
                    <th className="py-2.5 px-3">Stage</th>
                    <th className="py-2.5 px-3">Deal Value</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Owner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {client.linkedDeals && client.linkedDeals.length > 0 ? (
                    client.linkedDeals.map((deal: any) => (
                      <tr key={deal._id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-3 font-bold text-blue-600">
                          <Link href={`/deals/${deal._id}`} className="hover:underline">
                            {deal.title}
                          </Link>
                        </td>
                        <td className="py-3 px-3 text-slate-700">{deal.serviceType}</td>
                        <td className="py-3 px-3">{deal.stage}</td>
                        <td className="py-3 px-3 font-semibold text-slate-900">
                          ₹{(deal.dealValueRupees || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold text-[11px] ${
                              deal.status === 'Won'
                                ? 'bg-emerald-50 text-emerald-700'
                                : deal.status === 'Lost'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {deal.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-600">{deal.ownerName}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                        No opportunities linked to this account.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'Notes' && (
          <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-navy-900">Account Directives & Internal Notes</h3>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsNoteModalOpen(true)}
                className="bg-blue-600 text-xs text-white"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Note
              </Button>
            </div>
            <div className="space-y-3 text-xs">
              {client.notes?.map((n) => (
                <div key={n.noteId} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                  <p className="text-slate-800 leading-relaxed">{n.text}</p>
                  <span className="text-[11px] text-slate-400 block">
                    Recorded by <span className="font-semibold text-slate-600">{n.authorName}</span> on{' '}
                    {new Date(n.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'Documents' && (
          <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-navy-900">Corporate Documents & Signed Agreements</h3>
              <Button variant="outline" size="sm" className="text-xs">
                <FileCheck className="w-3.5 h-3.5 mr-1 text-slate-500" /> Upload Agreement
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {[
                { name: 'Master Services Agreement (MSA)', type: 'PDF', size: '2.4 MB', date: 'Signed' },
                { name: 'Non-Disclosure Agreement (NDA)', type: 'PDF', size: '1.1 MB', date: 'Executed' },
                { name: 'Statement of Work (SOW) - 2027', type: 'PDF', size: '3.8 MB', date: 'Active' },
              ].map((doc, i) => (
                <div key={i} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between bg-white">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-[10px]">
                      {doc.type}
                    </div>
                    <div>
                      <span className="font-bold text-slate-800 block">{doc.name}</span>
                      <span className="text-[11px] text-slate-400">{doc.size} • {doc.date}</span>
                    </div>
                  </div>
                  <button className="text-blue-600 hover:text-blue-700 text-xs font-semibold">
                    Download
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modals */}
        <CreateAccountModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={loadClient}
          accountToEdit={client}
        />

        <ChangeAccountStatusModal
          isOpen={isStatusModalOpen}
          onClose={() => setIsStatusModalOpen(false)}
          onSuccess={loadClient}
          client={client}
        />

        <AddContactModal
          isOpen={isContactModalOpen}
          onClose={() => setIsContactModalOpen(false)}
          onSuccess={loadClient}
          client={client}
        />

        <AddTaskModal
          isOpen={isTaskModalOpen}
          onClose={() => setIsTaskModalOpen(false)}
          onSuccess={loadClient}
          client={client}
        />

        <AddNoteModal
          isOpen={isNoteModalOpen}
          onClose={() => setIsNoteModalOpen(false)}
          onSuccess={loadClient}
          client={client}
        />

        <CreateProjectModal
          isOpen={isCreateProjectOpen}
          onClose={() => setIsCreateProjectOpen(false)}
          onSuccess={loadClient}
          prefill={{
            clientId: client._id,
            clientName: client.companyName,
          }}
        />

        <SendEmailDialog
          isOpen={isSendEmailOpen}
          onClose={() => setIsSendEmailOpen(false)}
          relatedModule="client"
          relatedRecordId={client._id}
          defaultTo={
            client.contacts?.find((c) => c.isPrimary)?.email ??
            client.contacts?.[0]?.email ??
            ''
          }
          recordLabel={`${client.clientCode} — ${client.companyName}`}
          onSent={loadClient}
        />
      </div>
    </PageContainer>
  );
}

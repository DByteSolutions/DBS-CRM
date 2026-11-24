'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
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
  ArrowLeft,
  ShieldAlert,
  CheckCircle2,
  FolderGit2,
} from 'lucide-react';
import { Client, ClientStatus } from '@/types/clients';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ClientContacts } from './ClientContacts';
import { ClientActivityTimeline } from './ClientActivityTimeline';
import { ClientRelatedRecords } from './ClientRelatedRecords';
import { ClientFormModal } from './ClientFormModal';
import { ClientNotesModal } from './ClientNotesModal';
import { ClientStatusModal } from './ClientStatusModal';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ClientDetailViewProps {
  client: Client;
}

export function ClientDetailView({ client }: ClientDetailViewProps) {
  const { role } = useRolePreview();
  const canEdit = role !== 'HR';

  // Modal Triggers
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);

  // Status badge helper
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
      case 'Archived':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-700 border border-slate-300">
            Archived
          </span>
        );
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          Top Breadcrumb & Actions Bar
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <Link
            href="/clients"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Client Directory</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {client.companyName}
            </h1>
            <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
              {client.clientCode}
            </span>
            {renderStatusBadge(client.status)}
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsStatusModalOpen(true)}
            className="text-slate-700 border-slate-200 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Change Status
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsNoteModalOpen(true)}
            className="text-slate-700 border-slate-200 hover:bg-slate-50"
          >
            <FileText className="w-3.5 h-3.5 mr-1.5" />
            + Add Note
          </Button>

          {canEdit && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsEditModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              <Edit3 className="w-3.5 h-3.5 mr-1.5" />
              Edit Client
            </Button>
          )}
        </div>
      </div>

      {/* Needs Attention Alert Banner if flagged */}
      {client.needsAttention && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <h4 className="font-bold text-amber-950">
              Account Action Required (Needs Attention)
            </h4>
            <p className="text-amber-800 leading-relaxed">
              {client.attentionReason ||
                'This client has an overdue follow-up date or pending onboarding prerequisite requiring management review.'}
            </p>
          </div>
        </div>
      )}

      {/* =========================================================================
          Client Profile Overview Card (Compact & Comprehensive)
          ========================================================================= */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
          <h2 className="text-sm font-bold text-navy-900 uppercase tracking-wider flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <span>Corporate Account Profile</span>
          </h2>
          <div className="text-xs text-slate-400">
            Created on {client.createdAt} • Last activity {client.lastActivity}
          </div>
        </div>

        {/* 4-Column Grid of Core Attributes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* Col 1: Industry & Domain */}
          <div className="space-y-2">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block">Industry Sector</span>
              <span className="font-semibold text-slate-800">{client.industry}</span>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block">Website Domain</span>
              {client.website ? (
                <a
                  href={client.website}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-indigo-600 hover:underline flex items-center gap-1 truncate"
                >
                  <span>{client.domain || client.website}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <span className="text-slate-400 italic">Not specified</span>
              )}
            </div>
          </div>

          {/* Col 2: Service Category & Scope */}
          <div className="space-y-2">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block">Service Category</span>
              <span className="font-semibold text-slate-800">{client.serviceCategory}</span>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block">Deliverable Requirement</span>
              <span className="text-slate-600 line-clamp-2">{client.serviceRequirement}</span>
            </div>
          </div>

          {/* Col 3: Primary Contact & Manager */}
          <div className="space-y-2">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block">Primary Contact</span>
              <span className="font-semibold text-slate-800 block">{client.primaryContact.fullName}</span>
              <span className="text-slate-500 text-[11px]">{client.primaryContact.designation}</span>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block">Account Manager</span>
              <span className="font-semibold text-slate-800">{client.accountManager.name}</span>
            </div>
          </div>

          {/* Col 4: Location & GSTIN */}
          <div className="space-y-2">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block">Billing Location</span>
              <span className="text-slate-700 block">
                {client.billingAddress.city}, {client.billingAddress.state}
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                {client.billingAddress.street}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block">GSTIN / Tax ID</span>
              <span className="font-mono text-slate-700 font-semibold">
                {client.taxIdOrGst || 'Not registered'}
              </span>
            </div>
          </div>
        </div>

        {/* Notes if available */}
        {client.notes && (
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/60 text-xs text-slate-600 space-y-1">
            <span className="font-bold text-slate-700 text-[11px] uppercase tracking-wider block">
              Account Notes & Directives:
            </span>
            <p className="leading-relaxed">{client.notes}</p>
          </div>
        )}
      </div>

      {/* =========================================================================
          Middle Section: Stakeholder Contacts Roster
          ========================================================================= */}
      <ClientContacts client={client} />

      {/* =========================================================================
          Related Records: Projects, Deals, Financials, Documents
          ========================================================================= */}
      <div id="projects">
        <ClientRelatedRecords client={client} />
      </div>

      {/* =========================================================================
          Bottom Section: Chronological Activity Timeline & Notes
          ========================================================================= */}
      <ClientActivityTimeline
        client={client}
        onOpenNoteModal={() => setIsNoteModalOpen(true)}
      />

      {/* Modals */}
      <ClientFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        clientToEdit={client}
      />

      <ClientNotesModal
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        client={client}
      />

      <ClientStatusModal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        client={client}
      />
    </div>
  );
}

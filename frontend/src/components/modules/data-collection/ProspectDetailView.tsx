'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Building,
  User,
  Phone,
  Mail,
  Globe,
  Briefcase,
  IndianRupee,
  CheckCircle2,
  Clock,
  ArrowRightCircle,
  Edit,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  History,
  FileText,
  Calendar,
} from 'lucide-react';
import { Prospect } from '@/types/prospects';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { formatINR } from '@/lib/currency';
import { ProspectVerificationModal } from './ProspectVerificationModal';
import { ProspectConversionModal } from './ProspectConversionModal';
import { ProspectFormModal } from './ProspectFormModal';
import { useProspects } from '@/context/ProspectContext';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ProspectDetailViewProps {
  prospect: Prospect;
}

export function ProspectDetailView({ prospect }: ProspectDetailViewProps) {
  const { verifyProspect, updateProspect } = useProspects();
  const { role } = useRolePreview();

  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const isConverted = prospect.verificationStatus === 'Converted to Lead' && prospect.convertedLeadId;
  const isEligibleToConvert = prospect.verificationStatus === 'Verified' && !isConverted;
  const canVerify = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'EMPLOYEE';
  const canConvert = role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'EMPLOYEE';

  return (
    <div className="space-y-5">
      {/* Back Link & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            href="/data-collection"
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-navy-900 hover:bg-slate-50 transition-colors shadow-xs"
            title="Back to All Prospects"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {prospect.prospectCode}
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-navy-900 tracking-tight">
                {prospect.companyName}
              </h1>
              <Badge variant={isConverted ? 'purple' : prospect.verificationStatus === 'Verified' ? 'success' : 'default'} size="sm">
                {prospect.verificationStatus}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Source: <strong className="text-slate-700">{prospect.source}</strong> • Industry: {prospect.industry} • Harvested on {prospect.collectionDate}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {/* Convert to Lead (if verified) */}
          {isEligibleToConvert && canConvert && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsConvertModalOpen(true)}
              className="gap-1.5 font-bold text-xs shadow-xs bg-gradient-to-r from-purple-600 to-indigo-600"
            >
              <ArrowRightCircle className="w-4 h-4" />
              <span>Convert to Lead</span>
            </Button>
          )}

          {/* View Converted Lead Link */}
          {isConverted && (
            <Link href={`/leads/${prospect.convertedLeadId}`}>
              <Button variant="primary" size="sm" className="gap-1.5 font-bold text-xs shadow-xs">
                <span>View Converted Lead ({prospect.convertedLeadCode})</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </Link>
          )}

          {/* Verify Record Action */}
          {!isConverted && canVerify && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsVerifyModalOpen(true)}
              className="gap-1.5 text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Verify Record</span>
            </Button>
          )}

          {/* Edit Prospect */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditModalOpen(true)}
            className="gap-1.5 text-xs font-semibold"
          >
            <Edit className="w-3.5 h-3.5 text-slate-500" />
            <span>Edit</span>
          </Button>
        </div>
      </div>

      {/* Duplicate Warning Alert Banner (if flagged) */}
      {prospect.potentialDuplicates && prospect.potentialDuplicates.length > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold text-sm text-amber-800">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>Potential Duplicate Radar Warning</span>
          </div>
          <div className="space-y-1 pl-6">
            {prospect.potentialDuplicates.map((dup, idx) => (
              <p key={idx} className="text-xs">
                • <strong>{dup.matchedEntity} Match:</strong> {dup.reason}
              </p>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 pl-6 italic">
            Please cross-verify before promoting this prospect into the primary sales pipeline to avoid fragmented customer records.
          </p>
        </div>
      )}

      {/* Converted Lead Banner (if converted) */}
      {isConverted && (
        <div className="p-4 bg-purple-50/80 border border-purple-200 rounded-xl flex items-center justify-between gap-3 text-xs text-purple-900">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center text-purple-700 flex-shrink-0">
              <CheckCircle2 className="w-5 h-5 stroke-2" />
            </div>
            <div>
              <h4 className="font-bold text-sm">Promoted to Sales Pipeline</h4>
              <p className="text-purple-800">
                This prospect was qualified and converted into active Lead <strong>{prospect.convertedLeadCode}</strong> on {prospect.convertedAt}.
              </p>
            </div>
          </div>
          <Link
            href={`/leads/${prospect.convertedLeadId}`}
            className="px-3 py-1.5 rounded-lg bg-white border border-purple-200 hover:bg-purple-100 text-purple-700 font-bold text-xs inline-flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <span>Open Lead Record</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Main Grid: Left Column Overview vs Right Column Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column: Core Overview Card */}
        <div className="space-y-4">
          <Card className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Research Profile
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {prospect.industry}
              </span>
            </div>

            {/* Contact Details */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2.5 text-slate-700">
                <User className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="font-semibold text-navy-900">
                  {prospect.contactPerson.name || 'Contact person not specified'}
                </span>
                {prospect.contactPerson.designation && (
                  <span className="text-slate-400">({prospect.contactPerson.designation})</span>
                )}
              </div>

              {prospect.contactPerson.phone && (
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <a
                    href={`tel:${prospect.contactPerson.phone}`}
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    {prospect.contactPerson.phone}
                  </a>
                </div>
              )}

              {prospect.contactPerson.email && (
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <a
                    href={`mailto:${prospect.contactPerson.email}`}
                    className="font-medium text-indigo-600 hover:underline truncate"
                  >
                    {prospect.contactPerson.email}
                  </a>
                </div>
              )}

              {prospect.website && (
                <div className="flex items-center gap-2.5 text-indigo-600">
                  <Globe className="w-4 h-4 flex-shrink-0" />
                  <a
                    href={prospect.website.startsWith('http') ? prospect.website : `https://${prospect.website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline truncate"
                  >
                    {prospect.website}
                  </a>
                </div>
              )}

              <div className="flex items-center gap-2.5 text-slate-700">
                <Building className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span>{prospect.location || 'India (Pan-India)'}</span>
              </div>
            </div>

            {/* Requirement & Budget (INR) */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Target Requirement
              </span>
              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-1 text-xs">
                <span className="font-bold text-navy-900 block">
                  {prospect.serviceRequirement || 'Custom Technology Solution'}
                </span>
                <div className="flex items-center gap-1.5 font-extrabold text-indigo-700 text-sm">
                  <span>Estimated Value:</span>
                  <span>
                    {prospect.estimatedBudgetRupees
                      ? formatINR(prospect.estimatedBudgetRupees)
                      : 'Unestimated Budget'}
                  </span>
                </div>
              </div>
            </div>

            {/* Ingestion & Staff Assignment */}
            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Staff Assignment
              </span>
              <div className="flex items-center gap-2">
                <Avatar name={prospect.assignedTo.name} size="sm" />
                <div>
                  <span className="font-bold text-navy-900 block">{prospect.assignedTo.name}</span>
                  <span className="text-[10px] text-slate-400">Assigned Staff</span>
                </div>
              </div>

              <div className="space-y-1 pt-1 text-slate-500 text-[11px]">
                <div className="flex justify-between">
                  <span>Harvested By:</span>
                  <span className="font-medium text-slate-700">{prospect.collectedBy.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Collection Date:</span>
                  <span className="font-medium text-slate-700">{prospect.collectionDate}</span>
                </div>
              </div>
            </div>

            {/* Verification Status Card */}
            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Verification Decision
              </span>
              {prospect.verificationInfo ? (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-700 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{prospect.verificationInfo.decision}</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {prospect.verificationInfo.verifiedAt}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Reviewed by <strong>{prospect.verificationInfo.verifiedBy}</strong> ({prospect.verificationInfo.verifiedByRole})
                  </p>
                  {prospect.verificationInfo.notes && (
                    <p className="text-[11px] text-slate-700 italic pt-1 border-t border-slate-200/60">
                      &quot;{prospect.verificationInfo.notes}&quot;
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-slate-400 text-xs">
                  Record has not yet undergone formal review. Status is currently <strong>{prospect.verificationStatus}</strong>.
                </p>
              )}
            </div>
          </Card>
        </div>

        {/* Right Column: Research Notes & Activity Timeline */}
        <div className="lg:col-span-2 space-y-4">
          {/* Research Notes Card */}
          <Card className="p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              <span>Research Notes & Market Intelligence</span>
            </h3>

            {prospect.researchNotes ? (
              <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                {prospect.researchNotes}
              </p>
            ) : (
              <p className="text-xs text-slate-400 italic">
                No detailed research notes captured for this entry yet.
              </p>
            )}
          </Card>

          {/* Activity Timeline Card */}
          <Card className="p-4 sm:p-5 space-y-4">
            <div className="space-y-0.5 pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600" />
                <span>Data Ingestion & Lifecycle History</span>
              </h3>
              <p className="text-xs text-slate-500">
                Audit trail tracking ingestion, review decisions, and lead qualification milestones.
              </p>
            </div>

            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {prospect.activities.map((act) => (
                <div key={act.id} className="relative space-y-1 text-xs">
                  <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-white border-2 border-indigo-600 flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-navy-900">{act.summary}</span>
                    <span className="text-[10px] font-mono text-slate-400">{act.timestamp}</span>
                  </div>

                  {act.detailedNotes && (
                    <p className="text-slate-600 text-xs bg-slate-50/70 p-2 rounded-lg border border-slate-100">
                      {act.detailedNotes}
                    </p>
                  )}

                  <span className="text-[11px] text-slate-400 block">
                    Recorded by <strong>{act.author.name}</strong> ({act.author.role})
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Modals */}
      <ProspectVerificationModal
        isOpen={isVerifyModalOpen}
        onClose={() => setIsVerifyModalOpen(false)}
        prospect={prospect}
        onVerify={(id, decision, notes) => verifyProspect(id, decision, notes)}
      />

      <ProspectConversionModal
        isOpen={isConvertModalOpen}
        onClose={() => setIsConvertModalOpen(false)}
        prospect={prospect}
      />

      <ProspectFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        prospectToEdit={prospect}
        onSave={(data) => updateProspect(prospect.id, data)}
      />
    </div>
  );
}

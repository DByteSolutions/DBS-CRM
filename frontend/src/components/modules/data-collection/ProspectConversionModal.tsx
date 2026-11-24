'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRightCircle, CheckCircle2, AlertTriangle, ExternalLink, UserCheck, Briefcase } from 'lucide-react';
import { Prospect } from '@/types/prospects';
import { LeadPriority, LEAD_PRIORITIES } from '@/types/leads';
import { SALES_TEAM_MEMBERS, SERVICE_REQUIREMENTS } from '@/mocks/leadsDataConstants';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { formatINR } from '@/lib/currency';
import { useProspects } from '@/context/ProspectContext';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ProspectConversionModalProps {
  isOpen: boolean;
  onClose: () => void;
  prospect: Prospect | null;
  onConvertedSuccessfully?: (leadId: string) => void;
}

export function ProspectConversionModal({
  isOpen,
  onClose,
  prospect,
  onConvertedSuccessfully,
}: ProspectConversionModalProps) {
  const { convertProspectToLead, checkDuplicatesForInput } = useProspects();
  const { mockUser } = useRolePreview();

  const [serviceRequirement, setServiceRequirement] = useState('');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState(SALES_TEAM_MEMBERS[0].id);
  const [priority, setPriority] = useState<LeadPriority>('High');
  const [budgetStr, setBudgetStr] = useState('');
  const [initialFollowUpDate, setInitialFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [convertedLeadResult, setConvertedLeadResult] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (prospect) {
      setServiceRequirement(prospect.serviceRequirement || SERVICE_REQUIREMENTS[0]);
      setAssignedEmployeeId(prospect.assignedTo.id);
      setPriority('High');
      setBudgetStr(prospect.estimatedBudgetRupees ? prospect.estimatedBudgetRupees.toString() : '');
      setInitialFollowUpDate('');
      setNotes(prospect.researchNotes || '');
      setConvertedLeadResult(null);
      setErrorMsg('');
    }
  }, [prospect, isOpen]);

  if (!prospect) return null;

  // Check if already converted
  const isAlreadyConverted = prospect.verificationStatus === 'Converted to Lead' && prospect.convertedLeadId;

  // Duplicate Check against active leads
  const duplicateMatches = checkDuplicatesForInput({
    email: prospect.contactPerson.email,
    phone: prospect.contactPerson.phone,
    website: prospect.website,
  }).filter((m) => m.matchedEntity === 'Lead');

  const handleConvert = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    const parsedBudget = budgetStr ? parseFloat(budgetStr.replace(/,/g, '')) : undefined;

    const result = convertProspectToLead({
      prospectId: prospect.id,
      serviceRequirement,
      estimatedBudgetRupees: parsedBudget && !isNaN(parsedBudget) ? parsedBudget : undefined,
      assignedEmployeeId,
      priority,
      initialFollowUpDate: initialFollowUpDate || undefined,
      notes: notes.trim() || undefined,
    });

    setIsSubmitting(false);

    if (result.success && result.lead) {
      setConvertedLeadResult(result.lead);
      if (onConvertedSuccessfully) {
        onConvertedSuccessfully(result.lead.id);
      }
    } else {
      setErrorMsg(result.error || 'Conversion failed. Please try again.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isAlreadyConverted ? `Lead Already Created` : `Convert Prospect to Sales Lead`}
      description={`Promote ${prospect.companyName} (${prospect.prospectCode}) into active pipeline.`}
      maxWidth="md"
    >
      {/* If already converted or newly converted */}
      {convertedLeadResult || isAlreadyConverted ? (
        <div className="py-4 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
            <CheckCircle2 className="w-6 h-6 stroke-2" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-bold text-navy-900">
              {convertedLeadResult ? 'Prospect Successfully Converted!' : 'Already Promoted into Sales Lead'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              This prospect is linked to active sales lead record{' '}
              <strong className="font-mono text-indigo-700">
                {convertedLeadResult?.leadCode || prospect.convertedLeadCode}
              </strong>
              . You can now track daily calls, schedule follow-ups, and generate proposals.
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <Button variant="ghost" size="sm" onClick={onClose} className="text-xs">
              Close
            </Button>

            <Link href={`/leads/${convertedLeadResult?.id || prospect.convertedLeadId}`}>
              <Button variant="primary" size="sm" className="gap-1.5 text-xs font-bold shadow-xs">
                <span>View Lead Profile</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleConvert} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Lead Duplicate Radar Warning */}
          {duplicateMatches.length > 0 && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl space-y-1 text-xs text-red-800">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
                <span>Existing Sales Lead Warning</span>
              </div>
              {duplicateMatches.map((m, idx) => (
                <p key={idx} className="text-[11px] pl-6">
                  • {m.reason}
                </p>
              ))}
            </div>
          )}

          {/* Summary of Data Carried Over */}
          <div className="p-3.5 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-2 text-xs">
            <span className="font-bold text-navy-900 uppercase text-[10px] tracking-wider block">
              Data Pre-filled from Research Record:
            </span>
            <div className="grid grid-cols-2 gap-2 text-slate-700 text-[11px]">
              <div>Company: <strong>{prospect.companyName}</strong></div>
              <div>Contact: <strong>{prospect.contactPerson.name || 'Company Representative'}</strong></div>
              <div>Phone: {prospect.contactPerson.phone || 'None'}</div>
              <div>Email: {prospect.contactPerson.email || 'None'}</div>
              <div className="col-span-2">Source: {prospect.source}</div>
            </div>
          </div>

          {/* Service Requirement */}
          <FormField label="Service Requirement for Lead" required>
            <select
              value={serviceRequirement}
              onChange={(e) => setServiceRequirement(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {SERVICE_REQUIREMENTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </FormField>

          {/* Lead Priority & Initial Assigned Owner */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Assigned Lead Owner">
              <select
                value={assignedEmployeeId}
                onChange={(e) => setAssignedEmployeeId(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {SALES_TEAM_MEMBERS.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.role.split(' ')[0]})</option>
                ))}
              </select>
            </FormField>

            <FormField label="Initial Lead Priority">
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as LeadPriority)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {LEAD_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </FormField>
          </div>

          {/* Budget in INR (₹) */}
          <FormField label="Estimated Budget in INR (₹)">
            <Input
              type="number"
              placeholder="e.g. 850000"
              value={budgetStr}
              onChange={(e) => setBudgetStr(e.target.value)}
            />
          </FormField>

          {/* Initial Follow-up Scheduling */}
          <FormField label="Initial Scheduled Follow-up (Optional)">
            <Input
              type="date"
              value={initialFollowUpDate}
              onChange={(e) => setInitialFollowUpDate(e.target.value)}
            />
          </FormField>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              className="font-bold text-xs px-5 shadow-xs bg-gradient-to-r from-purple-600 to-indigo-600 gap-1.5"
            >
              <ArrowRightCircle className="w-4 h-4" />
              <span>Confirm & Promote to Lead</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

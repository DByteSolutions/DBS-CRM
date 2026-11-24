'use client';

import React, { useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, ShieldCheck, User, Clock, Building } from 'lucide-react';
import { Prospect } from '@/types/prospects';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Textarea';
import { useRolePreview } from '@/context/RolePreviewContext';
import { getFormattedISTNow } from '@/context/LeadContext';

interface ProspectVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  prospect: Prospect | null;
  onVerify: (id: string, decision: 'Verified' | 'Rejected' | 'Correction Requested', notes?: string) => void;
}

export function ProspectVerificationModal({
  isOpen,
  onClose,
  prospect,
  onVerify,
}: ProspectVerificationModalProps) {
  const { mockUser } = useRolePreview();
  const [decision, setDecision] = useState<'Verified' | 'Rejected' | 'Correction Requested'>('Verified');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!prospect) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    onVerify(prospect.id, decision, notes.trim() || undefined);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Verify Prospect — ${prospect.companyName}`}
      description={`Review and validate ${prospect.prospectCode} before sales lead conversion.`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Reviewer & Timestamp Banner */}
        <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-xl flex items-center justify-between text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600 flex-shrink-0" />
            <span>
              Reviewer: <strong>{mockUser.name}</strong> ({mockUser.title})
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 font-semibold">
            {getFormattedISTNow()}
          </span>
        </div>

        {/* Current Prospect Summary Snapshot */}
        <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-1.5 text-xs text-navy-900">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm text-navy-900">{prospect.companyName}</span>
            <span className="font-mono text-[11px] text-slate-400">{prospect.prospectCode}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-slate-600 text-[11px]">
            <div>Contact: <strong>{prospect.contactPerson.name || 'Not identified'}</strong></div>
            <div>Phone: {prospect.contactPerson.phone || 'None'}</div>
            <div>Email: {prospect.contactPerson.email || 'None'}</div>
            <div>Domain: {prospect.website || 'None'}</div>
          </div>
        </div>

        {/* Verification Decision Radios */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-navy-900 block uppercase tracking-wider">
            Verification Decision <span className="text-rose-500">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setDecision('Verified')}
              className={`p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
                decision === 'Verified'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-500 ring-2 ring-emerald-500 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>Verify Prospect</span>
              <span className="text-[10px] text-slate-400 font-normal">Ready for Leads</span>
            </button>

            <button
              type="button"
              onClick={() => setDecision('Correction Requested')}
              className={`p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
                decision === 'Correction Requested'
                  ? 'bg-amber-50 text-amber-800 border-amber-500 ring-2 ring-amber-500 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Clock className="w-5 h-5 text-amber-600" />
              <span>Need More Info</span>
              <span className="text-[10px] text-slate-400 font-normal">Under Review</span>
            </button>

            <button
              type="button"
              onClick={() => setDecision('Rejected')}
              className={`p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
                decision === 'Rejected'
                  ? 'bg-red-50 text-red-800 border-red-500 ring-2 ring-red-500 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <XCircle className="w-5 h-5 text-red-600" />
              <span>Reject Record</span>
              <span className="text-[10px] text-slate-400 font-normal">Out of Scope</span>
            </button>
          </div>
        </div>

        {/* Verification Notes */}
        <FormField label="Verification Notes & Evidence Summary">
          <Textarea
            rows={3}
            placeholder="e.g. Validated corporate registration, LinkedIn profile of decision maker, and confirmed requirements..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>

        {/* Operational Disclaimer */}
        <p className="text-[11px] text-slate-400 leading-normal italic">
          Note: Verification is a manual CRM review state confirming company legitimacy and research completeness. No external automated service is invoked.
        </p>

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
            className="font-bold text-xs px-5 shadow-xs"
          >
            Confirm Decision
          </Button>
        </div>
      </form>
    </Modal>
  );
}

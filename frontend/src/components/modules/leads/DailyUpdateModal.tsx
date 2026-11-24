'use client';

import React, { useState } from 'react';
import {
  Phone,
  MessageSquare,
  Mail,
  Users,
  MoreHorizontal,
  CheckCircle2,
  Calendar,
  Clock,
  AlertCircle,
  FileText,
} from 'lucide-react';
import {
  Lead,
  LeadStatus,
  ContactActivityType,
  ContactOutcome,
  CONTACT_ACTIVITY_TYPES,
  CONTACT_OUTCOMES,
  LEAD_STATUSES,
} from '@/types/leads';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Textarea';
import { Input } from '@/components/ui/Input';
import { useRolePreview } from '@/context/RolePreviewContext';
import { getFormattedISTNow } from '@/context/LeadContext';

interface DailyUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  onSave: (leadId: string, updateData: {
    activityType: ContactActivityType;
    outcome: ContactOutcome;
    notes: string;
    newStatus?: LeadStatus;
    followUpDate?: string;
    followUpTime?: string;
  }) => void;
}

export function DailyUpdateModal({
  isOpen,
  onClose,
  lead,
  onSave,
}: DailyUpdateModalProps) {
  const { mockUser } = useRolePreview();

  const [activityType, setActivityType] = useState<ContactActivityType>('Phone Call');
  const [outcome, setOutcome] = useState<ContactOutcome>('Connected');
  const [notes, setNotes] = useState('');
  const [newStatus, setNewStatus] = useState<LeadStatus | ''>('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('11:00 AM');
  const [notesError, setNotesError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!lead) return null;

  const getActivityIcon = (type: ContactActivityType) => {
    switch (type) {
      case 'Phone Call': return <Phone className="w-3.5 h-3.5" />;
      case 'WhatsApp': return <MessageSquare className="w-3.5 h-3.5" />;
      case 'Email': return <Mail className="w-3.5 h-3.5" />;
      case 'Meeting': return <Users className="w-3.5 h-3.5" />;
      case 'Other': return <MoreHorizontal className="w-3.5 h-3.5" />;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      setNotesError('Please enter update notes or discussion minutes.');
      return;
    }

    setIsSubmitting(true);
    onSave(lead.id, {
      activityType,
      outcome,
      notes: notes.trim(),
      newStatus: newStatus ? newStatus : undefined,
      followUpDate: followUpDate || undefined,
      followUpTime: followUpDate ? followUpTime : undefined,
    });

    setIsSubmitting(false);
    setNotes('');
    setNotesError('');
    setNewStatus('');
    setFollowUpDate('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Add Daily Update — ${lead.companyName}`}
      description={`Record touchpoint outcome for ${lead.contactPerson.name} (${lead.leadCode}).`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Author & Timestamp Attribution Banner */}
        <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl flex items-center justify-between text-xs text-indigo-900">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>
              Logging as: <strong>{mockUser.name}</strong> ({mockUser.title})
            </span>
          </div>
          <span className="text-[11px] font-mono text-indigo-700 font-semibold">
            {getFormattedISTNow()}
          </span>
        </div>

        {/* 1. Contact Activity Type Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-navy-900 block uppercase tracking-wider">
            1. Contact Activity Type <span className="text-rose-500">*</span>
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {CONTACT_ACTIVITY_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setActivityType(type)}
                className={`py-2 px-2 rounded-lg border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                  activityType === type
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {getActivityIcon(type)}
                <span className="text-[11px] truncate w-full text-center">{type}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 2. Contact Outcome Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-navy-900 block uppercase tracking-wider">
            2. Contact Outcome <span className="text-rose-500">*</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {CONTACT_OUTCOMES.map((out) => (
              <button
                key={out}
                type="button"
                onClick={() => setOutcome(out)}
                className={`py-1.5 px-2.5 rounded-lg border text-xs font-semibold text-center transition-all ${
                  outcome === out
                    ? 'bg-navy-900 text-white border-navy-900 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {out}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Update Notes */}
        <FormField label="3. Discussion Notes & Client Feedback" required error={notesError}>
          <Textarea
            rows={3}
            placeholder="e.g. Spoke with client regarding technical proposal. Client is interested and requested pricing with GST breakout..."
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              if (notesError) setNotesError('');
            }}
          />
        </FormField>

        {/* 4. Optional Lead Status Progression */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <FormField label="Update Lead Status (Optional)">
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as LeadStatus)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Keep current: {lead.status}</option>
              {LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>Move to: {st}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Schedule Next Follow-up (Optional)">
            <Input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
            />
          </FormField>
        </div>

        {followUpDate && (
          <FormField label="Scheduled Follow-up Time">
            <Input
              placeholder="e.g. 03:30 PM"
              value={followUpTime}
              onChange={(e) => setFollowUpTime(e.target.value)}
            />
          </FormField>
        )}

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
            Save Daily Update
          </Button>
        </div>
      </form>
    </Modal>
  );
}

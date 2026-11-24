'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Phone,
  Mail,
  Users,
  MessageSquare,
  AlertCircle,
  Clock,
  TrendingUp,
  DollarSign,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Deal,
  DealStage,
  DEAL_STAGES,
  DealActivityType,
  DEAL_ACTIVITY_TYPES,
  DealDiscussionOutcome,
  DEAL_DISCUSSION_OUTCOMES,
} from '@/types/deals';
import { useDeals } from '@/context/DealContext';
import { formatINR } from '@/lib/currency';

interface DealUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  deal: Deal | null;
  onOpenWonModal?: (deal: Deal) => void;
}

export function DealUpdateModal({
  isOpen,
  onClose,
  deal,
  onOpenWonModal,
}: DealUpdateModalProps) {
  const { addDealUpdate } = useDeals();

  const [activityType, setActivityType] = useState<DealActivityType>('Meeting');
  const [discussionOutcome, setDiscussionOutcome] = useState<DealDiscussionOutcome>('Positive');
  const [discussionNotes, setDiscussionNotes] = useState('');
  const [newStage, setNewStage] = useState<DealStage>('Negotiation');
  const [newValueRaw, setNewValueRaw] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (deal) {
      setNewStage(deal.stage);
      setNewValueRaw(String(deal.dealValueRupees));
      setNextFollowUpDate(deal.nextFollowUpDate || '');
      setDiscussionNotes('');
      setError('');
    }
  }, [deal, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal) return;

    if (!discussionNotes.trim()) {
      setError('Please provide discussion notes or negotiation outcomes.');
      return;
    }

    // If changing to Won, trigger Won modal for client conversion
    if (newStage === 'Won' && deal.stage !== 'Won' && onOpenWonModal) {
      onClose();
      onOpenWonModal(deal);
      return;
    }

    const parsedVal = newValueRaw ? parseInt(newValueRaw.replace(/\D/g, ''), 10) : undefined;

    addDealUpdate(deal.id, {
      activityType,
      discussionOutcome,
      discussionNotes: discussionNotes.trim(),
      newStage: newStage !== deal.stage ? newStage : undefined,
      newValueRupees: parsedVal && !isNaN(parsedVal) ? parsedVal : undefined,
      nextFollowUpDate: nextFollowUpDate || undefined,
    });

    onClose();
  };

  if (!deal) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Log Dealing Update — ${deal.dealCode}`}
      description={`Record stakeholder communication, pricing discussions, or milestone progression for ${deal.companyName}.`}
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            Save Update to Timeline
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Activity Type & Outcome */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Interaction / Activity Type">
            <select
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as DealActivityType)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              {DEAL_ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Discussion Outcome">
            <select
              value={discussionOutcome}
              onChange={(e) => setDiscussionOutcome(e.target.value as DealDiscussionOutcome)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            >
              {DEAL_DISCUSSION_OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Discussion Notes (Required) */}
        <FormField label="Discussion Notes & Next Steps" required error={error}>
          <Textarea
            value={discussionNotes}
            onChange={(e) => {
              setDiscussionNotes(e.target.value);
              if (error) setError('');
            }}
            placeholder="Record client questions, negotiation feedback, scope adjustments, or pricing terms discussed..."
            rows={4}
          />
        </FormField>

        {/* Optional Stage & Value Updates */}
        <div className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200/80 space-y-3">
          <span className="text-xs font-bold text-navy-900 block uppercase tracking-wider">
            Optional Commercial Progression
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Pipeline Stage">
              <select
                value={newStage}
                onChange={(e) => setNewStage(e.target.value as DealStage)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              >
                {DEAL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Deal Value in INR (₹)">
              <Input
                type="text"
                value={newValueRaw}
                onChange={(e) => setNewValueRaw(e.target.value)}
                placeholder="₹ Amount"
              />
            </FormField>

            <FormField label="Next Follow-up Date">
              <Input
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
              />
            </FormField>
          </div>
        </div>
      </form>
    </Modal>
  );
}

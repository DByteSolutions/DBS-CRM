'use client';

import React, { useState, useEffect } from 'react';
import {
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Textarea';
import { Deal, DealStage, DEAL_STAGES, DEFAULT_STAGE_PROBABILITIES } from '@/types/deals';
import { useDeals } from '@/context/DealContext';

interface DealStageModalProps {
  isOpen: boolean;
  onClose: () => void;
  deal: Deal | null;
  onOpenWonModal?: (deal: Deal) => void;
}

export function DealStageModal({
  isOpen,
  onClose,
  deal,
  onOpenWonModal,
}: DealStageModalProps) {
  const { changeDealStage } = useDeals();

  const [selectedStage, setSelectedStage] = useState<DealStage>('Negotiation');
  const [discussionNotes, setDiscussionNotes] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (deal) {
      setSelectedStage(deal.stage);
      setDiscussionNotes('');
      setLostReason('');
      setError('');
    }
  }, [deal, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal) return;

    if (selectedStage === deal.stage) {
      onClose();
      return;
    }

    if (selectedStage === 'Won') {
      onClose();
      if (onOpenWonModal) {
        onOpenWonModal(deal);
      }
      return;
    }

    if (selectedStage === 'Lost' && !lostReason.trim()) {
      setError('Please provide a reason why this deal was marked Closed-Lost.');
      return;
    }

    changeDealStage(
      deal.id,
      selectedStage,
      discussionNotes.trim() || undefined,
      selectedStage === 'Lost' ? lostReason.trim() : undefined
    );

    onClose();
  };

  if (!deal) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Change Pipeline Stage — ${deal.dealCode}`}
      description={`Move commercial opportunity '${deal.title}' across sales stages.`}
      maxWidth="md"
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
            Apply Stage Transition
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Stage Selection Cards */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 block">
            Select Destination Stage
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DEAL_STAGES.map((st) => {
              const isSelected = selectedStage === st;
              const isCurrent = deal.stage === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setSelectedStage(st);
                    setError('');
                  }}
                  className={`p-2.5 rounded-lg border text-xs font-semibold transition-all text-left flex flex-col justify-between ${
                    isSelected
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-700 ring-1 ring-indigo-500 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{st}</span>
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1">
                    {DEFAULT_STAGE_PROBABILITIES[st]}% Win Prob
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Transition Notes */}
        <FormField label="Discussion Note / Transition Milestone (Optional)">
          <Textarea
            value={discussionNotes}
            onChange={(e) => setDiscussionNotes(e.target.value)}
            placeholder="Record the milestone reason for advancing this deal..."
            rows={2}
          />
        </FormField>

        {/* Lost Reason if moving to Lost */}
        {selectedStage === 'Lost' && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-xs text-rose-900">
              <XCircle className="w-4 h-4 text-rose-600" />
              <span>Closed-Lost Reason Required</span>
            </div>
            <FormField label="Why was this opportunity lost?" required error={error}>
              <Textarea
                value={lostReason}
                onChange={(e) => {
                  setLostReason(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. Budget cut, selected alternate vendor, delayed project roadmap to next fiscal year..."
                rows={2}
              />
            </FormField>
          </div>
        )}
      </form>
    </Modal>
  );
}

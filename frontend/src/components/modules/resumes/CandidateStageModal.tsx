'use client';

/**
 * Dream Byte Solutions — Candidate Recruitment Stage Transition Modal
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React, { useState } from 'react';
import { GitBranch, X, Check, AlertCircle, Info, ShieldCheck } from 'lucide-react';
import {
  CandidateRecord,
  RecruitmentStage,
  RECRUITMENT_STAGES,
} from '@/types/candidates';
import { getRecruitmentStageBadge } from '@/lib/candidateSelectors';

interface CandidateStageModalProps {
  isOpen: boolean;
  candidate: CandidateRecord | null;
  onClose: () => void;
  onUpdateStage: (
    candidateId: string,
    newStage: RecruitmentStage,
    notesOrReason?: string,
    offerDetails?: CandidateRecord['offerDetails']
  ) => void;
}

export function CandidateStageModal({
  isOpen,
  candidate,
  onClose,
  onUpdateStage,
}: CandidateStageModalProps) {
  const [selectedStage, setSelectedStage] = useState<RecruitmentStage>(
    candidate?.stage || 'New'
  );
  const [notesOrReason, setNotesOrReason] = useState<string>('');
  const [offeredCtcINR, setOfferedCtcINR] = useState<number | ''>(
    candidate?.offerDetails?.ctcINR || ''
  );
  const [joiningDate, setJoiningDate] = useState<string>(
    candidate?.offerDetails?.joiningDate || ''
  );
  const [offeredDesignation, setOfferedDesignation] = useState<string>(
    candidate?.offerDetails?.designation || candidate?.targetRole || ''
  );
  const [error, setError] = useState<string>('');

  if (!isOpen || !candidate) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (selectedStage === 'Rejected' && !notesOrReason.trim()) {
      setError('Please provide a justification or feedback reason for rejecting this candidate.');
      return;
    }

    let offerDetails: CandidateRecord['offerDetails'] | undefined;
    if (selectedStage === 'Offered' || selectedStage === 'Hired') {
      if (typeof offeredCtcINR === 'number' && offeredCtcINR > 0) {
        offerDetails = {
          ctcINR: offeredCtcINR,
          joiningDate: joiningDate || new Date().toISOString().split('T')[0],
          designation: offeredDesignation || candidate.targetRole,
          accepted: selectedStage === 'Hired',
        };
      }
    }

    onUpdateStage(candidate.id, selectedStage, notesOrReason.trim() || undefined, offerDetails);
    handleClose();
  };

  const handleClose = () => {
    setError('');
    setNotesOrReason('');
    onClose();
  };

  const currentBadge = getRecruitmentStageBadge(candidate.stage);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Update Recruitment Stage
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {candidate.fullName} ({candidate.candidateCode})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Stage Display */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
            <span className="text-slate-500 font-medium">Current Stage:</span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold border ${currentBadge.bg} ${currentBadge.text} ${currentBadge.border}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${currentBadge.dot}`} />
              {currentBadge.label}
            </span>
          </div>

          {/* Stage Selector Grid */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Select New Stage
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {RECRUITMENT_STAGES.map((stg) => {
                const badge = getRecruitmentStageBadge(stg);
                const isSelected = selectedStage === stg;
                return (
                  <button
                    key={stg}
                    type="button"
                    onClick={() => setSelectedStage(stg)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                      isSelected
                        ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                    {stg}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Special Stage Notice: Hired */}
          {selectedStage === 'Hired' && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-300 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Recruitment Milestone: Candidate Hired
              </div>
              <p className="text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-400">
                Marking this candidate as <span className="font-semibold">Hired</span> updates their recruitment pipeline status only.
                In accordance with Dream Byte Solutions data boundaries, candidate profiles do <span className="underline">NOT</span> automatically
                create an employee record or public team profile. Official onboarding and credential creation is handled independently in
                the Employee HR Records module.
              </p>
            </div>
          )}

          {/* Offer Details if Offered or Hired */}
          {(selectedStage === 'Offered' || selectedStage === 'Hired') && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Offer Specifications (Optional)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Offered CTC (Annual INR ₹)
                  </label>
                  <input
                    type="number"
                    value={offeredCtcINR}
                    onChange={(e) =>
                      setOfferedCtcINR(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    placeholder="e.g. 1800000"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    Expected Joining Date
                  </label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Rejection / Stage Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {selectedStage === 'Rejected'
                ? 'Rejection Feedback / Justification *'
                : 'Stage Transition Notes (Optional)'}
            </label>
            <textarea
              value={notesOrReason}
              onChange={(e) => setNotesOrReason(e.target.value)}
              placeholder={
                selectedStage === 'Rejected'
                  ? 'State constructive reason for candidate rejection (e.g. skill gap, compensation mismatch)...'
                  : 'Add context or recruiter notes for this transition...'
              }
              rows={3}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" />
              Save Stage Transition
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

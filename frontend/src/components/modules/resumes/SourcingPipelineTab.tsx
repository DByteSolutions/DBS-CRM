'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import {
  CandidateListItem,
  CandidateStage,
  updateCandidateStageApi,
} from '@/lib/candidatesApi';

const PIPELINE_STAGES: CandidateStage[] = [
  'New',
  'Screening',
  'Shortlisted',
  'Interview',
  'Offered',
  'Hired',
];

export function SourcingPipelineTab({
  candidates,
  canEdit,
  onStageUpdated,
}: {
  candidates: CandidateListItem[];
  canEdit: boolean;
  onStageUpdated: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const moveNext = async (cand: CandidateListItem, nextStage: CandidateStage) => {
    try {
      setBusyId(cand.id);
      setError(null);
      await updateCandidateStageApi(cand.id, nextStage);
      onStageUpdated();
    } catch (err: any) {
      setError(err?.message || `Unable to move ${cand.fullName} to ${nextStage}.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-xs text-[#DC526A]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="font-semibold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3.5 items-start">
      {PIPELINE_STAGES.map((stage, sIdx) => {
        const list = candidates.filter((c) => c.stage === stage);
        const nextStage = PIPELINE_STAGES[sIdx + 1];
        return (
          <div key={stage} className="crm-glass-card rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#E6E9F5]">
              <span className="text-xs font-bold text-[#202844]">{stage}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[10px] font-bold">
                {list.length}
              </span>
            </div>

            {list.length === 0 ? (
              <div className="py-6 text-center text-[11px] text-[#7C879B]">No candidates</div>
            ) : (
              <div className="space-y-2">
                {list.map((c) => (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-xl bg-white border border-[#E6E9F5] space-y-1.5 text-xs"
                  >
                    <Link
                      href={`/admin/resumes/${c.id}`}
                      className="font-semibold text-[#202844] hover:text-[#4655F5] block truncate"
                    >
                      {c.fullName}
                    </Link>
                    <div className="text-[11px] text-[#64718A] truncate">{c.targetRole}</div>
                    <div className="flex items-center justify-between text-[10px] text-[#7C879B]">
                      <span>{c.experienceYears.toFixed(1)} yrs</span>
                      <span className="inline-flex items-center gap-0.5 truncate">
                        <MapPin className="w-2.5 h-2.5" />
                        {c.location}
                      </span>
                    </div>
                    {canEdit && nextStage && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => moveNext(c, nextStage)}
                        className="w-full mt-1 py-1 rounded-lg bg-[#F4F6FC] hover:bg-[#EAF0FF] text-[#4655F5] text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <span>Move to {nextStage}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
}

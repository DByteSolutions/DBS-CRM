'use client';

/**
 * Dream Byte Solutions — Candidate Duplicate Warning Component
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, ExternalLink, X, Check } from 'lucide-react';
import { CandidateDuplicateMatch } from '@/types/candidates';

interface CandidateDuplicateWarningProps {
  duplicates: CandidateDuplicateMatch[];
  onProceedAnyway: () => void;
  onCancel: () => void;
}

export function CandidateDuplicateWarning({
  duplicates,
  onProceedAnyway,
  onCancel,
}: CandidateDuplicateWarningProps) {
  return (
    <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl p-4 my-4">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 rounded-lg shrink-0 mt-0.5">
          <AlertTriangle className="w-5 h-5" />
        </div>

        <div className="flex-1">
          <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
            Potential Duplicate Candidate Detected ({duplicates.length})
          </h4>
          <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">
            One or more existing candidates in the database share identical email, mobile number, or similar name.
            Please review existing profiles before creating a duplicate entry.
          </p>

          <div className="mt-3 space-y-2 max-h-48 overflow-y-auto pr-1">
            {duplicates.map(({ candidate, reasons, matchScore }) => (
              <div
                key={candidate.id}
                className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-lg p-2.5 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    {candidate.fullName}
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono">
                      {candidate.candidateCode}
                    </span>
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                      {matchScore}% Match
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {candidate.email} • {candidate.phone} • Stage: <span className="font-medium text-slate-700 dark:text-slate-300">{candidate.stage}</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[10px] text-slate-500">Matching criteria:</span>
                    {reasons.map((r) => (
                      <span
                        key={r}
                        className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 uppercase"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>

                <Link
                  href={`/admin/resumes/${candidate.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 text-amber-900 dark:text-amber-200 text-xs font-medium border border-amber-300 dark:border-amber-800 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View
                </Link>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2.5 mt-4 pt-3 border-t border-amber-200 dark:border-amber-800/80">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Cancel / Edit Details
            </button>
            <button
              type="button"
              onClick={onProceedAnyway}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Check className="w-3.5 h-3.5" />
              Proceed Anyway (Force Create)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

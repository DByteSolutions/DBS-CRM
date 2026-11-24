'use client';

/**
 * Dream Byte Solutions — Resume Database Header Component
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React from 'react';
import { UserPlus, Shield, FileText, Download, Sparkles } from 'lucide-react';

interface ResumeDatabaseHeaderProps {
  totalCandidates: number;
  onOpenAddModal: () => void;
  onExportCsv: () => void;
}

export function ResumeDatabaseHeader({
  totalCandidates,
  onOpenAddModal,
  onExportCsv,
}: ResumeDatabaseHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
      <div>
        <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Resume Database & Sourcing
          </h1>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <Shield className="w-3 h-3" />
            Confidential HR Module
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <FileText className="w-3 h-3" />
            {totalCandidates} Profiles Cataloged
          </span>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Source, organize, evaluate, and track recruitment stages for potential engineering, design, and business hires.
        </p>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-colors shadow-sm"
          title="Export candidate list to CSV format"
        >
          <Download className="w-3.5 h-3.5" />
          Export Candidate Roster
        </button>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm hover:shadow"
        >
          <UserPlus className="w-4 h-4" />
          Add Candidate Profile
        </button>
      </div>
    </div>
  );
}

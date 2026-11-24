'use client';

/**
 * Dream Byte Solutions — Finance Access Restricted Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft, Lock, UserCheck } from 'lucide-react';
import { useRolePreview } from '@/context/RolePreviewContext';

interface FinanceAccessRestrictedProps {
  moduleTitle?: string;
  allowedRoles?: string[];
}

export function FinanceAccessRestricted({
  moduleTitle = 'Financial Administration',
  allowedRoles = ['SUPER_ADMIN', 'FINANCE'],
}: FinanceAccessRestrictedProps) {
  const { role } = useRolePreview();

  return (
    <div className="min-h-[65vh] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-lg">
        <div className="w-16 h-16 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-2xl flex items-center justify-center mx-auto mb-6 text-rose-600 dark:text-rose-400">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 mb-3">
          <Lock className="w-3.5 h-3.5" />
          Confidential Commercial Records
        </div>

        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
          {moduleTitle} Access Restricted
        </h2>

        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
          The corporate billing invoices, payment transaction ledgers, and commercial accounting records
          are confidential. Your current preview role (<span className="font-semibold text-slate-800 dark:text-slate-200">{role}</span>)
          does not have authorization to view or edit this financial workspace.
        </p>

        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 text-left border border-slate-200 dark:border-slate-700 mb-6 space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-blue-500" />
            Authorized Roles for this Workspace
          </div>
          <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1 list-disc list-inside">
            {allowedRoles.map((r) => (
              <li key={r}>
                <span className="font-medium text-slate-800 dark:text-slate-200">{r}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

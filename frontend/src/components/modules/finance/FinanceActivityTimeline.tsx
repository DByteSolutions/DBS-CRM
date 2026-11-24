'use client';

/**
 * Dream Byte Solutions — Financial Activity Timeline Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import { History, Receipt, FileCheck, CreditCard } from 'lucide-react';
import { FinancialActivityEvent } from '@/types/finance';

interface FinanceActivityTimelineProps {
  activities: FinancialActivityEvent[];
}

export function FinanceActivityTimeline({ activities }: FinanceActivityTimelineProps) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <History className="w-4 h-4 text-blue-500" />
            Commercial Activity & Audit Log ({activities.length})
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Append-only record of quotation milestones, invoices issued, and payment receipts.
          </p>
        </div>
      </div>

      {activities.length === 0 ? (
        <p className="text-xs text-slate-400 italic py-4 text-center">
          No commercial activities recorded yet.
        </p>
      ) : (
        <div className="relative pl-5 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800 text-xs">
          {activities.map((act) => {
            const isPayment = act.entityType === 'Payment';
            const isInvoice = act.entityType === 'Invoice';

            return (
              <div key={act.id} className="relative">
                <span
                  className={`absolute -left-5 top-1 w-2.5 h-2.5 rounded-full ring-4 ring-white dark:ring-slate-900 ${
                    isPayment
                      ? 'bg-emerald-500'
                      : isInvoice
                      ? 'bg-blue-600'
                      : 'bg-purple-600'
                  }`}
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {act.action}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded">
                      {act.entityReferenceNumber}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {new Date(act.timestamp).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>

                <p className="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                  {act.description}
                </p>

                <div className="text-[10px] text-slate-400 mt-0.5">
                  Actor: <span className="text-slate-600 dark:text-slate-400 font-medium">{act.actorName}</span> ({act.actorRole})
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

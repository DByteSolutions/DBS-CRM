'use client';

/**
 * Dream Byte Solutions — Executive Finance KPI Cards
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import {
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileCheck,
  TrendingUp,
} from 'lucide-react';
import { FinanceKpiSummary } from '@/types/finance';
import { formatMoneyINR } from '@/lib/financeCalculations';

interface FinanceKpiCardsProps {
  kpis: FinanceKpiSummary;
  activeFilter?: string;
  onSelectFilter?: (filterKey: string) => void;
}

export function FinanceKpiCards({
  kpis,
  activeFilter,
  onSelectFilter,
}: FinanceKpiCardsProps) {
  const cards = [
    {
      id: 'issued',
      label: 'Total Invoiced',
      amountFormatted: formatMoneyINR(kpis.totalIssuedInvoicePaise),
      subtext: 'Cumulative issued billing volume',
      icon: FileCheck,
      badgeBg: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300',
      activeBorder: 'border-blue-500 ring-2 ring-blue-500/20',
    },
    {
      id: 'payments',
      label: 'Recorded Payments',
      amountFormatted: formatMoneyINR(kpis.totalRecordedPaymentsPaise),
      subtext: `${kpis.paidInvoiceCount} fully settled invoices`,
      icon: CheckCircle2,
      badgeBg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
      activeBorder: 'border-emerald-500 ring-2 ring-emerald-500/20',
    },
    {
      id: 'outstanding',
      label: 'Outstanding Receivables',
      amountFormatted: formatMoneyINR(kpis.totalOutstandingReceivablesPaise),
      subtext: 'Pending client settlements',
      icon: TrendingUp,
      badgeBg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
      activeBorder: 'border-amber-500 ring-2 ring-amber-500/20',
    },
    {
      id: 'overdue',
      label: 'Overdue Balance',
      amountFormatted: formatMoneyINR(kpis.totalOverdueReceivablesPaise),
      subtext: `${kpis.overdueInvoiceCount} invoices past due date`,
      icon: AlertTriangle,
      badgeBg:
        kpis.overdueInvoiceCount > 0
          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
      activeBorder: 'border-rose-500 ring-2 ring-rose-500/20',
    },
    {
      id: 'unpaid',
      label: 'Unpaid Invoices',
      amountFormatted: String(kpis.unpaidInvoiceCount),
      subtext: 'Awaiting initial payments',
      icon: Clock,
      badgeBg: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
      activeBorder: 'border-indigo-500 ring-2 ring-indigo-500/20',
    },
    {
      id: 'partial',
      label: 'Partially Paid',
      amountFormatted: String(kpis.partiallyPaidInvoiceCount),
      subtext: 'Part payment received',
      icon: CreditCard,
      badgeBg: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300',
      activeBorder: 'border-purple-500 ring-2 ring-purple-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = activeFilter === card.id;

        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectFilter?.(card.id)}
            className={`flex flex-col justify-between p-4 rounded-xl text-left bg-white dark:bg-slate-800/90 border transition-all duration-150 hover:shadow-sm ${
              isActive
                ? card.activeBorder
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between w-full mb-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 truncate">
                {card.label}
              </span>
              <div className={`p-1.5 rounded-lg ${card.badgeBg}`}>
                <Icon className="w-3.5 h-3.5" />
              </div>
            </div>

            <div>
              <div className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                {card.amountFormatted}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {card.subtext}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

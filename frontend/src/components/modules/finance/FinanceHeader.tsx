'use client';

/**
 * Dream Byte Solutions — Finance Module Header Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CreditCard,
  Receipt,
  FileCheck,
  TrendingUp,
  Download,
  Info,
} from 'lucide-react';
import { useFinance } from '@/context/FinanceContext';

interface FinanceHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export function FinanceHeader({ title, description, actions }: FinanceHeaderProps) {
  const pathname = usePathname();
  const { canAccessQuotations, canAccessInvoices, canAccessFinanceOverview } = useFinance();

  const navTabs = [
    {
      id: 'finance',
      label: 'Finance Overview',
      href: '/admin/finance',
      icon: TrendingUp,
      visible: canAccessFinanceOverview,
    },
    {
      id: 'quotations',
      label: 'Quotations',
      href: '/admin/quotations',
      icon: Receipt,
      visible: canAccessQuotations,
    },
    {
      id: 'invoices',
      label: 'Invoices & Billing',
      href: '/admin/invoices',
      icon: FileCheck,
      visible: canAccessInvoices,
    },
  ];

  return (
    <div className="space-y-4 pb-4 border-b border-slate-200 dark:border-slate-800">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <CreditCard className="w-3 h-3" />
              INR Corporate Ledger
            </span>
            <span className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-900/60 flex items-center gap-1">
              <Info className="w-3 h-3" />
              Demo Mode
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {description}
          </p>
        </div>

        {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
      </div>

      {/* Cross-workspace Subnavigation Tabs */}
      <div className="flex items-center gap-1.5 pt-1 overflow-x-auto">
        {navTabs
          .filter((t) => t.visible)
          .map((tab) => {
            const Icon = tab.icon;
            const isActive =
              pathname === tab.href ||
              (tab.href !== '/admin/finance' && pathname.startsWith(tab.href));

            return (
              <Link
                key={tab.id}
                href={tab.href}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </Link>
            );
          })}
      </div>
    </div>
  );
}

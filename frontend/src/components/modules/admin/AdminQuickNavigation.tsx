'use client';

import React from 'react';
import Link from 'next/link';
import {
  Contact,
  FileText,
  FileSpreadsheet,
  CreditCard,
  Receipt,
  FileCheck,
  Key,
  Settings,
  ArrowRight,
  CalendarCheck,
  ClipboardList,
} from 'lucide-react';

export const AdminQuickNavigation: React.FC = () => {
  const adminModules = [
    {
      title: 'Employee HR Records',
      description: 'Confidential staff profiles, compensation contracts & employment status',
      icon: <Contact className="h-5 w-5 text-indigo-600" />,
      href: '/admin/employees',
      statusBadge: 'HR Core Active',
    },
    {
      title: 'Confidential Documents',
      description: 'Secure agreements, NDA vaults, PAN/Aadhaar compliance proofs',
      icon: <FileText className="h-5 w-5 text-indigo-600" />,
      href: '/admin/documents',
      statusBadge: 'Vault Active',
    },
    {
      title: 'Resume Database',
      description: 'Candidate applicant bank, skill index & recruitment pipelines',
      icon: <FileSpreadsheet className="h-5 w-5 text-violet-600" />,
      href: '/admin/resumes',
      statusBadge: 'Sourcing Active',
    },
    {
      title: 'Employee Attendance',
      description: 'Daily attendance register, monthly calendars, and corrections history',
      icon: <CalendarCheck className="h-5 w-5 text-indigo-600" />,
      href: '/admin/attendance',
      statusBadge: 'HR Register Active',
    },
    {
      title: 'Employee Requests',
      description: 'All leave, attendance, and work arrangement requests across the organisation',
      icon: <ClipboardList className="h-5 w-5 text-indigo-600" />,
      href: '/admin/requests',
      statusBadge: 'HR Center Active',
    },
    {
      title: 'Finance Overview',
      description: 'Receivables ledger, cashflow reconciliation & revenue streams',
      icon: <CreditCard className="h-5 w-5 text-emerald-600" />,
      href: '/admin/finance',
      statusBadge: 'Scheduled: Step 2.15',
    },
    {
      title: 'Commercial Quotations',
      description: 'Client proposals, structured rate cards & discount approval workflows',
      icon: <Receipt className="h-5 w-5 text-cyan-600" />,
      href: '/admin/quotations',
      statusBadge: 'Scheduled: Step 2.15',
    },
    {
      title: 'Tax Invoices',
      description: 'GST-compliant billing, payment collections & audit trail',
      icon: <FileCheck className="h-5 w-5 text-emerald-600" />,
      href: '/admin/invoices',
      statusBadge: 'Scheduled: Step 2.15',
    },
    {
      title: 'Roles & Permissions',
      description: 'Authorization matrices, privilege boundaries & access control',
      icon: <Key className="h-5 w-5 text-purple-600" />,
      href: '/admin/permissions',
      statusBadge: 'Architecture Active',
    },
    {
      title: 'System Settings',
      description: 'Corporate branding, currency standards (INR ₹) & audit rules',
      icon: <Settings className="h-5 w-5 text-slate-600" />,
      href: '/admin/settings',
      statusBadge: 'Architecture Active',
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      <div className="border-b border-slate-200 p-4 sm:p-5">
        <h2 className="text-sm font-bold text-slate-900">Administrative Management Centers</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Dedicated administrative workspaces for governance, HR compliance, finance, and security
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-4">
        {adminModules.map((mod) => (
          <Link
            key={mod.href}
            href={mod.href}
            className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 transition hover:border-indigo-300 hover:bg-white hover:shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-slate-200/80 shadow-2xs group-hover:border-indigo-200">
                  {mod.icon}
                </div>
                <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[9px] font-semibold text-slate-700">
                  {mod.statusBadge}
                </span>
              </div>

              <h3 className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition">
                {mod.title}
              </h3>
              <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">
                {mod.description}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-2 text-[11px] font-semibold text-indigo-600">
              <span>Access Center</span>
              <ArrowRight className="h-3.5 w-3.5 transition transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

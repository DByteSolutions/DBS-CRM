'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Key, ArrowRight } from 'lucide-react';
import { USER_ROLES } from '@dream-byte/shared';

const ROLE_DESCRIPTIONS: Record<string, { label: string; desc: string; previewActor: string }> = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    desc: 'Full organization-wide oversight, governance, administrative centers and business intelligence.',
    previewActor: 'Aditya Sharma (Founder & CEO)',
  },
  SALES_MANAGER: {
    label: 'Sales Manager',
    desc: 'Commercial lead oversight, sales opportunity pipelines, and sales staff workload.',
    previewActor: 'Priya Verma (Sales Lead)',
  },
  PROJECT_MANAGER: {
    label: 'Project Manager',
    desc: 'Delivery scheduling, milestones, deliverable checklists, and project member tracking.',
    previewActor: 'Rohan Mehta (Delivery Lead)',
  },
  EMPLOYEE: {
    label: 'Employee',
    desc: 'Individual assigned tasks, personal lead follow-ups, and project task contributions.',
    previewActor: 'Arjun Patel (Senior Developer)',
  },
  HR: {
    label: 'Human Resources',
    desc: 'Internal team management, candidate resumes, and staff compliance records.',
    previewActor: 'Neha Gupta (HR Lead)',
  },
  FINANCE: {
    label: 'Finance',
    desc: 'Commercial contracts, deal values, billing invoices, and financial performance.',
    previewActor: 'Kavita Rao (Finance Executive)',
  },
};

export const AdminRolesSummary: React.FC = () => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Key className="h-4 w-4 text-purple-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Roles & Governance Architecture</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Role-Based Access Control (RBAC) tiers configured across Dream Byte Solutions CRM
            </p>
          </div>
        </div>

        <Link
          href="/admin/permissions"
          className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900"
        >
          <span>Permissions Matrix</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-3">
        {USER_ROLES.map((role) => {
          const info = ROLE_DESCRIPTIONS[role];
          const isSuperAdmin = role === 'SUPER_ADMIN';

          return (
            <div key={role} className="p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    {isSuperAdmin && <ShieldCheck className="h-3.5 w-3.5 text-purple-600" />}
                    {info?.label || role}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[9px] font-mono text-slate-600">
                    {role}
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed mb-3">
                  {info?.desc}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                <span>Canonical Preview: </span>
                <span className="font-semibold text-slate-700">{info?.previewActor}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Dream Byte Solutions — Settings Access Restricted
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React from 'react';
import Link from 'next/link';
import { useRolePreview } from '@/context/RolePreviewContext';
import { ShieldAlert, ArrowLeft, Key, UserCheck } from 'lucide-react';

export const SettingsAccessRestricted: React.FC = () => {
  const { role, setRole } = useRolePreview();

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-6 sm:p-8 text-center shadow-2xs">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
        <ShieldAlert className="h-7 w-7" />
      </div>

      <h2 className="mt-4 text-lg font-bold text-slate-900">
        System Settings Access Restricted
      </h2>

      <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-slate-600">
        Your current preview session is active as <strong className="text-slate-900 font-semibold">{role}</strong>.
        Global system settings, company profile parameters, and organizational schedules are reserved for
        the <strong className="text-slate-900 font-semibold">Super Administrator</strong>.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setRole('SUPER_ADMIN')}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 transition"
        >
          <UserCheck className="h-4 w-4" />
          Switch to Super Administrator (Aditya Sharma)
        </button>

        <Link
          href="/admin/permissions"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
        >
          <Key className="h-4 w-4 text-purple-600" />
          Review Roles & Permissions
        </Link>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
};

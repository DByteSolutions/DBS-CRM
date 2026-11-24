/**
 * Dream Byte Solutions — Attendance Access Restricted Notice
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft, UserCheck } from 'lucide-react';
import { useRolePreview } from '@/context/RolePreviewContext';

export function AttendanceAccessRestricted() {
  const { role, setRole } = useRolePreview();

  return (
    <div className="mx-auto max-w-lg p-8 mt-12 text-center bg-white rounded-2xl border border-slate-200 shadow-sm animate-in fade-in">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mb-4 shadow-2xs">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
      <p className="mt-2 text-xs text-slate-600 leading-relaxed">
        Employee Attendance administration is governed under HR confidentiality policies. Only{' '}
        <strong className="text-slate-900">Human Resources (HR)</strong> and{' '}
        <strong className="text-slate-900">Super Admin</strong> roles are permitted to mark daily registers,
        apply bulk updates, or make attendance corrections.
      </p>
      <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
        Active Simulation Role: <strong className="text-slate-800 font-semibold">{role}</strong>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setRole('HR')}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition"
        >
          <UserCheck className="w-4 h-4" />
          <span>Switch to HR Role</span>
        </button>
        <Link
          href="/dashboard"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Dashboard</span>
        </Link>
      </div>
    </div>
  );
}

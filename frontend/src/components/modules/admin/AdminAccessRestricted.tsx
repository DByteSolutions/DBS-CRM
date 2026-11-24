'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft, Users } from 'lucide-react';
import { UserRole } from '@dream-byte/shared';

interface AdminAccessRestrictedProps {
  currentRole: UserRole;
}

export const AdminAccessRestricted: React.FC<AdminAccessRestrictedProps> = ({ currentRole }) => {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-purple-700 border border-purple-100 mb-4 shadow-2xs">
          <ShieldAlert className="h-7 w-7" />
        </div>

        <h1 className="text-lg font-bold text-slate-900">Access Restricted</h1>
        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
          The Super Admin Governance Workspace is reserved strictly for the{' '}
          <strong className="text-purple-700 font-semibold">SUPER_ADMIN</strong> role.
        </p>

        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500 border border-slate-100">
          <div className="flex items-center justify-between">
            <span>Current Preview Role:</span>
            <span className="font-bold text-slate-800">{currentRole}</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 text-left">
            To view this workspace in simulation mode, switch the active preview role to Super Admin in the top preview header.
          </p>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Main Dashboard</span>
          </Link>
          <Link
            href="/team"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Team Directory</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

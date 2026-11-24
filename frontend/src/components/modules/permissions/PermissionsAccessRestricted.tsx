/**
 * Dream Byte Solutions — Permissions Access Restricted View
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { useRolePreview } from '@/context/RolePreviewContext';

export function PermissionsAccessRestricted() {
  const { role } = useRolePreview();

  return (
    <div className="max-w-xl mx-auto my-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center space-y-5 shadow-sm animate-in fade-in duration-200">
      <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400 mx-auto">
        <Lock className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Super Admin Access Restricted</span>
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Roles & Permissions Governance Restricted
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          Configuration of organizational roles, permission matrices, and employee access assignments is restricted strictly to the <strong className="text-slate-900 dark:text-white">Super Administrator</strong> role.
        </p>
      </div>

      <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-xs text-slate-500 dark:text-slate-400 space-y-1 text-left">
        <p>
          <strong className="text-slate-700 dark:text-slate-300">Active Preview Identity:</strong> {role}
        </p>
        <p>
          To manage roles, grant permissions, or assign staff access, switch your role preview to <strong className="text-slate-700 dark:text-slate-300">SUPER_ADMIN (Aditya Sharma)</strong> in the top navigation bar.
        </p>
      </div>

      <div className="pt-2">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Dashboard</span>
        </Link>
      </div>
    </div>
  );
}

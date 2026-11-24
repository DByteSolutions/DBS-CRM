/**
 * Dream Byte Solutions — Security & Access Governance Overview
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React from 'react';
import Link from 'next/link';
import { useRolePreview } from '@/context/RolePreviewContext';
import {
  ShieldCheck,
  Key,
  Lock,
  ArrowRight,
  AlertTriangle,
  UserCheck,
  CheckCircle2,
} from 'lucide-react';

export const SecuritySettingsInfo: React.FC = () => {
  const { role, mockUser } = useRolePreview();

  return (
    <div className="space-y-6">
      {/* Category Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-600" />
              Security Governance & Authorization
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review current authorization boundaries, ReBAC data access scopes, and client-side sandbox execution limits.
            </p>
          </div>

          <Link
            href="/admin/permissions"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 self-end sm:self-center transition"
          >
            <Key className="h-3.5 w-3.5" />
            Manage Roles & Permissions
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6">
        {/* Section 1: Active Preview Identity & Role */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <UserCheck className="h-4 w-4 text-slate-400" />
            Active Session Identity
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <span className="block text-[10px] font-bold text-slate-500 uppercase">
                Simulated Actor
              </span>
              <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                {mockUser?.name || 'Aditya Sharma'}
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                {mockUser?.title || 'Chief Technology Officer'}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <span className="block text-[10px] font-bold text-slate-500 uppercase">
                Active System Role
              </span>
              <span className="text-sm font-bold text-indigo-700 mt-0.5 block">
                {role}
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                {role === 'SUPER_ADMIN' ? 'Company-wide All-Scope Access' : 'Role-segregated operational boundary'}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <span className="block text-[10px] font-bold text-slate-500 uppercase">
                Data Access Governance
              </span>
              <span className="text-sm font-bold text-emerald-700 mt-0.5 block">
                ReBAC & RBAC Active
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Relationship-based records evaluation
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Enterprise Architecture Notice */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-slate-400" />
            Client-Side Sandbox Security Notice
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Dream Byte Solutions enforces strict zero-trust credential hygiene during Phase 2 frontend engineering.
          </p>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3 text-xs leading-relaxed text-slate-700">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Zero Secret Exposure:</strong> No database connection URIs, SMTP credentials, API secret keys, or authentication tokens are stored in browser memory or `.env` client variables.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Audit Preserved:</strong> All administrative modifications trigger append-only configuration events with canonical actor attribution.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Dedicated Roles Engine:</strong> Granular feature actions and sensitive privileges are governed centrally through <Link href="/admin/permissions" className="text-indigo-600 font-semibold underline">Roles & Permissions</Link>.
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Unavailable in Frontend Demo Mode */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            Backend Infrastructure Controls (Deferred to Phase 3)
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-800 block">
                  Production Database Connection Pooling
                </span>
                <span className="text-[10px] text-slate-500 block">
                  MongoDB replica-set cluster administration
                </span>
              </div>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                Phase 3 Backend
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-800 block">
                  JWT Secret & Session Rotation
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Server-side cryptographic key management
                </span>
              </div>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                Phase 3 Backend
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-800 block">
                  Firewall & IP Whitelisting
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Cloud VPC subnet access rules
                </span>
              </div>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                Phase 3 Backend
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-800 block">
                  Hardware 2FA / WebAuthn Security Keys
                </span>
                <span className="text-[10px] text-slate-500 block">
                  FIDO2 hardware biometric enforcement
                </span>
              </div>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                Phase 3 Backend
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

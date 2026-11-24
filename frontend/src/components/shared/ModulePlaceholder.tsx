import React from 'react';
import Link from 'next/link';
import {
  Clock,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

interface ModulePlaceholderProps {
  moduleName: string;
  category: 'Main Workspace' | 'Super Admin Workspace';
  summary: string;
  plannedFeatures: string[];
  dataConnections?: string[];
  backLink?: {
    href: string;
    label: string;
  };
}

export function ModulePlaceholder({
  moduleName,
  category,
  summary,
  plannedFeatures,
  dataConnections,
  backLink,
}: ModulePlaceholderProps) {
  return (
    <div className="space-y-6">
      {/* Overview Card */}
      <div className="bg-white rounded-xl border border-surface-border p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                {category}
              </span>
              <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Phase 1 — Step 1.2 Layout Foundation
              </span>
            </div>
            <h2 className="text-xl font-bold text-navy-900 tracking-tight">
              {moduleName}
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Route & Navigation Registered</span>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-600 leading-relaxed max-w-4xl">
          {summary}
        </p>

        {/* Phase 2 Notification Box */}
        <div className="mt-5 p-4 rounded-xl bg-gradient-to-r from-blue-50/70 via-indigo-50/70 to-purple-50/70 border border-indigo-100/80 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wide">
              Scheduled Implementation in Phase 2
            </h3>
            <p className="text-xs text-indigo-900/80 leading-relaxed">
              This route is actively mapped in the Next.js App Router hierarchy and ready for full
              data tables, CRUD operations, and MongoDB persistence during Phase 2.
            </p>
          </div>
        </div>
      </div>

      {/* Grid: Planned Capabilities & Architecture Connections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Planned Features */}
        <div className="bg-white rounded-xl border border-surface-border p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            Planned Phase 2 Features
          </h3>

          <ul className="space-y-2.5">
            {plannedFeatures.map((feature, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 flex-shrink-0" />
                <span className="leading-normal">{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Data Architecture & Entity Connections */}
        <div className="bg-white rounded-xl border border-surface-border p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wider flex items-center gap-2">
            <ArrowRight className="w-4 h-4 text-purple-600" />
            Entity Lifecycle & Cross-Module Links
          </h3>

          {dataConnections && dataConnections.length > 0 ? (
            <ul className="space-y-2.5">
              {dataConnections.map((conn, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1.5 flex-shrink-0" />
                  <span className="leading-normal">{conn}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 leading-relaxed">
              Standard CRM module entity. Synchronizes with task notifications, employee audit logs,
              and executive dashboard metrics.
            </p>
          )}

          {backLink && (
            <div className="pt-3 border-t border-slate-100">
              <Link
                href={backLink.href}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
              >
                ← {backLink.label}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

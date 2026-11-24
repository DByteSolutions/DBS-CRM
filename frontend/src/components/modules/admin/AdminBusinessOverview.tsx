'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, TrendingUp, Users, Briefcase, Database } from 'lucide-react';
import { AdminKpiSummary } from '@/types/admin';
import { formatINR } from '@/lib/currency';

interface AdminBusinessOverviewProps {
  kpis: AdminKpiSummary;
}

export const AdminBusinessOverview: React.FC<AdminBusinessOverviewProps> = ({ kpis }) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      <div className="border-b border-slate-200 p-4 sm:p-5">
        <h2 className="text-sm font-bold text-slate-900">Business Performance Overview</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          High-level operational health across Sales, Inquiries, Client Accounts, and Data Intake
        </p>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        {/* 1. Sales Pipeline */}
        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                Sales Pipeline
              </span>
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                {kpis.activeDeals} Active
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Active Pipeline:</span>
                <span className="font-bold text-slate-900">{formatINR(kpis.activePipelineValueINR)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Won Contracts:</span>
                <span className="font-bold text-emerald-600">{formatINR(kpis.wonDealValueINR)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Closed-Won Deals:</span>
                <span className="font-medium text-slate-900">{kpis.wonDeals} deals</span>
              </div>
            </div>
          </div>

          <Link
            href="/deals"
            className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            <span>Open Pipeline</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* 2. Lead Management */}
        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Users className="h-4 w-4 text-indigo-600" />
                Lead Management
              </span>
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                {kpis.totalLeads} Total
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>High Intent (Interested):</span>
                <span className="font-bold text-slate-900">{kpis.interestedLeads}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Active Follow-ups:</span>
                <span className="font-medium text-slate-900">{kpis.totalLeads - kpis.interestedLeads}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Qualification Stage:</span>
                <span className="font-medium text-slate-900">Multi-Channel</span>
              </div>
            </div>
          </div>

          <Link
            href="/leads"
            className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            <span>Review Leads</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* 3. Client Accounts */}
        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Briefcase className="h-4 w-4 text-cyan-600" />
                Client Accounts
              </span>
              <span className="rounded bg-cyan-50 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-700">
                {kpis.activeClients} Active
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Retained Accounts:</span>
                <span className="font-bold text-slate-900">{kpis.activeClients}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Needs Attention:</span>
                <span className={`font-semibold ${kpis.clientsNeedingAttention > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
                  {kpis.clientsNeedingAttention}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Engagement Model:</span>
                <span className="font-medium text-slate-900">Retainer / SOW</span>
              </div>
            </div>
          </div>

          <Link
            href="/clients"
            className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            <span>Manage Clients</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* 4. Data Collection */}
        <div className="p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Database className="h-4 w-4 text-violet-600" />
                Data Collection
              </span>
              <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                {kpis.totalProspects} Intake
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Pending Verification:</span>
                <span className="font-bold text-slate-900">{kpis.pendingProspectVerifications}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Vetted / Converted:</span>
                <span className="font-medium text-slate-900">{kpis.totalProspects - kpis.pendingProspectVerifications}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Intake Channels:</span>
                <span className="font-medium text-slate-900">Research & Inbound</span>
              </div>
            </div>
          </div>

          <Link
            href="/data-collection"
            className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            <span>Intake Registry</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};

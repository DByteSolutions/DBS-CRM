'use client';

import React from 'react';
import Link from 'next/link';
import { BusinessOverviewMetrics, ReportKpiCard } from '@/types/reports';
import { ReportsKpiCards } from './ReportsKpiCards';
import { HorizontalBarChart } from './ReportsChartPanel';
import { formatINR } from '@/lib/currency';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useFinance } from '@/context/FinanceContext';
import { deriveFinanceKpis } from '@/lib/financeSelectors';
import { formatMoneyINR } from '@/lib/financeCalculations';
import { ArrowRight, Receipt, Landmark } from 'lucide-react';

interface BusinessOverviewReportProps {
  metrics: BusinessOverviewMetrics;
}

export const BusinessOverviewReport: React.FC<BusinessOverviewReportProps> = ({ metrics }) => {
  const { role } = useRolePreview();
  const { invoices, payments, quotations } = useFinance();
  const canViewFinance = role === 'SUPER_ADMIN' || role === 'FINANCE';
  const financeKpis = canViewFinance ? deriveFinanceKpis(invoices, payments, quotations) : null;
  const kpiCards: ReportKpiCard[] = [
    {
      id: 'kpi-leads',
      title: 'Total Active Leads',
      value: metrics.totalLeads,
      subtitle: `${metrics.leadsCreatedInPeriod} added in selected period`,
      sourceContext: 'LeadContext',
      badge: { text: 'Commercial', variant: 'info' },
      href: '/leads',
    },
    {
      id: 'kpi-deals',
      title: 'Active Pipeline Deals',
      value: metrics.totalActiveDeals,
      subtitle: `Value: ${formatINR(metrics.activePipelineValueINR)}`,
      sourceContext: 'DealContext',
      badge: { text: 'In Flight', variant: 'positive' },
      href: '/deals',
    },
    {
      id: 'kpi-won',
      title: 'Won Deal Value',
      value: formatINR(metrics.wonDealValueINR),
      subtitle: `${metrics.wonDealsCount} Closed-Won Deals`,
      sourceContext: 'DealContext',
      badge: { text: 'Closed', variant: 'positive' },
      href: '/deals',
    },
    {
      id: 'kpi-projects',
      title: 'Active Projects',
      value: metrics.activeProjects,
      subtitle: `${metrics.completedProjects} delivered successfully`,
      sourceContext: 'ProjectContext',
      badge: { text: 'Operations', variant: 'neutral' },
      href: '/projects',
    },
    {
      id: 'kpi-tasks',
      title: 'Pending Tasks',
      value: metrics.pendingTasks,
      subtitle: metrics.overdueTasks > 0 ? `${metrics.overdueTasks} Overdue Tasks` : 'All tasks on schedule',
      sourceContext: 'TaskContext',
      badge: {
        text: metrics.overdueTasks > 0 ? `${metrics.overdueTasks} Overdue` : 'On Track',
        variant: metrics.overdueTasks > 0 ? 'warning' : 'positive',
      },
      href: '/tasks',
    },
    {
      id: 'kpi-clients',
      title: 'Active Client Accounts',
      value: metrics.activeClients,
      subtitle: 'Retained business relationships',
      sourceContext: 'ClientContext',
      badge: { text: 'Accounts', variant: 'info' },
      href: '/clients',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive KPI Cards */}
      <ReportsKpiCards cards={kpiCards} />

      {/* Reconciled Commercial Ledger Breakdown (Finance & Super Admin) */}
      {canViewFinance && financeKpis && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-emerald-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Commercial Reconciled Summary (Finance & Pipeline)
              </h3>
            </div>
            <Link
              href="/admin/finance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              <span>Executive Finance Overview</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="p-3 bg-purple-50/50 rounded-lg border border-purple-100">
              <span className="text-[11px] text-purple-700 font-medium block">Active Pipeline</span>
              <span className="text-sm font-bold text-navy-900 block mt-0.5">
                {formatINR(metrics.activePipelineValueINR)}
              </span>
              <span className="text-[10px] text-slate-400">Open proposals</span>
            </div>

            <div className="p-3 bg-indigo-50/50 rounded-lg border border-indigo-100">
              <span className="text-[11px] text-indigo-700 font-medium block">Won Deal Value</span>
              <span className="text-sm font-bold text-navy-900 block mt-0.5">
                {formatINR(metrics.wonDealValueINR)}
              </span>
              <span className="text-[10px] text-slate-400">Agreed contracts</span>
            </div>

            <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-100">
              <span className="text-[11px] text-blue-700 font-medium block">Total Invoiced</span>
              <span className="text-sm font-bold text-navy-900 block mt-0.5">
                {formatMoneyINR(financeKpis.totalIssuedInvoicePaise)}
              </span>
              <span className="text-[10px] text-slate-400">Issued tax invoices</span>
            </div>

            <div className="p-3 bg-emerald-50/50 rounded-lg border border-emerald-100">
              <span className="text-[11px] text-emerald-700 font-medium block">Recorded Payments</span>
              <span className="text-sm font-bold text-emerald-800 block mt-0.5">
                {formatMoneyINR(financeKpis.totalRecordedPaymentsPaise)}
              </span>
              <span className="text-[10px] text-slate-400">Collections (Demo)</span>
            </div>

            <div className="p-3 bg-amber-50/50 rounded-lg border border-amber-100">
              <span className="text-[11px] text-amber-700 font-medium block">Outstanding Balance</span>
              <span className="text-sm font-bold text-amber-800 block mt-0.5">
                {formatMoneyINR(financeKpis.totalOutstandingReceivablesPaise)}
              </span>
              <span className="text-[10px] text-slate-400">Accounts receivable</span>
            </div>

            <div className="p-3 bg-rose-50/50 rounded-lg border border-rose-100">
              <span className="text-[11px] text-rose-700 font-medium block">Overdue Receivables</span>
              <span className="text-sm font-bold text-rose-800 block mt-0.5">
                {formatMoneyINR(financeKpis.totalOverdueReceivablesPaise)}
              </span>
              <span className="text-[10px] text-slate-400">{financeKpis.overdueInvoiceCount} invoice(s)</span>
            </div>
          </div>
        </div>
      )}

      {/* Financial Metric Concept Note */}
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs text-indigo-900 leading-relaxed">
        <span className="font-bold">Commercial Lifecycle Distinction:</span> Active Pipeline Value represents open opportunities under negotiation. Won Deal Value reflects legally closed commercial contracts. Issued Invoices, Recorded Payments, and Outstanding Receivables reflect formal billing lifecycle data maintained in the Finance Module.
      </div>

      {/* Distribution Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <HorizontalBarChart
          title="Leads by Status"
          description="Distribution of prospective business inquiries"
          data={metrics.leadsByStatus}
        />
        <HorizontalBarChart
          title="Deals by Stage"
          description="Commercial pipeline progression"
          data={metrics.dealsByStage}
        />
        <HorizontalBarChart
          title="Projects by Status"
          description="Operational delivery pipeline"
          data={metrics.projectsByStatus}
        />
      </div>
    </div>
  );
};

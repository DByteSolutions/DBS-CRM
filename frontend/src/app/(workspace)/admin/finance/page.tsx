'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  FileText,
  IndianRupee,
  Wallet,
  AlertTriangle,
  Clock,
  PieChart,
  BarChart3,
  Plus,
  Download,
  ExternalLink,
  Search,
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  Zap,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Info,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import { useDismissable } from '@/hooks/useDismissable';
import { exportTabularData } from '@/lib/exportUtils';
import {
  ClientOptionItem,
  FinanceInvoiceItem,
  FinanceOverviewResponse,
  FinancePaymentItem,
  FinanceQuotationItem,
  FinanceRangeOption,
  FinanceReportResponse,
  approveFinanceQuotationApi,
  convertQuotationToInvoiceApi,
  fetchFinanceClients,
  fetchFinanceInvoices,
  fetchFinanceOverview,
  fetchFinancePayments,
  fetchFinanceQuotations,
  fetchFinanceReports,
  formatInrFromPaise,
  formatInrLakhs,
  getReceivablesExportUrl,
  issueFinanceInvoiceApi,
  rejectFinancePaymentApi,
  reverseFinancePaymentApi,
  verifyFinancePaymentApi,
} from '@/lib/financeApi';
import {
  CreateInvoiceModal,
  CreateQuotationModal,
  InvoiceDetailModal,
  RecordPaymentModal,
} from '@/components/modules/finance/FinanceModals';

type FinanceTabId = 'overview' | 'quotations' | 'invoices' | 'payments' | 'reports';

const STATUS_PILL: Record<string, string> = {
  Overdue: 'bg-[#FFEAF0] text-[#DC526A]',
  Paid: 'bg-[#E5F8F3] text-[#0CA58A]',
  'Partially Paid': 'bg-[#EAF0FF] text-[#4655F5]',
  'Due Soon': 'bg-[#FFF4E0] text-[#D98218]',
  Unpaid: 'bg-[#F4F6FC] text-[#64718A]',
  Draft: 'bg-[#F4F6FC] text-[#64718A]',
  Issued: 'bg-[#EAF0FF] text-[#4655F5]',
  Void: 'bg-[#FFEAF0] text-[#DC526A]',
};

const AGING_COLORS: Record<string, string> = {
  current: 'bg-[#16A36A]',
  '1_30': 'bg-[#E8A23D]',
  '31_60': 'bg-[#F59E0B]',
  '61_90': 'bg-[#FB7185]',
  '90_plus': 'bg-[#EF4444]',
};

const RANGE_LABELS: Record<FinanceRangeOption, string> = {
  '30d': 'Last 30 Days',
  '3m': 'Last 3 Months',
  '6m': 'Last 6 Months',
  '12m': 'Last 12 Months',
  custom: 'Custom Range',
};

export default function AdminFinancePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, effectiveGrants } = useAuth();

  const modules = effectiveGrants?.modules || {};
  const sensitive = effectiveGrants?.sensitiveGrants || [];
  const isSuper = user?.primaryRole === 'SUPER_ADMIN';

  const canViewFinance = isSuper || Boolean(modules.finance_overview?.actions?.includes('view'));
  const canExportFinance = isSuper || Boolean(modules.finance_overview?.actions?.includes('export'));
  const canCreateInvoice = isSuper || Boolean(modules.invoices?.actions?.includes('create'));
  const canIssueInvoice = isSuper || sensitive.includes('finance:issue_invoice');
  const canCreateQuote = isSuper || Boolean(modules.quotations?.actions?.includes('create'));
  const canApproveQuote = isSuper || Boolean(modules.quotations?.actions?.includes('approve'));
  const canRecordPayment =
    isSuper || (Boolean(modules.payments?.actions?.includes('create')) && sensitive.includes('finance:record_payment'));
  const canVerifyPayment = isSuper || Boolean(modules.payments?.actions?.includes('approve'));
  const canReversePayment = isSuper || Boolean(modules.payments?.actions?.includes('manage'));

  const initialTab = (searchParams.get('tab') as FinanceTabId) || 'overview';
  const [activeTab, setActiveTab] = useState<FinanceTabId>(
    ['overview', 'quotations', 'invoices', 'payments', 'reports'].includes(initialTab)
      ? initialTab
      : 'overview'
  );

  // Filters
  const [range, setRange] = useState<FinanceRangeOption>('6m');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  // Data
  const [overview, setOverview] = useState<FinanceOverviewResponse | null>(null);
  const [quotations, setQuotations] = useState<FinanceQuotationItem[]>([]);
  const [invoices, setInvoices] = useState<FinanceInvoiceItem[]>([]);
  const [payments, setPayments] = useState<FinancePaymentItem[]>([]);
  const [reports, setReports] = useState<FinanceReportResponse | null>(null);
  const [clients, setClients] = useState<ClientOptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Modals & Popovers
  const [isCreateInvoiceOpen, setIsCreateInvoiceOpen] = useState(false);
  const [isCreateQuoteOpen, setIsCreateQuoteOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | undefined>(undefined);
  const [detailInvoiceId, setDetailInvoiceId] = useState<string | null>(null);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [showRangeMenu, setShowRangeMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const rangeMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const closeRangeMenu = useCallback(() => setShowRangeMenu(false), []);
  const closeExportMenu = useCallback(() => setShowExportMenu(false), []);
  useDismissable(showRangeMenu, closeRangeMenu, rangeMenuRef);
  useDismissable(showExportMenu, closeExportMenu, exportMenuRef);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  const switchTab = (next: FinanceTabId) => {
    setActiveTab(next);
    setPage(1);
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', next);
    router.replace(`/admin/finance?${params.toString()}`, { scroll: false });
  };

  const loadAll = useCallback(async () => {
    if (!canViewFinance) {
      setLoading(false);
      return;
    }
    if (range === 'custom' && (!customFrom || !customTo)) return;
    try {
      setLoading(true);
      setError(null);
      const [ovRes, invRes, quoteRes, payRes, repRes, cliRes] = await Promise.all([
        fetchFinanceOverview({
          range,
          from: range === 'custom' ? customFrom : undefined,
          to: range === 'custom' ? customTo : undefined,
          clientId: clientFilter || undefined,
          status: statusFilter !== 'All' ? statusFilter : undefined,
          search: debouncedSearch || undefined,
          page,
          limit: 8,
        }),
        fetchFinanceInvoices({ search: debouncedSearch || undefined }),
        fetchFinanceQuotations({ search: debouncedSearch || undefined }),
        fetchFinancePayments({ search: debouncedSearch || undefined }).catch(() => ({ items: [] })),
        fetchFinanceReports({
          range,
          from: range === 'custom' ? customFrom : undefined,
          to: range === 'custom' ? customTo : undefined,
        }).catch(() => null),
        fetchFinanceClients().catch(() => [] as ClientOptionItem[]),
      ]);

      setOverview(ovRes);
      setInvoices(invRes.items || []);
      setQuotations(quoteRes.items || []);
      setPayments(payRes.items || []);
      setReports(repRes);
      setClients(cliRes);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Finance Management data.');
    } finally {
      setLoading(false);
    }
  }, [canViewFinance, range, customFrom, customTo, clientFilter, statusFilter, debouncedSearch, page]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleExportReceivables = async (format: 'csv' | 'excel' | 'pdf' = 'csv') => {
    setShowExportMenu(false);
    try {
      setActionError(null);
      if (format === 'csv') {
        window.location.href = getReceivablesExportUrl();
        setBanner('Started authorized Accounts Receivable CSV export.');
        return;
      }
      const rows = (overview?.receivables.items || []).map((r) => [
        r.invoiceNumber,
        r.clientName,
        r.dueDate,
        formatInrFromPaise(r.grandTotalPaise),
        formatInrFromPaise(r.paidAmountPaise),
        formatInrFromPaise(r.balanceDuePaise),
        r.displayStatus,
      ]);
      await exportTabularData({
        format,
        filenamePrefix: 'dream-byte-accounts-receivable',
        title: 'Accounts Receivable & Outstanding Balances',
        headers: ['Invoice', 'Client', 'Due Date', 'Total Invoiced', 'Paid Amount', 'Balance Due', 'Status'],
        rows,
      });
      setBanner(`Exported Accounts Receivable (${format.toUpperCase()}).`);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to export receivables.');
    }
  };

  const handleExportReport = async (format: 'csv' | 'excel' | 'pdf') => {
    if (!reports) return;
    try {
      await exportTabularData({
        format,
        filenamePrefix: `dream-byte-finance-report-${reports.dateRange.startIso}`,
        title: `Finance Report (${RANGE_LABELS[range]})`,
        headers: ['Category', 'Item', 'Amount / Count', 'Notes'],
        rows: [
          ['Summary', 'Total Invoiced', formatInrFromPaise(reports.kpis.totalInvoicedPaise), `${reports.dateRange.startIso} to ${reports.dateRange.endIso}`],
          ['Summary', 'Collections Received', formatInrFromPaise(reports.kpis.collectionsReceivedPaise), 'Verified payments'],
          ['Summary', 'Outstanding Receivables', formatInrFromPaise(reports.kpis.outstandingReceivablesPaise), `${reports.kpis.unpaidInvoicesCount} unpaid, ${reports.kpis.partiallyPaidCount} partial`],
          ['Summary', 'Overdue Balance', formatInrFromPaise(reports.kpis.overdueBalancePaise), 'Past due date'],
          ...reports.paymentMethodSummary.map((m) => ['Payment Method', m.method, formatInrFromPaise(m.totalPaise), `${m.count} payment(s)`]),
          ...reports.clientCollections.map((c) => ['Client Collections', c.clientName, formatInrFromPaise(c.totalPaise), `${c.count} payment(s)`]),
        ],
      });
      setBanner(`Exported Finance Report (${format.toUpperCase()}).`);
    } catch (err: any) {
      setActionError(err?.message || 'Report export failed.');
    }
  };

  if (!canViewFinance) {
    return (
      <PageContainer>
        <div className="crm-glass-card rounded-2xl p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-[#DC526A] mx-auto" />
          <h1 className="text-base font-bold text-[#202844]">Finance Access Restricted</h1>
          <p className="text-xs text-[#64718A]">
            You do not have permission to access Finance Management.
          </p>
        </div>
      </PageContainer>
    );
  }

  const kpis = overview?.kpis || {
    totalInvoicedPaise: 0,
    collectionsReceivedPaise: 0,
    outstandingReceivablesPaise: 0,
    overdueBalancePaise: 0,
    unpaidInvoicesCount: 0,
    partiallyPaidCount: 0,
  };

  const series = overview?.invoicesVsCollections || [];
  const maxBarPaise = Math.max(
    1,
    ...series.flatMap((s) => [s.invoicedPaise, s.collectionsPaise])
  );
  const recItems = overview?.receivables.items || [];
  const recPagination = overview?.receivables.pagination || {
    page: 1,
    limit: 8,
    totalCount: 0,
    totalPages: 1,
  };

  return (
    <PageContainer>
      <div className="space-y-4">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold text-[#202844] leading-tight">
                Finance Management
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E5F8F3] border border-[#C9F0E3] text-[#0CA58A] text-[11px] font-semibold">
                <CheckCircle2 className="w-3 h-3" />
                <span>INR Corporate Ledger</span>
              </span>
            </div>
            <p className="text-xs text-[#64718A] mt-0.5">
              Manage invoices, collections, and receivables across your clients.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] self-start cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#4655F5] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Ledger</span>
          </button>
        </div>

        {/* 5 Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'overview' as const, label: 'Finance Overview', icon: BarChart3 },
            { id: 'quotations' as const, label: 'Quotations', icon: FileText },
            { id: 'invoices' as const, label: 'Invoices & Billing', icon: IndianRupee },
            { id: 'payments' as const, label: 'Payments & Collections', icon: Wallet },
            { id: 'reports' as const, label: 'Finance Reports', icon: PieChart },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#2F6BFF] text-white shadow-sm'
                    : 'bg-white/85 border border-[#E6E9F5] text-[#64718A] hover:text-[#202844] hover:bg-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {banner && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-xs text-[#202844]">
            <span>{banner}</span>
            <button type="button" onClick={() => setBanner(null)} className="text-[#4655F5] font-semibold hover:underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {(error || actionError) && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-xs text-[#DC526A]">
            <span>{actionError || error}</span>
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setError(null);
              }}
              className="font-semibold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: FINANCE OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            {/* Financial Rules Bar */}
            <div className="px-4 py-2.5 rounded-xl bg-[#EAF0FF]/70 border border-[#D5E0FF] text-[11px] text-[#202844] flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-[#4655F5] shrink-0" />
              <span>
                <strong>Financial Rules &amp; Notes:</strong> All amounts are in INR • Collections count only verified payments against issued invoices • Overdue = past due date (Asia/Kolkata) &amp; unpaid balance • Partially Paid = partial settlement with remaining balance.
              </span>
            </div>

            {/* 6 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {[
                {
                  label: 'Total Invoiced',
                  value: formatInrFromPaise(kpis.totalInvoicedPaise),
                  sub: `${RANGE_LABELS[range]}`,
                  icon: FileText,
                  iconCls: 'bg-[#EAF0FF] text-[#4655F5]',
                  border: '',
                },
                {
                  label: 'Collections Received',
                  value: formatInrFromPaise(kpis.collectionsReceivedPaise),
                  sub: 'Verified allocations',
                  icon: Wallet,
                  iconCls: 'bg-[#E5F8F3] text-[#0CA58A]',
                  border: '',
                },
                {
                  label: 'Outstanding Receivables',
                  value: formatInrFromPaise(kpis.outstandingReceivablesPaise),
                  sub: 'Eligible unpaid balances',
                  icon: IndianRupee,
                  iconCls: 'bg-[#FFF4E0] text-[#E8A23D]',
                  border: 'ring-1 ring-[#F5C77E]',
                },
                {
                  label: 'Overdue Balance',
                  value: formatInrFromPaise(kpis.overdueBalancePaise),
                  sub: 'Past due date (IST)',
                  icon: AlertTriangle,
                  iconCls: 'bg-[#FFEAF0] text-[#DC526A]',
                  border: '',
                },
                {
                  label: 'Unpaid Invoices',
                  value: String(kpis.unpaidInvoicesCount),
                  sub: 'Zero verified payment',
                  icon: FileText,
                  iconCls: 'bg-[#F2EDFF] text-[#8556F6]',
                  border: '',
                },
                {
                  label: 'Partially Paid',
                  value: String(kpis.partiallyPaidCount),
                  sub: 'Positive balance due',
                  icon: Clock,
                  iconCls: 'bg-[#EAF0FF] text-[#4655F5]',
                  border: '',
                },
              ].map((c) => {
                const Icon = c.icon;
                return (
                  <div
                    key={c.label}
                    className={`crm-glass-card rounded-2xl p-3.5 space-y-2 ${c.border}`}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${c.iconCls}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[11px] font-medium text-[#64718A] truncate">{c.label}</span>
                    </div>
                    <div className="text-lg font-bold text-[#202844]">{c.value}</div>
                    <div className="text-[10px] text-[#7C879B]">{c.sub}</div>
                  </div>
                );
              })}
            </div>

            {/* Invoices vs Collections + Receivables Aging */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              {/* Grouped Bar Chart */}
              <div className="xl:col-span-7 crm-glass-card rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#202844]">Invoices vs Collections</h2>
                    <p className="text-[11px] text-[#64718A]">
                      Monthly comparison of invoiced amount and verified collections.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 text-[11px] text-[#64718A]">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#2F6BFF]" />
                        Invoiced
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#0CA58A]" />
                        Collections
                      </span>
                    </div>

                    <div ref={rangeMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setShowRangeMenu((p) => !p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8F9FF] border border-[#E6E9F5] text-[11px] font-semibold text-[#202844] cursor-pointer"
                      >
                        <span>{RANGE_LABELS[range]}</span>
                        <ChevronDown className="w-3 h-3 text-[#7C879B]" />
                      </button>
                      {showRangeMenu && (
                        <div className="absolute right-0 mt-1 w-52 bg-white rounded-xl shadow-xl border border-[#E6E9F5] p-2 z-40 text-xs space-y-1">
                          {(['30d', '3m', '6m', '12m', 'custom'] as FinanceRangeOption[]).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                if (opt === 'custom') {
                                  if (!customFrom && overview?.dateRange.startIso) setCustomFrom(overview.dateRange.startIso);
                                  if (!customTo && overview?.dateRange.endIso) setCustomTo(overview.dateRange.endIso);
                                }
                                setRange(opt);
                                if (opt !== 'custom') setShowRangeMenu(false);
                              }}
                              className={`w-full text-left px-2.5 py-1 rounded-lg cursor-pointer ${
                                range === opt ? 'bg-[#EAF0FF] text-[#4655F5] font-semibold' : 'hover:bg-[#F7F8FF]'
                              }`}
                            >
                              {RANGE_LABELS[opt]}
                            </button>
                          ))}
                          {range === 'custom' && (
                            <div className="pt-2 border-t border-[#E6E9F5] space-y-1.5">
                              <input
                                type="date"
                                value={customFrom}
                                onChange={(e) => setCustomFrom(e.target.value)}
                                className="w-full px-2 py-1 rounded-lg border border-[#E6E9F5]"
                              />
                              <input
                                type="date"
                                value={customTo}
                                onChange={(e) => setCustomTo(e.target.value)}
                                className="w-full px-2 py-1 rounded-lg border border-[#E6E9F5]"
                              />
                              <button
                                type="button"
                                disabled={!customFrom || !customTo}
                                onClick={() => {
                                  setShowRangeMenu(false);
                                  loadAll();
                                }}
                                className="w-full py-1 rounded-lg bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                              >
                                Apply
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {series.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#64718A] bg-[#F8F9FF] rounded-xl border border-[#E6E9F5]">
                    No issued invoices or verified collections recorded in this period.
                  </div>
                ) : (
                  <div className="flex items-end gap-4 h-44 pt-6 px-2 border-b border-[#E6E9F5] overflow-x-auto">
                    {series.map((pt) => {
                      const invH = Math.max(6, Math.round((pt.invoicedPaise / maxBarPaise) * 120));
                      const colH = Math.max(6, Math.round((pt.collectionsPaise / maxBarPaise) * 120));
                      return (
                        <div key={pt.month} className="flex-1 min-w-[68px] flex flex-col items-center gap-1.5">
                          <div className="flex items-end gap-1.5 h-32">
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-[9px] font-bold text-[#202844]">
                                {formatInrLakhs(pt.invoicedPaise)}
                              </span>
                              <div
                                style={{ height: `${invH}px` }}
                                className="w-5 rounded-t-md bg-[#2F6BFF]"
                                title={`Invoiced: ${formatInrFromPaise(pt.invoicedPaise)}`}
                              />
                            </div>
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-[9px] font-bold text-[#0CA58A]">
                                {formatInrLakhs(pt.collectionsPaise)}
                              </span>
                              <div
                                style={{ height: `${colH}px` }}
                                className="w-5 rounded-t-md bg-[#0CA58A]"
                                title={`Collections: ${formatInrFromPaise(pt.collectionsPaise)}`}
                              />
                            </div>
                          </div>
                          <span className="text-[10px] font-medium text-[#64718A] pb-1">
                            {pt.month}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Receivables Aging */}
              <div className="xl:col-span-5 crm-glass-card rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#202844]">Receivables Aging</h2>
                    <p className="text-[11px] text-[#64718A]">
                      Outstanding receivables by aging bucket.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-xs font-bold text-[#202844]">
                    Total Due: {formatInrFromPaise(overview?.receivablesAging.totalDuePaise ?? 0)}
                  </span>
                </div>

                <div className="space-y-3 pt-1">
                  {(overview?.receivablesAging.buckets || []).map((b) => (
                    <div key={b.key} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-4 text-[#64718A] font-medium truncate">{b.label}</span>
                      <div className="col-span-4 h-2 rounded-full bg-[#EEF1FA] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${AGING_COLORS[b.key] || 'bg-[#4655F5]'}`}
                          style={{ width: `${Math.min(100, b.percentage)}%` }}
                        />
                      </div>
                      <div className="col-span-4 text-right">
                        <span className="font-bold text-[#202844]">
                          {formatInrFromPaise(b.amountPaise)}
                        </span>{' '}
                        <span className="text-[10px] text-[#7C879B]">({b.percentage}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Actions Horizontal Bar */}
            <div className="crm-glass-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#EAF0FF] text-[#4655F5] flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#202844]">Quick Actions</div>
                  <div className="text-[11px] text-[#64718A]">
                    Common finance tasks to manage invoices and receivables.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canCreateInvoice && (
                  <button
                    type="button"
                    onClick={() => setIsCreateInvoiceOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Invoice</span>
                  </button>
                )}
                {canRecordPayment && (
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentInvoiceId(undefined);
                      setIsRecordPaymentOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E5F8F3] hover:bg-[#D1F2E8] border border-[#C9F0E3] text-[#0CA58A] text-xs font-semibold cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Record Payment</span>
                  </button>
                )}
                {canExportFinance && (
                  <div ref={exportMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowExportMenu((p) => !p)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-[#202844] text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#4655F5]" />
                      <span>Export Receivables</span>
                      <ChevronDown className="w-3 h-3 text-[#7C879B]" />
                    </button>
                    {showExportMenu && (
                      <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 z-40 text-xs">
                        <button
                          type="button"
                          onClick={() => handleExportReceivables('csv')}
                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                        >
                          Export CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportReceivables('excel')}
                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                        >
                          Export Excel (.xlsx)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportReceivables('pdf')}
                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                        >
                          Export PDF Summary
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => switchTab('quotations')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-[#202844] text-xs font-semibold cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#4655F5]" />
                  <span>Manage Quotations</span>
                </button>
              </div>
            </div>

            {/* Accounts Receivable Table (8 cols) + Recent Payment Activity (4 cols) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              <div className="xl:col-span-8 crm-glass-card rounded-2xl overflow-visible">
                <div className="p-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#202844]">
                      Accounts Receivable &amp; Outstanding Balances
                    </h2>
                    <p className="text-[11px] text-[#64718A]">
                      Client invoices, verified payments, and current outstanding balances.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#7C879B] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search invoice/client..."
                        className="pl-8 pr-2.5 py-1.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-xs w-44"
                      />
                    </div>
                    <select
                      value={clientFilter}
                      onChange={(e) => {
                        setClientFilter(e.target.value);
                        setPage(1);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs"
                    >
                      <option value="">All Clients</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.companyName}
                        </option>
                      ))}
                    </select>
                    <select
                      value={statusFilter}
                      onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setPage(1);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs"
                    >
                      <option value="All">Status: All</option>
                      <option value="Overdue">Overdue</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Due Soon">Due Soon</option>
                      <option value="Unpaid">Unpaid</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>
                </div>

                {recItems.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#64718A]">
                    No issued invoices match the selected filters.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                          <th className="py-2.5 px-4">INVOICE</th>
                          <th className="py-2.5 px-3">CLIENT</th>
                          <th className="py-2.5 px-3">DUE DATE</th>
                          <th className="py-2.5 px-3">TOTAL INVOICED</th>
                          <th className="py-2.5 px-3">PAID AMOUNT</th>
                          <th className="py-2.5 px-3">BALANCE DUE</th>
                          <th className="py-2.5 px-3">STATUS</th>
                          <th className="py-2.5 px-4 text-right">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF1FA]">
                        {recItems.map((r) => (
                          <tr key={r.id} className="hover:bg-[#F7F8FF]">
                            <td className="py-3 px-4 font-semibold">
                              <button
                                type="button"
                                onClick={() => setDetailInvoiceId(r.id)}
                                className="inline-flex items-center gap-1 text-[#4655F5] hover:underline cursor-pointer"
                              >
                                <span>{r.invoiceNumber}</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            </td>
                            <td className="py-3 px-3 font-medium text-[#202844]">{r.clientName}</td>
                            <td
                              className={`py-3 px-3 whitespace-nowrap ${
                                r.isOverdue ? 'text-[#DC526A] font-semibold' : 'text-[#64718A]'
                              }`}
                            >
                              {r.dueDate}
                            </td>
                            <td className="py-3 px-3 font-semibold text-[#202844]">
                              {formatInrFromPaise(r.grandTotalPaise)}
                            </td>
                            <td className="py-3 px-3 font-semibold text-[#0CA58A]">
                              {formatInrFromPaise(r.paidAmountPaise)}
                            </td>
                            <td className="py-3 px-3 font-bold text-[#202844]">
                              {formatInrFromPaise(r.balanceDuePaise)}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                  STATUS_PILL[r.displayStatus] || 'bg-slate-100 text-[#64718A]'
                                }`}
                              >
                                {r.displayStatus}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right relative">
                              <div
                                className="relative inline-block"
                              >
                                <button
                                  data-action-dropdown-trigger
                                  aria-expanded={openRowMenuId === r.id}
                                  aria-label="More actions"
                                  type="button"
                                  onClick={() =>
                                    setOpenRowMenuId((p) => (p === r.id ? null : r.id))
                                  }
                                  className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#EAF0FF] cursor-pointer"
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                                {openRowMenuId === r.id && (
                                  <ActionDropdownPanel
                                    onDismiss={() => setOpenRowMenuId(null)}
                                    className="w-44 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1 text-left text-xs"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenRowMenuId(null);
                                        setDetailInvoiceId(r.id);
                                      }}
                                      className="w-full text-left px-3 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                                    >
                                      View Invoice Details
                                    </button>
                                    {canRecordPayment && r.balanceDuePaise > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenRowMenuId(null);
                                          setPaymentInvoiceId(r.id);
                                          setIsRecordPaymentOpen(true);
                                        }}
                                        className="w-full text-left px-3 py-1.5 hover:bg-[#E5F8F3] text-[#0CA58A] font-semibold cursor-pointer"
                                      >
                                        Record Payment
                                      </button>
                                    )}
                                  </ActionDropdownPanel>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {recPagination.totalPages > 1 && (
                  <div className="px-4 py-3 border-t border-[#E6E9F5] flex items-center justify-between text-xs">
                    <span className="text-[#64718A]">
                      Page {recPagination.page} of {recPagination.totalPages} ({recPagination.totalCount} invoices)
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="p-1.5 rounded-lg border border-[#E6E9F5] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={page >= recPagination.totalPages}
                        onClick={() => setPage((p) => Math.min(recPagination.totalPages, p + 1))}
                        className="p-1.5 rounded-lg border border-[#E6E9F5] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Recent Payment Activity */}
              <div className="xl:col-span-4 crm-glass-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#202844]">Recent Payment Activity</h2>
                    <p className="text-[11px] text-[#64718A]">
                      Latest verified collections against invoices.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab('payments')}
                    className="text-xs font-semibold text-[#4655F5] hover:underline cursor-pointer"
                  >
                    View All →
                  </button>
                </div>

                {(overview?.recentPayments || []).length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#64718A]">
                    No verified collections recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#EEF1FA]">
                    {(overview?.recentPayments || []).map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-[#0CA58A] shrink-0" />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#202844] truncate">{p.clientName}</div>
                            <div className="text-[10px] text-[#7C879B]">{p.invoiceNumber}</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-[#202844]">
                            {formatInrFromPaise(p.amountPaise)}
                          </div>
                          <div className="text-[10px] text-[#7C879B]">{p.paymentDate}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: QUOTATIONS */}
        {activeTab === 'quotations' && (
          <div className="crm-glass-card rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#202844]">Quotations Management</h2>
                <p className="text-xs text-[#64718A]">
                  Create, approve, and convert client quotations to invoices.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {canCreateQuote && (
                  <button
                    type="button"
                    onClick={() => setIsCreateQuoteOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F6BFF] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Quotation</span>
                  </button>
                )}
                <Link
                  href="/admin/quotations"
                  className="px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white text-xs font-semibold text-[#202844]"
                >
                  Open Full Quotations →
                </Link>
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-[#64718A]">Loading quotations…</div>
            ) : error ? (
              <div className="p-8 text-center text-xs text-[#DC526A]">Unable to load quotations.</div>
            ) : quotations.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64718A]">No quotations found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                      <th className="py-2.5 px-4">Quote #</th>
                      <th className="py-2.5 px-4">Client</th>
                      <th className="py-2.5 px-4">Issue / Valid Until</th>
                      <th className="py-2.5 px-4">Total (INR)</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1FA]">
                    {quotations.map((q) => (
                      <tr key={q.id} className="hover:bg-[#F7F8FF]">
                        <td className="py-3 px-4 font-bold text-[#4655F5]">{q.quoteNumber}</td>
                        <td className="py-3 px-4 font-medium text-[#202844]">{q.clientName}</td>
                        <td className="py-3 px-4 text-[#64718A]">
                          {q.issueDate} → {q.validUntil}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#202844]">
                          {formatInrFromPaise(q.grandTotalPaise)}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[10px] font-semibold">
                            {q.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          {canApproveQuote && q.status === 'Draft' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await approveFinanceQuotationApi(q.id);
                                  setBanner(`Approved quotation ${q.quoteNumber}.`);
                                  loadAll();
                                } catch (err: any) {
                                  setActionError(err?.message || 'Unable to approve quotation.');
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#E5F8F3] text-[#0CA58A] font-semibold cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {canCreateInvoice &&
                            ['Approved', 'Accepted'].includes(q.status) &&
                            !q.convertedInvoiceId && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await convertQuotationToInvoiceApi(q.id);
                                    setBanner(`Converted ${q.quoteNumber} to a Draft Invoice.`);
                                    loadAll();
                                  } catch (err: any) {
                                    setActionError(err?.message || 'Conversion failed.');
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                              >
                                Convert to Invoice
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: INVOICES & BILLING */}
        {activeTab === 'invoices' && (
          <div className="crm-glass-card rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#202844]">Invoices &amp; Billing</h2>
                <p className="text-xs text-[#64718A]">
                  Manage draft, issued, partially paid, and settled client invoices.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {canCreateInvoice && (
                  <button
                    type="button"
                    onClick={() => setIsCreateInvoiceOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F6BFF] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Invoice</span>
                  </button>
                )}
                <Link
                  href="/admin/invoices"
                  className="px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white text-xs font-semibold text-[#202844]"
                >
                  Open Full Invoices →
                </Link>
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-[#64718A]">Loading invoices…</div>
            ) : error ? (
              <div className="p-8 text-center text-xs text-[#DC526A]">Unable to load invoices.</div>
            ) : invoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64718A]">No invoices found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                      <th className="py-2.5 px-4">Invoice #</th>
                      <th className="py-2.5 px-4">Client</th>
                      <th className="py-2.5 px-4">Issue / Due</th>
                      <th className="py-2.5 px-4">Grand Total</th>
                      <th className="py-2.5 px-4">Paid</th>
                      <th className="py-2.5 px-4">Balance Due</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1FA]">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#F7F8FF]">
                        <td className="py-3 px-4 font-bold">
                          <button
                            type="button"
                            onClick={() => setDetailInvoiceId(inv.id)}
                            className="text-[#4655F5] hover:underline cursor-pointer"
                          >
                            {inv.invoiceNumber}
                          </button>
                        </td>
                        <td className="py-3 px-4 font-medium text-[#202844]">{inv.clientName}</td>
                        <td className="py-3 px-4 text-[#64718A]">
                          {inv.issueDate} → {inv.dueDate}
                        </td>
                        <td className="py-3 px-4 font-bold">{formatInrFromPaise(inv.grandTotalPaise)}</td>
                        <td className="py-3 px-4 font-semibold text-[#0CA58A]">
                          {formatInrFromPaise(inv.paidAmountPaise)}
                        </td>
                        <td className="py-3 px-4 font-bold">{formatInrFromPaise(inv.balanceDuePaise)}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                              STATUS_PILL[inv.displayStatus] || 'bg-slate-100 text-[#64718A]'
                            }`}
                          >
                            {inv.displayStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          {canIssueInvoice && inv.status === 'Draft' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await issueFinanceInvoiceApi(inv.id);
                                  setBanner(`Issued invoice ${inv.invoiceNumber}.`);
                                  loadAll();
                                } catch (err: any) {
                                  setActionError(err?.message || 'Unable to issue invoice.');
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                            >
                              Issue
                            </button>
                          )}
                          {canRecordPayment && inv.status === 'Issued' && inv.balanceDuePaise > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentInvoiceId(inv.id);
                                setIsRecordPaymentOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#E5F8F3] text-[#0CA58A] font-semibold cursor-pointer"
                            >
                              Record Payment
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PAYMENTS & COLLECTIONS */}
        {activeTab === 'payments' && (
          <div className="crm-glass-card rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#202844]">Payments &amp; Collections</h2>
                <p className="text-xs text-[#64718A]">
                  Record, verify, reject, or reverse client payments. Only Verified payments count as collections.
                </p>
              </div>
              {canRecordPayment && (
                <button
                  type="button"
                  onClick={() => {
                    setPaymentInvoiceId(undefined);
                    setIsRecordPaymentOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0CA58A] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Payment</span>
                </button>
              )}
            </div>

            {payments.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64718A]">No payments recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                      <th className="py-2.5 px-4">Payment #</th>
                      <th className="py-2.5 px-4">Invoice</th>
                      <th className="py-2.5 px-4">Client</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4">Method / Ref</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1FA]">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F7F8FF]">
                        <td className="py-3 px-4 font-bold text-[#202844]">{p.paymentNumber}</td>
                        <td className="py-3 px-4 font-semibold text-[#4655F5]">{p.invoiceNumber}</td>
                        <td className="py-3 px-4">{p.clientName}</td>
                        <td className="py-3 px-4 font-bold text-[#0CA58A]">
                          {formatInrFromPaise(p.amountPaise)}
                        </td>
                        <td className="py-3 px-4 text-[#64718A]">
                          {p.paymentMethod} {p.paymentReference ? `• ${p.paymentReference}` : ''}
                        </td>
                        <td className="py-3 px-4 text-[#64718A]">{p.paymentDate}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                              p.isReversed
                                ? 'bg-[#FFEAF0] text-[#DC526A]'
                                : p.verificationStatus === 'Verified'
                                  ? 'bg-[#E5F8F3] text-[#0CA58A]'
                                  : p.verificationStatus === 'Rejected'
                                    ? 'bg-[#FFEAF0] text-[#DC526A]'
                                    : 'bg-[#FFF4E0] text-[#D98218]'
                            }`}
                          >
                            {p.isReversed ? 'Reversed' : p.verificationStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          {canVerifyPayment &&
                            p.verificationStatus === 'Pending Verification' &&
                            !p.isReversed && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await verifyFinancePaymentApi(p.id);
                                      setBanner(`Verified payment ${p.paymentNumber}.`);
                                      loadAll();
                                    } catch (err: any) {
                                      setActionError(err?.message || 'Verification failed.');
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#0CA58A] text-white font-semibold cursor-pointer"
                                >
                                  Verify
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const reason = window.prompt('Enter rejection reason:');
                                    if (!reason || reason.trim().length < 3) return;
                                    try {
                                      await rejectFinancePaymentApi(p.id, reason.trim());
                                      setBanner(`Rejected payment ${p.paymentNumber}.`);
                                      loadAll();
                                    } catch (err: any) {
                                      setActionError(err?.message || 'Rejection failed.');
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#FFEAF0] text-[#DC526A] font-semibold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          {canReversePayment &&
                            p.verificationStatus === 'Verified' &&
                            !p.isReversed && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const reason = window.prompt('Enter reversal reason:');
                                  if (!reason || reason.trim().length < 3) return;
                                  try {
                                    await reverseFinancePaymentApi(p.id, reason.trim());
                                    setBanner(`Reversed payment ${p.paymentNumber}.`);
                                    loadAll();
                                  } catch (err: any) {
                                    setActionError(err?.message || 'Reversal failed.');
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#FFEAF0] text-[#DC526A] font-semibold cursor-pointer"
                              >
                                Reverse
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: FINANCE REPORTS */}
        {activeTab === 'reports' && (
          <div className="space-y-4">
            <div className="crm-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#202844]">Finance Reports &amp; Reconciliation</h2>
                <p className="text-xs text-[#64718A]">
                  Reconciled summaries for {RANGE_LABELS[range]} ({reports?.dateRange.startIso || ''} to{' '}
                  {reports?.dateRange.endIso || ''}).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportReport('csv')}
                  className="px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-xs font-semibold text-[#202844] cursor-pointer"
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportReport('excel')}
                  className="px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-xs font-semibold text-[#202844] cursor-pointer"
                >
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() => handleExportReport('pdf')}
                  className="px-3 py-1.5 rounded-xl bg-[#2F6BFF] text-white text-xs font-semibold cursor-pointer"
                >
                  Export PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="crm-glass-card rounded-2xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#202844]">Payment Method Summary</h3>
                {(reports?.paymentMethodSummary || []).length === 0 ? (
                  <p className="text-xs text-[#64718A]">No verified collections in this period.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {(reports?.paymentMethodSummary || []).map((m) => (
                      <div key={m.method} className="flex items-center justify-between p-2 rounded-lg bg-[#F8F9FF]">
                        <span className="font-semibold text-[#202844]">
                          {m.method} ({m.count})
                        </span>
                        <span className="font-bold text-[#0CA58A]">
                          {formatInrFromPaise(m.totalPaise)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="crm-glass-card rounded-2xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#202844]">Client-Wise Collections</h3>
                {(reports?.clientCollections || []).length === 0 ? (
                  <p className="text-xs text-[#64718A]">No client collections recorded in this period.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {(reports?.clientCollections || []).map((c) => (
                      <div key={c.clientId} className="flex items-center justify-between p-2 rounded-lg bg-[#F8F9FF]">
                        <span className="font-semibold text-[#202844]">
                          {c.clientName} ({c.count})
                        </span>
                        <span className="font-bold text-[#4655F5]">
                          {formatInrFromPaise(c.totalPaise)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <CreateInvoiceModal
        open={isCreateInvoiceOpen}
        clients={clients}
        canIssue={canIssueInvoice}
        onClose={() => setIsCreateInvoiceOpen(false)}
        onSaved={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />

      <CreateQuotationModal
        open={isCreateQuoteOpen}
        clients={clients}
        onClose={() => setIsCreateQuoteOpen(false)}
        onSaved={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />

      <RecordPaymentModal
        open={isRecordPaymentOpen}
        invoices={invoices}
        preselectedInvoiceId={paymentInvoiceId}
        canVerify={canVerifyPayment}
        onClose={() => {
          setIsRecordPaymentOpen(false);
          setPaymentInvoiceId(undefined);
        }}
        onRecorded={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />

      <InvoiceDetailModal
        invoiceId={detailInvoiceId}
        canIssue={canIssueInvoice}
        canRecordPayment={canRecordPayment}
        onClose={() => setDetailInvoiceId(null)}
        onChanged={(msg) => {
          setBanner(msg);
          loadAll();
        }}
        onRecordPaymentClick={(id) => {
          setPaymentInvoiceId(id);
          setIsRecordPaymentOpen(true);
        }}
      />
    </PageContainer>
  );
}

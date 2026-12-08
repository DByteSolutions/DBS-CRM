'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  FileText,
  IndianRupee,
  CheckCircle2,
  Hourglass,
  AlertTriangle,
  Clock,
  Upload,
  Download,
  Plus,
  Search,
  SlidersHorizontal,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import { useDismissable } from '@/hooks/useDismissable';
import { exportTabularData } from '@/lib/exportUtils';
import {
  ClientOptionItem,
  FinanceInvoiceItem,
  fetchFinanceClients,
  issueFinanceInvoiceApi,
  voidFinanceInvoiceApi,
} from '@/lib/financeApi';
import {
  InvoiceRowItem,
  InvoiceSummaryResponse,
  downloadInvoicePdf,
  duplicateInvoiceApi,
  fetchInvoicesPaginated,
  fetchInvoicesSummary,
  formatInrExact,
  formatInrWhole,
  getInvoicesExportCsvUrl,
} from '@/lib/invoicesApi';
import {
  CreateInvoiceModal,
  RecordPaymentModal,
} from '@/components/modules/finance/FinanceModals';
import { ImportInvoicesModal } from '@/components/modules/invoices/ImportInvoicesModal';

type InvoiceTabId = 'all' | 'paid' | 'partial' | 'unpaid' | 'overdue' | 'draft';

const STATUS_BADGE: Record<string, string> = {
  Paid: 'bg-[#E5F8F3] text-[#0CA58A]',
  'Partially Paid': 'bg-[#EAF0FF] text-[#4655F5]',
  Overdue: 'bg-[#FFEAF0] text-[#DC526A]',
  'Due Soon': 'bg-[#FFF4E0] text-[#D98218]',
  Unpaid: 'bg-[#F4F6FC] text-[#64718A]',
  Draft: 'bg-[#F4F6FC] text-[#64718A]',
  Void: 'bg-[#FFEAF0] text-[#DC526A]',
};

function formatShortDate(iso: string) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function AdminInvoicesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, effectiveGrants } = useAuth();

  const modules = effectiveGrants?.modules || {};
  const sensitive = effectiveGrants?.sensitiveGrants || [];
  const isSuper = user?.primaryRole === 'SUPER_ADMIN';

  const canView = isSuper || Boolean(modules.invoices?.actions?.includes('view'));
  const canCreate = isSuper || Boolean(modules.invoices?.actions?.includes('create'));
  const canExport = isSuper || Boolean(modules.invoices?.actions?.includes('export'));
  const canIssue = isSuper || sensitive.includes('finance:issue_invoice');
  const canVoid = isSuper || Boolean(modules.invoices?.actions?.includes('manage'));
  const canRecordPayment =
    isSuper || (Boolean(modules.payments?.actions?.includes('create')) && sensitive.includes('finance:record_payment'));
  const canVerifyPayment = isSuper || Boolean(modules.payments?.actions?.includes('approve'));

  const initialTab = (searchParams.get('tab') as InvoiceTabId) || 'all';
  const [activeTab, setActiveTab] = useState<InvoiceTabId>(
    ['all', 'paid', 'partial', 'unpaid', 'overdue', 'draft'].includes(initialTab) ? initialTab : 'all'
  );

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [issueDateFilter, setIssueDateFilter] = useState('');
  const [dueSoonOnly, setDueSoonOnly] = useState(false);
  const [page, setPage] = useState(1);

  // Data
  const [summary, setSummary] = useState<InvoiceSummaryResponse | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRowItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [clients, setClients] = useState<ClientOptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | undefined>(undefined);
  const [showAdvFilters, setShowAdvFilters] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);

  const advRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const closeAdv = useCallback(() => setShowAdvFilters(false), []);
  const closeExport = useCallback(() => setShowExportMenu(false), []);
  useDismissable(showAdvFilters, closeAdv, advRef);
  useDismissable(showExportMenu, closeExport, exportRef);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  const switchTab = (next: InvoiceTabId) => {
    setActiveTab(next);
    setPage(1);
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', next);
    router.replace(`/admin/invoices?${params.toString()}`, { scroll: false });
  };

  const loadAll = useCallback(async () => {
    const handleExportInvoices = async (format: 'csv' | 'excel' | 'pdf') => {
    setShowExportMenu(false);
    try {
      setActionError(null);
      if (format === 'csv') {
        window.location.href = getInvoicesExportCsvUrl(activeTab);
        setBanner('Started authorized Invoices CSV export.');
        return;
      }
      await exportTabularData({
        format,
        filenamePrefix: 'dream-byte-invoices',
        title: 'Invoices & Billing Export',
        headers: [
          'Invoice No.',
          'Client',
          'Project / Opportunity',
          'Invoice Date',
          'Due Date',
          'Invoice Value (INR)',
          'Paid Amount (INR)',
          'Balance Due (INR)',
          'Status',
        ],
        rows: invoices.map((inv) => [
          inv.invoiceNumber,
          inv.clientName,
          inv.projectName,
          inv.issueDate,
          inv.dueDate,
          formatInrExact(inv.grandTotalPaise),
          formatInrExact(inv.paidAmountPaise),
          formatInrExact(inv.balanceDuePaise),
          inv.displayStatus,
        ]),
      });
      setBanner(`Exported invoices (${format.toUpperCase()}).`);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to export invoices.');
    }
  };

  if (!canView) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const [sumRes, listRes, cliRes] = await Promise.all([
        fetchInvoicesSummary(),
        fetchInvoicesPaginated({
          tab: activeTab,
          search: debouncedSearch || undefined,
          clientId: clientFilter || undefined,
          status: statusFilter !== 'All' ? statusFilter : undefined,
          ownerId: ownerFilter || undefined,
          issueDate: issueDateFilter || undefined,
          dueSoonOnly: dueSoonOnly ? 'true' : undefined,
          page,
          limit: 8,
        }),
        fetchFinanceClients().catch(() => [] as ClientOptionItem[]),
      ]);

      setSummary(sumRes);
      setInvoices(listRes.items || []);
      setTotalCount(listRes.pagination?.totalCount ?? listRes.items.length);
      setTotalPages(Math.max(1, listRes.pagination?.totalPages ?? 1));
      setClients(cliRes);
    } catch (err: any) {
      setError(err?.message || 'Unable to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [
    canView,
    activeTab,
    debouncedSearch,
    clientFilter,
    statusFilter,
    ownerFilter,
    issueDateFilter,
    dueSoonOnly,
    page,
  ]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setClientFilter('');
    setStatusFilter('All');
    setOwnerFilter('');
    setIssueDateFilter('');
    setDueSoonOnly(false);
    setPage(1);
  };

  const handleExportInvoices = async (format: 'csv' | 'excel' | 'pdf') => {
    setShowExportMenu(false);
    try {
      setActionError(null);
      if (format === 'csv') {
        window.location.href = getInvoicesExportCsvUrl(activeTab);
        setBanner('Started authorized Invoices CSV export.');
        return;
      }
      await exportTabularData({
        format,
        filenamePrefix: 'dream-byte-invoices',
        title: 'Invoices & Billing Export',
        headers: [
          'Invoice No.',
          'Client',
          'Project / Opportunity',
          'Invoice Date',
          'Due Date',
          'Invoice Value (INR)',
          'Paid Amount (INR)',
          'Balance Due (INR)',
          'Status',
        ],
        rows: invoices.map((inv) => [
          inv.invoiceNumber,
          inv.clientName,
          inv.projectName,
          inv.issueDate,
          inv.dueDate,
          formatInrExact(inv.grandTotalPaise),
          formatInrExact(inv.paidAmountPaise),
          formatInrExact(inv.balanceDuePaise),
          inv.displayStatus,
        ]),
      });
      setBanner(`Exported invoices (${format.toUpperCase()}).`);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to export invoices.');
    }
  };

  if (!canView) {
    return (
      <PageContainer>
        <div className="crm-glass-card rounded-2xl p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-[#DC526A] mx-auto" />
          <h1 className="text-base font-bold text-[#202844]">Invoices Access Restricted</h1>
          <p className="text-xs text-[#64718A]">
            You do not have permission to view Invoices &amp; Billing.
          </p>
        </div>
      </PageContainer>
    );
  }

  const kpis = summary?.kpis || {
    totalInvoices: 0,
    totalInvoicedValuePaise: 0,
    totalPaidPaise: 0,
    outstandingPaise: 0,
    overduePaise: 0,
    dueSoonCount: 0,
  };
  const tabs = summary?.tabs || { all: 0, paid: 0, partial: 0, unpaid: 0, overdue: 0, draft: 0 };

  const owners = Array.from(
    new Map(invoices.map((i) => [i.ownerId, { id: i.ownerId, name: i.ownerName }])).values()
  ).filter((o) => o.id);

  const allSelected = invoices.length > 0 && invoices.every((i) => selectedIds.has(i.id));
  const toggleAll = () => {
    const next = new Set(selectedIds);
    if (allSelected) invoices.forEach((i) => next.delete(i.id));
    else invoices.forEach((i) => next.add(i.id));
    setSelectedIds(next);
  };
  const toggleRow = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const startItem = totalCount === 0 ? 0 : (page - 1) * 8 + 1;
  const endItem = Math.min(page * 8, totalCount);

  return (
    <PageContainer>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold text-[#202844] leading-tight">
              Invoices &amp; Billing
            </h1>
            <p className="text-xs text-[#64718A] mt-0.5">
              Create, manage and track client invoices, payments and outstanding balances.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCreate && (
              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#4655F5]" />
                <span>Import</span>
              </button>
            )}

            {canExport && (
              <div ref={exportRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowExportMenu((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#4655F5]" />
                  <span>Export</span>
                  <ChevronDown className="w-3 h-3 text-[#7C879B]" />
                </button>
                {showExportMenu && (
                  <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 z-40 text-xs">
                    <button
                      type="button"
                      onClick={() => handleExportInvoices('csv')}
                      className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                    >
                      Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportInvoices('excel')}
                      className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                    >
                      Export Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportInvoices('pdf')}
                      className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                    >
                      Export PDF Summary
                    </button>
                  </div>
                )}
              </div>
            )}

            {canCreate && (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Invoice</span>
              </button>
            )}
          </div>
        </div>

        {/* 6 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {[
            {
              label: 'Total Invoices',
              value: String(kpis.totalInvoices),
              sub: 'All active invoices',
              icon: FileText,
              iconCls: 'bg-[#EAF0FF] text-[#4655F5]',
              onClick: () => switchTab('all'),
            },
            {
              label: 'Total Invoiced Value',
              value: formatInrWhole(kpis.totalInvoicedValuePaise),
              sub: 'Issued INR value',
              icon: IndianRupee,
              iconCls: 'bg-[#E5F8F3] text-[#0CA58A]',
              onClick: () => switchTab('all'),
            },
            {
              label: 'Total Paid',
              value: formatInrWhole(kpis.totalPaidPaise),
              sub: 'Verified collections',
              icon: CheckCircle2,
              iconCls: 'bg-[#E5F8F3] text-[#0CA58A]',
              onClick: () => switchTab('paid'),
            },
            {
              label: 'Outstanding',
              value: formatInrWhole(kpis.outstandingPaise),
              sub: 'Remaining balance due',
              icon: Hourglass,
              iconCls: 'bg-[#FFF4E0] text-[#E8A23D]',
              onClick: () => switchTab('unpaid'),
            },
            {
              label: 'Overdue',
              value: formatInrWhole(kpis.overduePaise),
              sub: 'Past due date (IST)',
              icon: AlertTriangle,
              iconCls: 'bg-[#FFEAF0] text-[#DC526A]',
              onClick: () => switchTab('overdue'),
            },
            {
              label: 'Due Soon',
              value: String(kpis.dueSoonCount),
              sub: 'Next 7 days',
              icon: Clock,
              iconCls: 'bg-[#F2EDFF] text-[#8556F6]',
              onClick: () => {
                setDueSoonOnly((p) => !p);
                setPage(1);
              },
            },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.label}
                type="button"
                onClick={c.onClick}
                className="crm-glass-card rounded-2xl p-3.5 text-left hover:border-[#D9DEF0] transition-colors space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${c.iconCls}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-medium text-[#64718A] truncate">{c.label}</span>
                </div>
                <div className="text-lg font-bold text-[#202844]">{c.value}</div>
                <div className="text-[10px] text-[#7C879B] truncate">{c.sub}</div>
              </button>
            );
          })}
        </div>

        {/* 6 Status Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'all' as const, label: `All Invoices (${tabs.all})` },
            { id: 'paid' as const, label: `Paid (${tabs.paid})` },
            { id: 'partial' as const, label: `Partially Paid (${tabs.partial})` },
            { id: 'unpaid' as const, label: `Unpaid (${tabs.unpaid})` },
            { id: 'overdue' as const, label: `Overdue (${tabs.overdue})` },
            { id: 'draft' as const, label: `Draft (${tabs.draft})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#2F6BFF] text-white shadow-sm'
                  : 'bg-white border border-[#E6E9F5] text-[#64718A] hover:text-[#202844]'
              }`}
            >
              {t.label}
            </button>
          ))}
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

        {/* Main Invoices Table Card */}
        <div className="crm-glass-card rounded-2xl overflow-visible">
          {/* Search & Filters */}
          <div className="p-3.5 border-b border-[#E6E9F5] flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by invoice no., client or project..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-xs text-[#202844]"
              />
            </div>

            <select
              value={clientFilter}
              onChange={(e) => {
                setClientFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs text-[#202844]"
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
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs text-[#202844]"
            >
              <option value="All">All Status</option>
              <option value="Paid">Paid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Overdue">Overdue</option>
              <option value="Due Soon">Due Soon</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Draft">Draft</option>
            </select>

            <select
              value={ownerFilter}
              onChange={(e) => {
                setOwnerFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs text-[#202844]"
            >
              <option value="">All Owners</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={issueDateFilter}
              onChange={(e) => {
                setIssueDateFilter(e.target.value);
                setPage(1);
              }}
              title="Invoice Date"
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs text-[#202844]"
            />

            <div ref={advRef} className="relative">
              <button
                type="button"
                onClick={() => setShowAdvFilters((p) => !p)}
                className="p-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                title="Advanced Filters"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
              {showAdvFilters && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-xl shadow-xl border border-[#E6E9F5] p-3 z-40 text-xs space-y-2.5">
                  <label className="flex items-center gap-2 cursor-pointer text-[#202844]">
                    <input
                      type="checkbox"
                      checked={dueSoonOnly}
                      onChange={(e) => {
                        setDueSoonOnly(e.target.checked);
                        setPage(1);
                      }}
                    />
                    <span>Due within next 7 days</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      resetFilters();
                      setShowAdvFilters(false);
                    }}
                    className="w-full py-1.5 rounded-lg bg-[#F4F6FC] text-[#4655F5] font-semibold cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 11-column Invoices Table */}
          {loading && invoices.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#64718A]">Loading invoices...</div>
          ) : invoices.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-xs font-semibold text-[#202844]">No invoices found</p>
              <p className="text-[11px] text-[#64718A]">
                Create an invoice or clear your active filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                    <th className="py-3 pl-4 pr-2 w-8">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        className="rounded border-[#D9DEF0] cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3">INVOICE NO.</th>
                    <th className="py-3 px-3">CLIENT</th>
                    <th className="py-3 px-3">PROJECT / OPPORTUNITY</th>
                    <th className="py-3 px-3">INVOICE DATE</th>
                    <th className="py-3 px-3">DUE DATE</th>
                    <th className="py-3 px-3 text-right">INVOICE VALUE (INR)</th>
                    <th className="py-3 px-3 text-right">PAID AMOUNT (INR)</th>
                    <th className="py-3 px-3 text-right">BALANCE DUE (INR)</th>
                    <th className="py-3 px-3">STATUS</th>
                    <th className="py-3 pr-4 pl-2 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1FA]">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#F7F8FF]">
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(inv.id)}
                          onChange={() => toggleRow(inv.id)}
                          className="rounded border-[#D9DEF0] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3 font-semibold whitespace-nowrap">
                        <Link href={`/admin/invoices/${inv.id}`} className="text-[#4655F5] hover:underline">
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="py-3 px-3 font-medium text-[#202844]">
                        <Link href={`/clients/${inv.clientId}`} className="hover:text-[#4655F5]">
                          {inv.clientName}
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-[#64718A]">{inv.projectName}</td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#64718A]">
                        {formatShortDate(inv.issueDate)}
                      </td>
                      <td
                        className={`py-3 px-3 whitespace-nowrap ${
                          inv.isOverdue ? 'text-[#DC526A] font-semibold' : 'text-[#64718A]'
                        }`}
                      >
                        {formatShortDate(inv.dueDate)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-[#202844] whitespace-nowrap">
                        {formatInrExact(inv.grandTotalPaise)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[#0CA58A] whitespace-nowrap">
                        {formatInrExact(inv.paidAmountPaise)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-[#202844] whitespace-nowrap">
                        {formatInrExact(inv.balanceDuePaise)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            STATUS_BADGE[inv.displayStatus] || 'bg-slate-100 text-[#64718A]'
                          }`}
                        >
                          {inv.displayStatus}
                        </span>
                      </td>
                      <td className="py-3 pr-4 pl-2 text-right relative">
                        <div
                          className="relative inline-block"
                        >
                          <button
                            data-action-dropdown-trigger
                            aria-expanded={openRowMenuId === inv.id}
                            aria-label="More actions"
                            type="button"
                            onClick={() => setOpenRowMenuId((p) => (p === inv.id ? null : inv.id))}
                            className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#EAF0FF] cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {openRowMenuId === inv.id && (
                            <ActionDropdownPanel
                              onDismiss={() => setOpenRowMenuId(null)}
                              className="w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 text-left text-xs"
                            >
                              <Link
                                href={`/admin/invoices/${inv.id}`}
                                onClick={() => setOpenRowMenuId(null)}
                                className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium"
                              >
                                View Invoice
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  downloadInvoicePdf(inv);
                                }}
                                className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#4655F5] font-medium cursor-pointer"
                              >
                                Download PDF
                              </button>
                              {canIssue && inv.status === 'Draft' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setOpenRowMenuId(null);
                                    try {
                                      await issueFinanceInvoiceApi(inv.id);
                                      setBanner(`Issued invoice ${inv.invoiceNumber}.`);
                                      loadAll();
                                    } catch (err: any) {
                                      setActionError(err?.message || 'Unable to issue invoice.');
                                    }
                                  }}
                                  className="w-full text-left px-3.5 py-1.5 hover:bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer"
                                >
                                  Issue Invoice
                                </button>
                              )}
                              {canRecordPayment &&
                                inv.status === 'Issued' &&
                                inv.balanceDuePaise > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenRowMenuId(null);
                                      setPaymentInvoiceId(inv.id);
                                      setIsRecordPaymentOpen(true);
                                    }}
                                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#E5F8F3] text-[#0CA58A] font-semibold cursor-pointer"
                                  >
                                    Record Payment
                                  </button>
                                )}
                              {canCreate && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setOpenRowMenuId(null);
                                    try {
                                      await duplicateInvoiceApi(inv.id);
                                      setBanner(`Duplicated ${inv.invoiceNumber}.`);
                                      loadAll();
                                    } catch (err: any) {
                                      setActionError(err?.message || 'Duplicate failed.');
                                    }
                                  }}
                                  className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                                >
                                  Duplicate Invoice
                                </button>
                              )}
                              {canVoid &&
                                inv.status !== 'Void' &&
                                inv.paidAmountPaise === 0 && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setOpenRowMenuId(null);
                                      const reason = window.prompt('Enter void reason:');
                                      if (!reason || reason.trim().length < 3) return;
                                      try {
                                        await voidFinanceInvoiceApi(inv.id, reason.trim());
                                        setBanner(`Voided invoice ${inv.invoiceNumber}.`);
                                        loadAll();
                                      } catch (err: any) {
                                        setActionError(err?.message || 'Void failed.');
                                      }
                                    }}
                                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#FFEAF0] text-[#DC526A] cursor-pointer"
                                  >
                                    Void Invoice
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

          {/* Bottom Pagination */}
          <div className="px-4 py-3 border-t border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#64718A] font-medium">
              Showing {startItem}–{endItem} of {totalCount} invoices
            </span>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                const startPage = Math.max(1, Math.min(page - 2, totalPages - Math.min(totalPages, 5) + 1));
                const pNum = startPage + i;
                return (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setPage(pNum)}
                    className={`w-7 h-7 rounded-lg font-semibold cursor-pointer ${
                      page === pNum
                        ? 'bg-[#2F6BFF] text-white'
                        : 'bg-white border border-[#E6E9F5] text-[#64718A] hover:bg-[#F7F8FF]'
                    }`}
                  >
                    {pNum}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CreateInvoiceModal
        open={isCreateOpen}
        clients={clients}
        canIssue={canIssue}
        onClose={() => setIsCreateOpen(false)}
        onSaved={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />

      <ImportInvoicesModal
        open={isImportOpen}
        clients={clients}
        onClose={() => setIsImportOpen(false)}
        onImported={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />

      <RecordPaymentModal
        open={isRecordPaymentOpen}
        invoices={invoices as unknown as FinanceInvoiceItem[]}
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
    </PageContainer>
  );
}

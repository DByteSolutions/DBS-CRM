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
  XCircle,
  Calendar,
  Download,
  Upload,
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
import { ClientOptionItem, fetchFinanceClients } from '@/lib/financeApi';
import { apiRequest } from '@/lib/apiClient';
import {
  QuotationRowItem,
  QuotationSummaryResponse,
  acceptQuotationApi,
  convertQuotationApi,
  duplicateQuotationApi,
  fetchQuotationsPaginated,
  fetchQuotationsSummary,
  formatInrExact,
  formatInrWhole,
  getQuotationsExportCsvUrl,
  rejectQuotationApi,
  submitQuotationApi,
} from '@/lib/quotationsApi';
import {
  CreateQuotationFullModal,
  ImportQuotationsModal,
  downloadQuotationPdf,
} from '@/components/modules/quotations/QuotationModals';

type QuoteTabId = 'all' | 'pending' | 'accepted' | 'rejected' | 'expired';

const STATUS_BADGE: Record<string, string> = {
  Accepted: 'bg-[#E5F8F3] text-[#0CA58A]',
  Approved: 'bg-[#E5F8F3] text-[#0CA58A]',
  'Pending Approval': 'bg-[#FFF4E0] text-[#D98218]',
  Pending: 'bg-[#FFF4E0] text-[#D98218]',
  Rejected: 'bg-[#FFEAF0] text-[#DC526A]',
  Expired: 'bg-[#F2EDFF] text-[#8556F6]',
  Draft: 'bg-[#F4F6FC] text-[#64718A]',
};

const AVATAR_TONES = [
  'bg-[#EAF0FF] text-[#4655F5]',
  'bg-[#E5F8F3] text-[#0CA58A]',
  'bg-[#F2EDFF] text-[#8556F6]',
  'bg-[#FFF4E0] text-[#D98218]',
];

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

export default function AdminQuotationsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, effectiveGrants } = useAuth();

  const modules = effectiveGrants?.modules || {};
  const isSuper = user?.primaryRole === 'SUPER_ADMIN';
  const canView = isSuper || Boolean(modules.quotations?.actions?.includes('view'));
  const canCreate = isSuper || Boolean(modules.quotations?.actions?.includes('create'));
  const canEdit = isSuper || Boolean(modules.quotations?.actions?.includes('edit'));
  const canApprove = isSuper || Boolean(modules.quotations?.actions?.includes('approve'));
  const canExport = isSuper || Boolean(modules.quotations?.actions?.includes('export'));
  const canCreateInvoice = isSuper || Boolean(modules.invoices?.actions?.includes('create'));

  const initialTab = (searchParams.get('tab') as QuoteTabId) || 'all';
  const [activeTab, setActiveTab] = useState<QuoteTabId>(
    ['all', 'pending', 'accepted', 'rejected', 'expired'].includes(initialTab) ? initialTab : 'all'
  );

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [issueDateFilter, setIssueDateFilter] = useState('');
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [page, setPage] = useState(1);

  // Data
  const [summary, setSummary] = useState<QuotationSummaryResponse | null>(null);
  const [quotations, setQuotations] = useState<QuotationRowItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [clients, setClients] = useState<ClientOptionItem[]>([]);
  const [deals, setDeals] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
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

  const switchTab = (next: QuoteTabId) => {
    setActiveTab(next);
    setPage(1);
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', next);
    router.replace(`/admin/quotations?${params.toString()}`, { scroll: false });
  };

  const loadAll = useCallback(async () => {
    const handleExportQuotations = async (format: 'csv' | 'excel' | 'pdf') => {
    setShowExportMenu(false);
    try {
      setActionError(null);
      if (format === 'csv') {
        window.location.href = getQuotationsExportCsvUrl(activeTab);
        setBanner('Started authorized Quotations CSV export.');
        return;
      }
      await exportTabularData({
        format,
        filenamePrefix: 'dream-byte-quotations',
        title: 'Client Quotations Export',
        headers: ['Quotation No.', 'Client', 'Opportunity', 'Issue Date', 'Valid Till', 'Value (INR)', 'Status', 'Owner'],
        rows: quotations.map((q) => [
          q.quoteNumber,
          q.clientName,
          q.opportunityName,
          q.issueDate,
          q.validUntil,
          formatInrExact(q.grandTotalPaise),
          q.effectiveStatus,
          q.ownerName,
        ]),
      });
      setBanner(`Exported quotations (${format.toUpperCase()}).`);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to export quotations.');
    }
  };

  if (!canView) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const [sumRes, listRes, cliRes, dealRes] = await Promise.all([
        fetchQuotationsSummary(),
        fetchQuotationsPaginated({
          tab: activeTab,
          search: debouncedSearch || undefined,
          clientId: clientFilter || undefined,
          status: statusFilter !== 'All' ? statusFilter : undefined,
          ownerId: ownerFilter || undefined,
          issueDate: issueDateFilter || undefined,
          expiringSoon: expiringOnly ? 'true' : undefined,
          page,
          limit: 8,
        }),
        fetchFinanceClients().catch(() => [] as ClientOptionItem[]),
        apiRequest<{ deals?: any[]; items?: any[] }>('/deals?limit=50', { method: 'GET' }).catch(
          () => ({ items: [] })
        ),
      ]);

      setSummary(sumRes);
      setQuotations(listRes.items || []);
      setTotalCount(listRes.pagination?.totalCount ?? listRes.items.length);
      setTotalPages(Math.max(1, listRes.pagination?.totalPages ?? 1));
      setClients(cliRes);
      const rawDeals = (dealRes as any).deals || (dealRes as any).items || [];
      setDeals(rawDeals.map((d: any) => ({ id: String(d.id || d._id), title: d.title || 'Deal' })));
    } catch (err: any) {
      setError(err?.message || 'Unable to load quotations.');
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
    expiringOnly,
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
    setExpiringOnly(false);
    setPage(1);
  };

  const handleExportQuotations = async (format: 'csv' | 'excel' | 'pdf') => {
    setShowExportMenu(false);
    try {
      setActionError(null);
      if (format === 'csv') {
        window.location.href = getQuotationsExportCsvUrl(activeTab);
        setBanner('Started authorized Quotations CSV export.');
        return;
      }
      await exportTabularData({
        format,
        filenamePrefix: 'dream-byte-quotations',
        title: 'Client Quotations Export',
        headers: ['Quotation No.', 'Client', 'Opportunity', 'Issue Date', 'Valid Till', 'Value (INR)', 'Status', 'Owner'],
        rows: quotations.map((q) => [
          q.quoteNumber,
          q.clientName,
          q.opportunityName,
          q.issueDate,
          q.validUntil,
          formatInrExact(q.grandTotalPaise),
          q.effectiveStatus,
          q.ownerName,
        ]),
      });
      setBanner(`Exported quotations (${format.toUpperCase()}).`);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to export quotations.');
    }
  };

  if (!canView) {
    return (
      <PageContainer>
        <div className="crm-glass-card rounded-2xl p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-[#DC526A] mx-auto" />
          <h1 className="text-base font-bold text-[#202844]">Quotations Access Restricted</h1>
          <p className="text-xs text-[#64718A]">
            You do not have permission to view client quotations.
          </p>
        </div>
      </PageContainer>
    );
  }

  const kpis = summary?.kpis || {
    totalQuotations: 0,
    totalValuePaise: 0,
    acceptedCount: 0,
    acceptedValuePaise: 0,
    acceptedPct: 0,
    pendingCount: 0,
    pendingValuePaise: 0,
    pendingPct: 0,
    rejectedCount: 0,
    rejectedValuePaise: 0,
    rejectedPct: 0,
    expiringSoonCount: 0,
  };
  const tabs = summary?.tabs || { all: 0, pending: 0, accepted: 0, rejected: 0, expired: 0 };

  const owners = Array.from(
    new Map(quotations.map((q) => [q.ownerId, { id: q.ownerId, name: q.ownerName }])).values()
  ).filter((o) => o.id);

  const allSelected = quotations.length > 0 && quotations.every((q) => selectedIds.has(q.id));
  const toggleAll = () => {
    const next = new Set(selectedIds);
    if (allSelected) quotations.forEach((q) => next.delete(q.id));
    else quotations.forEach((q) => next.add(q.id));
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
            <h1 className="text-[22px] font-bold text-[#202844] leading-tight">Quotations</h1>
            <p className="text-xs text-[#64718A] mt-0.5">
              Create, manage and track client quotations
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
                      onClick={() => handleExportQuotations('csv')}
                      className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                    >
                      Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportQuotations('excel')}
                      className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                    >
                      Export Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportQuotations('pdf')}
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
                <span>Create Quotation</span>
              </button>
            )}
          </div>
        </div>

        {/* 6 KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {[
            {
              label: 'Total Quotations',
              value: String(kpis.totalQuotations),
              sub: 'Authorized scope',
              icon: FileText,
              iconCls: 'bg-[#EAF0FF] text-[#4655F5]',
              onClick: () => switchTab('all'),
            },
            {
              label: 'Total Quotation Value',
              value: formatInrWhole(kpis.totalValuePaise),
              sub: 'Quoted INR total',
              icon: IndianRupee,
              iconCls: 'bg-[#E5F8F3] text-[#0CA58A]',
              onClick: () => switchTab('all'),
            },
            {
              label: 'Accepted',
              value: String(kpis.acceptedCount),
              sub: `${formatInrWhole(kpis.acceptedValuePaise)} (${kpis.acceptedPct}%)`,
              icon: CheckCircle2,
              iconCls: 'bg-[#E5F8F3] text-[#0CA58A]',
              onClick: () => switchTab('accepted'),
            },
            {
              label: 'Pending',
              value: String(kpis.pendingCount),
              sub: `${formatInrWhole(kpis.pendingValuePaise)} (${kpis.pendingPct}%)`,
              icon: Hourglass,
              iconCls: 'bg-[#FFF4E0] text-[#E8A23D]',
              onClick: () => switchTab('pending'),
            },
            {
              label: 'Rejected',
              value: String(kpis.rejectedCount),
              sub: `${formatInrWhole(kpis.rejectedValuePaise)} (${kpis.rejectedPct}%)`,
              icon: XCircle,
              iconCls: 'bg-[#FFEAF0] text-[#DC526A]',
              onClick: () => switchTab('rejected'),
            },
            {
              label: 'Expiring Soon',
              value: String(kpis.expiringSoonCount),
              sub: 'Next 7 days',
              icon: Calendar,
              iconCls: 'bg-[#F2EDFF] text-[#8556F6]',
              onClick: () => {
                setExpiringOnly((p) => !p);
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

        {/* Status Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'all' as const, label: `All Quotations (${tabs.all})` },
            { id: 'pending' as const, label: `Pending (${tabs.pending})` },
            { id: 'accepted' as const, label: `Accepted (${tabs.accepted})` },
            { id: 'rejected' as const, label: `Rejected (${tabs.rejected})` },
            { id: 'expired' as const, label: `Expired (${tabs.expired})` },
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

        {/* Table Card */}
        <div className="crm-glass-card rounded-2xl overflow-visible">
          {/* Filter Bar */}
          <div className="p-3.5 border-b border-[#E6E9F5] flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by quotation no., client or opportunity..."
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
              <option value="Draft">Draft</option>
              <option value="Pending Approval">Pending</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
              <option value="Expired">Expired</option>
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
              title="Issue Date"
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
                      checked={expiringOnly}
                      onChange={(e) => {
                        setExpiringOnly(e.target.checked);
                        setPage(1);
                      }}
                    />
                    <span>Expiring within 7 days</span>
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

          {/* Quotations Table */}
          {loading && quotations.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#64718A]">Loading quotations...</div>
          ) : quotations.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-xs font-semibold text-[#202844]">No quotations found</p>
              <p className="text-[11px] text-[#64718A]">
                Create a quotation or clear your active filters.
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
                    <th className="py-3 px-3">QUOTATION NO.</th>
                    <th className="py-3 px-3">CLIENT</th>
                    <th className="py-3 px-3">OPPORTUNITY</th>
                    <th className="py-3 px-3">ISSUE DATE</th>
                    <th className="py-3 px-3">VALID TILL</th>
                    <th className="py-3 px-3 text-right">VALUE (INR)</th>
                    <th className="py-3 px-3">STATUS</th>
                    <th className="py-3 px-3">OWNER</th>
                    <th className="py-3 pr-4 pl-2 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1FA]">
                  {quotations.map((q, idx) => (
                    <tr key={q.id} className="hover:bg-[#F7F8FF]">
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(q.id)}
                          onChange={() => toggleRow(q.id)}
                          className="rounded border-[#D9DEF0] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3 font-semibold whitespace-nowrap">
                        <Link
                          href={`/admin/quotations/${q.id}`}
                          className="text-[#4655F5] hover:underline"
                        >
                          {q.quoteNumber}
                        </Link>
                      </td>
                      <td className="py-3 px-3 font-medium text-[#202844]">
                        <Link href={`/clients/${q.clientId}`} className="hover:text-[#4655F5]">
                          {q.clientName}
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-[#64718A]">{q.opportunityName}</td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#64718A]">
                        {formatShortDate(q.issueDate)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#64718A]">
                        {formatShortDate(q.validUntil)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-[#202844] whitespace-nowrap">
                        {formatInrExact(q.grandTotalPaise)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            STATUS_BADGE[q.effectiveStatus] || 'bg-slate-100 text-[#64718A]'
                          }`}
                        >
                          {q.effectiveStatus === 'Pending Approval' ? 'Pending' : q.effectiveStatus}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          title={q.ownerName}
                          className={`w-7 h-7 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${
                            AVATAR_TONES[idx % AVATAR_TONES.length]
                          }`}
                        >
                          {q.ownerInitials}
                        </span>
                      </td>
                      <td className="py-3 pr-4 pl-2 text-right relative">
                        <div
                          className="relative inline-block"
                        >
                          <button
                            data-action-dropdown-trigger
                            aria-expanded={openRowMenuId === q.id}
                            aria-label="More actions"
                            type="button"
                            onClick={() => setOpenRowMenuId((p) => (p === q.id ? null : q.id))}
                            className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#EAF0FF] cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {openRowMenuId === q.id && (
                            <ActionDropdownPanel
                              onDismiss={() => setOpenRowMenuId(null)}
                              className="w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 text-left text-xs"
                            >
                              <Link
                                href={`/admin/quotations/${q.id}`}
                                onClick={() => setOpenRowMenuId(null)}
                                className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium"
                              >
                                View Quotation
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  downloadQuotationPdf(q);
                                }}
                                className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#4655F5] font-medium cursor-pointer"
                              >
                                Download PDF
                              </button>
                              {canCreate && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setOpenRowMenuId(null);
                                    try {
                                      await duplicateQuotationApi(q.id);
                                      setBanner(`Duplicated ${q.quoteNumber}.`);
                                      loadAll();
                                    } catch (err: any) {
                                      setActionError(err?.message || 'Unable to duplicate.');
                                    }
                                  }}
                                  className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                                >
                                  Duplicate Quotation
                                </button>
                              )}
                              {canEdit && q.status === 'Draft' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setOpenRowMenuId(null);
                                    try {
                                      await submitQuotationApi(q.id);
                                      setBanner(`Submitted ${q.quoteNumber} for approval.`);
                                      loadAll();
                                    } catch (err: any) {
                                      setActionError(err?.message || 'Submit failed.');
                                    }
                                  }}
                                  className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                                >
                                  Submit Quotation
                                </button>
                              )}
                              {canApprove && ['Draft', 'Pending Approval'].includes(q.effectiveStatus) && (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setOpenRowMenuId(null);
                                      try {
                                        await acceptQuotationApi(q.id);
                                        setBanner(`Accepted quotation ${q.quoteNumber}.`);
                                        loadAll();
                                      } catch (err: any) {
                                        setActionError(err?.message || 'Accept failed.');
                                      }
                                    }}
                                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#E5F8F3] text-[#0CA58A] font-semibold cursor-pointer"
                                  >
                                    Mark as Accepted
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setOpenRowMenuId(null);
                                      const reason = window.prompt('Rejection reason (optional):') || undefined;
                                      try {
                                        await rejectQuotationApi(q.id, reason);
                                        setBanner(`Rejected quotation ${q.quoteNumber}.`);
                                        loadAll();
                                      } catch (err: any) {
                                        setActionError(err?.message || 'Reject failed.');
                                      }
                                    }}
                                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#FFEAF0] text-[#DC526A] cursor-pointer"
                                  >
                                    Mark as Rejected
                                  </button>
                                </>
                              )}
                              {canCreateInvoice &&
                                ['Accepted', 'Approved'].includes(q.effectiveStatus) &&
                                !q.convertedInvoiceId && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setOpenRowMenuId(null);
                                      try {
                                        await convertQuotationApi(q.id);
                                        setBanner(`Converted ${q.quoteNumber} to Draft Invoice.`);
                                        loadAll();
                                      } catch (err: any) {
                                        setActionError(err?.message || 'Conversion failed.');
                                      }
                                    }}
                                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer"
                                  >
                                    Convert to Invoice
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
              Showing {startItem}–{endItem} of {totalCount} quotations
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
      <CreateQuotationFullModal
        open={isCreateOpen}
        clients={clients}
        deals={deals}
        onClose={() => setIsCreateOpen(false)}
        onSaved={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />

      <ImportQuotationsModal
        open={isImportOpen}
        clients={clients}
        onClose={() => setIsImportOpen(false)}
        onImported={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />
    </PageContainer>
  );
}

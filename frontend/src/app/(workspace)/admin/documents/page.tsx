'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  FileText,
  Layers,
  Download,
  Plus,
  CheckCircle2,
  Clock,
  Calendar,
  XCircle,
  Search,
  Filter,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUpDown,
  Upload,
  FolderOpen,
  Lock,
  Activity,
  ListChecks,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import { useDismissable } from '@/hooks/useDismissable';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import {
  CanonicalEmployeeOption,
  DocumentActivityItem,
  DocumentTypeItem,
  DocumentsSummaryResponse,
  EmployeeDocumentItem,
  archiveEmployeeDocumentApi,
  bulkDocumentsActionApi,
  fetchCanonicalEmployeeOptions,
  fetchDocumentActivities,
  fetchDocumentTypes,
  fetchDocumentsSummary,
  fetchEmployeeDocuments,
  getDocumentExportCsvUrl,
  getDocumentFileUrl,
} from '@/lib/employeeDocumentsApi';
import {
  DocumentReviewModal,
  DocumentTypesModal,
  UploadDocumentModal,
} from '@/components/modules/documents/DocumentVaultModals';

type TabId = 'all' | 'pending' | 'expiring' | 'activity';

const AVATAR_TONES = [
  'bg-[#EAF0FF] text-[#4655F5]',
  'bg-[#F2EDFF] text-[#8556F6]',
  'bg-[#E5F8F3] text-[#0CA58A]',
  'bg-[#FFEAF0] text-[#DC526A]',
  'bg-[#FFF4E0] text-[#D98218]',
];

const CATEGORY_PILL: Record<string, string> = {
  'Employment Agreement': 'bg-[#EAF0FF] text-[#4655F5]',
  'Offer Letter': 'bg-[#E5F8F3] text-[#0CA58A]',
  'Experience Certificate': 'bg-[#F2EDFF] text-[#8556F6]',
  'Identity Verification Record': 'bg-[#FFF4E0] text-[#D98218]',
  'Non-Disclosure Agreement': 'bg-[#E0F2FE] text-[#0284C7]',
  'Education Verification Record': 'bg-[#FCE7F3] text-[#BE185D]',
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function getFileBadge(mimeType: string, fileName: string) {
  const lower = (fileName || '').toLowerCase();
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    return { label: 'PDF', cls: 'bg-[#FFEAF0] text-[#DC526A] border-[#FCD5DF]' };
  }
  if (lower.endsWith('.doc') || lower.endsWith('.docx') || mimeType.includes('word')) {
    return { label: 'DOC', cls: 'bg-[#EAF0FF] text-[#4655F5] border-[#D5E0FF]' };
  }
  return { label: 'IMG', cls: 'bg-[#E5F8F3] text-[#0CA58A] border-[#C9F0E3]' };
}

function formatKolkataDateTime(iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }),
    time: d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }),
  };
}

function formatIsoDateLabel(isoDate: string | null) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function AdminDocumentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { effectiveGrants } = useAuth();

  const docGrant = effectiveGrants?.modules?.hr_documents;
  const canView = Boolean(docGrant?.actions?.includes('view'));
  const canCreate = Boolean(docGrant?.actions?.includes('create'));
  const canEdit = Boolean(docGrant?.actions?.includes('edit'));
  const canDelete = Boolean(docGrant?.actions?.includes('delete'));
  const canManageTypes = Boolean(docGrant?.actions?.includes('manage'));
  const canReview =
    Boolean(docGrant?.actions?.includes('approve')) &&
    Boolean(effectiveGrants?.sensitiveGrants?.includes('hr:review_documents'));

  const initialTab = (searchParams.get('tab') as TabId) || 'all';
  const [activeTab, setActiveTab] = useState<TabId>(
    ['all', 'pending', 'expiring', 'activity'].includes(initialTab) ? initialTab : 'all'
  );

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expiryFilter, setExpiryFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [confidentialityFilter, setConfidentialityFilter] = useState('');
  const [expiryWindow, setExpiryWindow] = useState<'expiring_7' | 'expiring_30' | 'expiring_60' | 'expired'>('expiring_30');
  const [activityActionFilter, setActivityActionFilter] = useState('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Data
  const [summary, setSummary] = useState<DocumentsSummaryResponse | null>(null);
  const [documents, setDocuments] = useState<EmployeeDocumentItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [documentTypes, setDocumentTypes] = useState<DocumentTypeItem[]>([]);
  const [employees, setEmployees] = useState<CanonicalEmployeeOption[]>([]);
  const [activities, setActivities] = useState<DocumentActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [replaceTargetDoc, setReplaceTargetDoc] = useState<EmployeeDocumentItem | null>(null);
  const [reviewDoc, setReviewDoc] = useState<EmployeeDocumentItem | null>(null);
  const [isTypesOpen, setIsTypesOpen] = useState(false);

  // Popovers
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [showBulkMenu, setShowBulkMenu] = useState(false);
  const [showBulkCatMenu, setShowBulkCatMenu] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);

  const exportRef = useRef<HTMLDivElement>(null);
  const moreFiltersRef = useRef<HTMLDivElement>(null);
  const bulkRef = useRef<HTMLDivElement>(null);
  const bulkCatRef = useRef<HTMLDivElement>(null);

  const closeExport = useCallback(() => setShowExportMenu(false), []);
  const closeMore = useCallback(() => setShowMoreFilters(false), []);
  const closeBulk = useCallback(() => setShowBulkMenu(false), []);
  const closeBulkCat = useCallback(() => setShowBulkCatMenu(false), []);

  useDismissable(showExportMenu, closeExport, exportRef);
  useDismissable(showMoreFilters, closeMore, moreFiltersRef);
  useDismissable(showBulkMenu, closeBulk, bulkRef);
  useDismissable(showBulkCatMenu, closeBulkCat, bulkCatRef);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  const switchTab = (next: TabId) => {
    setActiveTab(next);
    setPage(1);
    setSelectedIds(new Set());
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', next);
    router.replace(`/admin/documents?${params.toString()}`, { scroll: false });
  };

  const loadAll = useCallback(async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);

      const effectiveStatus =
        activeTab === 'pending' ? 'Pending Review' : statusFilter || undefined;
      const effectiveExpiry =
        activeTab === 'expiring' ? expiryWindow : expiryFilter || undefined;

      const [sumRes, docsRes, typesRes, empsRes, actRes] = await Promise.all([
        fetchDocumentsSummary(),
        fetchEmployeeDocuments({
          search: debouncedSearch || undefined,
          employeeId: employeeFilter || undefined,
          category: categoryFilter || undefined,
          verificationStatus: effectiveStatus,
          expiryState: effectiveExpiry,
          department: departmentFilter || undefined,
          confidentialityLevel: confidentialityFilter || undefined,
          sortBy: 'createdAt',
          sortDirection,
          page,
          limit,
        }),
        fetchDocumentTypes(),
        fetchCanonicalEmployeeOptions().catch(() => [] as CanonicalEmployeeOption[]),
        fetchDocumentActivities({
          actionType: activityActionFilter || undefined,
          page: activeTab === 'activity' ? page : 1,
          limit: 20,
        }),
      ]);

      setSummary(sumRes);
      setDocuments(docsRes.items || []);
      setTotalCount(docsRes.pagination?.totalCount ?? docsRes.items.length);
      setTotalPages(Math.max(1, docsRes.pagination?.totalPages ?? 1));
      setDocumentTypes(typesRes.types || []);
      setEmployees(empsRes);
      setActivities(actRes.items || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Employee Documents Vault.');
    } finally {
      setLoading(false);
    }
  }, [
    canView,
    activeTab,
    debouncedSearch,
    employeeFilter,
    categoryFilter,
    statusFilter,
    expiryFilter,
    expiryWindow,
    departmentFilter,
    confidentialityFilter,
    activityActionFilter,
    sortDirection,
    page,
    limit,
  ]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setEmployeeFilter('');
    setCategoryFilter('');
    setStatusFilter('');
    setExpiryFilter('');
    setDepartmentFilter('');
    setConfidentialityFilter('');
    setPage(1);
  };

  const handleExport = async (format: ExportFormat | 'backend-csv') => {
    setShowExportMenu(false);
    try {
      setActionError(null);
      if (format === 'backend-csv') {
        window.location.href = getDocumentExportCsvUrl();
        setBanner('Started authorized CSV metadata export.');
        return;
      }
      const chosen =
        selectedIds.size > 0 ? documents.filter((d) => selectedIds.has(d.id)) : documents;
      await exportTabularData({
        format,
        filenamePrefix: 'dream-byte-employee-documents',
        title: 'Employee Documents Vault Export',
        headers: [
          'Document Code',
          'Document Title',
          'Employee Name',
          'Employee Code',
          'Category',
          'Uploaded (IST)',
          'Expiry Date',
          'Verification Status',
        ],
        rows: chosen.map((d) => [
          d.documentCode,
          d.fileName || d.title,
          d.employeeName,
          d.employeeCode,
          d.category,
          formatKolkataDateTime(d.createdAt).date,
          d.expiryDate || 'No Expiry',
          d.verificationStatus,
        ]),
      });
      setBanner(`Exported ${chosen.length} document metadata row(s) to ${format.toUpperCase()}.`);
    } catch (err: any) {
      setActionError(err?.message || 'Export failed.');
    }
  };

  const handleBulkAction = async (
    action: 'verify' | 'change_category' | 'archive',
    category?: string
  ) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setShowBulkMenu(false);
    setShowBulkCatMenu(false);
    try {
      setActionError(null);
      const res = await bulkDocumentsActionApi({ documentIds: ids, action, category });
      setBanner(
        `Bulk ${action.replace('_', ' ')}: ${res.succeeded} succeeded, ${res.failed} failed.`
      );
      setSelectedIds(new Set());
      await loadAll();
    } catch (err: any) {
      setActionError(err?.message || 'Bulk operation failed.');
    }
  };

  const allPageSelected =
    documents.length > 0 && documents.every((d) => selectedIds.has(d.id));

  const toggleAllPage = () => {
    const next = new Set(selectedIds);
    if (allPageSelected) documents.forEach((d) => next.delete(d.id));
    else documents.forEach((d) => next.add(d.id));
    setSelectedIds(next);
  };

  const toggleRow = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  if (!canView) {
    return (
      <PageContainer>
        <div className="crm-glass-card rounded-2xl p-8 text-center space-y-2">
          <Lock className="w-8 h-8 text-[#DC526A] mx-auto" />
          <h1 className="text-base font-bold text-[#202844]">Restricted HR Access</h1>
          <p className="text-xs text-[#64718A]">
            You do not have permission to view the Employee Documents Vault.
          </p>
        </div>
      </PageContainer>
    );
  }

  const kpis = summary?.kpis || {
    totalDocuments: 0,
    verified: 0,
    pendingReview: 0,
    expiringSoon: 0,
    rejected: 0,
  };

  const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, totalCount);
  const departments = Array.from(new Set(employees.map((e) => e.department).filter(Boolean)));

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-[#4655F5] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[20px] font-bold text-[#202844] leading-tight">
                Employee Documents Vault
              </h1>
              <p className="text-xs text-[#64718A] mt-0.5">
                Securely manage, verify and track employee documents.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(canManageTypes || canView) && (
              <button
                type="button"
                onClick={() => setIsTypesOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#4655F5]" />
                <span>Document Types</span>
              </button>
            )}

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
                <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 z-40 text-xs">
                  <button
                    type="button"
                    onClick={() => handleExport('backend-csv')}
                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                  >
                    Export Metadata (CSV)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('excel')}
                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                  >
                    Export Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                  >
                    Export PDF Summary
                  </button>
                </div>
              )}
            </div>

            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setReplaceTargetDoc(null);
                  setIsUploadOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload Documents</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Main Horizontal Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'all' as const, label: 'All Documents', icon: ListChecks },
            { id: 'pending' as const, label: 'Pending Verification', icon: Clock },
            { id: 'expiring' as const, label: 'Expiring Soon', icon: Calendar },
            { id: 'activity' as const, label: 'Activity & Audit', icon: Activity },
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
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-[#4655F5] font-semibold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {actionError && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-xs text-[#DC526A]">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="font-semibold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: ALL DOCUMENTS (and shared KPI + layout) */}
        {activeTab === 'all' && (
          <div className="space-y-4">
            {/* 5 KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {[
                {
                  label: 'Total Documents',
                  value: kpis.totalDocuments,
                  icon: FolderOpen,
                  bg: 'bg-[#F2EDFF] text-[#8556F6]',
                  onClick: resetFilters,
                },
                {
                  label: 'Verified',
                  value: kpis.verified,
                  icon: CheckCircle2,
                  bg: 'bg-[#E5F8F3] text-[#0CA58A]',
                  onClick: () => {
                    resetFilters();
                    setStatusFilter('Verified');
                  },
                },
                {
                  label: 'Pending Review',
                  value: kpis.pendingReview,
                  icon: Clock,
                  bg: 'bg-[#FFF4E0] text-[#E8A23D]',
                  onClick: () => {
                    resetFilters();
                    setStatusFilter('Pending Review');
                  },
                },
                {
                  label: 'Expiring Soon',
                  value: kpis.expiringSoon,
                  icon: Calendar,
                  bg: 'bg-[#EAF0FF] text-[#4655F5]',
                  onClick: () => {
                    resetFilters();
                    setExpiryFilter('expiring_soon');
                  },
                },
                {
                  label: 'Rejected',
                  value: kpis.rejected,
                  icon: XCircle,
                  bg: 'bg-[#FFEAF0] text-[#DC526A]',
                  onClick: () => {
                    resetFilters();
                    setStatusFilter('Rejected');
                  },
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.label}
                    type="button"
                    onClick={card.onClick}
                    className="crm-glass-card rounded-2xl p-4 text-left hover:border-[#D9DEF0] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.bg}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[#64718A]">{card.label}</p>
                        <p className="text-xl font-bold text-[#202844]">{card.value}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Main Grid: Document Table (9 cols) + Verification Queue & Quick Actions (3 cols) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              <div className="xl:col-span-9 crm-glass-card rounded-2xl overflow-visible">
                {/* Search & Filters Toolbar */}
                <div className="p-3.5 border-b border-[#E6E9F5] flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search document, employee, ID..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-xs text-[#202844] placeholder-[#7C879B] focus:outline-none focus:border-[#4655F5]"
                    />
                  </div>

                  <select
                    value={employeeFilter}
                    onChange={(e) => {
                      setEmployeeFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844] max-w-[155px]"
                  >
                    <option value="">Employee: All</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.employeeCode})
                      </option>
                    ))}
                  </select>

                  <select
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844] max-w-[155px]"
                  >
                    <option value="">Category: All</option>
                    {documentTypes.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844]"
                  >
                    <option value="">Status: All</option>
                    <option value="Verified">Verified</option>
                    <option value="Pending Review">Pending</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Expired">Expired</option>
                  </select>

                  <select
                    value={expiryFilter}
                    onChange={(e) => {
                      setExpiryFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844]"
                  >
                    <option value="">Expiry: All</option>
                    <option value="expiring_soon">Expiring Soon (30d)</option>
                    <option value="expired">Expired</option>
                    <option value="no_expiry">No Expiry Date</option>
                    <option value="valid">Valid</option>
                  </select>

                  <div ref={moreFiltersRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowMoreFilters((p) => !p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] cursor-pointer"
                    >
                      <Filter className="w-3.5 h-3.5 text-[#4655F5]" />
                      <span>More Filters</span>
                    </button>
                    {showMoreFilters && (
                      <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#E6E9F5] p-3.5 z-40 space-y-2.5 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                            Department
                          </label>
                          <select
                            value={departmentFilter}
                            onChange={(e) => {
                              setDepartmentFilter(e.target.value);
                              setPage(1);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                          >
                            <option value="">All Departments</option>
                            {departments.map((dep) => (
                              <option key={dep} value={dep}>
                                {dep}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                            Confidentiality Level
                          </label>
                          <select
                            value={confidentialityFilter}
                            onChange={(e) => {
                              setConfidentialityFilter(e.target.value);
                              setPage(1);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                          >
                            <option value="">All Levels</option>
                            <option value="Confidential">Confidential</option>
                            <option value="Strictly Restricted">Strictly Restricted</option>
                          </select>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-[#E6E9F5]">
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="text-xs font-semibold text-[#64718A] cursor-pointer"
                          >
                            Reset All
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowMoreFilters(false)}
                            className="px-3 py-1 rounded-lg bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Document Table */}
                {error ? (
                  <div className="p-8 text-center text-xs text-[#DC526A]">{error}</div>
                ) : loading && documents.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#64718A]">
                    Loading Employee Documents Vault...
                  </div>
                ) : documents.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-xs font-semibold text-[#202844]">No documents found</p>
                    <p className="text-[11px] text-[#64718A]">
                      Upload an employee document or clear your active filters.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF]/80 text-[11px] font-semibold text-[#64718A]">
                          <th className="py-3 pl-4 pr-2 w-8">
                            <input
                              type="checkbox"
                              checked={allPageSelected}
                              onChange={toggleAllPage}
                              className="rounded border-[#D9DEF0] cursor-pointer"
                            />
                          </th>
                          <th className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() =>
                                setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
                              }
                              className="inline-flex items-center gap-1 hover:text-[#202844] cursor-pointer"
                            >
                              <span>DOCUMENT</span>
                              <ArrowUpDown className="w-3 h-3" />
                            </button>
                          </th>
                          <th className="py-3 px-3">EMPLOYEE</th>
                          <th className="py-3 px-3">CATEGORY</th>
                          <th className="py-3 px-3">UPLOADED</th>
                          <th className="py-3 px-3">EXPIRY</th>
                          <th className="py-3 px-3">VERIFICATION</th>
                          <th className="py-3 pr-4 pl-2 text-right">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF1FA] text-xs">
                        {documents.map((doc, idx) => {
                          const badge = getFileBadge(doc.mimeType, doc.fileName);
                          const uploaded = formatKolkataDateTime(doc.createdAt);
                          return (
                            <tr key={doc.id} className="hover:bg-[#F7F8FF]">
                              <td className="py-3 pl-4 pr-2">
                                <input
                                  type="checkbox"
                                  checked={selectedIds.has(doc.id)}
                                  onChange={() => toggleRow(doc.id)}
                                  className="rounded border-[#D9DEF0] cursor-pointer"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className={`w-7 h-7 rounded-lg border text-[9px] font-bold flex items-center justify-center shrink-0 ${badge.cls}`}
                                  >
                                    {badge.label}
                                  </span>
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => setReviewDoc(doc)}
                                      className="font-semibold text-[#202844] hover:text-[#4655F5] block truncate text-left cursor-pointer"
                                    >
                                      {doc.fileName || doc.title}
                                    </button>
                                    <span className="text-[11px] text-[#7C879B] font-mono">
                                      {doc.documentCode}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-2">
                                  <div
                                    className={`w-7 h-7 rounded-full font-bold text-[10px] flex items-center justify-center shrink-0 ${
                                      AVATAR_TONES[idx % AVATAR_TONES.length]
                                    }`}
                                  >
                                    {getInitials(doc.employeeName)}
                                  </div>
                                  <div className="min-w-0">
                                    <Link
                                      href={`/admin/employees/${doc.employeeId}`}
                                      className="font-semibold text-[#202844] hover:text-[#4655F5] block truncate"
                                    >
                                      {doc.employeeName}
                                    </Link>
                                    <span className="text-[11px] text-[#7C879B] font-mono">
                                      {doc.employeeCode}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                    CATEGORY_PILL[doc.category] || 'bg-[#F4F6FC] text-[#4655F5]'
                                  }`}
                                >
                                  {doc.category}
                                </span>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap text-[#202844]">
                                <div>{uploaded.date}</div>
                                <div className="text-[10px] text-[#7C879B]">{uploaded.time}</div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap text-[#202844]">
                                {doc.expiryDate ? (
                                  <span
                                    className={
                                      doc.isExpired
                                        ? 'text-[#DC526A] font-semibold'
                                        : doc.isExpiringSoon
                                          ? 'text-[#D98218] font-semibold'
                                          : ''
                                    }
                                  >
                                    {formatIsoDateLabel(doc.expiryDate)}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {doc.verificationStatus === 'Verified' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E5F8F3] text-[#0CA58A]">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Verified</span>
                                  </span>
                                ) : doc.verificationStatus === 'Rejected' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFEAF0] text-[#DC526A]">
                                    <XCircle className="w-3 h-3" />
                                    <span>Rejected</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF4E0] text-[#D98218]">
                                    <Clock className="w-3 h-3" />
                                    <span>
                                      {doc.verificationStatus === 'Pending Review'
                                        ? 'Pending'
                                        : doc.verificationStatus}
                                    </span>
                                  </span>
                                )}
                              </td>
                              <td className="py-3 pr-4 pl-2 text-right relative">
                                <div
                                  className="relative inline-block"
                                >
                                  <button
                                    data-action-dropdown-trigger
                                    aria-expanded={openRowMenuId === doc.id}
                                    aria-label="More actions"
                                    type="button"
                                    onClick={() =>
                                      setOpenRowMenuId((p) => (p === doc.id ? null : doc.id))
                                    }
                                    className="p-1.5 rounded-lg text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] cursor-pointer"
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </button>

                                  {openRowMenuId === doc.id && (
                                    <ActionDropdownPanel
                                      onDismiss={() => setOpenRowMenuId(null)}
                                      className="w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 text-left text-xs"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenRowMenuId(null);
                                          setReviewDoc(doc);
                                        }}
                                        className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                                      >
                                        Preview &amp; Review
                                      </button>
                                      <a
                                        href={getDocumentFileUrl(doc.id, 'download')}
                                        onClick={() => setOpenRowMenuId(null)}
                                        className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#4655F5] font-medium"
                                      >
                                        Download File
                                      </a>
                                      <Link
                                        href={`/admin/employees/${doc.employeeId}`}
                                        onClick={() => setOpenRowMenuId(null)}
                                        className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844]"
                                      >
                                        View Employee File
                                      </Link>
                                      {canCreate && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenRowMenuId(null);
                                            setReplaceTargetDoc(doc);
                                            setIsUploadOpen(true);
                                          }}
                                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                                        >
                                          Replace Document
                                        </button>
                                      )}
                                      {canDelete && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            setOpenRowMenuId(null);
                                            try {
                                              await archiveEmployeeDocumentApi(doc.id);
                                              setBanner(`Archived "${doc.title}".`);
                                              await loadAll();
                                            } catch (err: any) {
                                              setActionError(err?.message || 'Unable to archive document.');
                                            }
                                          }}
                                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#FFEAF0] text-[#DC526A] cursor-pointer"
                                        >
                                          Archive Document
                                        </button>
                                      )}
                                    </ActionDropdownPanel>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Bottom Bulk Actions & Pagination */}
                <div className="px-4 py-3 border-t border-[#E6E9F5] flex flex-wrap items-center justify-between gap-3 bg-white/60 rounded-b-2xl text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[#64718A] font-medium">
                      {selectedIds.size} of {totalCount} selected
                    </span>

                    <div ref={bulkRef} className="relative">
                      <button
                        type="button"
                        disabled={selectedIds.size === 0}
                        onClick={() => setShowBulkMenu((p) => !p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-semibold disabled:opacity-45 cursor-pointer"
                      >
                        <span>Bulk Actions</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>
                      {showBulkMenu && (
                        <div className="absolute left-0 bottom-full mb-1.5 w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1 z-40">
                          {canReview && (
                            <button
                              type="button"
                              onClick={() => handleBulkAction('verify')}
                              className="w-full text-left px-3 py-1.5 hover:bg-[#E5F8F3] text-[#0CA58A] font-semibold cursor-pointer"
                            >
                              Verify Selected
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleBulkAction('archive')}
                              className="w-full text-left px-3 py-1.5 hover:bg-[#FFEAF0] text-[#DC526A] cursor-pointer"
                            >
                              Archive Selected
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setShowBulkMenu(false);
                              handleExport('csv');
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                          >
                            Export Selected (CSV)
                          </button>
                        </div>
                      )}
                    </div>

                    {canReview && (
                      <button
                        type="button"
                        disabled={selectedIds.size === 0}
                        onClick={() => handleBulkAction('verify')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-semibold disabled:opacity-45 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3 text-[#0CA58A]" />
                        <span>Verify Selected</span>
                      </button>
                    )}

                    {canEdit && (
                      <div ref={bulkCatRef} className="relative">
                        <button
                          type="button"
                          disabled={selectedIds.size === 0}
                          onClick={() => setShowBulkCatMenu((p) => !p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-semibold disabled:opacity-45 cursor-pointer"
                        >
                          <Layers className="w-3 h-3 text-[#4655F5]" />
                          <span>Change Category</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        {showBulkCatMenu && (
                          <div className="absolute left-0 bottom-full mb-1.5 w-56 max-h-52 overflow-y-auto bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1 z-40">
                            {documentTypes.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => handleBulkAction('change_category', t.name)}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                              >
                                {t.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={selectedIds.size === 0}
                      onClick={() => handleExport('csv')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-semibold disabled:opacity-45 cursor-pointer"
                    >
                      <Download className="w-3 h-3 text-[#4655F5]" />
                      <span>Download</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[#64718A] font-medium">
                      {startItem} – {endItem} of {totalCount}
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
                        const startPage = Math.max(
                          1,
                          Math.min(page - 2, totalPages - Math.min(totalPages, 5) + 1)
                        );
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

              {/* Right Column: Verification Queue + Quick Actions + Restricted HR Access */}
              <div className="xl:col-span-3 space-y-4">
                {/* Verification Queue */}
                <div className="crm-glass-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#202844]">Verification Queue</h3>
                      <p className="text-[11px] text-[#64718A]">
                        Documents pending your review ({kpis.pendingReview}).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab('pending')}
                      className="text-[11px] font-semibold text-[#4655F5] hover:underline shrink-0 cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>

                  {!canReview ? (
                    <div className="p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-[11px] text-[#64718A]">
                      HR document review permission is required to inspect pending queue items.
                    </div>
                  ) : (summary?.verificationQueue || []).length === 0 ? (
                    <div className="p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-[11px] text-[#64718A]">
                      No documents pending verification.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(summary?.verificationQueue || []).slice(0, 4).map((q) => {
                        const badge = getFileBadge(q.mimeType, q.fileName);
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => {
                              const found = documents.find((d) => d.id === q.id);
                              if (found) setReviewDoc(found);
                              else switchTab('pending');
                            }}
                            className="w-full p-2.5 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg border text-[9px] font-bold flex items-center justify-center shrink-0 ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#202844] truncate">
                                  {q.fileName}
                                </div>
                                <div className="text-[10px] text-[#64718A] truncate">
                                  {q.employeeName} · {q.employeeCode}
                                </div>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-[#FFF4E0] text-[#D98218] text-[10px] font-semibold shrink-0">
                              Pending
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Quick Actions */}
                <div className="crm-glass-card rounded-2xl p-4 space-y-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Quick Actions</h3>
                    <p className="text-[11px] text-[#64718A]">Frequently used document tasks.</p>
                  </div>

                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplaceTargetDoc(null);
                        setIsUploadOpen(true);
                      }}
                      className="w-full p-2.5 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between text-xs font-semibold text-[#202844] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Upload className="w-3.5 h-3.5 text-[#4655F5]" />
                        <span>Upload Document</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => switchTab('pending')}
                    className="w-full p-2.5 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between text-xs font-semibold text-[#202844] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#4655F5]" />
                      <span>Review Pending Documents</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => switchTab('expiring')}
                    className="w-full p-2.5 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between text-xs font-semibold text-[#202844] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#4655F5]" />
                      <span>Expiring Documents</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
                  </button>

                  <Link
                    href="/admin/employees"
                    className="w-full p-2.5 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between text-xs font-semibold text-[#202844]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FolderOpen className="w-3.5 h-3.5 text-[#4655F5]" />
                      <span>Employee Files</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
                  </Link>
                </div>

                {/* Restricted HR Access Notice */}
                <div className="rounded-2xl p-4 bg-[#EEF1FA] border border-[#DCE2F5] flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white text-[#4655F5] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#202844]">Restricted HR Access</div>
                    <p className="text-[11px] text-[#64718A] mt-0.5 leading-relaxed">
                      Contains confidential employee documents with role-based access control.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PENDING VERIFICATION */}
        {activeTab === 'pending' && (
          <div className="crm-glass-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#202844]">Pending Verification Queue</h2>
                <p className="text-xs text-[#64718A]">
                  Review, verify, reject, or request replacement for uploaded employee documents.
                </p>
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-xs"
              >
                <option value="">All Categories</option>
                {documentTypes.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            {documents.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#64718A]">
                No documents pending verification.
              </div>
            ) : (
              <div className="divide-y divide-[#EEF1FA]">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F7F8FF] text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-[#202844]">
                        {doc.fileName || doc.title}{' '}
                        <span className="text-[11px] font-mono text-[#7C879B]">
                          ({doc.documentCode})
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64718A]">
                        {doc.employeeName} ({doc.employeeCode}) • {doc.category} • Uploaded{' '}
                        {formatKolkataDateTime(doc.createdAt).date}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReviewDoc(doc)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white font-semibold cursor-pointer"
                      >
                        Review &amp; Verify
                      </button>
                      <Link
                        href={`/admin/employees/${doc.employeeId}`}
                        className="px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-[#202844] font-semibold"
                      >
                        Employee File
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: EXPIRING SOON */}
        {activeTab === 'expiring' && (
          <div className="crm-glass-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#202844]">Expiry Monitoring (Asia/Kolkata)</h2>
                <p className="text-xs text-[#64718A]">
                  Monitor documents approaching expiry or already expired.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'expiring_7' as const, label: 'Within 7 Days' },
                  { id: 'expiring_30' as const, label: 'Within 30 Days' },
                  { id: 'expiring_60' as const, label: 'Within 60 Days' },
                  { id: 'expired' as const, label: 'Expired' },
                ].map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setExpiryWindow(w.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      expiryWindow === w.id
                        ? 'bg-[#2F6BFF] text-white'
                        : 'bg-white border border-[#E6E9F5] text-[#64718A]'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            {documents.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#64718A]">
                No documents approaching expiry.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                      <th className="py-2.5 px-4">Document</th>
                      <th className="py-2.5 px-4">Employee</th>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4">Expiry Date</th>
                      <th className="py-2.5 px-4">Days Remaining</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1FA]">
                    {documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-[#F7F8FF]">
                        <td className="py-3 px-4 font-semibold text-[#202844]">
                          {doc.fileName || doc.title}
                        </td>
                        <td className="py-3 px-4 text-[#64718A]">
                          {doc.employeeName} ({doc.employeeCode})
                        </td>
                        <td className="py-3 px-4">{doc.category}</td>
                        <td className="py-3 px-4 font-semibold">
                          {formatIsoDateLabel(doc.expiryDate)}
                        </td>
                        <td className="py-3 px-4">
                          {doc.daysRemaining !== null && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                doc.daysRemaining < 0
                                  ? 'bg-[#FFEAF0] text-[#DC526A]'
                                  : 'bg-[#FFF4E0] text-[#D98218]'
                              }`}
                            >
                              {doc.daysRemaining < 0
                                ? `Expired (${Math.abs(doc.daysRemaining)}d ago)`
                                : `${doc.daysRemaining} day(s)`}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setReviewDoc(doc)}
                            className="px-3 py-1 rounded-lg bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer"
                          >
                            Manage / Renew
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ACTIVITY & AUDIT */}
        {activeTab === 'activity' && (
          <div className="crm-glass-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E6E9F5] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#202844]">Document Activity &amp; Audit Log</h2>
                <p className="text-xs text-[#64718A]">
                  Append-only lifecycle and security audit history across employee documents.
                </p>
              </div>
              <select
                value={activityActionFilter}
                onChange={(e) => setActivityActionFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white text-xs"
              >
                <option value="">All Action Types</option>
                {[
                  'Document Uploaded',
                  'Document Viewed',
                  'Document Downloaded',
                  'Document Verified',
                  'Document Rejected',
                  'Document Replaced',
                  'Category Changed',
                  'Expiry Updated',
                  'Replacement Requested',
                  'Document Archived',
                  'Sensitive Export Performed',
                ].map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </div>

            {activities.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#64718A]">
                No document activity recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E9F5] bg-[#F8F9FF] text-[11px] font-semibold text-[#64718A]">
                      <th className="py-2.5 px-4">Date / Time (IST)</th>
                      <th className="py-2.5 px-4">Document</th>
                      <th className="py-2.5 px-4">Employee</th>
                      <th className="py-2.5 px-4">Action</th>
                      <th className="py-2.5 px-4">Actor</th>
                      <th className="py-2.5 px-4">Details / Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1FA]">
                    {activities.map((a) => {
                      const dt = formatKolkataDateTime(a.createdAt);
                      return (
                        <tr key={a.id} className="hover:bg-[#F7F8FF]">
                          <td className="py-2.5 px-4 whitespace-nowrap text-[#64718A]">
                            {dt.date} · {dt.time}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-[#202844]">
                            {a.documentTitle || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-[#64718A]">
                            {a.employeeName ? `${a.employeeName} (${a.employeeCode})` : '—'}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[10px] font-semibold">
                              {a.actionType}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#202844]">{a.actorName}</td>
                          <td className="py-2.5 px-4 text-[#64718A]">{a.reason || a.details}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      <UploadDocumentModal
        open={isUploadOpen}
        employees={employees}
        documentTypes={documentTypes}
        replacesDocument={replaceTargetDoc}
        onClose={() => {
          setIsUploadOpen(false);
          setReplaceTargetDoc(null);
        }}
        onUploaded={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />

      <DocumentReviewModal
        document={reviewDoc}
        documentTypes={documentTypes}
        canReview={canReview}
        canEdit={canEdit}
        onClose={() => setReviewDoc(null)}
        onUpdated={(msg) => {
          setBanner(msg);
          loadAll();
        }}
        onRequestReplaceUpload={(doc) => {
          setReplaceTargetDoc(doc);
          setIsUploadOpen(true);
        }}
      />

      <DocumentTypesModal
        open={isTypesOpen}
        types={documentTypes}
        canManage={canManageTypes}
        onClose={() => setIsTypesOpen(false)}
        onChanged={loadAll}
      />
    </PageContainer>
  );
}

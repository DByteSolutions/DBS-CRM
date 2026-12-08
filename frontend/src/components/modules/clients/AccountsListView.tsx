'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import {
  Building2,
  Users,
  UserCheck,
  Hourglass,
  PauseCircle,
  RefreshCw,
  Plus,
  Upload,
  Download,
  MoreHorizontal,
  Search,
  Filter,
  Columns,
  ChevronDown,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Star,
  Calendar,
  Slash,
  Eye,
  Edit3,
  RotateCcw,
  UserPlus,
  FileText,
  Clock,
  Briefcase,
  AlertCircle,
  ExternalLink,
  X,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IClientAccount, AccountType, AccountHealth, ClientStatus, AccountKpiData } from '@/types/clients';
import { fetchClients, fetchClientKpis, exportClientsCsv, QueryClientsResponse } from '@/lib/clientsApi';
import {
  CreateAccountModal,
  AdvancedFiltersModal,
  ImportAccountsModal,
  ChangeAccountStatusModal,
  AddContactModal,
  AddTaskModal,
  AddNoteModal,
  AddAccountTypeModal,
  SaveClientViewModal,
} from './ClientModals';

// Avatar background colors helper based on first letter
function getAvatarBgColor(initial: string) {
  const map: Record<string, { bg: string; text: string }> = {
    N: { bg: 'bg-blue-600', text: 'text-white' },
    U: { bg: 'bg-purple-600', text: 'text-white' },
    T: { bg: 'bg-teal-600', text: 'text-white' },
    H: { bg: 'bg-pink-600', text: 'text-white' },
    B: { bg: 'bg-blue-700', text: 'text-white' },
    G: { bg: 'bg-emerald-600', text: 'text-white' },
    V: { bg: 'bg-violet-600', text: 'text-white' },
    C: { bg: 'bg-amber-600', text: 'text-white' },
    Y: { bg: 'bg-sky-500', text: 'text-white' },
    A: { bg: 'bg-rose-600', text: 'text-white' },
  };
  return map[initial.toUpperCase()] || { bg: 'bg-indigo-600', text: 'text-white' };
}

// Owner initials helper
function getInitials(name: string) {
  if (!name) return 'DB';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AccountsListView() {
  const router = useRouter();

  // Data states
  const [clients, setClients] = useState<IClientAccount[]>([]);
  const [kpis, setKpis] = useState<AccountKpiData | null>(null);
  const [pagination, setPagination] = useState({ total: 48, page: 1, limit: 10, pages: 5 });
  const [typeCounts, setTypeCounts] = useState({
    all: 48,
    customers: 36,
    prospects: 5,
    partners: 3,
    vendors: 2,
    others: 2,
  });
  const [savedViewCounts, setSavedViewCounts] = useState({
    myAccounts: 18,
    keyAccounts: 8,
    renewalsDue: 8,
    onboarding: 6,
    inactive: 3,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('All Accounts');
  const [selectedSavedView, setSelectedSavedView] = useState<string>('');
  const [advancedFilters, setAdvancedFilters] = useState({
    status: 'All',
    accountHealth: 'All',
    industry: 'All',
    location: '',
    ownerName: 'All',
  });

  // Sorting
  const [sortBy, setSortBy] = useState<string>('lastActivityAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeDrawerAccount, setActiveDrawerAccount] = useState<IClientAccount | null>(null);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedAccountForAction, setSelectedAccountForAction] = useState<IClientAccount | null>(null);
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isAddContactModalOpen, setIsAddContactModalOpen] = useState(false);
  const [isAddTaskModalOpen, setIsAddTaskModalOpen] = useState(false);
  const [isAddNoteModalOpen, setIsAddNoteModalOpen] = useState(false);
  const [isActionDropdownOpen, setIsActionDropdownOpen] = useState(false);
  const [openRowActionId, setOpenRowActionId] = useState<string | null>(null);

  // Custom Account Types & Saved Views added via (+) icon modal
  const [isAddAccountTypeOpen, setIsAddAccountTypeOpen] = useState(false);
  const [isSaveViewOpen, setIsSaveViewOpen] = useState(false);
  const [customAccountTypes, setCustomAccountTypes] = useState<string[]>([]);
  const [customSavedViews, setCustomSavedViews] = useState<{ id: string; label: string; count: number }[]>([]);

  const handleAddAccountType = (newType: string) => {
    if (!customAccountTypes.includes(newType)) {
      setCustomAccountTypes((prev) => [...prev, newType]);
    }
    setSelectedType(newType);
    setSelectedSavedView('');
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const handleSaveView = (viewName: string) => {
    const newView = {
      id: `view_${Date.now()}`,
      label: viewName,
      count: clients.length,
    };
    setCustomSavedViews((prev) => [...prev, newView]);
    setSelectedSavedView(viewName);
    setSelectedType('');
  };

  // Load KPI metrics
  const loadKpis = async () => {
    try {
      const data = await fetchClientKpis();
      setKpis(data);
    } catch (err) {
      console.error('Error fetching KPIs:', err);
    }
  };

  // Load clients table
  const loadClients = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchClients({
        page: pagination.page,
        limit: pagination.limit,
        search: searchQuery,
        accountType: selectedType !== 'All Accounts' ? selectedType : undefined,
        savedView: selectedSavedView || undefined,
        status: advancedFilters.status !== 'All' ? advancedFilters.status : undefined,
        accountHealth: advancedFilters.accountHealth !== 'All' ? advancedFilters.accountHealth : undefined,
        industry: advancedFilters.industry !== 'All' ? advancedFilters.industry : undefined,
        location: advancedFilters.location || undefined,
        ownerName: advancedFilters.ownerName !== 'All' ? advancedFilters.ownerName : undefined,
        sortBy,
        sortOrder,
      });

      setClients(res.clients);
      setPagination(res.pagination);
      setTypeCounts(res.typeCounts);
      setSavedViewCounts(res.savedViewCounts);

      // If active drawer account is open, update its reference
      if (activeDrawerAccount) {
        const found = res.clients.find((c) => c._id === activeDrawerAccount._id);
        if (found) setActiveDrawerAccount(found);
      }
    } catch (err: any) {
      console.error('Failed to load clients:', err);
      setError(err?.message || 'Failed to load client accounts');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadKpis();
  }, []);

  useEffect(() => {
    loadClients();
  }, [
    pagination.page,
    pagination.limit,
    selectedType,
    selectedSavedView,
    advancedFilters,
    sortBy,
    sortOrder,
  ]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadClients();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Selection toggles
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const allIds = clients.map((c) => c._id);
      setSelectedIds(allIds);
      if (clients.length > 0 && !activeDrawerAccount) {
        setActiveDrawerAccount(clients[0]);
      }
    } else {
      setSelectedIds([]);
      setActiveDrawerAccount(null);
    }
  };

  const handleToggleRow = (client: IClientAccount) => {
    if (selectedIds.includes(client._id)) {
      setSelectedIds(selectedIds.filter((id) => id !== client._id));
      if (activeDrawerAccount?._id === client._id) {
        setActiveDrawerAccount(null);
      }
    } else {
      setSelectedIds([...selectedIds, client._id]);
      setActiveDrawerAccount(client);
    }
  };

  const handleRowClick = (client: IClientAccount, e: React.MouseEvent) => {
    // If user clicked inside a button, checkbox or link, don't trigger drawer
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('a')) {
      return;
    }
    setActiveDrawerAccount(client);
    if (!selectedIds.includes(client._id)) {
      setSelectedIds([client._id]);
    }
  };

  // Export handler (CSV, Excel, PDF)
  const handleExport = async (format: ExportFormat = 'csv') => {
    try {
      if (format === 'csv') {
        await exportClientsCsv({
          search: searchQuery,
          accountType: selectedType !== 'All Accounts' ? selectedType : undefined,
          savedView: selectedSavedView || undefined,
          status: advancedFilters.status !== 'All' ? advancedFilters.status : undefined,
          accountHealth: advancedFilters.accountHealth !== 'All' ? advancedFilters.accountHealth : undefined,
          industry: advancedFilters.industry !== 'All' ? advancedFilters.industry : undefined,
          location: advancedFilters.location || undefined,
          ownerName: advancedFilters.ownerName !== 'All' ? advancedFilters.ownerName : undefined,
        });
        return;
      }

      exportTabularData({
        filenamePrefix: 'clients-accounts',
        title: 'Client Accounts Export',
        headers: ['Account Name', 'Code', 'Account Type', 'Industry', 'Location', 'Owner', 'Status', 'Health'],
        rows: clients.map((c) => [
          c.companyName,
          c.clientCode,
          c.accountType,
          c.industry || '—',
          [ (c as any).billingCity, (c as any).billingState ].filter(Boolean).join(', ') || (c as any).location || '—',
          (c as any).accountOwnerName || (c as any).ownerName || '—',
          c.status,
          c.accountHealth || '—',
        ]),
        format,
      });
    } catch (err: any) {
      alert(`Export error: ${err.message}`);
    }
  };

  // KPI tile click handler — filters the accounts list by status
  const handleKpiStatusClick = (status: ClientStatus | 'All') => {
    setAdvancedFilters((prev) => ({ ...prev, status }));
    setPagination((p) => ({ ...p, page: 1 }));
  };

  // Helper for status badge
  const renderStatusBadge = (status: ClientStatus) => {
    switch (status) {
      case 'Active':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Active
          </span>
        );
      case 'Onboarding':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            Onboarding
          </span>
        );
      case 'On Hold':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            On Hold
          </span>
        );
      case 'Inactive':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            Inactive
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  // Helper for health badge
  const renderHealthBadge = (health: AccountHealth) => {
    switch (health) {
      case 'Healthy':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
            Healthy
          </span>
        );
      case 'At Risk':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
            At Risk
          </span>
        );
      case 'Needs Attention':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700">
            Needs Attention
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            {health}
          </span>
        );
    }
  };

  // Helper for account type pill
  const renderTypePill = (type: AccountType) => {
    switch (type) {
      case 'Customer':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
            Customer
          </span>
        );
      case 'Prospect':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
            Prospect
          </span>
        );
      case 'Key Account':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200">
            Key Account
          </span>
        );
      case 'Partner':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
            Partner
          </span>
        );
      case 'Vendor':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            Vendor
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {type}
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* ---------------------------------------------------------------------
          1. TOP PAGE HEADER
          --------------------------------------------------------------------- */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
          <Building2 className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
            Client Management (Accounts)
          </h1>
          <p className="text-xs text-slate-500">
            Manage client accounts, contacts, associated leads, opportunities and activities.
          </p>
        </div>
      </div>

      {/* ---------------------------------------------------------------------
          2. KPI CARDS (5 Cards matching Reference Image 1 exactly)
          --------------------------------------------------------------------- */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* Total Accounts */}
        <div
          onClick={() => handleKpiStatusClick('All')}
          className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between cursor-pointer hover:border-blue-300 hover:shadow-sm transition-all"
        >
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Total Accounts
            </span>
            <span className="text-2xl font-bold text-navy-900 mt-1 block">
              {kpis?.totalAccounts.value ?? 48}
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-0.5 mt-0.5">
              <TrendingUp className="w-3 h-3" />
              {kpis?.totalAccounts.trend ?? '↑ +14% vs last month'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Active Accounts */}
        <div
          onClick={() => handleKpiStatusClick('Active')}
          className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between cursor-pointer hover:border-emerald-300 hover:shadow-sm transition-all"
        >
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Active Accounts
            </span>
            <span className="text-2xl font-bold text-navy-900 mt-1 block">
              {kpis?.activeAccounts.value ?? 36}
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-0.5 mt-0.5">
              <TrendingUp className="w-3 h-3" />
              {kpis?.activeAccounts.trend ?? '↑ +12% vs last month'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        {/* Onboarding */}
        <div
          onClick={() => handleKpiStatusClick('Onboarding')}
          className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between cursor-pointer hover:border-amber-300 hover:shadow-sm transition-all"
        >
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Onboarding
            </span>
            <span className="text-2xl font-bold text-navy-900 mt-1 block">
              {kpis?.onboarding.value ?? 6}
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-0.5 mt-0.5">
              <TrendingUp className="w-3 h-3" />
              {kpis?.onboarding.trend ?? '↑ +20% vs last month'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Hourglass className="w-5 h-5" />
          </div>
        </div>

        {/* On Hold */}
        <div
          onClick={() => handleKpiStatusClick('On Hold')}
          className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between cursor-pointer hover:border-rose-300 hover:shadow-sm transition-all"
        >
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              On Hold
            </span>
            <span className="text-2xl font-bold text-navy-900 mt-1 block">
              {kpis?.onHold.value ?? 3}
            </span>
            <span className="text-[11px] font-semibold text-rose-600 flex items-center gap-0.5 mt-0.5">
              <TrendingDown className="w-3 h-3" />
              {kpis?.onHold.trend ?? '↓ -25% vs last month'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <PauseCircle className="w-5 h-5" />
          </div>
        </div>

        {/* Renewals Due */}
        <div
          onClick={() => handleKpiStatusClick('Active')}
          className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between cursor-pointer hover:border-purple-300 hover:shadow-sm transition-all col-span-2 sm:col-span-1"
        >
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Renewals Due
            </span>
            <span className="text-2xl font-bold text-navy-900 mt-1 block">
              {kpis?.renewalsDue.value ?? 8}
            </span>
            <span className="text-[11px] font-medium text-slate-500 mt-0.5 block">
              {kpis?.renewalsDue.trend ?? 'Next 90 days'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <RefreshCw className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------------------------
          3. ACTION TOOLBAR (Buttons, Search, Advanced Filters)
          --------------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Left Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs flex items-center gap-1.5 px-3 py-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Account</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-80" />
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsImportModalOpen(true)}
            className="text-xs font-semibold text-slate-700 bg-white border-slate-200 hover:bg-slate-50 shadow-xs flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>Import</span>
          </Button>

          <ExportDropdown onExport={handleExport} />

          <div className="relative">
            <Button
              data-action-dropdown-trigger
              aria-expanded={isActionDropdownOpen}
              aria-label="More actions"
              variant="outline"
              size="sm"
              onClick={() => setIsActionDropdownOpen(!isActionDropdownOpen)}
              className="text-xs font-semibold text-slate-700 bg-white border-slate-200 hover:bg-slate-50 shadow-xs flex items-center gap-1.5"
            >
              <MoreHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <span>Actions</span>
            </Button>

            {isActionDropdownOpen && (
              <ActionDropdownPanel
                onDismiss={() => setIsActionDropdownOpen(false)}
                align="start"
                className="w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1 text-xs"
              >
                <button
                  onClick={() => {
                    setIsActionDropdownOpen(false);
                    if (selectedIds.length > 0) {
                      const first = clients.find((c) => c._id === selectedIds[0]);
                      if (first) {
                        setSelectedAccountForAction(first);
                        setIsStatusModalOpen(true);
                      }
                    } else {
                      alert('Select at least one account to perform batch actions.');
                    }
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  <span>Update Selected Status</span>
                </button>
                <button
                  onClick={() => {
                    setIsActionDropdownOpen(false);
                    handleExport();
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Export Selected Records</span>
                </button>
              </ActionDropdownPanel>
            )}
          </div>
        </div>

        {/* Right Search & Filter Controls */}
        <div className="flex items-center gap-2 flex-1 sm:max-w-md justify-end">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search accounts by name, company, email, phone..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAdvancedFiltersOpen(true)}
            className="text-xs font-semibold text-slate-700 bg-white border-slate-200 hover:bg-slate-50 shadow-xs flex items-center gap-1.5 shrink-0"
          >
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span>Advanced Filters</span>
          </Button>
        </div>
      </div>

      {/* ---------------------------------------------------------------------
          4. TWO-COLUMN MAIN CONTENT (Left Sidebars & Right Table)
          --------------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Account Types & Saved Views (3 cols on lg) */}
        <div className="lg:col-span-3 space-y-4">
          {/* Card 1: Account Types */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-xs">
            <div className="flex items-center justify-between pb-2.5 mb-1.5 border-b border-slate-100">
              <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider">
                Account Types
              </h3>
              <button
                type="button"
                onClick={() => setIsAddAccountTypeOpen(true)}
                className="w-5 h-5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors"
                title="Add Account Type"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-0.5 text-xs">
              {[
                { label: 'All Accounts', count: typeCounts.all },
                { label: 'Customers', count: typeCounts.customers },
                { label: 'Prospects (Accounts)', count: typeCounts.prospects },
                { label: 'Partners', count: typeCounts.partners },
                { label: 'Vendors', count: typeCounts.vendors },
                { label: 'Others', count: typeCounts.others },
                ...customAccountTypes.map((t) => ({ label: t, count: 0 })),
              ].map((item) => {
                const isActive = selectedType === item.label;
                return (
                  <button
                    key={item.label}
                    onClick={() => {
                      setSelectedType(item.label);
                      setSelectedSavedView('');
                      setPagination((p) => ({ ...p, page: 1 }));
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors font-medium ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? 'bg-blue-100 text-blue-700 font-bold'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2: Saved Views */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-xs">
            <div className="flex items-center justify-between pb-2.5 mb-1.5 border-b border-slate-100">
              <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider">
                Saved Views
              </h3>
              <button
                type="button"
                onClick={() => setIsSaveViewOpen(true)}
                className="w-5 h-5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors"
                title="Save View"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-0.5 text-xs">
              {[
                { label: 'My Accounts', count: savedViewCounts.myAccounts, icon: Users },
                { label: 'Key Accounts', count: savedViewCounts.keyAccounts, icon: Star },
                {
                  label: 'Renewals Due (90 Days)',
                  count: savedViewCounts.renewalsDue,
                  icon: Calendar,
                },
                {
                  label: 'Onboarding Accounts',
                  count: savedViewCounts.onboarding,
                  icon: Hourglass,
                },
                {
                  label: 'Inactive Accounts',
                  count: savedViewCounts.inactive,
                  icon: Slash,
                },
                ...customSavedViews.map((v) => ({
                  label: v.label,
                  count: v.count,
                  icon: Star,
                })),
              ].map((item) => {
                const isActive = selectedSavedView === item.label;
                const IconComponent = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={() => {
                      setSelectedSavedView(item.label);
                      setSelectedType('');
                      setPagination((p) => ({ ...p, page: 1 }));
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors font-medium ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <IconComponent
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-blue-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    <span
                      className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? 'bg-blue-100 text-blue-700 font-bold'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Main Accounts Table (9 cols on lg) */}
        <div
          className={`${
            activeDrawerAccount ? 'lg:col-span-6 xl:col-span-6' : 'lg:col-span-9'
          } transition-all duration-200 space-y-3`}
        >
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
            {/* Table Header Banner */}
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-white">
              <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <span>All Accounts</span>
                <span className="text-slate-400 text-xs font-normal">({pagination.total})</span>
              </h2>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Showing 1 - {clients.length} of {pagination.total} accounts</span>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider select-none">
                    <th className="py-3 px-3 w-8 text-center">
                      <input
                        type="checkbox"
                        checked={
                          clients.length > 0 && selectedIds.length === clients.length
                        }
                        onChange={handleSelectAll}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                    </th>
                    <th
                      onClick={() => {
                        setSortBy('companyName');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="py-3 px-3 cursor-pointer hover:text-slate-900"
                    >
                      <div className="flex items-center gap-1">
                        <span>Account Name</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </th>
                    <th className="py-3 px-3">Account Type</th>
                    <th
                      onClick={() => {
                        setSortBy('industry');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="py-3 px-3 cursor-pointer hover:text-slate-900"
                    >
                      <div className="flex items-center gap-1">
                        <span>Industry</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </th>
                    <th
                      onClick={() => {
                        setSortBy('location');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="py-3 px-3 cursor-pointer hover:text-slate-900"
                    >
                      <div className="flex items-center gap-1">
                        <span>Location</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </th>
                    <th
                      onClick={() => {
                        setSortBy('owner');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="py-3 px-3 cursor-pointer hover:text-slate-900"
                    >
                      <div className="flex items-center gap-1">
                        <span>Owner</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </th>
                    <th
                      onClick={() => {
                        setSortBy('accountHealth');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="py-3 px-3 cursor-pointer hover:text-slate-900"
                    >
                      <div className="flex items-center gap-1">
                        <span>Account Health</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </th>
                    <th
                      onClick={() => {
                        setSortBy('status');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="py-3 px-3 cursor-pointer hover:text-slate-900"
                    >
                      <div className="flex items-center gap-1">
                        <span>Status</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </th>
                    <th
                      onClick={() => {
                        setSortBy('lastActivityAt');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="py-3 px-3 cursor-pointer hover:text-slate-900"
                    >
                      <div className="flex items-center gap-1">
                        <span>Last Activity</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                          <span>Loading client accounts from database...</span>
                        </div>
                      </td>
                    </tr>
                  ) : clients.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Building2 className="w-8 h-8 text-slate-300" />
                          <span className="font-semibold text-slate-600">No accounts match criteria</span>
                          <span className="text-xs text-slate-400">Try adjusting your filters or search query</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    clients.map((client) => {
                      const isSelected = selectedIds.includes(client._id);
                      const isDrawerActive = activeDrawerAccount?._id === client._id;
                      const initial = client.companyName.trim()[0] || 'D';
                      const avatarColors = getAvatarBgColor(initial);
                      const ownerInitials = getInitials(client.accountOwnerName || 'Aman Sharma');

                      const formattedDate = client.lastActivityAt
                        ? new Date(client.lastActivityAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: '2-digit',
                            year: 'numeric',
                          })
                        : 'Jan 20, 2027';

                      return (
                        <tr
                          key={client._id}
                          onClick={(e) => handleRowClick(client, e)}
                          className={`hover:bg-blue-50/40 transition-colors cursor-pointer ${
                            isDrawerActive
                              ? 'bg-blue-50/60 font-medium'
                              : isSelected
                              ? 'bg-slate-50'
                              : ''
                          }`}
                        >
                          {/* Checkbox */}
                          <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleRow(client)}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                          </td>

                          {/* Account Name with colored badge */}
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`w-7 h-7 rounded-lg ${avatarColors.bg} ${avatarColors.text} flex items-center justify-center text-xs font-bold shrink-0 shadow-2xs`}
                              >
                                {initial.toUpperCase()}
                              </div>
                              <div className="truncate">
                                <Link
                                  href={`/clients/${client._id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="font-bold text-navy-900 hover:text-blue-600 transition-colors block truncate"
                                >
                                  {client.companyName}
                                </Link>
                              </div>
                            </div>
                          </td>

                          {/* Account Type */}
                          <td className="py-3 px-3">{renderTypePill(client.accountType)}</td>

                          {/* Industry */}
                          <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                            {client.industry}
                          </td>

                          {/* Location */}
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                            {client.location}
                          </td>

                          {/* Owner */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center">
                                {ownerInitials}
                              </span>
                              <span className="text-slate-800 text-xs">
                                {client.accountOwnerName}
                              </span>
                            </div>
                          </td>

                          {/* Health */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {renderHealthBadge(client.accountHealth)}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {renderStatusBadge(client.status)}
                          </td>

                          {/* Last Activity */}
                          <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                            {formattedDate}
                          </td>

                          {/* Actions */}
                          <td
                            className="py-3 px-3 text-right relative"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div
                              className="relative inline-block"
                            >
                              <button
                                data-action-dropdown-trigger
                                aria-expanded={openRowActionId === client._id}
                                aria-label="More actions"
                                type="button"
                                onClick={() =>
                                  setOpenRowActionId(
                                    openRowActionId === client._id ? null : client._id
                                  )
                                }
                                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>

                              {openRowActionId === client._id && (
                                <ActionDropdownPanel
                                  onDismiss={() => setOpenRowActionId(null)}
                                  className="w-44 bg-white border border-slate-200 rounded-xl shadow-lg py-1 text-xs text-left"
                                >
                                <Link
                                  href={`/clients/${client._id}`}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium"
                                >
                                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                                  <span>View Details</span>
                                </Link>
                                <button
                                  onClick={() => {
                                    setOpenRowActionId(null);
                                    setSelectedAccountForAction(client);
                                    setIsEditModalOpen(true);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Edit Account</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setOpenRowActionId(null);
                                    setSelectedAccountForAction(client);
                                    setIsStatusModalOpen(true);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Change Status</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setOpenRowActionId(null);
                                    setSelectedAccountForAction(client);
                                    setIsAddContactModalOpen(true);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                >
                                  <UserPlus className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Add Contact</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setOpenRowActionId(null);
                                    setSelectedAccountForAction(client);
                                    setIsAddTaskModalOpen(true);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                >
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Add Task</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setOpenRowActionId(null);
                                    setSelectedAccountForAction(client);
                                    setIsAddNoteModalOpen(true);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                >
                                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Add Note</span>
                                </button>
                              </ActionDropdownPanel>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-5 py-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                Showing 1 - {clients.length} of {pagination.total} accounts
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span>Rows per page:</span>
                  <select
                    value={pagination.limit}
                    onChange={(e) =>
                      setPagination((p) => ({ ...p, limit: Number(e.target.value), page: 1 }))
                    }
                    className="border border-slate-200 rounded px-1.5 py-0.5 text-xs bg-white focus:outline-hidden"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    disabled={pagination.page <= 1}
                    onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
                    className="p-1 rounded hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {Array.from({ length: pagination.pages || 1 }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      onClick={() => setPagination((p) => ({ ...p, page: pageNum }))}
                      className={`w-7 h-7 rounded text-xs font-semibold ${
                        pagination.page === pageNum
                          ? 'bg-blue-600 text-white'
                          : 'hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}

                  <button
                    disabled={pagination.page >= pagination.pages}
                    onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                    className="p-1 rounded hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* -------------------------------------------------------------------
            5. RIGHT-SIDE PREVIEW DRAWER (When row or checkbox is selected)
            ------------------------------------------------------------------- */}
        {activeDrawerAccount && (
          <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200/90 shadow-md p-4 space-y-4 animate-in slide-in-from-right-4 duration-200 sticky top-4">
            {/* Drawer Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                    {activeDrawerAccount.clientCode}
                  </span>
                  {renderStatusBadge(activeDrawerAccount.status)}
                </div>
                <h3 className="font-bold text-navy-900 text-sm leading-snug">
                  {activeDrawerAccount.companyName}
                </h3>
                <p className="text-xs text-slate-500">{activeDrawerAccount.industry} • {activeDrawerAccount.location}</p>
              </div>
              <button
                onClick={() => setActiveDrawerAccount(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">ACV</span>
                <span className="font-bold text-slate-800">
                  ₹{(activeDrawerAccount.annualContractValueRupees || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Health</span>
                <span className="font-bold text-emerald-700">
                  {activeDrawerAccount.accountHealth} ({activeDrawerAccount.healthScore || 85}%)
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Renewal</span>
                <span className="font-semibold text-slate-700">
                  {activeDrawerAccount.renewalDate
                    ? new Date(activeDrawerAccount.renewalDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: '2-digit',
                        year: 'numeric',
                      })
                    : 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Owner</span>
                <span className="font-semibold text-slate-700 truncate block">
                  {activeDrawerAccount.accountOwnerName}
                </span>
              </div>
            </div>

            {/* Primary Contact */}
            {activeDrawerAccount.contacts && activeDrawerAccount.contacts.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wider block">
                  Key Contact Person
                </span>
                <div className="p-2.5 rounded-lg border border-slate-200/80 space-y-1 bg-white">
                  <span className="font-semibold text-slate-800 block">
                    {activeDrawerAccount.contacts[0].fullName}
                  </span>
                  <span className="text-slate-500 text-[11px] block">
                    {activeDrawerAccount.contacts[0].designation || 'Stakeholder'}
                  </span>
                  <div className="flex items-center gap-1.5 text-slate-600 text-[11px] pt-1">
                    <Mail className="w-3 h-3 text-slate-400" />
                    <span className="truncate">{activeDrawerAccount.contacts[0].email}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                    <Phone className="w-3 h-3 text-slate-400" />
                    <span>{activeDrawerAccount.contacts[0].phone}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Requirements / Directives */}
            {activeDrawerAccount.requirementsSummary && (
              <div className="space-y-1 text-xs">
                <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wider block">
                  Account Directives
                </span>
                <p className="text-slate-600 text-[11px] leading-relaxed bg-slate-50 p-2 rounded-lg border border-slate-100">
                  {activeDrawerAccount.requirementsSummary}
                </p>
              </div>
            )}

            {/* Direct Action Buttons */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <Link
                href={`/clients/${activeDrawerAccount._id}`}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-colors"
              >
                <span>View Full Account Details</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedAccountForAction(activeDrawerAccount);
                    setIsEditModalOpen(true);
                  }}
                  className="text-xs"
                >
                  <Edit3 className="w-3 h-3 mr-1" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedAccountForAction(activeDrawerAccount);
                    setIsStatusModalOpen(true);
                  }}
                  className="text-xs"
                >
                  <RotateCcw className="w-3 h-3 mr-1" />
                  Status
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedAccountForAction(activeDrawerAccount);
                    setIsAddTaskModalOpen(true);
                  }}
                  className="text-xs"
                >
                  <Clock className="w-3 h-3 mr-1" />
                  + Task
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedAccountForAction(activeDrawerAccount);
                    setIsAddNoteModalOpen(true);
                  }}
                  className="text-xs"
                >
                  <FileText className="w-3 h-3 mr-1" />
                  + Note
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ---------------------------------------------------------------------
          MODALS
          --------------------------------------------------------------------- */}
      <CreateAccountModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          loadClients();
          loadKpis();
        }}
      />

      <CreateAccountModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedAccountForAction(null);
        }}
        onSuccess={() => {
          loadClients();
          loadKpis();
        }}
        accountToEdit={selectedAccountForAction}
      />

      <AdvancedFiltersModal
        isOpen={isAdvancedFiltersOpen}
        onClose={() => setIsAdvancedFiltersOpen(false)}
        filters={advancedFilters}
        onApply={(newFilters) => {
          setAdvancedFilters(newFilters);
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        onReset={() => {
          setAdvancedFilters({
            status: 'All',
            accountHealth: 'All',
            industry: 'All',
            location: '',
            ownerName: 'All',
          });
          setPagination((p) => ({ ...p, page: 1 }));
        }}
      />

      <ImportAccountsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => {
          loadClients();
          loadKpis();
        }}
      />

      <ChangeAccountStatusModal
        isOpen={isStatusModalOpen}
        onClose={() => {
          setIsStatusModalOpen(false);
          setSelectedAccountForAction(null);
        }}
        onSuccess={() => {
          loadClients();
          loadKpis();
        }}
        client={selectedAccountForAction}
      />

      <AddContactModal
        isOpen={isAddContactModalOpen}
        onClose={() => {
          setIsAddContactModalOpen(false);
          setSelectedAccountForAction(null);
        }}
        onSuccess={() => {
          loadClients();
        }}
        client={selectedAccountForAction}
      />

      <AddTaskModal
        isOpen={isAddTaskModalOpen}
        onClose={() => {
          setIsAddTaskModalOpen(false);
          setSelectedAccountForAction(null);
        }}
        onSuccess={() => {
          loadClients();
        }}
        client={selectedAccountForAction}
      />

      <AddNoteModal
        isOpen={isAddNoteModalOpen}
        onClose={() => {
          setIsAddNoteModalOpen(false);
          setSelectedAccountForAction(null);
        }}
        onSuccess={() => {
          loadClients();
        }}
        client={selectedAccountForAction}
      />

      {/* Add Account Type Modal (Image Reference 2) */}
      <AddAccountTypeModal
        isOpen={isAddAccountTypeOpen}
        onClose={() => setIsAddAccountTypeOpen(false)}
        onAdd={handleAddAccountType}
      />

      {/* Save Client View Modal (Image Reference 2) */}
      <SaveClientViewModal
        isOpen={isSaveViewOpen}
        onClose={() => setIsSaveViewOpen(false)}
        onSave={handleSaveView}
      />
    </div>
  );
}

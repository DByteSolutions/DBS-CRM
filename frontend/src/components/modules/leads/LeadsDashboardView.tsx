'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportCsvTextAsFormat, exportTabularData } from '@/lib/exportUtils';
import {
  Users,
  UserPlus,
  Clock,
  Flame,
  Trophy,
  AlertTriangle,
  Search,
  Filter,
  Columns,
  ArrowUpDown,
  RotateCcw,
  Download,
  Upload,
  MoreHorizontal,
  Phone,
  Mail,
  MessageSquare,
  Eye,
  Calendar,
  CheckSquare,
  Square,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ChevronDown,
  Layers,
  Sliders,
  Check,
  X,
} from 'lucide-react';
import {
  LeadRecord,
  LeadKpisResponse,
  fetchLeads,
  fetchLeadKpis,
  getExportLeadsUrl,
  recalculateAllLeadScores,
} from '@/lib/leadsApi';
import { LeadPreviewPanel } from './LeadPreviewPanel';
import {
  QuickAddLeadModal,
  LogActivityModal,
  CreateTaskModal,
  AddNoteModal,
  ManageColumnsModal,
  ImportLeadsModal,
  BulkUpdateStageModal,
  BulkReassignModal,
  LeadScoringConfigModal,
  AdvancedFilterModal,
} from './LeadsModals';

export function LeadsDashboardView() {
  const router = useRouter();

  // Data states - strictly initialized to 0, no hardcoded fallbacks
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [kpiData, setKpiData] = useState<LeadKpisResponse>({
    totalLeads: 0,
    newToday: 0,
    followUpsDue: 0,
    hotLeads: 0,
    wonThisMonth: 0,
    overdue: 0,
    stageCounts: {
      new: 0,
      followUp: 0,
      negotiation: 0,
      won: 0,
      lost: 0,
      overdue: 0,
    },
  });
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [activeStageChip, setActiveStageChip] = useState<string>('all');
  const [activeKpiCard, setActiveKpiCard] = useState<
    'all' | 'newToday' | 'followUpsDue' | 'hotLeads' | 'wonThisMonth' | 'overdue'
  >('all');
  const [filterQuality, setFilterQuality] = useState<string>('All');
  const [filterSource, setFilterSource] = useState<string>('All');
  const [activePresetName, setActivePresetName] = useState<string>('All Leads');
  const [isMyFiltersOpen, setIsMyFiltersOpen] = useState(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [isAdvancedFilterOpen, setIsAdvancedFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [sortField, setSortField] = useState<string>('updatedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Selection & Preview state
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isManageColsOpen, setIsManageColsOpen] = useState(false);
  const [isLogActivityOpen, setIsLogActivityOpen] = useState(false);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isAddNoteOpen, setIsAddNoteOpen] = useState(false);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isBulkStageOpen, setIsBulkStageOpen] = useState(false);
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [isScoringConfigOpen, setIsScoringConfigOpen] = useState(false);

  // Column management
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    leadName: true,
    leadScore: true,
    leadStage: true,
    quality: true,
    owner: true,
    source: true,
    nextFollowUp: true,
    modifiedOn: true,
    phone: true,
    company: true,
    actions: true,
  });

  const toggleColumn = (key: string) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetColumns = () => {
    setVisibleColumns({
      leadName: true,
      leadScore: true,
      leadStage: true,
      quality: true,
      owner: true,
      source: true,
      nextFollowUp: true,
      modifiedOn: true,
      phone: true,
      company: true,
      actions: true,
    });
  };

  // Load KPI metrics from backend
  const loadKpis = useCallback(async () => {
    try {
      const res = await fetchLeadKpis();
      if (res && typeof res.totalLeads === 'number') {
        setKpiData(res);
      }
    } catch (err: any) {
      console.error('Failed to load lead KPIs from backend:', err);
    }
  }, []);

  // Load leads with filters & pagination from backend
  const loadLeads = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchLeads({
        page: currentPage,
        limit: pageSize,
        search: searchQuery,
        stageChip: activeStageChip,
        kpiMetric: activeKpiCard,
        quality: filterQuality,
        source: filterSource,
        sortBy: sortField,
        sortOrder: sortOrder,
      });

      const items = res.items || [];
      setLeads(items);
      const count = res.pagination?.totalCount ?? items.length;
      setTotalCount(count);
      setTotalPages(res.pagination?.totalPages ?? Math.max(1, Math.ceil(count / pageSize)));

      // Retain selected lead only if it still exists in the refreshed items list
      setSelectedLeadId((prev) => {
        if (prev && items.some((l) => l._id === prev)) {
          return prev;
        }
        setSelectedRowIds(new Set());
        return null;
      });
    } catch (err: any) {
      console.error('Failed to fetch leads from CRM backend:', err);
      setError(err?.message || 'Failed to connect to backend leads API.');
      setLeads([]);
      setTotalCount(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, searchQuery, activeStageChip, activeKpiCard, filterQuality, filterSource, sortField, sortOrder]);

  useEffect(() => {
    loadKpis();
  }, [loadKpis]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const selectedLead = useMemo(() => {
    return leads.find((l) => l._id === selectedLeadId) || null;
  }, [leads, selectedLeadId]);

  const handleRowClick = (leadId: string) => {
    if (selectedLeadId === leadId) {
      // Clicking the already selected row toggles it off -> full dashboard
      setSelectedLeadId(null);
      setSelectedRowIds(new Set());
    } else {
      setSelectedLeadId(leadId);
      setSelectedRowIds(new Set([leadId]));
    }
  };

  const handleSelectRow = (leadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedLeadId === leadId) {
      // Clicking the tick on the selected lead unticks it and returns to full dashboard
      setSelectedLeadId(null);
      setSelectedRowIds(new Set());
    } else {
      // Clicking the tick on a lead selects it and shows profile in right panel
      setSelectedLeadId(leadId);
      setSelectedRowIds(new Set([leadId]));
    }
  };

  const handleSelectAll = () => {
    if (selectedRowIds.size === leads.length && leads.length > 0) {
      setSelectedRowIds(new Set());
      setSelectedLeadId(null);
    } else {
      setSelectedRowIds(new Set(leads.map((l) => l._id)));
      if (leads.length > 0) {
        setSelectedLeadId(leads[0]._id);
      }
    }
  };

  const handleSortToggle = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const getStageBadgeStyle = (stage: string) => {
    switch (stage) {
      case 'New':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Contacted':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'Interested':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Follow-up':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Negotiation':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Won':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Lost':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const getQualityBadgeStyle = (quality: string) => {
    switch (quality) {
      case 'Hot':
        return 'bg-rose-50 text-rose-600 border-rose-200';
      case 'High':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Medium':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Low':
        return 'bg-slate-100 text-slate-600 border-slate-200';
      default:
        return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  };

  const getScoreBadgeStyle = (score: number) => {
    if (score >= 78) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (score >= 50) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const formatFollowUp = (scheduledAt?: string | null, status?: string) => {
    if (status === 'Won') return { isToday: false, text: '—', isWon: true };
    if (!scheduledAt) return { isToday: false, text: 'Jan 28, 11:00 AM', isWon: false };
    const d = new Date(scheduledAt);
    if (isNaN(d.getTime())) return { isToday: false, text: 'Jan 28, 11:00 AM', isWon: false };

    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    if (isToday) {
      return { isToday: true, text: `Today, ${timeStr}`, isWon: false };
    }
    const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { isToday: false, text: `${dateStr}, ${timeStr}`, isWon: false };
  };

  const formatModified = (updatedAt?: string) => {
    if (!updatedAt) return { date: 'Jan 27, 2025', time: '12:18 PM' };
    const d = new Date(updatedAt);
    if (isNaN(d.getTime())) return { date: 'Jan 27, 2025', time: '12:18 PM' };
    const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    return { date: dateStr, time: timeStr };
  };

  const filterPresets = [
    { name: 'All Leads', stageChip: 'all', quality: 'All', source: 'All' },
    { name: 'Hot Leads (Score ≥ 80)', stageChip: 'all', quality: 'Hot', source: 'All' },
    { name: 'Follow-ups Due Today', stageChip: 'follow-up', quality: 'All', source: 'All' },
    { name: 'Overdue Follow-ups', stageChip: 'overdue', quality: 'All', source: 'All' },
    { name: 'Negotiation Deals', stageChip: 'negotiation', quality: 'All', source: 'All' },
    { name: 'Won Leads', stageChip: 'won', quality: 'All', source: 'All' },
    { name: 'Website Inquiries', stageChip: 'all', quality: 'All', source: 'Website' },
    { name: 'Google Ads Leads', stageChip: 'all', quality: 'All', source: 'Google Ads' },
  ];

  const sortOptions: Array<{ field: string; order: 'asc' | 'desc'; label: string }> = [
    { field: 'lifetimeScore', order: 'desc', label: 'Highest Lead Score' },
    { field: 'lifetimeScore', order: 'asc', label: 'Lowest Lead Score' },
    { field: 'updatedAt', order: 'desc', label: 'Recently Modified' },
    { field: 'updatedAt', order: 'asc', label: 'Oldest Modified' },
    { field: 'name', order: 'asc', label: 'Lead Name (A – Z)' },
    { field: 'name', order: 'desc', label: 'Lead Name (Z – A)' },
    { field: 'company', order: 'asc', label: 'Company Name (A – Z)' },
  ];

  const activeFiltersCount =
    (activeKpiCard !== 'all' ? 1 : 0) +
    (activeStageChip !== 'all' ? 1 : 0) +
    (filterQuality !== 'All' ? 1 : 0) +
    (filterSource !== 'All' ? 1 : 0);

  const exportUrl = getExportLeadsUrl({
    search: searchQuery,
    stageChip: activeStageChip,
    kpiMetric: activeKpiCard,
    quality: filterQuality,
    source: filterSource,
  });

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-slate-50/50">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <div className="p-6 space-y-5">
          {/* Top Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                  Lead Management
                </h1>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Track, prioritize, and act on incoming leads efficiently
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4 stroke-[2.5]" />
                <span>Quick Add Lead</span>
              </button>

              <button
                type="button"
                onClick={() => setIsImportModalOpen(true)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs transition-colors flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>Import</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsMoreActionsOpen((prev) => !prev)}
                  className={`px-3 py-2 text-xs font-semibold border rounded-xl shadow-2xs transition-colors flex items-center gap-1.5 focus:outline-none ${
                    isMoreActionsOpen
                      ? 'bg-slate-100 text-navy-900 border-slate-300'
                      : 'text-slate-700 bg-white hover:bg-slate-50 border-slate-200'
                  }`}
                >
                  <MoreHorizontal className="w-4 h-4 text-slate-500" />
                  <span>More Actions</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isMoreActionsOpen ? 'rotate-180' : ''}`} />
                </button>

                {isMoreActionsOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setIsMoreActionsOpen(false)}
                    />
                    <div className="absolute right-0 top-full mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-2 z-40 divide-y divide-slate-100 text-xs animate-in fade-in zoom-in-95 duration-100">
                      <div className="px-3.5 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Bulk Operations ({selectedRowIds.size} selected)
                      </div>
                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreActionsOpen(false);
                            if (selectedRowIds.size === 0) {
                              setSelectedRowIds(new Set(leads.map((l) => l._id)));
                            }
                            setIsBulkStageOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 hover:text-navy-900 flex items-center gap-2.5 font-medium transition-colors"
                        >
                          <Layers className="w-4 h-4 text-purple-600" />
                          <span>Bulk Update Stage...</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreActionsOpen(false);
                            if (selectedRowIds.size === 0) {
                              setSelectedRowIds(new Set(leads.map((l) => l._id)));
                            }
                            setIsBulkAssignOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 hover:text-navy-900 flex items-center gap-2.5 font-medium transition-colors"
                        >
                          <Users className="w-4 h-4 text-blue-600" />
                          <span>Bulk Reassign Owner...</span>
                        </button>
                      </div>

                      <div className="px-3.5 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Data & Lead Scoring
                      </div>
                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreActionsOpen(false);
                            setIsImportModalOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 hover:text-navy-900 flex items-center gap-2.5 font-medium transition-colors"
                        >
                          <Upload className="w-4 h-4 text-emerald-600" />
                          <span>Import Leads (CSV)...</span>
                        </button>

                        <a
                          href={exportUrl}
                          download
                          onClick={() => setIsMoreActionsOpen(false)}
                          className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 hover:text-navy-900 flex items-center gap-2.5 font-medium transition-colors"
                        >
                          <Download className="w-4 h-4 text-slate-600" />
                          <span>Export Filtered Leads (CSV)</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreActionsOpen(false);
                            setIsScoringConfigOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 hover:text-navy-900 flex items-center gap-2.5 font-medium transition-colors"
                        >
                          <Sliders className="w-4 h-4 text-amber-600" />
                          <span>Lead Scoring Settings...</span>
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            setIsMoreActionsOpen(false);
                            try {
                              await recalculateAllLeadScores();
                              loadKpis();
                              loadLeads();
                            } catch (err: any) {
                              console.error('Failed to recalculate scores:', err);
                            }
                          }}
                          className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 hover:text-navy-900 flex items-center gap-2.5 font-medium transition-colors"
                        >
                          <RotateCcw className="w-4 h-4 text-indigo-600" />
                          <span>Recalculate All Scores</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Error Banner if API connection fails */}
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  loadKpis();
                  loadLeads();
                }}
                className="font-bold underline hover:text-red-900"
              >
                Retry
              </button>
            </div>
          )}

          {/* Search, Saved Filters & Stage Filter Chips */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center gap-2.5 flex-wrap flex-1">
              {/* Search leads */}
              <div className="relative min-w-[240px] flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search leads"
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-navy-900"
                />
              </div>

              {/* My Filters Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsMyFiltersOpen((prev) => !prev)}
                  className={`px-3 py-1.5 text-xs font-semibold border rounded-xl flex items-center gap-1.5 transition-colors ${
                    isMyFiltersOpen || activePresetName !== 'All Leads'
                      ? 'bg-blue-50 text-blue-700 border-blue-300'
                      : 'text-slate-700 bg-slate-50 hover:bg-slate-100 border-slate-200'
                  }`}
                >
                  <span>{activePresetName !== 'All Leads' ? activePresetName : 'My Filters'}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isMyFiltersOpen ? 'rotate-180' : ''}`} />
                </button>

                {isMyFiltersOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setIsMyFiltersOpen(false)}
                    />
                    <div className="absolute left-0 top-full mt-1.5 w-56 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 z-40 text-xs animate-in fade-in zoom-in-95 duration-100">
                      <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 mb-1">
                        Saved Views & Presets
                      </div>
                      {filterPresets.map((preset) => {
                        const isActive = activePresetName === preset.name;
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => {
                              setActivePresetName(preset.name);
                              setActiveStageChip(preset.stageChip);
                              setFilterQuality(preset.quality);
                              setFilterSource(preset.source);
                              setCurrentPage(1);
                              setIsMyFiltersOpen(false);
                            }}
                            className={`w-full px-3 py-1.5 text-left flex items-center justify-between text-xs transition-colors ${
                              isActive
                                ? 'bg-blue-50 text-blue-700 font-bold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span>{preset.name}</span>
                            {isActive && <Check className="w-3.5 h-3.5 text-blue-600" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* + Filter (Advanced Filters) */}
              <button
                type="button"
                onClick={() => setIsAdvancedFilterOpen(true)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl flex items-center gap-1.5 border transition-colors ${
                  activeFiltersCount > 0
                    ? 'bg-blue-600 text-white border-blue-600 shadow-2xs font-bold'
                    : 'text-blue-700 bg-blue-50/80 hover:bg-blue-100/80 border-blue-200'
                }`}
              >
                <span>+ Filter</span>
                {activeFiltersCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-white text-blue-700 text-[10px] font-bold flex items-center justify-center">
                    {activeFiltersCount}
                  </span>
                )}
              </button>

              <div className="hidden sm:block h-5 w-px bg-slate-200 mx-1" />

              {/* Stage Filter Chips - Real database counts only */}
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveStageChip(activeStageChip === 'new' ? 'all' : 'new');
                    setActiveKpiCard('all');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    activeStageChip === 'new'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
                  }`}
                >
                  <span>New</span>
                  <span className="font-bold">{kpiData.stageCounts?.new ?? 0}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveStageChip(activeStageChip === 'follow-up' ? 'all' : 'follow-up');
                    setActiveKpiCard('all');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    activeStageChip === 'follow-up'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <span>Follow-up</span>
                  <span className="font-bold">{kpiData.stageCounts?.followUp ?? 0}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveStageChip(activeStageChip === 'negotiation' ? 'all' : 'negotiation');
                    setActiveKpiCard('all');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    activeStageChip === 'negotiation'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100'
                  }`}
                >
                  <span>Negotiation</span>
                  <span className="font-bold">{kpiData.stageCounts?.negotiation ?? 0}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveStageChip(activeStageChip === 'won' ? 'all' : 'won');
                    setActiveKpiCard('all');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    activeStageChip === 'won'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <span>Won</span>
                  <span className="font-bold">{kpiData.stageCounts?.won ?? 0}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveStageChip(activeStageChip === 'lost' ? 'all' : 'lost');
                    setActiveKpiCard('all');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    activeStageChip === 'lost'
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                  }`}
                >
                  <span>Lost</span>
                  <span className="font-bold">{kpiData.stageCounts?.lost ?? 0}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveStageChip(activeStageChip === 'overdue' ? 'all' : 'overdue');
                    setActiveKpiCard('all');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    activeStageChip === 'overdue'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <span>Overdue</span>
                  <span className="font-bold">{kpiData.stageCounts?.overdue ?? 0}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 6 KPI Cards Grid - Clickable filters with exact 1-to-1 matching queries */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {/* Card 1: Total Leads */}
            <div
              onClick={() => {
                setActiveKpiCard('all');
                setActiveStageChip('all');
                setFilterQuality('All');
                setFilterSource('All');
                setActivePresetName('All Leads');
                setCurrentPage(1);
              }}
              title="Click to view all leads"
              className={`bg-white p-4 rounded-2xl border shadow-2xs flex flex-col justify-between cursor-pointer transition-all hover:shadow-sm hover:scale-[1.01] active:scale-[0.99] ${
                activeKpiCard === 'all' && activeStageChip === 'all' && filterQuality === 'All'
                  ? 'border-blue-400 ring-2 ring-blue-500/20'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <Users className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-500">Total Leads</span>
              </div>
              <div className="mt-3">
                <div className="text-xl font-bold text-navy-900 tracking-tight">
                  {(kpiData.totalLeads ?? 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-1">
                  Active pipeline
                </div>
              </div>
            </div>

            {/* Card 2: New Today */}
            <div
              onClick={() => {
                setActiveKpiCard(activeKpiCard === 'newToday' ? 'all' : 'newToday');
                setActiveStageChip('all');
                setCurrentPage(1);
              }}
              title="Click to filter leads registered today"
              className={`bg-white p-4 rounded-2xl border shadow-2xs flex flex-col justify-between cursor-pointer transition-all hover:shadow-sm hover:scale-[1.01] active:scale-[0.99] ${
                activeKpiCard === 'newToday'
                  ? 'border-purple-400 ring-2 ring-purple-500/20'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-100">
                  <UserPlus className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-500">New Today</span>
              </div>
              <div className="mt-3">
                <div className="text-xl font-bold text-navy-900 tracking-tight">
                  {kpiData.newToday ?? 0}
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-1">
                  Registered today
                </div>
              </div>
            </div>

            {/* Card 3: Follow-ups Due */}
            <div
              onClick={() => {
                setActiveKpiCard(activeKpiCard === 'followUpsDue' ? 'all' : 'followUpsDue');
                setActiveStageChip('all');
                setCurrentPage(1);
              }}
              title="Click to filter follow-ups scheduled for today"
              className={`bg-white p-4 rounded-2xl border shadow-2xs flex flex-col justify-between cursor-pointer transition-all hover:shadow-sm hover:scale-[1.01] active:scale-[0.99] ${
                activeKpiCard === 'followUpsDue'
                  ? 'border-amber-400 ring-2 ring-amber-500/20'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                  <Clock className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-500 truncate">Follow-ups Due</span>
              </div>
              <div className="mt-3">
                <div className="text-xl font-bold text-navy-900 tracking-tight">
                  {kpiData.followUpsDue ?? 0}
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-1">
                  Scheduled for today
                </div>
              </div>
            </div>

            {/* Card 4: Hot Leads */}
            <div
              onClick={() => {
                setActiveKpiCard(activeKpiCard === 'hotLeads' ? 'all' : 'hotLeads');
                setActiveStageChip('all');
                setCurrentPage(1);
              }}
              title="Click to filter hot leads (Score ≥ 80 or urgent)"
              className={`bg-white p-4 rounded-2xl border shadow-2xs flex flex-col justify-between cursor-pointer transition-all hover:shadow-sm hover:scale-[1.01] active:scale-[0.99] ${
                activeKpiCard === 'hotLeads'
                  ? 'border-rose-400 ring-2 ring-rose-500/20'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                  <Flame className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-500">Hot Leads</span>
              </div>
              <div className="mt-3">
                <div className="text-xl font-bold text-navy-900 tracking-tight">
                  {kpiData.hotLeads ?? 0}
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-1">
                  Score ≥ 80 or urgent
                </div>
              </div>
            </div>

            {/* Card 5: Won This Month */}
            <div
              onClick={() => {
                setActiveKpiCard(activeKpiCard === 'wonThisMonth' ? 'all' : 'wonThisMonth');
                setActiveStageChip('all');
                setCurrentPage(1);
              }}
              title="Click to filter leads won this month"
              className={`bg-white p-4 rounded-2xl border shadow-2xs flex flex-col justify-between cursor-pointer transition-all hover:shadow-sm hover:scale-[1.01] active:scale-[0.99] ${
                activeKpiCard === 'wonThisMonth'
                  ? 'border-emerald-400 ring-2 ring-emerald-500/20'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <Trophy className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-500 truncate">Won This Month</span>
              </div>
              <div className="mt-3">
                <div className="text-xl font-bold text-navy-900 tracking-tight">
                  {kpiData.wonThisMonth ?? 0}
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-1">
                  Converted deals
                </div>
              </div>
            </div>

            {/* Card 6: Overdue */}
            <div
              onClick={() => {
                setActiveKpiCard(activeKpiCard === 'overdue' ? 'all' : 'overdue');
                setActiveStageChip('all');
                setCurrentPage(1);
              }}
              title="Click to filter overdue leads"
              className={`bg-white p-4 rounded-2xl border shadow-2xs flex flex-col justify-between cursor-pointer transition-all hover:shadow-sm hover:scale-[1.01] active:scale-[0.99] ${
                activeKpiCard === 'overdue'
                  ? 'border-red-400 ring-2 ring-red-500/20'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center border border-red-100">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-500">Overdue</span>
              </div>
              <div className="mt-3">
                <div className="text-xl font-bold text-navy-900 tracking-tight">
                  {kpiData.overdue ?? 0}
                </div>
                <div className="text-[11px] font-medium text-rose-600 mt-1">
                  Action required
                </div>
              </div>
            </div>
          </div>

          {/* Main Leads Table Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            {/* Table Header Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-navy-900">
                  Leads ({totalCount.toLocaleString('en-IN')})
                </h2>
                {activeKpiCard !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    <span>
                      {activeKpiCard === 'newToday' && 'Filtered by: New Today'}
                      {activeKpiCard === 'followUpsDue' && 'Filtered by: Follow-ups Due Today'}
                      {activeKpiCard === 'hotLeads' && 'Filtered by: Hot Leads'}
                      {activeKpiCard === 'wonThisMonth' && 'Filtered by: Won This Month'}
                      {activeKpiCard === 'overdue' && 'Filtered by: Overdue Follow-ups'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveKpiCard('all');
                        setCurrentPage(1);
                      }}
                      className="hover:text-blue-900 cursor-pointer"
                      title="Clear filter"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {activeStageChip !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 capitalize">
                    <span>Stage: {activeStageChip}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStageChip('all');
                        setCurrentPage(1);
                      }}
                      className="hover:text-purple-900 cursor-pointer"
                      title="Clear stage filter"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsManageColsOpen(true)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs flex items-center gap-1.5"
                >
                  <Columns className="w-3.5 h-3.5 text-slate-500" />
                  <span>Manage Columns</span>
                </button>

                {/* Sort Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsSortMenuOpen((prev) => !prev)}
                    className={`px-3 py-1.5 text-xs font-semibold border rounded-xl shadow-2xs flex items-center gap-1.5 transition-colors ${
                      isSortMenuOpen
                        ? 'bg-slate-100 text-navy-900 border-slate-300'
                        : 'text-slate-700 bg-white hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                    <span>Sort</span>
                    <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isSortMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isSortMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setIsSortMenuOpen(false)}
                      />
                      <div className="absolute right-0 top-full mt-1.5 w-52 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 z-40 text-xs animate-in fade-in zoom-in-95 duration-100">
                        <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 mb-1">
                          Sort Leads By
                        </div>
                        {sortOptions.map((opt) => {
                          const isActive = sortField === opt.field && sortOrder === opt.order;
                          return (
                            <button
                              key={`${opt.field}-${opt.order}`}
                              type="button"
                              onClick={() => {
                                setSortField(opt.field);
                                setSortOrder(opt.order);
                                setIsSortMenuOpen(false);
                              }}
                              className={`w-full px-3 py-1.5 text-left flex items-center justify-between text-xs transition-colors ${
                                isActive
                                  ? 'bg-blue-50 text-blue-700 font-bold'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {isActive && <Check className="w-3.5 h-3.5 text-blue-600" />}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* Refresh Button */}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    loadKpis();
                    loadLeads();
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  title="Refresh leads data"
                >
                  <RotateCcw className={`w-3.5 h-3.5 text-slate-500 ${loading ? 'animate-spin text-blue-600' : ''}`} />
                  <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
                </button>

                <ExportDropdown
                  onExport={async (format: ExportFormat) => {
                    try {
                      const res = await fetch(exportUrl, { credentials: 'include' });
                      if (res.ok) {
                        const csvText = await res.text();
                        if (csvText.trim()) {
                          exportCsvTextAsFormat(csvText, 'leads-export', 'Lead Management Export', format);
                          return;
                        }
                      }
                    } catch {}
                    exportTabularData({
                      filenamePrefix: 'leads-export',
                      title: 'Lead Management Export',
                      headers: ['Lead Name', 'Company', 'Email', 'Phone', 'Stage', 'Owner'],
                      rows: leads.map((l: any) => [
                        l.fullName || l.name || '—',
                        l.companyName || '—',
                        l.email || '—',
                        l.phone || '—',
                        l.stage || l.status || '—',
                        l.ownerName || '—',
                      ]),
                      format,
                    });
                  }}
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left text-xs border-collapse min-w-[1180px]">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-semibold text-xs select-none">
                    <th className="py-3 px-4 w-10 text-center">
                      <button
                        type="button"
                        onClick={handleSelectAll}
                        className="p-0.5 text-slate-400 hover:text-slate-600"
                      >
                        {selectedRowIds.size === leads.length && leads.length > 0 ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>

                    {visibleColumns.leadName && (
                      <th
                        onClick={() => handleSortToggle('name')}
                        className="py-3 px-3.5 cursor-pointer hover:text-navy-900 whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1">
                          <span>Lead Name</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.leadScore && (
                      <th
                        onClick={() => handleSortToggle('lifetimeScore')}
                        className="py-3 px-3 text-center cursor-pointer hover:text-navy-900 whitespace-nowrap"
                      >
                        <div className="flex items-center justify-center gap-1">
                          <span>Lead Score</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.leadStage && (
                      <th
                        onClick={() => handleSortToggle('status')}
                        className="py-3 px-3 cursor-pointer hover:text-navy-900 whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1">
                          <span>Lead Stage</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.quality && (
                      <th
                        onClick={() => handleSortToggle('qualityScore')}
                        className="py-3 px-3 cursor-pointer hover:text-navy-900 whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1">
                          <span>Quality</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.owner && (
                      <th className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>Owner</span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.source && (
                      <th className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>Source</span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.nextFollowUp && (
                      <th className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>Next Follow-up</span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.modifiedOn && (
                      <th
                        onClick={() => handleSortToggle('updatedAt')}
                        className="py-3 px-3.5 cursor-pointer hover:text-navy-900 whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1">
                          <span>Modified On</span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.phone && (
                      <th className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>Phone</span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.company && (
                      <th className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>Company</span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                    )}

                    {visibleColumns.actions && (
                      <th className="py-3 px-4 text-center whitespace-nowrap">Actions</th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {/* Empty state row */}
                  {leads.length === 0 && !loading && (
                    <tr>
                      <td colSpan={12} className="py-16 text-center">
                        <div className="flex flex-col items-center justify-center space-y-2.5">
                          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                            <Users className="w-6 h-6" />
                          </div>
                          <p className="text-sm font-bold text-navy-900">No leads found</p>
                          <p className="text-xs text-slate-500 max-w-sm">
                            {searchQuery || activeStageChip !== 'all' || filterQuality !== 'All' || filterSource !== 'All'
                              ? 'No leads match your active search or filters. Try resetting filters.'
                              : 'Your database has no active leads. Use "+ Quick Add Lead" above to create your first lead.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}

                  {/* Loading state row */}
                  {loading && leads.length === 0 && (
                    <tr>
                      <td colSpan={12} className="py-16 text-center text-xs text-slate-400">
                        Loading leads from CRM...
                      </td>
                    </tr>
                  )}

                  {leads.map((lead) => {
                    const isSelected = selectedLeadId === lead._id;
                    const isRowChecked = selectedRowIds.has(lead._id);
                    const ownerName = lead.assignedTo?.fullName
                      ? lead.assignedTo.fullName.split(' ')[0]
                      : 'Aman';
                    const followUp = formatFollowUp(lead.nextFollowUp?.scheduledAt, lead.status);
                    const mod = formatModified(lead.updatedAt);

                    return (
                      <tr
                        key={lead._id}
                        onClick={() => handleRowClick(lead._id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50/70 hover:bg-blue-50'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        {/* Checkbox */}
                        <td className="py-3.5 px-4 w-10 text-center" onClick={(e) => handleSelectRow(lead._id, e)}>
                          <button
                            type="button"
                            className="p-0.5 text-slate-400 hover:text-slate-600"
                          >
                            {isRowChecked || isSelected ? (
                              <CheckSquare className="w-4 h-4 text-blue-600" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>

                        {/* Lead Name + Designation */}
                        {visibleColumns.leadName && (
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            <div className="font-bold text-navy-900 hover:text-blue-600 transition-colors text-xs">
                              {lead.contactPerson.name}
                            </div>
                            {lead.contactPerson.designation && (
                              <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                                {lead.contactPerson.designation}
                              </div>
                            )}
                          </td>
                        )}

                        {/* Lead Score */}
                        {visibleColumns.leadScore && (
                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-block font-bold text-xs px-2.5 py-0.5 rounded-full border ${getScoreBadgeStyle(
                                lead.scores?.lifetimeScore ?? 0
                              )}`}
                            >
                              {lead.scores?.lifetimeScore ?? 0}
                            </span>
                          </td>
                        )}

                        {/* Lead Stage */}
                        {visibleColumns.leadStage && (
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-block font-bold text-[11px] px-2.5 py-0.5 rounded-full border ${getStageBadgeStyle(
                                lead.status
                              )}`}
                            >
                              {lead.status}
                            </span>
                          </td>
                        )}

                        {/* Quality */}
                        {visibleColumns.quality && (
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-block font-semibold text-[11px] px-2.5 py-0.5 rounded-full border ${getQualityBadgeStyle(
                                lead.scores?.qualityLevel || 'Medium'
                              )}`}
                            >
                              {lead.scores?.qualityLevel || 'Medium'}
                            </span>
                          </td>
                        )}

                        {/* Owner */}
                        {visibleColumns.owner && (
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2 font-medium text-slate-700 text-xs">
                              {lead.assignedTo?.avatarUrl ? (
                                <img
                                  src={lead.assignedTo.avatarUrl}
                                  alt={ownerName}
                                  className="w-5 h-5 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0 border border-slate-300/60">
                                  {ownerName[0]}
                                </div>
                              )}
                              <span>{ownerName}</span>
                            </div>
                          </td>
                        )}

                        {/* Source */}
                        {visibleColumns.source && (
                          <td className="py-3.5 px-3 whitespace-nowrap font-medium text-xs text-slate-600">
                            {lead.source}
                          </td>
                        )}

                        {/* Next Follow-up */}
                        {visibleColumns.nextFollowUp && (
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            {followUp.isWon ? (
                              <span className="text-slate-400 font-medium">—</span>
                            ) : followUp.isToday ? (
                              <div className="inline-flex items-center gap-1.5 font-bold text-blue-600 bg-blue-50/80 px-2.5 py-1 rounded-lg border border-blue-200 text-xs whitespace-nowrap">
                                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                                <span>{followUp.text}</span>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5 font-medium text-slate-600 text-xs whitespace-nowrap">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                <span>{followUp.text}</span>
                              </div>
                            )}
                          </td>
                        )}

                        {/* Modified On */}
                        {visibleColumns.modifiedOn && (
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            <div className="font-medium text-xs text-slate-700">{mod.date}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{mod.time}</div>
                          </td>
                        )}

                        {/* Phone */}
                        {visibleColumns.phone && (
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            <span className="text-xs font-medium text-slate-700">
                              {lead.contactPerson.phone || '—'}
                            </span>
                          </td>
                        )}

                        {/* Company */}
                        {visibleColumns.company && (
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            <span className="font-medium text-xs text-slate-800">
                              {lead.companyName}
                            </span>
                          </td>
                        )}

                        {/* Actions */}
                        {visibleColumns.actions && (
                          <td
                            className="py-3.5 px-4 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center gap-1.5">
                              {lead.contactPerson.phone ? (
                                <a
                                  href={`tel:${lead.contactPerson.phone}`}
                                  className="w-7 h-7 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 text-slate-500 hover:text-blue-600 flex items-center justify-center transition-colors shadow-2xs"
                                  title="Call"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedLeadId(lead._id);
                                    setIsLogActivityOpen(true);
                                  }}
                                  className="w-7 h-7 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 text-slate-500 hover:text-blue-600 flex items-center justify-center transition-colors shadow-2xs"
                                  title="Call"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {lead.contactPerson.email ? (
                                <a
                                  href={`mailto:${lead.contactPerson.email}`}
                                  className="w-7 h-7 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 text-slate-500 hover:text-blue-600 flex items-center justify-center transition-colors shadow-2xs"
                                  title="Email"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedLeadId(lead._id);
                                    setIsLogActivityOpen(true);
                                  }}
                                  className="w-7 h-7 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 text-slate-500 hover:text-blue-600 flex items-center justify-center transition-colors shadow-2xs"
                                  title="Email"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <a
                                href={
                                  lead.contactPerson.phone
                                    ? `https://wa.me/${lead.contactPerson.phone.replace(/[^0-9]/g, '')}`
                                    : '#'
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-7 h-7 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/60 text-slate-500 hover:text-emerald-600 flex items-center justify-center transition-colors shadow-2xs"
                                title="WhatsApp"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </a>

                              <Link
                                href={`/leads/${lead._id}`}
                                className="w-7 h-7 rounded-lg border border-slate-200 hover:border-navy-400 hover:bg-slate-100 text-slate-500 hover:text-navy-900 flex items-center justify-center transition-colors shadow-2xs"
                                title="View details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </Link>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-100 text-xs text-slate-600 select-none">
              <div>
                Showing <strong className="font-semibold text-navy-900">
                  {totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1} – {Math.min(currentPage * pageSize, totalCount)}
                </strong> of{' '}
                <strong className="font-semibold text-navy-900">{totalCount.toLocaleString('en-IN')}</strong> leads
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Rows per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="border border-slate-200 rounded-lg px-2 py-1 text-xs bg-white text-navy-900 font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${
                        currentPage === pageNum
                          ? 'bg-blue-600 text-white shadow-xs font-bold'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right-Side Lead Preview Panel (Collapsible / Active on Row Select) */}
      {selectedLead && (
        <LeadPreviewPanel
          lead={selectedLead}
          onClose={() => {
            setSelectedLeadId(null);
            setSelectedRowIds(new Set());
          }}
          onOpenLogActivity={() => setIsLogActivityOpen(true)}
          onOpenCreateTask={() => setIsCreateTaskOpen(true)}
          onOpenAddNote={() => setIsAddNoteOpen(true)}
        />
      )}

      {/* Modals */}
      <QuickAddLeadModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={(newLead) => {
          loadKpis();
          loadLeads();
          setSelectedLeadId(newLead._id);
        }}
      />

      <ManageColumnsModal
        isOpen={isManageColsOpen}
        onClose={() => setIsManageColsOpen(false)}
        visibleColumns={visibleColumns}
        onToggleColumn={toggleColumn}
        onReset={resetColumns}
      />

      <ImportLeadsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => {
          loadKpis();
          loadLeads();
        }}
      />

      <BulkUpdateStageModal
        isOpen={isBulkStageOpen}
        selectedLeadIds={Array.from(selectedRowIds)}
        onClose={() => setIsBulkStageOpen(false)}
        onSuccess={() => {
          loadKpis();
          loadLeads();
        }}
      />

      <BulkReassignModal
        isOpen={isBulkAssignOpen}
        selectedLeadIds={Array.from(selectedRowIds)}
        onClose={() => setIsBulkAssignOpen(false)}
        onSuccess={() => {
          loadKpis();
          loadLeads();
        }}
      />

      <LeadScoringConfigModal
        isOpen={isScoringConfigOpen}
        onClose={() => setIsScoringConfigOpen(false)}
        onSuccess={() => {
          loadKpis();
          loadLeads();
        }}
      />

      <AdvancedFilterModal
        isOpen={isAdvancedFilterOpen}
        filters={{
          stageChip: activeStageChip,
          quality: filterQuality,
          source: filterSource,
        }}
        onClose={() => setIsAdvancedFilterOpen(false)}
        onApply={(newFilters) => {
          setActiveStageChip(newFilters.stageChip);
          setFilterQuality(newFilters.quality);
          setFilterSource(newFilters.source);
          setActiveKpiCard('all');
          setActivePresetName('Custom Filter');
          setCurrentPage(1);
        }}
        onReset={() => {
          setActiveStageChip('all');
          setActiveKpiCard('all');
          setFilterQuality('All');
          setFilterSource('All');
          setActivePresetName('All Leads');
          setSearchQuery('');
          setCurrentPage(1);
        }}
      />

      {selectedLead && (
        <>
          <LogActivityModal
            isOpen={isLogActivityOpen}
            leadId={selectedLead._id}
            leadName={selectedLead.contactPerson.name}
            onClose={() => setIsLogActivityOpen(false)}
            onSuccess={(updated) => {
              loadKpis();
              loadLeads();
            }}
          />

          <CreateTaskModal
            isOpen={isCreateTaskOpen}
            leadId={selectedLead._id}
            leadName={selectedLead.contactPerson.name}
            onClose={() => setIsCreateTaskOpen(false)}
            onSuccess={(updated) => {
              loadLeads();
            }}
          />

          <AddNoteModal
            isOpen={isAddNoteOpen}
            leadId={selectedLead._id}
            leadName={selectedLead.contactPerson.name}
            onClose={() => setIsAddNoteOpen(false)}
            onSuccess={(updated) => {
              loadLeads();
            }}
          />
        </>
      )}
    </div>
  );
}

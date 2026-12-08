'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  FileText,
  BarChart3,
  Upload,
  Plus,
  Users,
  UserPlus,
  Star,
  FileSearch,
  CalendarCheck,
  Search,
  Filter,
  Bookmark,
  MapPin,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUpDown,
  GitBranch,
  Layers,
  Clock,
  Trash2,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import { useDismissable } from '@/hooks/useDismissable';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import {
  CANDIDATE_SOURCES,
  CANDIDATE_STAGES,
  CandidateActivityItem,
  CandidateListItem,
  CandidateSavedViewItem,
  CandidateStage,
  CandidatesOverviewResponse,
  ResumeImportBatchItem,
  TalentPoolItem,
  addCandidateToPoolApi,
  bulkCandidatesActionApi,
  createCandidateSavedViewApi,
  deleteCandidateSavedViewApi,
  fetchCandidateSavedViews,
  fetchCandidates,
  fetchCandidatesOverview,
  fetchImportBatches,
  fetchRecentCandidateActivity,
  fetchTalentPools,
  getCandidateResumeDownloadUrl,
  updateCandidateStageApi,
} from '@/lib/candidatesApi';
import {
  AddCandidateModal,
  BulkImportResumesModal,
  CreateTalentPoolModal,
  SourcingInsightsModal,
} from '@/components/modules/resumes/ResumeSourcingModals';
import { SourcingPipelineTab } from '@/components/modules/resumes/SourcingPipelineTab';
import { TalentPoolsTab } from '@/components/modules/resumes/TalentPoolsTab';
import { ImportsActivityTab } from '@/components/modules/resumes/ImportsActivityTab';

type TabId = 'directory' | 'pipeline' | 'pools' | 'imports';

const AVATAR_TONES = [
  'bg-[#EAF0FF] text-[#4655F5]',
  'bg-[#F2EDFF] text-[#8556F6]',
  'bg-[#E5F8F3] text-[#0CA58A]',
  'bg-[#FFEAF0] text-[#DC526A]',
  'bg-[#FFF4E0] text-[#D98218]',
];

const SOURCE_PILL: Record<string, string> = {
  LinkedIn: 'bg-[#EAF0FF] text-[#4655F5]',
  Naukri: 'bg-[#F2EDFF] text-[#8556F6]',
  'Employee Referral': 'bg-[#E5F8F3] text-[#0CA58A]',
  'Company Website': 'bg-[#E0F2FE] text-[#0284C7]',
  Indeed: 'bg-[#F3E8FF] text-[#7E22CE]',
};

const STAGE_PILL: Record<string, string> = {
  New: 'bg-[#F2EDFF] text-[#8556F6]',
  Screening: 'bg-[#EAF0FF] text-[#4655F5]',
  Shortlisted: 'bg-[#E5F8F3] text-[#0CA58A]',
  Interview: 'bg-[#FFF4E0] text-[#D98218]',
  Offered: 'bg-[#E0F2FE] text-[#0284C7]',
  Hired: 'bg-[#DCFCE7] text-[#15803D]',
  Rejected: 'bg-[#FFEAF0] text-[#DC526A]',
};

const OVERVIEW_BAR_COLORS: Record<string, string> = {
  New: 'bg-[#2F6BFF]',
  Screening: 'bg-[#8556F6]',
  Shortlisted: 'bg-[#16A36A]',
  Interview: 'bg-[#E8A23D]',
  Offered: 'bg-[#0284C7]',
  Hired: 'bg-[#0CA58A]',
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function AdminResumesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { effectiveGrants } = useAuth();

  const resGrant = effectiveGrants?.modules?.resumes;
  const canView = Boolean(resGrant?.actions?.includes('view'));
  const canCreate = Boolean(resGrant?.actions?.includes('create'));
  const canEdit = Boolean(resGrant?.actions?.includes('edit'));

  const initialTab = (searchParams.get('tab') as TabId) || 'directory';
  const [activeTab, setActiveTab] = useState<TabId>(
    ['directory', 'pipeline', 'pools', 'imports'].includes(initialTab) ? initialTab : 'directory'
  );

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [expRange, setExpRange] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('');
  const [hasResumeFilter, setHasResumeFilter] = useState<'' | 'true' | 'false'>('');
  const [poolFilter, setPoolFilter] = useState('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Data
  const [overview, setOverview] = useState<CandidatesOverviewResponse | null>(null);
  const [candidates, setCandidates] = useState<CandidateListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [pools, setPools] = useState<TalentPoolItem[]>([]);
  const [savedViews, setSavedViews] = useState<CandidateSavedViewItem[]>([]);
  const [batches, setBatches] = useState<ResumeImportBatchItem[]>([]);
  const [activities, setActivities] = useState<CandidateActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isPoolModalOpen, setIsPoolModalOpen] = useState(false);
  const [isInsightsOpen, setIsInsightsOpen] = useState(false);

  // Popovers (all wired with useDismissable)
  const [showSkillsMenu, setShowSkillsMenu] = useState(false);
  const [showAdvFilters, setShowAdvFilters] = useState(false);
  const [showSavedViews, setShowSavedViews] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [showBulkMenu, setShowBulkMenu] = useState(false);

  const skillsRef = useRef<HTMLDivElement>(null);
  const advFiltersRef = useRef<HTMLDivElement>(null);
  const savedViewsRef = useRef<HTMLDivElement>(null);
  const bulkMenuRef = useRef<HTMLDivElement>(null);

  const closeSkills = useCallback(() => setShowSkillsMenu(false), []);
  const closeAdv = useCallback(() => setShowAdvFilters(false), []);
  const closeViews = useCallback(() => setShowSavedViews(false), []);
  const closeBulk = useCallback(() => setShowBulkMenu(false), []);

  useDismissable(showSkillsMenu, closeSkills, skillsRef);
  useDismissable(showAdvFilters, closeAdv, advFiltersRef);
  useDismissable(showSavedViews, closeViews, savedViewsRef);
  useDismissable(showBulkMenu, closeBulk, bulkMenuRef);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  const switchTab = (next: TabId) => {
    setActiveTab(next);
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', next);
    router.replace(`/admin/resumes?${params.toString()}`, { scroll: false });
  };

  const loadAll = useCallback(async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      let minExp: number | undefined;
      let maxExp: number | undefined;
      if (expRange === '0-2') {
        minExp = 0;
        maxExp = 2;
      } else if (expRange === '2-5') {
        minExp = 2;
        maxExp = 5;
      } else if (expRange === '5+') {
        minExp = 5;
      }

      const [ovRes, listRes, poolRes, viewRes, impRes, actRes] = await Promise.all([
        fetchCandidatesOverview(),
        fetchCandidates({
          search: debouncedSearch || undefined,
          minExp,
          maxExp,
          skills: skillsInput.trim() || undefined,
          source: sourceFilter || undefined,
          stage: stageFilter || undefined,
          location: locationFilter.trim() || undefined,
          availability: availabilityFilter || undefined,
          hasResume: hasResumeFilter || undefined,
          poolId: poolFilter || undefined,
          sortBy: 'createdAt',
          sortDirection,
          page,
          limit,
        }),
        fetchTalentPools(),
        fetchCandidateSavedViews(),
        fetchImportBatches(),
        fetchRecentCandidateActivity(),
      ]);

      setOverview(ovRes);
      setCandidates(listRes.items || []);
      setTotalCount(listRes.pagination?.totalCount ?? listRes.items.length);
      setTotalPages(Math.max(1, listRes.pagination?.totalPages ?? 1));
      setPools(poolRes.pools || []);
      setSavedViews(viewRes.views || []);
      setBatches(impRes.batches || []);
      setActivities(actRes.activities || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Resume Database.');
    } finally {
      setLoading(false);
    }
  }, [
    canView,
    debouncedSearch,
    expRange,
    skillsInput,
    sourceFilter,
    stageFilter,
    locationFilter,
    availabilityFilter,
    hasResumeFilter,
    poolFilter,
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
    setExpRange('');
    setSkillsInput('');
    setSourceFilter('');
    setStageFilter('');
    setLocationFilter('');
    setAvailabilityFilter('');
    setHasResumeFilter('');
    setPoolFilter('');
    setPage(1);
  };

  const handleSaveCurrentView = async () => {
    if (!newViewName.trim()) return;
    try {
      setActionError(null);
      await createCandidateSavedViewApi({
        name: newViewName.trim(),
        visibility: 'Private',
        filters: {
          expRange,
          skillsInput,
          sourceFilter,
          stageFilter,
          locationFilter,
          availabilityFilter,
          hasResumeFilter,
        },
      });
      setBanner(`Saved view "${newViewName.trim()}".`);
      setNewViewName('');
      setShowSavedViews(false);
      await loadAll();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to save view.');
    }
  };

  const applySavedView = (view: CandidateSavedViewItem) => {
    const f = view.filters || {};
    setExpRange(String(f.expRange || ''));
    setSkillsInput(String(f.skillsInput || ''));
    setSourceFilter(String(f.sourceFilter || ''));
    setStageFilter(String(f.stageFilter || ''));
    setLocationFilter(String(f.locationFilter || ''));
    setAvailabilityFilter(String(f.availabilityFilter || ''));
    setHasResumeFilter((f.hasResumeFilter as any) || '');
    setPage(1);
    setShowSavedViews(false);
  };

  const handleBulkStage = async (stage: CandidateStage) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setShowBulkMenu(false);
    try {
      setActionError(null);
      const res = await bulkCandidatesActionApi({ candidateIds: ids, action: 'stage', stage });
      setBanner(`Updated stage to ${stage} for ${res.updated} candidate(s).`);
      setSelectedIds(new Set());
      await loadAll();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to update candidate stage.');
    }
  };

  const handleBulkPool = async (poolId: string) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setShowBulkMenu(false);
    try {
      setActionError(null);
      const res = await bulkCandidatesActionApi({
        candidateIds: ids,
        action: 'pool',
        talentPoolId: poolId,
      });
      setBanner(`Added ${res.updated} candidate(s) to talent pool.`);
      setSelectedIds(new Set());
      await loadAll();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to add candidates to talent pool.');
    }
  };

  const handleBulkArchive = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setShowBulkMenu(false);
    try {
      setActionError(null);
      const res = await bulkCandidatesActionApi({ candidateIds: ids, action: 'archive' });
      setBanner(`Archived ${res.updated} candidate(s).`);
      setSelectedIds(new Set());
      await loadAll();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to archive candidates.');
    }
  };

  const handleExportSelected = async (format: ExportFormat = 'csv') => {
    setShowBulkMenu(false);
    const chosen =
      selectedIds.size > 0 ? candidates.filter((c) => selectedIds.has(c.id)) : candidates;
    try {
      setActionError(null);
      await exportTabularData({
        format,
        filenamePrefix: 'dream-byte-candidates',
        title: 'Candidate Sourcing Export',
        headers: [
          'Candidate Code',
          'Full Name',
          'Target Role',
          'Skills',
          'Experience (Yrs)',
          'Location',
          'Source',
          'Stage',
          'Availability',
        ],
        rows: chosen.map((c) => [
          c.candidateCode,
          c.fullName,
          c.targetRole,
          c.skills.join(', '),
          c.experienceYears,
          c.location,
          c.source,
          c.stage,
          c.availability,
        ]),
      });
      setBanner(`Exported ${chosen.length} candidate(s) to ${format.toUpperCase()}.`);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to export candidates.');
    }
  };

  const allPageSelected =
    candidates.length > 0 && candidates.every((c) => selectedIds.has(c.id));

  const toggleAllPage = () => {
    const next = new Set(selectedIds);
    if (allPageSelected) candidates.forEach((c) => next.delete(c.id));
    else candidates.forEach((c) => next.add(c.id));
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
          <h1 className="text-base font-bold text-[#202844]">Access Restricted</h1>
          <p className="text-xs text-[#64718A]">
            You do not have permission to view the Resume Database &amp; Sourcing module.
          </p>
        </div>
      </PageContainer>
    );
  }

  const kpis = overview?.kpis || {
    totalCandidates: 0,
    newThisMonth: 0,
    shortlisted: 0,
    inReview: 0,
    available: 0,
  };

  const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, totalCount);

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
                Resume Database &amp; Sourcing
              </h1>
              <p className="text-xs text-[#64718A] mt-0.5">
                Discover, organize and shortlist talent across your hiring pipeline.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsInsightsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#4655F5]" />
              <span>Sourcing Insights</span>
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#4655F5]" />
                <span>Import Resumes</span>
              </button>
            )}

            {canCreate && (
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Candidate</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Main Horizontal Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'directory' as const, label: 'Candidate Directory', icon: Users },
            { id: 'pipeline' as const, label: 'Sourcing Pipeline', icon: GitBranch },
            { id: 'pools' as const, label: 'Talent Pools', icon: Layers },
            { id: 'imports' as const, label: 'Imports & Activity', icon: Clock },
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

        {/* TAB 1: CANDIDATE DIRECTORY */}
        {activeTab === 'directory' && (
          <div className="space-y-4">
            {/* 5 KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {[
                {
                  label: 'Total Candidates',
                  value: kpis.totalCandidates,
                  icon: Users,
                  bg: 'bg-[#F2EDFF] text-[#8556F6]',
                  onClick: resetFilters,
                },
                {
                  label: 'New This Month',
                  value: kpis.newThisMonth,
                  icon: UserPlus,
                  bg: 'bg-[#E5F8F3] text-[#0CA58A]',
                  onClick: () => {
                    resetFilters();
                    setStageFilter('New');
                  },
                },
                {
                  label: 'Shortlisted',
                  value: kpis.shortlisted,
                  icon: Star,
                  bg: 'bg-[#FFF4E0] text-[#E8A23D]',
                  onClick: () => {
                    setStageFilter('Shortlisted');
                    setPage(1);
                  },
                },
                {
                  label: 'In Review',
                  value: kpis.inReview,
                  icon: FileSearch,
                  bg: 'bg-[#EAF0FF] text-[#4655F5]',
                  onClick: () => {
                    setStageFilter('Screening');
                    setPage(1);
                  },
                },
                {
                  label: 'Available',
                  value: kpis.available,
                  icon: CalendarCheck,
                  bg: 'bg-[#E5F8F3] text-[#0CA58A]',
                  onClick: () => {
                    setAvailabilityFilter('Available');
                    setPage(1);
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

            {/* Main Grid: Directory Table (9 cols) + Sourcing Overview & Quick Actions (3 cols) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* Left: Filters + Table + Bulk Actions + Pagination */}
              <div className="xl:col-span-9 crm-glass-card rounded-2xl overflow-visible">
                {/* Filter Toolbar */}
                <div className="p-3.5 border-b border-[#E6E9F5] flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search candidates, skills, job titles..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] text-xs text-[#202844] placeholder-[#7C879B] focus:outline-none focus:border-[#4655F5]"
                    />
                  </div>

                  <select
                    value={expRange}
                    onChange={(e) => {
                      setExpRange(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844]"
                  >
                    <option value="">Experience: All</option>
                    <option value="0-2">0 – 2 yrs</option>
                    <option value="2-5">2 – 5 yrs</option>
                    <option value="5+">5+ yrs</option>
                  </select>

                  <div ref={skillsRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowSkillsMenu((p) => !p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844] cursor-pointer"
                    >
                      <span>{skillsInput ? `Skills: ${skillsInput}` : 'Skills: All'}</span>
                      <ChevronDown className="w-3 h-3 text-[#7C879B]" />
                    </button>
                    {showSkillsMenu && (
                      <div className="absolute left-0 mt-1.5 w-60 bg-white rounded-xl shadow-xl border border-[#E6E9F5] p-3 z-40 space-y-2 text-xs">
                        <input
                          type="text"
                          value={skillsInput}
                          onChange={(e) => {
                            setSkillsInput(e.target.value);
                            setPage(1);
                          }}
                          placeholder="e.g. React, TypeScript"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5]"
                        />
                        <div className="flex justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              setSkillsInput('');
                              setShowSkillsMenu(false);
                            }}
                            className="text-[#64718A] font-semibold"
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowSkillsMenu(false)}
                            className="px-2.5 py-1 rounded-lg bg-[#2F6BFF] text-white font-semibold"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <select
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844]"
                  >
                    <option value="">Source: All</option>
                    {CANDIDATE_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <select
                    value={stageFilter}
                    onChange={(e) => {
                      setStageFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E9F5] text-xs font-medium text-[#202844]"
                  >
                    <option value="">Status: All</option>
                    {CANDIDATE_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <div ref={advFiltersRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowAdvFilters((p) => !p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] cursor-pointer"
                    >
                      <Filter className="w-3.5 h-3.5 text-[#4655F5]" />
                      <span>Advanced Filters</span>
                    </button>
                    {showAdvFilters && (
                      <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#E6E9F5] p-3.5 z-40 space-y-2.5 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                            Location
                          </label>
                          <input
                            value={locationFilter}
                            onChange={(e) => {
                              setLocationFilter(e.target.value);
                              setPage(1);
                            }}
                            placeholder="e.g. Bengaluru"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                            Availability
                          </label>
                          <select
                            value={availabilityFilter}
                            onChange={(e) => {
                              setAvailabilityFilter(e.target.value);
                              setPage(1);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                          >
                            <option value="">All</option>
                            <option value="Available">Available</option>
                            <option value="Notice Period">Notice Period</option>
                            <option value="Not Available">Not Available</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                            Resume Uploaded
                          </label>
                          <select
                            value={hasResumeFilter}
                            onChange={(e) => {
                              setHasResumeFilter(e.target.value as any);
                              setPage(1);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                          >
                            <option value="">All</option>
                            <option value="true">Has Resume</option>
                            <option value="false">No Resume</option>
                          </select>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-[#E6E9F5]">
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="text-xs font-semibold text-[#64718A]"
                          >
                            Reset All
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAdvFilters(false)}
                            className="px-3 py-1 rounded-lg bg-[#2F6BFF] text-white font-semibold"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div ref={savedViewsRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowSavedViews((p) => !p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-[#8556F6]" />
                      <span>Saved Views</span>
                    </button>
                    {showSavedViews && (
                      <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#E6E9F5] p-3 z-40 space-y-2.5 text-xs">
                        <div className="font-bold text-[#202844]">Saved Views</div>
                        {savedViews.length === 0 ? (
                          <div className="text-[11px] text-[#7C879B]">No saved views yet.</div>
                        ) : (
                          <div className="space-y-1 max-h-36 overflow-y-auto">
                            {savedViews.map((v) => (
                              <div
                                key={v.id}
                                className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-[#F7F8FF]"
                              >
                                <button
                                  type="button"
                                  onClick={() => applySavedView(v)}
                                  className="text-left font-medium text-[#202844] truncate flex-1 cursor-pointer"
                                >
                                  {v.name}
                                </button>
                                {v.isOwner && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await deleteCandidateSavedViewApi(v.id);
                                        setBanner(`Deleted saved view "${v.name}".`);
                                        await loadAll();
                                      } catch (err: any) {
                                        setActionError(err?.message || 'Unable to delete saved view.');
                                      }
                                    }}
                                    className="text-[#DC526A] p-0.5 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="pt-2 border-t border-[#E6E9F5] flex gap-1.5">
                          <input
                            value={newViewName}
                            onChange={(e) => setNewViewName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveCurrentView();
                              }
                            }}
                            placeholder="View name..."
                            className="flex-1 px-2 py-1 rounded-lg border border-[#E6E9F5] text-xs"
                          />
                          <button
                            type="button"
                            disabled={!newViewName.trim()}
                            onClick={handleSaveCurrentView}
                            className="px-2.5 py-1 rounded-lg bg-[#2F6BFF] text-white font-semibold disabled:opacity-45 cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {poolFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setPoolFilter('');
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-[11px] font-semibold text-[#4655F5] cursor-pointer"
                    >
                      <span>
                        Pool: {pools.find((p) => p.id === poolFilter)?.name || 'Selected'}
                      </span>
                      <span aria-hidden="true">×</span>
                    </button>
                  )}
                </div>

                {/* Candidate Table */}
                {error ? (
                  <div className="p-8 text-center text-xs text-[#DC526A]">{error}</div>
                ) : loading && candidates.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#64718A]">
                    Loading candidate directory...
                  </div>
                ) : candidates.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-xs font-semibold text-[#202844]">No candidates found</p>
                    <p className="text-[11px] text-[#64718A]">
                      Add a candidate manually or import resumes to build your sourcing database.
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
                              <span>Candidate</span>
                              <ArrowUpDown className="w-3 h-3" />
                            </button>
                          </th>
                          <th className="py-3 px-3">Role &amp; Skills</th>
                          <th className="py-3 px-3">Experience</th>
                          <th className="py-3 px-3">Location</th>
                          <th className="py-3 px-3">Source</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3">Added On</th>
                          <th className="py-3 pr-4 pl-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF1FA] text-xs">
                        {candidates.map((cand, idx) => {
                          const visibleSkills = cand.skills.slice(0, 3);
                          const extraSkills = cand.skills.length - visibleSkills.length;
                          return (
                            <tr key={cand.id} className="hover:bg-[#F7F8FF]">
                              <td className="py-3 pl-4 pr-2">
                                <input
                                  type="checkbox"
                                  checked={selectedIds.has(cand.id)}
                                  onChange={() => toggleRow(cand.id)}
                                  className="rounded border-[#D9DEF0] cursor-pointer"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className={`w-8 h-8 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 ${
                                      AVATAR_TONES[idx % AVATAR_TONES.length]
                                    }`}
                                  >
                                    {getInitials(cand.fullName)}
                                  </div>
                                  <div className="min-w-0">
                                    <Link
                                      href={`/admin/resumes/${cand.id}`}
                                      className="font-semibold text-[#202844] hover:text-[#4655F5] block truncate"
                                    >
                                      {cand.fullName}
                                    </Link>
                                    <span className="text-[11px] text-[#7C879B] font-mono">
                                      {cand.candidateCode}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-semibold text-[#202844]">{cand.targetRole}</div>
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  {visibleSkills.map((sk) => (
                                    <span
                                      key={sk}
                                      className="px-1.5 py-0.5 rounded bg-[#F4F6FC] border border-[#E6E9F5] text-[10px] font-medium text-[#202844]"
                                    >
                                      {sk}
                                    </span>
                                  ))}
                                  {extraSkills > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#EAF0FF] text-[10px] font-semibold text-[#4655F5]">
                                      +{extraSkills}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap font-semibold text-[#202844]">
                                {cand.experienceYears.toFixed(1)} yrs
                              </td>
                              <td className="py-3 px-3 text-[#64718A]">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-[#7C879B]" />
                                  {cand.location}
                                </span>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                    SOURCE_PILL[cand.source] || 'bg-slate-100 text-[#64718A]'
                                  }`}
                                >
                                  {cand.source}
                                </span>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                    STAGE_PILL[cand.stage] || 'bg-slate-100 text-[#64718A]'
                                  }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                  {cand.stage}
                                </span>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap text-[#64718A]">
                                {new Date(cand.createdAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                  timeZone: 'Asia/Kolkata',
                                })}
                              </td>
                              <td className="py-3 pr-4 pl-2 text-right relative">
                                <div
                                  className="relative inline-block"
                                >
                                  <button
                                    data-action-dropdown-trigger
                                    aria-expanded={openRowMenuId === cand.id}
                                    aria-label="More actions"
                                    type="button"
                                    onClick={() =>
                                      setOpenRowMenuId((p) => (p === cand.id ? null : cand.id))
                                    }
                                    className="p-1.5 rounded-lg text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] cursor-pointer"
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </button>

                                  {openRowMenuId === cand.id && (
                                    <ActionDropdownPanel
                                      onDismiss={() => setOpenRowMenuId(null)}
                                      className="w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 text-left text-xs"
                                    >
                                      <Link
                                        href={`/admin/resumes/${cand.id}`}
                                        onClick={() => setOpenRowMenuId(null)}
                                        className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium"
                                      >
                                        View Candidate Profile
                                      </Link>
                                      {cand.primaryResume && (
                                        <a
                                          href={getCandidateResumeDownloadUrl(
                                            cand.id,
                                            cand.primaryResume.id
                                          )}
                                          onClick={() => setOpenRowMenuId(null)}
                                          className="block px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#4655F5] font-medium"
                                        >
                                          Download Resume
                                        </a>
                                      )}
                                      {canEdit && cand.stage !== 'Shortlisted' && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            setOpenRowMenuId(null);
                                            try {
                                              await updateCandidateStageApi(cand.id, 'Shortlisted');
                                              setBanner(`Shortlisted ${cand.fullName}.`);
                                              await loadAll();
                                            } catch (err: any) {
                                              setActionError(err?.message || 'Unable to shortlist candidate.');
                                            }
                                          }}
                                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#E5F8F3] text-[#0CA58A] font-medium cursor-pointer"
                                        >
                                          Shortlist Candidate
                                        </button>
                                      )}
                                      {canEdit && pools[0] && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            setOpenRowMenuId(null);
                                            try {
                                              await addCandidateToPoolApi(pools[0].id, cand.id);
                                              setBanner(`Added ${cand.fullName} to ${pools[0].name}.`);
                                              await loadAll();
                                            } catch (err: any) {
                                              setActionError(err?.message || 'Unable to add candidate to pool.');
                                            }
                                          }}
                                          className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] cursor-pointer"
                                        >
                                          Add to {pools[0].name}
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

                    <div ref={bulkMenuRef} className="relative">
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
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleBulkStage('Shortlisted')}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#F7F8FF] text-[#0CA58A] font-semibold"
                              >
                                Shortlist Selected
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBulkStage('Interview')}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#F7F8FF] text-[#202844]"
                              >
                                Move to Interview
                              </button>
                              {pools.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => handleBulkPool(p.id)}
                                  className="w-full text-left px-3 py-1.5 hover:bg-[#F7F8FF] text-[#4655F5]"
                                >
                                  Add to Pool: {p.name}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={handleBulkArchive}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#FFEAF0] text-[#DC526A]"
                              >
                                Archive Selected
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleExportSelected('csv')}
                            className="w-full text-left px-3 py-1.5 hover:bg-[#F7F8FF] text-[#202844]"
                          >
                            Export Selected (CSV)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center gap-1.5 text-[#64718A]">
                      <span>Rows per page:</span>
                      <select
                        value={limit}
                        onChange={(e) => {
                          setLimit(Number(e.target.value));
                          setPage(1);
                        }}
                        className="px-2 py-1 rounded-lg border border-[#E6E9F5] bg-white text-[#202844] font-semibold"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                    </div>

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

              {/* Right Column: Sourcing Overview + Quick Actions */}
              <div className="xl:col-span-3 space-y-4">
                {/* Sourcing Overview */}
                <div className="crm-glass-card rounded-2xl p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Sourcing Overview</h3>
                    <p className="text-[11px] text-[#64718A]">Candidate pipeline at a glance.</p>
                  </div>

                  <div className="space-y-3">
                    {(overview?.stageBreakdown || []).map((st) => (
                      <div key={st.stage} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#202844]">{st.stage}</span>
                          <span className="text-[#64718A]">
                            <strong className="text-[#202844]">{st.count}</strong> ({st.percentage}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#EEF1FA] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              OVERVIEW_BAR_COLORS[st.stage] || 'bg-[#4655F5]'
                            }`}
                            style={{ width: `${Math.min(100, st.percentage)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="crm-glass-card rounded-2xl p-4 space-y-2.5">
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Quick Actions</h3>
                    <p className="text-[11px] text-[#64718A]">Common candidate sourcing actions.</p>
                  </div>

                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => setIsImportOpen(true)}
                      className="w-full p-2.5 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#EAF0FF] text-[#4655F5] flex items-center justify-center shrink-0">
                          <Upload className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#202844]">Upload Resume</div>
                          <div className="text-[10px] text-[#64718A] truncate">
                            Upload one or multiple resumes (PDF, DOC, DOCX)
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#7C879B] shrink-0" />
                    </button>
                  )}

                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => setIsAddOpen(true)}
                      className="w-full p-2.5 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#E5F8F3] text-[#0CA58A] flex items-center justify-center shrink-0">
                          <UserPlus className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#202844]">Add Manually</div>
                          <div className="text-[10px] text-[#64718A] truncate">
                            Create a new candidate record
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#7C879B] shrink-0" />
                    </button>
                  )}

                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => setIsPoolModalOpen(true)}
                      className="w-full p-2.5 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#F2EDFF] text-[#8556F6] flex items-center justify-center shrink-0">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#202844]">Create Talent Pool</div>
                          <div className="text-[10px] text-[#64718A] truncate">
                            Group candidates by role, skills or campaign
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#7C879B] shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SOURCING PIPELINE */}
        {activeTab === 'pipeline' && (
          <SourcingPipelineTab
            candidates={candidates}
            canEdit={canEdit}
            onStageUpdated={loadAll}
          />
        )}

        {/* TAB 3: TALENT POOLS */}
        {activeTab === 'pools' && (
          <TalentPoolsTab
            pools={pools}
            canCreate={canCreate}
            onCreatePool={() => setIsPoolModalOpen(true)}
            onSelectPool={(poolId) => {
              setPoolFilter(poolId);
              setPage(1);
              switchTab('directory');
            }}
          />
        )}

        {/* TAB 4: IMPORTS & ACTIVITY */}
        {activeTab === 'imports' && (
          <ImportsActivityTab batches={batches} activities={activities} />
        )}
      </div>

      {/* Modals */}
      <AddCandidateModal
        open={isAddOpen}
        pools={pools}
        onClose={() => setIsAddOpen(false)}
        onSaved={(msg) => {
          setBanner(msg);
          loadAll();
        }}
      />

      <BulkImportResumesModal
        open={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImported={() => loadAll()}
      />

      <CreateTalentPoolModal
        open={isPoolModalOpen}
        onClose={() => setIsPoolModalOpen(false)}
        onCreated={loadAll}
      />

      <SourcingInsightsModal
        open={isInsightsOpen}
        overview={overview}
        onClose={() => setIsInsightsOpen(false)}
      />
    </PageContainer>
  );
}

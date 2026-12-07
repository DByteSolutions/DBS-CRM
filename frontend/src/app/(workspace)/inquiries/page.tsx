'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  Inbox,
  LayoutGrid,
  List,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import { useAuth } from '@/context/AuthContext';
import { fetchTeams } from '@/lib/teamsApi';
import { fetchEmployeeDirectory } from '@/lib/accountsApi';
import {
  bulkManageInquiriesApi,
  fetchInquiries,
  fetchInquiryDetail,
  InquiriesListResponse,
  INQUIRY_CATEGORIES,
  InquiryDetailResponse,
  InquiryTab,
  InternalInquiryItem,
} from '@/lib/inquiriesApi';
import { NewInquiryDrawer } from '@/components/modules/inquiries/NewInquiryDrawer';
import { InquiryDetailsPanel } from '@/components/modules/inquiries/InquiryDetailsPanel';

const TABS: Array<{
  id: InquiryTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
}> = [
  { id: 'me', label: 'My Inquiries', icon: Mail },
  {
    id: 'team',
    label: 'Team Inquiries',
    icon: Users,
    roles: ['SUPER_ADMIN', 'HR', 'SALES_MANAGER', 'PROJECT_MANAGER'],
  },
  {
    id: 'all',
    label: 'All Inquiries',
    icon: Inbox,
    roles: ['SUPER_ADMIN', 'HR'],
  },
  { id: 'assigned', label: 'Assigned to Me', icon: UserCheck },
  {
    id: 'approvals',
    label: 'Approvals',
    icon: ShieldCheck,
    roles: ['SUPER_ADMIN', 'HR', 'SALES_MANAGER', 'PROJECT_MANAGER'],
  },
  { id: 'closed', label: 'Closed', icon: Archive },
];

function priorityBadge(p: string) {
  switch (p) {
    case 'CRITICAL':
    case 'HIGH':
      return 'bg-[#FFEAF0] text-[#DC526A]';
    case 'MEDIUM':
      return 'bg-[#FEF3C7] text-[#D97706]';
    default:
      return 'bg-[#E5F8F3] text-[#0CA58A]';
  }
}

function statusBadge(s: string) {
  switch (s) {
    case 'RESOLVED':
    case 'CLOSED':
      return 'bg-[#E5F8F3] text-[#0CA58A]';
    case 'IN_PROGRESS':
      return 'bg-[#EEF2FF] text-[#3546F3]';
    case 'REJECTED':
    case 'CANCELLED':
      return 'bg-[#FFEAF0] text-[#DC526A]';
    default:
      return 'bg-[#FEF3C7] text-[#D97706]';
  }
}

export default function InquiriesPage() {
  const { user } = useAuth();
  const role = user?.primaryRole || 'EMPLOYEE';

  const visibleTabs = useMemo(
    () => TABS.filter((t) => !t.roles || t.roles.includes(role)),
    [role]
  );

  const [activeTab, setActiveTab] = useState<InquiryTab>('me');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'oldest' | 'due_soon' | 'priority'>('latest');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);

  const [listData, setListData] = useState<InquiriesListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InquiryDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isNewDrawerOpen, setIsNewDrawerOpen] = useState(false);
  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [employees, setEmployees] = useState<
    Array<{ id: string; fullName: string; designation: string }>
  >([]);

  useEffect(() => {
    fetchTeams({ limit: 50 })
      .then((res) => setTeams((res.items ?? []).map((t) => ({ id: t.id, name: t.name }))))
      .catch(() => {});
    fetchEmployeeDirectory()
      .then((dir) =>
        setEmployees(
          (dir.items ?? []).map((e) => ({
            id: e.id,
            fullName: e.fullName,
            designation: e.designation,
          }))
        )
      )
      .catch(() => {});
  }, []);

  const loadList = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchInquiries({
        tab: activeTab,
        page,
        limit: activeTab === 'all' ? 10 : 6,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        priority: priorityFilter || undefined,
        department: departmentFilter || undefined,
        teamId: teamFilter || undefined,
        sortBy,
      });
      setListData(res);
      setSelectedId((prev) => {
        if (prev && res.items.some((i) => i.id === prev)) return prev;
        return res.items[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inquiries.');
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    page,
    search,
    statusFilter,
    categoryFilter,
    priorityFilter,
    departmentFilter,
    teamFilter,
    sortBy,
  ]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetail = useCallback(async () => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    try {
      setDetailLoading(true);
      const res = await fetchInquiryDetail(selectedId);
      setDetail(res);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setCategoryFilter('');
    setPriorityFilter('');
    setDepartmentFilter('');
    setTeamFilter('');
    setPage(1);
  };

  const handleExport = (format: ExportFormat) => {
    const rows = (listData?.items ?? []).map((item) => [
      item.inquiryNumber,
      item.title,
      item.category,
      item.requesterName,
      item.department,
      item.assignedTeamName || '—',
      item.assignedUserName || '—',
      item.priority,
      item.status,
      new Date(item.createdAt).toLocaleDateString('en-IN'),
    ]);
    exportTabularData({
      filenamePrefix: `inquiries-${activeTab}`,
      title: 'Inquiries & Internal Requests',
      headers: [
        'Inquiry ID',
        'Subject',
        'Category',
        'Requester',
        'Department',
        'Team',
        'Assignee',
        'Priority',
        'Status',
        'Created',
      ],
      rows,
      format,
    });
  };

  const handleBulkClose = async () => {
    if (selectedIds.size === 0) return;
    await bulkManageInquiriesApi({
      inquiryIds: Array.from(selectedIds),
      action: 'CLOSE',
    });
    setSelectedIds(new Set());
    void loadList();
  };

  const kpis = listData?.kpis ?? {
    total: 0,
    pending: 0,
    inProgress: 0,
    awaitingApproval: 0,
    resolved: 0,
    closed: 0,
    rejected: 0,
    escalated: 0,
  };

  const kpiCards = useMemo(() => {
    if (activeTab === 'closed') {
      return [
        { label: 'Total Closed', value: kpis.closed + kpis.resolved, icon: Archive, tone: 'bg-[#EAF0FF] text-[#3546F3]' },
        { label: 'Resolved', value: kpis.resolved, icon: CheckCircle2, tone: 'bg-[#E5F8F3] text-[#0CA58A]' },
        { label: 'Closed', value: kpis.closed, icon: Inbox, tone: 'bg-[#EEF2FF] text-[#3546F3]' },
        { label: 'Rejected', value: kpis.rejected, icon: XCircle, tone: 'bg-[#FFEAF0] text-[#DC526A]' },
        { label: 'Escalated', value: kpis.escalated, icon: AlertTriangle, tone: 'bg-[#FEF3C7] text-[#D97706]' },
      ];
    }
    if (activeTab === 'approvals') {
      return [
        { label: 'Pending Approvals', value: kpis.awaitingApproval, icon: ShieldCheck, tone: 'bg-[#F3E8FF] text-[#7C3AED]' },
        { label: 'In Progress', value: kpis.inProgress, icon: CheckCircle2, tone: 'bg-[#E5F8F3] text-[#0CA58A]' },
        { label: 'Rejected', value: kpis.rejected, icon: XCircle, tone: 'bg-[#FFEAF0] text-[#DC526A]' },
        { label: 'Escalated', value: kpis.escalated, icon: AlertTriangle, tone: 'bg-[#FEF3C7] text-[#D97706]' },
        { label: 'Total Queue', value: kpis.total, icon: FileText, tone: 'bg-[#EAF0FF] text-[#3546F3]' },
      ];
    }
    return [
      { label: 'Total Inquiries', value: kpis.total, icon: Mail, tone: 'bg-[#EAF0FF] text-[#3546F3]' },
      { label: 'Pending', value: kpis.pending, icon: Clock, tone: 'bg-[#FEF3C7] text-[#D97706]' },
      { label: 'In Progress', value: kpis.inProgress, icon: CheckCircle2, tone: 'bg-[#E5F8F3] text-[#0CA58A]' },
      { label: 'Awaiting Approval', value: kpis.awaitingApproval, icon: ShieldCheck, tone: 'bg-[#F3E8FF] text-[#7C3AED]' },
      { label: 'Resolved / Closed', value: kpis.resolved + kpis.closed, icon: Archive, tone: 'bg-[#EEF2FF] text-[#3546F3]' },
    ];
  }, [activeTab, kpis]);

  const items: InternalInquiryItem[] = listData?.items ?? [];
  const pagination = listData?.pagination ?? { page: 1, limit: 6, totalCount: 0, totalPages: 1 };

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] text-[#3546F3] flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#202844]">
                Inquiries & Internal Requests
              </h1>
              <p className="text-xs text-[#64718A]">
                Raise, track and manage all internal inquiries, permissions and service requests
                across teams.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(role === 'SUPER_ADMIN' || role === 'HR' || activeTab === 'all') && (
              <ExportDropdown onExport={handleExport} label="Export" />
            )}
            {activeTab === 'all' && selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => void handleBulkClose()}
                className="px-3.5 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] cursor-pointer"
              >
                Bulk Close ({selectedIds.size})
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsNewDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Inquiry
            </button>
          </div>
        </div>

        {/* 6 Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {visibleTabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setPage(1);
                  setSelectedIds(new Set());
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white shadow-sm'
                    : 'bg-white border border-[#E6E9F5] text-[#202844] hover:bg-[#F7F8FF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* 5 KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {kpiCards.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="bg-white rounded-2xl border border-[#E6E9F5] p-4 shadow-xs flex items-center gap-3"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${k.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64718A]">{k.label}</p>
                  <p className="text-xl font-bold text-[#202844]">{k.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-xs text-[#DC526A]">
            {error}
          </div>
        )}

        {/* 3-Column Approved Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left: Filters */}
          <div className="xl:col-span-3 bg-white rounded-2xl border border-[#E6E9F5] p-4 shadow-xs space-y-3 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-[#F1F3FA]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#202844]">
                <Filter className="w-3.5 h-3.5 text-[#3546F3]" /> Filters
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-[11px] font-semibold text-[#3546F3] hover:underline cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div>
              <label className="block font-semibold text-[#202844] mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[#DCE3FA] bg-white"
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="WAITING_FOR_INFORMATION">Waiting for Info</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#202844] mb-1">Inquiry Type</label>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[#DCE3FA] bg-white"
              >
                <option value="">All Types</option>
                {INQUIRY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#202844] mb-1">Priority</label>
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[#DCE3FA] bg-white"
              >
                <option value="">All Priorities</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#202844] mb-1">Assigned Team</label>
              <select
                value={teamFilter}
                onChange={(e) => {
                  setTeamFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[#DCE3FA] bg-white"
              >
                <option value="">All Teams</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Center: Inquiry List / Grid */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E6E9F5] p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F1F3FA]">
              <h2 className="text-sm font-bold text-[#202844]">
                Inquiries ({pagination.totalCount})
              </h2>
              <div className="flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'latest' | 'oldest' | 'due_soon' | 'priority')
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-[#DCE3FA] bg-white text-xs"
                >
                  <option value="latest">Sort by: Latest</option>
                  <option value="oldest">Oldest</option>
                  <option value="due_soon">Due Soon</option>
                </select>
                <div className="flex rounded-xl border border-[#DCE3FA] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 cursor-pointer ${
                      viewMode === 'list' ? 'bg-[#3546F3] text-white' : 'bg-white text-[#64718A]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 cursor-pointer ${
                      viewMode === 'grid' ? 'bg-[#3546F3] text-white' : 'bg-white text-[#64718A]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64718A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search inquiries by title, ID, requester..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DCE3FA] text-xs"
              />
            </div>

            {loading ? (
              <div className="space-y-2.5 py-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-[#F5F7FD] animate-pulse" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64718A] space-y-2">
                <Mail className="w-8 h-8 mx-auto opacity-30" />
                <p className="font-semibold text-[#202844]">No inquiries found</p>
                <p>Adjust your filters or raise a new inquiry.</p>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'space-y-2'
                }
              >
                {items.map((item) => {
                  const isSelected = selectedId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#3546F3] bg-[#F4F7FF]'
                          : 'border-[#E6E9F5] hover:bg-[#F8FAFF]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {activeTab === 'all' && (
                              <input
                                type="checkbox"
                                checked={selectedIds.has(item.id)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => {
                                  setSelectedIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(item.id)) next.delete(item.id);
                                    else next.add(item.id);
                                    return next;
                                  });
                                }}
                              />
                            )}
                            <p className="text-xs font-bold text-[#202844] truncate">
                              {item.title}
                            </p>
                          </div>
                          <p className="text-[11px] text-[#64718A] mt-0.5 truncate">
                            {item.inquiryNumber} · {item.requesterName} ·{' '}
                            {item.assignedTeamName || item.department}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${statusBadge(
                            item.status
                          )}`}
                        >
                          {item.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-2 text-[10px] text-[#64718A]">
                        <span>{item.category}</span>
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${priorityBadge(item.priority)}`}>
                          {item.priority}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            <div className="flex items-center justify-between pt-2 border-t border-[#F1F3FA] text-xs text-[#64718A]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.totalCount} total)
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-[#DCE3FA] disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 rounded-lg border border-[#DCE3FA] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* Right: Inquiry Details Panel */}
          <div className="xl:col-span-4">
            <InquiryDetailsPanel
              detail={detail}
              loading={detailLoading}
              teams={teams}
              employees={employees}
              onRefresh={() => {
                void loadList();
                void loadDetail();
              }}
            />
          </div>
        </div>
      </div>

      <NewInquiryDrawer
        isOpen={isNewDrawerOpen}
        onClose={() => setIsNewDrawerOpen(false)}
        onCreated={() => {
          setActiveTab('me');
          setPage(1);
          void loadList();
        }}
      />
    </PageContainer>
  );
}

'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  FolderKanban,
  Plus,
  Upload,
  Download,
  MoreVertical,
  Layers,
  Play,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  Filter,
  Bookmark,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Users,
  CheckSquare,
  X,
  Eye,
  Edit,
  ArrowUpDown,
  Kanban,
  GanttChart,
  CalendarClock,
  FileText,
} from 'lucide-react';
import {
  fetchProjects,
  fetchProjectKpis,
  exportProjectsCsv,
  updateProject,
} from '@/lib/projectsApi';
import {
  ProjectLayout2Item,
  ProjectLayout2Kpis,
} from '@/types/projects';
import {
  AddProjectTypeModal,
  SaveProjectViewModal,
  ImportProjectsModal,
  ManageProjectColumnsModal,
  AdvancedProjectFiltersModal,
} from './ProjectModals';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';

interface ProjectsLayout2ViewProps {
  activeMainTab: 'projects' | 'kanban' | 'gantt' | 'timeline' | 'resources';
  onTabChange: (tab: 'projects' | 'kanban' | 'gantt' | 'timeline' | 'resources') => void;
  onOpenCreateModal: () => void;
}

export function ProjectsLayout2View({
  activeMainTab,
  onTabChange,
  onOpenCreateModal,
}: ProjectsLayout2ViewProps) {
  const [projects, setProjects] = useState<ProjectLayout2Item[]>([]);
  const [kpis, setKpis] = useState<ProjectLayout2Kpis | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [totalCount, setTotalCount] = useState<number>(24);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalPages, setTotalPages] = useState<number>(3);

  // Filters state
  const [search, setSearch] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('All Projects');
  const [selectedSavedView, setSelectedSavedView] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [clientFilter, setClientFilter] = useState<string>('All');
  const [managerFilter, setManagerFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');

  // Counts state
  const [typeCounts, setTypeCounts] = useState<Record<string, number>>({
    'All Projects': 24,
    'Web Development': 7,
    'Mobile Applications': 5,
    'CRM Implementation': 4,
    'IT Consulting': 3,
    'Maintenance & Support': 3,
    'Others': 2,
  });

  // Selected item for drawer
  const [selectedProject, setSelectedProject] = useState<ProjectLayout2Item | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Modals & Popups state
  const [isAddProjectTypeOpen, setIsAddProjectTypeOpen] = useState<boolean>(false);
  const [isSaveProjectViewOpen, setIsSaveProjectViewOpen] = useState<boolean>(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [isManageColumnsOpen, setIsManageColumnsOpen] = useState<boolean>(false);
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState<boolean>(false);
  const [isMyFiltersOpen, setIsMyFiltersOpen] = useState<boolean>(false);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState<boolean>(false);
  const [openRowActionId, setOpenRowActionId] = useState<string | null>(null);

  // Dynamic Project Types & Saved Views added via (+) icon modal
  const [customProjectTypes, setCustomProjectTypes] = useState<string[]>([]);
  const [customSavedViews, setCustomSavedViews] = useState<{ id: string; label: string }[]>([]);

  // Visible Columns state
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    client: true,
    projectManager: true,
    status: true,
    priority: true,
    startDate: true,
    dueDate: true,
    progress: true,
    tasks: true,
    actions: true,
  });

  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [isBulkStatusOpen, setIsBulkStatusOpen] = useState<boolean>(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState<boolean>(false);

  const PROJECT_STATUS_OPTIONS = ['Planning', 'In Progress', 'On Hold', 'At Risk', 'Completed'];

  // KPI tile click handler — filters the projects list by status
  const handleKpiStatusClick = (status: string) => {
    setStatusFilter(status);
    setPage(1);
  };

  const sortedProjects = useMemo(() => {
    const copy = [...projects];
    copy.sort((a, b) => {
      const left = (a.title || '').toLowerCase();
      const right = (b.title || '').toLowerCase();
      if (left < right) return sortOrder === 'asc' ? -1 : 1;
      if (left > right) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    return copy;
  }, [projects, sortOrder]);

  const handleAddProjectType = (newType: string) => {
    if (!customProjectTypes.includes(newType)) {
      setCustomProjectTypes((prev) => [...prev, newType]);
    }
    setSelectedType(newType);
    setSelectedSavedView('all');
    setPage(1);
  };

  const handleSaveProjectView = (viewName: string) => {
    const id = `view_${Date.now()}`;
    setCustomSavedViews((prev) => [...prev, { id, label: viewName }]);
    setSelectedSavedView(id);
    setPage(1);
  };

  const handleToggleColumn = (key: string) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleResetColumns = () => {
    setVisibleColumns({
      client: true,
      projectManager: true,
      status: true,
      priority: true,
      startDate: true,
      dueDate: true,
      progress: true,
      tasks: true,
      actions: true,
    });
  };

  const handleSortToggle = () => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [projRes, kpiRes] = await Promise.all([
        fetchProjects({
          page,
          limit,
          search,
          projectType: selectedType === 'All Projects' ? undefined : selectedType,
          savedView: selectedSavedView === 'all' ? undefined : selectedSavedView,
          status: statusFilter === 'All' ? undefined : statusFilter,
          client: clientFilter === 'All' ? undefined : clientFilter,
          manager: managerFilter === 'All' ? undefined : managerFilter,
          priority: priorityFilter === 'All' ? undefined : priorityFilter,
        }),
        fetchProjectKpis(),
      ]);

      setProjects(projRes.projects || []);
      setTotalCount(projRes.total || 0);
      setTotalPages(projRes.totalPages || 1);
      if (projRes.projectTypeCounts) {
        setTypeCounts((prev) => ({ ...prev, ...projRes.projectTypeCounts }));
      }
      if (kpiRes && kpiRes.kpis) {
        setKpis(kpiRes.kpis);
      }
    } catch (err) {
      console.error('Failed to load projects data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, limit, search, selectedType, selectedSavedView, statusFilter, clientFilter, managerFilter, priorityFilter]);

  const handleExport = async (format: ExportFormat = 'csv') => {
    try {
      setIsExporting(true);
      if (format === 'csv') {
        await exportProjectsCsv();
        return;
      }
      exportTabularData({
        filenamePrefix: 'projects-export',
        title: 'Project Management Export',
        headers: ['Project Code', 'Project Name', 'Client', 'Manager', 'Status', 'Priority', 'Start Date', 'Due Date', 'Progress'],
        rows: projects.map((p) => [
          p.projectCode,
          p.title,
          p.clientName,
          p.projectManagerName,
          p.status,
          p.priority,
          p.startDate,
          p.deadline,
          `${p.progressPercentage ?? 0}%`,
        ]),
        format,
      });
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleClearAll = () => {
    setSearch('');
    setSelectedType('All Projects');
    setSelectedSavedView('all');
    setStatusFilter('All');
    setClientFilter('All');
    setManagerFilter('All');
    setPriorityFilter('All');
    setPage(1);
  };

  const toggleSelectAll = () => {
    if (selectedRowIds.length === projects.length) {
      setSelectedRowIds([]);
    } else {
      setSelectedRowIds(projects.map((p) => p._id));
    }
  };

  const toggleSelectRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedRowIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkStatusUpdate = async (status: string) => {
    if (selectedRowIds.length === 0) {
      alert('Please select one or more projects first using the checkboxes.');
      return;
    }
    try {
      setIsBulkUpdating(true);
      await Promise.all(selectedRowIds.map((id) => updateProject(id, { status })));
      setIsBulkStatusOpen(false);
      setIsMoreActionsOpen(false);
      setSelectedRowIds([]);
      await loadData();
    } catch (err) {
      console.error('Bulk status update failed:', err);
      alert('Failed to update project statuses. Please try again.');
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleArchiveSelected = async () => {
    if (selectedRowIds.length === 0) {
      alert('Please select one or more projects first using the checkboxes.');
      return;
    }
    if (!window.confirm(`Archive ${selectedRowIds.length} selected project(s)?`)) {
      return;
    }
    try {
      setIsBulkUpdating(true);
      await Promise.all(selectedRowIds.map((id) => updateProject(id, { isDeleted: true })));
      setIsMoreActionsOpen(false);
      setSelectedRowIds([]);
      await loadData();
    } catch (err) {
      console.error('Archive failed:', err);
      alert('Failed to archive projects. Please try again.');
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'In Progress':
      case 'Active':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
            In Progress
          </span>
        );
      case 'At Risk':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800">
            At Risk
          </span>
        );
      case 'Completed':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
            Completed
          </span>
        );
      case 'Planning':
      case 'Planned':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
            Planning
          </span>
        );
      case 'On Hold':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
            On Hold
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
            {status}
          </span>
        );
    }
  };

  const getPriorityText = (priority: string) => {
    switch (priority) {
      case 'High':
      case 'Urgent':
        return <span className="text-xs font-semibold text-rose-600">High</span>;
      case 'Medium':
        return <span className="text-xs font-semibold text-amber-600">Medium</span>;
      case 'Low':
        return <span className="text-xs font-semibold text-emerald-600">Low</span>;
      default:
        return <span className="text-xs text-slate-600">{priority}</span>;
    }
  };

  const getManagerInitials = (name?: string) => {
    if (!name) return 'PM';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-5 pb-16">
      {/* 1. Header Section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm">
            <FolderKanban className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Project Management</h1>
            <p className="text-xs text-slate-500">Plan, execute and track client projects from initiation to delivery.</p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Project</span>
          </button>

          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-sm transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-slate-500" />
            <span>Import</span>
          </button>

          <ExportDropdown
            onExport={handleExport}
            disabled={isExporting}
            label={isExporting ? 'Exporting...' : 'Export'}
          />

          <div className="relative">
            <button
              data-action-dropdown-trigger
              aria-expanded={isMoreActionsOpen}
              type="button"
              onClick={() => setIsMoreActionsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-sm transition-colors cursor-pointer"
            >
              <span>••• More Actions</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {isMoreActionsOpen && (
              <ActionDropdownPanel
                onDismiss={() => setIsMoreActionsOpen(false)}
                className="w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreActionsOpen(false);
                    loadData();
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  <span>Refresh All Data</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreActionsOpen(false);
                    handleExport();
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Export Current View</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedRowIds.length === 0) {
                      alert('Please select one or more projects first using the checkboxes.');
                      return;
                    }
                    setIsBulkStatusOpen((prev) => !prev);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-2">
                    <CheckSquare className="w-3.5 h-3.5 text-slate-400" />
                    <span>Bulk Status Update</span>
                  </span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
                {isBulkStatusOpen && (
                  <div className="pl-7 pr-2 pb-1.5 space-y-0.5">
                    {PROJECT_STATUS_OPTIONS.map((status) => (
                      <button
                        key={status}
                        type="button"
                        disabled={isBulkUpdating}
                        onClick={() => handleBulkStatusUpdate(status)}
                        className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-blue-50 hover:text-blue-700 text-slate-600 transition-colors disabled:opacity-50"
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  disabled={isBulkUpdating}
                  onClick={handleArchiveSelected}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 text-rose-600 flex items-center gap-2 border-t border-slate-100 disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5 text-rose-500" />
                  <span>{isBulkUpdating ? 'Archiving...' : 'Archive Selected'}</span>
                </button>
              </ActionDropdownPanel>
            )}
          </div>
        </div>
      </div>

      {/* 2. Six KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Total Projects */}
        <div
          onClick={() => handleKpiStatusClick('All')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Total Projects</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{kpis?.totalProjects?.value ?? 24}</div>
            <div className="text-[11px] font-medium text-emerald-600 mt-0.5 flex items-center gap-0.5">
              <span>{kpis?.totalProjects?.trend ?? '↑ +20% vs last month'}</span>
            </div>
          </div>
        </div>

        {/* Active Projects */}
        <div
          onClick={() => handleKpiStatusClick('In Progress')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between cursor-pointer hover:border-emerald-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Active Projects</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Play className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{kpis?.activeProjects?.value ?? 16}</div>
            <div className="text-[11px] font-medium text-emerald-600 mt-0.5 flex items-center gap-0.5">
              <span>{kpis?.activeProjects?.trend ?? '↑ +23% vs last month'}</span>
            </div>
          </div>
        </div>

        {/* Planning */}
        <div
          onClick={() => handleKpiStatusClick('Planning')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between cursor-pointer hover:border-purple-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Planning</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{kpis?.planning?.value ?? 4}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5 flex items-center gap-0.5">
              <span>{kpis?.planning?.trend ?? '↑ +0% vs last month'}</span>
            </div>
          </div>
        </div>

        {/* At Risk */}
        <div
          onClick={() => handleKpiStatusClick('At Risk')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between cursor-pointer hover:border-rose-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">At Risk</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{kpis?.atRisk?.value ?? 2}</div>
            <div className="text-[11px] font-medium text-rose-600 mt-0.5 flex items-center gap-0.5">
              <span>{kpis?.atRisk?.trend ?? '↑ +100% vs last month'}</span>
            </div>
          </div>
        </div>

        {/* Completed */}
        <div
          onClick={() => handleKpiStatusClick('Completed')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between cursor-pointer hover:border-emerald-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Completed</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{kpis?.completed?.value ?? 7}</div>
            <div className="text-[11px] font-medium text-emerald-600 mt-0.5 flex items-center gap-0.5">
              <span>{kpis?.completed?.trend ?? '↑ +40% vs last month'}</span>
            </div>
          </div>
        </div>

        {/* Overdue */}
        <div
          onClick={() => handleKpiStatusClick('At Risk')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between cursor-pointer hover:border-rose-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Overdue</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">{kpis?.overdue?.value ?? 3}</div>
            <div className="text-[11px] font-medium text-rose-600 mt-0.5 flex items-center gap-0.5">
              <span>{kpis?.overdue?.trend ?? '↓ +50% vs last month'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Navigation View Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => onTabChange('projects')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeMainTab === 'projects'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FolderKanban className="w-4 h-4" />
          <span>All Projects</span>
        </button>

        <button
          onClick={() => onTabChange('kanban')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeMainTab === 'kanban'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Kanban className="w-4 h-4" />
          <span>Kanban Board</span>
        </button>

        <button
          onClick={() => onTabChange('gantt')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeMainTab === 'gantt'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <GanttChart className="w-4 h-4" />
          <span>Gantt Chart</span>
        </button>

        <button
          onClick={() => onTabChange('timeline')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeMainTab === 'timeline'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <CalendarClock className="w-4 h-4" />
          <span>Timeline</span>
        </button>

        <button
          onClick={() => onTabChange('resources')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeMainTab === 'resources'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Resources</span>
        </button>
      </div>

      {/* 4. Main Body: Left Sidebars + Right Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column (3 cols): Project Types & Saved Views */}
        <div className="lg:col-span-3 space-y-4">
          {/* Card 1: Project Types */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Project Types</h2>
              <button
                type="button"
                onClick={() => setIsAddProjectTypeOpen(true)}
                className="w-5 h-5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-blue-600 flex items-center justify-center transition-colors cursor-pointer"
                title="Add Project Type"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              {[
                { name: 'All Projects', count: typeCounts['All Projects'] ?? 24 },
                { name: 'Web Development', count: typeCounts['Web Development'] ?? 7 },
                { name: 'Mobile Applications', count: typeCounts['Mobile Applications'] ?? 5 },
                { name: 'CRM Implementation', count: typeCounts['CRM Implementation'] ?? 4 },
                { name: 'IT Consulting', count: typeCounts['IT Consulting'] ?? 3 },
                { name: 'Maintenance & Support', count: typeCounts['Maintenance & Support'] ?? 3 },
                { name: 'Others', count: typeCounts['Others'] ?? 2 },
                ...customProjectTypes.map((t) => ({ name: t, count: 0 })),
              ].map((item) => {
                const isActive = selectedType === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setSelectedType(item.name);
                      setPage(1);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{item.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                        isActive
                          ? 'bg-blue-200 text-blue-800'
                          : 'bg-slate-100 text-slate-600'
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
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Saved Views</h2>
              <button
                type="button"
                onClick={() => setIsSaveProjectViewOpen(true)}
                className="w-5 h-5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-blue-600 flex items-center justify-center transition-colors cursor-pointer"
                title="Save current view"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              {[
                { id: 'all', label: 'All Projects' },
                { id: 'my', label: 'My Projects' },
                { id: 'active', label: 'Active Projects' },
                { id: 'due_this_month', label: 'Due This Month' },
                { id: 'at_risk', label: 'At Risk Projects' },
                { id: 'completed', label: 'Completed Projects' },
                ...customSavedViews,
              ].map((view) => {
                const isActive = selectedSavedView === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => {
                      setSelectedSavedView(view.id);
                      setPage(1);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span>{view.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column (9 cols): Filters + Main Table */}
        <div className="lg:col-span-9 space-y-4">
          {/* Filter Bar (Aligned exactly to Reference Image 3) */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm space-y-2.5">
            {/* Row 1: Search Input (flex-1) + My Filters + Advanced Filters */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search projects by name, code, client, or manager..."
                  className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* My Filters Button & Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsMyFiltersOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs shrink-0 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5 text-navy-800" />
                  <span>My Filters</span>
                </button>

                {isMyFiltersOpen && (
                  <div className="absolute right-0 mt-1 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-30 text-xs animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-3 py-1 font-semibold text-[10px] text-slate-400 uppercase tracking-wider">
                      Saved Filters
                    </div>
                    {[
                      { id: 'all', label: 'All Projects' },
                      { id: 'my', label: 'My Projects' },
                      { id: 'active', label: 'Active Projects' },
                      { id: 'due_this_month', label: 'Due This Month' },
                      { id: 'at_risk', label: 'At Risk Projects' },
                      ...customSavedViews,
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setSelectedSavedView(f.id);
                          setIsMyFiltersOpen(false);
                          setPage(1);
                        }}
                        className={`w-full text-left px-3 py-1.5 hover:bg-blue-50 hover:text-blue-700 transition-colors ${
                          selectedSavedView === f.id
                            ? 'text-blue-700 font-bold bg-blue-50/60'
                            : 'text-slate-700'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Advanced Filters Button */}
              <button
                type="button"
                onClick={() => setIsAdvancedFiltersOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs shrink-0 cursor-pointer"
              >
                <Filter className="w-3.5 h-3.5 text-navy-800" />
                <span>Advanced Filters</span>
              </button>
            </div>

            {/* Row 2: Status, Client, Project Type, Manager, Priority + Clear All (Far Right, Exact Single Row) */}
            <div className="flex items-center justify-between gap-2 pt-0.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-2 shrink-0">
                {/* Status Dropdown */}
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 cursor-pointer"
                >
                  <option value="All">Status: All</option>
                  <option value="In Progress">In Progress</option>
                  <option value="At Risk">At Risk</option>
                  <option value="Completed">Completed</option>
                  <option value="Planning">Planning</option>
                  <option value="On Hold">On Hold</option>
                </select>

                {/* Client Dropdown */}
                <select
                  value={clientFilter}
                  onChange={(e) => {
                    setClientFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 cursor-pointer"
                >
                  <option value="All">Client: All</option>
                  <option value="Nexora Tech Pvt. Ltd.">Nexora Tech Pvt. Ltd.</option>
                  <option value="UrbanHub Retail">UrbanHub Retail</option>
                  <option value="TravelExpertz Pvt. Ltd.">TravelExpertz Pvt. Ltd.</option>
                  <option value="HealSphere Wellness">HealSphere Wellness</option>
                  <option value="CricketAdda">CricketAdda</option>
                  <option value="Glaars Logistics">Glaars Logistics</option>
                  <option value="Villa B on the Sea">Villa B on the Sea</option>
                  <option value="Bharatronix Pvt. Ltd.">Bharatronix Pvt. Ltd.</option>
                  <option value="Yatra Expertz">Yatra Expertz</option>
                  <option value="Acme Corporation">Acme Corporation</option>
                </select>

                {/* Project Type Dropdown */}
                <select
                  value={selectedType}
                  onChange={(e) => {
                    setSelectedType(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 cursor-pointer"
                >
                  <option value="All Projects">Project Type: All</option>
                  <option value="Web Development">Web Development</option>
                  <option value="Mobile Applications">Mobile Applications</option>
                  <option value="CRM Implementation">CRM Implementation</option>
                  <option value="IT Consulting">IT Consulting</option>
                  <option value="Maintenance & Support">Maintenance & Support</option>
                  <option value="Others">Others</option>
                  {customProjectTypes.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>

                {/* Manager Dropdown */}
                <select
                  value={managerFilter}
                  onChange={(e) => {
                    setManagerFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 cursor-pointer"
                >
                  <option value="All">Manager: All</option>
                  <option value="Aman Sharma">Aman Sharma</option>
                  <option value="Neha Rao">Neha Rao</option>
                  <option value="Vikram Khanna">Vikram Khanna</option>
                  <option value="Rohan Kumar">Rohan Kumar</option>
                  <option value="Nikhil Gupta">Nikhil Gupta</option>
                  <option value="Priya Sharma">Priya Sharma</option>
                  <option value="Aman Saini">Aman Saini</option>
                </select>

                {/* Priority Dropdown */}
                <select
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 cursor-pointer"
                >
                  <option value="All">Priority: All</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              {/* Clear All on the far right (in blue) */}
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors py-1 px-1.5 shrink-0 ml-auto cursor-pointer"
                title="Clear All Filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            </div>
          </div>

          {/* Main Projects Table Card */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            {/* Table Header Bar */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50/50">
              <div className="text-xs font-bold text-slate-800">
                Projects ({totalCount})
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsManageColumnsOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3 text-slate-400" />
                  <span>Manage Columns</span>
                </button>
                <button
                  type="button"
                  onClick={handleSortToggle}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  <span>Sort: {sortOrder === 'asc' ? 'A→Z' : 'Z→A'}</span>
                </button>
                <button
                  type="button"
                  onClick={loadData}
                  className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 cursor-pointer"
                  title="Refresh"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Table Container */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 px-3.5 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedRowIds.length === projects.length && projects.length > 0}
                        onChange={toggleSelectAll}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                    </th>
                    <th className="py-2.5 px-3 min-w-[200px]">Project Name / Code ↕</th>
                    {visibleColumns.client && <th className="py-2.5 px-3 min-w-[150px]">Client ↕</th>}
                    {visibleColumns.projectManager && <th className="py-2.5 px-3 min-w-[130px]">Project Manager ↕</th>}
                    {visibleColumns.status && <th className="py-2.5 px-3 min-w-[100px]">Status ↕</th>}
                    {visibleColumns.priority && <th className="py-2.5 px-3 min-w-[80px]">Priority ↕</th>}
                    {visibleColumns.startDate && <th className="py-2.5 px-3 min-w-[95px]">Start Date ↕</th>}
                    {visibleColumns.dueDate && <th className="py-2.5 px-3 min-w-[95px]">Due Date ↕</th>}
                    {visibleColumns.progress && <th className="py-2.5 px-3 min-w-[110px]">Progress ↕</th>}
                    {visibleColumns.tasks && <th className="py-2.5 px-3 min-w-[80px]">Tasks</th>}
                    {visibleColumns.actions && <th className="py-2.5 px-3 text-center min-w-[70px]">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-400">
                        Loading projects...
                      </td>
                    </tr>
                  ) : projects.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-400">
                        No projects match the selected criteria.
                      </td>
                    </tr>
                  ) : (
                    sortedProjects.map((proj) => {
                      const isSelected = selectedRowIds.includes(proj._id);
                      return (
                        <tr
                          key={proj._id}
                          onClick={() => setSelectedProject(proj)}
                          className={`hover:bg-blue-50/40 cursor-pointer transition-colors ${
                            isSelected ? 'bg-blue-50/60' : ''
                          }`}
                        >
                          <td className="py-3 px-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => toggleSelectRow(proj._id, e as any)}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                          </td>

                          {/* Project Name & Code */}
                          <td className="py-3 px-3">
                            <Link
                              href={`/projects/${proj._id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-semibold text-slate-900 hover:text-blue-600 transition-colors block"
                            >
                              {proj.title}
                            </Link>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              {proj.projectCode}
                            </div>
                          </td>

                          {/* Client */}
                          {visibleColumns.client && (
                            <td className="py-3 px-3">
                              <span className="text-slate-800 font-medium">{proj.clientName}</span>
                            </td>
                          )}

                          {/* Manager */}
                          {visibleColumns.projectManager && (
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                                  {getManagerInitials(proj.projectManagerName)}
                                </div>
                                <span className="text-slate-700 truncate">{proj.projectManagerName}</span>
                              </div>
                            </td>
                          )}

                          {/* Status */}
                          {visibleColumns.status && (
                            <td className="py-3 px-3">
                              {getStatusBadge(proj.status)}
                            </td>
                          )}

                          {/* Priority */}
                          {visibleColumns.priority && (
                            <td className="py-3 px-3">
                              {getPriorityText(proj.priority)}
                            </td>
                          )}

                          {/* Start Date */}
                          {visibleColumns.startDate && (
                            <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                              {proj.startDate}
                            </td>
                          )}

                          {/* Due Date */}
                          {visibleColumns.dueDate && (
                            <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                              {proj.deadline}
                            </td>
                          )}

                          {/* Progress */}
                          {visibleColumns.progress && (
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2">
                                <div className="w-16 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      proj.status === 'Completed'
                                        ? 'bg-emerald-500'
                                        : proj.status === 'At Risk'
                                        ? 'bg-rose-500'
                                        : 'bg-blue-600'
                                    }`}
                                    style={{ width: `${proj.progressPercentage}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-medium text-slate-700 w-8">
                                  {proj.progressPercentage}%
                                </span>
                              </div>
                            </td>
                          )}

                          {/* Tasks */}
                          {visibleColumns.tasks && (
                            <td className="py-3 px-3 text-slate-600 whitespace-nowrap text-[11px]">
                              {proj.tasksCompleted} / {proj.tasksTotal}
                            </td>
                          )}

                          {/* Actions */}
                          {visibleColumns.actions && (
                            <td className="py-3 px-3 text-center relative" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-center gap-1">
                                <Link
                                  href={`/projects/${proj._id}`}
                                  className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-blue-600 transition-colors"
                                  title="Open Details"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => setSelectedProject(proj)}
                                  className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                                  title="Quick Preview"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <div
                                  className="relative"
                                >
                                  <button
                                    data-action-dropdown-trigger
                                    aria-expanded={openRowActionId === proj._id}
                                    type="button"
                                    onClick={() => setOpenRowActionId((prev) => (prev === proj._id ? null : proj._id))}
                                    className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                                    title="Options"
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" />
                                  </button>

                                  {openRowActionId === proj._id && (
                                    <ActionDropdownPanel
                                      onDismiss={() => setOpenRowActionId(null)}
                                      className="w-36 bg-white rounded-xl shadow-xl border border-slate-100 py-1 text-left text-xs animate-in fade-in zoom-in-95 duration-100"
                                    >
                                      <Link
                                        href={`/projects/${proj._id}`}
                                        className="block px-3 py-1.5 hover:bg-slate-50 text-slate-700"
                                      >
                                        View Details
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenRowActionId(null);
                                          setSelectedProject(proj);
                                        }}
                                        className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700"
                                      >
                                        Quick Preview
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenRowActionId(null);
                                          navigator.clipboard?.writeText(proj.projectCode);
                                          alert(`Copied ${proj.projectCode} to clipboard!`);
                                        }}
                                        className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700"
                                      >
                                        Copy Code
                                      </button>
                                    </ActionDropdownPanel>
                                  )}
                                </div>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-600">
              <div>
                Showing {Math.min((page - 1) * limit + 1, totalCount)} -{' '}
                {Math.min(page * limit, totalCount)} of {totalCount} projects
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span>Rows per page:</span>
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    className="border border-slate-200 rounded px-2 py-0.5 bg-white text-xs"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  {Array.from({ length: totalPages }).map((_, idx) => {
                    const pageNum = idx + 1;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPage(pageNum)}
                        className={`w-6 h-6 rounded text-xs font-semibold ${
                          page === pageNum
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Slide-in Preview Drawer */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-sm flex justify-end"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
                  {getManagerInitials(selectedProject.projectManagerName)}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">
                    {selectedProject.title}
                  </h3>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {selectedProject.projectCode} • {selectedProject.clientName}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/projects/${selectedProject._id}`}
                  className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors flex items-center gap-1"
                >
                  <span>Open Full</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
                <button
                  onClick={() => setSelectedProject(null)}
                  className="p-1 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Summary Stats */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Status</div>
                  <div className="mt-1">{getStatusBadge(selectedProject.status)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Priority</div>
                  <div className="mt-1">{getPriorityText(selectedProject.priority)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Progress</div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {selectedProject.progressPercentage}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Tasks Completed</div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {selectedProject.tasksCompleted} / {selectedProject.tasksTotal}
                  </div>
                </div>
              </div>

              {/* Dates & Timeline */}
              <div className="space-y-2 border-b border-slate-100 pb-4">
                <h4 className="text-xs font-bold text-slate-800">Timeline</h4>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Start Date:</span>
                  <span className="font-semibold text-slate-800">{selectedProject.startDate}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Target Due Date:</span>
                  <span className="font-semibold text-slate-800">{selectedProject.deadline}</span>
                </div>
              </div>

              {/* Client & Manager */}
              <div className="space-y-2 border-b border-slate-100 pb-4">
                <h4 className="text-xs font-bold text-slate-800">Key Stakeholders</h4>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Client Company:</span>
                  <span className="font-semibold text-slate-800">{selectedProject.clientName}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Project Manager:</span>
                  <span className="font-semibold text-slate-800">{selectedProject.projectManagerName}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Project Type:</span>
                  <span className="font-semibold text-slate-800">{selectedProject.projectType}</span>
                </div>
              </div>

              {/* Milestones Preview */}
              {selectedProject.milestones && selectedProject.milestones.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-800">Milestones ({selectedProject.milestones.length})</h4>
                  <div className="space-y-1.5">
                    {selectedProject.milestones.map((m) => (
                      <div
                        key={m.milestoneId}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 bg-slate-50/50"
                      >
                        <div>
                          <div className="font-semibold text-slate-800">{m.title}</div>
                          <div className="text-[10px] text-slate-400">Due: {m.dueDate}</div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                            m.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Render Modals */}
      <AddProjectTypeModal
        isOpen={isAddProjectTypeOpen}
        onClose={() => setIsAddProjectTypeOpen(false)}
        onAdd={handleAddProjectType}
      />

      <SaveProjectViewModal
        isOpen={isSaveProjectViewOpen}
        onClose={() => setIsSaveProjectViewOpen(false)}
        onSave={handleSaveProjectView}
      />

      <ImportProjectsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSuccess={loadData}
      />

      <ManageProjectColumnsModal
        isOpen={isManageColumnsOpen}
        onClose={() => setIsManageColumnsOpen(false)}
        visibleColumns={visibleColumns}
        onToggleColumn={handleToggleColumn}
        onResetColumns={handleResetColumns}
      />

      <AdvancedProjectFiltersModal
        isOpen={isAdvancedFiltersOpen}
        onClose={() => setIsAdvancedFiltersOpen(false)}
        filters={{
          status: statusFilter,
          client: clientFilter,
          projectType: selectedType,
          manager: managerFilter,
          priority: priorityFilter,
        }}
        onFilterChange={(key, value) => {
          if (key === 'status') setStatusFilter(value);
          if (key === 'client') setClientFilter(value);
          if (key === 'projectType') setSelectedType(value);
          if (key === 'manager') setManagerFilter(value);
          if (key === 'priority') setPriorityFilter(value);
          setPage(1);
        }}
        onClearFilters={handleClearAll}
      />
    </div>
  );
}

'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  FolderKanban,
  Plus,
  ExternalLink,
  ChevronDown,
  Search,
  Filter,
  RotateCcw,
  LayoutGrid,
  List,
  CheckCircle2,
  AlertCircle,
  Clock,
  User,
  Calendar,
  CheckSquare,
  AlertTriangle,
  MoveRight,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { fetchProjectKanban, updateKanbanTaskStatus } from '@/lib/projectsApi';
import { KanbanBoardResponse, KanbanTaskItem } from '@/types/projects';
import { useAuth } from '@/context/AuthContext';

interface ProjectKanbanBoardViewProps {
  onTabChange: (tab: 'projects' | 'kanban' | 'gantt' | 'timeline' | 'resources') => void;
  onOpenAddTask?: () => void;
}

export function ProjectKanbanBoardView({
  onTabChange,
  onOpenAddTask,
}: ProjectKanbanBoardViewProps) {
  const [data, setData] = useState<KanbanBoardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [showMyTasksOnly, setShowMyTasksOnly] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'board' | 'compact'>('board');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'name'>('dueDate');
  const [movingTaskId, setMovingTaskId] = useState<string | null>(null);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState<boolean>(false);
  const [openTaskMenuId, setOpenTaskMenuId] = useState<string | null>(null);

  const router = useRouter();
  const { user } = useAuth();
  const myName = user?.employee?.fullName || '';

  const projectId = 'PRJ-2026-001'; // Default canonical showcase project
  const projectDetailHref = `/projects/${data?.project?._id || 'PRJ-2026-001'}`;

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchProjectKanban(projectId, {
        search,
        assignee: assigneeFilter === 'All' ? undefined : assigneeFilter,
        priority: priorityFilter === 'All' ? undefined : priorityFilter,
      });
      setData(res);
    } catch (err) {
      console.error('Failed to load Kanban data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, assigneeFilter, priorityFilter]);

  const handleMoveStage = async (
    taskId: string,
    newStatus: 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Completed'
  ) => {
    if (!data) return;
    setMovingTaskId(taskId);
    try {
      await updateKanbanTaskStatus(projectId, taskId, newStatus);
      await loadData();
    } catch (err) {
      console.error('Failed to update task status:', err);
    } finally {
      setMovingTaskId(null);
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'High':
      case 'Urgent':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700">High</span>;
      case 'Medium':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700">Medium</span>;
      case 'Completed':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700">Completed</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">{priority}</span>;
    }
  };

  const STAGES: Array<{
    key: 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Completed';
    label: string;
    borderTopColor: string;
    badgeBg: string;
    badgeColor: string;
  }> = [
    { key: 'To Do', label: 'To Do', borderTopColor: 'border-blue-500', badgeBg: 'bg-blue-100', badgeColor: 'text-blue-800' },
    { key: 'In Progress', label: 'In Progress', borderTopColor: 'border-sky-500', badgeBg: 'bg-sky-100', badgeColor: 'text-sky-800' },
    { key: 'In Review', label: 'In Review', borderTopColor: 'border-purple-500', badgeBg: 'bg-purple-100', badgeColor: 'text-purple-800' },
    { key: 'Blocked', label: 'Blocked', borderTopColor: 'border-rose-500', badgeBg: 'bg-rose-100', badgeColor: 'text-rose-800' },
    { key: 'Completed', label: 'Completed', borderTopColor: 'border-emerald-500', badgeBg: 'bg-emerald-100', badgeColor: 'text-emerald-800' },
  ];

  const PRIORITY_RANK: Record<string, number> = { High: 0, Urgent: 0, Medium: 1, Low: 2 };

  const processedColumns = useMemo(() => {
    const result: Record<string, KanbanTaskItem[]> = {};
    STAGES.forEach((col) => {
      let list = [...(data?.columns?.[col.key] || [])];
      if (showMyTasksOnly && myName) {
        list = list.filter(
          (t) => (t.assignedToName || '').toLowerCase() === myName.toLowerCase()
        );
      }
      list.sort((a, b) => {
        if (sortBy === 'priority') {
          return (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3);
        }
        if (sortBy === 'name') {
          return (a.title || '').localeCompare(b.title || '');
        }
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
        return da - db;
      });
      result[col.key] = list;
    });
    return result;
  }, [data, showMyTasksOnly, myName, sortBy]);

  const allVisibleTasks = useMemo(
    () => STAGES.flatMap((col) => processedColumns[col.key] || []),
    [processedColumns]
  );

  return (
    <div className="space-y-4 pb-20">
      {/* 1. Header Section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm">
            <FolderKanban className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Project Kanban Board</h1>
            <p className="text-xs text-slate-500">Track and manage project tasks visually across workflow stages.</p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <button
            onClick={() => onOpenAddTask ? onOpenAddTask() : alert('Add Task Modal')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>

          <Link
            href={`/projects/${data?.project?._id || 'PRJ-2026-001'}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-sm transition-colors"
          >
            <ExternalLink className="w-4 h-4 text-slate-500" />
            <span>Open Project Details</span>
          </Link>

          <div className="relative">
            <button
              data-action-dropdown-trigger
              aria-expanded={isMoreActionsOpen}
              onClick={() => setIsMoreActionsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-sm transition-colors"
            >
              <span>••• More Actions</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {isMoreActionsOpen && (
              <ActionDropdownPanel
                onDismiss={() => setIsMoreActionsOpen(false)}
                className="w-52 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 text-xs animate-in fade-in zoom-in-95 duration-100"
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
                  <span>Refresh Board</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreActionsOpen(false);
                    setSearch('');
                    setAssigneeFilter('All');
                    setPriorityFilter('All');
                    setShowMyTasksOnly(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                >
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <span>Clear All Filters</span>
                </button>
                <Link
                  href={projectDetailHref}
                  onClick={() => setIsMoreActionsOpen(false)}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  <span>Open Project Details</span>
                </Link>
              </ActionDropdownPanel>
            )}
          </div>
        </div>
      </div>

      {/* 2. Showcase Project Banner Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <FolderKanban className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-slate-900">
                  {data?.project?.title || 'Nexora CRM Implementation'}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800">
                  {data?.project?.status || 'In Progress'}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Client: <span className="font-medium text-slate-700">{data?.project?.clientName || 'Nexora Tech Pvt. Ltd.'}</span> | Code: <span className="font-mono">{data?.project?.projectCode || 'PRJ-10047'}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            {/* Progress */}
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                {data?.project?.progressPercentage || 72}% Complete
              </div>
              <div className="w-32 bg-slate-200 rounded-full h-1.5 mt-1 overflow-hidden">
                <div
                  className="bg-blue-600 h-1.5 rounded-full"
                  style={{ width: `${data?.project?.progressPercentage || 72}%` }}
                />
              </div>
            </div>

            {/* Dates */}
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <div>
                <span className="text-[10px] text-slate-400 block">Start Date</span>
                <span className="font-semibold text-slate-700">{data?.project?.startDate || 'Jan 05, 2026'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <div>
                <span className="text-[10px] text-slate-400 block">Due Date</span>
                <span className="font-semibold text-slate-700">{data?.project?.deadline || 'Mar 20, 2026'}</span>
              </div>
            </div>

            {/* PM */}
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center">
                AS
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Project Manager</span>
                <span className="font-semibold text-slate-700">{data?.project?.projectManagerName || 'Aman Sharma'}</span>
              </div>
            </div>

            {/* Team */}
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center">
                <User className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Team</span>
                <span className="font-semibold text-slate-700">{data?.project?.teamCount || 6} Members</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
        <button
          onClick={() => onTabChange('projects')}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          All Tasks
        </button>
        <button
          className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow-sm"
        >
          Kanban Board
        </button>
        <button
          onClick={() => onTabChange('gantt')}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Gantt Chart
        </button>
        <button
          onClick={() => onTabChange('timeline')}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Timeline
        </button>
        <button
          onClick={() => onTabChange('projects')}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Task List
        </button>
        <button
          onClick={() => router.push(`${projectDetailHref}?tab=documents`)}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Documents
        </button>
        <button
          onClick={() => router.push(`${projectDetailHref}?tab=history`)}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Reports
        </button>
      </div>

      {/* 4. Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks by name, project or keyword..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <select
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
            defaultValue="PRJ-10047"
          >
            <option value="PRJ-10047">Project: Nexora CRM Implementation</option>
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
          >
            <option value="All">Assignee: All</option>
            <option value="Aman Sharma">Aman Sharma</option>
            <option value="Neha Rao">Neha Rao</option>
            <option value="Vikram Khanna">Vikram Khanna</option>
            <option value="Rohan Kumar">Rohan Kumar</option>
            <option value="Priya Sharma">Priya Sharma</option>
            <option value="Nikhil Gupta">Nikhil Gupta</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
          >
            <option value="All">Priority: All</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <button
            onClick={() => {
              setSearch('');
              setAssigneeFilter('All');
              setPriorityFilter('All');
            }}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="border border-slate-200 rounded-lg p-0.5 bg-slate-50 flex items-center">
            <button
              onClick={() => setViewMode('board')}
              className={`p-1 rounded text-xs flex items-center gap-1 ${
                viewMode === 'board' ? 'bg-white shadow-sm font-semibold text-blue-600' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Board View</span>
            </button>
            <button
              onClick={() => setViewMode('compact')}
              className={`p-1 rounded text-xs flex items-center gap-1 ${
                viewMode === 'compact' ? 'bg-white shadow-sm font-semibold text-blue-600' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Compact View</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5. Kanban Columns Grid */}
      {viewMode === 'board' ? (
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3.5 items-start">
        {STAGES.map((col) => {
          const tasks = processedColumns[col.key] || [];
          return (
            <div
              key={col.key}
              className="bg-slate-50/70 border border-slate-200 rounded-xl p-3 flex flex-col space-y-3 min-h-[500px]"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800">{col.label}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${col.badgeBg} ${col.badgeColor}`}>
                    {tasks.length}
                  </span>
                </div>
                <button
                  onClick={() => onOpenAddTask ? onOpenAddTask() : alert(`Add task to ${col.label}`)}
                  className="text-slate-400 hover:text-blue-600 transition-colors p-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Tasks List */}
              <div className="space-y-2.5 flex-1 overflow-y-auto">
                {tasks.map((task) => (
                  <div
                    key={task.taskId}
                    className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow relative space-y-2.5"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-semibold text-slate-900 leading-snug">
                        {task.title}
                      </h4>
                      <div className="relative">
                        <button
                          data-action-dropdown-trigger
                          aria-expanded={openTaskMenuId === task.taskId}
                          aria-label="More actions"
                          onClick={() =>
                            setOpenTaskMenuId((prev) => (prev === task.taskId ? null : task.taskId))
                          }
                          className="text-slate-300 hover:text-slate-600 p-0.5"
                        >
                          <span className="text-xs">•••</span>
                        </button>
                        {openTaskMenuId === task.taskId && (
                          <ActionDropdownPanel
                            onDismiss={() => setOpenTaskMenuId(null)}
                            className="w-40 bg-white rounded-lg shadow-xl border border-slate-100 py-1 text-left text-[11px] animate-in fade-in zoom-in-95 duration-100"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(task.taskId);
                                setOpenTaskMenuId(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700"
                            >
                              Copy Task ID
                            </button>
                            <Link
                              href={projectDetailHref}
                              onClick={() => setOpenTaskMenuId(null)}
                              className="block px-3 py-1.5 hover:bg-slate-50 text-slate-700"
                            >
                              Open in Project
                            </Link>
                          </ActionDropdownPanel>
                        )}
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-400">Nexora CRM Implementation</div>

                    {/* Blocked Reason Alert Banner */}
                    {task.blockedReason && (
                      <div className="bg-rose-50 border border-rose-200 text-rose-700 px-2 py-1 rounded text-[10px] font-medium flex items-center gap-1.5">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{task.blockedReason}</span>
                      </div>
                    )}

                    {/* Metadata Footer */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[9px] font-bold flex items-center justify-center">
                          {task.assignedToInitials}
                        </div>
                        <span className="text-[10px] text-slate-600 truncate max-w-[80px]">
                          {task.assignedToName}
                        </span>
                      </div>

                      <div>{getPriorityBadge(task.priority)}</div>
                    </div>

                    {/* Due Date & Subtasks count */}
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>Due: {task.dueDate}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <CheckSquare className="w-3 h-3 text-slate-400" />
                        <span>{task.checklistCompleted}/{task.checklistTotal}</span>
                      </div>
                    </div>

                    {/* Stage transition quick selector */}
                    <div className="pt-1 border-t border-slate-50 flex items-center justify-end gap-1">
                      <span className="text-[9px] text-slate-400">Move:</span>
                      <select
                        value={task.status}
                        onChange={(e) => handleMoveStage(task.taskId, e.target.value as any)}
                        disabled={movingTaskId === task.taskId}
                        className="text-[9px] border border-slate-200 rounded px-1 py-0.5 bg-slate-50 text-slate-600"
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="In Review">In Review</option>
                        <option value="Blocked">Blocked</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  </div>
                ))}

                {/* Add Task Button at bottom of column */}
                <button
                  onClick={() => onOpenAddTask ? onOpenAddTask() : alert(`Add Task to ${col.label}`)}
                  className="w-full py-2 rounded-lg border border-dashed border-slate-300 text-slate-500 hover:border-blue-400 hover:text-blue-600 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
      ) : (
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-3.5">Task</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Assignee</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3">Checklist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {allVisibleTasks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No tasks match the current filters.
                  </td>
                </tr>
              ) : (
                allVisibleTasks.map((task) => (
                  <tr key={task.taskId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3.5 font-medium text-slate-900">{task.title}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={task.status}
                        onChange={(e) => handleMoveStage(task.taskId, e.target.value as any)}
                        disabled={movingTaskId === task.taskId}
                        className="text-[11px] border border-slate-200 rounded px-1.5 py-0.5 bg-white text-slate-600"
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="In Review">In Review</option>
                        <option value="Blocked">Blocked</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">{task.assignedToName}</td>
                    <td className="py-2.5 px-3">{getPriorityBadge(task.priority)}</td>
                    <td className="py-2.5 px-3 text-slate-600">{task.dueDate}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {task.checklistCompleted}/{task.checklistTotal}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* 6. Bottom Sticky Summary Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-slate-200 px-6 py-2.5 shadow-lg flex flex-wrap items-center justify-between text-xs text-slate-600 lg:pl-[290px]">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-slate-900">
            Total Tasks: {data?.summary?.totalTasks ?? 30}
          </span>
          <span className="text-slate-300">|</span>
          <span>To Do: <strong className="text-slate-800">{data?.summary?.toDo ?? 8}</strong></span>
          <span>In Progress: <strong className="text-slate-800">{data?.summary?.inProgress ?? 6}</strong></span>
          <span>In Review: <strong className="text-slate-800">{data?.summary?.inReview ?? 4}</strong></span>
          <span>Blocked: <strong className="text-rose-600">{data?.summary?.blocked ?? 2}</strong></span>
          <span>Completed: <strong className="text-emerald-600">{data?.summary?.completed ?? 10}</strong></span>
        </div>

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showMyTasksOnly}
              onChange={(e) => setShowMyTasksOnly(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Show only my tasks</span>
          </label>

          <div className="flex items-center gap-1 text-slate-600">
            <span>Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'dueDate' | 'priority' | 'name')}
              className="border border-slate-200 rounded px-2 py-0.5 text-xs bg-white"
            >
              <option value="dueDate">Due Date (Earliest)</option>
              <option value="priority">Priority (High to Low)</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

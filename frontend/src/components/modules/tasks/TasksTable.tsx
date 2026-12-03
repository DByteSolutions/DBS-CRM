'use client';

import React, { useCallback, useRef, useState } from 'react';
import { useDismissable } from '@/hooks/useDismissable';
import {
  CheckSquare,
  Phone,
  Users,
  Briefcase,
  FileText,
  MoreHorizontal,
  User,
  Building2,
  Search,
  Filter,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Eye,
  Edit2,
  CalendarClock,
  RotateCw,
} from 'lucide-react';
import { Task } from '@/lib/tasksApi';

interface TasksTableProps {
  tasks: Task[];
  loading?: boolean;
  total?: number;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  taskTypeFilter: string;
  onTaskTypeFilterChange: (val: string) => void;
  relatedToFilter: string;
  onRelatedToFilterChange: (val: string) => void;
  ownerFilter: string;
  onOwnerFilterChange: (val: string) => void;
  dueDateFilter: string;
  onDueDateFilterChange: (val: string) => void;
  employees?: Array<{ id: string; fullName: string }>;
  onClearFilters?: () => void;
  onTaskClick: (task: Task) => void;
  onCompleteTask: (taskId: string) => void;
  onReopenTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onRescheduleTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onBulkComplete?: (taskIds: string[]) => Promise<void>;
  onBulkDelete?: (taskIds: string[]) => Promise<void>;
  onAdvancedFilters?: () => void;
}

export function TasksTable({
  tasks,
  loading = false,
  total = tasks.length,
  page = 1,
  totalPages = 1,
  onPageChange,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  taskTypeFilter,
  onTaskTypeFilterChange,
  relatedToFilter,
  onRelatedToFilterChange,
  ownerFilter,
  onOwnerFilterChange,
  dueDateFilter,
  onDueDateFilterChange,
  employees = [],
  onClearFilters,
  onTaskClick,
  onCompleteTask,
  onReopenTask,
  onEditTask,
  onRescheduleTask,
  onDeleteTask,
  onBulkComplete,
  onBulkDelete,
  onAdvancedFilters,
}: TasksTableProps) {
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [rowActionFor, setRowActionFor] = useState<string | null>(null);
  const activeRowMenuRef = useRef<HTMLDivElement>(null);
  const closeRowMenu = useCallback(() => setRowActionFor(null), []);
  useDismissable(Boolean(rowActionFor), closeRowMenu, activeRowMenuRef);

  const toggleSelectTask = (taskId: string) => {
    const newSelected = new Set(selectedTasks);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTasks(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedTasks.size === tasks.length) {
      setSelectedTasks(new Set());
    } else {
      setSelectedTasks(new Set(tasks.map((t) => t._id)));
    }
  };

  const getTaskTypeIcon = (taskType: string) => {
    switch (taskType) {
      case 'Follow-up Call':
        return <Phone className="w-4 h-4" />;
      case 'Meeting':
        return <Users className="w-4 h-4" />;
      case 'Demo':
        return <Briefcase className="w-4 h-4" />;
      case 'Email':
        return <FileText className="w-4 h-4" />;
      case 'Project Task':
        return <Briefcase className="w-4 h-4" />;
      default:
        return <CheckSquare className="w-4 h-4" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
        return <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full">Completed</span>;
      case 'In Progress':
        return <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">In Progress</span>;
      case 'To Do':
        return <span className="px-2 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">Pending</span>;
      case 'Cancelled':
        return <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-700 rounded-full">Cancelled</span>;
      default:
        return <span className="px-2 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">{status}</span>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'Urgent':
        return <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-700 rounded-full">Urgent</span>;
      case 'High':
        return <span className="px-2 py-1 text-xs font-medium bg-orange-100 text-orange-700 rounded-full">High</span>;
      case 'Medium':
        return <span className="px-2 py-1 text-xs font-medium bg-amber-100 text-amber-700 rounded-full">Medium</span>;
      case 'Low':
        return <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full">Low</span>;
      default:
        return <span className="px-2 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">{priority}</span>;
    }
  };

  const getDueDateStatus = (task: Task) => {
    if (task.status === 'Completed') return 'text-slate-400';
    const dueDate = new Date(task.dueDate);
    const today = new Date();
    if (dueDate < today) return 'text-red-600 font-medium';
    if (dueDate.toDateString() === today.toDateString()) return 'text-amber-600 font-medium';
    return 'text-slate-600';
  };

  const getRelatedEntityIcon = (entityType?: string) => {
    switch (entityType) {
      case 'Lead':
        return <User className="w-3 h-3" />;
      case 'Client':
        return <Building2 className="w-3 h-3" />;
      case 'Project':
        return <Briefcase className="w-3 h-3" />;
      case 'Deal':
        return <Briefcase className="w-3 h-3" />;
      default:
        return null;
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden w-full">
      {/* Search and Filters */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search tasks by subject, code, lead, client, opportunity..."
              className="pl-10 pr-4 py-2 w-full text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <button
            type="button"
            onClick={onAdvancedFilters}
            className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium cursor-pointer"
          >
            <Filter className="w-4 h-4" />
            Advanced Filters
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">Status: All</option>
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="In Review">In Review</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <select
              value={taskTypeFilter}
              onChange={(e) => onTaskTypeFilterChange(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">Task Type: All</option>
              <option value="Follow-up Call">Follow-up Call</option>
              <option value="Meeting">Meeting</option>
              <option value="Demo">Demo</option>
              <option value="Email">Email</option>
              <option value="To-Do">To-Do</option>
              <option value="Project Task">Project Task</option>
            </select>
            <select
              value={relatedToFilter}
              onChange={(e) => onRelatedToFilterChange(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">Related To: All</option>
              <option value="Lead">Lead</option>
              <option value="Deal">Opportunity / Deal</option>
              <option value="Client">Client</option>
              <option value="Project">Project</option>
            </select>
            <select
              value={ownerFilter}
              onChange={(e) => onOwnerFilterChange(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">Owner: All</option>
              <option value="me">Me</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName}
                </option>
              ))}
            </select>
            <select
              value={dueDateFilter}
              onChange={(e) => onDueDateFilterChange(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">Due Date: All</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>

          {onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 px-2 py-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          )}
        </div>

        {/* Bulk Actions Bar */}
        {selectedTasks.size > 0 && (
          <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-xs">
            <span className="font-semibold text-blue-800">
              {selectedTasks.size} task{selectedTasks.size > 1 ? 's' : ''} selected
            </span>
            <div className="flex items-center gap-2">
              {onBulkComplete && (
                <button
                  type="button"
                  onClick={async () => {
                    await onBulkComplete(Array.from(selectedTasks));
                    setSelectedTasks(new Set());
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 font-medium cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Complete
                </button>
              )}
              {onBulkDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    await onBulkDelete(Array.from(selectedTasks));
                    setSelectedTasks(new Set());
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white hover:bg-rose-700 font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Selected
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedTasks(new Set())}
                className="px-2 py-1 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left">
                <input
                  type="checkbox"
                  checked={selectedTasks.size === tasks.length && tasks.length > 0}
                  onChange={toggleSelectAll}
                  className="rounded border-slate-300"
                />
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Task / Subject</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Type</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Related To</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Owner</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Due Date & Time</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Priority</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Reminder</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tasks.map((task) => (
              <tr key={task._id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={selectedTasks.has(task._id)}
                    onChange={() => toggleSelectTask(task._id)}
                    className="rounded border-slate-300"
                  />
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => onTaskClick(task)}
                    className="text-left hover:text-blue-600 transition-colors"
                  >
                    <div className="font-medium text-slate-900">{task.title}</div>
                    <div className="text-xs text-slate-500">{task.taskCode}</div>
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2 text-slate-600">
                    <span className="text-slate-400">{getTaskTypeIcon(task.taskType)}</span>
                    <span className="text-sm">{task.taskType}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  {task.relatedEntity ? (
                    <div className="flex items-center gap-2 text-slate-600">
                      <span className="text-slate-400">{getRelatedEntityIcon(task.relatedEntity.entityType)}</span>
                      <span className="text-sm">
                        {task.relatedEntity.entityType}: {task.relatedEntity.label || 'Unknown'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-sm text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-xs font-bold">
                      {task.assignedToName?.split(' ').map((n) => n[0]).join('') || 'DT'}
                    </div>
                    <span className="text-sm text-slate-600">{task.assignedToName || 'Unknown'}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className={`text-sm ${getDueDateStatus(task)}`}>
                    {new Date(task.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    {task.dueTime && <span className="ml-1">{task.dueTime}</span>}
                  </div>
                </td>
                <td className="px-4 py-3">{getPriorityBadge(task.priority)}</td>
                <td className="px-4 py-3">{getStatusBadge(task.status)}</td>
                <td className="px-4 py-3">
                  {task.reminder?.enabled ? (
                    <span className="text-sm text-slate-600">
                      {task.reminder.minutesBefore ? `${task.reminder.minutesBefore} min before` : 'On time'}
                    </span>
                  ) : (
                    <span className="text-sm text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div
                    ref={rowActionFor === task._id ? activeRowMenuRef : undefined}
                    className="relative"
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setRowActionFor(rowActionFor === task._id ? null : task._id);
                      }}
                      className="p-1 hover:bg-slate-100 rounded"
                    >
                      <MoreHorizontal className="w-4 h-4 text-slate-400" />
                    </button>
                    {rowActionFor === task._id && (
                      <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-20">
                          <button
                            onClick={() => {
                              onTaskClick(task);
                              setRowActionFor(null);
                            }}
                            className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left flex items-center gap-2"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            View Details
                          </button>
                          <button
                            onClick={() => {
                              onEditTask(task);
                              setRowActionFor(null);
                            }}
                            className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left flex items-center gap-2"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                            Edit Task
                          </button>
                          {task.status !== 'Completed' && (
                            <button
                              onClick={() => {
                                onCompleteTask(task._id);
                                setRowActionFor(null);
                              }}
                              className="w-full px-4 py-2 text-sm text-emerald-700 hover:bg-emerald-50 text-left flex items-center gap-2"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Mark Complete
                            </button>
                          )}
                          {task.status === 'Completed' && (
                            <button
                              onClick={() => {
                                onReopenTask(task._id);
                                setRowActionFor(null);
                              }}
                              className="w-full px-4 py-2 text-sm text-amber-700 hover:bg-amber-50 text-left flex items-center gap-2"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                              Reopen Task
                            </button>
                          )}
                          <button
                            onClick={() => {
                              onRescheduleTask(task);
                              setRowActionFor(null);
                            }}
                            className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left flex items-center gap-2"
                          >
                            <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                            Reschedule
                          </button>
                          <button
                            onClick={() => {
                              onDeleteTask(task._id);
                              setRowActionFor(null);
                            }}
                            className="w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 text-left flex items-center gap-2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && tasks.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-sm text-slate-500">
                  No tasks match the current filters.
                </td>
              </tr>
            )}
            {loading && (
              <tr>
                <td colSpan={10} className="px-4 py-6 text-center text-xs text-slate-400">
                  Updating tasks...
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between">
        <div className="text-sm text-slate-500">
          Showing {tasks.length} of {total} tasks {totalPages > 1 ? `(Page ${page} of ${totalPages})` : ''}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPageChange?.(Math.max(1, page - 1))}
            disabled={page <= 1}
            className="px-3 py-1 text-sm border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => onPageChange?.(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages}
            className="px-3 py-1 text-sm border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  ExternalLink,
  Edit2,
  Eye,
  CheckCircle2,
  AlertTriangle,
  User,
  ArrowUpDown,
  MessageSquare,
  Building2,
  Sparkles,
} from 'lucide-react';
import { Task, TaskPriority, TaskStatus } from '@/types/tasks';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { TaskStatusControl } from './TaskStatusControl';
import {
  getTaskDateClassification,
  formatDisplayDate,
  isTaskOverdue,
  isTaskDueToday,
} from '@/lib/taskSelectors';

interface TaskListViewProps {
  tasks: Task[];
  onStatusChange: (taskId: string, newStatus: TaskStatus) => void;
  onOpenEditModal: (task: Task) => void;
}

type SortField = 'title' | 'priority' | 'dueDate' | 'status' | 'assignee';
type SortOrder = 'asc' | 'desc';

export function TaskListView({
  tasks,
  onStatusChange,
  onOpenEditModal,
}: TaskListViewProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<SortField>('dueDate');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Handle Sort
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const priorityWeight: Record<TaskPriority, number> = {
    Urgent: 4,
    High: 3,
    Medium: 2,
    Low: 1,
  };

  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'title':
          comparison = a.title.localeCompare(b.title);
          break;
        case 'priority':
          comparison = priorityWeight[b.priority] - priorityWeight[a.priority];
          break;
        case 'assignee':
          comparison = a.assignedEmployeeName.localeCompare(b.assignedEmployeeName);
          break;
        case 'status':
          comparison = a.status.localeCompare(b.status);
          break;
        case 'dueDate':
        default:
          const dateA = a.dueDate || '9999-99-99';
          const dateB = b.dueDate || '9999-99-99';
          comparison = dateA.localeCompare(dateB);
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [tasks, sortField, sortOrder]);

  const totalPages = Math.ceil(sortedTasks.length / pageSize) || 1;
  const paginatedTasks = sortedTasks.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const getPriorityBadge = (p: TaskPriority) => {
    switch (p) {
      case 'Urgent':
        return <Badge variant="danger" size="sm">Urgent</Badge>;
      case 'High':
        return <Badge variant="warning" size="sm">High</Badge>;
      case 'Medium':
        return <Badge variant="info" size="sm">Medium</Badge>;
      case 'Low':
      default:
        return <Badge variant="default" size="sm">Low</Badge>;
    }
  };

  const getDateBadge = (task: Task) => {
    const classification = getTaskDateClassification(task.dueDate, task.dueTime, task.status);
    if (classification === 'Overdue') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{formatDisplayDate(task.dueDate)} (Overdue)</span>
        </span>
      );
    }
    if (classification === 'Due Today') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
          <Clock className="w-3.5 h-3.5" />
          <span>Today {task.dueTime ? `• ${task.dueTime}` : ''}</span>
        </span>
      );
    }
    if (classification === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          <span>Completed</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs text-slate-600">
        <Calendar className="w-3.5 h-3.5 text-slate-400" />
        <span>{formatDisplayDate(task.dueDate)}</span>
      </span>
    );
  };

  if (tasks.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-xs">
        <div className="w-12 h-12 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto text-indigo-600 mb-3">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h3 className="text-sm sm:text-base font-bold text-navy-900 mb-1">
          No tasks found
        </h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          No tasks match your selected filter criteria. Try adjusting your search query, priority, or status filters.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-600">
          <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            <tr>
              <th
                scope="col"
                className="py-3 px-4 cursor-pointer hover:text-navy-900"
                onClick={() => handleSort('title')}
              >
                <div className="flex items-center gap-1.5">
                  <span>Task Title & Code</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th
                scope="col"
                className="py-3 px-3 cursor-pointer hover:text-navy-900"
                onClick={() => handleSort('assignee')}
              >
                <div className="flex items-center gap-1.5">
                  <span>Assignee</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th scope="col" className="py-3 px-3">
                Related Entity
              </th>
              <th
                scope="col"
                className="py-3 px-3 cursor-pointer hover:text-navy-900"
                onClick={() => handleSort('priority')}
              >
                <div className="flex items-center gap-1.5">
                  <span>Priority</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th
                scope="col"
                className="py-3 px-3 cursor-pointer hover:text-navy-900"
                onClick={() => handleSort('dueDate')}
              >
                <div className="flex items-center gap-1.5">
                  <span>Due Date</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th
                scope="col"
                className="py-3 px-3 cursor-pointer hover:text-navy-900"
                onClick={() => handleSort('status')}
              >
                <div className="flex items-center gap-1.5">
                  <span>Status</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>
              <th scope="col" className="py-3 px-4 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedTasks.map((task) => (
              <tr
                key={task.id}
                className="hover:bg-slate-50/70 transition-colors group"
              >
                {/* Title & Code */}
                <td className="py-3 px-4">
                  <div className="space-y-0.5 max-w-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">
                        {task.taskCode}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium truncate">
                        {task.category}
                      </span>
                    </div>
                    <Link
                      href={`/tasks/${task.id}`}
                      className="font-semibold text-navy-900 hover:text-indigo-600 transition-colors line-clamp-1 text-xs"
                    >
                      {task.title}
                    </Link>
                  </div>
                </td>

                {/* Assignee */}
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                      {task.assignedEmployeeName
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)}
                    </div>
                    <span className="font-medium text-slate-800 truncate">
                      {task.assignedEmployeeName}
                    </span>
                  </div>
                </td>

                {/* Related Entity */}
                <td className="py-3 px-3">
                  {task.relatedEntity ? (
                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        {task.relatedEntity.type}
                      </span>
                      <div>
                        {task.relatedEntity.href ? (
                          <Link
                            href={task.relatedEntity.href}
                            className="font-medium text-indigo-600 hover:text-indigo-800 hover:underline inline-flex items-center gap-1 line-clamp-1"
                          >
                            <span className="truncate">{task.relatedEntity.name}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </Link>
                        ) : (
                          <span className="text-slate-700 truncate">{task.relatedEntity.name}</span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <span className="text-slate-400 text-xs italic">Internal</span>
                  )}
                </td>

                {/* Priority */}
                <td className="py-3 px-3">{getPriorityBadge(task.priority)}</td>

                {/* Due Date */}
                <td className="py-3 px-3">{getDateBadge(task)}</td>

                {/* Status Quick Control */}
                <td className="py-3 px-3">
                  <TaskStatusControl
                    status={task.status}
                    taskId={task.id}
                    onStatusChange={(newStatus) => onStatusChange(task.id, newStatus)}
                    size="sm"
                  />
                </td>

                {/* Actions */}
                <td className="py-3 px-4 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenEditModal(task)}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      title="Edit Task"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      href={`/tasks/${task.id}`}
                      className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                      title="View Details"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List View */}
      <div className="block md:hidden divide-y divide-slate-100">
        {paginatedTasks.map((task) => (
          <div key={task.id} className="p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold text-slate-400">
                {task.taskCode}
              </span>
              <div className="flex items-center gap-1.5">
                {getPriorityBadge(task.priority)}
                <TaskStatusControl
                  status={task.status}
                  taskId={task.id}
                  onStatusChange={(newStatus) => onStatusChange(task.id, newStatus)}
                  size="sm"
                />
              </div>
            </div>

            <Link
              href={`/tasks/${task.id}`}
              className="block font-semibold text-navy-900 hover:text-indigo-600 text-xs sm:text-sm leading-snug"
            >
              {task.title}
            </Link>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-50">
              <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-medium text-slate-700">{task.assignedEmployeeName}</span>
              </div>
              <div>{getDateBadge(task)}</div>
            </div>

            {task.relatedEntity && (
              <div className="text-[11px] text-slate-500 flex items-center gap-1 bg-slate-50 px-2 py-1 rounded">
                <span className="font-semibold text-slate-600">{task.relatedEntity.type}:</span>
                <span className="truncate text-indigo-700">{task.relatedEntity.name}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Pagination Footer */}
      <div className="border-t border-slate-200/80 px-4">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={sortedTasks.length}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
}

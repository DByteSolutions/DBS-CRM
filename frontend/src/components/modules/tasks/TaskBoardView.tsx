'use client';

import React from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  User,
  Plus,
} from 'lucide-react';
import { Task, TaskPriority, TaskStatus } from '@/types/tasks';
import { Badge } from '@/components/ui/Badge';
import { TaskStatusControl } from './TaskStatusControl';
import {
  getTaskDateClassification,
  formatDisplayDate,
  isTaskOverdue,
  isTaskDueToday,
} from '@/lib/taskSelectors';

interface TaskBoardViewProps {
  tasks: Task[];
  onStatusChange: (taskId: string, newStatus: TaskStatus) => void;
  onOpenCreateModal: () => void;
}

export function TaskBoardView({
  tasks,
  onStatusChange,
  onOpenCreateModal,
}: TaskBoardViewProps) {
  const columns: {
    id: TaskStatus;
    title: string;
    accentClass: string;
    badgeVariant: 'default' | 'info' | 'purple' | 'success';
  }[] = [
    {
      id: 'To Do',
      title: 'To Do',
      accentClass: 'border-t-slate-400 bg-slate-50/50',
      badgeVariant: 'default',
    },
    {
      id: 'In Progress',
      title: 'In Progress',
      accentClass: 'border-t-blue-500 bg-blue-50/20',
      badgeVariant: 'info',
    },
    {
      id: 'In Review',
      title: 'In Review',
      accentClass: 'border-t-purple-500 bg-purple-50/20',
      badgeVariant: 'purple',
    },
    {
      id: 'Completed',
      title: 'Completed',
      accentClass: 'border-t-emerald-500 bg-emerald-50/20',
      badgeVariant: 'success',
    },
  ];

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
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
          <AlertTriangle className="w-3 h-3" />
          <span>{formatDisplayDate(task.dueDate)}</span>
        </span>
      );
    }
    if (classification === 'Due Today') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
          <Clock className="w-3 h-3" />
          <span>Today</span>
        </span>
      );
    }
    if (classification === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600">
          <CheckCircle2 className="w-3 h-3" />
          <span>Done</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
        <Calendar className="w-3 h-3 text-slate-400" />
        <span>{formatDisplayDate(task.dueDate)}</span>
      </span>
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
      {columns.map((column) => {
        const columnTasks = tasks.filter((t) => t.status === column.id);

        return (
          <div
            key={column.id}
            className={`bg-white rounded-xl border border-slate-200/80 shadow-xs border-t-4 ${column.accentClass} flex flex-col min-h-[500px]`}
          >
            {/* Column Header */}
            <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-navy-900 tracking-tight">
                  {column.title}
                </h3>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                  {columnTasks.length}
                </span>
              </div>

              {column.id === 'To Do' && (
                <button
                  type="button"
                  onClick={onOpenCreateModal}
                  className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                  title="Add Task to To Do"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Task Cards Column Body */}
            <div className="p-3 space-y-3 flex-1 overflow-y-auto max-h-[700px] scrollbar-thin">
              {columnTasks.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 italic">
                  No {column.title.toLowerCase()} tasks
                </div>
              ) : (
                columnTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-white rounded-lg border border-slate-200 p-3 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all space-y-2.5 group"
                  >
                    {/* Top Row: Task Code & Priority */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">
                        {task.taskCode}
                      </span>
                      {getPriorityBadge(task.priority)}
                    </div>

                    {/* Task Title Link */}
                    <Link
                      href={`/tasks/${task.id}`}
                      className="block font-semibold text-xs sm:text-sm text-navy-900 hover:text-indigo-600 line-clamp-2 leading-snug transition-colors"
                    >
                      {task.title}
                    </Link>

                    {/* Related Entity Chip */}
                    {task.relatedEntity && (
                      <div className="text-[10px] text-slate-500 bg-slate-50 px-2 py-0.5 rounded flex items-center gap-1 truncate">
                        <span className="font-semibold text-slate-600 shrink-0">
                          {task.relatedEntity.type}:
                        </span>
                        <span className="truncate text-indigo-700">
                          {task.relatedEntity.name}
                        </span>
                      </div>
                    )}

                    {/* Bottom Metadata & Status Controller */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1 text-xs">
                      {/* Assignee Avatar */}
                      <div
                        className="flex items-center gap-1.5"
                        title={`Assigned to ${task.assignedEmployeeName}`}
                      >
                        <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[9px] flex items-center justify-center shrink-0">
                          {task.assignedEmployeeName
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)}
                        </div>
                        <span className="text-[11px] text-slate-600 font-medium truncate max-w-[80px]">
                          {task.assignedEmployeeName.split(' ')[0]}
                        </span>
                      </div>

                      {/* Deadline */}
                      <div>{getDateBadge(task)}</div>
                    </div>

                    {/* Quick Move / Status Change Action */}
                    <div className="pt-1 flex items-center justify-between">
                      <span className="text-[10px] font-medium text-slate-400">Move:</span>
                      <TaskStatusControl
                        status={task.status}
                        taskId={task.id}
                        onStatusChange={(newStatus) => onStatusChange(task.id, newStatus)}
                        size="sm"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

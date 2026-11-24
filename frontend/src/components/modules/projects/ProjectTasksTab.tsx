'use client';

/**
 * Dream Byte Solutions — Project Tasks Integration Tab
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 *
 * Integrated with TaskContext as the canonical source of truth.
 */

import React from 'react';
import Link from 'next/link';
import {
  CheckSquare,
  Plus,
  ExternalLink,
  Calendar,
  User,
  AlertCircle,
  Clock,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { Project } from '@/types/projects';
import { Task, TaskStatus, TASK_STATUSES } from '@/types/tasks';
import { useTasks } from '@/context/TaskContext';
import { formatDisplayDate } from '@/lib/taskSelectors';
import { getRuntimeTodayIST } from '@/lib/projectSelectors';

interface ProjectTasksTabProps {
  project: Project;
}

export function ProjectTasksTab({ project }: ProjectTasksTabProps) {
  const { tasks, changeTaskStatus } = useTasks();
  const today = getRuntimeTodayIST();

  // Filter tasks that belong to this project
  const projectTasks = tasks.filter(
    (t) =>
      t.relatedEntity?.type === 'Project' &&
      (t.relatedEntity?.id === project.id || t.relatedEntity?.code === project.projectCode)
  );

  const todoCount = projectTasks.filter((t) => t.status === 'To Do').length;
  const inProgressCount = projectTasks.filter((t) => t.status === 'In Progress').length;
  const inReviewCount = projectTasks.filter((t) => t.status === 'In Review').length;
  const completedCount = projectTasks.filter((t) => t.status === 'Completed').length;
  const overdueCount = projectTasks.filter(
    (t) => t.status !== 'Completed' && t.status !== 'Cancelled' && t.dueDate && t.dueDate < today
  ).length;

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'Urgent':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'High':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'Medium':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Low':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case 'To Do':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'In Progress':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'In Review':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  };

  return (
    <div className="space-y-4">
      {/* Header and KPI Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Project Action Tasks</h3>
          <p className="text-xs text-slate-500">
            Canonical action tasks synchronized with the centralized Tasks & Follow-ups module.
          </p>
        </div>

        <Link
          href="/tasks"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors self-start sm:self-auto"
        >
          <span>Open Tasks Module</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 5 Task Metric Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-slate-500 uppercase">Total Tasks</span>
          <span className="text-lg font-bold text-slate-900 block mt-0.5">
            {projectTasks.length}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-slate-500 uppercase">To Do</span>
          <span className="text-lg font-bold text-slate-700 block mt-0.5">{todoCount}</span>
        </div>
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-blue-600 uppercase">In Progress</span>
          <span className="text-lg font-bold text-blue-700 block mt-0.5">{inProgressCount}</span>
        </div>
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-emerald-600 uppercase">Completed</span>
          <span className="text-lg font-bold text-emerald-700 block mt-0.5">
            {completedCount}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-rose-600 uppercase">Overdue</span>
          <span className="text-lg font-bold text-rose-700 block mt-0.5">{overdueCount}</span>
        </div>
      </div>

      {/* Task List Table / Cards */}
      {projectTasks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-8 text-center space-y-2">
          <CheckSquare className="w-8 h-8 text-slate-300 mx-auto" />
          <h4 className="text-xs font-bold text-slate-800">No tasks linked to this project</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Action items created under Tasks & Follow-ups with project relation '{project.name}' will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-3.5">Task Code & Title</th>
                  <th className="py-2.5 px-3.5">Priority</th>
                  <th className="py-2.5 px-3.5">Assignee</th>
                  <th className="py-2.5 px-3.5">Due Date</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projectTasks.map((t) => {
                  const isTaskOverdue =
                    t.status !== 'Completed' &&
                    t.status !== 'Cancelled' &&
                    t.dueDate &&
                    t.dueDate < today;

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="font-mono text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                            {t.taskCode}
                          </span>
                        </div>
                        <Link
                          href={`/tasks/${t.id}`}
                          className="font-bold text-slate-900 hover:text-indigo-600 transition-colors"
                        >
                          {t.title}
                        </Link>
                        {t.category && (
                          <span className="text-[10px] text-slate-400 block">
                            {t.category}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getPriorityBadge(
                            t.priority
                          )}`}
                        >
                          {t.priority}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap text-slate-700">
                        {t.assignedEmployeeName}
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            isTaskOverdue ? 'text-rose-600 font-bold' : 'text-slate-600'
                          }`}
                        >
                          {formatDisplayDate(t.dueDate)}
                        </span>
                        {isTaskOverdue && (
                          <span className="text-[10px] text-rose-500 block">Overdue</span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <select
                          value={t.status}
                          onChange={(e) =>
                            changeTaskStatus(t.id, e.target.value as TaskStatus)
                          }
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${getStatusBadge(
                            t.status
                          )} focus:outline-hidden`}
                        >
                          {TASK_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap text-right">
                        <Link
                          href={`/tasks/${t.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

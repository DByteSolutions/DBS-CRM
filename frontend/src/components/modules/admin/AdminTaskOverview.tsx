'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckSquare } from 'lucide-react';
import { Task } from '@/types/tasks';
import { getNowInIST, formatDateToYMD } from '@/lib/reportDateUtils';

interface AdminTaskOverviewProps {
  tasks: Task[];
}

export const AdminTaskOverview: React.FC<AdminTaskOverviewProps> = ({ tasks }) => {
  const todayStr = formatDateToYMD(getNowInIST());

  // Show immediate tasks: overdue or due today
  const priorityTasks = tasks
    .filter((t) => !['Completed', 'Cancelled'].includes(t.status))
    .filter((t) => t.dueDate && t.dueDate.slice(0, 10) <= todayStr)
    .slice(0, 6);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-rose-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Urgent & Overdue Workload</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tasks requiring immediate resolution across operational teams
            </p>
          </div>
        </div>

        <Link
          href="/tasks"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <span>All Tasks</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Task List Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/50 font-semibold text-slate-700">
            <tr>
              <th className="p-3.5">Task Description</th>
              <th className="p-3.5">Assigned To</th>
              <th className="p-3.5">Module</th>
              <th className="p-3.5 text-center">Priority</th>
              <th className="p-3.5 text-right">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {priorityTasks.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                  Zero overdue or today-due tasks currently pending.
                </td>
              </tr>
            ) : (
              priorityTasks.map((task) => {
                const isOverdue = task.dueDate && task.dueDate.slice(0, 10) < todayStr;

                return (
                  <tr key={task.id} className="hover:bg-slate-50/60 transition">
                    <td className="p-3.5">
                      <Link
                        href={`/tasks/${task.id}`}
                        className="font-semibold text-slate-900 hover:text-indigo-600 transition"
                      >
                        {task.title}
                      </Link>
                      <p className="text-[10px] text-slate-400">{task.category}</p>
                    </td>
                    <td className="p-3.5 text-slate-700 font-medium">
                      {task.assignedEmployeeName || 'Unassigned'}
                    </td>
                    <td className="p-3.5">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {task.relatedEntity?.type || 'General'}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          task.priority === 'Urgent'
                            ? 'bg-rose-50 text-rose-700'
                            : task.priority === 'High'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {task.priority}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <span
                        className={`font-semibold font-mono text-[11px] ${
                          isOverdue ? 'text-rose-600' : 'text-slate-700'
                        }`}
                      >
                        {task.dueDate?.slice(0, 10)}
                        {isOverdue && ' (Overdue)'}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

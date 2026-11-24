'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Edit2,
  RotateCcw,
  Building2,
  Bell,
  Sparkles,
  Share2,
  UserCheck,
  CheckSquare,
} from 'lucide-react';
import { Task, TaskPriority, TaskStatus } from '@/types/tasks';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { TaskStatusControl } from './TaskStatusControl';
import { TaskComments } from './TaskComments';
import { TaskActivityTimeline } from './TaskActivityTimeline';
import { TaskFormModal } from './TaskFormModal';
import { useTasks } from '@/context/TaskContext';
import {
  getTaskDateClassification,
  formatDisplayDate,
  isTaskOverdue,
  isTaskDueToday,
} from '@/lib/taskSelectors';

interface TaskDetailViewProps {
  task: Task;
}

export function TaskDetailView({ task }: TaskDetailViewProps) {
  const { changeTaskStatus, reopenTask, addTaskComment } = useTasks();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const getPriorityBadge = (p: TaskPriority) => {
    switch (p) {
      case 'Urgent':
        return <Badge variant="danger" size="md">Urgent</Badge>;
      case 'High':
        return <Badge variant="warning" size="md">High</Badge>;
      case 'Medium':
        return <Badge variant="info" size="md">Medium</Badge>;
      case 'Low':
      default:
        return <Badge variant="default" size="md">Low</Badge>;
    }
  };

  const classification = getTaskDateClassification(task.dueDate, task.dueTime, task.status);

  return (
    <div className="space-y-6">
      {/* Top Back Navigation & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div className="space-y-1">
          <Link
            href="/tasks"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Tasks</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono text-xs font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              {task.taskCode}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {task.title}
            </h1>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditModalOpen(true)}
            className="gap-1.5 text-xs font-semibold"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit Task</span>
          </Button>

          {task.status === 'Completed' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => reopenTask(task.id)}
              className="gap-1.5 text-xs font-semibold text-amber-700 border-amber-200 hover:bg-amber-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen Task</span>
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => changeTaskStatus(task.id, 'Completed')}
              className="gap-1.5 text-xs font-semibold"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Mark Completed</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Grid: Overview (Left 8 cols) & Sidebar Metadata (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Deliverable Specs, Linked Entity & Activity Thread */}
        <div className="lg:col-span-8 space-y-6">
          {/* Deliverable Description Card */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-xs sm:text-sm font-bold text-navy-900 uppercase tracking-wider">
                Deliverable Requirements & Instructions
              </h3>
              <div className="flex items-center gap-2">
                {getPriorityBadge(task.priority)}
                <TaskStatusControl
                  status={task.status}
                  taskId={task.id}
                  onStatusChange={(newStatus) => changeTaskStatus(task.id, newStatus)}
                  size="md"
                />
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {task.description || 'No detailed instructions provided for this task.'}
            </p>
          </div>

          {/* Linked CRM Entity Card */}
          {task.relatedEntity && (
            <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-xs sm:text-sm font-bold text-navy-900 uppercase tracking-wider flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  <span>Linked CRM Record</span>
                </h3>
                <Badge variant="purple" size="sm">{task.relatedEntity.type}</Badge>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="space-y-0.5">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Associated {task.relatedEntity.type}
                  </span>
                  <p className="font-bold text-sm text-navy-900">
                    {task.relatedEntity.name}
                  </p>
                  {task.relatedEntity.code && (
                    <span className="text-xs font-mono text-slate-500">
                      {task.relatedEntity.code}
                    </span>
                  )}
                </div>

                {task.relatedEntity.href ? (
                  <Link href={task.relatedEntity.href}>
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs text-indigo-700 hover:bg-indigo-50">
                      <span>View in {task.relatedEntity.type} Module</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                ) : (
                  <span className="text-xs text-slate-400 italic">No direct URL link</span>
                )}
              </div>
            </div>
          )}

          {/* Comments & Collaboration Thread */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs">
            <TaskComments
              comments={task.comments}
              onAddComment={(message) => addTaskComment(task.id, message)}
            />
          </div>

          {/* Audit History Timeline */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs">
            <TaskActivityTimeline activities={task.activities} />
          </div>
        </div>

        {/* Right Column: Metadata & Staff Assignment Card */}
        <div className="lg:col-span-4 space-y-5">
          {/* Assignment & Status Card */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <h3 className="text-xs sm:text-sm font-bold text-navy-900 pb-2 border-b border-slate-100 uppercase tracking-wider">
              Task Details & Scheduling
            </h3>

            {/* Assigned Staff */}
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Assigned Employee
              </span>
              <div className="flex items-center gap-2.5 pt-1">
                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                  {task.assignedEmployeeName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div>
                  <Link
                    href={`/team/${task.assignedEmployeeId}`}
                    className="font-bold text-xs text-navy-900 hover:text-indigo-600 transition-colors block"
                  >
                    {task.assignedEmployeeName}
                  </Link>
                  <span className="text-[10px] text-slate-400">
                    ID: {task.assignedEmployeeId}
                  </span>
                </div>
              </div>
            </div>

            {/* Created By */}
            <div className="space-y-1 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Created By
              </span>
              <p className="text-xs font-semibold text-slate-700">
                {task.createdByEmployeeName}
              </p>
              <span className="text-[10px] text-slate-400">
                on {task.createdAt}
              </span>
            </div>

            {/* Deadlines & Timezone */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Due Deadline
                </span>
                {classification === 'Overdue' && (
                  <Badge variant="danger" size="sm">Overdue</Badge>
                )}
                {classification === 'Due Today' && (
                  <Badge variant="warning" size="sm">Due Today</Badge>
                )}
                {classification === 'Completed' && (
                  <Badge variant="success" size="sm">Closed</Badge>
                )}
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{formatDisplayDate(task.dueDate)}</span>
                </div>
                {task.dueTime && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>Target Time: {task.dueTime} IST</span>
                  </div>
                )}
                {task.completedAt && (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-medium">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    <span>Completed on {task.completedAt}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Category & Reminder */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Category:</span>
                <span className="font-semibold text-slate-800">{task.category}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Reminder:</span>
                <span className="font-semibold text-slate-800">
                  {task.reminderPreference?.replace(/_/g, ' ') || 'None'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Last Modified:</span>
                <span className="text-slate-600">{task.updatedAt}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <TaskFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        taskToEdit={task}
      />
    </div>
  );
}

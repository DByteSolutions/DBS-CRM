'use client';

import React, { useState } from 'react';
import {
  CheckSquare,
  Phone,
  Users,
  Briefcase,
  FileText,
  AlertTriangle,
  Clock,
  ChevronRight,
  MoreHorizontal,
  Calendar,
  User,
  Building2,
  Search,
  Filter,
} from 'lucide-react';
import { Task } from '@/lib/tasksApi';

interface TasksTableProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onCompleteTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onAdvancedFilters?: () => void;
}

export function TasksTable({ tasks, onTaskClick, onCompleteTask, onEditTask, onAdvancedFilters }: TasksTableProps) {
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [rowActionFor, setRowActionFor] = useState<string | null>(null);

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
      <div className="p-4 border-b border-slate-200 flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search tasks by subject, lead, client, opportunity..."
            className="pl-10 pr-4 py-2 w-full text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <select className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20">
          <option value="">Status</option>
          <option value="To Do">To Do</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>
        <select className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20">
          <option value="">Task Type</option>
          <option value="Follow-up Call">Follow-up Call</option>
          <option value="Meeting">Meeting</option>
          <option value="Demo">Demo</option>
          <option value="Email">Email</option>
          <option value="To-Do">To-Do</option>
          <option value="Project Task">Project Task</option>
        </select>
        <select className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20">
          <option value="">Related To</option>
          <option value="Lead">Lead</option>
          <option value="Opportunity">Opportunity</option>
          <option value="Client">Client</option>
          <option value="Project">Project</option>
        </select>
        <select className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20">
          <option value="">Owner</option>
          <option value="me">Me</option>
          <option value="team">My Team</option>
        </select>
        <select className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20">
          <option value="">Due Date</option>
          <option value="today">Today</option>
          <option value="week">This Week</option>
          <option value="month">This Month</option>
        </select>
        <button
          onClick={onAdvancedFilters}
          className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          <Filter className="w-4 h-4" />
          Advanced Filters
        </button>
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
                  <div className="relative">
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
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setRowActionFor(null)} />
                        <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-20">
                          <button
                            onClick={() => {
                              onEditTask(task);
                              setRowActionFor(null);
                            }}
                            className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                          >
                            Edit Task
                          </button>
                          {task.status !== 'Completed' && (
                            <button
                              onClick={() => {
                                onCompleteTask(task._id);
                                setRowActionFor(null);
                              }}
                              className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                            >
                              Mark Complete
                            </button>
                          )}
                          {task.status === 'Completed' && (
                            <button
                              onClick={() => {
                                // TODO: Implement reopen task
                                setRowActionFor(null);
                              }}
                              className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                            >
                              Reopen Task
                            </button>
                          )}
                          <button
                            onClick={() => {
                              // TODO: Implement reschedule
                              setRowActionFor(null);
                            }}
                            className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                          >
                            Reschedule
                          </button>
                          <button
                            onClick={() => {
                              // TODO: Implement delete
                              setRowActionFor(null);
                            }}
                            className="w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 text-left"
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between">
        <div className="text-sm text-slate-500">
          Showing {tasks.length} of {tasks.length} tasks
        </div>
        <div className="flex items-center gap-2">
          <button className="px-3 py-1 text-sm border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50" disabled>
            Previous
          </button>
          <button className="px-3 py-1 text-sm border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50" disabled>
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

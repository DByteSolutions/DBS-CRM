'use client';

import React from 'react';
import {
  CheckSquare,
  Users,
  Clock,
  CheckCircle2,
  Plus,
  List,
  LayoutGrid,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { TaskViewMode } from '@/types/tasks';

interface TaskHeaderProps {
  activeTab: TaskViewMode;
  onTabChange: (tab: TaskViewMode) => void;
  viewMode: 'list' | 'board';
  onViewModeChange: (mode: 'list' | 'board') => void;
  onOpenCreateModal: () => void;
  canManageTeamTasks: boolean;
  myTasksCount: number;
  teamTasksCount: number;
  followUpsCount: number;
  completedCount: number;
}

export function TaskHeader({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeChange,
  onOpenCreateModal,
  canManageTeamTasks,
  myTasksCount,
  teamTasksCount,
  followUpsCount,
  completedCount,
}: TaskHeaderProps) {
  return (
    <div className="space-y-4">
      {/* Top Banner Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight flex items-center gap-2">
              <CheckSquare className="w-6 h-6 text-indigo-600" />
              <span>Tasks & Follow-ups</span>
            </h1>
            <Badge variant="purple" size="sm">Productivity Hub</Badge>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              IST • Asia/Kolkata
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Organize your work, track deadlines and complete your daily responsibilities.
          </p>
        </div>

        {/* Action Button */}
        <div className="flex items-center gap-2.5">
          <Button
            variant="primary"
            size="md"
            onClick={onOpenCreateModal}
            className="shadow-sm font-semibold text-xs gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Create Task</span>
          </Button>
        </div>
      </div>

      {/* Navigation Tabs & View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-2 rounded-xl border border-slate-200/80 shadow-xs">
        {/* Main Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => onTabChange('my_tasks')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'my_tasks'
                ? 'bg-indigo-50 text-indigo-700 shadow-xs border border-indigo-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>My Tasks</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'my_tasks'
                  ? 'bg-indigo-200 text-indigo-800'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {myTasksCount}
            </span>
          </button>

          {canManageTeamTasks && (
            <button
              type="button"
              onClick={() => onTabChange('team_tasks')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeTab === 'team_tasks'
                  ? 'bg-indigo-50 text-indigo-700 shadow-xs border border-indigo-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Team Tasks</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  activeTab === 'team_tasks'
                    ? 'bg-indigo-200 text-indigo-800'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {teamTasksCount}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onTabChange('follow_ups')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'follow_ups'
                ? 'bg-indigo-50 text-indigo-700 shadow-xs border border-indigo-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Follow-ups</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'follow_ups'
                  ? 'bg-indigo-200 text-indigo-800'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {followUpsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('completed')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'completed'
                ? 'bg-indigo-50 text-indigo-700 shadow-xs border border-indigo-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Completed</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'completed'
                  ? 'bg-indigo-200 text-indigo-800'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {completedCount}
            </span>
          </button>
        </div>

        {/* View Mode Switcher (List vs Board) - Shown only on My Tasks & Team Tasks */}
        {(activeTab === 'my_tasks' || activeTab === 'team_tasks') && (
          <div className="flex items-center self-end sm:self-auto bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-all ${
                viewMode === 'list'
                  ? 'bg-white text-navy-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Table / List View"
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('board')}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-all ${
                viewMode === 'board'
                  ? 'bg-white text-navy-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Kanban Board View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

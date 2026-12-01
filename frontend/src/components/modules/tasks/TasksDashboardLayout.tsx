'use client';

import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Calendar,
  Phone,
  Users,
  Briefcase,
  FileText,
  CheckCircle,
  CheckSquare,
  AlertTriangle,
  Clock,
  Plus,
  MoreHorizontal,
  Download,
  Filter,
  X,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { TaskKpiMetrics } from '@/lib/tasksApi';

interface TasksDashboardLayoutProps {
  children: React.ReactNode;
  kpis: TaskKpiMetrics;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onCreateTask: () => void;
  onScheduleFollowUp: () => void;
  onKpiClick?: (kpiType: string) => void;
  onTaskTypeClick?: (taskType: string) => void;
  onSavedViewClick?: (viewName: string) => void;
  onExport?: (format: string) => void;
  onMoreActions?: (action: string) => void;
}

export function TasksDashboardLayout({
  children,
  kpis,
  activeTab,
  onTabChange,
  onCreateTask,
  onScheduleFollowUp,
  onKpiClick,
  onTaskTypeClick,
  onSavedViewClick,
  onExport,
  onMoreActions,
}: TasksDashboardLayoutProps) {
  const [selectedTaskType, setSelectedTaskType] = useState('All Tasks');
  const [selectedSavedView, setSelectedSavedView] = useState('My Open Tasks');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const taskTypes = [
    { name: 'All Tasks', count: kpis.totalTasks, icon: LayoutDashboard },
    { name: 'Follow-up Call', count: kpis.followUpsDue, icon: Phone },
    { name: 'Meeting', count: 0, icon: Users },
    { name: 'Demo', count: 0, icon: Briefcase },
    { name: 'Email', count: 0, icon: FileText },
    { name: 'To-Do', count: Math.max(0, kpis.totalTasks - kpis.followUpsDue), icon: CheckSquare },
    { name: 'Project Task', count: 0, icon: Briefcase },
  ];

  const savedViews = [
    { name: 'My Open Tasks', count: kpis.totalTasks - kpis.completed, icon: LayoutDashboard },
    { name: 'Due Today', count: kpis.dueToday, icon: Clock },
    { name: 'Overdue', count: kpis.overdue, icon: AlertTriangle },
    { name: 'Created by Me', count: Math.floor(kpis.totalTasks * 0.3), icon: Users },
    { name: 'Completed', count: kpis.completed, icon: CheckCircle },
  ];

  const mainTabs = [
    { id: 'all', label: 'All Tasks' },
    { id: 'my', label: 'My Tasks' },
    { id: 'follow-ups', label: 'Follow-ups' },
    { id: 'calendar', label: 'Calendar View' },
    { id: 'team', label: 'Team Tasks' },
  ];

  const handleTaskTypeClick = (typeName: string) => {
    setSelectedTaskType(typeName);
    onTaskTypeClick?.(typeName);
  };

  const handleSavedViewClick = (viewName: string) => {
    setSelectedSavedView(viewName);
    onSavedViewClick?.(viewName);
  };

  const handleExport = () => {
    setShowExportMenu(!showExportMenu);
    setShowMoreMenu(false);
  };

  const handleMoreActions = () => {
    setShowMoreMenu(!showMoreMenu);
    setShowExportMenu(false);
  };

  const handleExportOption = (option: string) => {
    setShowExportMenu(false);
    onExport?.(option);
  };

  const handleMoreOption = (option: string) => {
    setShowMoreMenu(false);
    onMoreActions?.(option);
  };

  return (
    <PageContainer>
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <CheckCircle className="w-6 h-6 text-blue-600" />
            Tasks & Follow-ups
          </h1>
          <p className="text-sm text-slate-500 mt-1">Plan daily actions, track follow-ups, and never miss a deadline.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onCreateTask}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium text-sm"
          >
            <Plus className="w-4 h-4" />
            Create Task
          </button>
          <button
            onClick={onScheduleFollowUp}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 font-medium text-sm"
          >
            <Clock className="w-4 h-4" />
            Schedule Follow-up
          </button>
          <div className="relative">
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 font-medium text-sm"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
            {showExportMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50">
                <button
                  onClick={() => handleExportOption('csv')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  Export as CSV
                </button>
                <button
                  onClick={() => handleExportOption('excel')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  Export as Excel
                </button>
                <button
                  onClick={() => handleExportOption('pdf')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  Export as PDF
                </button>
              </div>
            )}
          </div>
          <div className="relative">
            <button
              onClick={handleMoreActions}
              className="p-2 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            {showMoreMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50">
                <button
                  onClick={() => handleMoreOption('refresh')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left flex items-center gap-2"
                >
                  <Filter className="w-4 h-4" />
                  Refresh Data
                </button>
                <button
                  onClick={() => handleMoreOption('settings')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  Task Settings
                </button>
                <button
                  onClick={() => handleMoreOption('help')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  Help & Documentation
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-6 gap-4">
        {[
          { label: 'Total Tasks', value: kpis.totalTasks, trend: '+12%', icon: LayoutDashboard, color: 'bg-blue-600', type: 'total' },
          { label: 'Due Today', value: kpis.dueToday, trend: '+50%', icon: Calendar, color: 'bg-amber-600', type: 'due-today' },
          { label: 'Upcoming', value: kpis.upcoming, trend: '+6%', icon: Clock, color: 'bg-emerald-600', type: 'upcoming' },
          { label: 'Overdue', value: kpis.overdue, trend: '+20%', icon: AlertTriangle, color: 'bg-rose-600', type: 'overdue' },
          { label: 'Completed', value: kpis.completed, trend: '+33%', icon: CheckCircle, color: 'bg-green-600', type: 'completed' },
          { label: 'Follow-ups Due', value: kpis.followUpsDue, trend: '+14%', icon: Phone, color: 'bg-purple-600', type: 'follow-ups' },
        ].map((kpi) => (
          <Card
            key={kpi.label}
            className="flex-1 min-w-[140px] cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5"
            onClick={() => onKpiClick?.(kpi.type)}
          >
            <CardContent className="flex items-center gap-3 py-4">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${kpi.color}`}>
                <kpi.icon className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-xs text-slate-500">{kpi.label}</div>
                <div className="text-xl font-bold text-slate-800">{kpi.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main View Tabs */}
      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg w-fit">
        {mainTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-[240px_1fr] gap-6">
        {/* Left Sidebar */}
        <div className="space-y-4">
          {/* Task Types */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                TASK TYPES
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {taskTypes.map((type) => (
                <button
                  key={type.name}
                  onClick={() => handleTaskTypeClick(type.name)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                    selectedTaskType === type.name
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <type.icon className="w-4 h-4" />
                  <span className="flex-1 text-left">{type.name}</span>
                  <span className="text-xs text-slate-400">{type.count}</span>
                </button>
              ))}
            </CardContent>
          </Card>

          {/* Saved Views */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  SAVED VIEWS
                </CardTitle>
                <button className="p-1 hover:bg-slate-100 rounded">
                  <Plus className="w-3 h-3 text-slate-400" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-1">
              {savedViews.map((view) => (
                <button
                  key={view.name}
                  onClick={() => handleSavedViewClick(view.name)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                    selectedSavedView === view.name
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <view.icon className="w-4 h-4" />
                  <span className="flex-1 text-left">{view.name}</span>
                  <span className="text-xs text-slate-400">{view.count}</span>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <div className="min-w-0">{children}</div>
      </div>

      {/* Advanced Filters Modal */}
      {showAdvancedFilters && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Advanced Filters</h2>
              <button onClick={() => setShowAdvancedFilters(false)} className="p-2 hover:bg-slate-100 rounded-lg">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Date Range</label>
                  <div className="flex gap-2">
                    <input type="date" className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                    <input type="date" className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Created By</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Users</option>
                    <option value="me">Me</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Assigned To</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Employees</option>
                    <option value="me">Me</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Task Type</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Types</option>
                    <option value="Follow-up Call">Follow-up Call</option>
                    <option value="Meeting">Meeting</option>
                    <option value="Demo">Demo</option>
                    <option value="Email">Email</option>
                    <option value="To-Do">To-Do</option>
                    <option value="Project Task">Project Task</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Priority</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Priorities</option>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Status</option>
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-slate-300" />
                  <span className="text-sm text-slate-700">Overdue only</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-slate-300" />
                  <span className="text-sm text-slate-700">Has reminder</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-slate-300" />
                  <span className="text-sm text-slate-700">Recurring tasks</span>
                </label>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
              <button
                onClick={() => setShowAdvancedFilters(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={() => setShowAdvancedFilters(false)}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium text-sm hover:bg-blue-700"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}

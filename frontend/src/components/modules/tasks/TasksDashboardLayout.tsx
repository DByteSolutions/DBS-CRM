'use client';

import React, { useCallback, useRef, useState } from 'react';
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
import { useDismissable } from '@/hooks/useDismissable';

interface TasksDashboardLayoutProps {
  children: React.ReactNode;
  kpis: TaskKpiMetrics;
  activeTab: string;
  activeKpiFilter?: string;
  activeTaskType?: string;
  activeSavedView?: string;
  customSavedViews?: Array<{ id: string; name: string }>;
  onTabChange: (tab: string) => void;
  onCreateTask: () => void;
  onScheduleFollowUp: () => void;
  onKpiClick?: (kpiType: string) => void;
  onTaskTypeClick?: (taskType: string) => void;
  onSavedViewClick?: (viewName: string) => void;
  onOpenSaveViewModal?: () => void;
  onExport?: (format: string) => void;
  onMoreActions?: (action: string) => void;
}

export function TasksDashboardLayout({
  children,
  kpis,
  activeTab,
  activeKpiFilter = '',
  activeTaskType = 'All Tasks',
  activeSavedView = '',
  customSavedViews = [],
  onTabChange,
  onCreateTask,
  onScheduleFollowUp,
  onKpiClick,
  onTaskTypeClick,
  onSavedViewClick,
  onOpenSaveViewModal,
  onExport,
  onMoreActions,
}: TasksDashboardLayoutProps) {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const exportBtnRef = useRef<HTMLButtonElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);

  const closeExportMenu = useCallback(() => setShowExportMenu(false), []);
  const closeMoreMenu = useCallback(() => setShowMoreMenu(false), []);

  useDismissable(showExportMenu, closeExportMenu, exportMenuRef, { returnFocusRef: exportBtnRef });
  useDismissable(showMoreMenu, closeMoreMenu, moreMenuRef, { returnFocusRef: moreBtnRef });

  const byType = kpis.byTaskType || {};
  const taskTypes = [
    { name: 'All Tasks', count: kpis.totalTasks, icon: LayoutDashboard },
    { name: 'Follow-up Call', count: byType['Follow-up Call'] ?? kpis.followUpsDue, icon: Phone },
    { name: 'Meeting', count: byType['Meeting'] ?? 0, icon: Users },
    { name: 'Demo', count: byType['Demo'] ?? 0, icon: Briefcase },
    { name: 'Email', count: byType['Email'] ?? 0, icon: FileText },
    { name: 'To-Do', count: byType['To-Do'] ?? 0, icon: CheckSquare },
    { name: 'Project Task', count: byType['Project Task'] ?? 0, icon: Briefcase },
  ];

  const savedViews = [
    { name: 'My Open Tasks', count: Math.max(0, kpis.totalTasks - kpis.completed), icon: LayoutDashboard },
    { name: 'Due Today', count: kpis.dueToday, icon: Clock },
    { name: 'Overdue', count: kpis.overdue, icon: AlertTriangle },
    { name: 'Created by Me', count: kpis.createdByMe ?? 0, icon: Users },
    { name: 'Completed', count: kpis.completed, icon: CheckCircle },
    ...customSavedViews.map((v) => ({ name: v.name, count: kpis.totalTasks, icon: Filter })),
  ];

  const mainTabs = [
    { id: 'all', label: 'All Tasks' },
    { id: 'my', label: 'My Tasks' },
    { id: 'follow-ups', label: 'Follow-ups' },
    { id: 'calendar', label: 'Calendar View' },
    { id: 'team', label: 'Team Tasks' },
  ];

  const handleTaskTypeClick = (typeName: string) => {
    onTaskTypeClick?.(typeName);
  };

  const handleSavedViewClick = (viewName: string) => {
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
          <div ref={exportMenuRef} className="relative">
            <button
              ref={exportBtnRef}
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
          <div ref={moreMenuRef} className="relative">
            <button
              ref={moreBtnRef}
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
                  onClick={() => handleMoreOption('clear-filters')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  Clear All Filters
                </button>
                <button
                  onClick={() => handleMoreOption('calendar')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  Open Calendar View
                </button>
                <button
                  onClick={() => handleMoreOption('reports')}
                  className="w-full px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  Task Analytics Report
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
            className={`flex-1 min-w-[140px] cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 ${
              activeKpiFilter === kpi.type ? 'ring-2 ring-blue-500 border-blue-300' : ''
            }`}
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
                    (activeTaskType || 'All Tasks') === type.name
                      ? 'bg-blue-50 text-blue-700 font-medium'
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
                <button
                  type="button"
                  onClick={onOpenSaveViewModal}
                  title="Save Current View"
                  className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-1">
              {savedViews.map((view) => (
                <button
                  key={view.name}
                  onClick={() => handleSavedViewClick(view.name)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                    activeSavedView === view.name
                      ? 'bg-blue-50 text-blue-700 font-medium'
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
    </PageContainer>
  );
}

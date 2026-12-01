'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FolderKanban,
  Calendar,
  Filter,
  Download,
  Maximize2,
  ChevronDown,
  ChevronRight,
  Plus,
  Play,
  Users,
  Flag,
  FileEdit,
  AlertTriangle,
  CheckCircle2,
  ThumbsUp,
  Clock,
  ExternalLink,
  ChevronUp,
} from 'lucide-react';
import { fetchProjectGantt } from '@/lib/projectsApi';
import { GanttBoardResponse } from '@/types/projects';

const DEFAULT_ACTIVITIES = [
  {
    activityId: 'act-001',
    type: 'started',
    title: 'Project Started',
    description: 'Project "Nexora CRM Implementation" created and kickoff completed.',
    timestamp: 'Jan 05, 2026 10:30 AM',
    authorName: 'Aman Sharma',
    authorInitials: 'AS',
    authorRole: 'Project Manager',
  },
  {
    activityId: 'act-002',
    type: 'assigned',
    title: 'Team Assigned',
    description: 'Project team assigned: Neha Rao, Vikram Khanna, Priya Sharma and 2 others.',
    timestamp: 'Jan 06, 2026 04:15 PM',
    authorName: 'Aman Sharma',
    authorInitials: 'AS',
    authorRole: 'Project Manager',
  },
  {
    activityId: 'act-003',
    type: 'milestone',
    title: 'Milestone Completed',
    description: '"Project Plan & Approval" milestone marked as completed.',
    timestamp: 'Jan 16, 2026 11:50 AM',
    authorName: 'Neha Rao',
    authorInitials: 'NR',
    authorRole: 'Business Analyst',
  },
  {
    activityId: 'act-004',
    type: 'status',
    title: 'Status Update',
    description: 'Project status updated from "Planning" to "In Progress".',
    timestamp: 'Feb 02, 2026 09:30 AM',
    authorName: 'Aman Sharma',
    authorInitials: 'AS',
    authorRole: 'Project Manager',
  },
  {
    activityId: 'act-005',
    type: 'task_overdue',
    title: 'Task Overdue',
    description: '"Data Migration" is at risk of delay (was due Feb 09, 2026).',
    timestamp: 'Feb 09, 2026 05:20 PM',
    authorName: 'Vikram Khanna',
    authorInitials: 'VK',
    authorRole: 'Tech Lead',
  },
  {
    activityId: 'act-006',
    type: 'task_completed',
    title: 'Task Completed',
    description: '"CRM Setup & Configuration" completed (100%).',
    timestamp: 'Feb 12, 2026 02:40 PM',
    authorName: 'Priya Sharma',
    authorInitials: 'PS',
    authorRole: 'Developer',
  },
  {
    activityId: 'act-007',
    type: 'client_approval',
    title: 'Client Approval',
    description: 'Client (Nexora Tech Pvt. Ltd.) approved the configuration and is satisfied with the progress.',
    timestamp: 'Feb 14, 2026 04:00 PM',
    authorName: 'Client - Sanjay Mehta',
    authorInitials: 'CS',
    authorRole: 'Nexora Tech Pvt. Ltd.',
  },
];

interface ProjectGanttTimelineViewProps {
  onTabChange: (tab: 'projects' | 'kanban' | 'gantt' | 'timeline' | 'resources') => void;
  onOpenAddActivity?: () => void;
}

export function ProjectGanttTimelineView({
  onTabChange,
  onOpenAddActivity,
}: ProjectGanttTimelineViewProps) {
  const [data, setData] = useState<GanttBoardResponse | null>(null);
  const [viewUnit, setViewUnit] = useState<'Day' | 'Week' | 'Month'>('Week');
  const [criticalPath, setCriticalPath] = useState<boolean>(true);
  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});
  const [selectedEventType, setSelectedEventType] = useState<string>('All Events');
  const [selectedMember, setSelectedMember] = useState<string>('All Members');
  const [isFiltersOpen, setIsFiltersOpen] = useState<boolean>(false);
  const [showPhases, setShowPhases] = useState<boolean>(true);
  const [showTasks, setShowTasks] = useState<boolean>(true);
  const [showMilestones, setShowMilestones] = useState<boolean>(true);

  const router = useRouter();
  const chartRef = useRef<HTMLDivElement | null>(null);

  const projectId = 'PRJ-2026-001';
  const projectDetailHref = `/projects/${data?.project?._id || 'PRJ-2026-001'}`;

  useEffect(() => {
    fetchProjectGantt(projectId)
      .then((res) => setData(res))
      .catch((err) => console.error('Failed to fetch Gantt data:', err));
  }, []);

  const togglePhaseCollapse = (phaseId: string) => {
    setCollapsedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'started':
        return <Play className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />;
      case 'assigned':
        return <Users className="w-3.5 h-3.5 text-blue-600" />;
      case 'milestone':
        return <Flag className="w-3.5 h-3.5 text-purple-600 fill-purple-600" />;
      case 'status':
        return <FileEdit className="w-3.5 h-3.5 text-blue-600" />;
      case 'task_overdue':
        return <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />;
      case 'task_completed':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
      case 'client_approval':
        return <ThumbsUp className="w-3.5 h-3.5 text-blue-600" />;
      default:
        return <Clock className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  const getActivityIconBg = (type: string) => {
    switch (type) {
      case 'started':
        return 'bg-emerald-100 border-emerald-200';
      case 'assigned':
        return 'bg-blue-100 border-blue-200';
      case 'milestone':
        return 'bg-purple-100 border-purple-200';
      case 'status':
        return 'bg-blue-100 border-blue-200';
      case 'task_overdue':
        return 'bg-rose-100 border-rose-200';
      case 'task_completed':
        return 'bg-emerald-100 border-emerald-200';
      case 'client_approval':
        return 'bg-blue-100 border-blue-200';
      default:
        return 'bg-slate-100 border-slate-200';
    }
  };

  const WEEKS = [
    { label: 'W1', sub: 'Jan 5', month: 'Jan 2026' },
    { label: 'W2', sub: 'Jan 12', month: 'Jan 2026' },
    { label: 'W3', sub: 'Jan 19', month: 'Jan 2026' },
    { label: 'W4', sub: 'Jan 26', month: 'Jan 2026' },
    { label: 'W5', sub: 'Feb 2', month: 'Feb 2026' },
    { label: 'W6', sub: 'Feb 9', month: 'Feb 2026', isToday: true },
    { label: 'W7', sub: 'Feb 16', month: 'Feb 2026' },
    { label: 'W8', sub: 'Feb 23', month: 'Feb 2026' },
    { label: 'W9', sub: 'Mar 2', month: 'Mar 2026' },
    { label: 'W10', sub: 'Mar 9', month: 'Mar 2026' },
    { label: 'W11', sub: 'Mar 16', month: 'Mar 2026' },
    { label: 'W12', sub: 'Mar 23', month: 'Mar 2026' },
    { label: 'W13', sub: 'Mar 30', month: 'Mar 2026' },
  ];

  const timelineColumns = useMemo<Array<{ label: string; sub: string; isToday?: boolean }>>(() => {
    if (viewUnit === 'Month') {
      return [
        { label: 'Jan', sub: '2026' },
        { label: 'Feb', sub: '2026' },
        { label: 'Mar', sub: '2026' },
        { label: 'Apr', sub: '2026' },
      ];
    }
    if (viewUnit === 'Day') {
      return Array.from({ length: 14 }, (_, i) => {
        const d = new Date(2026, 0, 5 + i);
        return {
          label: `D${i + 1}`,
          sub: `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}`,
        };
      });
    }
    return WEEKS.map((w) => ({ label: w.label, sub: w.sub, isToday: w.isToday }));
  }, [viewUnit]);

  const activities = data?.activities && data.activities.length > 0 ? data.activities : DEFAULT_ACTIVITIES;

  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      const matchesType = selectedEventType === 'All Events' || act.type === selectedEventType;
      const matchesMember =
        selectedMember === 'All Members' || act.authorName === selectedMember;
      return matchesType && matchesMember;
    });
  }, [activities, selectedEventType, selectedMember]);

  const cpRing = criticalPath ? 'ring-2 ring-amber-400 ring-offset-1' : '';

  const handleDownload = () => {
    const rows = [
      ['#', 'Task / Phase', 'Type', 'Start Date', 'End Date', 'Duration', 'Progress'],
      ['1', 'Project Initiation', 'Phase', 'Jan 05, 2026', 'Jan 16, 2026', '10 days', '100%'],
      ['1.1', 'Kickoff Meeting', 'Task', 'Jan 05, 2026', 'Jan 05, 2026', '1 day', '100%'],
      ['1.2', 'Requirements Gathering', 'Task', 'Jan 06, 2026', 'Jan 12, 2026', '5 days', '100%'],
      ['1.3', 'Project Plan & Approval', 'Milestone', 'Jan 16, 2026', 'Jan 16, 2026', '1 day', '100%'],
      ['2', 'Development & Configuration', 'Phase', 'Jan 19, 2026', 'Feb 20, 2026', '25 days', '68%'],
      ['2.1', 'CRM Setup & Configuration', 'Task', 'Jan 19, 2026', 'Jan 30, 2026', '10 days', '100%'],
      ['2.2', 'Customization & Integrations', 'Task', 'Feb 02, 2026', 'Feb 13, 2026', '10 days', '60%'],
      ['2.3', 'Data Migration', 'Task', 'Feb 09, 2026', 'Feb 09, 2026', '10 days', '40%'],
      ['3', 'Testing & UAT', 'Phase', 'Feb 23, 2026', 'Mar 06, 2026', '10 days', '0%'],
      ['3.1', 'System Testing', 'Task', 'Feb 23, 2026', 'Feb 27, 2026', '5 days', '0%'],
      ['3.2', 'User Acceptance Testing (UAT)', 'Task', 'Mar 02, 2026', 'Mar 06, 2026', '5 days', '0%'],
      ['4', 'Deployment & Go-Live', 'Phase', 'Mar 09, 2026', 'Mar 20, 2026', '10 days', '0%'],
      ['4.1', 'Production Deployment', 'Task', 'Mar 09, 2026', 'Mar 13, 2026', '5 days', '0%'],
      ['4.2', 'Go-Live & Project Closure', 'Milestone', 'Mar 20, 2026', 'Mar 20, 2026', '1 day', '0%'],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'project-schedule.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await chartRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error('Fullscreen toggle failed:', err);
    }
  };

  return (
    <div className="space-y-5 pb-20">
      {/* 1. Project Profile Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <FolderKanban className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {data?.project?.title || 'Nexora CRM Implementation'}
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-700">
                  {data?.project?.projectCode || 'PROJ-00124'}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                <span>
                  Client: <strong className="text-blue-600 hover:underline">{data?.project?.clientName || 'Nexora Tech Pvt. Ltd.'}</strong>
                </span>
                <span>•</span>
                <span>Type: <strong>{data?.project?.projectType || 'CRM Implementation'}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <div>
              <span className="text-[10px] text-slate-400 block">Project Manager</span>
              <span className="font-semibold text-slate-800">{data?.project?.projectManagerName || 'Aman Sharma'}</span>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 block">Status</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 inline-block mt-0.5">
                {data?.project?.status || 'In Progress'}
              </span>
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-500">
                Progress: <strong className="text-slate-800">{data?.project?.progressPercentage || 72}%</strong>
              </div>
              <div className="w-28 bg-slate-200 rounded-full h-1.5 mt-1 overflow-hidden">
                <div
                  className="bg-blue-600 h-1.5 rounded-full"
                  style={{ width: `${data?.project?.progressPercentage || 72}%` }}
                />
              </div>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 block">Start Date</span>
              <span className="font-semibold text-slate-800">{data?.project?.startDate || 'Jan 05, 2026'}</span>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 block">Deadline</span>
              <span className="font-semibold text-slate-800">{data?.project?.deadline || 'Mar 20, 2026'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Sub-Tabs Bar */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
        <Link
          href={`/projects/${data?.project?._id || 'PRJ-2026-001'}`}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Overview
        </Link>
        <button
          onClick={() => onTabChange('kanban')}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Tasks
        </button>
        <button
          onClick={() => router.push(`${projectDetailHref}?tab=milestones`)}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Milestones
        </button>
        <button
          onClick={() => onTabChange('resources')}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Team
        </button>
        <button
          className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow-sm"
        >
          Gantt & Timeline
        </button>
        <button
          onClick={() => router.push(`${projectDetailHref}?tab=documents`)}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Documents
        </button>
        <button
          onClick={() => router.push(`${projectDetailHref}?tab=budget`)}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Budget
        </button>
        <button
          onClick={() => router.push(`${projectDetailHref}?tab=activities`)}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          Activities
        </button>
        <button
          onClick={() => router.push(`${projectDetailHref}?tab=history`)}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium"
        >
          History
        </button>
      </div>

      {/* 3. Upper Section: Project Schedule (Gantt Chart) */}
      <div ref={chartRef} className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        {/* Gantt Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <h3 className="text-xs font-bold text-slate-800">Project Schedule (Gantt Chart)</h3>
            <div className="border border-slate-200 rounded-lg p-0.5 bg-white flex items-center text-xs">
              {(['Day', 'Week', 'Month'] as const).map((unit) => (
                <button
                  key={unit}
                  onClick={() => setViewUnit(unit)}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                    viewUnit === unit ? 'bg-blue-600 text-white font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1 bg-white text-[11px]">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Jan 05, 2026 - Mar 31, 2026</span>
            </div>

            <div className="relative">
              <button
                onClick={() => setIsFiltersOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] hover:bg-slate-50"
              >
                <Filter className="w-3 h-3 text-slate-400" />
                <span>Filters</span>
              </button>

              {isFiltersOpen && (
                <div className="absolute right-0 mt-1 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-2 px-3 z-30 text-[11px] space-y-2">
                  <div className="font-semibold text-[10px] text-slate-400 uppercase tracking-wider">
                    Show Rows
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={showPhases}
                      onChange={(e) => setShowPhases(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Phases</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={showTasks}
                      onChange={(e) => setShowTasks(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Tasks</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={showMilestones}
                      onChange={(e) => setShowMilestones(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Milestones</span>
                  </label>
                </div>
              )}
            </div>

            <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
              <input
                type="checkbox"
                checked={criticalPath}
                onChange={(e) => setCriticalPath(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Critical Path</span>
            </label>

            <button
              onClick={handleDownload}
              className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-500"
              title="Download"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleFullscreen}
              className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-500"
              title="Fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Gantt Interactive Table + Visual Chart Container */}
        <div className="overflow-x-auto">
          <div className="min-w-[1000px] grid grid-cols-12 text-xs">
            {/* Left 6 Columns: Tree Table */}
            <div className="col-span-6 border-r border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 px-3 w-8 text-center">#</th>
                    <th className="py-2.5 px-3 min-w-[180px]">Task / Phase</th>
                    <th className="py-2.5 px-2 min-w-[70px]">Type</th>
                    <th className="py-2.5 px-2 min-w-[80px]">Start Date</th>
                    <th className="py-2.5 px-2 min-w-[80px]">End Date</th>
                    <th className="py-2.5 px-2 min-w-[60px]">Duration</th>
                    <th className="py-2.5 px-2 min-w-[60px]">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {/* Phase 1: Project Initiation */}
                  {showPhases && (
                  <tr className="bg-slate-50/80 font-semibold text-slate-900 cursor-pointer" onClick={() => togglePhaseCollapse('p-1')}>
                    <td className="py-2 px-3 text-center text-slate-400">1</td>
                    <td className="py-2 px-3 flex items-center gap-1.5">
                      {collapsedPhases['p-1'] ? <ChevronRight className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                      <span>Project Initiation</span>
                    </td>
                    <td className="py-2 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-100 text-blue-700">Phase</span></td>
                    <td className="py-2 px-2 text-[11px] text-slate-600">Jan 05, 2026</td>
                    <td className="py-2 px-2 text-[11px] text-slate-600">Jan 16, 2026</td>
                    <td className="py-2 px-2 text-[11px]">10 days</td>
                    <td className="py-2 px-2 font-bold text-emerald-600">100%</td>
                  </tr>
                  )}
                  {showPhases && !collapsedPhases['p-1'] && (
                    <>
                      {showTasks && (
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">1.1</td>
                        <td className="py-1.5 px-3 pl-7 text-slate-700">Kickoff Meeting</td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">Task</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Jan 05, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Jan 05, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">1 day</td>
                        <td className="py-1.5 px-2 text-[11px] text-emerald-600 font-semibold">100%</td>
                      </tr>
                      )}
                      {showTasks && (
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">1.2</td>
                        <td className="py-1.5 px-3 pl-7 text-slate-700">Requirements Gathering</td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">Task</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Jan 06, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Jan 12, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">5 days</td>
                        <td className="py-1.5 px-2 text-[11px] text-emerald-600 font-semibold">100%</td>
                      </tr>
                      )}
                      {showMilestones && (
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">1.3</td>
                        <td className="py-1.5 px-3 pl-7 text-purple-700 font-medium flex items-center gap-1">
                          <span className="w-2 h-2 rotate-45 bg-purple-600 inline-block"></span>
                          <span>Project Plan & Approval</span>
                        </td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-100 text-purple-700 font-medium">Milestone</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Jan 16, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Jan 16, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">1 day</td>
                        <td className="py-1.5 px-2 text-[11px] text-emerald-600 font-semibold">100%</td>
                      </tr>
                      )}
                    </>
                  )}

                  {/* Phase 2: Development & Configuration */}
                  {showPhases && (
                  <tr className="bg-slate-50/80 font-semibold text-slate-900 cursor-pointer" onClick={() => togglePhaseCollapse('p-2')}>
                    <td className="py-2 px-3 text-center text-slate-400">2</td>
                    <td className="py-2 px-3 flex items-center gap-1.5">
                      {collapsedPhases['p-2'] ? <ChevronRight className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                      <span>Development & Configuration</span>
                    </td>
                    <td className="py-2 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-100 text-blue-700">Phase</span></td>
                    <td className="py-2 px-2 text-[11px] text-slate-600">Jan 19, 2026</td>
                    <td className="py-2 px-2 text-[11px] text-slate-600">Feb 20, 2026</td>
                    <td className="py-2 px-2 text-[11px]">25 days</td>
                    <td className="py-2 px-2 font-bold text-blue-600">68%</td>
                  </tr>
                  )}
                  {showPhases && showTasks && !collapsedPhases['p-2'] && (
                    <>
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">2.1</td>
                        <td className="py-1.5 px-3 pl-7 text-slate-700">CRM Setup & Configuration</td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">Task</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Jan 19, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Jan 30, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">10 days</td>
                        <td className="py-1.5 px-2 text-[11px] text-emerald-600 font-semibold">100%</td>
                      </tr>
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">2.2</td>
                        <td className="py-1.5 px-3 pl-7 text-slate-700">Customization & Integrations</td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">Task</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Feb 02, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Feb 13, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">10 days</td>
                        <td className="py-1.5 px-2 text-[11px] text-blue-600 font-semibold">60%</td>
                      </tr>
                      <tr className="bg-rose-50/40 hover:bg-rose-50/70">
                        <td className="py-1.5 px-3 text-center text-rose-500 text-[11px]">2.3</td>
                        <td className="py-1.5 px-3 pl-7 text-rose-700 font-medium">Data Migration</td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-rose-100 text-rose-700">Task</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-rose-600">Feb 09, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-rose-600">Feb 09, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-rose-600">10 days</td>
                        <td className="py-1.5 px-2 text-[11px] text-rose-600 font-bold">40%</td>
                      </tr>
                    </>
                  )}

                  {/* Phase 3: Testing & UAT */}
                  {showPhases && (
                  <tr className="bg-slate-50/80 font-semibold text-slate-900 cursor-pointer" onClick={() => togglePhaseCollapse('p-3')}>
                    <td className="py-2 px-3 text-center text-slate-400">3</td>
                    <td className="py-2 px-3 flex items-center gap-1.5">
                      {collapsedPhases['p-3'] ? <ChevronRight className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                      <span>Testing & UAT</span>
                    </td>
                    <td className="py-2 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-100 text-blue-700">Phase</span></td>
                    <td className="py-2 px-2 text-[11px] text-slate-600">Feb 23, 2026</td>
                    <td className="py-2 px-2 text-[11px] text-slate-600">Mar 06, 2026</td>
                    <td className="py-2 px-2 text-[11px]">10 days</td>
                    <td className="py-2 px-2 font-bold text-slate-400">0%</td>
                  </tr>
                  )}
                  {showPhases && showTasks && !collapsedPhases['p-3'] && (
                    <>
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">3.1</td>
                        <td className="py-1.5 px-3 pl-7 text-slate-700">System Testing</td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">Task</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Feb 23, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Feb 27, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">5 days</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-400">0%</td>
                      </tr>
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">3.2</td>
                        <td className="py-1.5 px-3 pl-7 text-slate-700">User Acceptance Testing (UAT)</td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">Task</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Mar 02, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Mar 06, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">5 days</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-400">0%</td>
                      </tr>
                    </>
                  )}

                  {/* Phase 4: Deployment & Go-Live */}
                  {showPhases && (
                  <tr className="bg-slate-50/80 font-semibold text-slate-900 cursor-pointer" onClick={() => togglePhaseCollapse('p-4')}>
                    <td className="py-2 px-3 text-center text-slate-400">4</td>
                    <td className="py-2 px-3 flex items-center gap-1.5">
                      {collapsedPhases['p-4'] ? <ChevronRight className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                      <span>Deployment & Go-Live</span>
                    </td>
                    <td className="py-2 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-100 text-blue-700">Phase</span></td>
                    <td className="py-2 px-2 text-[11px] text-slate-600">Mar 09, 2026</td>
                    <td className="py-2 px-2 text-[11px] text-slate-600">Mar 20, 2026</td>
                    <td className="py-2 px-2 text-[11px]">10 days</td>
                    <td className="py-2 px-2 font-bold text-slate-400">0%</td>
                  </tr>
                  )}
                  {showPhases && !collapsedPhases['p-4'] && (
                    <>
                      {showTasks && (
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">4.1</td>
                        <td className="py-1.5 px-3 pl-7 text-slate-700">Production Deployment</td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">Task</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Mar 09, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Mar 13, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">5 days</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-400">0%</td>
                      </tr>
                      )}
                      {showMilestones && (
                      <tr className="hover:bg-slate-50">
                        <td className="py-1.5 px-3 text-center text-slate-400 text-[11px]">4.2</td>
                        <td className="py-1.5 px-3 pl-7 text-purple-700 font-medium flex items-center gap-1">
                          <span className="w-2 h-2 rotate-45 bg-purple-600 inline-block"></span>
                          <span>Go-Live & Project Closure</span>
                        </td>
                        <td className="py-1.5 px-2"><span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-100 text-purple-700 font-medium">Milestone</span></td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Mar 20, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">Mar 20, 2026</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-500">1 day</td>
                        <td className="py-1.5 px-2 text-[11px] text-slate-400">0%</td>
                      </tr>
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {/* Right 6 Columns: Gantt Visual Timeline Bars */}
            <div className="col-span-6 relative overflow-x-auto bg-white">
              {/* Timeline Header Weeks */}
              <div
                className="border-b border-slate-200 bg-slate-50 text-center py-1 grid"
                style={{ gridTemplateColumns: `repeat(${timelineColumns.length}, minmax(0, 1fr))` }}
              >
                {timelineColumns.map((w, idx) => (
                  <div
                    key={idx}
                    className={`border-r border-slate-100 px-1 py-1 relative ${
                      w.isToday ? 'bg-rose-50/60 font-bold' : ''
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">{w.label}</div>
                    <div className="text-[9px] text-slate-500 whitespace-nowrap">{w.sub}</div>
                    {w.isToday && (
                      <span className="absolute -top-1 left-1/2 -translate-x-1/2 bg-rose-600 text-white text-[8px] px-1 py-0.2 rounded font-bold">
                        Today
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Today Marker Red Vertical Line */}
              {viewUnit === 'Week' && (
                <div
                  className="absolute top-10 bottom-0 border-r-2 border-dashed border-rose-500 z-10 pointer-events-none"
                  style={{ left: '42.3%' }}
                />
              )}

              {/* Gantt Bars matching tree table rows */}
              <div className="divide-y divide-slate-100 relative">
                {/* 1. Project Initiation bar */}
                {showPhases && (
                <div className="h-[37px] relative flex items-center px-1">
                  <div
                    className={`h-4 bg-emerald-500 rounded text-white text-[9px] font-bold flex items-center px-1.5 shadow-xs ${cpRing}`}
                    style={{ left: '2%', width: '15%', position: 'absolute' }}
                  >
                    ✓
                  </div>
                </div>
                )}
                {showPhases && !collapsedPhases['p-1'] && (
                  <>
                    {showTasks && (
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="h-3 bg-emerald-400 rounded text-[8px] text-white flex items-center px-1" style={{ left: '2%', width: '3%', position: 'absolute' }}>✓</div>
                    </div>
                    )}
                    {showTasks && (
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="h-3 bg-emerald-400 rounded" style={{ left: '5%', width: '9%', position: 'absolute' }} />
                    </div>
                    )}
                    {showMilestones && (
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="w-3 h-3 rotate-45 bg-purple-600 shadow-sm" style={{ left: '15%', position: 'absolute' }} />
                    </div>
                    )}
                  </>
                )}

                {/* 2. Development & Configuration bar */}
                {showPhases && (
                <div className="h-[37px] relative flex items-center px-1">
                  <div
                    className={`h-4 bg-blue-600 rounded text-white text-[9px] font-semibold flex items-center px-2 ${cpRing}`}
                    style={{ left: '17%', width: '38%', position: 'absolute' }}
                  >
                    68%
                  </div>
                </div>
                )}
                {showPhases && showTasks && !collapsedPhases['p-2'] && (
                  <>
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="h-3 bg-emerald-400 rounded" style={{ left: '17%', width: '15%', position: 'absolute' }} />
                    </div>
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="h-3 bg-blue-500 rounded" style={{ left: '32%', width: '15%', position: 'absolute' }} />
                    </div>
                    <div className="h-[29px] relative flex items-center px-1 bg-rose-50/20">
                      <div className="h-3 bg-rose-500 rounded" style={{ left: '41%', width: '15%', position: 'absolute' }} />
                    </div>
                  </>
                )}

                {/* 3. Testing & UAT bar */}
                {showPhases && (
                <div className="h-[37px] relative flex items-center px-1">
                  <div
                    className={`h-4 bg-slate-300 rounded ${cpRing}`}
                    style={{ left: '55%', width: '16%', position: 'absolute' }}
                  />
                </div>
                )}
                {showPhases && showTasks && !collapsedPhases['p-3'] && (
                  <>
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="h-3 bg-slate-200 rounded" style={{ left: '55%', width: '8%', position: 'absolute' }} />
                    </div>
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="h-3 bg-slate-200 rounded" style={{ left: '63%', width: '8%', position: 'absolute' }} />
                    </div>
                  </>
                )}

                {/* 4. Deployment & Go-Live bar */}
                {showPhases && (
                <div className="h-[37px] relative flex items-center px-1">
                  <div
                    className={`h-4 bg-slate-300 rounded ${cpRing}`}
                    style={{ left: '71%', width: '16%', position: 'absolute' }}
                  />
                </div>
                )}
                {showPhases && !collapsedPhases['p-4'] && (
                  <>
                    {showTasks && (
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="h-3 bg-slate-200 rounded" style={{ left: '71%', width: '8%', position: 'absolute' }} />
                    </div>
                    )}
                    {showMilestones && (
                    <div className="h-[29px] relative flex items-center px-1">
                      <div className="w-3 h-3 rotate-45 bg-purple-400" style={{ left: '87%', position: 'absolute' }} />
                    </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Lower Section: Project Timeline (Activity History) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-4">
        {/* Timeline Header Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-xs font-bold text-slate-800">Project Timeline (Activity History)</h3>
            <p className="text-[11px] text-slate-500">Audit trail and milestone event chronology for this project.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600">
            <select
              value={selectedEventType}
              onChange={(e) => setSelectedEventType(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1 text-xs bg-white"
            >
              <option value="All Events">All Events</option>
              <option value="milestone">Milestones</option>
              <option value="status">Status Updates</option>
              <option value="task_overdue">Risks & Overdue</option>
              <option value="client_approval">Client Approvals</option>
            </select>

            <select
              value={selectedMember}
              onChange={(e) => setSelectedMember(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1 text-xs bg-white"
            >
              <option value="All Members">All Members</option>
              <option value="Aman Sharma">Aman Sharma</option>
              <option value="Neha Rao">Neha Rao</option>
              <option value="Vikram Khanna">Vikram Khanna</option>
              <option value="Priya Sharma">Priya Sharma</option>
              <option value="Client - Sanjay Mehta">Client - Sanjay Mehta</option>
            </select>

            <div className="flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1 bg-white text-[11px]">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Jan 05, 2026 - Mar 31, 2026</span>
            </div>

            <button
              onClick={() => onOpenAddActivity ? onOpenAddActivity() : alert('Add Activity Modal')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Activity</span>
            </button>
          </div>
        </div>

        {/* Chronological Activity Feed */}
        <div className="space-y-3 pt-2">
          {filteredActivities.map((act, index) => {
            const isDanger = act.type === 'task_overdue';
            return (
              <div
                key={act.activityId || index}
                className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isDanger
                    ? 'bg-rose-50/50 border-rose-200'
                    : 'bg-slate-50/40 border-slate-100 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start sm:items-center gap-3">
                  {/* Timestamp Box */}
                  <div className="text-[11px] text-slate-500 font-mono min-w-[130px] whitespace-nowrap">
                    {act.timestamp}
                  </div>

                  {/* Icon */}
                  <div
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${getActivityIconBg(
                      act.type
                    )}`}
                  >
                    {getActivityIcon(act.type)}
                  </div>

                  {/* Event Detail */}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`font-bold text-xs ${isDanger ? 'text-rose-900' : 'text-slate-900'}`}>
                        {act.title}
                      </span>
                    </div>
                    <p className={`text-xs mt-0.5 ${isDanger ? 'text-rose-800' : 'text-slate-600'}`}>
                      {act.description}
                    </p>
                  </div>
                </div>

                {/* Author Info */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-semibold text-slate-800">{act.authorName}</div>
                    <div className="text-[10px] text-slate-400">{act.authorRole}</div>
                  </div>
                  <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center">
                    {act.authorInitials}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

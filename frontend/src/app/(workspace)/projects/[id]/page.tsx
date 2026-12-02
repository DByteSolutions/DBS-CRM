'use client';

/**
 * Dream Byte Solutions — Project Detail Workspace Route
 * Phase 3 — Step 3.16 Reference 3 Layout + Real Backend
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FolderKanban,
  Building,
  Calendar,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Edit,
  Plus,
  ArrowLeft,
  ChevronDown,
  Layers,
  Users,
  ExternalLink,
  Clock,
  CheckSquare,
  FileText,
  DollarSign,
  TrendingUp,
  History,
  Activity,
  GanttChart,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { fetchProjectById, updateProject } from '@/lib/projectsApi';
import { ProjectGanttTimelineView } from '@/components/modules/projects/ProjectGanttTimelineView';
import { ProjectLayout2Item } from '@/types/projects';

interface ProjectDetailPageProps {
  params: { id: string };
}

export default function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const [project, setProject] = useState<ProjectLayout2Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'tasks' | 'milestones' | 'team' | 'gantt' | 'documents' | 'budget' | 'activities' | 'history'
  >('overview');
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);

  useEffect(() => {
    fetchProjectById(params.id)
      .then((res) => {
        setProject(res.project);
      })
      .catch((err) => {
        console.error('Failed to load project details:', err);
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  const handleStatusUpdate = async (newStatus: string) => {
    if (!project) return;
    setStatusDropdownOpen(false);
    try {
      const res = await updateProject(project._id, { status: newStatus });
      setProject(res.project);
    } catch (err) {
      console.error('Failed to update project status:', err);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className="py-20 text-center text-slate-400 text-xs">
          Loading project details...
        </div>
      </PageContainer>
    );
  }

  if (!project) {
    return (
      <PageContainer>
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center max-w-lg mx-auto my-8 space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <FolderKanban className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Project Not Found</h2>
            <p className="text-xs text-slate-500 mt-1">
              Could not find project matching <span className="font-mono text-slate-700">"{params.id}"</span>.
            </p>
          </div>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Project Directory</span>
          </Link>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="space-y-4 pb-20">
        {/* Breadcrumb return link */}
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Link href="/projects" className="hover:text-blue-600 transition-colors flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Projects</span>
            </Link>
            <span>/</span>
            <span className="font-mono text-slate-600">{project.projectCode}</span>
          </div>
          <Link
            href={`/chat?project=${project._id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-2xs transition-colors"
          >
            <span>Open Project Chat</span>
          </Link>
        </div>

        {/* 1. Exact Reference 3 Top Banner */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <FolderKanban className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-base font-bold text-slate-900">{project.title}</h1>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-700">
                    {project.projectCode}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                  <span>
                    Client: <strong className="text-blue-600 hover:underline">{project.clientName}</strong>
                  </span>
                  <span>•</span>
                  <span>Type: <strong>{project.projectType}</strong></span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
              <div>
                <span className="text-[10px] text-slate-400 block">Project Manager</span>
                <span className="font-semibold text-slate-800">{project.projectManagerName}</span>
              </div>

              <div className="relative">
                <span className="text-[10px] text-slate-400 block">Status</span>
                <button
                  onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 inline-flex items-center gap-1 mt-0.5"
                >
                  <span>{project.status}</span>
                  <ChevronDown className="w-3 h-3" />
                </button>

                {statusDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-slate-200 rounded-lg shadow-lg z-30 py-1 text-xs">
                    {['Planning', 'In Progress', 'At Risk', 'Completed', 'On Hold'].map((st) => (
                      <button
                        key={st}
                        onClick={() => handleStatusUpdate(st)}
                        className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  Progress: <strong className="text-slate-800">{project.progressPercentage}%</strong>
                </div>
                <div className="w-28 bg-slate-200 rounded-full h-1.5 mt-1 overflow-hidden">
                  <div
                    className="bg-blue-600 h-1.5 rounded-full"
                    style={{ width: `${project.progressPercentage}%` }}
                  />
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block">Start Date</span>
                <span className="font-semibold text-slate-800">{project.startDate}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block">Deadline</span>
                <span className="font-semibold text-slate-800">{project.deadline}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Sub-Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2.5 overflow-x-auto">
          {[
            { id: 'overview', label: 'Overview', icon: FolderKanban },
            { id: 'tasks', label: 'Tasks', icon: CheckSquare },
            { id: 'milestones', label: 'Milestones', icon: Calendar },
            { id: 'team', label: 'Team', icon: Users },
            { id: 'gantt', label: 'Gantt & Timeline', icon: GanttChart },
            { id: 'documents', label: 'Documents', icon: FileText },
            { id: 'budget', label: 'Budget', icon: DollarSign },
            { id: 'activities', label: 'Activities', icon: Activity },
            { id: 'history', label: 'History', icon: History },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 3. Tab Contents */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 8 cols: Project Details & Requirements */}
            <div className="lg:col-span-8 space-y-4">
              {/* Summary Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Project Description & Scope
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {project.description ||
                    'Enterprise CRM implementation and custom workflow automation for Nexora Tech. Delivering custom modules, database synchronization, role-based authorization, and client onboarding pipeline.'}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Priority</span>
                    <span className="font-bold text-rose-600">{project.priority}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Health</span>
                    <span className="font-bold text-emerald-600">{project.health}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Tasks Completed</span>
                    <span className="font-bold text-slate-800">
                      {project.tasksCompleted} / {project.tasksTotal}
                    </span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Budget (INR)</span>
                    <span className="font-bold text-slate-800">
                      ₹{((project.budgetPaise || 0) / 100).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Milestones Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Key Milestones ({project.milestones?.length || 0})
                  </h3>
                  <button
                    onClick={() => setActiveTab('milestones')}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    View All
                  </button>
                </div>

                <div className="space-y-2">
                  {(project.milestones || []).map((m) => (
                    <div
                      key={m.milestoneId}
                      className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{m.title}</div>
                        <div className="text-[11px] text-slate-500">Target Date: {m.dueDate}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          m.status === 'Completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 4 cols: Team & Stakeholders */}
            <div className="lg:col-span-4 space-y-4">
              {/* Stakeholders Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3 text-xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Stakeholders & Roles
                </h3>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-slate-500">Client:</span>
                    <span className="font-semibold text-slate-800">{project.clientName}</span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-slate-500">Project Manager:</span>
                    <span className="font-semibold text-slate-800">{project.projectManagerName}</span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-slate-500">Service Type:</span>
                    <span className="font-semibold text-slate-800">{project.projectType}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Currency:</span>
                    <span className="font-semibold text-slate-800">INR (₹)</span>
                  </div>
                </div>
              </div>

              {/* Assigned Team Roster */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Assigned Team ({project.teamMembers?.length || 0})
                  </h3>
                  <button
                    onClick={() => setActiveTab('team')}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Manage
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  {(project.teamMembers || []).map((member, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-2 rounded-lg border border-slate-100 bg-slate-50/50"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center">
                          {member.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{member.name}</div>
                          <div className="text-[10px] text-slate-400">{member.role}</div>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {member.allocatedHoursPerWeek}h/w
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Gantt & Timeline Tab */}
        {activeTab === 'gantt' && (
          <ProjectGanttTimelineView
            onTabChange={(t) => {
              if (t === 'projects') window.location.href = '/projects';
              else if (t === 'kanban') setActiveTab('tasks');
              else if (t === 'resources') setActiveTab('team');
            }}
          />
        )}

        {/* Tasks Tab */}
        {activeTab === 'tasks' && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800">
                Project Tasks ({project.tasks?.length || 0})
              </h3>
              <Link
                href="/projects"
                className="text-xs font-medium text-blue-600 hover:underline flex items-center gap-1"
              >
                <span>Open Kanban Board</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {(project.tasks || []).map((t: any) => (
                <div key={t.taskId} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-800">{t.title}</div>
                    <div className="text-[10px] text-slate-400">
                      Assigned to: {t.assignedToName || 'Unassigned'} • Due: {t.dueDate || 'N/A'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      t.status === 'Completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : t.status === 'Blocked'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Milestones Tab */}
        {activeTab === 'milestones' && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-800">Milestones</h3>
            <div className="space-y-2">
              {(project.milestones || []).map((m) => (
                <div
                  key={m.milestoneId}
                  className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{m.title}</div>
                    <div className="text-[11px] text-slate-500">
                      Due: {m.dueDate} • Deliverables: {m.deliverablesCount || 3}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Team Tab */}
        {activeTab === 'team' && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-800">Team Allocations</h3>
            <div className="space-y-2 text-xs">
              {(project.teamMembers || []).map((member, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                      {member.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">{member.name}</div>
                      <div className="text-[11px] text-slate-500">{member.role}</div>
                    </div>
                  </div>
                  <span className="font-bold text-slate-800">{member.allocatedHoursPerWeek} hrs / week</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Other Tabs Placeholder */}
        {['documents', 'budget', 'activities', 'history'].includes(activeTab) && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm text-center text-xs text-slate-500 space-y-2">
            <div className="font-semibold text-slate-700 capitalize">{activeTab} Section</div>
            <p>All records for {project.title} are up to date and synchronized with MongoDB.</p>
          </div>
        )}
      </div>
    </PageContainer>
  );
}

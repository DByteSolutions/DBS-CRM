'use client';

/**
 * Dream Byte Solutions — Project Detail Header & Status Actions
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React, { useState } from 'react';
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
  MessageSquare,
  ArrowLeft,
  ChevronDown,
  Layers,
  Sparkles,
} from 'lucide-react';
import { Project, ProjectHealth, ProjectStatus, PROJECT_STATUSES } from '@/types/projects';
import { useProjects } from '@/context/ProjectContext';
import { formatDisplayDate } from '@/lib/taskSelectors';
import { formatINR } from '@/lib/currency';

interface ProjectDetailHeaderProps {
  project: Project;
  onOpenEditModal: () => void;
  onOpenMilestoneModal: () => void;
  onOpenTeamModal: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function ProjectDetailHeader({
  project,
  onOpenEditModal,
  onOpenMilestoneModal,
  onOpenTeamModal,
  activeTab,
  setActiveTab,
}: ProjectDetailHeaderProps) {
  const { changeProjectStatus, canEditProject, canViewBudget } = useProjects();
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [statusWarning, setStatusWarning] = useState<string | null>(null);

  const canEdit = canEditProject(project);

  const handleStatusChange = (newStatus: ProjectStatus) => {
    setIsStatusDropdownOpen(false);
    setStatusWarning(null);
    const res = changeProjectStatus(project.id, newStatus);
    if (res.warning) {
      setStatusWarning(res.warning);
    }
  };

  const getHealthBadge = (health: ProjectHealth) => {
    switch (health) {
      case 'On Track':
        return {
          badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          icon: CheckCircle2,
          text: 'On Track',
        };
      case 'Needs Attention':
        return {
          badge: 'bg-orange-50 text-orange-700 border-orange-200',
          icon: AlertTriangle,
          text: 'Needs Attention',
        };
      case 'Overdue':
        return {
          badge: 'bg-rose-50 text-rose-700 border-rose-200',
          icon: AlertCircle,
          text: 'Overdue',
        };
      case 'Completed':
        return {
          badge: 'bg-blue-50 text-blue-700 border-blue-200',
          icon: CheckCircle2,
          text: 'Delivered',
        };
    }
  };

  const healthMeta = getHealthBadge(project.health);
  const HealthIcon = healthMeta.icon;

  const tabs = [
    { id: 'overview', label: 'Overview' },
    {
      id: 'milestones',
      label: 'Milestones',
      badge: project.milestones.length,
    },
    { id: 'tasks', label: 'Project Tasks' },
    {
      id: 'team',
      label: 'Team Members',
      badge: project.members.length,
    },
    {
      id: 'activity',
      label: 'Activity Timeline',
      badge: project.activities.length,
    },
    { id: 'documents', label: 'Documents', badge: project.documents.length },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-5">
      {/* Back Link & Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Projects</span>
        </Link>

        {/* Originating Deal / Client Indicator */}
        {project.originatingDealId && (
          <div className="flex items-center gap-1.5 text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Won Deal: {project.originatingDealCode || project.originatingDealTitle}</span>
          </div>
        )}
      </div>

      {statusWarning && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{statusWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusWarning(null)}
            className="text-amber-700 font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Title Row & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
              {project.projectCode}
            </span>
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {project.serviceCategory}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${healthMeta.badge}`}
              title={project.healthReason}
            >
              <HealthIcon className="w-3.5 h-3.5" />
              <span>{healthMeta.text}</span>
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {project.name}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-0.5">
            <div className="flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-slate-400" />
              <span>Client:</span>
              <Link
                href={`/clients/${project.clientId}`}
                className="font-semibold text-slate-800 hover:text-indigo-600 hover:underline"
              >
                {project.clientName}
              </Link>
            </div>

            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Start: {formatDisplayDate(project.startDate)}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-medium text-slate-700">
                Deadline: {formatDisplayDate(project.targetDeadline)}
              </span>
            </div>

            {canViewBudget && project.budgetRupees > 0 && (
              <div className="font-bold text-slate-900">
                Budget: {formatINR(project.budgetRupees)}
              </div>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Dropdown */}
          <div className="relative">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 shadow-2xs transition-all disabled:opacity-60"
            >
              <span>Status: {project.status}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {isStatusDropdownOpen && (
              <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white border border-slate-200 shadow-xl py-1 z-30 animate-in fade-in duration-100">
                {PROJECT_STATUSES.map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => handleStatusChange(status)}
                    className={`w-full text-left px-3 py-1.5 text-xs font-semibold transition-colors flex items-center justify-between ${
                      project.status === status
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{status}</span>
                    {project.status === status && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Edit Project Modal Button */}
          {canEdit && (
            <button
              type="button"
              onClick={onOpenEditModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          {/* Add Milestone Shortcut */}
          {canEdit && (
            <button
              type="button"
              onClick={onOpenMilestoneModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Milestone</span>
            </button>
          )}

          {/* Project Chat Shortcut */}
          <Link
            href={`/chat?project=${project.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
            title="Open project conversation channel in Internal Chat"
          >
            <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
            <span>Project Chat</span>
          </Link>
        </div>
      </div>

      {/* Progress & Health Bar */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800">Delivery Completion:</span>
            <span className="font-bold text-slate-900 text-sm">
              {project.progressPercentage}%
            </span>
            <span className="text-slate-500 text-[11px]">
              ({project.milestones.filter((m) => m.status === 'Completed').length} of{' '}
              {project.milestones.length} milestones complete)
            </span>
          </div>

          <div className="text-[11px] text-slate-500 font-medium">
            Health: <span className="text-slate-700 font-semibold">{project.healthReason}</span>
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              project.status === 'Completed'
                ? 'bg-emerald-500'
                : project.health === 'Overdue'
                ? 'bg-rose-500'
                : project.health === 'Needs Attention'
                ? 'bg-amber-500'
                : 'bg-indigo-600'
            }`}
            style={{ width: `${project.progressPercentage}%` }}
          />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 pt-1 pb-px scrollbar-none">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg transition-colors whitespace-nowrap border-b-2 -mb-px ${
              activeTab === tab.id
                ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.badge === 'number' && (
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  activeTab === tab.id
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

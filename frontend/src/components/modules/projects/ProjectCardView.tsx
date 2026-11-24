'use client';

/**
 * Dream Byte Solutions — Project Card Directory View
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React from 'react';
import Link from 'next/link';
import {
  Calendar,
  User,
  Users,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  FolderOpen,
  IndianRupee,
  Layers,
} from 'lucide-react';
import { Project, ProjectHealth, ProjectStatus } from '@/types/projects';
import { useProjects } from '@/context/ProjectContext';
import { formatINR } from '@/lib/currency';
import { formatDisplayDate } from '@/lib/taskSelectors';

interface ProjectCardViewProps {
  projects: Project[];
}

export function ProjectCardView({ projects }: ProjectCardViewProps) {
  const { canViewBudget } = useProjects();

  if (projects.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-slate-200 p-12 text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400 mb-3">
          <FolderOpen className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-slate-800">No projects found</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          No projects match the active filters or scope. Try adjusting your search query or reset the filter controls.
        </p>
      </div>
    );
  }

  const getStatusBadge = (status: ProjectStatus) => {
    switch (status) {
      case 'Planned':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'Active':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Review':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'On Hold':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getHealthBadge = (health: ProjectHealth, reason?: string) => {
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

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {projects.map((project) => {
        const healthMeta = getHealthBadge(project.health, project.healthReason);
        const HealthIcon = healthMeta.icon;
        const completedMilestones = project.milestones.filter(
          (m) => m.status === 'Completed'
        ).length;

        return (
          <div
            key={project.id}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between group"
          >
            {/* Top Row: Code, Status & Health */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                  {project.projectCode}
                </span>

                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${healthMeta.badge}`}
                    title={project.healthReason}
                  >
                    <HealthIcon className="w-3 h-3" />
                    <span>{healthMeta.text}</span>
                  </span>

                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getStatusBadge(
                      project.status
                    )}`}
                  >
                    {project.status}
                  </span>
                </div>
              </div>

              {/* Title & Service Category */}
              <div>
                <Link
                  href={`/projects/${project.id}`}
                  className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1"
                >
                  {project.name}
                </Link>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Client:{' '}
                  <Link
                    href={`/clients/${project.clientId}`}
                    className="font-medium text-slate-700 hover:text-indigo-600 hover:underline"
                  >
                    {project.clientName}
                  </Link>
                </p>
                <div className="mt-1.5 flex items-center gap-1">
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-50 text-slate-600 border border-slate-200">
                    {project.serviceCategory}
                  </span>
                </div>
              </div>

              {/* Progress Bar & Milestone Status */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-700">Progress</span>
                  <span className="font-bold text-slate-900">
                    {project.progressPercentage}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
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
                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                  <span className="flex items-center gap-1">
                    <Layers className="w-3 h-3 text-slate-400" />
                    <span>
                      {completedMilestones} of {project.milestones.length} milestones complete
                    </span>
                  </span>
                  {project.healthReason && project.health !== 'On Track' && (
                    <span className="text-orange-600 font-medium truncate max-w-[140px]" title={project.healthReason}>
                      {project.healthReason}
                    </span>
                  )}
                </div>
              </div>

              {/* People: Manager & Team */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5" title={`Project Manager: ${project.projectManagerName}`}>
                  <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px]">
                    {project.projectManagerName.charAt(0)}
                  </div>
                  <span className="text-[11px] font-medium text-slate-700 truncate max-w-[100px]">
                    {project.projectManagerName}
                  </span>
                </div>

                <div className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {project.members.length} {project.members.length === 1 ? 'member' : 'members'}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Footer: Deadline, Budget, View Action */}
            <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  <span>Due: {formatDisplayDate(project.targetDeadline)}</span>
                </div>
                {canViewBudget && project.budgetRupees > 0 && (
                  <div className="text-[11px] font-bold text-slate-900">
                    {formatINR(project.budgetRupees)}
                  </div>
                )}
              </div>

              <Link
                href={`/projects/${project.id}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors"
              >
                <span>View</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}

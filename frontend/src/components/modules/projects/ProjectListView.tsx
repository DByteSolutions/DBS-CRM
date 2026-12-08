'use client';

/**
 * Dream Byte Solutions — Project List Directory View
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { Project, ProjectHealth, ProjectStatus } from '@/types/projects';
import { useProjects } from '@/context/ProjectContext';
import { formatDisplayDate } from '@/lib/taskSelectors';
import { formatINR } from '@/lib/currency';
import { ActionDropdown } from '@/components/ui/ActionDropdown';

interface ProjectListViewProps {
  projects: Project[];
}

export function ProjectListView({ projects }: ProjectListViewProps) {
  const { canViewBudget } = useProjects();

  if (projects.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-slate-200 p-12 text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400 mb-3">
          <FolderOpen className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-slate-800">No projects found</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          No projects match the active filters or scope.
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

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
              <th className="py-3 px-3.5">Project Name & Code</th>
              <th className="py-3 px-3.5">Client</th>
              <th className="py-3 px-3.5">Manager</th>
              <th className="py-3 px-3.5">Team</th>
              <th className="py-3 px-3.5">Status & Health</th>
              <th className="py-3 px-3.5">Progress</th>
              <th className="py-3 px-3.5">Deadline</th>
              {canViewBudget && <th className="py-3 px-3.5 text-right">Budget</th>}
              <th className="py-3 px-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.map((project, index) => {
              const healthMeta = getHealthBadge(project.health);
              const HealthIcon = healthMeta.icon;
              const isLastThreeRows = index >= projects.length - 3;

              return (
                <tr
                  key={project.id}
                  className="hover:bg-slate-50/80 transition-colors group"
                >
                  {/* Name & Code */}
                  <td className="py-3 px-3.5 max-w-[220px]">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="font-mono text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        {project.projectCode}
                      </span>
                    </div>
                    <Link
                      href={`/projects/${project.id}`}
                      className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1"
                    >
                      {project.name}
                    </Link>
                    <span className="text-[10px] text-slate-500 block truncate">
                      {project.serviceCategory}
                    </span>
                  </td>

                  {/* Client */}
                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <Link
                      href={`/clients/${project.clientId}`}
                      className="font-medium text-slate-800 hover:text-indigo-600 hover:underline"
                    >
                      {project.clientName}
                    </Link>
                  </td>

                  {/* Manager */}
                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px]">
                        {project.projectManagerName.charAt(0)}
                      </div>
                      <span className="text-slate-700 font-medium">
                        {project.projectManagerName}
                      </span>
                    </div>
                  </td>

                  {/* Assigned Team */}
                  <td className="py-3 px-3.5 whitespace-nowrap text-slate-600">
                    {project.assignedTeamName || 'Unassigned'}
                  </td>

                  {/* Status & Health */}
                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <div className="flex flex-col gap-1 items-start">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getStatusBadge(
                          project.status
                        )}`}
                      >
                        {project.status}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${healthMeta.badge}`}
                        title={project.healthReason}
                      >
                        <HealthIcon className="w-2.5 h-2.5" />
                        <span>{healthMeta.text}</span>
                      </span>
                    </div>
                  </td>

                  {/* Progress */}
                  <td className="py-3 px-3.5 whitespace-nowrap min-w-[120px]">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span>{project.progressPercentage}%</span>
                        <span className="text-[10px] text-slate-400">
                          {project.milestones.filter((m) => m.status === 'Completed').length}/
                          {project.milestones.length} ms
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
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
                  </td>

                  {/* Deadline */}
                  <td className="py-3 px-3.5 whitespace-nowrap text-slate-600">
                    {formatDisplayDate(project.targetDeadline)}
                  </td>

                  {/* Budget */}
                  {canViewBudget && (
                    <td className="py-3 px-3.5 whitespace-nowrap text-right font-semibold text-slate-900">
                      {project.budgetRupees > 0 ? formatINR(project.budgetRupees) : '—'}
                    </td>
                  )}

                  {/* Actions */}
                  <td className="py-3 px-3.5 whitespace-nowrap text-right align-top">
                    <ActionDropdown
                      items={[
                        {
                          label: 'View Details',
                          icon: <ArrowRight className="w-4 h-4" />,
                          onClick: () => {
                            window.location.href = `/projects/${project.id}`;
                          },
                        },
                      ]}
                      forceUpwards={isLastThreeRows}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

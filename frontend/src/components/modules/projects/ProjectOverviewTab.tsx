'use client';

/**
 * Dream Byte Solutions — Project Overview Tab
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React from 'react';
import Link from 'next/link';
import {
  Building,
  Calendar,
  Layers,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { Project } from '@/types/projects';
import { useProjects } from '@/context/ProjectContext';
import { useTasks } from '@/context/TaskContext';
import { formatDisplayDate } from '@/lib/taskSelectors';
import { formatINR } from '@/lib/currency';

interface ProjectOverviewTabProps {
  project: Project;
  onNavigateToTab: (tabId: string) => void;
}

export function ProjectOverviewTab({ project, onNavigateToTab }: ProjectOverviewTabProps) {
  const { canViewBudget } = useProjects();
  const { tasks } = useTasks();

  const projectTasks = tasks.filter(
    (t) =>
      t.relatedEntity?.type === 'Project' &&
      (t.relatedEntity?.id === project.id || t.relatedEntity?.code === project.projectCode)
  );

  const completedMilestones = project.milestones.filter((m) => m.status === 'Completed').length;
  const totalDeliverables = project.milestones.reduce(
    (acc, m) => acc + (m.deliverables?.length || 0),
    0
  );
  const completedDeliverables = project.milestones.reduce(
    (acc, m) => acc + (m.deliverables?.filter((d) => d.isCompleted).length || 0),
    0
  );

  return (
    <div className="space-y-5">
      {/* Scope & Description Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Project Description & Scope</h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {project.description ||
            'No detailed project description recorded yet. Use the Edit Project action to define scope boundaries and objectives.'}
        </p>

        {/* Quick Highlights Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-500 block">Milestones</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base sm:text-lg font-bold text-slate-900">
                {completedMilestones}
              </span>
              <span className="text-xs text-slate-400">/ {project.milestones.length}</span>
            </div>
            <span className="text-[10px] text-slate-500">
              {project.milestones.length > 0
                ? `${Math.round((completedMilestones / project.milestones.length) * 100)}% finished`
                : 'No milestones'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-500 block">Deliverables</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base sm:text-lg font-bold text-slate-900">
                {completedDeliverables}
              </span>
              <span className="text-xs text-slate-400">/ {totalDeliverables}</span>
            </div>
            <span className="text-[10px] text-slate-500">
              {totalDeliverables > 0
                ? `${Math.round((completedDeliverables / totalDeliverables) * 100)}% signed off`
                : 'No deliverables'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-500 block">Project Tasks</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base sm:text-lg font-bold text-slate-900">
                {projectTasks.filter((t) => t.status === 'Completed').length}
              </span>
              <span className="text-xs text-slate-400">/ {projectTasks.length}</span>
            </div>
            <span className="text-[10px] text-slate-500">
              {projectTasks.length > 0
                ? `${projectTasks.filter((t) => t.status !== 'Completed').length} active`
                : 'No tasks linked'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-500 block">Team Roster</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base sm:text-lg font-bold text-slate-900">
                {project.members.length}
              </span>
              <span className="text-xs text-slate-400">staff</span>
            </div>
            <span className="text-[10px] text-slate-500">
              PM: {project.projectManagerName.split(' ')[0]}
            </span>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Client & Deal Info + Schedule & Financials */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Client & Originating Deal Info */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Building className="w-4 h-4 text-indigo-600" />
            <span>Client & Commercial Relationships</span>
          </h3>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Client Account</span>
                <span className="font-bold text-slate-900 text-sm">{project.clientName}</span>
                {project.clientCode && (
                  <span className="text-[11px] text-slate-400 font-mono block">
                    Code: {project.clientCode}
                  </span>
                )}
              </div>
              <Link
                href={`/clients/${project.clientId}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                <span>Client Profile</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {project.originatingDealId ? (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-100">
                <div>
                  <span className="text-indigo-800 block text-[10px] uppercase font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-indigo-600" />
                    <span>Originating Won Deal</span>
                  </span>
                  <span className="font-bold text-indigo-950 text-xs">
                    {project.originatingDealTitle || project.originatingDealCode}
                  </span>
                  {project.originatingDealCode && (
                    <span className="text-[10px] text-indigo-600 font-mono block">
                      {project.originatingDealCode}
                    </span>
                  )}
                </div>
                <Link
                  href={`/deals/${project.originatingDealId}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                >
                  <span>Deal Details</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-[11px]">
                Direct engagement without an originating CRM sales pipeline deal.
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-slate-600">
              <span>Service Category:</span>
              <span className="font-semibold text-slate-800">{project.serviceCategory}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Assigned Team Squad:</span>
              <span className="font-semibold text-slate-800">
                {project.assignedTeamName || 'General Engineering'}
              </span>
            </div>
          </div>
        </div>

        {/* Schedule & Financial Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <span>Delivery Schedule & Budget</span>
          </h3>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-600">Start Date:</span>
              <span className="font-bold text-slate-900">{formatDisplayDate(project.startDate)}</span>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-600">Target Delivery Deadline:</span>
              <span className="font-bold text-slate-900">
                {formatDisplayDate(project.targetDeadline)}
              </span>
            </div>

            {project.actualCompletionDate && (
              <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                <span className="font-medium">Delivered & Signed Off:</span>
                <span className="font-bold">{formatDisplayDate(project.actualCompletionDate)}</span>
              </div>
            )}

            {canViewBudget && (
              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 mt-2">
                <div className="flex items-center justify-between">
                  <span className="text-emerald-800 font-semibold text-xs flex items-center gap-1">
                    <IndianRupee className="w-3.5 h-3.5" />
                    <span>Contract Delivery Budget:</span>
                  </span>
                  <span className="text-base font-bold text-emerald-950">
                    {project.budgetRupees > 0 ? formatINR(project.budgetRupees) : '₹0'}
                  </span>
                </div>
                <p className="text-[10px] text-emerald-700 mt-0.5">
                  Denominated in Indian Rupees (INR) under standard corporate agreement terms.
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-slate-600">
              <span>Priority:</span>
              <span className="font-semibold text-slate-800">{project.priority}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Health Assessment:</span>
              <span className="font-semibold text-slate-800">{project.healthReason}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

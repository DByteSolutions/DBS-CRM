'use client';

/**
 * Dream Byte Solutions — Project Milestones & Deliverables Tab
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React, { useState } from 'react';
import {
  Target,
  Plus,
  CheckCircle2,
  Calendar,
  User,
  Clock,
  AlertCircle,
  Edit,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { Project, ProjectMilestone, MilestoneStatus } from '@/types/projects';
import { useProjects } from '@/context/ProjectContext';
import { formatDisplayDate } from '@/lib/taskSelectors';
import { getRuntimeTodayIST } from '@/lib/projectSelectors';

interface ProjectMilestonesTabProps {
  project: Project;
  onOpenAddMilestoneModal: () => void;
  onOpenEditMilestoneModal: (milestone: ProjectMilestone) => void;
}

export function ProjectMilestonesTab({
  project,
  onOpenAddMilestoneModal,
  onOpenEditMilestoneModal,
}: ProjectMilestonesTabProps) {
  const { toggleDeliverable, addDeliverable, updateMilestone, canEditProject } =
    useProjects();
  const canEdit = canEditProject(project);

  const [expandedMilestoneIds, setExpandedMilestoneIds] = useState<string[]>(
    project.milestones.map((m) => m.id)
  );
  const [newDeliverableTitle, setNewDeliverableTitle] = useState<{
    [milestoneId: string]: string;
  }>({});
  const [milestoneError, setMilestoneError] = useState<{
    milestoneId: string;
    message: string;
  } | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedMilestoneIds((prev) =>
      prev.includes(id) ? prev.filter((mId) => mId !== id) : [...prev, id]
    );
  };

  const handleAddDeliverable = (milestoneId: string) => {
    const text = (newDeliverableTitle[milestoneId] || '').trim();
    if (!text) return;
    addDeliverable(project.id, milestoneId, text);
    setNewDeliverableTitle((prev) => ({ ...prev, [milestoneId]: '' }));
    setMilestoneError(null);
  };

  const handleMarkMilestoneComplete = (milestone: ProjectMilestone) => {
    setMilestoneError(null);
    const res = updateMilestone(project.id, milestone.id, {
      status: 'Completed',
    });
    if (res && !res.success) {
      setMilestoneError({
        milestoneId: milestone.id,
        message: res.error || 'Cannot mark milestone completed with pending deliverables.',
      });
      // Ensure the milestone is expanded so the user sees the incomplete deliverables
      if (!expandedMilestoneIds.includes(milestone.id)) {
        setExpandedMilestoneIds((prev) => [...prev, milestone.id]);
      }
    }
  };

  const getStatusBadge = (status: MilestoneStatus) => {
    switch (status) {
      case 'Pending':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'In Progress':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'In Review':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Delayed':
        return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  };

  if (project.milestones.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <Target className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Milestones Defined Yet</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Break this project into structured milestones and deliverable checklists to keep delivery on track and monitor progress accurately.
        </p>
        {canEdit && (
          <button
            type="button"
            onClick={onOpenAddMilestoneModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Milestone</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Tab Header Controls */}
      <div className="flex items-center justify-between pb-1">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Project Milestones</h3>
          <p className="text-xs text-slate-500">
            Check off deliverables to advance milestone progress. Progress strictly reflects required deliverables.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={onOpenAddMilestoneModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Milestone</span>
          </button>
        )}
      </div>

      {/* Milestone Error Alert */}
      {milestoneError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800 shadow-2xs">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold block">Deliverable Requirement Notice</span>
            <p className="text-[11px] text-rose-700 mt-0.5">{milestoneError.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setMilestoneError(null)}
            className="text-rose-500 hover:text-rose-800 text-xs font-bold px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Milestone Cards List */}
      <div className="space-y-3">
        {project.milestones.map((milestone) => {
          const isExpanded = expandedMilestoneIds.includes(milestone.id);
          const completedDeliverables = milestone.deliverables.filter(
            (d) => d.isCompleted
          ).length;
          const isOverdue =
            milestone.status !== 'Completed' &&
            milestone.targetDate &&
            milestone.targetDate < getRuntimeTodayIST();

          return (
            <div
              key={milestone.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden transition-all"
            >
              {/* Milestone Summary Header Row */}
              <div
                onClick={() => toggleExpand(milestone.id)}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    className="p-1 rounded text-slate-400 hover:text-slate-600 mt-0.5"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>

                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      {milestone.milestoneCode && (
                        <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          {milestone.milestoneCode}
                        </span>
                      )}
                      <h4 className="text-sm font-bold text-slate-900">
                        {milestone.title}
                      </h4>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getStatusBadge(
                          milestone.status
                        )}`}
                      >
                        {milestone.status}
                      </span>
                      {isOverdue && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          <span>Overdue</span>
                        </span>
                      )}
                    </div>

                    {milestone.description && (
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {milestone.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-400" />
                        <span>Owner: {milestone.assignedOwnerName}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        <span>Due: {formatDisplayDate(milestone.targetDate)}</span>
                      </span>
                      {milestone.completedAt && (
                        <span className="flex items-center gap-1 text-emerald-600 font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Completed: {formatDisplayDate(milestone.completedAt)}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Progress Bar & Actions */}
                <div
                  className="flex items-center gap-4 self-end sm:self-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-32 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                      <span>{milestone.completionPercentage}%</span>
                      <span className="text-slate-400 text-[10px]">
                        {completedDeliverables}/{milestone.deliverables.length}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          milestone.status === 'Completed'
                            ? 'bg-emerald-500'
                            : isOverdue
                            ? 'bg-rose-500'
                            : 'bg-indigo-600'
                        }`}
                        style={{ width: `${milestone.completionPercentage}%` }}
                      />
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1">
                      {milestone.status !== 'Completed' && (
                        <button
                          type="button"
                          onClick={() => handleMarkMilestoneComplete(milestone)}
                          className="p-1.5 text-xs text-slate-500 hover:text-emerald-600 rounded-lg hover:bg-emerald-50 transition-colors"
                          title="Mark Milestone Complete"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenEditMilestoneModal(milestone)}
                        className="p-1.5 text-xs text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors"
                        title="Edit Milestone"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Deliverable Checklist Body */}
              {isExpanded && (
                <div className="px-4 pb-4 pt-1 border-t border-slate-100 bg-slate-50/50 space-y-2.5">
                  <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider pt-2">
                    Deliverables Checklist ({completedDeliverables} of{' '}
                    {milestone.deliverables.length} complete)
                  </div>

                  {milestone.deliverables.length === 0 ? (
                    <p className="text-xs text-slate-400 py-1 italic">
                      No deliverable checklist items yet. Add required action items below.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {milestone.deliverables.map((del) => (
                        <div
                          key={del.id}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-xs transition-colors ${
                            del.isCompleted
                              ? 'bg-emerald-50/50 border-emerald-200 text-slate-700'
                              : 'bg-white border-slate-200 text-slate-800'
                          }`}
                        >
                          <label className="flex items-center gap-2.5 flex-1 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={del.isCompleted}
                              onChange={() =>
                                toggleDeliverable(project.id, milestone.id, del.id)
                              }
                              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <span
                              className={`font-medium ${
                                del.isCompleted ? 'line-through text-slate-500' : ''
                              }`}
                            >
                              {del.title}
                            </span>
                          </label>

                          <div className="flex items-center gap-3 text-[11px] text-slate-500">
                            {del.responsibleEmployeeName && (
                              <span className="text-slate-600 hidden sm:inline">
                                Owner: {del.responsibleEmployeeName.split(' ')[0]}
                              </span>
                            )}
                            {del.isCompleted && del.completedAt && (
                              <span className="text-emerald-700 font-medium">
                                Done: {formatDisplayDate(del.completedAt)}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Deliverable Inline Form */}
                  {canEdit && (
                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={newDeliverableTitle[milestone.id] || ''}
                        onChange={(e) =>
                          setNewDeliverableTitle((prev) => ({
                            ...prev,
                            [milestone.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddDeliverable(milestone.id);
                          }
                        }}
                        placeholder="Add new deliverable checklist item..."
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddDeliverable(milestone.id)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

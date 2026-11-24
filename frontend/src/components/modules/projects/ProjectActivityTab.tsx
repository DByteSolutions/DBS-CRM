'use client';

/**
 * Dream Byte Solutions — Project Activity Timeline Tab
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React from 'react';
import {
  History,
  CheckCircle2,
  AlertCircle,
  User,
  Clock,
  Layers,
  Sparkles,
} from 'lucide-react';
import { Project, ProjectActivityType } from '@/types/projects';

interface ProjectActivityTabProps {
  project: Project;
}

export function ProjectActivityTab({ project }: ProjectActivityTabProps) {
  const getActivityIcon = (type: ProjectActivityType) => {
    switch (type) {
      case 'Project Created':
        return <Sparkles className="w-4 h-4 text-indigo-600" />;
      case 'Project Completed':
      case 'Deliverable Completed':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case 'Status Changed':
      case 'Milestone Updated':
      case 'Deadline Updated':
        return <Clock className="w-4 h-4 text-blue-600" />;
      case 'Manager Assigned':
      case 'Member Added':
      case 'Member Removed':
        return <User className="w-4 h-4 text-purple-600" />;
      case 'Milestone Added':
      case 'Deliverable Reopened':
        return <Layers className="w-4 h-4 text-amber-600" />;
      default:
        return <History className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
      <div>
        <h3 className="text-sm font-bold text-slate-900">Project Audit History</h3>
        <p className="text-xs text-slate-500">
          Chronological record of status changes, milestone updates, and deliverable sign-offs.
        </p>
      </div>

      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {project.activities.map((act) => (
          <div key={act.id} className="relative group">
            <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-white border border-slate-300 flex items-center justify-center shadow-2xs group-hover:border-indigo-400 transition-colors">
              {getActivityIcon(act.activityType)}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <span className="font-bold text-slate-900">{act.activityType}</span>
                <span className="text-[11px] text-slate-400 font-mono">{act.timestamp}</span>
              </div>

              {act.notes && (
                <p className="text-xs text-slate-600 leading-relaxed">{act.notes}</p>
              )}

              {act.previousValue && act.newValue && (
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1">
                  <span className="line-through text-slate-400">{act.previousValue}</span>
                  <span>→</span>
                  <span className="font-semibold text-slate-800">{act.newValue}</span>
                </div>
              )}

              <div className="text-[10px] text-slate-400 pt-1">
                Actor: <span className="text-slate-600 font-medium">{act.actorName}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

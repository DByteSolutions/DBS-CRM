'use client';

/**
 * Dream Byte Solutions — Project Header & Scope Controls
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React from 'react';
import {
  FolderKanban,
  Plus,
  LayoutGrid,
  List,
  UserCheck,
  Users,
  CheckCircle2,
  FolderOpen,
} from 'lucide-react';
import { useProjects } from '@/context/ProjectContext';
import { useRolePreview } from '@/context/RolePreviewContext';

interface ProjectHeaderProps {
  onOpenCreateModal: () => void;
}

export function ProjectHeader({ onOpenCreateModal }: ProjectHeaderProps) {
  const { filters, setFilters, filteredProjects } = useProjects();
  const { role } = useRolePreview();

  const canCreate = ['SUPER_ADMIN', 'PROJECT_MANAGER'].includes(role);

  return (
    <div className="space-y-4">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700">
              <FolderKanban className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Project Management
            </h1>
            <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {filteredProjects.length} {filteredProjects.length === 1 ? 'Project' : 'Projects'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage projects, track milestones and keep your team on schedule.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Card / List Switcher */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, viewMode: 'card' }))}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                filters.viewMode === 'card'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Card View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, viewMode: 'list' }))}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                filters.viewMode === 'list'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="List View"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>

          {/* Create Project Button */}
          {canCreate && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create Project</span>
            </button>
          )}
        </div>
      </div>

      {/* Secondary Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-100 scrollbar-none">
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, tabScope: 'all' }))}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            filters.tabScope === 'all'
              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>All Projects</span>
        </button>

        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, tabScope: 'my' }))}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            filters.tabScope === 'my'
              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>My Projects</span>
        </button>

        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, tabScope: 'team' }))}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            filters.tabScope === 'team'
              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Team Projects</span>
        </button>

        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, tabScope: 'completed' }))}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            filters.tabScope === 'completed'
              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Completed Projects</span>
        </button>
      </div>
    </div>
  );
}

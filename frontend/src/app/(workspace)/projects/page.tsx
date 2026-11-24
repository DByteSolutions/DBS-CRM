'use client';

/**
 * Dream Byte Solutions — Project Management Main Workspace
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React, { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { ProjectHeader } from '@/components/modules/projects/ProjectHeader';
import { ProjectKpiCards } from '@/components/modules/projects/ProjectKpiCards';
import { ProjectFilters } from '@/components/modules/projects/ProjectFilters';
import { ProjectCardView } from '@/components/modules/projects/ProjectCardView';
import { ProjectListView } from '@/components/modules/projects/ProjectListView';
import { ProjectFormModal } from '@/components/modules/projects/ProjectFormModal';
import { useProjects } from '@/context/ProjectContext';

export default function ProjectsPage() {
  const { filteredProjects, filters } = useProjects();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Workspace Header & Scope Switcher */}
        <ProjectHeader onOpenCreateModal={() => setIsCreateModalOpen(true)} />

        {/* Dynamic 6 KPI Cards & Health Banner */}
        <ProjectKpiCards />

        {/* Search & Filter Toolbar */}
        <ProjectFilters />

        {/* Directory View: Cards or Table List */}
        {filters.viewMode === 'card' ? (
          <ProjectCardView projects={filteredProjects} />
        ) : (
          <ProjectListView projects={filteredProjects} />
        )}
      </div>

      {/* Create Project Modal */}
      <ProjectFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </PageContainer>
  );
}

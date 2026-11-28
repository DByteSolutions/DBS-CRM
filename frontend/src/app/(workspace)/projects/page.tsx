'use client';

/**
 * Dream Byte Solutions — Project Management Workspace
 * Phase 3 — Step 3.16 Layout 2 + Kanban + Gantt + Timeline + Team Workload
 */

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { PageContainer } from '@/components/layout/PageContainer';
import { ProjectsLayout2View } from '@/components/modules/projects/ProjectsLayout2View';
import { ProjectKanbanBoardView } from '@/components/modules/projects/ProjectKanbanBoardView';
import { ProjectGanttTimelineView } from '@/components/modules/projects/ProjectGanttTimelineView';
import { TeamWorkloadView } from '@/components/modules/projects/TeamWorkloadView';
import {
  CreateProjectModal,
  AddTaskModal,
  AddActivityModal,
  AssignResourceModal,
} from '@/components/modules/projects/ProjectModals';

export default function ProjectsPage() {
  const searchParams = useSearchParams();
  const viewParam = searchParams.get('view');
  const [activeTab, setActiveTab] = useState<'projects' | 'kanban' | 'gantt' | 'timeline' | 'resources'>('projects');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAddTaskModalOpen, setIsAddTaskModalOpen] = useState(false);
  const [isAddActivityModalOpen, setIsAddActivityModalOpen] = useState(false);
  const [isAssignResourceModalOpen, setIsAssignResourceModalOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    if (viewParam === 'kanban' || viewParam === 'gantt' || viewParam === 'timeline' || viewParam === 'resources') {
      setActiveTab(viewParam);
    }
  }, [viewParam]);

  return (
    <PageContainer>
      {activeTab === 'projects' && (
        <ProjectsLayout2View
          key={refreshTrigger}
          activeMainTab={activeTab}
          onTabChange={setActiveTab}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
        />
      )}

      {activeTab === 'kanban' && (
        <ProjectKanbanBoardView
          onTabChange={setActiveTab}
          onOpenAddTask={() => setIsAddTaskModalOpen(true)}
        />
      )}

      {(activeTab === 'gantt' || activeTab === 'timeline') && (
        <ProjectGanttTimelineView
          onTabChange={setActiveTab}
          onOpenAddActivity={() => setIsAddActivityModalOpen(true)}
        />
      )}

      {activeTab === 'resources' && (
        <TeamWorkloadView
          onTabChange={setActiveTab}
          onOpenAssignModal={() => setIsAssignResourceModalOpen(true)}
        />
      )}

      {/* Modals */}
      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
      />

      <AddTaskModal
        isOpen={isAddTaskModalOpen}
        onClose={() => setIsAddTaskModalOpen(false)}
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
      />

      <AddActivityModal
        isOpen={isAddActivityModalOpen}
        onClose={() => setIsAddActivityModalOpen(false)}
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
      />

      <AssignResourceModal
        isOpen={isAssignResourceModalOpen}
        onClose={() => setIsAssignResourceModalOpen(false)}
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
      />
    </PageContainer>
  );
}

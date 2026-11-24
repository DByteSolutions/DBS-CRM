'use client';

/**
 * Dream Byte Solutions — Project Detail Workspace Route
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { PageContainer } from '@/components/layout/PageContainer';
import { ProjectDetailHeader } from '@/components/modules/projects/ProjectDetailHeader';
import { ProjectOverviewTab } from '@/components/modules/projects/ProjectOverviewTab';
import { ProjectMilestonesTab } from '@/components/modules/projects/ProjectMilestonesTab';
import { ProjectTasksTab } from '@/components/modules/projects/ProjectTasksTab';
import { ProjectTeamTab } from '@/components/modules/projects/ProjectTeamTab';
import { ProjectActivityTab } from '@/components/modules/projects/ProjectActivityTab';
import { ProjectDocumentsTab } from '@/components/modules/projects/ProjectDocumentsTab';
import { ProjectFormModal } from '@/components/modules/projects/ProjectFormModal';
import { MilestoneFormModal } from '@/components/modules/projects/MilestoneFormModal';
import { useProjects } from '@/context/ProjectContext';
import { ProjectMilestone } from '@/types/projects';
import { FolderX, ArrowLeft } from 'lucide-react';

interface ProjectDetailPageProps {
  params: { id: string };
}

export default function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const { getProjectById } = useProjects();
  const project = getProjectById(params.id);

  const [activeTab, setActiveTab] = useState('overview');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isMilestoneModalOpen, setIsMilestoneModalOpen] = useState(false);
  const [milestoneToEdit, setMilestoneToEdit] = useState<ProjectMilestone | null>(null);

  // Fallback state if project ID does not exist
  if (!project) {
    return (
      <PageContainer>
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center max-w-lg mx-auto my-8 space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <FolderX className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Project Not Found</h2>
            <p className="text-xs text-slate-500 mt-1">
              Could not find any active project matching ID <span className="font-mono text-slate-700">"{params.id}"</span>. It may have been archived or removed.
            </p>
          </div>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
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
      <div className="space-y-5">
        {/* Project Header with Status & Tabs */}
        <ProjectDetailHeader
          project={project}
          onOpenEditModal={() => setIsEditModalOpen(true)}
          onOpenMilestoneModal={() => {
            setMilestoneToEdit(null);
            setIsMilestoneModalOpen(true);
          }}
          onOpenTeamModal={() => setActiveTab('team')}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        {/* Tab View Container */}
        <div>
          {activeTab === 'overview' && (
            <ProjectOverviewTab
              project={project}
              onNavigateToTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'milestones' && (
            <ProjectMilestonesTab
              project={project}
              onOpenAddMilestoneModal={() => {
                setMilestoneToEdit(null);
                setIsMilestoneModalOpen(true);
              }}
              onOpenEditMilestoneModal={(m) => {
                setMilestoneToEdit(m);
                setIsMilestoneModalOpen(true);
              }}
            />
          )}

          {activeTab === 'tasks' && <ProjectTasksTab project={project} />}

          {activeTab === 'team' && <ProjectTeamTab project={project} />}

          {activeTab === 'activity' && <ProjectActivityTab project={project} />}

          {activeTab === 'documents' && <ProjectDocumentsTab project={project} />}
        </div>
      </div>

      {/* Edit Project Modal */}
      <ProjectFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        projectToEdit={project}
      />

      {/* Add / Edit Milestone Modal */}
      <MilestoneFormModal
        isOpen={isMilestoneModalOpen}
        onClose={() => {
          setIsMilestoneModalOpen(false);
          setMilestoneToEdit(null);
        }}
        project={project}
        milestoneToEdit={milestoneToEdit}
      />
    </PageContainer>
  );
}

'use client';

/**
 * Dream Byte Solutions — Resume Database & Candidate Sourcing Main Page
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React, { useState, useMemo } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useCandidate } from '@/context/CandidateContext';
import {
  CandidateFilterState,
  CandidateRecord,
  RecruitmentStage,
} from '@/types/candidates';
import {
  deriveCandidateKpis,
  filterAndSortCandidates,
  getAllAvailableSkills,
  getAllAvailableLocations,
  detectDuplicateCandidates,
} from '@/lib/candidateSelectors';
import { ResumeAccessRestricted } from '@/components/modules/resumes/ResumeAccessRestricted';
import { ResumeDatabaseHeader } from '@/components/modules/resumes/ResumeDatabaseHeader';
import { ResumeKpiCards } from '@/components/modules/resumes/ResumeKpiCards';
import { CandidateFilters } from '@/components/modules/resumes/CandidateFilters';
import { CandidateDirectory } from '@/components/modules/resumes/CandidateDirectory';
import { CandidateFormModal } from '@/components/modules/resumes/CandidateFormModal';
import { CandidateStageModal } from '@/components/modules/resumes/CandidateStageModal';
import { CandidateInterviewModal } from '@/components/modules/resumes/CandidateInterviewModal';

export default function AdminResumesPage() {
  const {
    candidates,
    isAuthorizedForResumes,
    changeCandidateStage,
    addInterview,
  } = useCandidate();

  // Filters State
  const [filters, setFilters] = useState<CandidateFilterState>({
    searchQuery: '',
    skills: [],
    skillsMatchMode: 'ANY',
    stage: 'All',
    source: 'All',
    minExperience: '',
    maxExperience: '',
    location: 'All',
    recruiterId: 'All',
    sortBy: 'updatedAt',
    sortDirection: 'desc',
  });

  // KPI Active Selection
  const [activeKpiFilter, setActiveKpiFilter] = useState<
    RecruitmentStage | 'All' | 'Duplicates'
  >('All');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [stageModalCandidate, setStageModalCandidate] = useState<CandidateRecord | null>(null);
  const [interviewModalCandidate, setInterviewModalCandidate] = useState<CandidateRecord | null>(null);

  // Derive KPIs
  const kpis = useMemo(() => deriveCandidateKpis(candidates), [candidates]);

  // Available unique skills and locations
  const availableSkills = useMemo(() => getAllAvailableSkills(candidates), [candidates]);
  const availableLocations = useMemo(() => getAllAvailableLocations(candidates), [candidates]);

  // Handle KPI Click Filter
  const handleKpiSelect = (selection: RecruitmentStage | 'All' | 'Duplicates') => {
    setActiveKpiFilter(selection);

    if (selection === 'Duplicates') {
      setFilters((prev) => ({
        ...prev,
        stage: 'All',
      }));
    } else if (selection === 'All') {
      setFilters((prev) => ({
        ...prev,
        stage: 'All',
      }));
    } else {
      setFilters((prev) => ({
        ...prev,
        stage: selection,
      }));
    }
  };

  // Filtered candidate list
  const filteredCandidates = useMemo(() => {
    let list = filterAndSortCandidates(candidates, filters);

    if (activeKpiFilter === 'Duplicates') {
      list = list.filter((c) => {
        const dups = detectDuplicateCandidates(c, candidates, c.id);
        return dups.length > 0;
      });
    }

    return list;
  }, [candidates, filters, activeKpiFilter]);

  // Export CSV handler (Safe client-side CSV generator)
  const handleExportCsv = () => {
    if (candidates.length === 0) return;

    const headers = [
      'Candidate Code',
      'Full Name',
      'Email',
      'Phone',
      'Target Role',
      'Department',
      'Current Company',
      'Location',
      'Total Exp (Yrs)',
      'Notice Period',
      'Expected CTC (INR)',
      'Recruitment Stage',
      'Source Channel',
      'Assigned Recruiter',
    ];

    const rows = candidates.map((c) => [
      `"${c.candidateCode}"`,
      `"${c.fullName.replace(/"/g, '""')}"`,
      `"${c.email}"`,
      `"${c.phone}"`,
      `"${c.targetRole.replace(/"/g, '""')}"`,
      `"${c.department}"`,
      `"${c.currentCompany.replace(/"/g, '""')}"`,
      `"${c.currentLocation}"`,
      c.totalExperienceYears,
      `"${c.noticePeriod}"`,
      c.expectedSalaryINR,
      `"${c.stage}"`,
      `"${c.source}"`,
      `"${c.assignedRecruiterName}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `DreamByte_Candidates_Roster_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Role Protection: Non-authorized roles receive restricted message
  if (!isAuthorizedForResumes) {
    return (
      <PageContainer>
        <ResumeAccessRestricted />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Workspace Header */}
        <ResumeDatabaseHeader
          totalCandidates={candidates.length}
          onOpenAddModal={() => setIsAddModalOpen(true)}
          onExportCsv={handleExportCsv}
        />

        {/* 6 Clickable KPI Cards */}
        <ResumeKpiCards
          kpis={kpis}
          activeStageFilter={activeKpiFilter}
          onSelectFilter={handleKpiSelect}
        />

        {/* Multi-attribute Filter Workspace */}
        <CandidateFilters
          filters={filters}
          onFilterChange={(newFilters) => {
            setFilters(newFilters);
            if (activeKpiFilter === 'Duplicates') {
              setActiveKpiFilter('All');
            }
          }}
          availableSkills={availableSkills}
          availableLocations={availableLocations}
          totalFilteredCount={filteredCandidates.length}
        />

        {/* Candidate Directory (Table / Card Views) */}
        <CandidateDirectory
          candidates={filteredCandidates}
          filters={filters}
          onFilterChange={setFilters}
          onOpenStageModal={(candidate) => setStageModalCandidate(candidate)}
          onOpenInterviewModal={(candidate) => setInterviewModalCandidate(candidate)}
        />
      </div>

      {/* Add Candidate Modal */}
      <CandidateFormModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />

      {/* Stage Transition Modal */}
      <CandidateStageModal
        isOpen={!!stageModalCandidate}
        candidate={stageModalCandidate}
        onClose={() => setStageModalCandidate(null)}
        onUpdateStage={(id, stage, reason, offerDetails) =>
          changeCandidateStage(id, stage, reason, offerDetails)
        }
      />

      {/* Interview Scheduling Modal */}
      <CandidateInterviewModal
        isOpen={!!interviewModalCandidate}
        candidate={interviewModalCandidate}
        onClose={() => setInterviewModalCandidate(null)}
        onSaveInterview={(intvData) => {
          if (interviewModalCandidate) {
            addInterview(interviewModalCandidate.id, intvData);
          }
        }}
      />
    </PageContainer>
  );
}

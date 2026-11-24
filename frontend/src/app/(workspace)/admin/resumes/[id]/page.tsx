'use client';

/**
 * Dream Byte Solutions — Candidate Profile & Recruitment Dossier Page
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useCandidate } from '@/context/CandidateContext';
import { ResumeAccessRestricted } from '@/components/modules/resumes/ResumeAccessRestricted';
import { CandidateDetailView } from '@/components/modules/resumes/CandidateDetailView';

interface AdminResumeDetailPageProps {
  params: { id: string };
}

export default function AdminResumeDetailPage({ params }: AdminResumeDetailPageProps) {
  const { isAuthorizedForResumes } = useCandidate();

  if (!isAuthorizedForResumes) {
    return (
      <PageContainer>
        <ResumeAccessRestricted />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <CandidateDetailView candidateId={params.id} />
    </PageContainer>
  );
}

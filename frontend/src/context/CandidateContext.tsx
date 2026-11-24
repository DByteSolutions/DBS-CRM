'use client';

/**
 * Dream Byte Solutions — Candidate Context & In-Memory State Management
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 *
 * Provides centralized candidate data, recruitment stage transitions,
 * candidate notes, interview records, local resume demonstration metadata,
 * duplicate detection checks, and strict role authorization.
 */

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import {
  CandidateRecord,
  CandidateResumeMetadata,
  CandidateInterviewRecord,
  CandidateNote,
  CandidateActivityEvent,
  RecruitmentStage,
  CandidateDuplicateMatch,
} from '@/types/candidates';
import { INITIAL_CANDIDATES } from '@/mocks/candidates';
import { useRolePreview } from '@/context/RolePreviewContext';
import { getCanonicalActorForRole } from '@/lib/chatSelectors';
import { detectDuplicateCandidates } from '@/lib/candidateSelectors';

interface CreateCandidatePayload {
  fullName: string;
  email: string;
  phone: string;
  currentDesignation: string;
  targetRole: string;
  department: string;
  totalExperienceYears: number;
  relevantExperienceYears: number;
  currentCompany: string;
  currentLocation: string;
  preferredLocations: string[];
  primarySkills: string[];
  secondarySkills: string[];
  currentSalaryINR: number;
  expectedSalaryINR: number;
  noticePeriod: CandidateRecord['noticePeriod'];
  source: CandidateRecord['source'];
  assignedRecruiterEmployeeId?: string;
  assignedRecruiterName?: string;
  referrerName?: string;
}

interface CandidateContextType {
  candidates: CandidateRecord[];
  isAuthorizedForResumes: boolean;
  createCandidate: (
    payload: CreateCandidatePayload,
    initialResume?: {
      fileName: string;
      fileSizeFormatted: string;
      fileSizeBytes: number;
      fileType: string;
      previewTextSnippet?: string;
      localPreviewUrl?: string;
    },
    ignoreDuplicates?: boolean
  ) => {
    success: boolean;
    candidateId?: string;
    error?: string;
    duplicateMatches?: CandidateDuplicateMatch[];
  };
  updateCandidate: (
    candidateId: string,
    updates: Partial<CandidateRecord>
  ) => { success: boolean; error?: string };
  changeCandidateStage: (
    candidateId: string,
    newStage: RecruitmentStage,
    notesOrReason?: string,
    offerDetails?: CandidateRecord['offerDetails']
  ) => { success: boolean; error?: string };
  addCandidateNote: (
    candidateId: string,
    content: string,
    isConfidential?: boolean
  ) => { success: boolean; error?: string };
  addResumeMetadata: (
    candidateId: string,
    resume: {
      fileName: string;
      fileSizeFormatted: string;
      fileSizeBytes: number;
      fileType: string;
      previewTextSnippet?: string;
      localPreviewUrl?: string;
      isPrimary?: boolean;
    }
  ) => { success: boolean; error?: string };
  removeResumeMetadata: (
    candidateId: string,
    resumeId: string
  ) => { success: boolean; error?: string };
  addInterview: (
    candidateId: string,
    interview: Omit<CandidateInterviewRecord, 'id' | 'candidateId'>
  ) => { success: boolean; error?: string };
  updateInterview: (
    candidateId: string,
    interviewId: string,
    updates: Partial<CandidateInterviewRecord>
  ) => { success: boolean; error?: string };
  archiveCandidate: (
    candidateId: string,
    reason?: string
  ) => { success: boolean; error?: string };
  getCandidateById: (candidateId: string) => CandidateRecord | undefined;
}

const CandidateContext = createContext<CandidateContextType | null>(null);

export function CandidateProvider({ children }: { children: React.ReactNode }) {
  const { role } = useRolePreview();
  const [candidates, setCandidates] = useState<CandidateRecord[]>(INITIAL_CANDIDATES);

  // Authorization check: Only SUPER_ADMIN and HR
  const isAuthorizedForResumes = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'HR';
  }, [role]);

  const currentActor = useMemo(() => {
    return getCanonicalActorForRole(role);
  }, [role]);

  const getCandidateById = useCallback(
    (id: string) => {
      return candidates.find((c) => c.id === id);
    },
    [candidates]
  );

  const createCandidate = useCallback(
    (
      payload: CreateCandidatePayload,
      initialResume?: {
        fileName: string;
        fileSizeFormatted: string;
        fileSizeBytes: number;
        fileType: string;
        previewTextSnippet?: string;
        localPreviewUrl?: string;
      },
      ignoreDuplicates: boolean = false
    ) => {
      if (!isAuthorizedForResumes) {
        return {
          success: false,
          error: 'Restricted Action: Only HR Personnel and Super Admin may add candidate profiles.',
        };
      }

      // Check duplicates
      const dups = detectDuplicateCandidates(
        { email: payload.email, phone: payload.phone, fullName: payload.fullName },
        candidates
      );

      if (dups.length > 0 && !ignoreDuplicates) {
        return {
          success: false,
          error: 'Potential duplicate candidate detected.',
          duplicateMatches: dups,
        };
      }

      const newId = `can-${Date.now()}`;
      const codeNumber = candidates.length + 1;
      const candidateCode = `CAN-2024-${String(codeNumber).padStart(3, '0')}`;
      const nowIso = new Date().toISOString();

      const resumesList: CandidateResumeMetadata[] = [];
      if (initialResume) {
        resumesList.push({
          id: `res-${Date.now()}-1`,
          fileName: initialResume.fileName,
          fileSizeFormatted: initialResume.fileSizeFormatted,
          fileSizeBytes: initialResume.fileSizeBytes,
          fileType: initialResume.fileType,
          uploadedAt: nowIso,
          uploadedByEmployeeId: currentActor.id,
          uploadedByName: currentActor.name,
          previewTextSnippet: initialResume.previewTextSnippet,
          localPreviewUrl: initialResume.localPreviewUrl,
          isPrimary: true,
        });
      }

      const initialActivity: CandidateActivityEvent = {
        id: `act-${Date.now()}-1`,
        candidateId: newId,
        timestamp: nowIso,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        actionType: 'Candidate Created',
        description: `Candidate profile created via ${payload.source}.`,
      };

      const newCandidate: CandidateRecord = {
        id: newId,
        candidateCode,
        fullName: payload.fullName.trim(),
        email: payload.email.trim().toLowerCase(),
        phone: payload.phone.trim(),
        currentDesignation: payload.currentDesignation.trim(),
        targetRole: payload.targetRole.trim(),
        department: payload.department.trim(),
        totalExperienceYears: payload.totalExperienceYears,
        relevantExperienceYears: payload.relevantExperienceYears,
        currentCompany: payload.currentCompany.trim(),
        currentLocation: payload.currentLocation.trim(),
        preferredLocations: payload.preferredLocations,
        primarySkills: payload.primarySkills,
        secondarySkills: payload.secondarySkills,
        currentSalaryINR: payload.currentSalaryINR,
        expectedSalaryINR: payload.expectedSalaryINR,
        noticePeriod: payload.noticePeriod,
        stage: 'New',
        source: payload.source,
        assignedRecruiterEmployeeId: payload.assignedRecruiterEmployeeId || currentActor.id,
        assignedRecruiterName: payload.assignedRecruiterName || currentActor.name,
        referrerName: payload.referrerName,
        resumes: resumesList,
        interviews: [],
        notes: [],
        activityLog: [initialActivity],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setCandidates((prev) => [newCandidate, ...prev]);

      return {
        success: true,
        candidateId: newId,
      };
    },
    [candidates, isAuthorizedForResumes, currentActor]
  );

  const updateCandidate = useCallback(
    (candidateId: string, updates: Partial<CandidateRecord>) => {
      if (!isAuthorizedForResumes) {
        return { success: false, error: 'Restricted Action: Unauthorized.' };
      }

      const exists = candidates.find((c) => c.id === candidateId);
      if (!exists) {
        return { success: false, error: 'Candidate not found.' };
      }

      const nowIso = new Date().toISOString();
      const updatedActivity: CandidateActivityEvent = {
        id: `act-${Date.now()}`,
        candidateId,
        timestamp: nowIso,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        actionType: 'Details Updated',
        description: 'Candidate profile information updated.',
      };

      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          return {
            ...c,
            ...updates,
            updatedAt: nowIso,
            activityLog: [updatedActivity, ...c.activityLog],
          };
        })
      );

      return { success: true };
    },
    [candidates, isAuthorizedForResumes, currentActor]
  );

  const changeCandidateStage = useCallback(
    (
      candidateId: string,
      newStage: RecruitmentStage,
      notesOrReason?: string,
      offerDetails?: CandidateRecord['offerDetails']
    ) => {
      if (!isAuthorizedForResumes) {
        return { success: false, error: 'Restricted Action: Unauthorized.' };
      }

      const candidate = candidates.find((c) => c.id === candidateId);
      if (!candidate) {
        return { success: false, error: 'Candidate not found.' };
      }

      const nowIso = new Date().toISOString();
      let activityDesc = `Recruitment stage transitioned from ${candidate.stage} to ${newStage}.`;
      if (notesOrReason) {
        activityDesc += ` Note: ${notesOrReason}`;
      }

      const newActivity: CandidateActivityEvent = {
        id: `act-${Date.now()}`,
        candidateId,
        timestamp: nowIso,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        actionType: 'Stage Changed',
        description: activityDesc,
      };

      const optionalNote: CandidateNote | null = notesOrReason
        ? {
            id: `note-${Date.now()}`,
            candidateId,
            authorEmployeeId: currentActor.id,
            authorName: currentActor.name,
            authorRole: currentActor.designation,
            content: `[Stage Change: ${newStage}] ${notesOrReason}`,
            isConfidentialRecruiterNote: false,
            createdAt: nowIso,
          }
        : null;

      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          return {
            ...c,
            stage: newStage,
            rejectionReason: newStage === 'Rejected' ? notesOrReason : c.rejectionReason,
            offerDetails: offerDetails || c.offerDetails,
            notes: optionalNote ? [optionalNote, ...c.notes] : c.notes,
            activityLog: [newActivity, ...c.activityLog],
            updatedAt: nowIso,
          };
        })
      );

      return { success: true };
    },
    [candidates, isAuthorizedForResumes, currentActor]
  );

  const addCandidateNote = useCallback(
    (candidateId: string, content: string, isConfidential: boolean = false) => {
      if (!isAuthorizedForResumes) {
        return { success: false, error: 'Restricted Action: Unauthorized.' };
      }

      if (!content.trim()) {
        return { success: false, error: 'Note content cannot be empty.' };
      }

      const nowIso = new Date().toISOString();
      const newNote: CandidateNote = {
        id: `note-${Date.now()}`,
        candidateId,
        authorEmployeeId: currentActor.id,
        authorName: currentActor.name,
        authorRole: currentActor.designation,
        content: content.trim(),
        isConfidentialRecruiterNote: isConfidential,
        createdAt: nowIso,
      };

      const newActivity: CandidateActivityEvent = {
        id: `act-${Date.now()}`,
        candidateId,
        timestamp: nowIso,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        actionType: 'Note Added',
        description: isConfidential
          ? 'Added a confidential recruiter note.'
          : 'Added an evaluation note.',
      };

      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          return {
            ...c,
            notes: [newNote, ...c.notes],
            activityLog: [newActivity, ...c.activityLog],
            updatedAt: nowIso,
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForResumes, currentActor]
  );

  const addResumeMetadata = useCallback(
    (
      candidateId: string,
      resume: {
        fileName: string;
        fileSizeFormatted: string;
        fileSizeBytes: number;
        fileType: string;
        previewTextSnippet?: string;
        localPreviewUrl?: string;
        isPrimary?: boolean;
      }
    ) => {
      if (!isAuthorizedForResumes) {
        return { success: false, error: 'Restricted Action: Unauthorized.' };
      }

      const nowIso = new Date().toISOString();
      const newResume: CandidateResumeMetadata = {
        id: `res-${Date.now()}`,
        fileName: resume.fileName,
        fileSizeFormatted: resume.fileSizeFormatted,
        fileSizeBytes: resume.fileSizeBytes,
        fileType: resume.fileType,
        uploadedAt: nowIso,
        uploadedByEmployeeId: currentActor.id,
        uploadedByName: currentActor.name,
        previewTextSnippet: resume.previewTextSnippet,
        localPreviewUrl: resume.localPreviewUrl,
        isPrimary: resume.isPrimary ?? false,
      };

      const newActivity: CandidateActivityEvent = {
        id: `act-${Date.now()}`,
        candidateId,
        timestamp: nowIso,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        actionType: 'Resume Uploaded',
        description: `Attached resume document: ${resume.fileName}`,
      };

      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          const updatedResumes = resume.isPrimary
            ? c.resumes.map((r) => ({ ...r, isPrimary: false }))
            : [...c.resumes];
          return {
            ...c,
            resumes: [newResume, ...updatedResumes],
            activityLog: [newActivity, ...c.activityLog],
            updatedAt: nowIso,
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForResumes, currentActor]
  );

  const removeResumeMetadata = useCallback(
    (candidateId: string, resumeId: string) => {
      if (!isAuthorizedForResumes) {
        return { success: false, error: 'Restricted Action: Unauthorized.' };
      }

      const nowIso = new Date().toISOString();
      const targetCandidate = candidates.find((c) => c.id === candidateId);
      const targetResume = targetCandidate?.resumes.find((r) => r.id === resumeId);

      const newActivity: CandidateActivityEvent = {
        id: `act-${Date.now()}`,
        candidateId,
        timestamp: nowIso,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        actionType: 'Resume Removed',
        description: `Removed resume document: ${targetResume?.fileName || 'Document'}`,
      };

      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          return {
            ...c,
            resumes: c.resumes.filter((r) => r.id !== resumeId),
            activityLog: [newActivity, ...c.activityLog],
            updatedAt: nowIso,
          };
        })
      );

      return { success: true };
    },
    [candidates, isAuthorizedForResumes, currentActor]
  );

  const addInterview = useCallback(
    (
      candidateId: string,
      interviewData: Omit<CandidateInterviewRecord, 'id' | 'candidateId'>
    ) => {
      if (!isAuthorizedForResumes) {
        return { success: false, error: 'Restricted Action: Unauthorized.' };
      }

      const nowIso = new Date().toISOString();
      const newInterview: CandidateInterviewRecord = {
        id: `int-${Date.now()}`,
        candidateId,
        ...interviewData,
      };

      const newActivity: CandidateActivityEvent = {
        id: `act-${Date.now()}`,
        candidateId,
        timestamp: nowIso,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        actionType: 'Interview Scheduled',
        description: `Scheduled "${interviewData.roundTitle}" with ${interviewData.interviewerName}.`,
      };

      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          // Automatically move to Interview stage if still in New/Screening/Shortlisted
          const shouldAdvanceStage =
            c.stage === 'New' || c.stage === 'Screening' || c.stage === 'Shortlisted';
          return {
            ...c,
            stage: shouldAdvanceStage ? 'Interview' : c.stage,
            interviews: [...c.interviews, newInterview],
            activityLog: [newActivity, ...c.activityLog],
            updatedAt: nowIso,
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForResumes, currentActor]
  );

  const updateInterview = useCallback(
    (
      candidateId: string,
      interviewId: string,
      updates: Partial<CandidateInterviewRecord>
    ) => {
      if (!isAuthorizedForResumes) {
        return { success: false, error: 'Restricted Action: Unauthorized.' };
      }

      const nowIso = new Date().toISOString();
      const newActivity: CandidateActivityEvent = {
        id: `act-${Date.now()}`,
        candidateId,
        timestamp: nowIso,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        actionType: 'Interview Updated',
        description: `Updated interview status/feedback.`,
      };

      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          return {
            ...c,
            interviews: c.interviews.map((intv) =>
              intv.id === interviewId ? { ...intv, ...updates } : intv
            ),
            activityLog: [newActivity, ...c.activityLog],
            updatedAt: nowIso,
          };
        })
      );

      return { success: true };
    },
    [isAuthorizedForResumes, currentActor]
  );

  const archiveCandidate = useCallback(
    (candidateId: string, reason?: string) => {
      return changeCandidateStage(candidateId, 'Archived', reason || 'Archived by recruiter.');
    },
    [changeCandidateStage]
  );

  const value = useMemo(
    () => ({
      candidates,
      isAuthorizedForResumes,
      createCandidate,
      updateCandidate,
      changeCandidateStage,
      addCandidateNote,
      addResumeMetadata,
      removeResumeMetadata,
      addInterview,
      updateInterview,
      archiveCandidate,
      getCandidateById,
    }),
    [
      candidates,
      isAuthorizedForResumes,
      createCandidate,
      updateCandidate,
      changeCandidateStage,
      addCandidateNote,
      addResumeMetadata,
      removeResumeMetadata,
      addInterview,
      updateInterview,
      archiveCandidate,
      getCandidateById,
    ]
  );

  return <CandidateContext.Provider value={value}>{children}</CandidateContext.Provider>;
}

export function useCandidate(): CandidateContextType {
  const context = useContext(CandidateContext);
  if (!context) {
    throw new Error('useCandidate must be used within a CandidateProvider');
  }
  return context;
}

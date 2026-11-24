/**
 * Dream Byte Solutions — CRM Resume Database & Candidate Sourcing Types
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

export type RecruitmentStage =
  | 'New'
  | 'Screening'
  | 'Shortlisted'
  | 'Interview'
  | 'Offered'
  | 'Hired'
  | 'Rejected'
  | 'Archived';

export const RECRUITMENT_STAGES: readonly RecruitmentStage[] = [
  'New',
  'Screening',
  'Shortlisted',
  'Interview',
  'Offered',
  'Hired',
  'Rejected',
  'Archived',
] as const;

export type CandidateSource =
  | 'Company Website'
  | 'LinkedIn'
  | 'Naukri'
  | 'Indeed'
  | 'Employee Referral'
  | 'Recruitment Agency'
  | 'Direct Application'
  | 'Email'
  | 'Job Fair'
  | 'Other';

export const CANDIDATE_SOURCES: readonly CandidateSource[] = [
  'Company Website',
  'LinkedIn',
  'Naukri',
  'Indeed',
  'Employee Referral',
  'Recruitment Agency',
  'Direct Application',
  'Email',
  'Job Fair',
  'Other',
] as const;

export type InterviewType =
  | 'HR Screening'
  | 'Technical Round 1'
  | 'Technical Round 2'
  | 'Managerial Round'
  | 'Final Discussion';

export const INTERVIEW_TYPES: readonly InterviewType[] = [
  'HR Screening',
  'Technical Round 1',
  'Technical Round 2',
  'Managerial Round',
  'Final Discussion',
] as const;

export type InterviewStatus =
  | 'Scheduled'
  | 'Completed'
  | 'Rescheduled'
  | 'Cancelled';

export const INTERVIEW_STATUSES: readonly InterviewStatus[] = [
  'Scheduled',
  'Completed',
  'Rescheduled',
  'Cancelled',
] as const;

export type InterviewOutcome =
  | 'Pending'
  | 'Recommended'
  | 'Strong Hire'
  | 'Passed'
  | 'Not Recommended'
  | 'On Hold';

export const INTERVIEW_OUTCOMES: readonly InterviewOutcome[] = [
  'Pending',
  'Recommended',
  'Strong Hire',
  'Passed',
  'Not Recommended',
  'On Hold',
] as const;

export type NoticePeriodRange =
  | 'Immediate'
  | '15 Days'
  | '30 Days'
  | '60 Days'
  | '90 Days';

export const NOTICE_PERIODS: readonly NoticePeriodRange[] = [
  'Immediate',
  '15 Days',
  '30 Days',
  '60 Days',
  '90 Days',
] as const;

export interface CandidateInterviewRecord {
  id: string;
  candidateId: string;
  roundTitle: string;
  interviewType: InterviewType;
  scheduledAt: string; // ISO format string
  durationMinutes: number;
  interviewerEmployeeId: string;
  interviewerName: string;
  meetingLinkOrLocation: string;
  status: InterviewStatus;
  outcome: InterviewOutcome;
  feedbackNotes?: string;
  rating?: number; // 1 to 5 scale
  conductedAt?: string;
}

export interface CandidateNote {
  id: string;
  candidateId: string;
  authorEmployeeId: string;
  authorName: string;
  authorRole: string;
  content: string;
  isConfidentialRecruiterNote: boolean;
  createdAt: string;
}

export interface CandidateActivityEvent {
  id: string;
  candidateId: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  actionType:
    | 'Stage Changed'
    | 'Candidate Created'
    | 'Interview Scheduled'
    | 'Interview Updated'
    | 'Note Added'
    | 'Resume Uploaded'
    | 'Resume Removed'
    | 'Details Updated';
  description: string;
}

export interface CandidateResumeMetadata {
  id: string;
  fileName: string;
  fileSizeFormatted: string;
  fileSizeBytes: number;
  fileType: string;
  uploadedAt: string;
  uploadedByEmployeeId: string;
  uploadedByName: string;
  localPreviewUrl?: string;
  previewTextSnippet?: string;
  isPrimary: boolean;
}

export interface CandidateRecord {
  id: string;
  candidateCode: string; // e.g. "CAN-2024-001"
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
  noticePeriod: NoticePeriodRange;
  stage: RecruitmentStage;
  source: CandidateSource;
  assignedRecruiterEmployeeId: string;
  assignedRecruiterName: string;
  referrerName?: string;
  resumes: CandidateResumeMetadata[];
  interviews: CandidateInterviewRecord[];
  notes: CandidateNote[];
  activityLog: CandidateActivityEvent[];
  rejectionReason?: string;
  offerDetails?: {
    ctcINR: number;
    joiningDate: string;
    designation: string;
    accepted?: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CandidateKpiSummary {
  totalCandidates: number;
  newCandidates: number;
  screeningCandidates: number;
  shortlistedCandidates: number;
  interviewCandidates: number;
  offeredCandidates: number;
  hiredCandidates: number;
  archivedCandidates: number;
  potentialDuplicatesCount: number;
}

export interface CandidateFilterState {
  searchQuery: string;
  skills: string[];
  skillsMatchMode: 'ALL' | 'ANY';
  stage: RecruitmentStage | 'All';
  source: CandidateSource | 'All';
  minExperience: number | '';
  maxExperience: number | '';
  location: string | 'All';
  recruiterId: string | 'All';
  sortBy: 'updatedAt' | 'createdAt' | 'experience' | 'name';
  sortDirection: 'asc' | 'desc';
}

export interface CandidateDuplicateMatch {
  candidate: CandidateRecord;
  reasons: ('email' | 'phone' | 'name')[];
  matchScore: number;
}

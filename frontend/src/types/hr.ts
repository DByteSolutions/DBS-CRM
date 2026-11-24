/**
 * Dream Byte Solutions — CRM Employee HR Records & Confidential Documents Types
 * Phase 2 — Step 2.13 Employee HR Records & Confidential Documents Frontend UI
 */

export type EmploymentStatus =
  | 'Active'
  | 'Probation'
  | 'Notice Period'
  | 'Inactive'
  | 'Exited';

export const EMPLOYMENT_STATUSES: readonly EmploymentStatus[] = [
  'Active',
  'Probation',
  'Notice Period',
  'Inactive',
  'Exited',
] as const;

export type WorkArrangement = 'In Office' | 'Remote' | 'Hybrid';

export const WORK_ARRANGEMENTS: readonly WorkArrangement[] = [
  'In Office',
  'Remote',
  'Hybrid',
] as const;

export type LeaveStatus = 'No Recorded Leave' | 'On Approved Leave';

export const LEAVE_STATUSES: readonly LeaveStatus[] = [
  'No Recorded Leave',
  'On Approved Leave',
] as const;

export type EmploymentType =
  | 'Full-time Permanent'
  | 'Full-time Contract'
  | 'Part-time'
  | 'Internship';

export const EMPLOYMENT_TYPES: readonly EmploymentType[] = [
  'Full-time Permanent',
  'Full-time Contract',
  'Part-time',
  'Internship',
] as const;

export type HRDocumentCategory =
  | 'Offer Letter'
  | 'Appointment Letter'
  | 'Employment Agreement'
  | 'Non-Disclosure Agreement'
  | 'Identity Verification Record'
  | 'Address Verification Record'
  | 'Education Verification Record'
  | 'Experience Certificate'
  | 'Relieving Letter'
  | 'Policy Acknowledgement'
  | 'Other HR Documents';

export const HR_DOCUMENT_CATEGORIES: readonly HRDocumentCategory[] = [
  'Offer Letter',
  'Appointment Letter',
  'Employment Agreement',
  'Non-Disclosure Agreement',
  'Identity Verification Record',
  'Address Verification Record',
  'Education Verification Record',
  'Experience Certificate',
  'Relieving Letter',
  'Policy Acknowledgement',
  'Other HR Documents',
] as const;

export type HRDocumentStatus =
  | 'Not Provided'
  | 'Pending Review'
  | 'Verified'
  | 'Rejected'
  | 'Expired';

export const HR_DOCUMENT_STATUSES: readonly HRDocumentStatus[] = [
  'Not Provided',
  'Pending Review',
  'Verified',
  'Rejected',
  'Expired',
] as const;

export interface HRReviewEvent {
  id: string;
  action: 'Verified' | 'Rejected' | 'Requested Correction' | 'Status Changed';
  previousStatus: HRDocumentStatus;
  newStatus: HRDocumentStatus;
  reviewedBy: string;
  timestamp: string; // Formatted IST
  notes?: string;
}

export interface HRDocumentRecord {
  id: string;
  employeeId: string; // Reference to canonical Employee ID
  employeeName: string;
  category: HRDocumentCategory;
  title: string;
  description?: string;
  verificationStatus: HRDocumentStatus;
  confidentialityLevel: 'Confidential' | 'Strictly Restricted';
  uploadedAt: string; // ISO date YYYY-MM-DD
  expiryDate?: string; // Optional ISO date YYYY-MM-DD
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  hasAttachmentPreview: boolean;
  fileType?: string;
  fileSize?: string;
  reviewHistory: HRReviewEvent[];
}

export interface CompensationRevision {
  id: string;
  effectiveDate: string; // YYYY-MM-DD
  monthlyGrossINR: number;
  annualCtcINR: number;
  revisedBy: string;
  notes?: string;
}

export interface HRConfidentialNote {
  id: string;
  employeeId: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string; // Formatted IST
}

export interface HRActivityEvent {
  id: string;
  employeeId: string;
  actorName: string;
  action: string;
  timestamp: string; // Formatted IST
  details?: string;
}

export interface EmployeeHRRecord {
  id: string; // e.g. "hr-emp-aditya"
  employeeId: string; // References canonical Employee ID (e.g. "emp-aditya")
  employmentStatus: EmploymentStatus;
  workArrangement: WorkArrangement;
  leaveStatus: LeaveStatus;
  employmentType: EmploymentType;
  dateOfJoining: string; // YYYY-MM-DD
  probationEndDate?: string; // YYYY-MM-DD
  noticePeriodDays: number;
  workLocation: string;
  currentCompensation: {
    monthlyGrossINR: number;
    annualCtcINR: number;
    effectiveDate: string;
  };
  compensationHistory: CompensationRevision[];
  confidentialNotes: HRConfidentialNote[];
  activities: HRActivityEvent[];
  updatedAt: string;
}

export interface HRKpiSummary {
  totalRecords: number;
  activeEmployees: number;
  inProbation: number;
  inNoticePeriod: number;
  pendingDocumentReviews: number;
  documentsExpiringSoon: number;
}

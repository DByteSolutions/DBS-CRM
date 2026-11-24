/**
 * Dream Byte Solutions — CRM Data Collection Types
 * Phase 2 — Step 2.3 Complete Data Collection Frontend UI
 */

import { LeadEmployee } from './leads';

export type ProspectStatus =
  | 'Collected'
  | 'Under Review'
  | 'Verified'
  | 'Converted to Lead'
  | 'Potential Duplicate'
  | 'Rejected'
  | 'Archived';

export const PROSPECT_STATUSES: readonly ProspectStatus[] = [
  'Collected',
  'Under Review',
  'Verified',
  'Converted to Lead',
  'Potential Duplicate',
  'Rejected',
  'Archived',
] as const;

export type ProspectIndustry =
  | 'Fintech & Banking'
  | 'Healthcare & Diagnostics'
  | 'Logistics & Supply Chain'
  | 'E-Commerce & Retail'
  | 'SaaS & Enterprise Tech'
  | 'Manufacturing & Industrial'
  | 'Hospitality & Real Estate'
  | 'Education & EdTech'
  | 'Other';

export const PROSPECT_INDUSTRIES: readonly ProspectIndustry[] = [
  'Fintech & Banking',
  'Healthcare & Diagnostics',
  'Logistics & Supply Chain',
  'E-Commerce & Retail',
  'SaaS & Enterprise Tech',
  'Manufacturing & Industrial',
  'Hospitality & Real Estate',
  'Education & EdTech',
  'Other',
] as const;

export interface ProspectContactPerson {
  name?: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  designation?: string;
}

export interface ProspectVerificationInfo {
  verifiedBy: string; // Employee name
  verifiedByRole: string;
  verifiedAt: string; // Formatted IST
  notes?: string;
  decision: 'Verified' | 'Rejected' | 'Correction Requested';
}

export interface ProspectActivity {
  id: string;
  prospectId: string;
  activityType: 'Harvested' | 'Verification Updated' | 'Converted' | 'Note Added' | 'Assigned' | 'Imported';
  summary: string;
  detailedNotes?: string;
  author: LeadEmployee;
  timestamp: string; // Formatted IST
}

export interface DuplicateMatchInfo {
  matchedWithId: string;
  matchedWithCode: string;
  matchedEntity: 'Prospect' | 'Lead' | 'Client';
  matchedName: string;
  matchedField: 'email' | 'phone' | 'website';
  matchedValue: string;
  reason: string;
  severity: 'high' | 'warning';
}

export interface Prospect {
  id: string;
  prospectCode: string; // e.g. "PRSP-2026-0201"
  companyName: string;
  contactPerson: ProspectContactPerson;
  website?: string;
  industry: ProspectIndustry;
  location?: string;
  source: string;
  serviceRequirement?: string;
  estimatedBudgetRupees?: number;
  verificationStatus: ProspectStatus;
  verificationInfo?: ProspectVerificationInfo;
  assignedTo: LeadEmployee;
  collectedBy: LeadEmployee;
  collectionDate: string; // Formatted IST
  isAddedToday: boolean;
  researchNotes?: string;
  activities: ProspectActivity[];
  convertedLeadId?: string;
  convertedLeadCode?: string;
  convertedAt?: string;
  potentialDuplicates?: DuplicateMatchInfo[];
}

export interface ProspectFilterState {
  searchQuery: string;
  verificationStatus: ProspectStatus | 'All';
  industry: ProspectIndustry | 'All';
  source: string | 'All';
  assignedEmployeeId: string | 'All';
  isAddedTodayOnly: boolean;
  conversionFilter: 'All' | 'Converted' | 'Unconverted';
}

export interface ProspectKpiMetrics {
  totalProspects: number;
  pendingReview: number;
  verifiedProspects: number;
  convertedLeads: number;
  duplicateReviewCount: number;
  prospectsAddedToday: number;
}

export interface EmployeeCollectionSummary {
  employee: LeadEmployee;
  totalCollected: number;
  collectedToday: number;
  pendingReview: number;
  verifiedCount: number;
  convertedCount: number;
  correctionsRequired: number;
  latestActivityTime?: string;
}

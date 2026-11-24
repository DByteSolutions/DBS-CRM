/**
 * Dream Byte Solutions — CRM Sales Pipeline & Dealing Timeline Types
 * Phase 2 — Step 2.5 Sales Pipeline & Dealing Timeline Frontend UI
 */

export type DealStage =
  | 'Qualification'
  | 'Discovery'
  | 'Proposal'
  | 'Negotiation'
  | 'Won'
  | 'Lost';

export const DEAL_STAGES: readonly DealStage[] = [
  'Qualification',
  'Discovery',
  'Proposal',
  'Negotiation',
  'Won',
  'Lost',
] as const;

export const ACTIVE_DEAL_STAGES: readonly DealStage[] = [
  'Qualification',
  'Discovery',
  'Proposal',
  'Negotiation',
] as const;

export const DEFAULT_STAGE_PROBABILITIES: Record<DealStage, number> = {
  Qualification: 20,
  Discovery: 35,
  Proposal: 60,
  Negotiation: 80,
  Won: 100,
  Lost: 0,
};

export type DealPriority = 'Urgent' | 'High' | 'Medium' | 'Low';

export const DEAL_PRIORITIES: readonly DealPriority[] = [
  'Urgent',
  'High',
  'Medium',
  'Low',
] as const;

export type DealActivityType =
  | 'Phone Call'
  | 'WhatsApp'
  | 'Email'
  | 'Meeting'
  | 'Proposal Discussion'
  | 'Negotiation'
  | 'Stage Change'
  | 'Value Update'
  | 'Client Conversion'
  | 'Other';

export const DEAL_ACTIVITY_TYPES: readonly DealActivityType[] = [
  'Phone Call',
  'WhatsApp',
  'Email',
  'Meeting',
  'Proposal Discussion',
  'Negotiation',
  'Stage Change',
  'Value Update',
  'Client Conversion',
  'Other',
] as const;

export type DealDiscussionOutcome =
  | 'Positive'
  | 'Needs Follow-up'
  | 'Awaiting Response'
  | 'Negotiation Ongoing'
  | 'Not Interested'
  | 'Won'
  | 'Lost'
  | 'Other';

export const DEAL_DISCUSSION_OUTCOMES: readonly DealDiscussionOutcome[] = [
  'Positive',
  'Needs Follow-up',
  'Awaiting Response',
  'Negotiation Ongoing',
  'Not Interested',
  'Won',
  'Lost',
  'Other',
] as const;

export interface DealTimelineEntry {
  id: string;
  actor: string;
  actorRole: string;
  action: string;
  activityType: DealActivityType;
  discussionOutcome?: DealDiscussionOutcome;
  discussionNotes: string;
  previousStage?: DealStage;
  newStage?: DealStage;
  previousValueRupees?: number;
  newValueRupees?: number;
  nextFollowUpDate?: string;
  timestamp: string; // IST display format
}

export interface DealSalesOwner {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface DealContactPerson {
  fullName: string;
  email?: string;
  phone?: string;
  designation?: string;
}

export interface Deal {
  id: string;
  dealCode: string;
  title: string;
  companyName: string;
  leadId: string;
  leadCode?: string;
  clientId?: string;
  clientCode?: string;
  serviceCategory: string;
  description?: string;
  dealValueRupees: number;
  stage: DealStage;
  probabilityPercent: number;
  priority: DealPriority;
  salesOwner: DealSalesOwner;
  contactPerson: DealContactPerson;
  expectedClosingDate: string;
  actualCloseDate?: string;
  lostReason?: string;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
  timeline: DealTimelineEntry[];
  createdAt: string;
  lastActivity: string;
}

export interface DealKpiMetrics {
  totalDeals: number;
  activeDeals: number;
  totalActivePipelineValueRupees: number;
  dealsInNegotiation: number;
  wonDeals: number;
  lostDeals: number;
  wonDealValueRupees: number;
  expectedClosingValueRupees: number;
  overdueFollowUps: number;
  winRatePercent: number;
}

export interface DealFilterState {
  searchQuery: string;
  stage: DealStage | 'All' | 'Active';
  salesOwnerId: string | 'All';
  priority: DealPriority | 'All';
  serviceCategory: string | 'All';
  followUpStatus: 'All' | 'Overdue' | 'Upcoming' | 'None';
  minAmountRupees?: number;
  maxAmountRupees?: number;
}

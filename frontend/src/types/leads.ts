/**
 * Dream Byte Solutions — CRM Lead Management Types
 * Phase 2 — Step 2.2 Complete Lead Management Frontend UI
 */

export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Interested'
  | 'Follow-up'
  | 'Negotiation'
  | 'Won'
  | 'Lost';

export const LEAD_STATUSES: readonly LeadStatus[] = [
  'New',
  'Contacted',
  'Interested',
  'Follow-up',
  'Negotiation',
  'Won',
  'Lost',
] as const;

export type LeadPriority = 'Urgent' | 'High' | 'Medium' | 'Low';

export const LEAD_PRIORITIES: readonly LeadPriority[] = [
  'Urgent',
  'High',
  'Medium',
  'Low',
] as const;

export type ContactActivityType =
  | 'Phone Call'
  | 'WhatsApp'
  | 'Email'
  | 'Meeting'
  | 'Other';

export const CONTACT_ACTIVITY_TYPES: readonly ContactActivityType[] = [
  'Phone Call',
  'WhatsApp',
  'Email',
  'Meeting',
  'Other',
] as const;

export type ContactOutcome =
  | 'Connected'
  | 'No Answer'
  | 'Interested'
  | 'Not Interested'
  | 'Call Back Requested'
  | 'Follow-up Required';

export const CONTACT_OUTCOMES: readonly ContactOutcome[] = [
  'Connected',
  'No Answer',
  'Interested',
  'Not Interested',
  'Call Back Requested',
  'Follow-up Required',
] as const;

export type FollowUpStatus = 'Due Today' | 'Upcoming' | 'Overdue' | 'Completed';

export interface LeadContactPerson {
  name: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  designation?: string;
}

export interface LeadEmployee {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  activityType: ContactActivityType | 'Status Change' | 'Lead Created' | 'Lead Reassigned' | 'Note';
  outcome?: ContactOutcome;
  summary: string;
  detailedNotes?: string;
  author: LeadEmployee;
  timestamp: string; // Formatted IST (e.g. "23 Nov 2026, 11:30 AM IST")
  previousStatus?: LeadStatus;
  newStatus?: LeadStatus;
  scheduledFollowUpDate?: string;
}

export interface LeadFollowUp {
  id: string;
  leadId: string;
  title: string;
  dueDate: string; // ISO date string or formatted (e.g. "2026-11-23")
  time?: string;   // e.g. "2:30 PM"
  status: FollowUpStatus;
  assignedTo: LeadEmployee;
  notes?: string;
  completedAt?: string;
}

export interface Lead {
  id: string;
  leadCode: string; // e.g. "LEAD-2026-0101"
  companyName: string;
  contactPerson: LeadContactPerson;
  source: string; // e.g. "Website Inbound", "LinkedIn Campaign", "Client Referral", "Cold Outreach"
  status: LeadStatus;
  priority: LeadPriority;
  serviceRequirement: string;
  estimatedBudgetRupees?: number; // In Indian Rupees (₹)
  assignedTo: LeadEmployee;
  createdAt: string; // Formatted IST
  updatedAt: string; // Formatted IST
  lastActivityAt?: string; // Formatted IST
  hasUpdatedToday: boolean;
  nextFollowUpDate?: string; // Formatted or date string
  nextFollowUpStatus?: FollowUpStatus;
  notes?: string;
  activities: LeadActivity[];
  followUps: LeadFollowUp[];
  dealId?: string; // Step 2.5 readiness link
  dealTitle?: string;
}

export interface LeadFilterState {
  searchQuery: string;
  status: LeadStatus | 'All';
  priority: LeadPriority | 'All';
  assignedEmployeeId: string | 'All';
  source: string | 'All';
  followUpStatus: FollowUpStatus | 'All';
}

export interface LeadKpiMetrics {
  totalLeads: number;
  newLeads: number;
  followUpsDue: number;
  interestedLeads: number;
  wonLeads: number;
  overdueFollowUps: number;
}

export interface DailyEmployeeSummary {
  employee: LeadEmployee;
  totalAssigned: number;
  updatedToday: number;
  notUpdatedToday: number;
  pendingFollowUps: number;
  overdueFollowUps: number;
  latestActivityTime?: string;
}

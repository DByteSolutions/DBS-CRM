/**
 * Dream Byte Solutions — CRM Client Management Types
 * Phase 2 — Step 2.4 Complete Client Management Frontend UI
 */

export type ClientStatus =
  | 'Onboarding'
  | 'Active'
  | 'On Hold'
  | 'Inactive'
  | 'Archived';

export const CLIENT_STATUSES: readonly ClientStatus[] = [
  'Onboarding',
  'Active',
  'On Hold',
  'Inactive',
  'Archived',
] as const;

export type ClientServiceCategory =
  | 'Custom Web Platform'
  | 'Mobile App Development'
  | 'CRM Architecture & Implementation'
  | 'Cloud Infrastructure & DevOps'
  | 'Enterprise SaaS & API Integration'
  | 'AI & Automation Workflows'
  | 'UI/UX Design & Branding'
  | 'IT Consulting & Maintenance';

export const CLIENT_SERVICE_CATEGORIES: readonly ClientServiceCategory[] = [
  'Custom Web Platform',
  'Mobile App Development',
  'CRM Architecture & Implementation',
  'Cloud Infrastructure & DevOps',
  'Enterprise SaaS & API Integration',
  'AI & Automation Workflows',
  'UI/UX Design & Branding',
  'IT Consulting & Maintenance',
] as const;

export interface ClientContact {
  id: string;
  fullName: string;
  designation: string;
  email: string;
  phone: string;
  department?: string;
  isPrimary: boolean;
}

export interface ClientBillingAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface ClientAccountManager {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface ClientProjectSummary {
  id: string;
  projectCode: string;
  name: string;
  status: 'In Planning' | 'In Progress' | 'Under Review' | 'Completed' | 'On Hold';
  assignedTeamLead: string;
  startDate: string;
  deadline: string;
  progressPercent: number;
}

export interface ClientDealSummary {
  id: string;
  dealCode: string;
  title: string;
  status: 'Won' | 'Negotiation' | 'Proposal Sent' | 'Under Review';
  valueRupees: number;
  originatingLeadId?: string;
  closedDate?: string;
  timelineNote?: string;
}

export interface ClientQuotationSummary {
  id: string;
  quoteNumber: string;
  title: string;
  amountRupees: number;
  status: 'Approved' | 'Sent' | 'Draft' | 'Expired';
  date: string;
}

export interface ClientInvoiceSummary {
  id: string;
  invoiceNumber: string;
  amountRupees: number;
  dueDate: string;
  status: 'Paid' | 'Unpaid' | 'Overdue';
  issueDate: string;
}

export interface ClientFinancialSummary {
  totalInvoicedRupees: number;
  paidAmountRupees: number;
  outstandingAmountRupees: number;
  recentQuotations: ClientQuotationSummary[];
  recentInvoices: ClientInvoiceSummary[];
}

export interface ClientDocumentSummary {
  id: string;
  title: string;
  documentType:
    | 'Master Services Agreement (MSA)'
    | 'Non-Disclosure Agreement (NDA)'
    | 'Statement of Work (SOW)'
    | 'Quotation Signoff'
    | 'Project Handover';
  fileSize: string;
  status: 'Active' | 'Under Review' | 'Draft' | 'Expired';
  uploadedAt: string;
}

export interface ClientActivity {
  id: string;
  actor: string;
  actorRole: string;
  action: string;
  details?: string;
  channel?: 'Phone Call' | 'Meeting' | 'WhatsApp' | 'Email' | 'System Note';
  nextAction?: string;
  followUpDate?: string;
  timestamp: string; // IST display format
}

export interface Client {
  id: string;
  clientCode: string;
  companyName: string;
  domain?: string;
  website?: string;
  industry: string;
  serviceCategory: ClientServiceCategory | string;
  serviceRequirement: string;
  status: ClientStatus;
  needsAttention: boolean;
  attentionReason?: string;
  accountManager: ClientAccountManager;
  primaryContact: ClientContact;
  contacts: ClientContact[];
  billingAddress: ClientBillingAddress;
  taxIdOrGst?: string;
  originatingLeadId?: string;
  originatingLeadCode?: string;
  originatingDealId?: string;
  originatingDealCode?: string;
  projects: ClientProjectSummary[];
  deals: ClientDealSummary[];
  financials: ClientFinancialSummary;
  documents: ClientDocumentSummary[];
  activities: ClientActivity[];
  notes?: string;
  createdAt: string;
  lastActivity: string;
}

export interface ClientKpiMetrics {
  totalClients: number;
  activeClients: number;
  newClients: number;
  onboardingClients: number;
  onHoldClients: number;
  needsAttentionClients: number;
}

export interface ClientFilterState {
  searchQuery: string;
  status: ClientStatus | 'All';
  serviceCategory: string | 'All';
  assignedManagerId: string | 'All';
  needsAttentionOnly: boolean;
  projectStatus: string | 'All';
  createdPeriod: 'All' | '30days' | '90days' | 'thisYear';
}

export interface DuplicateClientMatch {
  matchedWithId: string;
  matchedWithCode: string;
  matchedEntity: 'Client' | 'Lead' | 'Prospect';
  matchedName: string;
  matchedField: 'email' | 'phone' | 'website' | 'companyName';
  matchedValue: string;
  reason: string;
  severity: 'high' | 'warning';
}

export type AccountType =
  | 'Customer'
  | 'Prospect'
  | 'Key Account'
  | 'Partner'
  | 'Vendor'
  | 'Others';

export type AccountHealth = 'Healthy' | 'At Risk' | 'Needs Attention';

export type RenewalStatus = 'Upcoming' | 'Due' | 'Renewed' | 'Overdue' | 'None';

export interface IClientAccount {
  _id: string;
  clientCode: string;
  companyName: string;
  accountType: AccountType;
  industry: string;
  website?: string;
  gstin?: string;
  location: string;
  status: ClientStatus;
  accountHealth: AccountHealth;
  healthScore?: number;
  accountOwnerName?: string;
  annualContractValueRupees?: number;
  renewalDate?: string;
  renewalStatus?: RenewalStatus;
  isKeyAccount?: boolean;
  contacts: Array<{
    fullName: string;
    designation?: string;
    email: string;
    phone: string;
    isPrimary: boolean;
  }>;
  tasks: Array<{
    taskId: string;
    title: string;
    dueDate?: string;
    priority: 'Urgent' | 'High' | 'Medium' | 'Low';
    status: 'Pending' | 'Completed';
    assignedToName?: string;
    completedAt?: string | null;
  }>;
  notes: Array<{
    noteId: string;
    authorName: string;
    text: string;
    createdAt: string;
  }>;
  documents: Array<{
    documentId: string;
    name: string;
    fileType: string;
    sizeBytes: number;
    uploadedAt: string;
    uploadedByName: string;
    url?: string;
  }>;
  activities: Array<{
    activityId: string;
    type: string;
    title: string;
    description?: string;
    performedByName: string;
    timestamp: string;
  }>;
  requirementsSummary?: string;
  description?: string;
  billingAddress?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  lastActivityAt?: string;
  createdAt?: string;
  updatedAt?: string;
  linkedDeals?: any[];
  linkedProjects?: Array<{
    _id: string;
    projectCode?: string;
    title: string;
    status?: string;
    priority?: string;
    projectManagerName?: string;
    originatingDealId?: string;
  }>;
  linkedLeads?: any[];
}

export interface AccountKpiData {
  totalAccounts: { value: number; trend: string; trendPositive: boolean };
  activeAccounts: { value: number; trend: string; trendPositive: boolean };
  onboarding: { value: number; trend: string; trendPositive: boolean };
  onHold: { value: number; trend: string; trendPositive: boolean };
  renewalsDue: { value: number; trend: string; trendPositive: boolean };
}


/**
 * Dream Byte Solutions — Centralized Permission & Module Registry
 * Phase 2 — Step 2.16A Roles & Permissions Management Frontend UI
 */

import {
  PermissionAction,
  DataAccessScope,
  SensitivePermission,
  CRMRole,
} from '@/types/permissions';

export interface ModuleRegistryItem {
  id: string;
  name: string;
  category: 'Core Operations' | 'Sales & Commercial' | 'Delivery & Projects' | 'People & Administration';
  description: string;
  supportedActions: PermissionAction[];
  defaultScope: DataAccessScope;
  isHighSecurity: boolean;
}

export const CRM_MODULE_REGISTRY: readonly ModuleRegistryItem[] = [
  // Core Operations
  {
    id: 'dashboard',
    name: 'Executive Dashboard',
    category: 'Core Operations',
    description: 'High-level business overview, team activity feeds, and quick navigation widgets.',
    supportedActions: ['view', 'export'],
    defaultScope: 'all',
    isHighSecurity: false,
  },
  {
    id: 'calendar',
    name: 'Calendar & Scheduling',
    category: 'Core Operations',
    description: 'Meeting scheduling, follow-up deadlines, and milestone calendars.',
    supportedActions: ['view', 'create', 'edit', 'delete'],
    defaultScope: 'team',
    isHighSecurity: false,
  },
  {
    id: 'tasks',
    name: 'Tasks & Follow-ups',
    category: 'Core Operations',
    description: 'Personal, delegated, and squad action items with subtasks and priority queues.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'assign'],
    defaultScope: 'assigned',
    isHighSecurity: false,
  },
  {
    id: 'chat',
    name: 'Internal Chat',
    category: 'Core Operations',
    description: 'Direct 1-on-1 and team communication channels. (Subject to membership privacy).',
    supportedActions: ['view', 'create', 'edit', 'delete'],
    defaultScope: 'own',
    isHighSecurity: true, // Non-negotiable membership-based privacy
  },

  // Sales & Commercial
  {
    id: 'data_collection',
    name: 'Data Collection & Prospects',
    category: 'Sales & Commercial',
    description: 'Inbound prospect intake, duplicate review, and initial verification.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
    defaultScope: 'team',
    isHighSecurity: false,
  },
  {
    id: 'leads',
    name: 'Lead Management',
    category: 'Sales & Commercial',
    description: 'Sales qualification, ownership assignment, and daily follow-up tracking.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'assign', 'export'],
    defaultScope: 'team',
    isHighSecurity: false,
  },
  {
    id: 'daily_updates',
    name: 'Daily Team Updates',
    category: 'Sales & Commercial',
    description: 'Daily operational progress logs, blockers, and call activity records.',
    supportedActions: ['view', 'create', 'edit', 'delete'],
    defaultScope: 'team',
    isHighSecurity: false,
  },
  {
    id: 'deals',
    name: 'Sales Pipeline & Deals',
    category: 'Sales & Commercial',
    description: 'Deal stages, Kanban view, proposal values, and Won/Lost governance.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
    defaultScope: 'team',
    isHighSecurity: false,
  },
  {
    id: 'clients',
    name: 'Client Accounts',
    category: 'Sales & Commercial',
    description: 'Retained corporate accounts, stakeholder contacts, and service requirements.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'export'],
    defaultScope: 'all',
    isHighSecurity: false,
  },
  {
    id: 'quotations',
    name: 'Commercial Quotations',
    category: 'Sales & Commercial',
    description: 'Line-item cost estimates, client proposals, GST splits, and approvals.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
    defaultScope: 'team',
    isHighSecurity: true,
  },

  // Delivery & Projects
  {
    id: 'projects',
    name: 'Project Management',
    category: 'Delivery & Projects',
    description: 'Project portfolios, engineering sprints, milestones, and deliverable health.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'assign', 'approve', 'export'],
    defaultScope: 'assigned',
    isHighSecurity: false,
  },
  {
    id: 'teams',
    name: 'Team Management',
    category: 'Delivery & Projects',
    description: 'Organizational hierarchy, squad rosters, and departmental workload summaries.',
    supportedActions: ['view', 'create', 'edit', 'assign', 'export'],
    defaultScope: 'all',
    isHighSecurity: false,
  },

  // People & Administration
  {
    id: 'reports',
    name: 'Reports & Analytics',
    category: 'People & Administration',
    description: 'Executive cross-module reporting, revenue analytics, and CSV exports.',
    supportedActions: ['view', 'export'],
    defaultScope: 'all',
    isHighSecurity: false,
  },
  {
    id: 'hr_records',
    name: 'Employee HR Records',
    category: 'People & Administration',
    description: 'Confidential employee dossiers, employment status, and compensation history.',
    supportedActions: ['view', 'create', 'edit', 'export', 'manage'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'hr_documents',
    name: 'Confidential HR Documents',
    category: 'People & Administration',
    description: 'Identity cards, bank passes, signed offer letters, and compliance agreements.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'approve', 'manage'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'resumes',
    name: 'Resume Database & Candidates',
    category: 'People & Administration',
    description: 'Candidate sourcing, interview pipeline, skills matching, and recruiter notes.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'attendance',
    name: 'Employee Attendance',
    category: 'People & Administration',
    description: 'Daily attendance marking, monthly registers, bulk updates, and corrections history.',
    supportedActions: ['view', 'create', 'edit', 'export', 'manage'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'invoices',
    name: 'Invoices & Billing',
    category: 'People & Administration',
    description: 'Official tax invoice generation, issuance, payment logging, and voiding.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'payments',
    name: 'Payment Ledger & Collections',
    category: 'People & Administration',
    description: 'Accounts receivable ledger, partial payment recording, and reversals.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'finance_overview',
    name: 'Executive Finance Overview',
    category: 'People & Administration',
    description: 'High-level financial KPIs, accounts receivable tracking, and audit logs.',
    supportedActions: ['view', 'export'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'super_admin',
    name: 'Super Admin Dashboard',
    category: 'People & Administration',
    description: 'Executive Attention Center, cross-module oversight, and health alerts.',
    supportedActions: ['view', 'manage'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'permissions',
    name: 'Roles & Permissions',
    category: 'People & Administration',
    description: 'Role-based access governance, permission matrices, and employee assignments.',
    supportedActions: ['view', 'create', 'edit', 'delete', 'assign', 'manage'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'audit_logs',
    name: 'Security Audit & Logs',
    category: 'People & Administration',
    description: 'System event audits, authentication history, and administrative access logs.',
    supportedActions: ['view', 'export'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
  {
    id: 'settings',
    name: 'System Settings',
    category: 'People & Administration',
    description: 'Company profiles, GST presets, and platform configuration.',
    supportedActions: ['view', 'edit', 'manage'],
    defaultScope: 'all',
    isHighSecurity: true,
  },
];

export interface SensitivePermissionMeta {
  id: SensitivePermission;
  label: string;
  category: 'Finance' | 'HR' | 'Recruitment' | 'Administration';
  description: string;
  riskLevel: 'Critical' | 'High' | 'Medium';
}

export const SENSITIVE_PERMISSIONS_REGISTRY: readonly SensitivePermissionMeta[] = [
  // Finance
  {
    id: 'finance:view_summary',
    label: 'View Financial Summary',
    category: 'Finance',
    description: 'Inspect executive revenue figures, billed sums, and cash collection totals.',
    riskLevel: 'Medium',
  },
  {
    id: 'finance:create_quotation',
    label: 'Create Quotations',
    category: 'Finance',
    description: 'Draft commercial proposals and itemized quotes for prospective clients.',
    riskLevel: 'Medium',
  },
  {
    id: 'finance:approve_quotation',
    label: 'Approve Quotation',
    category: 'Finance',
    description: 'Officially authorize client proposals (segregated from quote creation).',
    riskLevel: 'High',
  },
  {
    id: 'finance:create_invoice',
    label: 'Draft Invoices',
    category: 'Finance',
    description: 'Generate commercial billing drafts from accepted quotes or direct orders.',
    riskLevel: 'Medium',
  },
  {
    id: 'finance:issue_invoice',
    label: 'Issue Tax Invoices',
    category: 'Finance',
    description: 'Officially issue tax-compliant billing invoices to corporate clients.',
    riskLevel: 'High',
  },
  {
    id: 'finance:record_payment',
    label: 'Record Client Payments',
    category: 'Finance',
    description: 'Log received client payments via RTGS/NEFT/UPI against issued invoices.',
    riskLevel: 'High',
  },
  {
    id: 'finance:reverse_payment',
    label: 'Reverse Recorded Payment',
    category: 'Finance',
    description: 'Cancel bounced or incorrectly recorded payment receipts (restores balance).',
    riskLevel: 'Critical',
  },
  {
    id: 'finance:void_invoice',
    label: 'Void Tax Invoice',
    category: 'Finance',
    description: 'Permanently void an issued tax invoice (requires prior payment reversal).',
    riskLevel: 'Critical',
  },
  {
    id: 'finance:export_records',
    label: 'Export Financial Records',
    category: 'Finance',
    description: 'Download CSV reports of accounts receivable, payments, and quotations.',
    riskLevel: 'High',
  },

  // HR
  {
    id: 'hr:view_record',
    label: 'View Employee HR Record',
    category: 'HR',
    description: 'Inspect employment status, department join dates, and onboarding data.',
    riskLevel: 'Medium',
  },
  {
    id: 'hr:edit_employment',
    label: 'Edit Employment Details',
    category: 'HR',
    description: 'Update employment status (Probation, Active, Notice Period, Exited).',
    riskLevel: 'High',
  },
  {
    id: 'hr:view_compensation',
    label: 'View Compensation & CTC',
    category: 'HR',
    description: 'Inspect confidential monthly gross salary and annual CTC packages.',
    riskLevel: 'Critical',
  },
  {
    id: 'hr:update_compensation',
    label: 'Update Salary & Compensation',
    category: 'HR',
    description: 'Modify salary terms, appraisal revisions, and annual CTC compensation.',
    riskLevel: 'Critical',
  },
  {
    id: 'hr:view_confidential_notes',
    label: 'View Confidential HR Notes',
    category: 'HR',
    description: 'Access sensitive internal HR memos, disciplinary logs, and exit notes.',
    riskLevel: 'High',
  },
  {
    id: 'hr:review_documents',
    label: 'Review Identity Documents',
    category: 'HR',
    description: 'Inspect uploaded government IDs, PAN cards, and educational proofs.',
    riskLevel: 'High',
  },
  {
    id: 'hr:manage_metadata',
    label: 'Manage HR Document Metadata',
    category: 'HR',
    description: 'Upload, verify, mark compliance status, or archive personnel files.',
    riskLevel: 'High',
  },

  // Recruitment
  {
    id: 'recruitment:view_candidates',
    label: 'View Candidate Records',
    category: 'Recruitment',
    description: 'Browse candidate profiles, resume summaries, and recruitment stages.',
    riskLevel: 'Medium',
  },
  {
    id: 'recruitment:add_candidate',
    label: 'Add & Sourcing Candidate',
    category: 'Recruitment',
    description: 'Add new candidates, parse resumes, and record sourcing channels.',
    riskLevel: 'Medium',
  },
  {
    id: 'recruitment:edit_candidate',
    label: 'Edit Candidate Profiles',
    category: 'Recruitment',
    description: 'Update candidate skills, current compensation, and contact details.',
    riskLevel: 'Medium',
  },
  {
    id: 'recruitment:manage_stages',
    label: 'Manage Hiring Stages',
    category: 'Recruitment',
    description: 'Move candidates between Screening, Interview, Offered, and Hired stages.',
    riskLevel: 'High',
  },
  {
    id: 'recruitment:view_restricted_notes',
    label: 'View Restricted Recruiter Notes',
    category: 'Recruitment',
    description: 'Access private evaluation notes, salary expectations, and cultural checks.',
    riskLevel: 'High',
  },
  {
    id: 'recruitment:export_metadata',
    label: 'Export Candidate Metadata',
    category: 'Recruitment',
    description: 'Export candidate sourcing spreadsheets and interview logs.',
    riskLevel: 'Medium',
  },

  // Administration
  {
    id: 'admin:view_dashboard',
    label: 'View Super Admin Dashboard',
    category: 'Administration',
    description: 'Access the executive Super Admin cockpit and system health metrics.',
    riskLevel: 'Critical',
  },
  {
    id: 'admin:manage_roles',
    label: 'Create & Edit Roles',
    category: 'Administration',
    description: 'Create new custom roles and configure module-by-module permission grants.',
    riskLevel: 'Critical',
  },
  {
    id: 'admin:assign_roles',
    label: 'Assign Employee Roles',
    category: 'Administration',
    description: 'Grant or revoke roles for individual staff members across the organization.',
    riskLevel: 'Critical',
  },
  {
    id: 'admin:view_history',
    label: 'View Permission Change History',
    category: 'Administration',
    description: 'Inspect the append-only audit log of all security and role alterations.',
    riskLevel: 'High',
  },
];

export const DATA_ACCESS_SCOPE_LABELS: Record<DataAccessScope, { label: string; description: string }> = {
  own: {
    label: 'Own Records',
    description: 'Records authored or created by the employee.',
  },
  assigned: {
    label: 'Assigned Records',
    description: 'Records explicitly assigned to the employee as owner or collaborator.',
  },
  team: {
    label: 'My Team / Squad',
    description: 'Records belonging to the employee’s immediate team or department.',
  },
  all: {
    label: 'All Authorized Records',
    description: 'Organization-wide business records within the authorized functional domain.',
  },
};

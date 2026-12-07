/**
 * Dream Byte Solutions — Canonical MongoDB Model & Collection Registry (48 Collections)
 * Phase 3 — Step 3.4
 */

export type CollectionDomain =
  | 'Identity & Access'
  | 'Settings & Attendance'
  | 'Sales & Operations'
  | 'Internal Chat'
  | 'Finance & Counters'
  | 'Documents, Recruitment & Analytics';

export type ConfidentialityLevel = 'PublicInternal' | 'Scoped' | 'RestrictedHR' | 'RestrictedFinance' | 'PrivateMemberOnly' | 'SecurityAudit';

export interface CollectionRegistryEntry {
  collectionName: string;
  modelName: string;
  domain: CollectionDomain;
  confidentiality: ConfidentialityLevel;
  purpose: string;
  primaryReferences: string[];
  implementedInStep34: boolean;
}

export const CANONICAL_COLLECTION_REGISTRY: readonly CollectionRegistryEntry[] = [
  // 1. Identity & Access (11)
  { collectionName: 'users', modelName: 'User', domain: 'Identity & Access', confidentiality: 'SecurityAudit', purpose: 'Login accounts, password hashes & MFA state', primaryReferences: [], implementedInStep34: true },
  { collectionName: 'employees', modelName: 'Employee', domain: 'Identity & Access', confidentiality: 'PublicInternal', purpose: 'Canonical employee directory & EMP-DBS codes', primaryReferences: ['users', 'employees'], implementedInStep34: true },
  { collectionName: 'hr_records', modelName: 'HRRecord', domain: 'Identity & Access', confidentiality: 'RestrictedHR', purpose: 'Employment lifecycle, probation & HR notes', primaryReferences: ['employees'], implementedInStep34: true },
  { collectionName: 'employee_confidential', modelName: 'EmployeeConfidential', domain: 'Identity & Access', confidentiality: 'RestrictedHR', purpose: 'Salary paise, encrypted PAN/Aadhaar/Bank', primaryReferences: ['employees'], implementedInStep34: true },
  { collectionName: 'roles', modelName: 'Role', domain: 'Identity & Access', confidentiality: 'SecurityAudit', purpose: '6 system roles + custom RBAC definitions', primaryReferences: [], implementedInStep34: true },
  { collectionName: 'employee_role_assignments', modelName: 'EmployeeRoleAssignment', domain: 'Identity & Access', confidentiality: 'SecurityAudit', purpose: 'Employee/account role bindings', primaryReferences: ['employees', 'roles', 'users'], implementedInStep34: true },
  { collectionName: 'teams', modelName: 'Team', domain: 'Identity & Access', confidentiality: 'PublicInternal', purpose: 'Departments & operational squads', primaryReferences: ['employees'], implementedInStep34: true },
  { collectionName: 'team_memberships', modelName: 'TeamMembership', domain: 'Identity & Access', confidentiality: 'PublicInternal', purpose: 'Team member rosters & squad roles', primaryReferences: ['teams', 'employees'], implementedInStep34: true },
  { collectionName: 'sessions', modelName: 'Session', domain: 'Identity & Access', confidentiality: 'SecurityAudit', purpose: 'SHA-256 hashed server session tokens', primaryReferences: ['users'], implementedInStep34: true },
  { collectionName: 'audit_logs', modelName: 'AuditLog', domain: 'Identity & Access', confidentiality: 'SecurityAudit', purpose: 'Immutable append-only security audit trail', primaryReferences: ['users', 'employees'], implementedInStep34: true },
  { collectionName: 'access_requests', modelName: 'AccessRequest', domain: 'Identity & Access', confidentiality: 'SecurityAudit', purpose: 'Employee role/module access change requests & approvals', primaryReferences: ['employees', 'users', 'roles'], implementedInStep34: false },

  // 2. Settings & Attendance (6)
  { collectionName: 'system_settings', modelName: 'SystemSettings', domain: 'Settings & Attendance', confidentiality: 'Scoped', purpose: 'Versioned company profile, INR, 6-day Mon-Sat schedule & defaults', primaryReferences: ['users'], implementedInStep34: true },
  { collectionName: 'workday_templates', modelName: 'WorkdayTemplate', domain: 'Settings & Attendance', confidentiality: 'PublicInternal', purpose: 'Configurable weekly work schedules, hours & break rules', primaryReferences: ['employees'], implementedInStep34: false },
  { collectionName: 'holiday_calendars', modelName: 'HolidayCalendar', domain: 'Settings & Attendance', confidentiality: 'PublicInternal', purpose: 'Named holiday calendar groupings assigned to teams', primaryReferences: ['holidays', 'teams'], implementedInStep34: false },
  { collectionName: 'holidays', modelName: 'Holiday', domain: 'Settings & Attendance', confidentiality: 'PublicInternal', purpose: 'Organization holiday calendar', primaryReferences: [], implementedInStep34: true },
  { collectionName: 'attendance_records', modelName: 'AttendanceRecord', domain: 'Settings & Attendance', confidentiality: 'RestrictedHR', purpose: 'Daily attendance (employeeId + attendanceDate unique)', primaryReferences: ['employees', 'users'], implementedInStep34: true },
  { collectionName: 'attendance_corrections', modelName: 'AttendanceCorrection', domain: 'Settings & Attendance', confidentiality: 'RestrictedHR', purpose: 'Append-only attendance correction history', primaryReferences: ['attendance_records', 'employees', 'users'], implementedInStep34: true },

  // 3. Sales, Clients, Projects, Tasks & Calendar (18)
  { collectionName: 'prospects', modelName: 'Prospect', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Raw data-collection staging & deduplication', primaryReferences: ['employees', 'leads'], implementedInStep34: true },
  { collectionName: 'collection_forms', modelName: 'CollectionForm', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Public data-collection form definitions & field mappings', primaryReferences: ['employees', 'capture_sources'], implementedInStep34: false },
  { collectionName: 'capture_sources', modelName: 'CaptureSource', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Lead capture source registry (forms, ads, referrals, campaigns)', primaryReferences: ['employees', 'collection_forms'], implementedInStep34: false },
  { collectionName: 'data_import_jobs', modelName: 'ImportJob', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Bulk prospect import job tracking, field mapping & error logs', primaryReferences: ['employees'], implementedInStep34: false },
  { collectionName: 'lead_scoring_configs', modelName: 'LeadScoringConfig', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Versioned lead scoring activity weights & hot/warm thresholds', primaryReferences: ['leads', 'employees'], implementedInStep34: false },
  { collectionName: 'leads', modelName: 'Lead', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Qualified leads & outreach pipeline', primaryReferences: ['prospects', 'employees', 'teams'], implementedInStep34: true },
  { collectionName: 'lead_activities', modelName: 'LeadActivity', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Lead call/email/status timeline', primaryReferences: ['leads', 'employees'], implementedInStep34: true },
  { collectionName: 'daily_update_tracking', modelName: 'DailyUpdateTracking', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Daily sales rep update compliance tracking', primaryReferences: ['employees'], implementedInStep34: true },
  { collectionName: 'clients', modelName: 'Client', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Active & historical client accounts', primaryReferences: ['employees', 'deals'], implementedInStep34: true },
  { collectionName: 'deals', modelName: 'Deal', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Commercial opportunities & stage pipeline', primaryReferences: ['leads', 'clients', 'employees', 'teams'], implementedInStep34: true },
  { collectionName: 'deal_activities', modelName: 'DealActivity', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Dealing timeline entries', primaryReferences: ['deals', 'employees'], implementedInStep34: true },
  { collectionName: 'projects', modelName: 'Project', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Client delivery portfolios & budgets in paise', primaryReferences: ['clients', 'deals', 'employees'], implementedInStep34: true },
  { collectionName: 'project_members', modelName: 'ProjectMember', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Project squad allocations', primaryReferences: ['projects', 'employees'], implementedInStep34: true },
  { collectionName: 'project_milestones', modelName: 'ProjectMilestone', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Milestones & embedded deliverable checklists', primaryReferences: ['projects'], implementedInStep34: true },
  { collectionName: 'tasks', modelName: 'Task', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Action items & follow-ups', primaryReferences: ['employees'], implementedInStep34: true },
  { collectionName: 'task_comments', modelName: 'TaskComment', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Task discussion comments', primaryReferences: ['tasks', 'employees'], implementedInStep34: true },
  { collectionName: 'calendar_events', modelName: 'CalendarEvent', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'Meetings, calls & scheduled deadlines', primaryReferences: ['employees'], implementedInStep34: true },
  { collectionName: 'notifications', modelName: 'Notification', domain: 'Sales & Operations', confidentiality: 'Scoped', purpose: 'In-app user notifications (TTL-managed)', primaryReferences: ['employees'], implementedInStep34: true },

  // 4. Internal Chat (4)
  { collectionName: 'conversations', modelName: 'Conversation', domain: 'Internal Chat', confidentiality: 'PrivateMemberOnly', purpose: 'Direct, group, team & project chat channels', primaryReferences: ['employees', 'teams', 'projects'], implementedInStep34: true },
  { collectionName: 'conversation_members', modelName: 'ConversationMember', domain: 'Internal Chat', confidentiality: 'PrivateMemberOnly', purpose: 'Explicit channel membership (No admin bypass)', primaryReferences: ['conversations', 'employees'], implementedInStep34: true },
  { collectionName: 'messages', modelName: 'Message', domain: 'Internal Chat', confidentiality: 'PrivateMemberOnly', purpose: 'Persistent chat messages & attachment refs', primaryReferences: ['conversations', 'employees'], implementedInStep34: true },
  { collectionName: 'message_receipts', modelName: 'MessageReceipt', domain: 'Internal Chat', confidentiality: 'PrivateMemberOnly', purpose: 'Per-member message delivery/read receipts', primaryReferences: ['messages', 'conversations', 'employees'], implementedInStep34: true },

  // 5. Finance & Counters (4)
  { collectionName: 'quotations', modelName: 'Quotation', domain: 'Finance & Counters', confidentiality: 'RestrictedFinance', purpose: 'Commercial quotations with paise line items', primaryReferences: ['clients', 'deals', 'employees'], implementedInStep34: true },
  { collectionName: 'invoices', modelName: 'Invoice', domain: 'Finance & Counters', confidentiality: 'RestrictedFinance', purpose: 'Draft/Issued/Void invoices with paise totals', primaryReferences: ['clients', 'quotations', 'projects', 'employees'], implementedInStep34: true },
  { collectionName: 'payments', modelName: 'Payment', domain: 'Finance & Counters', confidentiality: 'RestrictedFinance', purpose: 'Recorded payments & reversals in paise', primaryReferences: ['invoices', 'clients', 'employees'], implementedInStep34: true },
  { collectionName: 'counters', modelName: 'Counter', domain: 'Finance & Counters', confidentiality: 'SecurityAudit', purpose: 'Atomic sequential business code allocator', primaryReferences: [], implementedInStep34: true },

  // 6. Documents, Recruitment & Analytics (5)
  { collectionName: 'employee_documents', modelName: 'EmployeeDocument', domain: 'Documents, Recruitment & Analytics', confidentiality: 'RestrictedHR', purpose: 'Private S3/MinIO HR document metadata', primaryReferences: ['employees', 'users'], implementedInStep34: true },
  { collectionName: 'candidates', modelName: 'Candidate', domain: 'Documents, Recruitment & Analytics', confidentiality: 'RestrictedHR', purpose: 'Applicant talent bank & recruitment stages', primaryReferences: ['employees'], implementedInStep34: true },
  { collectionName: 'candidate_documents', modelName: 'CandidateDocument', domain: 'Documents, Recruitment & Analytics', confidentiality: 'RestrictedHR', purpose: 'Private S3/MinIO resume metadata', primaryReferences: ['candidates'], implementedInStep34: true },
  { collectionName: 'recruitment_activities', modelName: 'RecruitmentActivity', domain: 'Documents, Recruitment & Analytics', confidentiality: 'RestrictedHR', purpose: 'Interviews, scorecards & stage history', primaryReferences: ['candidates', 'employees'], implementedInStep34: true },
  { collectionName: 'reporting_daily_snapshots', modelName: 'ReportingSnapshot', domain: 'Documents, Recruitment & Analytics', confidentiality: 'Scoped', purpose: 'Pre-aggregated daily executive KPIs', primaryReferences: [], implementedInStep34: true },
] as const;

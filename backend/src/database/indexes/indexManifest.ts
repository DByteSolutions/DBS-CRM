import { env } from '../../config/env.js';
import { ALL_CRM_MODELS } from '../../models/index.js';

export interface IndexManifestEntry {
  collection: string;
  indexName: string;
  keys: Record<string, 1 | -1>;
  unique: boolean;
  partialFilter?: string;
  querySupported: string;
  businessRule: string;
}

export const CRM_INDEX_MANIFEST: readonly IndexManifestEntry[] = [
  { collection: 'users', indexName: 'uniq_active_user_email', keys: { email: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Login & account lookup', businessRule: 'Active login emails must be unique' },
  { collection: 'employees', indexName: 'uniq_active_employee_code', keys: { employeeCode: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Employee code lookup', businessRule: 'Active EMP-DBS codes are unique' },
  { collection: 'employees', indexName: 'uniq_employee_legacy_mock_id', keys: { legacyMockId: 1 }, unique: true, partialFilter: 'legacyMockId exists string', querySupported: 'Deterministic seed & migration mapping', businessRule: 'Prevents duplicate canonical employees' },
  { collection: 'roles', indexName: 'uniq_role_code', keys: { code: 1 }, unique: true, querySupported: 'RBAC role resolution', businessRule: 'System and custom role codes cannot collide' },
  { collection: 'employee_role_assignments', indexName: 'uniq_active_employee_role_assignment', keys: { employeeId: 1, roleId: 1 }, unique: true, partialFilter: "status: 'Active'", querySupported: 'Effective role evaluation', businessRule: 'Prevents duplicate active role bindings' },
  { collection: 'sessions', indexName: 'uniq_session_token_hash', keys: { sessionTokenHash: 1 }, unique: true, querySupported: 'Auth cookie verification', businessRule: '256-bit token hash lookup' },
  { collection: 'sessions', indexName: 'ttl_session_expiry', keys: { expiresAt: 1 }, unique: false, querySupported: 'Automatic session cleanup', businessRule: 'Evicts expired session documents' },
  { collection: 'audit_logs', indexName: 'idx_audit_module_time', keys: { module: 1, createdAt: -1 }, unique: false, querySupported: 'Module audit history', businessRule: 'Chronological audit retrieval' },
  { collection: 'system_settings', indexName: 'uniq_settings_key_version', keys: { settingsKey: 1, version: 1 }, unique: true, querySupported: 'Active & versioned settings lookup', businessRule: 'Prevents duplicate singleton versions' },
  { collection: 'holidays', indexName: 'uniq_active_holiday_date', keys: { date: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Attendance working-day check', businessRule: 'No duplicate active holiday on same date' },
  { collection: 'attendance_records', indexName: 'uniq_attendance_employee_date', keys: { employeeId: 1, attendanceDate: 1 }, unique: true, querySupported: 'Daily attendance register & history', businessRule: 'One attendance record per employee per date' },
  { collection: 'prospects', indexName: 'uniq_active_prospect_code', keys: { prospectCode: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Prospect lookup & promotion', businessRule: 'Unique active prospect code' },
  { collection: 'leads', indexName: 'uniq_active_lead_code', keys: { leadCode: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Lead lookup', businessRule: 'Unique active lead code' },
  { collection: 'leads', indexName: 'idx_lead_owner_status', keys: { assignedTo: 1, status: 1 }, unique: false, querySupported: 'Rep lead queue filtering', businessRule: 'Fast ReBAC owner + status query' },
  { collection: 'clients', indexName: 'uniq_active_client_code', keys: { clientCode: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Client directory lookup', businessRule: 'Unique active client code' },
  { collection: 'deals', indexName: 'uniq_active_deal_code', keys: { dealCode: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Pipeline lookup', businessRule: 'Unique active deal code' },
  { collection: 'deals', indexName: 'idx_deal_owner_stage', keys: { ownerId: 1, stage: 1 }, unique: false, querySupported: 'Sales pipeline Kanban', businessRule: 'ReBAC owner + stage lookup' },
  { collection: 'projects', indexName: 'uniq_active_project_code', keys: { projectCode: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Project portfolio lookup', businessRule: 'Unique active project code' },
  { collection: 'tasks', indexName: 'idx_task_assignee_due_status', keys: { assignedTo: 1, dueDate: 1, status: 1 }, unique: false, querySupported: 'My Tasks & overdue alerts', businessRule: 'Fast assignee due-date queries' },
  { collection: 'calendar_events', indexName: 'idx_calendar_owner_start', keys: { ownerEmployeeId: 1, startAt: 1 }, unique: false, querySupported: 'Calendar month/week range', businessRule: 'Chronological schedule range scan' },
  { collection: 'conversation_members', indexName: 'uniq_conversation_member', keys: { conversationId: 1, employeeId: 1 }, unique: true, querySupported: 'Chat membership authorization', businessRule: 'Enforces 1 membership per user per channel' },
  { collection: 'messages', indexName: 'idx_message_conv_time', keys: { conversationId: 1, createdAt: -1 }, unique: false, querySupported: 'Paginated message history', businessRule: 'Fast reverse-chronological chat history' },
  { collection: 'candidates', indexName: 'uniq_active_candidate_code', keys: { candidateCode: 1 }, unique: true, partialFilter: 'isDeleted: false', querySupported: 'Candidate lookup', businessRule: 'Unique active candidate code' },
  { collection: 'invoices', indexName: 'uniq_invoice_number', keys: { invoiceNumber: 1 }, unique: true, querySupported: 'Invoice lookup & audit', businessRule: 'Permanent non-reuse of issued invoice numbers' },
  { collection: 'payments', indexName: 'uniq_payment_number', keys: { paymentNumber: 1 }, unique: true, querySupported: 'Payment code lookup', businessRule: 'Every payment has a unique PAY number' },
  { collection: 'payments', indexName: 'uniq_payment_idempotency_key', keys: { idempotencyKey: 1 }, unique: true, partialFilter: 'idempotencyKey exists string', querySupported: 'Payment request replay protection', businessRule: 'A payment idempotency key can create at most one payment' },
  { collection: 'payments', indexName: 'uniq_active_payment_reference', keys: { paymentReference: 1 }, unique: true, partialFilter: 'paymentReference exists string, isReversed: false', querySupported: 'Optional bank/UTR idempotency check', businessRule: 'Deduplicates active external payment references while allowing null/cash payments' },
  { collection: 'counters', indexName: 'uniq_counter_key', keys: { key: 1 }, unique: true, querySupported: 'Atomic sequence allocation', businessRule: 'Unique counter key per sequence' },
] as const;

/**
 * Controlled index initialization for development & test databases only.
 * Never runs destructive syncIndexes() in production.
 */
export async function ensureDevelopmentIndexes(): Promise<number> {
  if (env.NODE_ENV === 'production') {
    throw new Error('Automatic index creation is disabled in production; use reviewed migration scripts.');
  }

  for (const model of ALL_CRM_MODELS) {
    await model.createIndexes();
  }
  return ALL_CRM_MODELS.length;
}

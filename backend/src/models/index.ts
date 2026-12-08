export * from './identity/index.js';
export * from './access/index.js';
export * from './system/index.js';
export * from './hr/index.js';
export * from './crm/index.js';
export * from './projects/index.js';
export * from './communication/index.js';
export * from './recruitment/index.js';
export * from './finance/index.js';
export * from './analytics/index.js';
export * from './events/outbox.model.js';
export * from './payroll/index.js';

import { UserModel, EmployeeModel, TeamModel, TeamMembershipModel } from './identity/index.js';
import {
  RoleModel,
  EmployeeRoleAssignmentModel,
  SessionModel,
  AuditLogModel,
  AccessRequestModel,
} from './access/index.js';
import { SystemSettingsModel, HolidayModel, CounterModel, WorkdayTemplateModel, HolidayCalendarModel } from './system/index.js';
import {
  HRRecordModel,
  EmployeeConfidentialModel,
  EmployeeDocumentModel,
  AttendanceRecordModel,
  AttendanceCorrectionModel,
} from './hr/index.js';
import {
  SalaryStructureModel,
  PayrollPolicyModel,
  PayrollRunModel,
  EmployeePayrollEntryModel,
  PayrollAuditLogModel,
} from './payroll/index.js';
import {
  ProspectModel,
  CollectionFormModel,
  CaptureSourceModel,
  ImportJobModel,
  LeadModel,
  LeadActivityModel,
  DailyUpdateTrackingModel,
  ClientModel,
  DealModel,
  DealActivityModel,
  LeadScoringConfigModel,
} from './crm/index.js';
import {
  ProjectModel,
  ProjectMemberModel,
  ProjectMilestoneModel,
  TaskModel,
  TaskCommentModel,
  CalendarEventModel,
  NotificationModel,
} from './projects/index.js';
import {
  ConversationModel,
  ConversationMemberModel,
  MessageModel,
  MessageReceiptModel,
} from './communication/index.js';
import {
  CandidateModel,
  CandidateDocumentModel,
  RecruitmentActivityModel,
} from './recruitment/index.js';
import { QuotationModel, InvoiceModel, PaymentModel } from './finance/index.js';
import { ReportingSnapshotModel } from './analytics/index.js';

export const ALL_CRM_MODELS = [
  UserModel,
  EmployeeModel,
  TeamModel,
  TeamMembershipModel,
  RoleModel,
  EmployeeRoleAssignmentModel,
  SessionModel,
  AuditLogModel,
  AccessRequestModel,
  SystemSettingsModel,
  HolidayModel,
  CounterModel,
  WorkdayTemplateModel,
  HolidayCalendarModel,
  HRRecordModel,
  EmployeeConfidentialModel,
  EmployeeDocumentModel,
  AttendanceRecordModel,
  AttendanceCorrectionModel,
  ProspectModel,
  CollectionFormModel,
  CaptureSourceModel,
  ImportJobModel,
  LeadModel,
  LeadActivityModel,
  DailyUpdateTrackingModel,
  ClientModel,
  DealModel,
  DealActivityModel,
  LeadScoringConfigModel,
  ProjectModel,
  ProjectMemberModel,
  ProjectMilestoneModel,
  TaskModel,
  TaskCommentModel,
  CalendarEventModel,
  NotificationModel,
  ConversationModel,
  ConversationMemberModel,
  MessageModel,
  MessageReceiptModel,
  CandidateModel,
  CandidateDocumentModel,
  RecruitmentActivityModel,
  QuotationModel,
  InvoiceModel,
  PaymentModel,
  ReportingSnapshotModel,
  SalaryStructureModel,
  PayrollPolicyModel,
  PayrollRunModel,
  EmployeePayrollEntryModel,
  PayrollAuditLogModel,
] as const;

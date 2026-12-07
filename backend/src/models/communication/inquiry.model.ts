import mongoose, { Schema, Types } from 'mongoose';

export const INQUIRY_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'PENDING',
  'IN_PROGRESS',
  'WAITING_FOR_INFORMATION',
  'ON_HOLD',
  'RESOLVED',
  'CLOSED',
  'REOPENED',
  'CANCELLED',
  'REJECTED',
  'ARCHIVED',
] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_APPROVAL_STATUSES = [
  'NOT_REQUIRED',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CLARIFICATION_REQUIRED',
] as const;
export type InquiryApprovalStatus = (typeof INQUIRY_APPROVAL_STATUSES)[number];

export const INQUIRY_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type InquiryPriority = (typeof INQUIRY_PRIORITIES)[number];

export const INQUIRY_VISIBILITY_SCOPES = [
  'MANAGER_HR_ADMIN',
  'HR_ADMIN',
  'ADMIN_ONLY',
] as const;
export type InquiryVisibilityScope = (typeof INQUIRY_VISIBILITY_SCOPES)[number];

export const INQUIRY_CATEGORIES = [
  'General Inquiry',
  'Internal Permission',
  'IT & Software Access',
  'Laptop / Hardware Request',
  'Project Access',
  'Resource Allocation',
  'Administrative Inquiry',
  'Office Facilities',
  'Stationery / Procurement',
  'Finance Clarification',
  'HR Policy Inquiry',
  'Departmental Support',
  'System / Network Access',
  'Internal Service Request',
  'Other',
] as const;

export interface IInternalInquiry {
  inquiryNumber: string;
  title: string;
  category: string;
  description: string;
  requesterUserId: Types.ObjectId;
  requesterEmployeeId: Types.ObjectId;
  requesterName: string;
  requesterDesignation: string;
  requesterRole: string;
  department: string;
  projectId?: Types.ObjectId | null;
  projectName?: string;
  relatedEmployeeId?: Types.ObjectId | null;
  visibilityClassification:
    | 'Employee Inquiry'
    | 'Manager Inquiry'
    | 'HR Inquiry'
    | 'Admin Inquiry';
  visibilityScope: InquiryVisibilityScope;
  managerIds: Types.ObjectId[];
  allowedParticipantIds: Types.ObjectId[];
  assignedTeamId?: Types.ObjectId | null;
  assignedTeamName?: string;
  assignedUserId?: Types.ObjectId | null;
  assignedUserName?: string;
  priority: InquiryPriority;
  status: InquiryStatus;
  approvalRequired: boolean;
  approvalStatus: InquiryApprovalStatus;
  currentApprovalLevel: number;
  totalApprovalLevels: number;
  currentApproverEmployeeId?: Types.ObjectId | null;
  currentApproverName?: string;
  escalated: boolean;
  escalationLevel: number;
  escalatedBy?: Types.ObjectId | null;
  escalatedByName?: string;
  escalatedAt?: Date | null;
  escalationReason?: string;
  dueAt?: Date | null;
  submittedAt?: Date | null;
  resolvedAt?: Date | null;
  resolvedByName?: string;
  closedAt?: Date | null;
  closedByName?: string;
  resolutionSummary?: string;
  rootCauseAction?: string;
  linkedRequestId?: string;
  reopenedCount: number;
  version: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const InternalInquirySchema = new Schema<IInternalInquiry>(
  {
    inquiryNumber: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    requesterUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    requesterEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    requesterName: { type: String, required: true, trim: true, maxlength: 120 },
    requesterDesignation: { type: String, trim: true, default: '' },
    requesterRole: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true, default: 'General' },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    projectName: { type: String, trim: true, default: '' },
    relatedEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    visibilityClassification: {
      type: String,
      enum: ['Employee Inquiry', 'Manager Inquiry', 'HR Inquiry', 'Admin Inquiry'],
      required: true,
    },
    visibilityScope: {
      type: String,
      enum: INQUIRY_VISIBILITY_SCOPES,
      required: true,
    },
    managerIds: { type: [Schema.Types.ObjectId], ref: 'Employee', default: [] },
    allowedParticipantIds: { type: [Schema.Types.ObjectId], ref: 'Employee', default: [] },
    assignedTeamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    assignedTeamName: { type: String, trim: true, default: '' },
    assignedUserId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    assignedUserName: { type: String, trim: true, default: '' },
    priority: {
      type: String,
      enum: INQUIRY_PRIORITIES,
      required: true,
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: INQUIRY_STATUSES,
      required: true,
      default: 'DRAFT',
    },
    approvalRequired: { type: Boolean, default: false },
    approvalStatus: {
      type: String,
      enum: INQUIRY_APPROVAL_STATUSES,
      default: 'NOT_REQUIRED',
    },
    currentApprovalLevel: { type: Number, default: 0 },
    totalApprovalLevels: { type: Number, default: 0 },
    currentApproverEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    currentApproverName: { type: String, trim: true, default: '' },
    escalated: { type: Boolean, default: false },
    escalationLevel: { type: Number, default: 0 },
    escalatedBy: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    escalatedByName: { type: String, trim: true, default: '' },
    escalatedAt: { type: Date, default: null },
    escalationReason: { type: String, trim: true, maxlength: 500 },
    dueAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    resolvedByName: { type: String, trim: true, default: '' },
    closedAt: { type: Date, default: null },
    closedByName: { type: String, trim: true, default: '' },
    resolutionSummary: { type: String, trim: true, maxlength: 2000 },
    rootCauseAction: { type: String, trim: true, maxlength: 2000 },
    linkedRequestId: { type: String, trim: true, default: '' },
    reopenedCount: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'internal_inquiries' }
);

InternalInquirySchema.index({ inquiryNumber: 1 }, { unique: true, name: 'uniq_inquiry_number' });
InternalInquirySchema.index({ requesterEmployeeId: 1, status: 1, createdAt: -1 });
InternalInquirySchema.index({ assignedUserId: 1, status: 1, dueAt: 1 });
InternalInquirySchema.index({ assignedTeamId: 1, status: 1 });
InternalInquirySchema.index({ visibilityScope: 1, department: 1, status: 1 });
InternalInquirySchema.index({ currentApproverEmployeeId: 1, approvalStatus: 1 });

export interface IInquiryUpdate {
  inquiryId: Types.ObjectId;
  authorEmployeeId: Types.ObjectId;
  authorName: string;
  authorRole: string;
  message: string;
  isClarificationRequest: boolean;
  createdAt: Date;
}

const InquiryUpdateSchema = new Schema<IInquiryUpdate>(
  {
    inquiryId: { type: Schema.Types.ObjectId, ref: 'InternalInquiry', required: true, index: true },
    authorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    isClarificationRequest: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'inquiry_updates' }
);

export interface IInquiryInternalNote {
  inquiryId: Types.ObjectId;
  authorEmployeeId: Types.ObjectId;
  authorName: string;
  authorRole: string;
  note: string;
  createdAt: Date;
}

const InquiryInternalNoteSchema = new Schema<IInquiryInternalNote>(
  {
    inquiryId: { type: Schema.Types.ObjectId, ref: 'InternalInquiry', required: true, index: true },
    authorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, required: true, trim: true },
    note: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true, collection: 'inquiry_internal_notes' }
);

export interface IInquiryApproval {
  inquiryId: Types.ObjectId;
  level: number;
  stageLabel: string;
  assignedApproverEmployeeId?: Types.ObjectId | null;
  assignedApproverName: string;
  decision: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CLARIFICATION_REQUIRED';
  reason?: string;
  decidedByEmployeeId?: Types.ObjectId | null;
  decidedByName?: string;
  decidedAt?: Date | null;
}

const InquiryApprovalSchema = new Schema<IInquiryApproval>(
  {
    inquiryId: { type: Schema.Types.ObjectId, ref: 'InternalInquiry', required: true, index: true },
    level: { type: Number, required: true, min: 1 },
    stageLabel: { type: String, required: true, trim: true },
    assignedApproverEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    assignedApproverName: { type: String, required: true, trim: true },
    decision: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'CLARIFICATION_REQUIRED'],
      default: 'PENDING',
    },
    reason: { type: String, trim: true, maxlength: 1000 },
    decidedByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    decidedByName: { type: String, trim: true, default: '' },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'inquiry_approvals' }
);

export interface IInquiryAssignmentHistory {
  inquiryId: Types.ObjectId;
  previousTeamName?: string;
  previousAssigneeName?: string;
  newTeamId?: Types.ObjectId | null;
  newTeamName?: string;
  newAssigneeId?: Types.ObjectId | null;
  newAssigneeName?: string;
  assignedByEmployeeId: Types.ObjectId;
  assignedByName: string;
  reason?: string;
  createdAt: Date;
}

const InquiryAssignmentHistorySchema = new Schema<IInquiryAssignmentHistory>(
  {
    inquiryId: { type: Schema.Types.ObjectId, ref: 'InternalInquiry', required: true, index: true },
    previousTeamName: { type: String, trim: true, default: '' },
    previousAssigneeName: { type: String, trim: true, default: '' },
    newTeamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    newTeamName: { type: String, trim: true, default: '' },
    newAssigneeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    newAssigneeName: { type: String, trim: true, default: '' },
    assignedByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    assignedByName: { type: String, required: true, trim: true },
    reason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, collection: 'inquiry_assignment_history' }
);

export interface IInquiryAttachment {
  inquiryId: Types.ObjectId;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  uploadedByEmployeeId: Types.ObjectId;
  uploadedByName: string;
  createdAt: Date;
}

const InquiryAttachmentSchema = new Schema<IInquiryAttachment>(
  {
    inquiryId: { type: Schema.Types.ObjectId, ref: 'InternalInquiry', required: true, index: true },
    fileName: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: { type: String, required: true, trim: true, maxlength: 120 },
    sizeBytes: { type: Number, required: true, min: 1 },
    storageKey: { type: String, required: true, trim: true },
    uploadedByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    uploadedByName: { type: String, required: true, trim: true },
  },
  { timestamps: true, collection: 'inquiry_attachments' }
);

export const InternalInquiryModel =
  mongoose.models.InternalInquiry ||
  mongoose.model<IInternalInquiry>('InternalInquiry', InternalInquirySchema);

export const InquiryUpdateModel =
  mongoose.models.InquiryUpdate ||
  mongoose.model<IInquiryUpdate>('InquiryUpdate', InquiryUpdateSchema);

export const InquiryInternalNoteModel =
  mongoose.models.InquiryInternalNote ||
  mongoose.model<IInquiryInternalNote>('InquiryInternalNote', InquiryInternalNoteSchema);

export const InquiryApprovalModel =
  mongoose.models.InquiryApproval ||
  mongoose.model<IInquiryApproval>('InquiryApproval', InquiryApprovalSchema);

export const InquiryAssignmentHistoryModel =
  mongoose.models.InquiryAssignmentHistory ||
  mongoose.model<IInquiryAssignmentHistory>(
    'InquiryAssignmentHistory',
    InquiryAssignmentHistorySchema
  );

export const InquiryAttachmentModel =
  mongoose.models.InquiryAttachment ||
  mongoose.model<IInquiryAttachment>('InquiryAttachment', InquiryAttachmentSchema);

import mongoose, { Schema, Types } from 'mongoose';
import {
  ISO_DATE_VALIDATOR,
  SAFE_PAISE_VALIDATOR,
  TIME_HHMM_VALIDATOR,
} from '../../validators/modelValidators.js';

export interface IHRRecord {
  employeeId: Types.ObjectId;
  employmentStatus: 'Active' | 'Probation' | 'Notice Period' | 'Inactive' | 'Exited';
  workArrangement: 'In Office' | 'Remote' | 'Hybrid';
  leaveStatus: 'No Recorded Leave' | 'On Approved Leave';
  employmentType: 'Full-time Permanent' | 'Full-time Contract' | 'Part-time' | 'Internship';
  dateOfJoining: string;
  probationEndDate?: string;
  exitDate?: string;
  noticePeriodDays: number;
  workLocation: string;
  confidentialNotes: Array<{
    authorName: string;
    authorRole: string;
    content: string;
    createdAt: string;
  }>;
  activities: Array<{
    actorName: string;
    action: string;
    timestamp: string;
    details?: string;
  }>;
}

const HRRecordSchema = new Schema<IHRRecord>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    employmentStatus: {
      type: String,
      enum: ['Active', 'Probation', 'Notice Period', 'Inactive', 'Exited'],
      required: true,
      default: 'Active',
    },
    workArrangement: {
      type: String,
      enum: ['In Office', 'Remote', 'Hybrid'],
      required: true,
      default: 'In Office',
    },
    leaveStatus: {
      type: String,
      enum: ['No Recorded Leave', 'On Approved Leave'],
      required: true,
      default: 'No Recorded Leave',
    },
    employmentType: {
      type: String,
      enum: ['Full-time Permanent', 'Full-time Contract', 'Part-time', 'Internship'],
      required: true,
      default: 'Full-time Permanent',
    },
    dateOfJoining: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    probationEndDate: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || ISO_DATE_VALIDATOR.validator(v),
        message: ISO_DATE_VALIDATOR.message,
      },
    },
    exitDate: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || ISO_DATE_VALIDATOR.validator(v),
        message: ISO_DATE_VALIDATOR.message,
      },
    },
    noticePeriodDays: { type: Number, min: 0, max: 180, default: 30 },
    workLocation: { type: String, required: true, trim: true },
    confidentialNotes: {
      type: [
        {
          authorName: { type: String, required: true },
          authorRole: { type: String, required: true },
          content: { type: String, required: true },
          createdAt: { type: String, required: true },
        },
      ],
      default: [],
      select: false,
    },
    activities: {
      type: [
        {
          actorName: { type: String, required: true },
          action: { type: String, required: true },
          timestamp: { type: String, required: true },
          details: { type: String },
        },
      ],
      default: [],
    },
  },
  { timestamps: true, collection: 'hr_records' }
);

HRRecordSchema.index({ employeeId: 1 }, { name: 'uniq_hr_record_employee', unique: true });
HRRecordSchema.index({ employmentStatus: 1 }, { name: 'idx_hr_employment_status' });

export interface IEmployeeConfidential {
  employeeId: Types.ObjectId;
  currency: 'INR';
  monthlyGrossPaise: number;
  annualCtcPaise: number;
  effectiveDate: string;
  compensationHistory: Array<{
    effectiveDate: string;
    monthlyGrossPaise: number;
    annualCtcPaise: number;
    revisedBy: string;
    notes?: string;
  }>;
  panEncrypted?: string;
  aadhaarLast4Encrypted?: string;
  bankDetailsEncrypted?: {
    bankName?: string;
    accountNumberEncrypted?: string;
    ifscCode?: string;
  };
}

const EmployeeConfidentialSchema = new Schema<IEmployeeConfidential>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    monthlyGrossPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    annualCtcPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    effectiveDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    compensationHistory: {
      type: [
        {
          effectiveDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
          monthlyGrossPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
          annualCtcPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
          revisedBy: { type: String, required: true },
          notes: { type: String },
        },
      ],
      default: [],
    },
    panEncrypted: { type: String, select: false },
    aadhaarLast4Encrypted: { type: String, select: false },
    bankDetailsEncrypted: {
      bankName: { type: String, select: false },
      accountNumberEncrypted: { type: String, select: false },
      ifscCode: { type: String, select: false },
    },
  },
  { timestamps: true, collection: 'employee_confidential' }
);

EmployeeConfidentialSchema.index(
  { employeeId: 1 },
  { name: 'uniq_confidential_employee', unique: true }
);

export interface IEmployeeDocument {
  employeeId: Types.ObjectId;
  documentCode?: string;
  category: string;
  title: string;
  description?: string;
  fileName?: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256?: string;
  verificationStatus: 'Not Provided' | 'Pending Review' | 'Verified' | 'Rejected' | 'Expired';
  confidentialityLevel: 'Confidential' | 'Strictly Restricted';
  issueDate?: string;
  expiryDate?: string;
  uploadedBy?: Types.ObjectId | null;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  reviewNotes?: string;
  versionNumber: number;
  replacesDocumentId?: Types.ObjectId | null;
  isCurrentVersion: boolean;
  replacementRequested: boolean;
  replacementRequestedReason?: string;
  replacementRequestedAt?: Date | null;
  verificationHistory: Array<{
    previousStatus: string;
    newStatus: string;
    actorId?: Types.ObjectId | null;
    actorName: string;
    reason?: string;
    notes?: string;
    timestamp: Date;
  }>;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const EmployeeDocumentSchema = new Schema<IEmployeeDocument>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    documentCode: { type: String, trim: true, maxlength: 40 },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, maxlength: 500 },
    fileName: { type: String, trim: true, maxlength: 220 },
    storageKey: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 1, max: 25 * 1024 * 1024 },
    sha256: { type: String, trim: true },
    verificationStatus: {
      type: String,
      enum: ['Not Provided', 'Pending Review', 'Verified', 'Rejected', 'Expired'],
      default: 'Pending Review',
    },
    confidentialityLevel: {
      type: String,
      enum: ['Confidential', 'Strictly Restricted'],
      required: true,
      default: 'Confidential',
    },
    issueDate: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || ISO_DATE_VALIDATOR.validator(v),
        message: ISO_DATE_VALIDATOR.message,
      },
    },
    expiryDate: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || ISO_DATE_VALIDATOR.validator(v),
        message: ISO_DATE_VALIDATOR.message,
      },
    },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, trim: true, maxlength: 1000 },
    versionNumber: { type: Number, default: 1, min: 1 },
    replacesDocumentId: { type: Schema.Types.ObjectId, ref: 'EmployeeDocument', default: null },
    isCurrentVersion: { type: Boolean, default: true },
    replacementRequested: { type: Boolean, default: false },
    replacementRequestedReason: { type: String, trim: true, maxlength: 500 },
    replacementRequestedAt: { type: Date, default: null },
    verificationHistory: {
      type: [
        {
          previousStatus: { type: String, required: true },
          newStatus: { type: String, required: true },
          actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
          actorName: { type: String, required: true },
          reason: { type: String },
          notes: { type: String },
          timestamp: { type: Date, required: true, default: Date.now },
        },
      ],
      default: [],
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'employee_documents' }
);

EmployeeDocumentSchema.index(
  { employeeId: 1, category: 1, isDeleted: 1 },
  { name: 'idx_emp_doc_employee_category' }
);
EmployeeDocumentSchema.index(
  { verificationStatus: 1, expiryDate: 1 },
  { name: 'idx_emp_doc_status_expiry' }
);
EmployeeDocumentSchema.index(
  { isCurrentVersion: 1, isDeleted: 1, createdAt: -1 },
  { name: 'idx_emp_doc_current_created' }
);

export interface IAttendanceRecord {
  employeeId: Types.ObjectId;
  attendanceDate: string; // YYYY-MM-DD (Asia/Kolkata)
  status: 'Present' | 'Absent' | 'Half Day' | 'On Leave' | 'Weekly Off' | 'Holiday';
  checkInTime?: string;
  checkOutTime?: string;
  checkInAt?: Date;        // exact server UTC timestamp of first auto check-in
  checkOutAt?: Date;       // exact server UTC timestamp of manual checkout
  checkInSource?: 'CRM_AUTO_LOGIN' | 'OFFICE_NETWORK_VERIFY' | 'HR_MANUAL' | 'CORRECTION';
  checkInVerificationMethod?: 'STANDARD_LOGIN' | 'OFFICE_NETWORK';
  verifiedOfficeNetworkId?: Types.ObjectId | null;
  verifiedOfficeNetworkName?: string;
  networkVerifiedAt?: Date | null;
  checkOutSource?: 'EMPLOYEE_MANUAL' | 'HR_MANUAL' | 'CORRECTION';
  finalizationState?: 'PROVISIONAL' | 'PENDING_REVIEW' | 'FINALIZED';
  exceptionCodes?: string[];
  workDurationMinutes?: number;
  isLateArrival: boolean;
  workArrangement: 'In Office' | 'Work From Home' | 'Field Work';
  // HR/Admin authorized override of the system-derived classification.
  // status + isLateArrival remain the system-calculated evidence; when
  // statusOverride is set it is the effective authorized status shown in
  // all attendance views and is never silently overwritten by automation.
  statusOverride?: 'Present' | 'Absent' | 'Half Day' | 'On Leave' | 'Weekly Off' | 'Holiday' | 'Late' | null;
  statusOverrideReason?: string;
  statusOverriddenBy?: Types.ObjectId | null;
  statusOverriddenAt?: Date | null;
  remarks?: string;
  markedBy?: Types.ObjectId | null;
  markedAt: Date;
  lastCorrectedBy?: Types.ObjectId | null;
  isFinalized: boolean;
  correctionCount: number;
  scheduleVersion: number;
}

const AttendanceRecordSchema = new Schema<IAttendanceRecord>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    attendanceDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    status: {
      type: String,
      required: true,
      enum: ['Present', 'Absent', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday'],
    },
    checkInTime: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || TIME_HHMM_VALIDATOR.validator(v),
        message: TIME_HHMM_VALIDATOR.message,
      },
    },
    checkOutTime: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || TIME_HHMM_VALIDATOR.validator(v),
        message: TIME_HHMM_VALIDATOR.message,
      },
    },
    checkInAt: { type: Date, default: null },
    checkOutAt: { type: Date, default: null },
    checkInSource: {
      type: String,
      enum: ['CRM_AUTO_LOGIN', 'OFFICE_NETWORK_VERIFY', 'HR_MANUAL', 'CORRECTION'],
      default: null,
    },
    checkInVerificationMethod: {
      type: String,
      enum: ['STANDARD_LOGIN', 'OFFICE_NETWORK'],
      default: null,
    },
    verifiedOfficeNetworkId: {
      type: Schema.Types.ObjectId,
      ref: 'OfficeNetwork',
      default: null,
    },
    verifiedOfficeNetworkName: { type: String, trim: true, maxlength: 160, default: null },
    networkVerifiedAt: { type: Date, default: null },
    checkOutSource: {
      type: String,
      enum: ['EMPLOYEE_MANUAL', 'HR_MANUAL', 'CORRECTION'],
      default: null,
    },
    finalizationState: {
      type: String,
      enum: ['PROVISIONAL', 'PENDING_REVIEW', 'FINALIZED'],
      default: 'PROVISIONAL',
    },
    exceptionCodes: { type: [String], default: [] },
    workDurationMinutes: { type: Number, min: 0, max: 1440 },
    isLateArrival: { type: Boolean, default: false },
    statusOverride: {
      type: String,
      enum: ['Present', 'Absent', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday', 'Late', null],
      default: null,
    },
    statusOverrideReason: { type: String, trim: true, maxlength: 500, default: null },
    statusOverriddenBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    statusOverriddenAt: { type: Date, default: null },
    workArrangement: {
      type: String,
      enum: ['In Office', 'Work From Home', 'Field Work'],
      default: 'In Office',
    },
    remarks: { type: String, trim: true, maxlength: 500 },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    markedAt: { type: Date, required: true, default: Date.now },
    lastCorrectedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    isFinalized: { type: Boolean, default: false },
    correctionCount: { type: Number, default: 0, min: 0 },
    scheduleVersion: { type: Number, default: 1, min: 1 },
  },
  { timestamps: true, collection: 'attendance_records' }
);

AttendanceRecordSchema.index(
  { employeeId: 1, attendanceDate: 1 },
  { name: 'uniq_attendance_employee_date', unique: true }
);
AttendanceRecordSchema.index({ attendanceDate: 1, status: 1 }, { name: 'idx_attendance_date_status' });

export interface IAttendanceCorrection {
  attendanceRecordId: Types.ObjectId;
  employeeId: Types.ObjectId;
  attendanceDate: string;
  previousStatus: 'Present' | 'Absent' | 'Half Day' | 'On Leave' | 'Weekly Off' | 'Holiday' | 'Late' | 'Not Marked';
  newStatus: 'Present' | 'Absent' | 'Half Day' | 'On Leave' | 'Weekly Off' | 'Holiday' | 'Late';
  previousCheckIn?: string;
  newCheckIn?: string;
  previousCheckOut?: string;
  newCheckOut?: string;
  previousWorkArrangement?: 'In Office' | 'Work From Home' | 'Field Work';
  newWorkArrangement?: 'In Office' | 'Work From Home' | 'Field Work';
  correctionReason: string;
  correctedBy: Types.ObjectId;
}

const AttendanceCorrectionSchema = new Schema<IAttendanceCorrection>(
  {
    attendanceRecordId: { type: Schema.Types.ObjectId, ref: 'AttendanceRecord', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    attendanceDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    previousStatus: {
      type: String,
      required: true,
      enum: ['Present', 'Absent', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday', 'Late', 'Not Marked'],
    },
    newStatus: {
      type: String,
      required: true,
      enum: ['Present', 'Absent', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday', 'Late'],
    },
    previousCheckIn: { type: String },
    newCheckIn: { type: String },
    previousCheckOut: { type: String },
    newCheckOut: { type: String },
    previousWorkArrangement: {
      type: String,
      enum: ['In Office', 'Work From Home', 'Field Work'],
    },
    newWorkArrangement: {
      type: String,
      enum: ['In Office', 'Work From Home', 'Field Work'],
    },
    correctionReason: { type: String, required: true, trim: true, minlength: 5, maxlength: 500 },
    correctedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'attendance_corrections' }
);

AttendanceCorrectionSchema.index(
  { attendanceRecordId: 1, createdAt: -1 },
  { name: 'idx_att_correction_record' }
);
AttendanceCorrectionSchema.index(
  { employeeId: 1, attendanceDate: -1 },
  { name: 'idx_att_correction_emp_date' }
);

export interface IEmployeeDocumentType {
  name: string;
  description?: string;
  requiredForEnrollment: boolean;
  expiryRequired: boolean;
  verificationRequired: boolean;
  allowedFileTypes: string[];
  maxFileSizeMb: number;
  retentionClassification: 'Standard HR' | 'Statutory' | 'Permanent';
  isActive: boolean;
  isSystemDefault: boolean;
}

const EmployeeDocumentTypeSchema = new Schema<IEmployeeDocumentType>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 400 },
    requiredForEnrollment: { type: Boolean, default: false },
    expiryRequired: { type: Boolean, default: false },
    verificationRequired: { type: Boolean, default: true },
    allowedFileTypes: { type: [String], default: ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'] },
    maxFileSizeMb: { type: Number, default: 15, min: 1, max: 25 },
    retentionClassification: {
      type: String,
      enum: ['Standard HR', 'Statutory', 'Permanent'],
      default: 'Standard HR',
    },
    isActive: { type: Boolean, default: true },
    isSystemDefault: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'employee_document_types' }
);

EmployeeDocumentTypeSchema.index(
  { name: 1 },
  { name: 'uniq_emp_doc_type_name', unique: true }
);

export type DocumentActivityAction =
  | 'Document Uploaded'
  | 'Document Viewed'
  | 'Document Downloaded'
  | 'Document Verified'
  | 'Document Rejected'
  | 'Document Replaced'
  | 'Category Changed'
  | 'Expiry Updated'
  | 'Replacement Requested'
  | 'Document Archived'
  | 'Sensitive Export Performed';

export interface IEmployeeDocumentActivity {
  documentId?: Types.ObjectId | null;
  documentCode?: string;
  documentTitle?: string;
  employeeId?: Types.ObjectId | null;
  employeeName?: string;
  employeeCode?: string;
  actionType: DocumentActivityAction;
  actorId?: Types.ObjectId | null;
  actorName: string;
  previousStatus?: string;
  newStatus?: string;
  reason?: string;
  details?: string;
}

const EmployeeDocumentActivitySchema = new Schema<IEmployeeDocumentActivity>(
  {
    documentId: { type: Schema.Types.ObjectId, ref: 'EmployeeDocument', default: null },
    documentCode: { type: String, trim: true },
    documentTitle: { type: String, trim: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    employeeName: { type: String, trim: true },
    employeeCode: { type: String, trim: true },
    actionType: {
      type: String,
      required: true,
      enum: [
        'Document Uploaded',
        'Document Viewed',
        'Document Downloaded',
        'Document Verified',
        'Document Rejected',
        'Document Replaced',
        'Category Changed',
        'Expiry Updated',
        'Replacement Requested',
        'Document Archived',
        'Sensitive Export Performed',
      ],
    },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, required: true, trim: true },
    previousStatus: { type: String, trim: true },
    newStatus: { type: String, trim: true },
    reason: { type: String, trim: true, maxlength: 500 },
    details: { type: String, trim: true, maxlength: 800 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'employee_document_activities' }
);

EmployeeDocumentActivitySchema.index(
  { createdAt: -1 },
  { name: 'idx_emp_doc_activity_created' }
);
EmployeeDocumentActivitySchema.index(
  { documentId: 1, createdAt: -1 },
  { name: 'idx_emp_doc_activity_doc' }
);
EmployeeDocumentActivitySchema.index(
  { employeeId: 1, createdAt: -1 },
  { name: 'idx_emp_doc_activity_emp' }
);

export const HRRecordModel =
  mongoose.models.HRRecord || mongoose.model<IHRRecord>('HRRecord', HRRecordSchema);
export const EmployeeConfidentialModel =
  mongoose.models.EmployeeConfidential ||
  mongoose.model<IEmployeeConfidential>('EmployeeConfidential', EmployeeConfidentialSchema);
export const EmployeeDocumentModel =
  mongoose.models.EmployeeDocument ||
  mongoose.model<IEmployeeDocument>('EmployeeDocument', EmployeeDocumentSchema);
export const EmployeeDocumentTypeModel =
  mongoose.models.EmployeeDocumentType ||
  mongoose.model<IEmployeeDocumentType>('EmployeeDocumentType', EmployeeDocumentTypeSchema);
export const EmployeeDocumentActivityModel =
  mongoose.models.EmployeeDocumentActivity ||
  mongoose.model<IEmployeeDocumentActivity>('EmployeeDocumentActivity', EmployeeDocumentActivitySchema);
export const AttendanceRecordModel =
  mongoose.models.AttendanceRecord ||
  mongoose.model<IAttendanceRecord>('AttendanceRecord', AttendanceRecordSchema);
export const AttendanceCorrectionModel =
  mongoose.models.AttendanceCorrection ||
  mongoose.model<IAttendanceCorrection>('AttendanceCorrection', AttendanceCorrectionSchema);

// ---------------------------------------------------------------------------
// Employee Requests & Approvals
// ---------------------------------------------------------------------------

export type EmployeeRequestType =
  | 'WFH'
  | 'WFO'
  | 'FIELD_WORK'
  | 'HYBRID_CHANGE'
  | 'HALF_DAY'
  | 'LEAVE'
  | 'SHORT_LEAVE'
  | 'LATE_ARRIVAL'
  | 'ATTENDANCE_REGULARIZATION'
  | 'COMP_OFF'
  | 'OPTIONAL_HOLIDAY'
  | 'WORK_ON_OFF_DAY'
  | 'OTHER';

export type EmployeeRequestStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Cancelled'
  | 'MoreInfoRequired';

export interface IEmployeeRequest {
  requestId: string;
  employeeId: Types.ObjectId;
  requestType: EmployeeRequestType;
  startDate: string;
  endDate: string;
  details: Record<string, unknown>;
  reason: string;
  attachments: Array<{
    fileName: string;
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
    uploadedAt: Date;
  }>;
  status: EmployeeRequestStatus;
  assignedApproverEmployeeId?: Types.ObjectId | null;
  resolvedBy?: Types.ObjectId | null;
  resolvedAt?: Date | null;
  resolutionNotes?: string;
  cancelledBy?: Types.ObjectId | null;
  cancelledAt?: Date | null;
  version: number;
}

const EmployeeRequestSchema = new Schema<IEmployeeRequest>(
  {
    requestId: { type: String, required: true, trim: true, uppercase: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    requestType: {
      type: String,
      required: true,
      enum: [
        'WFH',
        'WFO',
        'FIELD_WORK',
        'HYBRID_CHANGE',
        'HALF_DAY',
        'LEAVE',
        'SHORT_LEAVE',
        'LATE_ARRIVAL',
        'ATTENDANCE_REGULARIZATION',
        'COMP_OFF',
        'OPTIONAL_HOLIDAY',
        'WORK_ON_OFF_DAY',
        'OTHER',
      ],
    },
    startDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    endDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    details: { type: Schema.Types.Mixed, default: {} },
    reason: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
    attachments: {
      type: [
        {
          fileName: { type: String, required: true, trim: true, maxlength: 220 },
          storageKey: { type: String, required: true, trim: true },
          mimeType: { type: String, required: true, trim: true },
          sizeBytes: { type: Number, required: true, min: 1 },
          uploadedAt: { type: Date, required: true, default: Date.now },
        },
      ],
      default: [],
    },
    status: {
      type: String,
      required: true,
      enum: ['Pending', 'Approved', 'Rejected', 'Cancelled', 'MoreInfoRequired'],
      default: 'Pending',
    },
    assignedApproverEmployeeId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    resolutionNotes: { type: String, trim: true, maxlength: 1000 },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    cancelledAt: { type: Date, default: null },
    version: { type: Number, required: true, default: 1, min: 1 },
  },
  { timestamps: true, collection: 'employee_requests' }
);

EmployeeRequestSchema.index({ requestId: 1 }, { name: 'uniq_emp_request_id', unique: true });
EmployeeRequestSchema.index(
  { employeeId: 1, status: 1, createdAt: -1 },
  { name: 'idx_emp_request_employee_status' }
);
EmployeeRequestSchema.index(
  { assignedApproverEmployeeId: 1, status: 1 },
  { name: 'idx_emp_request_approver_status' }
);
EmployeeRequestSchema.index({ status: 1, createdAt: -1 }, { name: 'idx_emp_request_status_created' });
EmployeeRequestSchema.index(
  { employeeId: 1, requestType: 1, startDate: 1, endDate: 1 },
  { name: 'idx_emp_request_overlap' }
);

export interface IRequestApprovalHistory {
  requestId: string;
  requestRef: Types.ObjectId;
  actorUserId?: Types.ObjectId | null;
  actorEmployeeId?: Types.ObjectId | null;
  actorName: string;
  action: 'Submitted' | 'Assigned' | 'Approved' | 'Rejected' | 'Cancelled' | 'MoreInfoRequired' | 'InfoProvided' | 'Updated';
  previousStatus: EmployeeRequestStatus;
  newStatus: EmployeeRequestStatus;
  comment?: string;
  timestamp: Date;
  correlationId?: string;
}

const RequestApprovalHistorySchema = new Schema<IRequestApprovalHistory>(
  {
    requestId: { type: String, required: true, trim: true },
    requestRef: { type: Schema.Types.ObjectId, ref: 'EmployeeRequest', required: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    actorName: { type: String, required: true, trim: true, maxlength: 120 },
    action: {
      type: String,
      required: true,
      enum: [
        'Submitted',
        'Assigned',
        'Approved',
        'Rejected',
        'Cancelled',
        'MoreInfoRequired',
        'InfoProvided',
        'Updated',
      ],
    },
    previousStatus: {
      type: String,
      required: true,
      enum: ['Pending', 'Approved', 'Rejected', 'Cancelled', 'MoreInfoRequired'],
    },
    newStatus: {
      type: String,
      required: true,
      enum: ['Pending', 'Approved', 'Rejected', 'Cancelled', 'MoreInfoRequired'],
    },
    comment: { type: String, trim: true, maxlength: 1000 },
    timestamp: { type: Date, required: true, default: Date.now },
    correlationId: { type: String, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'request_approval_history' }
);

RequestApprovalHistorySchema.index(
  { requestRef: 1, timestamp: 1 },
  { name: 'idx_req_history_request_time' }
);
RequestApprovalHistorySchema.index({ requestId: 1 }, { name: 'idx_req_history_request_id' });

export interface IWorkArrangementOverride {
  employeeId: Types.ObjectId;
  workMode: 'In Office' | 'Work From Home' | 'Field Work' | 'Hybrid';
  startDate: string;
  endDate: string;
  sourceRequestId?: string;
  sourceRequestRef?: Types.ObjectId | null;
  assignedBy?: Types.ObjectId | null;
  isActive: boolean;
}

const WorkArrangementOverrideSchema = new Schema<IWorkArrangementOverride>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    workMode: {
      type: String,
      required: true,
      enum: ['In Office', 'Work From Home', 'Field Work', 'Hybrid'],
    },
    startDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    endDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    sourceRequestId: { type: String, trim: true },
    sourceRequestRef: { type: Schema.Types.ObjectId, ref: 'EmployeeRequest', default: null },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'work_arrangement_overrides' }
);

WorkArrangementOverrideSchema.index(
  { employeeId: 1, startDate: 1, endDate: 1 },
  { name: 'idx_work_override_employee_dates' }
);
WorkArrangementOverrideSchema.index(
  { sourceRequestRef: 1 },
  { name: 'idx_work_override_request' }
);

export const EmployeeRequestModel =
  mongoose.models.EmployeeRequest ||
  mongoose.model<IEmployeeRequest>('EmployeeRequest', EmployeeRequestSchema);
export const RequestApprovalHistoryModel =
  mongoose.models.RequestApprovalHistory ||
  mongoose.model<IRequestApprovalHistory>('RequestApprovalHistory', RequestApprovalHistorySchema);
export const WorkArrangementOverrideModel =
  mongoose.models.WorkArrangementOverride ||
  mongoose.model<IWorkArrangementOverride>('WorkArrangementOverride', WorkArrangementOverrideSchema);

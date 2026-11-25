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
  category:
    | 'Offer Letter'
    | 'Appointment Letter'
    | 'Employment Agreement'
    | 'Non-Disclosure Agreement'
    | 'Identity Verification Record'
    | 'Address Verification Record'
    | 'Education Verification Record'
    | 'Experience Certificate'
    | 'Relieving Letter'
    | 'Policy Acknowledgement'
    | 'Other HR Documents';
  title: string;
  description?: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: 'Not Provided' | 'Pending Review' | 'Verified' | 'Rejected' | 'Expired';
  confidentialityLevel: 'Confidential' | 'Strictly Restricted';
  expiryDate?: string;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  reviewNotes?: string;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const EmployeeDocumentSchema = new Schema<IEmployeeDocument>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    category: {
      type: String,
      required: true,
      enum: [
        'Offer Letter',
        'Appointment Letter',
        'Employment Agreement',
        'Non-Disclosure Agreement',
        'Identity Verification Record',
        'Address Verification Record',
        'Education Verification Record',
        'Experience Certificate',
        'Relieving Letter',
        'Policy Acknowledgement',
        'Other HR Documents',
      ],
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, maxlength: 500 },
    storageKey: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 1, max: 25 * 1024 * 1024 },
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
    expiryDate: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || ISO_DATE_VALIDATOR.validator(v),
        message: ISO_DATE_VALIDATOR.message,
      },
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, trim: true },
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

export interface IAttendanceRecord {
  employeeId: Types.ObjectId;
  attendanceDate: string; // YYYY-MM-DD (Asia/Kolkata)
  status: 'Present' | 'Absent' | 'Half Day' | 'On Leave' | 'Weekly Off' | 'Holiday';
  checkInTime?: string;
  checkOutTime?: string;
  workDurationMinutes?: number;
  isLateArrival: boolean;
  workArrangement: 'In Office' | 'Work From Home' | 'Field Work';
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
    workDurationMinutes: { type: Number, min: 0, max: 1440 },
    isLateArrival: { type: Boolean, default: false },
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
  previousStatus: 'Present' | 'Absent' | 'Half Day' | 'On Leave' | 'Weekly Off' | 'Holiday' | 'Not Marked';
  newStatus: 'Present' | 'Absent' | 'Half Day' | 'On Leave' | 'Weekly Off' | 'Holiday';
  previousCheckIn?: string;
  newCheckIn?: string;
  previousCheckOut?: string;
  newCheckOut?: string;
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
      enum: ['Present', 'Absent', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday', 'Not Marked'],
    },
    newStatus: {
      type: String,
      required: true,
      enum: ['Present', 'Absent', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday'],
    },
    previousCheckIn: { type: String },
    newCheckIn: { type: String },
    previousCheckOut: { type: String },
    newCheckOut: { type: String },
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

export const HRRecordModel =
  mongoose.models.HRRecord || mongoose.model<IHRRecord>('HRRecord', HRRecordSchema);
export const EmployeeConfidentialModel =
  mongoose.models.EmployeeConfidential ||
  mongoose.model<IEmployeeConfidential>('EmployeeConfidential', EmployeeConfidentialSchema);
export const EmployeeDocumentModel =
  mongoose.models.EmployeeDocument ||
  mongoose.model<IEmployeeDocument>('EmployeeDocument', EmployeeDocumentSchema);
export const AttendanceRecordModel =
  mongoose.models.AttendanceRecord ||
  mongoose.model<IAttendanceRecord>('AttendanceRecord', AttendanceRecordSchema);
export const AttendanceCorrectionModel =
  mongoose.models.AttendanceCorrection ||
  mongoose.model<IAttendanceCorrection>('AttendanceCorrection', AttendanceCorrectionSchema);

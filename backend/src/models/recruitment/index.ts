import mongoose, { Schema, Types } from 'mongoose';
import { SAFE_PAISE_VALIDATOR } from '../../validators/modelValidators.js';

export interface ICandidate {
  candidateCode: string;
  fullName: string;
  email: string;
  phone: string;
  normalizedEmail: string;
  normalizedPhone: string;
  targetRole: string;
  source:
    | 'Company Website'
    | 'LinkedIn'
    | 'Naukri'
    | 'Indeed'
    | 'Employee Referral'
    | 'Recruitment Agency'
    | 'Direct Application'
    | 'Email'
    | 'Job Fair'
    | 'Other';
  stage:
    | 'New'
    | 'Screening'
    | 'Shortlisted'
    | 'Interview'
    | 'Offered'
    | 'Hired'
    | 'Rejected'
    | 'Archived';
  skills: string[];
  experienceYears: number;
  expectedCtcPaise?: number;
  noticePeriod: string;
  assignedRecruiterId?: Types.ObjectId | null;
  onboardedEmployeeId?: Types.ObjectId | null;
  recruiterNotes?: string;
  location?: string;
  availability: 'Available' | 'Notice Period' | 'Not Available';
  currentCompany?: string;
  education?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  tags: string[];
  consentRecorded: boolean;
  consentBasis?: string;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const CandidateSchema = new Schema<ICandidate>(
  {
    candidateCode: { type: String, required: true, trim: true, uppercase: true },
    fullName: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    normalizedEmail: { type: String, required: true, trim: true, lowercase: true },
    normalizedPhone: { type: String, required: true, trim: true },
    targetRole: { type: String, required: true, trim: true },
    source: {
      type: String,
      required: true,
      enum: [
        'Company Website',
        'LinkedIn',
        'Naukri',
        'Indeed',
        'Employee Referral',
        'Recruitment Agency',
        'Direct Application',
        'Email',
        'Job Fair',
        'Other',
      ],
      default: 'Direct Application',
    },
    stage: {
      type: String,
      required: true,
      enum: ['New', 'Screening', 'Shortlisted', 'Interview', 'Offered', 'Hired', 'Rejected', 'Archived'],
      default: 'New',
    },
    skills: { type: [String], default: [] },
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    expectedCtcPaise: {
      type: Number,
      validate: {
        validator: (v: number | undefined) => v === undefined || SAFE_PAISE_VALIDATOR.validator(v),
        message: SAFE_PAISE_VALIDATOR.message,
      },
    },
    noticePeriod: { type: String, default: '30 Days' },
    assignedRecruiterId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    onboardedEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    recruiterNotes: { type: String, select: false },
    location: { type: String, trim: true, maxlength: 140, default: 'Bengaluru, KA' },
    availability: {
      type: String,
      enum: ['Available', 'Notice Period', 'Not Available'],
      default: 'Available',
    },
    currentCompany: { type: String, trim: true, maxlength: 140 },
    education: { type: String, trim: true, maxlength: 200 },
    linkedinUrl: { type: String, trim: true, maxlength: 300 },
    portfolioUrl: { type: String, trim: true, maxlength: 300 },
    tags: { type: [String], default: [] },
    consentRecorded: { type: Boolean, default: false },
    consentBasis: { type: String, trim: true, maxlength: 160 },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'candidates' }
);

CandidateSchema.index(
  { candidateCode: 1 },
  { name: 'uniq_active_candidate_code', unique: true, partialFilterExpression: { isDeleted: false } }
);
CandidateSchema.index({ stage: 1, assignedRecruiterId: 1 }, { name: 'idx_candidate_stage_recruiter' });
CandidateSchema.index({ skills: 1 }, { name: 'idx_candidate_skills' });
CandidateSchema.index({ normalizedEmail: 1 }, { name: 'idx_candidate_norm_email' });

export interface ICandidateDocument {
  candidateId: Types.ObjectId;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256?: string;
  isPrimaryResume: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const CandidateDocumentSchema = new Schema<ICandidateDocument>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'Candidate', required: true },
    fileName: { type: String, required: true, trim: true },
    storageKey: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 1, max: 15 * 1024 * 1024 },
    sha256: { type: String, trim: true },
    isPrimaryResume: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'candidate_documents' }
);

CandidateDocumentSchema.index({ candidateId: 1, isDeleted: 1 }, { name: 'idx_candidate_doc_lookup' });

export interface IRecruitmentActivity {
  candidateId: Types.ObjectId;
  activityType: 'Stage Change' | 'Interview Scheduled' | 'Interview Scorecard' | 'Note';
  interviewType?:
    | 'HR Screening'
    | 'Technical Round 1'
    | 'Technical Round 2'
    | 'Managerial Round'
    | 'Final Discussion';
  interviewStatus?: 'Scheduled' | 'Completed' | 'Rescheduled' | 'Cancelled';
  interviewOutcome?:
    | 'Pending'
    | 'Recommended'
    | 'Strong Hire'
    | 'Passed'
    | 'Not Recommended'
    | 'On Hold';
  interviewerEmployeeId?: Types.ObjectId | null;
  scheduledAt?: Date | null;
  summary: string;
  actorEmployeeId?: Types.ObjectId | null;
}

const RecruitmentActivitySchema = new Schema<IRecruitmentActivity>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'Candidate', required: true },
    activityType: {
      type: String,
      required: true,
      enum: ['Stage Change', 'Interview Scheduled', 'Interview Scorecard', 'Note'],
    },
    interviewType: {
      type: String,
      enum: ['HR Screening', 'Technical Round 1', 'Technical Round 2', 'Managerial Round', 'Final Discussion'],
    },
    interviewStatus: {
      type: String,
      enum: ['Scheduled', 'Completed', 'Rescheduled', 'Cancelled'],
    },
    interviewOutcome: {
      type: String,
      enum: ['Pending', 'Recommended', 'Strong Hire', 'Passed', 'Not Recommended', 'On Hold'],
    },
    interviewerEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    scheduledAt: { type: Date, default: null },
    summary: { type: String, required: true, trim: true, maxlength: 1000 },
    actorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  },
  { timestamps: true, collection: 'recruitment_activities' }
);

RecruitmentActivitySchema.index(
  { candidateId: 1, createdAt: -1 },
  { name: 'idx_recruitment_candidate_timeline' }
);

export const CandidateModel =
  mongoose.models.Candidate || mongoose.model<ICandidate>('Candidate', CandidateSchema);
export const CandidateDocumentModel =
  mongoose.models.CandidateDocument ||
  mongoose.model<ICandidateDocument>('CandidateDocument', CandidateDocumentSchema);
export const RecruitmentActivityModel =
  mongoose.models.RecruitmentActivity ||
  mongoose.model<IRecruitmentActivity>('RecruitmentActivity', RecruitmentActivitySchema);

export interface ITalentPool {
  name: string;
  description?: string;
  roleFocus?: string;
  skills: string[];
  ownerEmployeeId?: Types.ObjectId | null;
  ownerUserId: Types.ObjectId;
  visibility: 'Private' | 'Team' | 'Organization';
  candidateIds: Types.ObjectId[];
  isArchived: boolean;
  isDeleted: boolean;
}

const TalentPoolSchema = new Schema<ITalentPool>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 400 },
    roleFocus: { type: String, trim: true, maxlength: 120 },
    skills: { type: [String], default: [] },
    ownerEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    visibility: {
      type: String,
      enum: ['Private', 'Team', 'Organization'],
      default: 'Team',
    },
    candidateIds: { type: [Schema.Types.ObjectId], ref: 'Candidate', default: [] },
    isArchived: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'talent_pools' }
);

export interface IResumeImportBatch {
  batchCode: string;
  importedByUserId: Types.ObjectId;
  importedByName: string;
  totalFiles: number;
  importedCount: number;
  duplicateCount: number;
  reviewCount: number;
  failedCount: number;
  status: 'Completed' | 'Partial' | 'Failed';
  items: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    status: 'Imported' | 'Duplicate' | 'Requires Review' | 'Failed';
    candidateId?: Types.ObjectId | null;
    message?: string;
  }>;
}

const ResumeImportBatchSchema = new Schema<IResumeImportBatch>(
  {
    batchCode: { type: String, required: true, trim: true, uppercase: true },
    importedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    importedByName: { type: String, required: true, trim: true },
    totalFiles: { type: Number, required: true, min: 1 },
    importedCount: { type: Number, default: 0 },
    duplicateCount: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Completed', 'Partial', 'Failed'],
      default: 'Completed',
    },
    items: [
      {
        fileName: { type: String, required: true },
        mimeType: { type: String, required: true },
        sizeBytes: { type: Number, required: true },
        status: {
          type: String,
          enum: ['Imported', 'Duplicate', 'Requires Review', 'Failed'],
          required: true,
        },
        candidateId: { type: Schema.Types.ObjectId, ref: 'Candidate', default: null },
        message: { type: String },
      },
    ],
  },
  { timestamps: true, collection: 'resume_import_batches' }
);

export interface ICandidateSavedView {
  name: string;
  ownerUserId: Types.ObjectId;
  visibility: 'Private' | 'Shared';
  filters: Record<string, unknown>;
}

const CandidateSavedViewSchema = new Schema<ICandidateSavedView>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    visibility: { type: String, enum: ['Private', 'Shared'], default: 'Private' },
    filters: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, collection: 'candidate_saved_views' }
);

export const TalentPoolModel =
  mongoose.models.TalentPool || mongoose.model<ITalentPool>('TalentPool', TalentPoolSchema);
export const ResumeImportBatchModel =
  mongoose.models.ResumeImportBatch ||
  mongoose.model<IResumeImportBatch>('ResumeImportBatch', ResumeImportBatchSchema);
export const CandidateSavedViewModel =
  mongoose.models.CandidateSavedView ||
  mongoose.model<ICandidateSavedView>('CandidateSavedView', CandidateSavedViewSchema);

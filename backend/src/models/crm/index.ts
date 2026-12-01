import mongoose, { Schema, Types } from 'mongoose';
import { ISO_DATE_VALIDATOR, SAFE_PAISE_VALIDATOR } from '../../validators/modelValidators.js';

export interface IProspectNote {
  noteId: string;
  authorId?: Types.ObjectId | null;
  authorName: string;
  text: string;
  createdAt: Date;
}

export interface IProspectVerificationHistory {
  action: string;
  performedBy: string;
  performedAt: Date;
  details?: string;
}

export interface IProspectDuplicateDetails {
  matchedRecordId?: Types.ObjectId | null;
  matchedRecordType?: 'Prospect' | 'Lead' | 'Client';
  matchedField?: 'email' | 'phone' | 'company' | 'website';
  matchedValue?: string;
  reason?: string;
  confidenceScore?: number;
}

export interface IProspect {
  _id?: Types.ObjectId;
  prospectCode: string;
  companyName: string;
  contactPerson: {
    name?: string;
    email?: string;
    phone?: string;
    alternatePhone?: string;
    designation?: string;
  };
  website?: string;
  industry?: string;
  location?: string;
  source: string;
  sourceDetails?: {
    formId?: Types.ObjectId | string | null;
    formName?: string;
    campaignName?: string;
    landingPageUrl?: string;
    referrer?: string;
  };
  serviceRequirement?: string;
  estimatedBudgetRupees?: number;
  status:
    | 'Pending'
    | 'Verified'
    | 'Rejected'
    | 'Converted to Lead'
    | 'Collected'
    | 'Under Review'
    | 'Potential Duplicate'
    | 'Archived';
  verificationStatus: 'Pending' | 'Verified' | 'Rejected' | 'Converted to Lead';
  verificationInfo?: {
    verifiedBy?: string;
    verifiedAt?: Date;
    notes?: string;
    decision?: string;
  };
  verificationHistory: IProspectVerificationHistory[];
  isDuplicate: boolean;
  duplicateStatus: 'None' | 'Possible' | 'Confirmed' | 'Resolved Unique';
  duplicateDetails?: IProspectDuplicateDetails;
  notes: IProspectNote[];
  normalizedEmail?: string;
  normalizedPhone?: string;
  assignedOwnerId?: Types.ObjectId | null;
  assignedOwnerName?: string;
  collectedById?: Types.ObjectId | null;
  collectedByName?: string;
  convertedLeadId?: Types.ObjectId | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const ProspectSchema = new Schema<IProspect>(
  {
    prospectCode: { type: String, required: true, trim: true, uppercase: true },
    companyName: { type: String, required: true, trim: true, maxlength: 180 },
    contactPerson: {
      name: { type: String, trim: true },
      email: { type: String, trim: true, lowercase: true },
      phone: { type: String, trim: true },
      alternatePhone: { type: String, trim: true },
      designation: { type: String, trim: true },
    },
    website: { type: String, trim: true },
    industry: { type: String, trim: true, default: 'Other' },
    location: { type: String, trim: true, default: 'Bengaluru, India' },
    source: { type: String, required: true, trim: true },
    sourceDetails: {
      formId: { type: Schema.Types.Mixed, default: null },
      formName: { type: String, trim: true },
      campaignName: { type: String, trim: true },
      landingPageUrl: { type: String, trim: true },
      referrer: { type: String, trim: true },
    },
    serviceRequirement: { type: String, trim: true },
    estimatedBudgetRupees: { type: Number, default: 0 },
    status: {
      type: String,
      required: true,
      enum: [
        'Pending',
        'Verified',
        'Rejected',
        'Converted to Lead',
        'Collected',
        'Under Review',
        'Potential Duplicate',
        'Archived',
      ],
      default: 'Pending',
    },
    verificationStatus: {
      type: String,
      required: true,
      enum: ['Pending', 'Verified', 'Rejected', 'Converted to Lead'],
      default: 'Pending',
    },
    verificationInfo: {
      verifiedBy: { type: String },
      verifiedAt: { type: Date },
      notes: { type: String },
      decision: { type: String },
    },
    verificationHistory: [
      {
        action: { type: String, required: true },
        performedBy: { type: String, required: true },
        performedAt: { type: Date, default: Date.now },
        details: { type: String },
      },
    ],
    isDuplicate: { type: Boolean, default: false },
    duplicateStatus: {
      type: String,
      enum: ['None', 'Possible', 'Confirmed', 'Resolved Unique'],
      default: 'None',
    },
    duplicateDetails: {
      matchedRecordId: { type: Schema.Types.ObjectId, default: null },
      matchedRecordType: { type: String },
      matchedField: { type: String },
      matchedValue: { type: String },
      reason: { type: String },
      confidenceScore: { type: Number, default: 0 },
    },
    notes: [
      {
        noteId: { type: String, required: true },
        authorId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
        authorName: { type: String, required: true },
        text: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    normalizedEmail: { type: String, trim: true, lowercase: true },
    normalizedPhone: { type: String, trim: true },
    assignedOwnerId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    assignedOwnerName: { type: String, trim: true },
    collectedById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    collectedByName: { type: String, trim: true },
    convertedLeadId: { type: Schema.Types.ObjectId, ref: 'Lead', default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'prospects' }
);

ProspectSchema.index(
  { prospectCode: 1 },
  { name: 'uniq_active_prospect_code', unique: true, partialFilterExpression: { isDeleted: false } }
);
ProspectSchema.index({ status: 1, assignedOwnerId: 1 }, { name: 'idx_prospect_status_owner' });
ProspectSchema.index({ verificationStatus: 1 }, { name: 'idx_prospect_verification_status' });
ProspectSchema.index({ isDuplicate: 1 }, { name: 'idx_prospect_is_duplicate' });
ProspectSchema.index({ normalizedEmail: 1 }, { name: 'idx_prospect_norm_email' });
ProspectSchema.index({ normalizedPhone: 1 }, { name: 'idx_prospect_norm_phone' });

// ==========================================
// FORMS MANAGEMENT SCHEMA & INTERFACES
// ==========================================
export interface ICollectionFormField {
  id: string;
  type:
    | 'single_line_text'
    | 'multi_line_text'
    | 'number'
    | 'email'
    | 'phone'
    | 'dropdown'
    | 'checkbox'
    | 'radio'
    | 'date_picker';
  label: string;
  placeholder?: string;
  required: boolean;
  width: '50%' | '100%';
  options?: string[];
  helpText?: string;
  defaultValue?: string;
  mappingField:
    | 'contactName'
    | 'email'
    | 'phone'
    | 'companyName'
    | 'designation'
    | 'website'
    | 'location'
    | 'serviceRequirement'
    | 'notes'
    | 'budget'
    | 'custom';
  displayOrder: number;
}

export interface ICollectionFormSettings {
  successMessage: string;
  redirectUrl?: string;
  assignedSourceId?: string;
  sourceName?: string;
  defaultOwnerId?: Types.ObjectId | null;
  defaultOwnerName?: string;
  duplicateHandling: 'flag_as_duplicate' | 'reject' | 'update_existing';
  submitButtonText: string;
}

export interface ICollectionForm {
  _id?: Types.ObjectId;
  formId: string;
  title: string;
  slug: string;
  description?: string;
  purpose: string;
  status: 'Draft' | 'Active' | 'Inactive' | 'Archived';
  fields: ICollectionFormField[];
  settings: ICollectionFormSettings;
  submissionsCount: number;
  createdById?: Types.ObjectId | null;
  createdByName?: string;
  publishedAt?: Date | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const CollectionFormSchema = new Schema<ICollectionForm>(
  {
    formId: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true },
    purpose: { type: String, required: true, trim: true, default: 'General Enquiry' },
    status: {
      type: String,
      required: true,
      enum: ['Draft', 'Active', 'Inactive', 'Archived'],
      default: 'Active',
    },
    fields: [
      {
        id: { type: String, required: true },
        type: {
          type: String,
          required: true,
          enum: [
            'single_line_text',
            'multi_line_text',
            'number',
            'email',
            'phone',
            'dropdown',
            'checkbox',
            'radio',
            'date_picker',
          ],
        },
        label: { type: String, required: true, trim: true },
        placeholder: { type: String, trim: true },
        required: { type: Boolean, default: false },
        width: { type: String, enum: ['50%', '100%'], default: '100%' },
        options: [{ type: String, trim: true }],
        helpText: { type: String, trim: true },
        defaultValue: { type: String },
        mappingField: {
          type: String,
          enum: [
            'contactName',
            'email',
            'phone',
            'companyName',
            'designation',
            'website',
            'location',
            'serviceRequirement',
            'notes',
            'budget',
            'custom',
          ],
          default: 'custom',
        },
        displayOrder: { type: Number, default: 0 },
      },
    ],
    settings: {
      successMessage: {
        type: String,
        default: 'Thank you! Your information has been received successfully.',
      },
      redirectUrl: { type: String, trim: true },
      assignedSourceId: { type: String },
      sourceName: { type: String, default: 'Website Forms' },
      defaultOwnerId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
      defaultOwnerName: { type: String },
      duplicateHandling: {
        type: String,
        enum: ['flag_as_duplicate', 'reject', 'update_existing'],
        default: 'flag_as_duplicate',
      },
      submitButtonText: { type: String, default: 'Submit' },
    },
    submissionsCount: { type: Number, default: 0 },
    createdById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    createdByName: { type: String },
    publishedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'collection_forms' }
);

CollectionFormSchema.index(
  { formId: 1 },
  { name: 'uniq_active_collection_form_id', unique: true, partialFilterExpression: { isDeleted: false } }
);
CollectionFormSchema.index(
  { slug: 1 },
  { name: 'uniq_active_collection_form_slug', unique: true, partialFilterExpression: { isDeleted: false } }
);

// ==========================================
// CAPTURE SOURCES SCHEMA & INTERFACES
// ==========================================
export interface ICaptureSource {
  _id?: Types.ObjectId;
  sourceId: string;
  name: string;
  type:
    | 'meta_ads'
    | 'website'
    | 'embedded'
    | 'link'
    | 'qr'
    | 'landing_page'
    | 'linkedin'
    | 'referral'
    | 'campaign'
    | 'manual'
    | 'api';
  description: string;
  status: 'Active' | 'Inactive';
  prospectsCount: number;
  config?: {
    formId?: string;
    landingPageUrl?: string;
    apiKey?: string;
    webhookSecret?: string;
    qrCodeDataUrl?: string;
    embedCode?: string;
    publicUrl?: string;
  };
  defaultOwnerId?: Types.ObjectId | null;
  defaultOwnerName?: string;
  isDeleted: boolean;
  deletedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const CaptureSourceSchema = new Schema<ICaptureSource>(
  {
    sourceId: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: [
        'meta_ads',
        'website',
        'embedded',
        'link',
        'qr',
        'landing_page',
        'linkedin',
        'referral',
        'campaign',
        'manual',
        'api',
      ],
    },
    description: { type: String, required: true, trim: true },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
    prospectsCount: { type: Number, default: 0 },
    config: {
      formId: { type: String },
      landingPageUrl: { type: String },
      apiKey: { type: String },
      webhookSecret: { type: String },
      qrCodeDataUrl: { type: String },
      embedCode: { type: String },
      publicUrl: { type: String },
    },
    defaultOwnerId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    defaultOwnerName: { type: String },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'capture_sources' }
);

CaptureSourceSchema.index(
  { sourceId: 1 },
  { name: 'uniq_active_capture_source_id', unique: true, partialFilterExpression: { isDeleted: false } }
);

// ==========================================
// IMPORT JOBS SCHEMA & INTERFACES
// ==========================================
export interface IImportJob {
  _id?: Types.ObjectId;
  jobId: string;
  filename: string;
  totalRows: number;
  validRows: number;
  importedRows: number;
  skippedRows: number;
  failedRows: number;
  duplicateRows: number;
  status: 'Pending' | 'Processing' | 'Completed' | 'Failed';
  fieldMapping: Record<string, string>;
  errors?: Array<{ row: number; error: string; data?: any }>;
  importedById?: Types.ObjectId | null;
  importedByName?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const ImportJobSchema = new Schema<IImportJob>(
  {
    jobId: { type: String, required: true, trim: true, uppercase: true },
    filename: { type: String, required: true },
    totalRows: { type: Number, default: 0 },
    validRows: { type: Number, default: 0 },
    importedRows: { type: Number, default: 0 },
    skippedRows: { type: Number, default: 0 },
    failedRows: { type: Number, default: 0 },
    duplicateRows: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Pending', 'Processing', 'Completed', 'Failed'],
      default: 'Completed',
    },
    fieldMapping: { type: Map, of: String },
    errors: [
      {
        row: { type: Number },
        error: { type: String },
        data: { type: Schema.Types.Mixed },
      },
    ],
    importedById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    importedByName: { type: String },
  },
  { timestamps: true, collection: 'data_import_jobs' }
);

ImportJobSchema.index({ jobId: 1 }, { name: 'uniq_import_job_id', unique: true });

export interface ILeadTask {
  taskId: string;
  title: string;
  dueDate?: string;
  status: 'Open' | 'In Progress' | 'Completed';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  assignedEmployeeId?: Types.ObjectId | null;
  assignedEmployeeName?: string;
  completedAt?: Date | null;
}

export interface ILeadNote {
  noteId: string;
  authorEmployeeId?: Types.ObjectId | null;
  authorName: string;
  authorAvatarUrl?: string;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ILeadAttachment {
  attachmentId: string;
  name: string;
  fileType: 'pdf' | 'pptx' | 'xlsx' | 'docx' | 'image' | 'other';
  sizeBytes: number;
  url: string;
  uploadedAt: Date;
}

export interface ILeadRelatedPerson {
  employeeId?: Types.ObjectId | null;
  name: string;
  designation: string;
  avatarUrl?: string;
  roleTag: 'Owner' | 'Team';
}

export interface ILeadScores {
  lifetimeScore: number;
  engagementScore: number;
  qualityScore: number; // 0 to 10
  intentScore: number; // 0 to 100
  fitScore: number; // 0 to 100
  activityScore: number; // 0 to 100
  classification: 'Hot' | 'Warm' | 'Cold';
  qualityLevel: 'Hot' | 'High' | 'Medium' | 'Low';
  lastCalculatedAt: Date;
}

export interface ILeadScoreBreakdown {
  intentPercent: number;
  engagementPercent: number;
  fitPercent: number;
  activityPercent: number;
  activitiesContribution: Array<{
    activityType: string;
    points: number;
    timestamp: Date;
  }>;
  qualityCriteriaBreakdown: Array<{
    criterion: string;
    weight: number;
    score: number;
    weightedScore: number;
  }>;
}

export interface ILeadPipeline {
  stage: string;
  probability: number;
  expectedValuePaise: number;
  expectedCloseDate?: string;
}

export interface ILeadFollowUp {
  scheduledAt?: Date | null;
  note?: string;
  isCompleted: boolean;
  completedAt?: Date | null;
}

export interface ILead {
  _id?: Types.ObjectId;
  leadCode: string;
  originatingProspectId?: Types.ObjectId | null;
  companyName: string;
  contactPerson: {
    name: string;
    email?: string;
    phone?: string;
    designation?: string;
    alternatePhone?: string;
  };
  website?: string;
  location?: string;
  serviceInterest?: string;
  source: string;
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  status: 'New' | 'Contacted' | 'Interested' | 'Follow-up' | 'Negotiation' | 'Won' | 'Lost';
  assignedTo?: Types.ObjectId | null;
  assignedTeamId?: Types.ObjectId | null;
  budget?: {
    minPaise?: number;
    maxPaise?: number;
    currency: string;
  };
  teamSize?: string;
  requirements?: string[];
  scores: ILeadScores;
  scoreBreakdown: ILeadScoreBreakdown;
  pipeline?: ILeadPipeline;
  nextFollowUpAt?: Date | null;
  nextFollowUp?: ILeadFollowUp;
  openTasks: ILeadTask[];
  notes: ILeadNote[];
  attachments: ILeadAttachment[];
  relatedPeople: ILeadRelatedPerson[];
  convertedDealId?: Types.ObjectId | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const LeadSchema = new Schema<ILead>(
  {
    leadCode: { type: String, required: true, trim: true, uppercase: true },
    originatingProspectId: { type: Schema.Types.ObjectId, ref: 'Prospect', default: null },
    companyName: { type: String, required: true, trim: true, maxlength: 180 },
    contactPerson: {
      name: { type: String, required: true, trim: true },
      email: { type: String, trim: true, lowercase: true },
      phone: { type: String, trim: true },
      designation: { type: String, trim: true },
      alternatePhone: { type: String, trim: true },
    },
    website: { type: String, trim: true },
    location: { type: String, trim: true },
    serviceInterest: { type: String, trim: true },
    source: { type: String, required: true, trim: true },
    priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
    status: {
      type: String,
      required: true,
      enum: ['New', 'Contacted', 'Interested', 'Follow-up', 'Negotiation', 'Won', 'Lost'],
      default: 'New',
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    assignedTeamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    budget: {
      minPaise: { type: Number, default: 0 },
      maxPaise: { type: Number, default: 0 },
      currency: { type: String, default: 'INR' },
    },
    teamSize: { type: String, trim: true },
    requirements: { type: [String], default: [] },
    scores: {
      lifetimeScore: { type: Number, default: 0 },
      engagementScore: { type: Number, default: 0 },
      qualityScore: { type: Number, default: 0, min: 0, max: 10 },
      intentScore: { type: Number, default: 0, min: 0, max: 100 },
      fitScore: { type: Number, default: 0, min: 0, max: 100 },
      activityScore: { type: Number, default: 0, min: 0, max: 100 },
      classification: { type: String, enum: ['Hot', 'Warm', 'Cold'], default: 'Cold' },
      qualityLevel: { type: String, enum: ['Hot', 'High', 'Medium', 'Low'], default: 'Low' },
      lastCalculatedAt: { type: Date, default: Date.now },
    },
    scoreBreakdown: {
      intentPercent: { type: Number, default: 0 },
      engagementPercent: { type: Number, default: 0 },
      fitPercent: { type: Number, default: 0 },
      activityPercent: { type: Number, default: 0 },
      activitiesContribution: {
        type: [
          {
            activityType: String,
            points: Number,
            timestamp: { type: Date, default: Date.now },
          },
        ],
        default: [],
      },
      qualityCriteriaBreakdown: {
        type: [
          {
            criterion: String,
            weight: Number,
            score: Number,
            weightedScore: Number,
          },
        ],
        default: [],
      },
    },
    pipeline: {
      stage: { type: String, default: 'Qualification' },
      probability: { type: Number, default: 20 },
      expectedValuePaise: { type: Number, default: 0 },
      expectedCloseDate: { type: String },
    },
    nextFollowUpAt: { type: Date, default: null },
    nextFollowUp: {
      scheduledAt: { type: Date, default: null },
      note: { type: String, trim: true },
      isCompleted: { type: Boolean, default: false },
      completedAt: { type: Date, default: null },
    },
    openTasks: {
      type: [
        {
          taskId: { type: String, required: true },
          title: { type: String, required: true, trim: true },
          dueDate: { type: String },
          status: { type: String, enum: ['Open', 'In Progress', 'Completed'], default: 'Open' },
          priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
          assignedEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
          assignedEmployeeName: { type: String },
          completedAt: { type: Date, default: null },
        },
      ],
      default: [],
    },
    notes: {
      type: [
        {
          noteId: { type: String, required: true },
          authorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
          authorName: { type: String, required: true },
          authorAvatarUrl: { type: String },
          text: { type: String, required: true },
          createdAt: { type: Date, default: Date.now },
          updatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    attachments: {
      type: [
        {
          attachmentId: { type: String, required: true },
          name: { type: String, required: true },
          fileType: {
            type: String,
            enum: ['pdf', 'pptx', 'xlsx', 'docx', 'image', 'other'],
            default: 'other',
          },
          sizeBytes: { type: Number, default: 0 },
          url: { type: String, default: '#' },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    relatedPeople: {
      type: [
        {
          employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
          name: { type: String, required: true },
          designation: { type: String, required: true },
          avatarUrl: { type: String },
          roleTag: { type: String, enum: ['Owner', 'Team'], default: 'Team' },
        },
      ],
      default: [],
    },
    convertedDealId: { type: Schema.Types.ObjectId, ref: 'Deal', default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'leads' }
);

LeadSchema.index(
  { leadCode: 1 },
  { name: 'uniq_active_lead_code', unique: true, partialFilterExpression: { isDeleted: false } }
);
LeadSchema.index({ assignedTo: 1, status: 1 }, { name: 'idx_lead_owner_status' });
LeadSchema.index({ assignedTeamId: 1, status: 1 }, { name: 'idx_lead_team_status' });
LeadSchema.index({ 'scores.lifetimeScore': -1 }, { name: 'idx_lead_scores_lifetime' });
LeadSchema.index({ 'scores.classification': 1 }, { name: 'idx_lead_scores_class' });
LeadSchema.index({ 'scores.qualityLevel': 1 }, { name: 'idx_lead_scores_quality' });
LeadSchema.index({ nextFollowUpAt: 1 }, { name: 'idx_lead_next_follow_up' });
LeadSchema.index({ createdAt: -1 }, { name: 'idx_lead_created_at' });

export interface ILeadActivity {
  leadId: Types.ObjectId;
  activityType: string;
  outcome?: string;
  summary: string;
  detailedNotes?: string;
  authorEmployeeId: Types.ObjectId;
  authorName?: string;
  previousStatus?: string;
  newStatus?: string;
  scoreImpact?: number;
  createdAt: Date;
  updatedAt: Date;
}

const LeadActivitySchema = new Schema<ILeadActivity>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', required: true },
    activityType: { type: String, required: true, trim: true },
    outcome: { type: String, trim: true },
    summary: { type: String, required: true, trim: true, maxlength: 500 },
    detailedNotes: { type: String, trim: true },
    authorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    authorName: { type: String, trim: true },
    previousStatus: { type: String },
    newStatus: { type: String },
    scoreImpact: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'lead_activities' }
);

LeadActivitySchema.index({ leadId: 1, createdAt: -1 }, { name: 'idx_lead_activity_timeline' });

export interface ILeadScoringConfig {
  configKey: string;
  version: number;
  activityPoints: Array<{
    activityType: string;
    points: number;
    isActive: boolean;
  }>;
  engagementWindowDays: number;
  qualityCriteria: Array<{
    key: string;
    label: string;
    weightPercent: number;
  }>;
  thresholds: {
    hotLifetimeScore: number;
    warmLifetimeScore: number;
    hotEngagementScore: number;
    warmEngagementScore: number;
  };
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const LeadScoringConfigSchema = new Schema<ILeadScoringConfig>(
  {
    configKey: { type: String, required: true, unique: true, default: 'default_lead_scoring' },
    version: { type: Number, required: true, default: 1 },
    activityPoints: {
      type: [
        {
          activityType: { type: String, required: true },
          points: { type: Number, required: true },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [
        { activityType: 'Demo attended', points: 25, isActive: true },
        { activityType: 'Proposal requested', points: 20, isActive: true },
        { activityType: 'Meeting attended', points: 15, isActive: true },
        { activityType: 'Form submitted', points: 10, isActive: true },
        { activityType: 'Phone conversation completed', points: 8, isActive: true },
        { activityType: 'Call completed', points: 8, isActive: true },
        { activityType: 'Link clicked', points: 5, isActive: true },
        { activityType: 'Note added', points: 3, isActive: true },
        { activityType: 'Email sent', points: 2, isActive: true },
        { activityType: 'Email opened', points: 2, isActive: true },
        { activityType: 'Website visit', points: 2, isActive: true },
        { activityType: 'Email unsubscribed', points: -20, isActive: true },
      ],
    },
    engagementWindowDays: { type: Number, required: true, default: 30 },
    qualityCriteria: {
      type: [
        {
          key: { type: String, required: true },
          label: { type: String, required: true },
          weightPercent: { type: Number, required: true },
        },
      ],
      default: [
        { key: 'budgetFit', label: 'Budget Fit', weightPercent: 30 },
        { key: 'serviceFit', label: 'Service Fit', weightPercent: 25 },
        { key: 'decisionMakerFit', label: 'Decision Maker Fit', weightPercent: 20 },
        { key: 'timelineFit', label: 'Timeline Fit', weightPercent: 15 },
        { key: 'companyFit', label: 'Company Fit', weightPercent: 10 },
      ],
    },
    thresholds: {
      hotLifetimeScore: { type: Number, default: 80 },
      warmLifetimeScore: { type: Number, default: 50 },
      hotEngagementScore: { type: Number, default: 25 },
      warmEngagementScore: { type: Number, default: 10 },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'lead_scoring_configs' }
);

export interface IDailyUpdateTracking {
  employeeId: Types.ObjectId;
  trackingDate: string;
  hasSubmittedUpdate: boolean;
  submittedAt?: Date | null;
  leadsUpdatedCount: number;
}

const DailyUpdateTrackingSchema = new Schema<IDailyUpdateTracking>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    trackingDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    hasSubmittedUpdate: { type: Boolean, default: false },
    submittedAt: { type: Date, default: null },
    leadsUpdatedCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, collection: 'daily_update_tracking' }
);

DailyUpdateTrackingSchema.index(
  { employeeId: 1, trackingDate: 1 },
  { name: 'uniq_daily_update_emp_date', unique: true }
);

export interface IClientContact {
  fullName: string;
  designation?: string;
  email: string;
  phone: string;
  isPrimary: boolean;
}

export interface IClientTask {
  taskId: string;
  title: string;
  dueDate?: string;
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  status: 'Pending' | 'Completed';
  assignedToName?: string;
  completedAt?: Date | null;
}

export interface IClientNote {
  noteId: string;
  authorName: string;
  authorId?: Types.ObjectId | null;
  text: string;
  createdAt: Date;
}

export interface IClientDocument {
  documentId: string;
  name: string;
  fileType: string;
  sizeBytes: number;
  uploadedAt: Date;
  uploadedByName: string;
  url?: string;
}

export interface IClientActivity {
  activityId: string;
  type: string;
  title: string;
  description?: string;
  performedByName: string;
  performedById?: Types.ObjectId | null;
  timestamp: Date;
}

export interface IClient {
  clientCode: string;
  companyName: string;
  accountType: 'Customer' | 'Prospect' | 'Key Account' | 'Partner' | 'Vendor' | 'Others';
  industry: string;
  website?: string;
  gstin?: string;
  location: string;
  status: 'Onboarding' | 'Active' | 'On Hold' | 'Inactive' | 'Archived';
  accountHealth: 'Healthy' | 'At Risk' | 'Needs Attention';
  healthScore?: number;
  accountOwnerName?: string;
  accountManagerId?: Types.ObjectId | null;
  originatingDealId?: Types.ObjectId | null;
  annualContractValueRupees?: number;
  renewalDate?: string;
  renewalStatus?: 'Upcoming' | 'Due' | 'Renewed' | 'Overdue' | 'None';
  isKeyAccount?: boolean;
  contacts: Array<IClientContact>;
  tasks: Array<IClientTask>;
  notes: Array<IClientNote>;
  documents: Array<IClientDocument>;
  activities: Array<IClientActivity>;
  requirementsSummary?: string;
  description?: string;
  billingAddress?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  lastActivityAt?: Date;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const ClientSchema = new Schema<IClient>(
  {
    clientCode: { type: String, required: true, trim: true, uppercase: true },
    companyName: { type: String, required: true, trim: true, maxlength: 180 },
    accountType: {
      type: String,
      required: true,
      enum: ['Customer', 'Prospect', 'Key Account', 'Partner', 'Vendor', 'Others'],
      default: 'Customer',
    },
    industry: { type: String, required: true, trim: true, default: 'Technology' },
    website: { type: String, trim: true },
    gstin: { type: String, trim: true, uppercase: true },
    location: { type: String, required: true, trim: true, default: 'Bengaluru, KA' },
    status: {
      type: String,
      required: true,
      enum: ['Onboarding', 'Active', 'On Hold', 'Inactive', 'Archived'],
      default: 'Onboarding',
    },
    accountHealth: {
      type: String,
      required: true,
      enum: ['Healthy', 'At Risk', 'Needs Attention'],
      default: 'Healthy',
    },
    healthScore: { type: Number, default: 85, min: 0, max: 100 },
    accountOwnerName: { type: String, trim: true, default: 'Aman Sharma' },
    accountManagerId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    originatingDealId: { type: Schema.Types.ObjectId, ref: 'Deal', default: null },
    annualContractValueRupees: { type: Number, default: 0, min: 0 },
    renewalDate: { type: String, default: null },
    renewalStatus: {
      type: String,
      enum: ['Upcoming', 'Due', 'Renewed', 'Overdue', 'None'],
      default: 'None',
    },
    isKeyAccount: { type: Boolean, default: false },
    contacts: {
      type: [
        {
          fullName: { type: String, required: true, trim: true },
          designation: { type: String, trim: true },
          email: { type: String, required: true, trim: true, lowercase: true },
          phone: { type: String, required: true, trim: true },
          isPrimary: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    tasks: {
      type: [
        {
          taskId: { type: String, required: true },
          title: { type: String, required: true, trim: true },
          dueDate: { type: String },
          priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
          status: { type: String, enum: ['Pending', 'Completed'], default: 'Pending' },
          assignedToName: { type: String },
          completedAt: { type: Date, default: null },
        },
      ],
      default: [],
    },
    notes: {
      type: [
        {
          noteId: { type: String, required: true },
          authorName: { type: String, required: true },
          authorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
          text: { type: String, required: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    documents: {
      type: [
        {
          documentId: { type: String, required: true },
          name: { type: String, required: true },
          fileType: { type: String, default: 'pdf' },
          sizeBytes: { type: Number, default: 0 },
          uploadedAt: { type: Date, default: Date.now },
          uploadedByName: { type: String, default: 'System' },
          url: { type: String },
        },
      ],
      default: [],
    },
    activities: {
      type: [
        {
          activityId: { type: String, required: true },
          type: { type: String, default: 'General' },
          title: { type: String, required: true },
          description: { type: String },
          performedByName: { type: String, required: true },
          performedById: { type: Schema.Types.ObjectId, ref: 'User', default: null },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    requirementsSummary: { type: String, trim: true },
    description: { type: String, trim: true },
    billingAddress: {
      street: String,
      city: String,
      state: String,
      postalCode: String,
      country: { type: String, default: 'India' },
    },
    lastActivityAt: { type: Date, default: Date.now },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'clients' }
);

ClientSchema.index(
  { clientCode: 1 },
  { name: 'uniq_active_client_code', unique: true, partialFilterExpression: { isDeleted: false } }
);
ClientSchema.index({ accountManagerId: 1, status: 1 }, { name: 'idx_client_manager_status' });

export interface IDealTask {
  taskId: string;
  title: string;
  dueDate?: string;
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  status: 'Pending' | 'Completed';
  assignedToName?: string;
  completedAt?: Date | null;
}

export interface IDealNote {
  noteId: string;
  authorName: string;
  authorId?: Types.ObjectId | null;
  text: string;
  createdAt: Date;
}

export interface IDealDocument {
  docId: string;
  name: string;
  fileUrl: string;
  fileType?: string;
  fileSizeBytes?: number;
  uploadedByName: string;
  uploadedAt: Date;
}

export interface IDealStageHistory {
  fromStage: string;
  toStage: string;
  changedByName: string;
  changedById?: Types.ObjectId | null;
  changedAt: Date;
  notes?: string;
}

export interface IDeal {
  dealCode: string;
  title: string;
  companyName?: string;
  contactPerson?: {
    name?: string;
    email?: string;
    phone?: string;
    designation?: string;
  };
  serviceType: string;
  pipeline: string;
  leadId?: Types.ObjectId | null;
  clientId?: Types.ObjectId | null;
  convertedClientId?: Types.ObjectId | null;
  ownerId: Types.ObjectId;
  ownerName?: string;
  assignedTeamId?: Types.ObjectId | null;
  stage: 'Qualification' | 'Discovery' | 'Proposal' | 'Proposal Sent' | 'Negotiation' | 'Won' | 'Closed Won' | 'Lost' | 'Closed Lost';
  status: 'Open' | 'Won' | 'Lost';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  currency: 'INR';
  expectedValuePaise: number;
  probability: number;
  weightedValuePaise: number;
  expectedCloseDate?: string;
  actualCloseDate?: Date | null;
  wonAt?: Date | null;
  lostReason?: string;
  /** Stable key for a create-and-link handoff so a retried request cannot create a second client. */
  handoffIdempotencyKey?: string | null;
  source?: string;
  description?: string;
  requirements?: string;
  tasks: IDealTask[];
  notes: IDealNote[];
  documents: IDealDocument[];
  stageHistory: IDealStageHistory[];
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const DealSchema = new Schema<IDeal>(
  {
    dealCode: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    companyName: { type: String, trim: true },
    contactPerson: {
      name: { type: String, trim: true },
      email: { type: String, trim: true, lowercase: true },
      phone: { type: String, trim: true },
      designation: { type: String, trim: true },
    },
    serviceType: { type: String, default: 'CRM / SaaS', trim: true },
    pipeline: { type: String, default: 'Enterprise Sales', trim: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', default: null },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
    convertedClientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
    ownerId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    ownerName: { type: String, trim: true },
    assignedTeamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    stage: {
      type: String,
      required: true,
      enum: [
        'Qualification',
        'Discovery',
        'Proposal',
        'Proposal Sent',
        'Negotiation',
        'Won',
        'Closed Won',
        'Lost',
        'Closed Lost',
      ],
      default: 'Qualification',
    },
    status: {
      type: String,
      enum: ['Open', 'Won', 'Lost'],
      default: 'Open',
    },
    priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    expectedValuePaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    probability: { type: Number, min: 0, max: 100, default: 20 },
    weightedValuePaise: { type: Number, default: 0 },
    expectedCloseDate: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || ISO_DATE_VALIDATOR.validator(v),
        message: ISO_DATE_VALIDATOR.message,
      },
    },
    actualCloseDate: { type: Date, default: null },
    wonAt: { type: Date, default: null },
    lostReason: { type: String, trim: true },
    handoffIdempotencyKey: { type: String, trim: true, default: null },
    source: { type: String, default: 'Direct Inbound' },
    description: { type: String, trim: true },
    requirements: { type: String, trim: true },
    tasks: [
      {
        taskId: { type: String, required: true },
        title: { type: String, required: true, trim: true },
        dueDate: { type: String },
        priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
        status: { type: String, enum: ['Pending', 'Completed'], default: 'Pending' },
        assignedToName: { type: String },
        completedAt: { type: Date, default: null },
      },
    ],
    notes: [
      {
        noteId: { type: String, required: true },
        authorName: { type: String, required: true },
        authorId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
        text: { type: String, required: true, trim: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    documents: [
      {
        docId: { type: String, required: true },
        name: { type: String, required: true, trim: true },
        fileUrl: { type: String, required: true },
        fileType: { type: String },
        fileSizeBytes: { type: Number },
        uploadedByName: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    stageHistory: [
      {
        fromStage: { type: String, required: true },
        toStage: { type: String, required: true },
        changedByName: { type: String, required: true },
        changedById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
        changedAt: { type: Date, default: Date.now },
        notes: { type: String },
      },
    ],
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'deals' }
);

DealSchema.index(
  { dealCode: 1 },
  { name: 'uniq_active_deal_code', unique: true, partialFilterExpression: { isDeleted: false } }
);
DealSchema.index(
  { handoffIdempotencyKey: 1 },
  {
    name: 'uniq_deal_handoff_key',
    unique: true,
    partialFilterExpression: { handoffIdempotencyKey: { $type: 'string' } },
  }
);
DealSchema.index({ ownerId: 1, stage: 1 }, { name: 'idx_deal_owner_stage' });
DealSchema.index({ assignedTeamId: 1, stage: 1 }, { name: 'idx_deal_team_stage' });

export interface IDealActivity {
  dealId: Types.ObjectId;
  actorEmployeeId: Types.ObjectId;
  activityType: string;
  discussionOutcome?: string;
  action: string;
  notes?: string;
}

const DealActivitySchema = new Schema<IDealActivity>(
  {
    dealId: { type: Schema.Types.ObjectId, ref: 'Deal', required: true },
    actorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    activityType: { type: String, required: true },
    discussionOutcome: { type: String },
    action: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true, collection: 'deal_activities' }
);

DealActivitySchema.index({ dealId: 1, createdAt: -1 }, { name: 'idx_deal_activity_timeline' });

export const ProspectModel =
  mongoose.models.Prospect || mongoose.model<IProspect>('Prospect', ProspectSchema);
export const CollectionFormModel =
  mongoose.models.CollectionForm ||
  mongoose.model<ICollectionForm>('CollectionForm', CollectionFormSchema);
export const CaptureSourceModel =
  mongoose.models.CaptureSource ||
  mongoose.model<ICaptureSource>('CaptureSource', CaptureSourceSchema);
export const ImportJobModel =
  mongoose.models.ImportJob || mongoose.model<IImportJob>('ImportJob', ImportJobSchema);
export const LeadModel = mongoose.models.Lead || mongoose.model<ILead>('Lead', LeadSchema);
export const LeadActivityModel =
  mongoose.models.LeadActivity ||
  mongoose.model<ILeadActivity>('LeadActivity', LeadActivitySchema);
export const DailyUpdateTrackingModel =
  mongoose.models.DailyUpdateTracking ||
  mongoose.model<IDailyUpdateTracking>('DailyUpdateTracking', DailyUpdateTrackingSchema);
export const ClientModel =
  mongoose.models.Client || mongoose.model<IClient>('Client', ClientSchema);
export const DealModel = mongoose.models.Deal || mongoose.model<IDeal>('Deal', DealSchema);
export const DealActivityModel =
  mongoose.models.DealActivity ||
  mongoose.model<IDealActivity>('DealActivity', DealActivitySchema);
export const LeadScoringConfigModel =
  mongoose.models.LeadScoringConfig ||
  mongoose.model<ILeadScoringConfig>('LeadScoringConfig', LeadScoringConfigSchema);

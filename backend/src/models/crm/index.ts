import mongoose, { Schema, Types } from 'mongoose';
import { ISO_DATE_VALIDATOR, SAFE_PAISE_VALIDATOR } from '../../validators/modelValidators.js';

export interface IProspect {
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
  industry: string;
  source: string;
  status:
    | 'Collected'
    | 'Under Review'
    | 'Verified'
    | 'Converted to Lead'
    | 'Potential Duplicate'
    | 'Rejected'
    | 'Archived';
  normalizedEmail?: string;
  normalizedPhone?: string;
  assignedOwnerId?: Types.ObjectId | null;
  convertedLeadId?: Types.ObjectId | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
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
    industry: { type: String, required: true, trim: true },
    source: { type: String, required: true, trim: true },
    status: {
      type: String,
      required: true,
      enum: [
        'Collected',
        'Under Review',
        'Verified',
        'Converted to Lead',
        'Potential Duplicate',
        'Rejected',
        'Archived',
      ],
      default: 'Collected',
    },
    normalizedEmail: { type: String, trim: true, lowercase: true },
    normalizedPhone: { type: String, trim: true },
    assignedOwnerId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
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
ProspectSchema.index({ normalizedEmail: 1 }, { name: 'idx_prospect_norm_email' });

export interface ILead {
  leadCode: string;
  originatingProspectId?: Types.ObjectId | null;
  companyName: string;
  contactPerson: {
    name: string;
    email?: string;
    phone?: string;
    designation?: string;
  };
  serviceInterest?: string;
  source: string;
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  status: 'New' | 'Contacted' | 'Interested' | 'Follow-up' | 'Negotiation' | 'Won' | 'Lost';
  assignedTo?: Types.ObjectId | null;
  assignedTeamId?: Types.ObjectId | null;
  nextFollowUpAt?: Date | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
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
    },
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
    nextFollowUpAt: { type: Date, default: null },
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

export interface ILeadActivity {
  leadId: Types.ObjectId;
  activityType: string;
  outcome?: string;
  summary: string;
  detailedNotes?: string;
  authorEmployeeId: Types.ObjectId;
  previousStatus?: string;
  newStatus?: string;
}

const LeadActivitySchema = new Schema<ILeadActivity>(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', required: true },
    activityType: { type: String, required: true, trim: true },
    outcome: { type: String, trim: true },
    summary: { type: String, required: true, trim: true, maxlength: 500 },
    detailedNotes: { type: String, trim: true },
    authorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    previousStatus: { type: String },
    newStatus: { type: String },
  },
  { timestamps: true, collection: 'lead_activities' }
);

LeadActivitySchema.index({ leadId: 1, createdAt: -1 }, { name: 'idx_lead_activity_timeline' });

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

export interface IClient {
  clientCode: string;
  companyName: string;
  industry?: string;
  website?: string;
  gstin?: string;
  status: 'Onboarding' | 'Active' | 'On Hold' | 'Inactive' | 'Archived';
  accountManagerId?: Types.ObjectId | null;
  originatingDealId?: Types.ObjectId | null;
  contacts: Array<{
    fullName: string;
    designation?: string;
    email: string;
    phone: string;
    isPrimary: boolean;
  }>;
  billingAddress?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const ClientSchema = new Schema<IClient>(
  {
    clientCode: { type: String, required: true, trim: true, uppercase: true },
    companyName: { type: String, required: true, trim: true, maxlength: 180 },
    industry: { type: String, trim: true },
    website: { type: String, trim: true },
    gstin: { type: String, trim: true, uppercase: true },
    status: {
      type: String,
      required: true,
      enum: ['Onboarding', 'Active', 'On Hold', 'Inactive', 'Archived'],
      default: 'Onboarding',
    },
    accountManagerId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    originatingDealId: { type: Schema.Types.ObjectId, ref: 'Deal', default: null },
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
    billingAddress: {
      street: String,
      city: String,
      state: String,
      postalCode: String,
      country: { type: String, default: 'India' },
    },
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

export interface IDeal {
  dealCode: string;
  title: string;
  leadId?: Types.ObjectId | null;
  clientId?: Types.ObjectId | null;
  convertedClientId?: Types.ObjectId | null;
  ownerId: Types.ObjectId;
  assignedTeamId?: Types.ObjectId | null;
  stage: 'Qualification' | 'Discovery' | 'Proposal' | 'Negotiation' | 'Won' | 'Lost';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  currency: 'INR';
  expectedValuePaise: number;
  probability: number;
  expectedCloseDate?: string;
  wonAt?: Date | null;
  lostReason?: string;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const DealSchema = new Schema<IDeal>(
  {
    dealCode: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', default: null },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
    convertedClientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
    ownerId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    assignedTeamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    stage: {
      type: String,
      required: true,
      enum: ['Qualification', 'Discovery', 'Proposal', 'Negotiation', 'Won', 'Lost'],
      default: 'Qualification',
    },
    priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    expectedValuePaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    probability: { type: Number, min: 0, max: 100, default: 20 },
    expectedCloseDate: {
      type: String,
      validate: {
        validator: (v: string | undefined) => !v || ISO_DATE_VALIDATOR.validator(v),
        message: ISO_DATE_VALIDATOR.message,
      },
    },
    wonAt: { type: Date, default: null },
    lostReason: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'deals' }
);

DealSchema.index(
  { dealCode: 1 },
  { name: 'uniq_active_deal_code', unique: true, partialFilterExpression: { isDeleted: false } }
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

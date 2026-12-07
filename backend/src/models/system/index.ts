import mongoose, { Schema, Types } from 'mongoose';
import { ISO_DATE_VALIDATOR, TIME_HHMM_VALIDATOR } from '../../validators/modelValidators.js';

export interface ISystemSettings {
  settingsKey: string;
  version: number;
  effectiveFrom: Date;
  companyProfile: {
    displayName: string;
    legalName: string;
    email: string;
    phone: string;
    website?: string;
    registeredAddress: string;
    officeAddress: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    description?: string;
  };
  branding: {
    companyName: string;
    appDisplayName: string;
    themeAccent: string;
    faviconTitle: string;
    lightLogoMode: boolean;
    portalLogoUrl?: string;
  };
  regional: {
    currency: 'INR';
    currencySymbol: '₹';
    numberLocale: 'en-IN';
    timezone: 'Asia/Kolkata';
    dateFormat: 'DD/MM/YYYY' | 'DD MMM YYYY' | 'YYYY-MM-DD';
  };
  workingSchedule: {
    workingDays: number[];
    weeklyOffDays: number[];
    workdayStart: string;
    workdayEnd: string;
    breakDurationMinutes: number;
    lateGraceMinutes: number;
    standardShiftName: string;
    scheduleDescription?: string;
  };
  crmDefaults: {
    leadPriority: 'Low' | 'Medium' | 'High' | 'Urgent';
    leadAssignedTeam: string;
    leadFollowupDays: number;
    prospectReviewState: 'Pending Review' | 'Verified';
    duplicateWarningEnabled: boolean;
    dealInitialStage: 'Qualification' | 'Discovery' | 'Proposal';
    taskPriority: 'Low' | 'Medium' | 'High' | 'Urgent';
    taskDueReminderDays: number;
    projectPriority: 'Urgent' | 'High' | 'Medium' | 'Low';
    projectInitialStatus: 'Planned' | 'Active';
  };
  financeDefaults: {
    paymentTerms: 'Net 15' | 'Net 30' | 'Net 45' | 'Net 60' | 'Due on Receipt';
    invoiceDueDays: number;
    quotationValidityDays: number;
    currency: 'INR';
    defaultGstRate: number;
    defaultCgstRate: number;
    defaultSgstRate: number;
    defaultIgstRate: number;
    invoiceFooterText: string;
    quotationFooterText: string;
  };
  notifications: {
    enableInAppPreview: boolean;
    taskDueReminders: boolean;
    leadFollowupReminders: boolean;
    invoiceDueAlerts: boolean;
    projectDeadlineAlerts: boolean;
    attendanceAlerts: boolean;
    documentExpiryAlerts: boolean;
    reminderTiming: string;
  };
  changeHistory: Array<{
    category: string;
    fieldName: string;
    previousValue: string;
    newValue: string;
    changedBy: string;
    timestamp: string;
    reason?: string;
  }>;
  updatedBy?: Types.ObjectId | null;
}

const SystemSettingsSchema = new Schema<ISystemSettings>(
  {
    settingsKey: { type: String, required: true, default: 'organization_default' },
    version: { type: Number, required: true, min: 1, default: 1 },
    effectiveFrom: { type: Date, required: true, default: Date.now },
    companyProfile: {
      displayName: { type: String, required: true, trim: true },
      legalName: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      phone: { type: String, required: true, trim: true },
      website: { type: String, trim: true },
      registeredAddress: { type: String, required: true, trim: true },
      officeAddress: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      postalCode: { type: String, required: true, trim: true },
      country: { type: String, required: true, default: 'India' },
      description: { type: String, trim: true },
    },
    branding: {
      companyName: { type: String, required: true, trim: true },
      appDisplayName: { type: String, required: true, trim: true },
      themeAccent: { type: String, required: true, default: '#4f46e5' },
      faviconTitle: { type: String, required: true, trim: true },
      lightLogoMode: { type: Boolean, default: false },
      portalLogoUrl: { type: String, trim: true },
      logoUrl: { type: String, default: null },
      logoFileName: { type: String, trim: true },
    },
    regional: {
      currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
      currencySymbol: { type: String, enum: ['₹'], required: true, default: '₹' },
      numberLocale: { type: String, enum: ['en-IN'], required: true, default: 'en-IN' },
      timezone: { type: String, enum: ['Asia/Kolkata'], required: true, default: 'Asia/Kolkata' },
      dateFormat: {
        type: String,
        enum: ['DD/MM/YYYY', 'DD MMM YYYY', 'YYYY-MM-DD'],
        default: 'DD MMM YYYY',
      },
    },
    workingSchedule: {
      workingDays: {
        type: [Number],
        required: true,
        default: [1, 2, 3, 4, 5, 6],
        validate: {
          validator: (arr: number[]) =>
            Array.isArray(arr) && arr.length >= 1 && arr.every((d) => d >= 0 && d <= 6),
          message: 'workingDays must contain 1-7 valid day indexes (0-6).',
        },
      },
      weeklyOffDays: { type: [Number], required: true, default: [0] },
      workdayStart: { type: String, required: true, validate: TIME_HHMM_VALIDATOR, default: '09:30' },
      workdayEnd: { type: String, required: true, validate: TIME_HHMM_VALIDATOR, default: '18:30' },
      breakDurationMinutes: { type: Number, min: 0, max: 180, default: 60 },
      lateGraceMinutes: { type: Number, min: 0, max: 60, default: 15 },
      standardShiftName: { type: String, required: true, trim: true },
      scheduleDescription: { type: String, trim: true },
    },
    crmDefaults: {
      leadPriority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
      leadAssignedTeam: { type: String, default: 'team-inbound-sdr' },
      leadFollowupDays: { type: Number, min: 1, max: 90, default: 2 },
      prospectReviewState: {
        type: String,
        enum: ['Pending Review', 'Verified'],
        default: 'Pending Review',
      },
      duplicateWarningEnabled: { type: Boolean, default: true },
      dealInitialStage: {
        type: String,
        enum: ['Qualification', 'Discovery', 'Proposal'],
        default: 'Discovery',
      },
      dealFollowupGuidance: { type: String, trim: true },
      taskPriority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
      taskDueReminderDays: { type: Number, min: 0, max: 30, default: 1 },
      projectPriority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low', 'Normal'], default: 'Medium' },
      projectInitialStatus: { type: String, enum: ['Planned', 'Planning', 'Active'], default: 'Planned' },
    },
    financeDefaults: {
      paymentTerms: {
        type: String,
        enum: ['Net 15', 'Net 30', 'Net 45', 'Net 60', 'Due on Receipt'],
        default: 'Net 30',
      },
      invoiceDueDays: { type: Number, min: 1, max: 180, default: 30 },
      quotationValidityDays: { type: Number, min: 1, max: 180, default: 30 },
      currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
      defaultGstRate: { type: Number, min: 0, max: 40, default: 18 },
      defaultCgstRate: { type: Number, min: 0, max: 20, default: 9 },
      defaultSgstRate: { type: Number, min: 0, max: 20, default: 9 },
      defaultIgstRate: { type: Number, min: 0, max: 40, default: 18 },
      invoiceFooterText: { type: String, trim: true },
      quotationFooterText: { type: String, trim: true },
      demoSupplierGstin: { type: String, trim: true },
      demoSupplierPan: { type: String, trim: true },
      demoBankName: { type: String, trim: true },
      demoAccountNumber: { type: String, trim: true },
      demoIfscCode: { type: String, trim: true },
    },
    notifications: {
      enableInAppPreview: { type: Boolean, default: true },
      taskDueReminders: { type: Boolean, default: true },
      leadFollowupReminders: { type: Boolean, default: true },
      invoiceDueAlerts: { type: Boolean, default: true },
      projectDeadlineAlerts: { type: Boolean, default: true },
      attendanceAlerts: { type: Boolean, default: true },
      documentExpiryAlerts: { type: Boolean, default: true },
      reminderTiming: { type: String, default: 'Morning (09:00 AM IST)' },
    },
    changeHistory: {
      type: [
        {
          category: { type: String, required: true },
          fieldName: { type: String, required: true },
          previousValue: { type: String, required: true },
          newValue: { type: String, required: true },
          changedBy: { type: String, required: true },
          timestamp: { type: String, required: true },
          reason: { type: String },
        },
      ],
      default: [],
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'system_settings' }
);

SystemSettingsSchema.index(
  { settingsKey: 1, version: 1 },
  { name: 'uniq_settings_key_version', unique: true }
);

export interface IHoliday {
  date: string;
  name: string;
  isMandatory: boolean;
  description?: string;
  year: number;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const HolidaySchema = new Schema<IHoliday>(
  {
    date: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    isMandatory: { type: Boolean, default: true },
    description: { type: String, trim: true, maxlength: 300 },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'holidays' }
);

HolidaySchema.index(
  { date: 1 },
  {
    name: 'uniq_active_holiday_date',
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);
HolidaySchema.index({ year: 1, isDeleted: 1 }, { name: 'idx_holiday_year' });

export interface ICounter {
  key: string;
  prefix: string;
  seq: number;
}

const CounterSchema = new Schema<ICounter>(
  {
    key: { type: String, required: true, trim: true },
    prefix: { type: String, required: true, trim: true },
    seq: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true, collection: 'counters' }
);

CounterSchema.index({ key: 1 }, { name: 'uniq_counter_key', unique: true });

// ---------------------------------------------------------------------------
// Workday Template — reusable team-level working schedule definitions.
// ---------------------------------------------------------------------------
export interface IWorkdayTemplate {
  name: string;
  timezone: string;
  workingDays: number[];
  weeklyOffDays: number[];
  workdayStart: string;
  workdayEnd: string;
  breakDurationMinutes: number;
  description?: string;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const WorkdayTemplateSchema = new Schema<IWorkdayTemplate>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    timezone: { type: String, required: true, default: 'Asia/Kolkata' },
    workingDays: {
      type: [Number],
      required: true,
      validate: {
        validator: (arr: number[]) =>
          Array.isArray(arr) && arr.length >= 1 && arr.every((d) => d >= 0 && d <= 6),
        message: 'workingDays must contain 1-7 valid day indexes (0-6).',
      },
    },
    weeklyOffDays: { type: [Number], required: true, default: [0] },
    workdayStart: { type: String, required: true, validate: TIME_HHMM_VALIDATOR, default: '09:30' },
    workdayEnd: { type: String, required: true, validate: TIME_HHMM_VALIDATOR, default: '18:30' },
    breakDurationMinutes: { type: Number, min: 0, max: 180, default: 60 },
    description: { type: String, trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'workday_templates' }
);

WorkdayTemplateSchema.index(
  { name: 1 },
  {
    name: 'uniq_active_workday_template_name',
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);

// ---------------------------------------------------------------------------
// Holiday Calendar — groups individual holidays for assignment to teams.
// ---------------------------------------------------------------------------
export interface IHolidayCalendar {
  name: string;
  year: number;
  holidayIds: Types.ObjectId[];
  description?: string;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const HolidayCalendarSchema = new Schema<IHolidayCalendar>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    holidayIds: { type: [Schema.Types.ObjectId], ref: 'Holiday', default: [] },
    description: { type: String, trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'holiday_calendars' }
);

HolidayCalendarSchema.index(
  { name: 1, year: 1 },
  {
    name: 'uniq_active_holiday_calendar_name_year',
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);

export const SystemSettingsModel =
  mongoose.models.SystemSettings ||
  mongoose.model<ISystemSettings>('SystemSettings', SystemSettingsSchema);
export const HolidayModel =
  mongoose.models.Holiday || mongoose.model<IHoliday>('Holiday', HolidaySchema);
export const CounterModel =
  mongoose.models.Counter || mongoose.model<ICounter>('Counter', CounterSchema);
export const WorkdayTemplateModel =
  mongoose.models.WorkdayTemplate ||
  mongoose.model<IWorkdayTemplate>('WorkdayTemplate', WorkdayTemplateSchema);
export const HolidayCalendarModel =
  mongoose.models.HolidayCalendar ||
  mongoose.model<IHolidayCalendar>('HolidayCalendar', HolidayCalendarSchema);

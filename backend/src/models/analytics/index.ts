import mongoose, { Schema, Types } from 'mongoose';
import { ISO_DATE_VALIDATOR, SAFE_PAISE_VALIDATOR } from '../../validators/modelValidators.js';

export interface IReportingSnapshot {
  snapshotDate: string; // YYYY-MM-DD
  currency: 'INR';
  totalLeads: number;
  openDealsCount: number;
  openDealsValuePaise: number;
  activeProjectsCount: number;
  invoicedTotalPaise: number;
  collectedTotalPaise: number;
  activeEmployeesCount: number;
}

const ReportingSnapshotSchema = new Schema<IReportingSnapshot>(
  {
    snapshotDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    totalLeads: { type: Number, required: true, min: 0, default: 0 },
    openDealsCount: { type: Number, required: true, min: 0, default: 0 },
    openDealsValuePaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR, default: 0 },
    activeProjectsCount: { type: Number, required: true, min: 0, default: 0 },
    invoicedTotalPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR, default: 0 },
    collectedTotalPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR, default: 0 },
    activeEmployeesCount: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true, collection: 'reporting_daily_snapshots' }
);

ReportingSnapshotSchema.index(
  { snapshotDate: 1 },
  { name: 'uniq_reporting_snapshot_date', unique: true }
);

export const ReportingSnapshotModel =
  mongoose.models.ReportingSnapshot ||
  mongoose.model<IReportingSnapshot>('ReportingSnapshot', ReportingSnapshotSchema);

// ---------------------------------------------------------------------------
// Custom & Saved Reports
// ---------------------------------------------------------------------------
export type ReportCategoryType =
  | 'Lead Insights'
  | 'Sales & Revenue'
  | 'Activities & Calls'
  | 'Client Reports'
  | 'Project Performance'
  | 'Team Productivity'
  | 'Task Reports'
  | 'Custom Reports';

export type ReportDatasetType =
  | 'leads'
  | 'deals'
  | 'clients'
  | 'projects'
  | 'tasks'
  | 'activities'
  | 'teams';

export type ReportVisualizationType = 'table' | 'bar' | 'line' | 'pie' | 'kpi';

export interface ISavedReport {
  reportKey?: string;
  name: string;
  description?: string;
  category: ReportCategoryType;
  dataset: ReportDatasetType;
  selectedFields: string[];
  filters: {
    datePreset?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    stage?: string;
    priority?: string;
    teamId?: string;
    ownerId?: string;
  };
  groupBy?: string;
  metric?: 'count' | 'sum_value' | 'avg_value';
  visualization: ReportVisualizationType;
  visibility: 'private' | 'team' | 'organization';
  isSystem: boolean;
  ownerEmployeeId?: Types.ObjectId | null;
  ownerName?: string;
  isDeleted: boolean;
}

const SavedReportSchema = new Schema<ISavedReport>(
  {
    reportKey: { type: String, trim: true, sparse: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 400 },
    category: {
      type: String,
      required: true,
      enum: [
        'Lead Insights',
        'Sales & Revenue',
        'Activities & Calls',
        'Client Reports',
        'Project Performance',
        'Team Productivity',
        'Task Reports',
        'Custom Reports',
      ],
      default: 'Custom Reports',
    },
    dataset: {
      type: String,
      required: true,
      enum: ['leads', 'deals', 'clients', 'projects', 'tasks', 'activities', 'teams'],
    },
    selectedFields: { type: [String], default: [] },
    filters: {
      type: {
        datePreset: { type: String },
        startDate: { type: String },
        endDate: { type: String },
        status: { type: String },
        stage: { type: String },
        priority: { type: String },
        teamId: { type: String },
        ownerId: { type: String },
      },
      default: {},
    },
    groupBy: { type: String, trim: true },
    metric: { type: String, enum: ['count', 'sum_value', 'avg_value'], default: 'count' },
    visualization: { type: String, enum: ['table', 'bar', 'line', 'pie', 'kpi'], default: 'table' },
    visibility: { type: String, enum: ['private', 'team', 'organization'], default: 'private' },
    isSystem: { type: Boolean, default: false },
    ownerEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    ownerName: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'saved_reports' }
);

SavedReportSchema.index({ ownerEmployeeId: 1, isDeleted: 1 }, { name: 'idx_saved_reports_owner' });
SavedReportSchema.index({ category: 1, isDeleted: 1 }, { name: 'idx_saved_reports_category' });

export const SavedReportModel =
  mongoose.models.SavedReport || mongoose.model<ISavedReport>('SavedReport', SavedReportSchema);

// ---------------------------------------------------------------------------
// Per-User Pinned Reports
// ---------------------------------------------------------------------------
export interface IReportPin {
  employeeId: Types.ObjectId;
  reportId: string;
}

const ReportPinSchema = new Schema<IReportPin>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    reportId: { type: String, required: true, trim: true },
  },
  { timestamps: true, collection: 'report_pins' }
);

ReportPinSchema.index({ employeeId: 1, reportId: 1 }, { name: 'uniq_report_pin', unique: true });

export const ReportPinModel =
  mongoose.models.ReportPin || mongoose.model<IReportPin>('ReportPin', ReportPinSchema);

// ---------------------------------------------------------------------------
// My Dashboards
// ---------------------------------------------------------------------------
export interface IReportDashboard {
  name: string;
  description?: string;
  ownerEmployeeId: Types.ObjectId;
  isDefault: boolean;
  visibility: 'private' | 'team' | 'organization';
  widgets: Array<{
    widgetId: string;
    reportId: string;
    title: string;
    size: 'half' | 'full';
    order: number;
  }>;
  isDeleted: boolean;
}

const ReportDashboardSchema = new Schema<IReportDashboard>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 300 },
    ownerEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    isDefault: { type: Boolean, default: false },
    visibility: { type: String, enum: ['private', 'team', 'organization'], default: 'private' },
    widgets: {
      type: [
        {
          widgetId: { type: String, required: true },
          reportId: { type: String, required: true },
          title: { type: String, required: true },
          size: { type: String, enum: ['half', 'full'], default: 'half' },
          order: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'report_dashboards' }
);

ReportDashboardSchema.index({ ownerEmployeeId: 1, isDeleted: 1 }, { name: 'idx_report_dash_owner' });

export const ReportDashboardModel =
  mongoose.models.ReportDashboard ||
  mongoose.model<IReportDashboard>('ReportDashboard', ReportDashboardSchema);

// ---------------------------------------------------------------------------
// Scheduled Reports
// ---------------------------------------------------------------------------
export interface IReportSchedule {
  reportId: string;
  reportName: string;
  scheduleName: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  deliveryTime: string; // HH:mm
  timezone: string;
  format: 'csv' | 'xlsx';
  recipientEmployeeIds: Types.ObjectId[];
  startDate: string;
  endDate?: string;
  enabled: boolean;
  createdByEmployeeId: Types.ObjectId;
  lastRunAt?: Date | null;
  lastRunStatus?: 'pending' | 'success' | 'failed';
  isDeleted: boolean;
}

const ReportScheduleSchema = new Schema<IReportSchedule>(
  {
    reportId: { type: String, required: true, trim: true },
    reportName: { type: String, required: true, trim: true },
    scheduleName: { type: String, required: true, trim: true, maxlength: 160 },
    frequency: { type: String, enum: ['daily', 'weekly', 'monthly'], required: true },
    deliveryTime: { type: String, required: true, trim: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    format: { type: String, enum: ['csv', 'xlsx'], default: 'csv' },
    recipientEmployeeIds: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],
    startDate: { type: String, required: true },
    endDate: { type: String, default: '' },
    enabled: { type: Boolean, default: true },
    createdByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    lastRunAt: { type: Date, default: null },
    lastRunStatus: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'report_schedules' }
);

ReportScheduleSchema.index(
  { createdByEmployeeId: 1, enabled: 1, isDeleted: 1 },
  { name: 'idx_report_schedule_owner' }
);

export const ReportScheduleModel =
  mongoose.models.ReportSchedule ||
  mongoose.model<IReportSchedule>('ReportSchedule', ReportScheduleSchema);

// ---------------------------------------------------------------------------
// Main Workspace Dashboard Preferences (Per-User Layout, Not Permissions)
// ---------------------------------------------------------------------------
export interface IWorkspacePreference {
  userId: Types.ObjectId;
  layoutVersion: number;
  enabledWidgetIds: string[];
  widgetOrder: string[];
  defaultTab: 'my' | 'team';
}

const WorkspacePreferenceSchema = new Schema<IWorkspacePreference>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    layoutVersion: { type: Number, default: 1 },
    enabledWidgetIds: { type: [String], default: [] },
    widgetOrder: { type: [String], default: [] },
    defaultTab: { type: String, enum: ['my', 'team'], default: 'my' },
  },
  { timestamps: true, collection: 'workspace_preferences' }
);

WorkspacePreferenceSchema.index(
  { userId: 1 },
  { name: 'uniq_workspace_pref_user', unique: true }
);

export const WorkspacePreferenceModel =
  mongoose.models.WorkspacePreference ||
  mongoose.model<IWorkspacePreference>('WorkspacePreference', WorkspacePreferenceSchema);

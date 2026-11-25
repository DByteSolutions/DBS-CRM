import mongoose, { Schema } from 'mongoose';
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

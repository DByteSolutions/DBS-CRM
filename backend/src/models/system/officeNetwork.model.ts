import mongoose, { Schema, Types } from 'mongoose';

export type OfficeNetworkStatus =
  | 'PENDING_VERIFICATION'
  | 'PENDING_APPROVAL'
  | 'ACTIVE'
  | 'REVIEW_REQUIRED'
  | 'DISABLED'
  | 'REJECTED'
  | 'EXPIRED';

export type OfficeNetworkVerificationMethod =
  | 'TRUSTED_PUBLIC_IP'
  | 'OFFICE_GATEWAY_PROOF';

export type OfficeNetworkAddressFamily = 'IPv4' | 'IPv6';

export interface IOfficeNetwork {
  name: string;
  provider: string;
  officeLocationId?: string;
  addressFamily: OfficeNetworkAddressFamily;
  publicAddress: string;
  verificationMethod: OfficeNetworkVerificationMethod;
  status: OfficeNetworkStatus;
  isEnabled: boolean;
  isDedicated?: boolean | null;
  isStatic?: boolean | null;
  sharedNetworkRisk: boolean;
  securityReviewCompleted: boolean;
  verificationNotes?: string;
  lastVerifiedAt?: Date | null;
  lastObservedIp?: string | null;
  createdBy: string;
  approvedBy?: string | null;
  approvedAt?: Date | null;
  updatedBy?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const OfficeNetworkSchema = new Schema<IOfficeNetwork>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    provider: { type: String, required: true, trim: true, maxlength: 140 },
    officeLocationId: { type: String, trim: true, maxlength: 120, default: 'Head Office' },
    addressFamily: {
      type: String,
      required: true,
      enum: ['IPv4', 'IPv6'],
      default: 'IPv4',
    },
    publicAddress: { type: String, required: true, trim: true, maxlength: 128 },
    verificationMethod: {
      type: String,
      required: true,
      enum: ['TRUSTED_PUBLIC_IP', 'OFFICE_GATEWAY_PROOF'],
      default: 'TRUSTED_PUBLIC_IP',
    },
    status: {
      type: String,
      required: true,
      enum: [
        'PENDING_VERIFICATION',
        'PENDING_APPROVAL',
        'ACTIVE',
        'REVIEW_REQUIRED',
        'DISABLED',
        'REJECTED',
        'EXPIRED',
      ],
      default: 'PENDING_VERIFICATION',
    },
    isEnabled: { type: Boolean, default: false },
    isDedicated: { type: Boolean, default: null },
    isStatic: { type: Boolean, default: null },
    sharedNetworkRisk: { type: Boolean, default: false },
    securityReviewCompleted: { type: Boolean, default: false },
    verificationNotes: { type: String, trim: true, maxlength: 1000, default: '' },
    lastVerifiedAt: { type: Date, default: null },
    lastObservedIp: { type: String, trim: true, maxlength: 128, default: null },
    createdBy: { type: String, required: true, trim: true, maxlength: 120 },
    approvedBy: { type: String, trim: true, maxlength: 120, default: null },
    approvedAt: { type: Date, default: null },
    updatedBy: { type: String, trim: true, maxlength: 120, default: null },
  },
  { timestamps: true, collection: 'office_networks' }
);

OfficeNetworkSchema.index({ status: 1, isEnabled: 1 }, { name: 'idx_office_network_status_enabled' });
OfficeNetworkSchema.index(
  { publicAddress: 1, addressFamily: 1 },
  { name: 'uniq_office_network_address', unique: true }
);
OfficeNetworkSchema.index({ createdAt: -1 }, { name: 'idx_office_network_created' });

export interface IOfficeNetworkPolicy {
  policyKey: string;
  enabled: boolean;
  applyToWfo: boolean;
  applyToHybridOfficeDays: boolean;
  allowStandardWfhCheckIn: boolean;
  allowStandardFieldWorkCheckIn: boolean;
  enableManualReverification: boolean;
  failureMessage: string;
  updatedBy?: Types.ObjectId | null;
  updatedByName?: string;
  updatedAt?: Date;
}

const OfficeNetworkPolicySchema = new Schema<IOfficeNetworkPolicy>(
  {
    policyKey: { type: String, required: true, unique: true, default: 'organization_default' },
    enabled: { type: Boolean, default: false },
    applyToWfo: { type: Boolean, default: true },
    applyToHybridOfficeDays: { type: Boolean, default: true },
    allowStandardWfhCheckIn: { type: Boolean, default: true },
    allowStandardFieldWorkCheckIn: { type: Boolean, default: true },
    enableManualReverification: { type: Boolean, default: true },
    failureMessage: {
      type: String,
      trim: true,
      maxlength: 400,
      default: 'Your current network is not registered as an authorized office connection.',
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedByName: { type: String, trim: true, maxlength: 140, default: 'System' },
  },
  { timestamps: true, collection: 'office_network_policies' }
);

export type NetworkVerificationDecision =
  | 'APPROVED'
  | 'NETWORK_NOT_APPROVED'
  | 'NETWORK_REVIEW_REQUIRED'
  | 'NETWORK_VERIFICATION_UNAVAILABLE'
  | 'NOT_REQUIRED'
  | 'ALREADY_CHECKED_IN';

export interface IOfficeNetworkVerificationEvent {
  employeeId: Types.ObjectId;
  userId: Types.ObjectId;
  attendanceDate: string;
  effectiveWorkMode: string;
  decision: NetworkVerificationDecision;
  matchedNetworkId?: Types.ObjectId | null;
  matchedNetworkName?: string | null;
  sourceIpMasked?: string | null;
  checkInOutcome: 'CHECKED_IN' | 'WITHHELD' | 'SKIPPED' | 'ALREADY_CHECKED_IN';
  failureReason?: string | null;
  requestId: string;
  verifiedAt: Date;
}

const OfficeNetworkVerificationEventSchema = new Schema<IOfficeNetworkVerificationEvent>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    attendanceDate: { type: String, required: true, trim: true },
    effectiveWorkMode: { type: String, required: true, trim: true },
    decision: {
      type: String,
      required: true,
      enum: [
        'APPROVED',
        'NETWORK_NOT_APPROVED',
        'NETWORK_REVIEW_REQUIRED',
        'NETWORK_VERIFICATION_UNAVAILABLE',
        'NOT_REQUIRED',
        'ALREADY_CHECKED_IN',
      ],
    },
    matchedNetworkId: { type: Schema.Types.ObjectId, ref: 'OfficeNetwork', default: null },
    matchedNetworkName: { type: String, trim: true, default: null },
    sourceIpMasked: { type: String, trim: true, default: null },
    checkInOutcome: {
      type: String,
      required: true,
      enum: ['CHECKED_IN', 'WITHHELD', 'SKIPPED', 'ALREADY_CHECKED_IN'],
    },
    failureReason: { type: String, trim: true, maxlength: 500, default: null },
    requestId: { type: String, required: true, trim: true },
    verifiedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'office_network_verification_events' }
);

OfficeNetworkVerificationEventSchema.index(
  { employeeId: 1, attendanceDate: -1 },
  { name: 'idx_net_verify_emp_date' }
);
OfficeNetworkVerificationEventSchema.index({ createdAt: -1 }, { name: 'idx_net_verify_created' });
OfficeNetworkVerificationEventSchema.index(
  { decision: 1, createdAt: -1 },
  { name: 'idx_net_verify_decision_created' }
);

export const OfficeNetworkModel =
  mongoose.models.OfficeNetwork ||
  mongoose.model<IOfficeNetwork>('OfficeNetwork', OfficeNetworkSchema);

export const OfficeNetworkPolicyModel =
  mongoose.models.OfficeNetworkPolicy ||
  mongoose.model<IOfficeNetworkPolicy>('OfficeNetworkPolicy', OfficeNetworkPolicySchema);

export const OfficeNetworkVerificationEventModel =
  mongoose.models.OfficeNetworkVerificationEvent ||
  mongoose.model<IOfficeNetworkVerificationEvent>(
    'OfficeNetworkVerificationEvent',
    OfficeNetworkVerificationEventSchema
  );

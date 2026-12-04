import mongoose, { Schema, Types } from 'mongoose';
import {
  PERMISSION_ACTIONS,
  PERMISSION_SCOPES,
  PermissionAction,
  PermissionScope,
  SensitivePermission,
} from '@dream-byte/shared';

export interface IRole {
  code: string;
  name: string;
  description: string;
  type: 'System' | 'Custom';
  isSystem: boolean;
  isProtected: boolean;
  category: string;
  status: 'Active' | 'Inactive';
  permissions: Map<string, { actions: PermissionAction[]; scope: PermissionScope }>;
  sensitiveGrants: SensitivePermission[];
  createdBy?: Types.ObjectId | null;
  updatedBy?: Types.ObjectId | null;
}

const ModulePermissionRuleSchema = new Schema(
  {
    actions: { type: [String], enum: PERMISSION_ACTIONS, default: [] },
    scope: { type: String, enum: PERMISSION_SCOPES, default: 'own' },
  },
  { _id: false }
);

const RoleSchema = new Schema<IRole>(
  {
    code: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    type: { type: String, enum: ['System', 'Custom'], required: true, default: 'Custom' },
    isSystem: { type: Boolean, required: true, default: false },
    isProtected: { type: Boolean, required: true, default: false },
    category: { type: String, required: true, trim: true, default: 'Custom' },
    status: { type: String, enum: ['Active', 'Inactive'], required: true, default: 'Active' },
    permissions: {
      type: Map,
      of: ModulePermissionRuleSchema,
      default: () => new Map(),
    },
    sensitiveGrants: { type: [String], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'roles' }
);

RoleSchema.index({ code: 1 }, { name: 'uniq_role_code', unique: true });
RoleSchema.index({ type: 1, status: 1 }, { name: 'idx_role_type_status' });

export interface IEmployeeRoleAssignment {
  employeeId: Types.ObjectId;
  userId?: Types.ObjectId | null;
  roleId: Types.ObjectId;
  roleCode: string;
  isPrimary: boolean;
  status: 'Active' | 'Revoked';
  assignedBy?: Types.ObjectId | null;
  assignedAt: Date;
  revokedAt?: Date | null;
}

const EmployeeRoleAssignmentSchema = new Schema<IEmployeeRoleAssignment>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    roleCode: { type: String, required: true, trim: true },
    isPrimary: { type: Boolean, default: false },
    status: { type: String, enum: ['Active', 'Revoked'], required: true, default: 'Active' },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    assignedAt: { type: Date, default: Date.now },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'employee_role_assignments' }
);

EmployeeRoleAssignmentSchema.index(
  { employeeId: 1, roleId: 1 },
  {
    name: 'uniq_active_employee_role_assignment',
    unique: true,
    partialFilterExpression: { status: 'Active' },
  }
);

export interface ISession {
  userId: Types.ObjectId;
  sessionTokenHash: string;
  csrfTokenHash?: string;
  assuranceLevel: 'PASSWORD' | 'MFA_ENROLLMENT_ONLY' | 'MFA_VERIFIED';
  expiresAt: Date;
  absoluteExpiresAt: Date;
  lastActivityAt: Date;
  isRevoked: boolean;
  revokedAt?: Date | null;
  revokedReason?: string;
  userAgent?: string;
  ipAddress?: string;
}

const SessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sessionTokenHash: { type: String, required: true, select: false },
    csrfTokenHash: { type: String, select: false },
    assuranceLevel: {
      type: String,
      enum: ['PASSWORD', 'MFA_ENROLLMENT_ONLY', 'MFA_VERIFIED'],
      required: true,
      default: 'PASSWORD',
    },
    expiresAt: { type: Date, required: true },
    absoluteExpiresAt: { type: Date, required: true },
    lastActivityAt: { type: Date, required: true, default: Date.now },
    isRevoked: { type: Boolean, default: false },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, maxlength: 120 },
    userAgent: { type: String, maxlength: 512 },
    ipAddress: { type: String, maxlength: 64 },
  },
  { timestamps: true, collection: 'sessions' }
);

SessionSchema.index({ sessionTokenHash: 1 }, { name: 'uniq_session_token_hash', unique: true });
SessionSchema.index({ expiresAt: 1 }, { name: 'ttl_session_expiry', expireAfterSeconds: 0 });
SessionSchema.index({ userId: 1, isRevoked: 1 }, { name: 'idx_session_user_active' });

export interface IAuditLog {
  actorUserId?: Types.ObjectId | null;
  actorEmployeeId?: Types.ObjectId | null;
  actorName?: string;
  module: string;
  action: string;
  targetResource: string;
  targetId?: string;
  requestId: string;
  outcome?: 'SUCCESS' | 'FAILURE' | 'DENIED';
  sanitizedChanges?: Record<string, unknown>;
  authorizedContext: {
    primaryRole: string;
    roleIds: string[];
    ipAddress?: string;
  };
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    actorName: { type: String, trim: true },
    module: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    targetResource: { type: String, required: true, trim: true },
    targetId: { type: String, trim: true },
    requestId: { type: String, required: true, trim: true },
    outcome: { type: String, enum: ['SUCCESS', 'FAILURE', 'DENIED'], default: 'SUCCESS' },
    sanitizedChanges: { type: Schema.Types.Mixed },
    authorizedContext: {
      primaryRole: { type: String, required: true },
      roleIds: { type: [String], default: [] },
      ipAddress: { type: String },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'audit_logs' }
);

AuditLogSchema.index({ module: 1, createdAt: -1 }, { name: 'idx_audit_module_time' });
AuditLogSchema.index({ actorEmployeeId: 1, createdAt: -1 }, { name: 'idx_audit_actor_time' });
AuditLogSchema.index({ actorUserId: 1, createdAt: -1 }, { name: 'idx_audit_user_time' });
AuditLogSchema.index({ action: 1, createdAt: -1 }, { name: 'idx_audit_action_time' });
AuditLogSchema.index({ createdAt: -1 }, { name: 'idx_audit_created_time' });
AuditLogSchema.index({ requestId: 1 }, { name: 'idx_audit_request_id' });

export interface IAccessRequest {
  employeeId: Types.ObjectId;
  userId?: Types.ObjectId | null;
  requestedRoleId: Types.ObjectId;
  requestedRoleCode: string;
  requestedModules: string[];
  justification: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'ChangesRequested';
  submittedBy: Types.ObjectId;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  reviewNotes?: string;
}

const AccessRequestSchema = new Schema<IAccessRequest>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    requestedRoleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    requestedRoleCode: { type: String, required: true, trim: true },
    requestedModules: { type: [String], default: [] },
    justification: { type: String, required: true, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'ChangesRequested'],
      required: true,
      default: 'Pending',
    },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, collection: 'access_requests' }
);

AccessRequestSchema.index({ status: 1, createdAt: -1 }, { name: 'idx_access_request_status' });
AccessRequestSchema.index({ employeeId: 1, status: 1 }, { name: 'idx_access_request_employee' });

export const RoleModel = mongoose.models.Role || mongoose.model<IRole>('Role', RoleSchema);
export const EmployeeRoleAssignmentModel =
  mongoose.models.EmployeeRoleAssignment ||
  mongoose.model<IEmployeeRoleAssignment>('EmployeeRoleAssignment', EmployeeRoleAssignmentSchema);
export const SessionModel =
  mongoose.models.Session || mongoose.model<ISession>('Session', SessionSchema);
export const AuditLogModel =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
export const AccessRequestModel =
  mongoose.models.AccessRequest ||
  mongoose.model<IAccessRequest>('AccessRequest', AccessRequestSchema);

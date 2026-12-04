import { ClientSession, Types } from 'mongoose';
import { AuditLogModel, IAuditLog } from '../../models/access/index.js';
import { EmployeeModel, UserModel } from '../../models/identity/index.js';
import { logger } from '../../utils/logger.js';
import { NotFoundError } from '../../errors/AppError.js';

export type AuditAction =
  | 'LOGIN_SUCCEEDED'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'LOGOUT_ALL'
  | 'SESSION_REVOKED'
  | 'SESSION_EXPIRED'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_UNLOCKED'
  | 'ACCOUNT_PROVISIONED'
  | 'ACCOUNT_ACTIVATED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_REACTIVATED'
  | 'ACCOUNT_DEACTIVATED'
  | 'EMPLOYEE_IDENTITY_CREATED'
  | 'EMPLOYEE_DIRECTORY_UPDATED'
  | 'ROLE_CREATED'
  | 'ROLE_UPDATED'
  | 'ROLE_DUPLICATED'
  | 'ROLE_STATUS_CHANGED'
  | 'ROLE_PERMISSIONS_UPDATED'
  | 'ROLE_ASSIGNED'
  | 'ROLE_REVOKED'
  | 'PRIVILEGE_ESCALATION_DENIED'
  | 'PASSWORD_CHANGED'
  | 'MFA_REQUIRED_DENIED'
  | 'MFA_ENROLLMENT_STARTED'
  | 'MFA_ENROLLED'
  | 'MFA_VERIFIED'
  | 'MFA_FAILED'
  | 'INITIAL_ADMIN_BOOTSTRAPPED'
  | 'INITIAL_ADMIN_TOKEN_REISSUED'
  | 'PRIVILEGED_ACCESS_DENIED'
  | 'SETTINGS_UPDATED'
  | 'WORKING_SCHEDULE_UPDATED'
  | 'HOLIDAY_CREATED'
  | 'HOLIDAY_UPDATED'
  | 'HOLIDAY_DELETED'
  | 'OUTBOX_EVENT_REPLAYED'
  | 'OUTBOX_EVENT_DEAD_LETTER'
  | 'BUSINESS_RECORD_CREATED'
  | 'BUSINESS_RECORD_UPDATED'
  | 'BUSINESS_RECORD_DELETED'
  | 'INVITATION_RESENT'
  | 'ACCESS_REQUEST_CREATED'
  | 'ACCESS_REQUEST_APPROVED'
  | 'ACCESS_REQUEST_REJECTED'
  | 'ACCESS_REQUEST_CHANGES_REQUESTED';

const FORBIDDEN_AUDIT_KEYS = new Set([
  'password',
  'passwordHash',
  'rawToken',
  'rawSetupToken',
  'setupToken',
  'sessionToken',
  'sessionTokenHash',
  'csrfToken',
  'csrfTokenHash',
  'cookie',
  'cookies',
  'mfaSecret',
  'totpSecretEncrypted',
  'resetPasswordToken',
  'inviteToken',
  'encryptionKey',
  'secret',
  'apiKey',
  'authorization',
]);

export function sanitizeAuditData(
  input?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!input || typeof input !== 'object') {
    return undefined;
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    const lowerKey = key.toLowerCase();
    let isForbidden = false;
    for (const forbidden of FORBIDDEN_AUDIT_KEYS) {
      if (lowerKey === forbidden.toLowerCase() || lowerKey.includes(forbidden.toLowerCase())) {
        isForbidden = true;
        break;
      }
    }
    if (isForbidden) {
      continue;
    }

    if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      sanitized[key] = sanitizeAuditData(val as Record<string, unknown>);
    } else {
      sanitized[key] = val;
    }
  }
  return sanitized;
}

export interface RecordAuditParams {
  actorUserId?: Types.ObjectId | string | null;
  actorEmployeeId?: Types.ObjectId | string | null;
  actorName?: string;
  module: string;
  action: AuditAction | string;
  targetResource: string;
  targetId?: string;
  requestId: string;
  outcome?: 'SUCCESS' | 'FAILURE' | 'DENIED';
  primaryRole?: string;
  roleIds?: string[];
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Centrally records an immutable audit event to `audit_logs`.
 * Ensures sensitive credentials, tokens and encryption secrets are stripped.
 */
export async function recordAuditEvent(
  params: RecordAuditParams,
  dbSession?: ClientSession
): Promise<boolean> {
  try {
    const actorUserObjId =
      params.actorUserId && Types.ObjectId.isValid(String(params.actorUserId))
        ? new Types.ObjectId(String(params.actorUserId))
        : null;

    const actorEmployeeObjId =
      params.actorEmployeeId && Types.ObjectId.isValid(String(params.actorEmployeeId))
        ? new Types.ObjectId(String(params.actorEmployeeId))
        : null;

    let actorName = params.actorName;
    if (!actorName && actorEmployeeObjId) {
      const emp = await EmployeeModel.findById(actorEmployeeObjId)
        .select('fullName employeeCode')
        .lean()
        .exec();
      if (emp) {
        actorName = `${emp.fullName} (${emp.employeeCode})`;
      }
    }

    const sanitizedChanges = sanitizeAuditData(params.metadata);

    const doc: Partial<IAuditLog> = {
      actorUserId: actorUserObjId,
      actorEmployeeId: actorEmployeeObjId,
      actorName: actorName ?? undefined,
      module: params.module,
      action: params.action,
      targetResource: params.targetResource,
      targetId: params.targetId,
      requestId: params.requestId,
      outcome: params.outcome ?? 'SUCCESS',
      sanitizedChanges,
      authorizedContext: {
        primaryRole: params.primaryRole ?? 'SYSTEM',
        roleIds: params.roleIds ?? [],
        ipAddress: params.ipAddress,
      },
    };

    if (dbSession) {
      await AuditLogModel.create([doc], { session: dbSession });
    } else {
      await AuditLogModel.create(doc);
    }

    return true;
  } catch (err) {
    logger.error(
      {
        err,
        action: params.action,
        module: params.module,
        requestId: params.requestId,
      },
      'Failed to record audit event to database'
    );
    return false;
  }
}

export interface QueryAuditLogsParams {
  module?: string;
  action?: string;
  outcome?: 'SUCCESS' | 'FAILURE' | 'DENIED';
  actorEmployeeId?: string;
  actorUserId?: string;
  targetResource?: string;
  targetId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogDto {
  id: string;
  timestamp: string;
  module: string;
  action: string;
  targetResource: string;
  targetId?: string;
  requestId: string;
  outcome: 'SUCCESS' | 'FAILURE' | 'DENIED';
  actor: {
    userId?: string;
    employeeId?: string;
    name: string;
    role: string;
    ipAddress?: string;
  };
  details?: Record<string, unknown>;
}

export async function queryAuditLogs(params: QueryAuditLogsParams): Promise<{
  items: AuditLogDto[];
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
  };
}> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 25));
  const skip = (page - 1) * limit;

  const query: Record<string, unknown> = {};

  if (params.module && params.module !== 'all') {
    query.module = params.module;
  }
  if (params.action && params.action !== 'all') {
    query.action = params.action;
  }
  if (params.outcome && (params.outcome as string) !== 'all') {
    query.outcome = params.outcome;
  }
  if (params.actorEmployeeId && Types.ObjectId.isValid(params.actorEmployeeId)) {
    query.actorEmployeeId = new Types.ObjectId(params.actorEmployeeId);
  }
  if (params.actorUserId && Types.ObjectId.isValid(params.actorUserId)) {
    query.actorUserId = new Types.ObjectId(params.actorUserId);
  }
  if (params.targetResource) {
    query.targetResource = params.targetResource;
  }
  if (params.targetId) {
    query.targetId = params.targetId;
  }

  if (params.startDate || params.endDate) {
    const createdAtQuery: Record<string, Date> = {};
    if (params.startDate) {
      const start = new Date(params.startDate);
      if (!isNaN(start.getTime())) {
        createdAtQuery.$gte = start;
      }
    }
    if (params.endDate) {
      const end = new Date(params.endDate);
      if (!isNaN(end.getTime())) {
        createdAtQuery.$lte = end;
      }
    }
    if (Object.keys(createdAtQuery).length > 0) {
      query.createdAt = createdAtQuery;
    }
  }

  if (params.search && params.search.trim()) {
    const term = params.search.trim();
    query.$or = [
      { action: { $regex: term, $options: 'i' } },
      { targetResource: { $regex: term, $options: 'i' } },
      { targetId: { $regex: term, $options: 'i' } },
      { requestId: { $regex: term, $options: 'i' } },
      { actorName: { $regex: term, $options: 'i' } },
    ];
  }

  const [rawItems, total] = await Promise.all([
    AuditLogModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
    AuditLogModel.countDocuments(query).exec(),
  ]);

  const items: AuditLogDto[] = rawItems.map((item) => ({
    id: String(item._id),
    timestamp: item.createdAt ? new Date(item.createdAt).toISOString() : new Date().toISOString(),
    module: item.module,
    action: item.action,
    targetResource: item.targetResource,
    targetId: item.targetId,
    requestId: item.requestId,
    outcome: (item.outcome as 'SUCCESS' | 'FAILURE' | 'DENIED') ?? 'SUCCESS',
    actor: {
      userId: item.actorUserId ? String(item.actorUserId) : undefined,
      employeeId: item.actorEmployeeId ? String(item.actorEmployeeId) : undefined,
      name: item.actorName ?? 'System Operator',
      role: item.authorizedContext?.primaryRole ?? 'SYSTEM',
      ipAddress: item.authorizedContext?.ipAddress,
    },
    details: item.sanitizedChanges,
  }));

  return {
    items,
    pagination: {
      page,
      limit,
      totalCount: total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getAuditLogById(id: string): Promise<AuditLogDto> {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundError('Invalid audit log ID format.');
  }

  const item = await AuditLogModel.findById(id).lean().exec();
  if (!item) {
    throw new NotFoundError('Audit log entry not found.');
  }

  return {
    id: String(item._id),
    timestamp: item.createdAt ? new Date(item.createdAt).toISOString() : new Date().toISOString(),
    module: item.module,
    action: item.action,
    targetResource: item.targetResource,
    targetId: item.targetId,
    requestId: item.requestId,
    outcome: (item.outcome as 'SUCCESS' | 'FAILURE' | 'DENIED') ?? 'SUCCESS',
    actor: {
      userId: item.actorUserId ? String(item.actorUserId) : undefined,
      employeeId: item.actorEmployeeId ? String(item.actorEmployeeId) : undefined,
      name: item.actorName ?? 'System Operator',
      role: item.authorizedContext?.primaryRole ?? 'SYSTEM',
      ipAddress: item.authorizedContext?.ipAddress,
    },
    details: item.sanitizedChanges,
  };
}

export async function exportAuditLogsToCsv(params: QueryAuditLogsParams): Promise<string> {
  const { items } = await queryAuditLogs({
    ...params,
    page: 1,
    limit: 5000,
  });

  const headers = [
    'Event ID',
    'Timestamp (UTC)',
    'Module',
    'Action',
    'Outcome',
    'Target Resource',
    'Target ID',
    'Request ID',
    'Actor Name',
    'Actor Role',
    'IP Address',
    'Details',
  ];

  const escapeCsv = (val: unknown): string => {
    if (val === null || val === undefined) return '""';
    const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = items.map((item) => [
    escapeCsv(item.id),
    escapeCsv(item.timestamp),
    escapeCsv(item.module),
    escapeCsv(item.action),
    escapeCsv(item.outcome),
    escapeCsv(item.targetResource),
    escapeCsv(item.targetId || ''),
    escapeCsv(item.requestId),
    escapeCsv(item.actor.name),
    escapeCsv(item.actor.role),
    escapeCsv(item.actor.ipAddress || ''),
    escapeCsv(item.details || {}),
  ]);

  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

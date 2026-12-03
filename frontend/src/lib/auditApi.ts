import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest, getApiBaseUrl } from './apiClient';

export interface AuditLogRecord {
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

export interface OutboxEventError {
  attempt: number;
  error: string;
  timestamp: string;
}

export interface OutboxEventRecord {
  _id: string;
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'DEAD_LETTER';
  retryCount: number;
  maxRetries: number;
  nextRetryAt: string;
  lockedAt?: string | null;
  lockedBy?: string | null;
  lastAttemptedAt?: string | null;
  errorHistory: OutboxEventError[];
  createdAt: string;
  updatedAt: string;
}

export interface OutboxStats {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  deadLetter: number;
  total: number;
}

export interface QueryAuditLogsParams {
  module?: string;
  action?: string;
  outcome?: 'SUCCESS' | 'FAILURE' | 'DENIED' | 'all';
  actorUserId?: string;
  actorEmployeeId?: string;
  targetResource?: string;
  targetId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export async function fetchAuditLogs(
  params: QueryAuditLogsParams = {}
): Promise<{ items: AuditLogRecord[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.module && params.module !== 'all') qs.set('module', params.module);
  if (params.action && params.action !== 'all') qs.set('action', params.action);
  if (params.outcome && params.outcome !== 'all') qs.set('outcome', params.outcome);
  if (params.actorUserId) qs.set('actorUserId', params.actorUserId);
  if (params.actorEmployeeId) qs.set('actorEmployeeId', params.actorEmployeeId);
  if (params.targetResource) qs.set('targetResource', params.targetResource);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.search?.trim()) qs.set('search', params.search.trim());

  const query = qs.toString();
  const endpoint = query ? `/admin/audit?${query}` : '/admin/audit';

  const res = await fetch(`${getApiBaseUrl()}${endpoint}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.message || 'Failed to fetch audit logs.');
  }
  const rawItems = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload?.data?.items)
      ? payload.data.items
      : [];
  return {
    items: rawItems,
    pagination: payload?.meta?.pagination ?? {
      page: params.page || 1,
      limit: params.limit || 20,
      totalCount: rawItems.length,
      totalPages: 1,
    },
  };
}

export async function fetchAuditLogDetail(id: string): Promise<AuditLogRecord> {
  return apiRequest<AuditLogRecord>(`/admin/audit/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export function getAuditExportUrl(params: QueryAuditLogsParams = {}): string {
  const configured =
    typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL : undefined;
  const baseUrl = (configured && configured.trim()) || 'http://localhost:5001/api/v1';

  const qs = new URLSearchParams();
  if (params.module && params.module !== 'all') qs.set('module', params.module);
  if (params.action && params.action !== 'all') qs.set('action', params.action);
  if (params.outcome && params.outcome !== 'all') qs.set('outcome', params.outcome);
  if (params.actorUserId) qs.set('actorUserId', params.actorUserId);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);
  if (params.search?.trim()) qs.set('search', params.search.trim());

  const query = qs.toString();
  return `${baseUrl}/admin/audit/export${query ? `?${query}` : ''}`;
}

export async function fetchOutboxStats(): Promise<OutboxStats> {
  return apiRequest<OutboxStats>('/admin/events/stats', {
    method: 'GET',
  });
}

export async function fetchOutboxEvents(params: {
  status?: string;
  eventType?: string;
  page?: number;
  limit?: number;
} = {}): Promise<{ items: OutboxEventRecord[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.eventType && params.eventType !== 'all') qs.set('eventType', params.eventType);

  const query = qs.toString();
  const endpoint = query ? `/admin/events?${query}` : '/admin/events';

  const res = await fetch(`${getApiBaseUrl()}${endpoint}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.message || 'Failed to fetch outbox events.');
  }
  const rawItems = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload?.data?.items)
      ? payload.data.items
      : [];
  return {
    items: rawItems,
    pagination: payload?.meta?.pagination ?? {
      page: params.page || 1,
      limit: params.limit || 20,
      totalCount: rawItems.length,
      totalPages: 1,
    },
  };
}

export async function retryOutboxEvent(id: string): Promise<{
  eventId: string;
  status: string;
  retryCount: number;
  nextRetryAt: string;
}> {
  return apiRequest<{
    eventId: string;
    status: string;
    retryCount: number;
    nextRetryAt: string;
  }>(`/admin/events/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
  });
}

import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest, apiRequestPaginated } from './apiClient';

export interface EmailConfigStatus {
  enabled: boolean;
  configured: boolean;
  provider: 'SMTP';
  providerLabel: string;
  host: string | null;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  tlsMode: 'implicit-tls' | 'starttls-required' | 'plaintext';
  authConfigured: boolean;
  user: string | null;
  fromName: string;
  fromAddress: string | null;
  replyTo: string | null;
  testMode: boolean;
  maxRetries: number;
  sendRateLimitPerHour: number;
  lastVerification: {
    at: string;
    ok: boolean;
    error?: string;
  } | null;
}

export interface EmailVerificationResult {
  ok: boolean;
  error?: string;
  response?: string;
}

export interface EmailTemplateInfo {
  id: string;
  subject: string;
}

export type EmailLogStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'ACCEPTED'
  | 'FAILED'
  | 'DEAD_LETTER';

export type EmailDirection = 'AUTOMATIC' | 'MANUAL';

export interface EmailLogRecord {
  id: string;
  eventId: string;
  direction: EmailDirection;
  messageType: string;
  templateId?: string | null;
  relatedModule?: string | null;
  relatedRecordId?: string | null;
  recipient: string;
  subject: string;
  status: EmailLogStatus;
  attemptCount: number;
  maxAttempts: number;
  nextAttemptAt?: string;
  lastAttemptAt?: string | null;
  providerMessageId?: string | null;
  acceptedRecipients: string[];
  rejectedRecipients: string[];
  lastFailureCategory?: string | null;
  lastError?: string | null;
  hasAttachments: boolean;
  attachmentMeta?: { filename: string; contentType: string; sizeBytes: number }[];
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmailLogsQuery {
  page?: number;
  limit?: number;
  status?: EmailLogStatus;
  direction?: EmailDirection;
  relatedModule?: string;
  search?: string;
  from?: string;
  to?: string;
}

export async function fetchEmailConfigStatus(): Promise<EmailConfigStatus> {
  return apiRequest<EmailConfigStatus>('/admin/email/config-status', { method: 'GET' });
}

export async function verifyEmailConnection(): Promise<{
  verification: EmailVerificationResult;
}> {
  return apiRequest('/admin/email/verify', { method: 'POST' });
}

export async function sendTestEmail(recipient: string): Promise<{
  sent: boolean;
  accepted: string[];
  rejected: string[];
}> {
  return apiRequest('/admin/email/test', {
    method: 'POST',
    body: { recipient },
  });
}

export interface EmailNotificationSettings {
  automaticEnabled: boolean;
  disabledTemplateIds: string[];
  updatedAt: string | null;
  updatedByName: string | null;
}

export async function fetchNotificationSettings(): Promise<EmailNotificationSettings> {
  return apiRequest<EmailNotificationSettings>('/admin/email/notification-settings', {
    method: 'GET',
  });
}

export async function updateNotificationSettings(
  settings: EmailNotificationSettings
): Promise<EmailNotificationSettings> {
  return apiRequest<EmailNotificationSettings>('/admin/email/notification-settings', {
    method: 'PUT',
    body: {
      automaticEnabled: settings.automaticEnabled,
      disabledTemplateIds: settings.disabledTemplateIds,
    },
  });
}

export async function fetchEmailTemplates(): Promise<EmailTemplateInfo[]> {
  const res = await apiRequest<{ templates: EmailTemplateInfo[] }>(
    '/admin/email/templates',
    { method: 'GET' }
  );
  return res.templates;
}

export async function fetchEmailLogs(
  params: EmailLogsQuery = {}
): Promise<{ items: EmailLogRecord[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  if (params.direction) qs.set('direction', params.direction);
  if (params.relatedModule) qs.set('relatedModule', params.relatedModule);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  const query = qs.toString();
  return apiRequestPaginated<EmailLogRecord>(
    `/admin/email/logs${query ? `?${query}` : ''}`,
    { method: 'GET' }
  );
}

export async function fetchEmailLogDetail(id: string): Promise<EmailLogRecord> {
  return apiRequest<EmailLogRecord>(`/admin/email/logs/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export async function retryEmailLog(id: string): Promise<{
  retried: boolean;
  status: EmailLogStatus;
}> {
  return apiRequest(`/admin/email/logs/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
  });
}

export type EmailModule = 'lead' | 'client' | 'deal' | 'employee';

export interface SendManualEmailParams {
  relatedModule: EmailModule;
  relatedRecordId: string;
  subject: string;
  message: string;
  templateId?: string;
}

export interface SendManualEmailResult {
  sent: boolean;
  queued: boolean;
  status: EmailLogStatus;
  emailLogId: string;
  accepted: string[];
  rejected: string[];
  error?: string;
}

export async function sendManualEmail(
  params: SendManualEmailParams
): Promise<SendManualEmailResult> {
  return apiRequest<SendManualEmailResult>('/email/send', {
    method: 'POST',
    body: params,
  });
}

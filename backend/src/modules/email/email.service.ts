import { randomUUID, createHash } from 'node:crypto';
import nodemailer, { Transporter } from 'nodemailer';
import type { SendMailOptions } from 'nodemailer';
import { ImapFlow } from 'imapflow';
import {
  EmailLogModel,
  EmailNotificationSettingsModel,
  EmailFailureCategory,
  IEmailLog,
} from '../../models/index.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import {
  AppError,
  ServiceUnavailableError,
  ValidationError,
} from '../../errors/AppError.js';
import {
  EmailTransportConfig,
  getEmailConfigurationStatus,
  getEmailTransportConfig,
  getImapSentConfig,
  isEmailEnabled,
  isValidEmailAddress,
} from './email.config.js';
import { renderEmailTemplate } from './email.templates.js';

export const EMAIL_LOCK_TTL_MS = 60_000;
export const BASE_RETRY_DELAY_MS = 5_000;
export const MAX_RETRY_DELAY_MS = 30 * 60 * 1000;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_RECIPIENTS_PER_MESSAGE = 10;

export class EmailSendError extends AppError {
  public readonly category: EmailFailureCategory;
  public readonly retryable: boolean;

  constructor(message: string, category: EmailFailureCategory, retryable: boolean) {
    super(message, 502, 'SERVICE_UNAVAILABLE');
    this.name = 'EmailSendError';
    this.category = category;
    this.retryable = retryable;
  }
}

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string;
  attachments?: EmailAttachmentInput[];
}

export interface EmailAttachmentInput {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface SendEmailResult {
  messageId: string | null;
  accepted: string[];
  rejected: string[];
}

export interface EnqueueEmailInput {
  messageType: string;
  templateId?: string;
  direction?: 'AUTOMATIC' | 'MANUAL';
  relatedModule?: string;
  relatedRecordId?: string;
  recipient: string | string[];
  subject: string;
  html?: string;
  text?: string;
  /** Deterministic key for idempotent enqueue; derived when omitted. */
  idempotencyKey?: string;
  /** Out-of-band params re-rendered at delivery time when templateId is set and html/text absent. */
  templateParams?: Record<string, unknown>;
  maxAttempts?: number;
  createdBy?: string;
  createdByName?: string;
  hasAttachments?: boolean;
  attachmentMeta?: { filename: string; contentType: string; sizeBytes: number }[];
  /** Inline attachments for MANUAL sends; persisted (base64) so retries deliver faithfully. */
  attachments?: EmailAttachmentInput[];
  /**
   * When true, the rendered body is persisted on the log record and
   * templateParams are NOT stored. Required for transactional emails whose
   * params contain secrets (e.g. single-use setup tokens).
   */
  persistBody?: boolean;
}

// ---------------------------------------------------------------------------
// Transport (singleton, reused across messages)
// ---------------------------------------------------------------------------

let transporter: Transporter | null = null;
let transporterConfigKey = '';

function buildTransporter(config: EmailTransportConfig): Transporter {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: config.requireTLS,
    auth:
      config.user && config.password
        ? { user: config.user, pass: config.password }
        : undefined,
    // TLS certificate validation stays enabled (default). Never disable it.
    tls: { rejectUnauthorized: true },
    pool: true,
    maxConnections: 3,
    maxMessages: 100,
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  });
}

function getTransporter(): Transporter {
  const config = getEmailTransportConfig();
  const key = `${config.host}:${config.port}:${config.secure}:${config.user ?? ''}`;
  if (!transporter || transporterConfigKey !== key) {
    transporter = buildTransporter(config);
    transporterConfigKey = key;
  }
  return transporter;
}

export function resetEmailTransporterForTests(): void {
  transporter = null;
  transporterConfigKey = '';
}

// ---------------------------------------------------------------------------
// Error classification
// ---------------------------------------------------------------------------

export function classifyEmailError(err: unknown): {
  category: EmailFailureCategory;
  retryable: boolean;
  safeMessage: string;
} {
  const e = err as NodeJS.ErrnoException & { responseCode?: number; code?: string };
  const code = String(e?.code ?? '').toUpperCase();
  const responseCode = Number(e?.responseCode ?? 0);
  const message = String(e?.message ?? 'Unknown email error');

  if (code === 'EAUTH' || responseCode === 535 || /auth|credential|login/i.test(message)) {
    return { category: 'AUTHENTICATION', retryable: false, safeMessage: 'SMTP authentication failed.' };
  }
  if (code === 'EDNS' || code === 'ENOTFOUND' || code === 'EAI_AGAIN' || /getaddrinfo|dns/i.test(message)) {
    return { category: 'DNS', retryable: true, safeMessage: 'SMTP host could not be resolved (DNS error).' };
  }
  if (code === 'ETIMEDOUT' || code === 'ESOCKETTIMEDOUT' || /timeout/i.test(message)) {
    return { category: 'TIMEOUT', retryable: true, safeMessage: 'Connection to the SMTP server timed out.' };
  }
  if (code === 'ECONNREFUSED' || code === 'ECONNRESET' || code === 'EPIPE' || code === 'ENETUNREACH' || code === 'EHOSTUNREACH') {
    return { category: 'CONNECTION', retryable: true, safeMessage: 'Could not connect to the SMTP server.' };
  }
  if (code === 'CERT' || /certificate|tls|ssl|handshake/i.test(message)) {
    return { category: 'TLS', retryable: false, safeMessage: 'TLS negotiation with the SMTP server failed.' };
  }
  if (responseCode === 421 || responseCode === 450 || responseCode === 451 || responseCode === 452 ||
      responseCode === 421 || code === 'EMESSAGE' && /rate|throttl|too many/i.test(message)) {
    return { category: 'RATE_LIMIT', retryable: true, safeMessage: 'The email provider is rate limiting or temporarily unavailable.' };
  }
  // 550/551/553 are permanent recipient rejections even though they are in the
  // 5xx numeric range — check them before the generic 5xx provider-error branch.
  if (responseCode === 550 || responseCode === 551 || responseCode === 553) {
    return { category: 'RECIPIENT_REJECTED', retryable: false, safeMessage: 'The recipient address was rejected by the provider.' };
  }
  if (responseCode >= 500 && responseCode < 600) {
    return { category: 'PROVIDER_ERROR', retryable: true, safeMessage: 'The email provider returned a temporary error.' };
  }
  if (responseCode >= 400 && responseCode < 500) {
    return { category: 'PROVIDER_ERROR', retryable: false, safeMessage: 'The email provider rejected the message.' };
  }
  return { category: 'UNKNOWN', retryable: true, safeMessage: 'Email delivery failed with an unexpected error.' };
}

// ---------------------------------------------------------------------------
// Sent-folder filing (IMAP APPEND)
// ---------------------------------------------------------------------------

/**
 * Builds the RFC 5322 raw message for a mail payload without transmitting it.
 */
async function buildRawMessage(mail: SendMailOptions): Promise<Buffer> {
  const capture = nodemailer.createTransport({
    streamTransport: true,
    buffer: true,
    newline: 'unix',
  } as Parameters<typeof nodemailer.createTransport>[0]);
  const info = await capture.sendMail(mail);
  const raw = (info as unknown as { message?: Buffer }).message;
  if (!Buffer.isBuffer(raw) || raw.length === 0) {
    throw new Error('Failed to compose raw message.');
  }
  return raw;
}

/**
 * Files a copy of an outbound message into the sender mailbox's Sent folder
 * via IMAP APPEND. SMTP submission alone never populates the Sent folder —
 * mail clients normally do this, so server-side sends must do it explicitly.
 * Best-effort: failures are logged and never affect delivery status.
 */
async function appendToSentFolder(mail: SendMailOptions): Promise<void> {
  const config = getImapSentConfig();
  if (!config) {
    return;
  }
  const raw = await buildRawMessage(mail);
  const client = new ImapFlow({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.password },
    logger: false,
    socketTimeout: 15_000,
    greetingTimeout: 10_000,
  });
  try {
    await client.connect();
    const candidates = [
      ...new Set([config.sentFolder, 'Sent', 'INBOX.Sent', 'Sent Items']),
    ];
    for (const box of candidates) {
      try {
        await client.append(box, raw, ['\\Seen']);
        logger.info({ mailbox: box }, 'Email copy filed to Sent folder');
        return;
      } catch {
        // Try the next well-known Sent folder name.
      }
    }
    logger.warn('Email sent but could not be filed to any Sent folder candidate');
  } finally {
    await client.logout().catch(() => undefined);
  }
}

// ---------------------------------------------------------------------------
// Core send
// ---------------------------------------------------------------------------

function sanitizeHeaderValue(value: string, field: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\r\n\x00-\x1f\x7f]/g, ' ').trim();
  if (!cleaned) {
    throw new ValidationError(`${field} must not be empty.`);
  }
  return cleaned.slice(0, field === 'subject' ? 300 : 254);
}

function validateRecipients(to: string | string[]): string[] {
  const list = (Array.isArray(to) ? to : [to]).map((r) => r.trim()).filter(Boolean);
  if (list.length === 0) {
    throw new ValidationError('At least one recipient is required.');
  }
  if (list.length > MAX_RECIPIENTS_PER_MESSAGE) {
    throw new ValidationError(`Too many recipients (max ${MAX_RECIPIENTS_PER_MESSAGE}).`);
  }
  const unique = [...new Set(list.map((r) => r.toLowerCase()))];
  for (const r of unique) {
    if (!isValidEmailAddress(r)) {
      throw new ValidationError(`Invalid recipient email address: ${r}`);
    }
  }
  return unique;
}

function sanitizeAttachments(attachments?: EmailAttachmentInput[]) {
  if (!attachments || attachments.length === 0) return undefined;
  if (attachments.length > 5) {
    throw new ValidationError('Too many attachments (max 5).');
  }
  return attachments.map((a) => {
    const filename = sanitizeHeaderValue(a.filename, 'attachment filename').replace(/[/\\]/g, '_');
    const content =
      typeof a.content === 'string' ? Buffer.from(a.content, 'base64') : a.content;
    if (!Buffer.isBuffer(content) || content.length === 0) {
      throw new ValidationError(`Attachment "${filename}" is empty.`);
    }
    if (content.length > MAX_ATTACHMENT_BYTES) {
      throw new ValidationError(`Attachment "${filename}" exceeds the 5MB limit.`);
    }
    return {
      filename,
      content,
      contentType: a.contentType || 'application/octet-stream',
    };
  });
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  if (!isEmailEnabled()) {
    throw new ServiceUnavailableError('Email service is disabled.');
  }
  const config = getEmailTransportConfig();
  const recipients = validateRecipients(input.to);
  const subject = sanitizeHeaderValue(input.subject, 'subject');
  if (!input.html && !input.text) {
    throw new ValidationError('Email must include an HTML or plain-text body.');
  }
  if (input.replyTo && !isValidEmailAddress(input.replyTo)) {
    throw new ValidationError('Invalid Reply-To address.');
  }

  const fromAddress = config.fromAddress!;
  const from = `${config.fromName} <${fromAddress}>`;

  const mail: SendMailOptions = {
    from,
    to: recipients.join(', '),
    subject,
    html: input.html,
    text: input.text,
    replyTo: input.replyTo || config.replyTo || undefined,
    attachments: sanitizeAttachments(input.attachments),
  };

  try {
    const info = await getTransporter().sendMail(mail);
    const accepted = (info.accepted ?? []).map(String);
    const rejected = (info.rejected ?? []).map(String);
    logger.info(
      { messageId: info.messageId, acceptedCount: accepted.length, rejectedCount: rejected.length },
      'Email accepted by SMTP provider'
    );
    // File a copy into the sender's Sent folder (best-effort, non-blocking).
    void appendToSentFolder(mail).catch((err) => {
      logger.warn({ err }, 'Failed to file email copy to Sent folder');
    });
    return { messageId: info.messageId ?? null, accepted, rejected };
  } catch (err) {
    const classified = classifyEmailError(err);
    logger.warn(
      { category: classified.category, retryable: classified.retryable },
      'Email send failed'
    );
    throw new EmailSendError(classified.safeMessage, classified.category, classified.retryable);
  }
}

export async function sendTemplateEmail(
  templateId: string,
  params: Record<string, unknown>,
  options: {
    to: string | string[];
    replyTo?: string;
    relatedModule?: string;
    relatedRecordId?: string;
    direction?: 'AUTOMATIC' | 'MANUAL';
    subjectOverride?: string;
    idempotencyKey?: string;
    maxAttempts?: number;
    createdBy?: string;
    createdByName?: string;
    attachments?: EmailAttachmentInput[];
  }
): Promise<EmailLogSendOutcome> {
  const rendered = await renderEmailTemplate(templateId, params);
  if (!rendered) {
    throw new ValidationError(`Unknown email template: ${templateId}`);
  }
  return enqueueAndDeliver({
    messageType: templateId,
    templateId,
    direction: options.direction ?? 'AUTOMATIC',
    relatedModule: options.relatedModule,
    relatedRecordId: options.relatedRecordId,
    recipient: options.to,
    subject: options.subjectOverride ?? rendered.subject,
    html: rendered.html,
    text: rendered.text,
    replyTo: options.replyTo,
    attachments: options.attachments,
    idempotencyKey: options.idempotencyKey,
    maxAttempts: options.maxAttempts,
    createdBy: options.createdBy,
    createdByName: options.createdByName,
    templateParams: params,
  });
}

// ---------------------------------------------------------------------------
// Outbox / EmailLog persistence
// ---------------------------------------------------------------------------

export interface EmailLogSendOutcome {
  emailLogId: string;
  status: IEmailLog['status'];
  duplicate: boolean;
  accepted?: string[];
  rejected?: string[];
  error?: string;
}

function deriveIdempotencyKey(input: EnqueueEmailInput): string {
  if (input.idempotencyKey) return input.idempotencyKey.slice(0, 200);
  const recipients = (Array.isArray(input.recipient) ? input.recipient : [input.recipient])
    .map((r) => r.toLowerCase())
    .sort()
    .join(',');
  const hash = createHash('sha256')
    .update(
      [
        input.messageType,
        input.templateId ?? '',
        input.relatedModule ?? '',
        input.relatedRecordId ?? '',
        recipients,
        input.subject,
      ].join('|')
    )
    .digest('hex')
    .slice(0, 32);
  return `email:${hash}`;
}

interface StoredAttachmentPayload {
  filename: string;
  contentType: string;
  contentBase64: string;
}

async function renderBodyAtDelivery(
  log: IEmailLog
): Promise<{ html?: string; text?: string; subject: string }> {
  // AUTOMATIC emails re-render from stored template params so full bodies are
  // never persisted. MANUAL emails use their stored bodies.
  let html: string | undefined = log.bodyHtml ?? undefined;
  let text: string | undefined = log.bodyText ?? undefined;
  let subject = log.subject;
  const params = log.templateParams;
  if (log.templateId && params && log.direction !== 'MANUAL') {
    const rendered = await renderEmailTemplate(log.templateId, params);
    if (rendered) {
      html = rendered.html;
      text = rendered.text;
      subject = rendered.subject;
    }
  }
  return { html, text, subject };
}

function storedAttachments(log: IEmailLog): EmailAttachmentInput[] | undefined {
  const payload = log.attachmentPayload as StoredAttachmentPayload[] | null | undefined;
  if (!payload || payload.length === 0) return undefined;
  return payload.map((a) => ({
    filename: a.filename,
    contentType: a.contentType,
    content: Buffer.from(a.contentBase64, 'base64'),
  }));
}

export type EmailLogRecord = IEmailLog & { _id: unknown };

function prepareAttachmentPayload(attachments?: EmailAttachmentInput[]) {
  if (!attachments || attachments.length === 0) return null;
  const sanitized = sanitizeAttachments(attachments)!;
  const total = sanitized.reduce((sum, a) => sum + a.content.length, 0);
  if (total > 8 * 1024 * 1024) {
    throw new ValidationError('Total attachment size exceeds the 8MB limit.');
  }
  return sanitized.map((a) => ({
    filename: a.filename,
    contentType: a.contentType,
    contentBase64: a.content.toString('base64'),
  }));
}

export async function enqueueEmail(input: EnqueueEmailInput): Promise<EmailLogRecord> {
  const idempotencyKey = deriveIdempotencyKey(input);
  const existing = await EmailLogModel.findOne({ idempotencyKey }).lean();
  if (existing) {
    return existing as unknown as EmailLogRecord;
  }
  const recipients = Array.isArray(input.recipient) ? input.recipient : [input.recipient];
  const firstRecipient = recipients[0] ?? '';
  const direction = input.direction ?? 'AUTOMATIC';
  const persistBody = input.persistBody === true;
  const attachmentPayload =
    direction === 'MANUAL' ? prepareAttachmentPayload(input.attachments) : null;
  const attachmentMeta =
    input.attachmentMeta ??
    (attachmentPayload
      ? attachmentPayload.map((a) => ({
          filename: a.filename,
          contentType: a.contentType,
          sizeBytes: Buffer.byteLength(a.contentBase64, 'base64'),
        }))
      : undefined);
  try {
    const doc = await EmailLogModel.create({
      eventId: randomUUID(),
      idempotencyKey,
      direction,
      messageType: input.messageType.slice(0, 80),
      templateId: input.templateId ?? null,
      relatedModule: input.relatedModule ?? null,
      relatedRecordId: input.relatedRecordId ?? null,
      recipient: firstRecipient.toLowerCase(),
      subject: input.subject.slice(0, 300),
      // Previews are suppressed for persistBody emails: transactional bodies can
      // contain single-use secrets (setup tokens) that must not be persisted
      // anywhere in the log record.
      textPreview: !persistBody && input.text ? input.text.slice(0, 500) : null,
      htmlPreview: !persistBody && input.html ? input.html.slice(0, 500) : null,
      // MANUAL emails and persistBody transactional emails store full bodies so
      // retries are faithful and secrets never land in templateParams.
      bodyText: direction === 'MANUAL' || persistBody ? input.text ?? null : null,
      bodyHtml: direction === 'MANUAL' || persistBody ? input.html ?? null : null,
      attachmentPayload,
      hasAttachments: Boolean(attachmentPayload?.length ?? attachmentMeta?.length),
      attachmentMeta,
      status: 'PENDING',
      attemptCount: 0,
      maxAttempts: input.maxAttempts ?? env.EMAIL_MAX_RETRIES + 1,
      nextAttemptAt: new Date(),
      acceptedRecipients: [],
      rejectedRecipients: [],
      createdBy: input.createdBy ?? null,
      createdByName: input.createdByName ?? null,
      templateParams: persistBody ? null : input.templateParams ?? null,
    });
    return doc.toObject() as EmailLogRecord;
  } catch (err) {
    // Unique index race: another worker created the same idempotency key.
    const dup = await EmailLogModel.findOne({ idempotencyKey }).lean();
    if (dup) return dup as unknown as EmailLogRecord;
    throw err;
  }
}

export interface EnqueueAndDeliverOptions extends EnqueueEmailInput {
  replyTo?: string;
  attachments?: EmailAttachmentInput[];
}

/**
 * Enqueues an email log entry and, when email is enabled, attempts immediate
 * delivery. When disabled or on transient failure the record remains PENDING
 * for the background worker.
 */
export async function enqueueAndDeliver(
  input: EnqueueAndDeliverOptions
): Promise<EmailLogSendOutcome> {
  const log = await enqueueEmail(input);
  const status = log.status as IEmailLog['status'];

  if (status !== 'PENDING' && status !== 'FAILED') {
    return { emailLogId: String(log._id), status, duplicate: true };
  }
  if (!isEmailEnabled()) {
    return {
      emailLogId: String(log._id),
      status: 'PENDING',
      duplicate: false,
      error: 'Email service is disabled; queued for later delivery.',
    };
  }

  // If the log was just created, deliver immediately. If it is a retry of a
  // FAILED record, leave scheduling to the worker unless nextAttemptAt elapsed.
  const due = !(log.nextAttemptAt instanceof Date) || log.nextAttemptAt.getTime() <= Date.now();
  if (!due) {
    return { emailLogId: String(log._id), status, duplicate: false };
  }

  const result = await attemptDelivery(log as unknown as IEmailLog & { _id: unknown });
  return {
    emailLogId: String(log._id),
    status: result.status,
    duplicate: false,
    accepted: result.accepted,
    rejected: result.rejected,
    error: result.error,
  };
}

export interface DeliveryAttemptResult {
  status: 'ACCEPTED' | 'FAILED' | 'DEAD_LETTER' | 'PENDING';
  accepted?: string[];
  rejected?: string[];
  error?: string;
  retryable?: boolean;
}

/**
 * Attempts a single SMTP submission for an EmailLog document and persists
 * the outcome. Safe to call repeatedly — status transitions are guarded.
 */
export async function attemptDelivery(
  log: IEmailLog & { _id?: unknown },
  workerId?: string
): Promise<DeliveryAttemptResult> {
  if (!isEmailEnabled()) {
    return { status: 'PENDING' };
  }
  const id = (log as { _id?: { toString(): string } })._id;
  const logId = id ? id.toString() : null;

  // Claim the document atomically.
  const now = new Date();
  const claimed = await EmailLogModel.findOneAndUpdate(
    {
      _id: logId,
      status: { $in: ['PENDING', 'FAILED'] },
      // Never auto-retry permanent failure categories.
      lastFailureCategory: {
        $nin: ['AUTHENTICATION', 'RECIPIENT_REJECTED', 'TLS', 'CONFIGURATION'],
      },
      nextAttemptAt: { $lte: now },
      attemptCount: { $lt: (log.maxAttempts ?? 3) },
    },
    {
      $set: {
        status: 'PROCESSING',
        lockedAt: now,
        lockedBy: workerId ?? 'inline',
        lockExpiresAt: new Date(now.getTime() + EMAIL_LOCK_TTL_MS),
      },
      $inc: { attemptCount: 1 },
    },
    { new: true }
  );

  if (!claimed) {
    return { status: 'PENDING' };
  }

  try {
    const claimedObj = claimed.toObject() as IEmailLog;
    const { html, text, subject } = await renderBodyAtDelivery(claimedObj);
    if (!html && !text) {
      throw new EmailSendError(
        'Email body is unavailable for delivery.',
        'CONFIGURATION',
        false
      );
    }
    const result = await sendEmail({
      to: claimed.recipient,
      subject: subject || claimed.subject,
      html,
      text,
      attachments: storedAttachments(claimedObj),
    });

    const accepted = result.accepted.length ? result.accepted : [claimed.recipient];
    const rejected = result.rejected;
    const finalStatus = rejected.length > 0 && accepted.length === 0 ? 'FAILED' : 'ACCEPTED';

    await EmailLogModel.updateOne(
      { _id: claimed._id },
      {
        $set: {
          status: finalStatus,
          providerMessageId: result.messageId,
          acceptedRecipients: accepted,
          rejectedRecipients: rejected,
          lastAttemptAt: new Date(),
          lastFailureCategory: finalStatus === 'FAILED' ? 'RECIPIENT_REJECTED' : null,
          lastError: finalStatus === 'FAILED' ? 'All recipients rejected by provider.' : null,
          lockedAt: null,
          lockedBy: null,
          lockExpiresAt: null,
        },
      }
    );
    return { status: finalStatus, accepted, rejected };
  } catch (err) {
    const classified = classifyEmailError(err);
    const attempts = claimed.attemptCount;
    const maxAttempts = claimed.maxAttempts;
    const exhausted = attempts >= maxAttempts || !classified.retryable;
    const nextAttemptAt = exhausted
      ? null
      : new Date(
          Date.now() + Math.min(BASE_RETRY_DELAY_MS * 2 ** (attempts - 1), MAX_RETRY_DELAY_MS)
        );

    await EmailLogModel.updateOne(
      { _id: claimed._id },
      {
        $set: {
          status: exhausted ? (classified.retryable ? 'DEAD_LETTER' : 'FAILED') : 'PENDING',
          nextAttemptAt: nextAttemptAt ?? new Date(Date.now() + MAX_RETRY_DELAY_MS),
          lastAttemptAt: new Date(),
          lastFailureCategory: classified.category,
          lastError: classified.safeMessage.slice(0, 500),
          lockedAt: null,
          lockedBy: null,
          lockExpiresAt: null,
        },
      }
    );
    return {
      status: exhausted ? (classified.retryable ? 'DEAD_LETTER' : 'FAILED') : 'PENDING',
      error: classified.safeMessage,
      retryable: classified.retryable,
    };
  }
}

// ---------------------------------------------------------------------------
// Verification & test send
// ---------------------------------------------------------------------------

export async function verifyEmailConnection(): Promise<{
  ok: boolean;
  error?: string;
  response?: string;
}> {
  if (!isEmailEnabled()) {
    return { ok: false, error: 'Email service is disabled.' };
  }
  try {
    const config = getEmailTransportConfig();
    const transport = buildTransporter(config);
    await transport.verify();
    return { ok: true, response: 'SMTP connection verified' };
  } catch (err) {
    const classified = classifyEmailError(err);
    logger.warn({ category: classified.category }, 'SMTP connection verification failed');
    return { ok: false, error: classified.safeMessage };
  }
}

export async function sendTestEmail(recipient: string): Promise<SendEmailResult> {
  if (!isValidEmailAddress(recipient)) {
    throw new ValidationError('A valid recipient email address is required.');
  }
  const rendered = await renderEmailTemplate('security_notification', {
    recipientName: 'Administrator',
    message: 'This is a test email from the Dream Byte Solutions CRM email configuration. If you received it, SMTP delivery is working correctly.',
  });
  const result = await sendEmail({
    to: recipient,
    subject: 'Dream Byte Solutions CRM — SMTP Test Email',
    html: rendered!.html,
    text: rendered!.text,
  });
  return result;
}

// ---------------------------------------------------------------------------
// Rate limiting (provider sending limits)
// ---------------------------------------------------------------------------

export async function assertSendRateLimitNotExceeded(): Promise<void> {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const count = await EmailLogModel.countDocuments({
    createdAt: { $gte: since },
    status: { $in: ['PENDING', 'PROCESSING', 'ACCEPTED'] },
  });
  if (count >= env.EMAIL_SEND_RATE_LIMIT_PER_HOUR) {
    throw new AppError(
      'Hourly email sending limit reached. Please try again later.',
      429,
      'RATE_LIMIT_EXCEEDED'
    );
  }
}

export { getEmailConfigurationStatus };

// ---------------------------------------------------------------------------
// Automatic notification preferences (admin-controlled, DB-backed)
// ---------------------------------------------------------------------------

export interface EmailNotificationSettingsDto {
  automaticEnabled: boolean;
  disabledTemplateIds: string[];
  updatedAt: string | null;
  updatedByName: string | null;
}

const SETTINGS_CACHE_TTL_MS = 30_000;
let settingsCache: { value: EmailNotificationSettingsDto; expiresAt: number } | null = null;

const DEFAULT_NOTIFICATION_SETTINGS: EmailNotificationSettingsDto = {
  automaticEnabled: false,
  disabledTemplateIds: [],
  updatedAt: null,
  updatedByName: null,
};

export async function getNotificationSettings(): Promise<EmailNotificationSettingsDto> {
  if (settingsCache && settingsCache.expiresAt > Date.now()) {
    return settingsCache.value;
  }
  try {
    const doc = await EmailNotificationSettingsModel.findOne({
      settingsKey: 'email_notifications',
    }).lean();
    const value: EmailNotificationSettingsDto = doc
      ? {
          automaticEnabled: doc.automaticEnabled === true,
          disabledTemplateIds: doc.disabledTemplateIds ?? [],
          updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
          updatedByName: doc.updatedByName ?? null,
        }
      : { ...DEFAULT_NOTIFICATION_SETTINGS };
    settingsCache = { value, expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS };
    return value;
  } catch (err) {
    logger.warn({ err }, 'Failed to load email notification settings; using defaults');
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

export async function updateNotificationSettings(input: {
  automaticEnabled: boolean;
  disabledTemplateIds: string[];
  updatedBy?: string;
  updatedByName?: string;
}): Promise<EmailNotificationSettingsDto> {
  const doc = await EmailNotificationSettingsModel.findOneAndUpdate(
    { settingsKey: 'email_notifications' },
    {
      $set: {
        automaticEnabled: input.automaticEnabled,
        disabledTemplateIds: input.disabledTemplateIds,
        updatedBy: input.updatedBy ?? null,
        updatedByName: input.updatedByName ?? null,
      },
      $setOnInsert: { settingsKey: 'email_notifications' },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
  const value: EmailNotificationSettingsDto = {
    automaticEnabled: doc?.automaticEnabled === true,
    disabledTemplateIds: doc?.disabledTemplateIds ?? [],
    updatedAt: doc?.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
    updatedByName: doc?.updatedByName ?? null,
  };
  settingsCache = { value, expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS };
  return value;
}

export function resetNotificationSettingsCacheForTests(): void {
  settingsCache = null;
}

/**
 * Whether an automatic (event-driven) notification of the given template type
 * is currently permitted. Returns false while the master switch is off or the
 * template has been individually disabled — callers must skip enqueueing.
 */
export async function isAutomaticNotificationEnabled(
  templateId: string
): Promise<boolean> {
  const settings = await getNotificationSettings();
  if (!settings.automaticEnabled) return false;
  return !settings.disabledTemplateIds.includes(templateId);
}

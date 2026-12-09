import { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { sendPaginated, sendSuccess, buildPaginationMeta } from '../../api/contracts/response.js';
import { assertModulePermission } from '../../authorization/permissionEvaluator.js';
import {
  ClientModel,
  DealModel,
  EmployeeModel,
  EmailLogModel,
  LeadActivityModel,
  LeadModel,
} from '../../models/index.js';
import {
  AppError,
  NotFoundError,
  ValidationError,
} from '../../errors/AppError.js';
import { logger } from '../../utils/logger.js';
import type { AuthenticatedActor } from '@dream-byte/shared';
import {
  assertSendRateLimitNotExceeded,
  attemptDelivery,
  enqueueAndDeliver,
  getEmailConfigurationStatus,
  getNotificationSettings,
  sendTestEmail,
  updateNotificationSettings,
  verifyEmailConnection,
} from './email.service.js';
import { isEmailEnabled, isValidEmailAddress } from './email.config.js';
import { EMAIL_TEMPLATES, EMAIL_TEMPLATE_IDS, renderEmailTemplate } from './email.templates.js';
import {
  emailLogIdParamsSchema,
  emailLogsQuerySchema,
  emailTestSchema,
  manualSendSchema,
  notificationSettingsSchema,
} from './email.validation.js';

// ---------------------------------------------------------------------------
// Admin: configuration status / verification / test send
// ---------------------------------------------------------------------------

let lastVerification: { at: string; ok: boolean; error?: string } | null = null;

export function getLastEmailVerification() {
  return lastVerification;
}

const EMAIL_LOG_PROJECTION =
  '-bodyHtml -bodyText -attachmentPayload -templateParams -textPreview -htmlPreview';

export const getEmailConfigStatusController = asyncHandler(
  async (req: Request, res: Response) => {
    sendSuccess(req, res, {
      ...getEmailConfigurationStatus(),
      lastVerification,
    });
  }
);

export const verifyEmailConnectionController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await verifyEmailConnection();
    lastVerification = {
      at: new Date().toISOString(),
      ok: result.ok,
      error: result.error,
    };
    logger.info(
      { ok: result.ok, requestId: req.requestId },
      'Admin triggered SMTP connection verification'
    );
    sendSuccess(req, res, { verification: result });
  }
);

export const sendTestEmailController = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = emailTestSchema.parse(req.body ?? {});
    await assertSendRateLimitNotExceeded();
    const actor = getTrustedActor(req);
    try {
      const result = await sendTestEmail(parsed.recipient);
      await EmailLogModel.create({
        eventId: randomUUID(),
        idempotencyKey: `email:test:${randomUUID()}`,
        direction: 'MANUAL',
        messageType: 'test_email',
        relatedModule: 'settings',
        recipient: parsed.recipient.toLowerCase(),
        subject: 'Dream Byte Solutions CRM — SMTP Test Email',
        status: 'ACCEPTED',
        attemptCount: 1,
        maxAttempts: 1,
        nextAttemptAt: new Date(),
        lastAttemptAt: new Date(),
        providerMessageId: result.messageId,
        acceptedRecipients: result.accepted,
        rejectedRecipients: result.rejected,
        createdBy: actor.user.id,
        createdByName: actor.employee?.fullName || actor.user.email || 'Administrator',
      });
      sendSuccess(req, res, { sent: true, accepted: result.accepted, rejected: result.rejected });
    } catch (err) {
      await EmailLogModel.create({
        eventId: randomUUID(),
        idempotencyKey: `email:test:${randomUUID()}`,
        direction: 'MANUAL',
        messageType: 'test_email',
        relatedModule: 'settings',
        recipient: parsed.recipient.toLowerCase(),
        subject: 'Dream Byte Solutions CRM — SMTP Test Email',
        status: 'FAILED',
        attemptCount: 1,
        maxAttempts: 1,
        nextAttemptAt: new Date(),
        lastAttemptAt: new Date(),
        lastFailureCategory: 'UNKNOWN',
        lastError: err instanceof Error ? err.message.slice(0, 300) : 'Test send failed',
        createdBy: actor.user.id,
        createdByName: actor.employee?.fullName || actor.user.email || 'Administrator',
      }).catch(() => undefined);
      throw err;
    }
  }
);

// ---------------------------------------------------------------------------
// Admin: email logs
// ---------------------------------------------------------------------------

export const listEmailLogsController = asyncHandler(async (req: Request, res: Response) => {
  const query = emailLogsQuerySchema.parse(req.query ?? {});
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.direction) filter.direction = query.direction;
  if (query.relatedModule) filter.relatedModule = query.relatedModule;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) (filter.createdAt as Record<string, Date>).$gte = new Date(query.from);
    if (query.to) (filter.createdAt as Record<string, Date>).$lte = new Date(`${query.to}T23:59:59.999Z`);
  }
  if (query.search) {
    const rx = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ recipient: rx }, { subject: rx }, { relatedRecordId: rx }];
  }

  const [items, totalCount] = await Promise.all([
    EmailLogModel.find(filter)
      .select(EMAIL_LOG_PROJECTION)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    EmailLogModel.countDocuments(filter),
  ]);

  sendPaginated(
    req,
    res,
    items.map((i) => ({ ...i, id: String(i._id) })),
    buildPaginationMeta(query.page, query.limit, totalCount)
  );
});

export const getEmailLogController = asyncHandler(async (req: Request, res: Response) => {
  const { id } = emailLogIdParamsSchema.parse(req.params);
  const log = await EmailLogModel.findById(id).select(EMAIL_LOG_PROJECTION).lean();
  if (!log) throw new NotFoundError('Email log entry not found.');
  sendSuccess(req, res, { ...log, id: String(log._id) });
});

export const retryEmailLogController = asyncHandler(async (req: Request, res: Response) => {
  const { id } = emailLogIdParamsSchema.parse(req.params);
  const log = await EmailLogModel.findById(id);
  if (!log) throw new NotFoundError('Email log entry not found.');
  if (!['FAILED', 'DEAD_LETTER', 'PENDING'].includes(log.status)) {
    throw new AppError('Only failed or pending emails can be retried.', 409, 'CONFLICT');
  }
  const permanent = ['AUTHENTICATION', 'RECIPIENT_REJECTED', 'TLS', 'CONFIGURATION'];
  if (log.lastFailureCategory && permanent.includes(log.lastFailureCategory)) {
    throw new AppError(
      'This message failed permanently and cannot be retried automatically.',
      409,
      'CONFLICT'
    );
  }
  await EmailLogModel.updateOne(
    { _id: log._id },
    {
      $set: {
        status: 'PENDING',
        nextAttemptAt: new Date(),
        lockedAt: null,
        lockedBy: null,
        lockExpiresAt: null,
      },
    }
  );
  const refreshed = await EmailLogModel.findById(log._id);
  const outcome = refreshed
    ? await attemptDelivery(refreshed as never, 'admin-retry')
    : { status: 'PENDING' as const };
  sendSuccess(req, res, { retried: true, status: outcome.status });
});

// ---------------------------------------------------------------------------
// Manual send from CRM records
// ---------------------------------------------------------------------------

const MODULE_PERMISSION_MAP = {
  lead: { module: 'leads' as const, action: 'view' as const },
  client: { module: 'clients' as const, action: 'view' as const },
  deal: { module: 'deals' as const, action: 'view' as const },
  employee: { module: 'hr_records' as const, action: 'view' as const },
};

interface ResolvedRecipient {
  to: string;
  recipientName?: string;
  recordLabel: string;
}

async function resolveRecordRecipient(
  module: 'lead' | 'client' | 'deal' | 'employee',
  recordId: string
): Promise<ResolvedRecipient> {
  if (!Types.ObjectId.isValid(recordId)) {
    throw new ValidationError('Invalid record identifier.');
  }
  const oid = new Types.ObjectId(recordId);

  if (module === 'lead') {
    const lead = await LeadModel.findOne({ _id: oid, isDeleted: false }).lean();
    if (!lead) throw new NotFoundError('Lead not found.');
    const email = lead.contactPerson?.email?.trim();
    if (!email || !isValidEmailAddress(email)) {
      throw new ValidationError('This lead does not have a valid contact email address.');
    }
    return {
      to: email,
      recipientName: lead.contactPerson?.name,
      recordLabel: `${lead.leadCode} — ${lead.companyName}`,
    };
  }

  if (module === 'client') {
    const client = await ClientModel.findOne({ _id: oid, isDeleted: false }).lean();
    if (!client) throw new NotFoundError('Client not found.');
    const primary =
      client.contacts?.find((c: { isPrimary?: boolean }) => c.isPrimary) ??
      client.contacts?.[0];
    const email = primary?.email?.trim();
    if (!email || !isValidEmailAddress(email)) {
      throw new ValidationError('This client does not have a valid contact email address.');
    }
    return {
      to: email,
      recipientName: primary?.fullName,
      recordLabel: `${client.clientCode} — ${client.companyName}`,
    };
  }

  if (module === 'deal') {
    const deal = await DealModel.findOne({ _id: oid, isDeleted: false }).lean();
    if (!deal) throw new NotFoundError('Deal not found.');
    let email = deal.contactPerson?.email?.trim();
    let recipientName = deal.contactPerson?.name;
    // Fall back to the linked client's primary contact when the deal has no
    // direct contact email.
    if ((!email || !isValidEmailAddress(email)) && deal.clientId) {
      const client = await ClientModel.findOne({
        _id: deal.clientId,
        isDeleted: false,
      }).lean();
      const primary =
        client?.contacts?.find((c: { isPrimary?: boolean }) => c.isPrimary) ??
        client?.contacts?.[0];
      email = primary?.email?.trim();
      recipientName = recipientName ?? primary?.fullName;
    }
    if (!email || !isValidEmailAddress(email)) {
      throw new ValidationError('This deal does not have a valid contact email address.');
    }
    return {
      to: email,
      recipientName,
      recordLabel: `${deal.dealCode} — ${deal.title}`,
    };
  }

  const employee = await EmployeeModel.findOne({ _id: oid }).lean();
  if (!employee) throw new NotFoundError('Employee not found.');
  const email = (employee as { workEmail?: string }).workEmail?.trim();
  if (!email || !isValidEmailAddress(email)) {
    throw new ValidationError('This employee does not have a valid work email address.');
  }
  return {
    to: email,
    recipientName: (employee as { fullName?: string }).fullName,
    recordLabel: (employee as { fullName?: string }).fullName || 'Employee',
  };
}

async function recordCrmActivity(
  module: 'lead' | 'client' | 'deal' | 'employee',
  recordId: string,
  actor: AuthenticatedActor,
  actorName: string,
  recipient: string,
  subject: string,
  status: string
) {
  const summary = `Email sent to ${recipient}: "${subject}" (status: ${status})`;
  try {
    if (module === 'lead') {
      await LeadActivityModel.create({
        leadId: new Types.ObjectId(recordId),
        activityType: 'Email Sent',
        summary,
        authorEmployeeId: actor.employee?.id
          ? new Types.ObjectId(actor.employee.id)
          : undefined,
        authorName: actorName,
        scoreImpact: 0,
      });
    } else if (module === 'deal') {
      await DealModel.updateOne(
        { _id: new Types.ObjectId(recordId) },
        {
          $push: {
            notes: {
              noteId: randomUUID(),
              authorName: actorName,
              authorId: actor.employee?.id
                ? new Types.ObjectId(actor.employee.id)
                : null,
              text: summary,
              createdAt: new Date(),
            },
          },
        }
      );
    } else if (module === 'client') {
      await ClientModel.updateOne(
        { _id: new Types.ObjectId(recordId) },
        {
          $push: {
            activities: {
              activityId: randomUUID(),
              type: 'Email',
              title: 'Email sent',
              description: summary,
              performedByName: actorName,
              performedById: actor.employee?.id
                ? new Types.ObjectId(actor.employee.id)
                : null,
              timestamp: new Date(),
            },
          },
        }
      );
    }
  } catch (err) {
    // Activity logging must never fail the send operation.
    logger.warn({ err, module, recordId }, 'Failed to record CRM email activity');
  }
}

export const sendManualEmailController = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = manualSendSchema.parse(req.body ?? {});
    const actor = getTrustedActor(req);

    const perm = MODULE_PERMISSION_MAP[parsed.relatedModule];
    assertModulePermission(actor, perm.module, perm.action, 'own');

    const resolved = await resolveRecordRecipient(
      parsed.relatedModule,
      parsed.relatedRecordId
    );
    const recipient = resolved.to;

    await assertSendRateLimitNotExceeded();

    const actorName = actor.employee?.fullName || actor.user.email || 'CRM User';
    const attachments = parsed.attachments?.map((a) => ({
      filename: a.filename,
      contentType: a.contentType,
      content: Buffer.from(a.contentBase64, 'base64'),
    }));

    let templateId = parsed.templateId;
    let rendered: { subject: string; html: string; text: string } | null = null;
    if (templateId) {
      if (!(templateId in EMAIL_TEMPLATES)) {
        throw new ValidationError(`Unknown email template: ${templateId}`);
      }
      rendered = await renderEmailTemplate(templateId, {
        recipientName: resolved.recipientName,
        subject: parsed.subject,
        message: parsed.message,
        recordLabel: resolved.recordLabel,
      });
    }
    if (!rendered) {
      rendered = await renderEmailTemplate('manual_message', {
        subject: parsed.subject,
        message: parsed.message,
      });
    }
    if (!rendered) {
      throw new ValidationError('Unable to render email content.');
    }

    const outcome = await enqueueAndDeliver({
      messageType: templateId ?? 'manual_message',
      templateId: templateId ?? undefined,
      direction: 'MANUAL',
      relatedModule: parsed.relatedModule,
      relatedRecordId: parsed.relatedRecordId,
      recipient,
      subject: parsed.subject,
      html: rendered.html,
      text: rendered.text,
      idempotencyKey: `email:manual:${parsed.relatedModule}:${parsed.relatedRecordId}:${randomUUID()}`,
      maxAttempts: 1, // Manual sends are single-attempt; admins can retry explicitly.
      createdBy: actor.user.id,
      createdByName: actorName,
      attachments,
    });

    await recordCrmActivity(
      parsed.relatedModule,
      parsed.relatedRecordId,
      actor,
      actorName,
      recipient,
      parsed.subject,
      outcome.status
    );

    if (!isEmailEnabled()) {
      sendSuccess(
        req,
        res,
        { queued: true, status: outcome.status, emailLogId: outcome.emailLogId },
        {
          message:
            'Email service is disabled; message was queued for delivery once SMTP is configured.',
        }
      );
      return;
    }

    sendSuccess(req, res, {
      sent: outcome.status === 'ACCEPTED',
      queued: outcome.status === 'PENDING',
      status: outcome.status,
      emailLogId: outcome.emailLogId,
      accepted: outcome.accepted ?? [],
      rejected: outcome.rejected ?? [],
      error: outcome.error,
    });
  }
);

export const listEmailTemplatesController = asyncHandler(
  async (req: Request, res: Response) => {
    sendSuccess(req, res, {
      templates: EMAIL_TEMPLATE_IDS.map((id) => ({
        id,
        subject: EMAIL_TEMPLATES[id].subject({}),
      })),
    });
  }
);

// ---------------------------------------------------------------------------
// Admin: automatic notification preferences
// ---------------------------------------------------------------------------

export const getNotificationSettingsController = asyncHandler(
  async (req: Request, res: Response) => {
    sendSuccess(req, res, await getNotificationSettings());
  }
);

export const updateNotificationSettingsController = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = notificationSettingsSchema.parse(req.body ?? {});
    const unknown = parsed.disabledTemplateIds.filter((id) => !(id in EMAIL_TEMPLATES));
    if (unknown.length > 0) {
      throw new ValidationError(`Unknown email template ids: ${unknown.join(', ')}`);
    }
    const actor = getTrustedActor(req);
    const result = await updateNotificationSettings({
      automaticEnabled: parsed.automaticEnabled,
      disabledTemplateIds: parsed.disabledTemplateIds,
      updatedBy: actor.user.id,
      updatedByName: actor.employee?.fullName || actor.user.email || 'Administrator',
    });
    logger.info(
      {
        automaticEnabled: result.automaticEnabled,
        disabledCount: result.disabledTemplateIds.length,
        requestId: req.requestId,
      },
      'Admin updated email notification settings'
    );
    sendSuccess(req, res, result);
  }
);

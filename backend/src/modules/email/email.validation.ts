import { z } from 'zod';
import { paginationQuerySchema } from '../../middleware/validate.js';
import { isValidEmailAddress } from './email.config.js';

const emailSchema = z
  .string()
  .trim()
  .max(254)
  .refine(isValidEmailAddress, { message: 'Must be a valid email address.' });

export const emailTestSchema = z.object({
  recipient: emailSchema,
});

export const emailVerifySchema = z.object({}).strict();

export const emailAttachmentSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.string().trim().max(120).optional(),
  // Base64-encoded content; decoded size is enforced in the service layer.
  contentBase64: z.string().min(1).max(7_000_000),
});

export const manualSendSchema = z.object({
  relatedModule: z.enum(['lead', 'client', 'deal', 'employee']),
  relatedRecordId: z.string().trim().min(1).max(80),
  // No arbitrary recipient override: the destination is always derived from
  // the authorized CRM record server-side.
  subject: z.string().trim().min(1).max(300),
  message: z.string().trim().min(1).max(20000),
  templateId: z.string().trim().max(80).optional(),
  attachments: z.array(emailAttachmentSchema).max(5).optional(),
});

export const emailLogsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['PENDING', 'PROCESSING', 'ACCEPTED', 'FAILED', 'DEAD_LETTER']).optional(),
  direction: z.enum(['AUTOMATIC', 'MANUAL']).optional(),
  relatedModule: z.string().trim().max(60).optional(),
  search: z.string().trim().max(120).optional(),
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
});

export const emailLogIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(80),
});

export const notificationSettingsSchema = z.object({
  automaticEnabled: z.boolean(),
  disabledTemplateIds: z.array(z.string().trim().min(1).max(80)).max(100),
});

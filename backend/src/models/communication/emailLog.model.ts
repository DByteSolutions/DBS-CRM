import mongoose, { Document, Schema, Types } from 'mongoose';

export type EmailLogStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'ACCEPTED'
  | 'FAILED'
  | 'DEAD_LETTER';

export type EmailFailureCategory =
  | 'CONFIGURATION'
  | 'AUTHENTICATION'
  | 'DNS'
  | 'CONNECTION'
  | 'TIMEOUT'
  | 'TLS'
  | 'RATE_LIMIT'
  | 'RECIPIENT_REJECTED'
  | 'PROVIDER_ERROR'
  | 'UNKNOWN';

export type EmailDirection = 'AUTOMATIC' | 'MANUAL';

export interface IEmailAttachmentMeta {
  filename: string;
  contentType: string;
  sizeBytes: number;
}

export interface IEmailLog {
  eventId: string;
  idempotencyKey: string;
  direction: EmailDirection;
  messageType: string;
  templateId?: string | null;
  relatedModule?: string | null;
  relatedRecordId?: string | null;
  recipient: string;
  subject: string;
  // Rendered bodies are stored truncated for audit; full bodies are not persisted.
  textPreview?: string | null;
  htmlPreview?: string | null;
  // Full bodies are persisted only for MANUAL emails (required for delivery/retry
  // of user-composed messages). AUTOMATIC emails re-render from templateParams.
  bodyText?: string | null;
  bodyHtml?: string | null;
  // Base64 attachment payloads for MANUAL emails so retries deliver faithfully.
  // Capped in the service layer; never exposed via API responses.
  attachmentPayload?: { filename: string; contentType: string; contentBase64: string }[] | null;
  hasAttachments: boolean;
  attachmentMeta?: IEmailAttachmentMeta[];
  status: EmailLogStatus;
  attemptCount: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  lastAttemptAt?: Date | null;
  lockedAt?: Date | null;
  lockedBy?: string | null;
  lockExpiresAt?: Date | null;
  providerMessageId?: string | null;
  acceptedRecipients: string[];
  rejectedRecipients: string[];
  lastFailureCategory?: EmailFailureCategory | null;
  lastError?: string | null;
  createdBy?: string | null;
  createdByName?: string | null;
  // Template params used to re-render the body at delivery time; never exposed via API.
  templateParams?: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export type EmailLogDocument = Document<unknown, object, IEmailLog> & IEmailLog;

const EmailAttachmentMetaSchema = new Schema<IEmailAttachmentMeta>(
  {
    filename: { type: String, required: true, trim: true, maxlength: 200 },
    contentType: { type: String, required: true, trim: true, maxlength: 120 },
    sizeBytes: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const EmailLogSchema = new Schema<IEmailLog>(
  {
    eventId: { type: String, required: true, unique: true, trim: true },
    idempotencyKey: { type: String, required: true, unique: true, trim: true },
    direction: { type: String, required: true, enum: ['AUTOMATIC', 'MANUAL'] },
    messageType: { type: String, required: true, trim: true, maxlength: 80 },
    templateId: { type: String, default: null, trim: true, maxlength: 80 },
    relatedModule: { type: String, default: null, trim: true, maxlength: 60 },
    relatedRecordId: { type: String, default: null, trim: true, maxlength: 80 },
    recipient: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    subject: { type: String, required: true, trim: true, maxlength: 300 },
    textPreview: { type: String, default: null, maxlength: 2000 },
    htmlPreview: { type: String, default: null, maxlength: 2000 },
    bodyText: { type: String, default: null, maxlength: 100000 },
    bodyHtml: { type: String, default: null, maxlength: 200000 },
    attachmentPayload: { type: Schema.Types.Mixed, default: null },
    hasAttachments: { type: Boolean, default: false },
    attachmentMeta: { type: [EmailAttachmentMetaSchema], default: undefined },
    status: {
      type: String,
      required: true,
      enum: ['PENDING', 'PROCESSING', 'ACCEPTED', 'FAILED', 'DEAD_LETTER'],
      default: 'PENDING',
    },
    attemptCount: { type: Number, required: true, default: 0, min: 0 },
    maxAttempts: { type: Number, required: true, default: 3, min: 1, max: 10 },
    nextAttemptAt: { type: Date, required: true, default: Date.now },
    lastAttemptAt: { type: Date, default: null },
    lockedAt: { type: Date, default: null },
    lockedBy: { type: String, default: null, trim: true },
    lockExpiresAt: { type: Date, default: null },
    providerMessageId: { type: String, default: null, trim: true, maxlength: 300 },
    acceptedRecipients: { type: [String], default: [] },
    rejectedRecipients: { type: [String], default: [] },
    lastFailureCategory: {
      type: String,
      default: null,
      enum: [
        'CONFIGURATION',
        'AUTHENTICATION',
        'DNS',
        'CONNECTION',
        'TIMEOUT',
        'TLS',
        'RATE_LIMIT',
        'RECIPIENT_REJECTED',
        'PROVIDER_ERROR',
        'UNKNOWN',
        null,
      ],
    },
    lastError: { type: String, default: null, maxlength: 500 },
    createdBy: { type: String, default: null, trim: true, maxlength: 80 },
    createdByName: { type: String, default: null, trim: true, maxlength: 200 },
    templateParams: { type: Schema.Types.Mixed, default: null },
  },
  {
    timestamps: true,
    collection: 'email_logs',
  }
);

EmailLogSchema.index(
  { status: 1, nextAttemptAt: 1, lockExpiresAt: 1, createdAt: 1 },
  { name: 'idx_email_log_poll' }
);
EmailLogSchema.index({ createdAt: -1 }, { name: 'idx_email_log_created' });
EmailLogSchema.index({ status: 1, createdAt: -1 }, { name: 'idx_email_log_status_time' });
EmailLogSchema.index(
  { relatedModule: 1, relatedRecordId: 1 },
  { name: 'idx_email_log_record' }
);
EmailLogSchema.index({ recipient: 1, createdAt: -1 }, { name: 'idx_email_log_recipient' });

export const EmailLogModel =
  mongoose.models.EmailLog || mongoose.model<IEmailLog>('EmailLog', EmailLogSchema);

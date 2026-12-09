import mongoose, { Document, Schema } from 'mongoose';

export type OutboxEventStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'DEAD_LETTER';

export interface IOutboxErrorRecord {
  attempt: number;
  error: string;
  timestamp: Date;
}

export interface IOutboxEvent {
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  actorId?: string;
  actorType?: string;
  payload: Record<string, unknown>;
  status: OutboxEventStatus;
  retryCount: number;
  maxRetries: number;
  nextRetryAt: Date;
  lastAttemptedAt?: Date | null;
  lockedAt?: Date | null;
  lockedBy?: string | null;
  lockExpiresAt?: Date | null;
  errorHistory: IOutboxErrorRecord[];
  processedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type OutboxEventDocument = Document<unknown, object, IOutboxEvent> & IOutboxEvent;

const OutboxErrorRecordSchema = new Schema<IOutboxErrorRecord>(
  {
    attempt: { type: Number, required: true },
    error: { type: String, required: true },
    timestamp: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const OutboxEventSchema = new Schema<IOutboxEvent>(
  {
    eventId: { type: String, required: true, unique: true, trim: true },
    eventType: { type: String, required: true, trim: true },
    aggregateType: { type: String, required: true, trim: true },
    aggregateId: { type: String, required: true, trim: true },
    payload: { type: Schema.Types.Mixed, required: true, default: {} },
    status: {
      type: String,
      required: true,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'DEAD_LETTER'],
      default: 'PENDING',
    },
    retryCount: { type: Number, required: true, default: 0, min: 0 },
    maxRetries: { type: Number, required: true, default: 5, min: 1 },
    nextRetryAt: { type: Date, required: true, default: Date.now },
    lastAttemptedAt: { type: Date, default: null },
    lockedAt: { type: Date, default: null },
    lockedBy: { type: String, default: null, trim: true },
    lockExpiresAt: { type: Date, default: null },
    errorHistory: { type: [OutboxErrorRecordSchema], default: [] },
    processedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'outbox_events',
  }
);

// Indexes supporting efficient polling, crash recovery, and querying
OutboxEventSchema.index(
  { status: 1, nextRetryAt: 1, lockExpiresAt: 1, createdAt: 1 },
  { name: 'idx_outbox_poll' }
);
OutboxEventSchema.index({ eventType: 1, createdAt: -1 }, { name: 'idx_outbox_type_time' });
OutboxEventSchema.index({ aggregateType: 1, aggregateId: 1 }, { name: 'idx_outbox_aggregate' });
OutboxEventSchema.index({ status: 1, createdAt: -1 }, { name: 'idx_outbox_status_time' });

export const OutboxEventModel =
  mongoose.models.OutboxEvent ||
  mongoose.model<IOutboxEvent>('OutboxEvent', OutboxEventSchema);

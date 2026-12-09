import { randomUUID } from 'node:crypto';
import { ClientSession, Types } from 'mongoose';
import {
  IOutboxEvent,
  OutboxEventModel,
  OutboxEventStatus,
} from '../../models/events/outbox.model.js';
import { sanitizeAuditData } from '../audit/audit.service.js';
import { NotFoundError } from '../../errors/AppError.js';
import { logger } from '../../utils/logger.js';

export interface CreateOutboxEventInput {
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  maxRetries?: number;
  actorId?: string;
  actorType?: string;
}

export const DEFAULT_LOCK_TTL_MS = 60_000; // 60s lock TTL for crash recovery
export const BASE_RETRY_DELAY_MS = 2_000; // 2s initial backoff
export const MAX_RETRY_DELAY_MS = 3_600_000; // 1hr max delay

/**
 * Creates an outbox event.
 * If a ClientSession is provided, this write participates in the transaction,
 * guaranteeing multi-document atomicity with the business operation.
 */
export async function createOutboxEvent(
  input: CreateOutboxEventInput,
  session?: ClientSession
): Promise<IOutboxEvent> {
  const sanitizedPayload = sanitizeAuditData(input.payload) ?? {};

  const doc = {
    eventId: randomUUID(),
    eventType: input.eventType,
    aggregateType: input.aggregateType,
    aggregateId: input.aggregateId,
    actorId: input.actorId,
    actorType: input.actorType,
    payload: sanitizedPayload,
    status: 'PENDING' as OutboxEventStatus,
    retryCount: 0,
    maxRetries: input.maxRetries ?? 5,
    nextRetryAt: new Date(),
    errorHistory: [],
  };

  if (session) {
    const [created] = await OutboxEventModel.create([doc], { session });
    return created.toObject();
  }

  const created = await OutboxEventModel.create(doc);
  return created.toObject();
}

/**
 * Atomically claims the next pending or retryable outbox event.
 * Provides safe concurrent processing across multiple workers and
 * automatically reclaims stale locks if a worker crashed.
 */
export async function claimNextOutboxEvent(
  workerId: string,
  lockTtlMs = DEFAULT_LOCK_TTL_MS
): Promise<IOutboxEvent | null> {
  const now = new Date();
  const lockExpiresAt = new Date(now.getTime() + lockTtlMs);

  const claimed = await OutboxEventModel.findOneAndUpdate(
    {
      $or: [
        {
          status: { $in: ['PENDING', 'FAILED'] },
          nextRetryAt: { $lte: now },
          $or: [{ lockExpiresAt: null }, { lockExpiresAt: { $lte: now } }],
        },
        {
          status: 'PROCESSING',
          lockExpiresAt: { $lte: now }, // Crash recovery: reclaimed stale lock from crashed worker
        },
      ],
    },
    {
      $set: {
        status: 'PROCESSING',
        lockedAt: now,
        lockedBy: workerId,
        lockExpiresAt,
        lastAttemptedAt: now,
      },
    },
    {
      returnDocument: 'after',
      sort: { nextRetryAt: 1, createdAt: 1 },
    }
  )
    .lean<IOutboxEvent | null>()
    .exec();

  return claimed;
}

/**
 * Marks an event as successfully completed and clears locks.
 */
export async function markEventSuccess(
  eventId: string,
  workerId: string
): Promise<IOutboxEvent | null> {
  const now = new Date();
  return OutboxEventModel.findOneAndUpdate(
    { eventId, lockedBy: workerId },
    {
      $set: {
        status: 'COMPLETED',
        processedAt: now,
        lockedAt: null,
        lockedBy: null,
        lockExpiresAt: null,
      },
    },
    { returnDocument: 'after' }
  )
    .lean<IOutboxEvent | null>()
    .exec();
}

/**
 * Marks an event as failed with bounded retries and exponential backoff.
 * If maxRetries reached, transitions event to DEAD_LETTER status.
 */
export async function markEventFailure(
  eventId: string,
  workerId: string,
  errorMessage: string,
  baseDelayMs = BASE_RETRY_DELAY_MS
): Promise<IOutboxEvent | null> {
  const event = await OutboxEventModel.findOne({ eventId }).exec();
  if (!event) return null;

  const nextAttempt = event.retryCount + 1;
  const isDeadLetter = nextAttempt >= event.maxRetries;
  const now = new Date();

  // Exponential backoff: baseDelay * 2^(attempt - 1)
  const backoffDelay = Math.min(
    baseDelayMs * Math.pow(2, nextAttempt - 1),
    MAX_RETRY_DELAY_MS
  );
  const nextRetryAt = new Date(now.getTime() + backoffDelay);

  event.retryCount = nextAttempt;
  event.status = isDeadLetter ? 'DEAD_LETTER' : 'FAILED';
  event.nextRetryAt = nextRetryAt;
  event.lockedAt = null;
  event.lockedBy = null;
  event.lockExpiresAt = null;
  event.errorHistory.push({
    attempt: nextAttempt,
    error: errorMessage.slice(0, 1000),
    timestamp: now,
  });

  await event.save();
  return event.toObject();
}

/**
 * Replays a DEAD_LETTER or FAILED outbox event (Admin action).
 */
export async function retryDeadLetterEvent(
  eventId: string
): Promise<IOutboxEvent> {
  const event = await OutboxEventModel.findOne({ eventId }).exec();
  if (!event) {
    throw new NotFoundError(`Outbox event '${eventId}' not found.`);
  }

  event.status = 'PENDING';
  event.nextRetryAt = new Date();
  event.lockedAt = null;
  event.lockedBy = null;
  event.lockExpiresAt = null;
  await event.save();

  logger.info({ eventId: event.eventId, eventType: event.eventType }, 'Outbox event replayed by operator');
  return event.toObject();
}

export interface OutboxStats {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  deadLetter: number;
  total: number;
}

export async function getOutboxStats(): Promise<OutboxStats> {
  const counts = await OutboxEventModel.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
  ]).exec();

  const stats: OutboxStats = {
    pending: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    deadLetter: 0,
    total: 0,
  };

  for (const item of counts) {
    const status = item._id as OutboxEventStatus;
    if (status === 'PENDING') stats.pending = item.count;
    if (status === 'PROCESSING') stats.processing = item.count;
    if (status === 'COMPLETED') stats.completed = item.count;
    if (status === 'FAILED') stats.failed = item.count;
    if (status === 'DEAD_LETTER') stats.deadLetter = item.count;
    stats.total += item.count;
  }

  return stats;
}

export async function queryOutboxEvents(params: {
  status?: OutboxEventStatus | 'all';
  eventType?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: IOutboxEvent[];
  pagination: { page: number; limit: number; totalCount: number; totalPages: number };
}> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 25));
  const skip = (page - 1) * limit;

  const query: Record<string, unknown> = {};
  if (params.status && params.status !== 'all') {
    query.status = params.status;
  }
  if (params.eventType && params.eventType !== 'all') {
    query.eventType = params.eventType;
  }

  const [items, total] = await Promise.all([
    OutboxEventModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<IOutboxEvent[]>()
      .exec(),
    OutboxEventModel.countDocuments(query).exec(),
  ]);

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

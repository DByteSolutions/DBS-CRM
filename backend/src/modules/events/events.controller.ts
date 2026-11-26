import { Request, Response } from 'express';
import {
  getOutboxStats,
  queryOutboxEvents,
  retryDeadLetterEvent,
} from './outbox.service.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import {
  asyncHandler,
  getTrustedActor,
} from '../../api/controllers/controllerTypes.js';
import { OutboxEventStatus } from '../../models/events/outbox.model.js';

export const listEventsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await queryOutboxEvents({
      status: req.query.status as OutboxEventStatus | 'all',
      eventType: req.query.eventType as string,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 25,
    });

    sendPaginated(req, res, result.items, result.pagination);
  }
);

export const getEventsStatsController = asyncHandler(
  async (req: Request, res: Response) => {
    const stats = await getOutboxStats();
    sendSuccess(req, res, stats);
  }
);

export const retryEventController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const event = await retryDeadLetterEvent(req.params.id);

    await recordAuditEvent({
      actorUserId: actor.user.id,
      actorEmployeeId: actor.employee.id,
      actorName: actor.employee.fullName,
      module: 'events',
      action: 'OUTBOX_EVENT_REPLAYED',
      targetResource: 'OutboxEvent',
      targetId: event.eventId,
      requestId: req.header('X-Request-Id') ?? 'req-manual-retry',
      primaryRole: actor.user.primaryRole,
      metadata: {
        eventType: event.eventType,
        previousRetries: event.retryCount,
      },
    });

    sendSuccess(req, res, event);
  }
);

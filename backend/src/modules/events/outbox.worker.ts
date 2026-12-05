import { randomUUID } from 'node:crypto';
import {
  claimNextOutboxEvent,
  markEventFailure,
  markEventSuccess,
} from './outbox.service.js';
import { IOutboxEvent } from '../../models/events/outbox.model.js';
import { logger } from '../../utils/logger.js';
import { handleSuccessfulLogin } from '../attendance/autoAttendance.service.js';

export type EventHandler = (event: IOutboxEvent) => Promise<void>;

const eventHandlers: Map<string, EventHandler> = new Map();

/**
 * Register a domain event handler. Consumers are designed to be idempotent.
 */
export function registerEventHandler(eventType: string, handler: EventHandler): void {
  eventHandlers.set(eventType, handler);
}

// Built-in handlers for CRM domain events
registerEventHandler('EMPLOYEE_INVITATION_EMAIL', async (event) => {
  const { employeeId, employeeEmail, employeeName, role } = event.payload;
  logger.info(
    {
      eventId: event.eventId,
      employeeId,
      employeeEmail,
      employeeName,
      role,
    },
    'Processing EMPLOYEE_INVITATION_EMAIL event (Mock Delivery Dispatcher)'
  );
  // Idempotent delivery dispatch: in development/production mock delivery logs and notification records
});

registerEventHandler('ACCOUNT_ACTIVATION_NOTIFICATION', async (event) => {
  const { accountId, employeeId, activatedAt } = event.payload;
  logger.info(
    { eventId: event.eventId, accountId, employeeId, activatedAt },
    'Processing ACCOUNT_ACTIVATION_NOTIFICATION event'
  );
});

registerEventHandler('ROLE_ASSIGNMENT_CHANGED', async (event) => {
  const { employeeId, previousRole, newRole, updatedBy } = event.payload;
  logger.info(
    { eventId: event.eventId, employeeId, previousRole, newRole, updatedBy },
    'Processing ROLE_ASSIGNMENT_CHANGED event'
  );
});

registerEventHandler('SECURITY_ALERT', async (event) => {
  const { severity, message, targetResource, ipAddress } = event.payload;
  logger.warn(
    { eventId: event.eventId, severity, message, targetResource, ipAddress },
    'SECURITY_ALERT event dispatched to administrator channel'
  );
});

registerEventHandler('TASK_ASSIGNED', async (event) => {
  const { taskId, assigneeId, taskCode, title } = event.payload;
  logger.info(
    { eventId: event.eventId, taskId, assigneeId, taskCode, title },
    'Processing TASK_ASSIGNED notification event'
  );
});

registerEventHandler('LEAD_ASSIGNED', async (event) => {
  const { leadId, assigneeId, leadName } = event.payload;
  logger.info(
    { eventId: event.eventId, leadId, assigneeId, leadName },
    'Processing LEAD_ASSIGNED notification event'
  );
});

registerEventHandler('AUTO_ATTENDANCE_CHECKIN', async (event) => {
  const { employeeId, userId, loginTimestamp, requestId, ipAddress } = event.payload as {
    employeeId: string;
    userId: string;
    loginTimestamp: string;
    requestId: string;
    ipAddress?: string;
  };
  logger.info(
    { eventId: event.eventId, employeeId, userId, loginTimestamp },
    'Processing AUTO_ATTENDANCE_CHECKIN event'
  );
  // Call the actual check-in logic directly
  await handleSuccessfulLogin(
    employeeId,
    userId,
    new Date(loginTimestamp),
    {
      requestId,
      ipAddress,
    }
  );
});

export interface OutboxWorkerOptions {
  pollIntervalMs?: number;
  lockTtlMs?: number;
  batchSize?: number;
}

export class OutboxWorker {
  private workerId: string;
  private isRunning = false;
  private isProcessing = false;
  private timer: NodeJS.Timeout | null = null;
  private options: Required<OutboxWorkerOptions>;

  constructor(options: OutboxWorkerOptions = {}) {
    this.workerId = `worker-${process.pid}-${randomUUID().slice(0, 8)}`;
    this.options = {
      pollIntervalMs: options.pollIntervalMs ?? 5_000,
      lockTtlMs: options.lockTtlMs ?? 60_000,
      batchSize: options.batchSize ?? 5,
    };
  }

  public getWorkerId(): string {
    return this.workerId;
  }

  public getIsRunning(): boolean {
    return this.isRunning;
  }

  public async processBatch(): Promise<number> {
    if (this.isProcessing) return 0;
    this.isProcessing = true;

    let processedCount = 0;
    try {
      for (let i = 0; i < this.options.batchSize; i++) {
        const event = await claimNextOutboxEvent(this.workerId, this.options.lockTtlMs);
        if (!event) {
          break; // No pending events ready
        }

        try {
          const handler = eventHandlers.get(event.eventType);
          if (handler) {
            await handler(event);
          } else {
            logger.warn(
              { eventId: event.eventId, eventType: event.eventType },
              'No registered handler for outbox event type; marking complete'
            );
          }

          await markEventSuccess(event.eventId, this.workerId);
          processedCount++;
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : String(err);
          logger.error(
            { eventId: event.eventId, eventType: event.eventType, err: errorMsg },
            'Failed processing outbox event'
          );
          await markEventFailure(event.eventId, this.workerId, errorMsg);
        }
      }
    } finally {
      this.isProcessing = false;
    }

    return processedCount;
  }

  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info({ workerId: this.workerId }, 'Outbox worker started');

    const loop = async () => {
      if (!this.isRunning) return;
      try {
        await this.processBatch();
      } catch (err) {
        logger.error({ err, workerId: this.workerId }, 'Error in outbox worker loop');
      } finally {
        if (this.isRunning) {
          this.timer = setTimeout(loop, this.options.pollIntervalMs);
        }
      }
    };

    // Run first batch immediately, then poll
    void loop();
  }

  public async stop(): Promise<void> {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    // Wait for in-flight processing to complete
    let waitCount = 0;
    while (this.isProcessing && waitCount < 20) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      waitCount++;
    }

    logger.info({ workerId: this.workerId }, 'Outbox worker stopped cleanly');
  }
}

// Singleton worker instance for application runtime
let defaultWorkerInstance: OutboxWorker | null = null;

export function getOutboxWorker(options?: OutboxWorkerOptions): OutboxWorker {
  if (!defaultWorkerInstance) {
    defaultWorkerInstance = new OutboxWorker(options);
  }
  return defaultWorkerInstance;
}

export function startGlobalOutboxWorker(options?: OutboxWorkerOptions): OutboxWorker {
  const worker = getOutboxWorker(options);
  worker.start();
  return worker;
}

export async function stopGlobalOutboxWorker(): Promise<void> {
  if (defaultWorkerInstance) {
    await defaultWorkerInstance.stop();
    defaultWorkerInstance = null;
  }
}

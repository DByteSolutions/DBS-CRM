import { randomUUID } from 'node:crypto';
import { EmailLogModel } from '../../models/index.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { attemptDelivery } from './email.service.js';

const PERMANENT_FAILURE_CATEGORIES = [
  'AUTHENTICATION',
  'RECIPIENT_REJECTED',
  'TLS',
  'CONFIGURATION',
];

export interface EmailWorkerOptions {
  pollIntervalMs?: number;
  batchSize?: number;
  lockTtlMs?: number;
}

export class EmailWorker {
  private readonly workerId: string;
  private readonly options: Required<EmailWorkerOptions>;
  private isRunning = false;
  private isProcessing = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(options: EmailWorkerOptions = {}) {
    this.workerId = `email-worker-${randomUUID().slice(0, 8)}`;
    this.options = {
      pollIntervalMs: options.pollIntervalMs ?? env.EMAIL_WORKER_POLL_INTERVAL_MS,
      batchSize: options.batchSize ?? env.EMAIL_WORKER_BATCH_SIZE,
      lockTtlMs: options.lockTtlMs ?? 60_000,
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
    let processed = 0;
    try {
      const now = new Date();
      const due = await EmailLogModel.find({
        status: { $in: ['PENDING', 'FAILED'] },
        lastFailureCategory: { $nin: PERMANENT_FAILURE_CATEGORIES },
        nextAttemptAt: { $lte: now },
        $expr: { $lt: ['$attemptCount', '$maxAttempts'] },
      })
        .sort({ nextAttemptAt: 1, createdAt: 1 })
        .limit(this.options.batchSize)
        .lean();

      for (const doc of due) {
        try {
          const result = await attemptDelivery(doc as never, this.workerId);
          if (result.status === 'ACCEPTED' || result.status === 'FAILED' || result.status === 'DEAD_LETTER') {
            processed++;
          }
        } catch (err) {
          logger.error(
            { err, emailLogId: String((doc as { _id?: unknown })._id) },
            'Email worker failed to process log entry'
          );
        }
      }
    } finally {
      this.isProcessing = false;
    }
    return processed;
  }

  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info({ workerId: this.workerId }, 'Email delivery worker started');

    const loop = async () => {
      if (!this.isRunning) return;
      try {
        await this.processBatch();
      } catch (err) {
        logger.error({ err, workerId: this.workerId }, 'Error in email worker loop');
      } finally {
        if (this.isRunning) {
          this.timer = setTimeout(loop, this.options.pollIntervalMs);
        }
      }
    };

    void loop();
  }

  public async stop(): Promise<void> {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    let waitCount = 0;
    while (this.isProcessing && waitCount < 20) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      waitCount++;
    }
    logger.info({ workerId: this.workerId }, 'Email delivery worker stopped cleanly');
  }
}

let defaultWorker: EmailWorker | null = null;

export function startGlobalEmailWorker(options?: EmailWorkerOptions): EmailWorker {
  if (!defaultWorker) {
    defaultWorker = new EmailWorker(options);
  }
  defaultWorker.start();
  return defaultWorker;
}

export async function stopGlobalEmailWorker(): Promise<void> {
  if (defaultWorker) {
    await defaultWorker.stop();
    defaultWorker = null;
  }
}

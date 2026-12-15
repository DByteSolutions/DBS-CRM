import mongoose, { ClientSession } from 'mongoose';
import { AppError } from '../errors/AppError.js';
import { logger } from '../utils/logger.js';
import {
  getDatabaseConnection,
  getDatabaseStatus,
  isDatabaseReady,
  refreshDatabaseTopology,
} from './connection.js';
import {
  DatabaseTransactionsUnavailableError,
  isTransientTransactionError,
} from './databaseErrors.js';

export interface DatabaseTransactionOptions {
  maxRetries?: number;
  timeoutMs?: number;
  requestId?: string;
}

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Executes a multi-document operation inside an ACID MongoDB replica-set transaction.
 * Strictly fails closed with 503 DATABASE_TRANSACTIONS_UNAVAILABLE when transactions
 * are unavailable — NEVER falls back to non-transactional sequential writes.
 */
export async function withDatabaseTransaction<T>(
  operation: (session: ClientSession) => Promise<T>,
  options: DatabaseTransactionOptions = {}
): Promise<T> {
  let status = getDatabaseStatus();
  if ((!isDatabaseReady() || !status.transactionsSupported) && status.readyState === 1) {
    await refreshDatabaseTopology().catch(() => {});
    status = getDatabaseStatus();
  }
  if (!isDatabaseReady() || !status.transactionsSupported) {
    logger.error(
      {
        requestId: options.requestId,
        dbState: status.state,
        topologyType: status.topologyType,
        transactionsSupported: status.transactionsSupported,
      },
      'Rejected atomic operation because MongoDB transactions are unavailable'
    );
    throw new DatabaseTransactionsUnavailableError(
      'Database transactions are unavailable; atomic operation aborted safely.',
      { state: status.state, topologyType: status.topologyType }
    );
  }

  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const connection = getDatabaseConnection();
  const startedAt = Date.now();

  let attempt = 0;

  while (true) {
    attempt += 1;
    let session: ClientSession | null = null;

    try {
      session = await connection.startSession();
      let result!: T;

      await session.withTransaction(async () => {
        if (Date.now() - startedAt > timeoutMs) {
          throw new Error('Transaction execution exceeded configured timeout.');
        }
        result = await operation(session as ClientSession);
        if (Date.now() - startedAt > timeoutMs) {
          throw new Error('Transaction execution exceeded configured timeout.');
        }
      });

      return result;
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }

      const elapsed = Date.now() - startedAt;
      const canRetry =
        isTransientTransactionError(err) &&
        attempt <= maxRetries &&
        elapsed < timeoutMs;

      if (canRetry) {
        const backoffMs = Math.min(50 * Math.pow(2, attempt - 1), 500);
        logger.warn(
          {
            requestId: options.requestId,
            attempt,
            maxRetries,
            backoffMs,
            errMessage: err instanceof Error ? err.message : 'Transient transaction error',
          },
          'Retrying MongoDB transaction after transient error'
        );
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        continue;
      }

      logger.error(
        {
          requestId: options.requestId,
          attempt,
          elapsedMs: elapsed,
          errName: err instanceof Error ? err.name : 'UnknownError',
          errMessage: err instanceof Error ? err.message : 'Transaction failed',
        },
        'MongoDB transaction aborted'
      );
      throw err;
    } finally {
      if (session) {
        try {
          await session.endSession();
        } catch (endErr) {
          logger.warn(
            {
              requestId: options.requestId,
              errMessage: endErr instanceof Error ? endErr.message : 'Session close warning',
            },
            'Failed to close MongoDB ClientSession cleanly'
          );
        }
      }
    }
  }
}

export type { ClientSession };
export { mongoose };

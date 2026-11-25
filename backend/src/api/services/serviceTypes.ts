import { ClientSession } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  DatabaseTransactionOptions,
  withDatabaseTransaction,
} from '../../database/transaction.js';

export interface ServiceExecutionContext {
  requestId?: string;
  actor?: AuthenticatedActor;
  session?: ClientSession;
}

export type TransactionalServiceContext = ServiceExecutionContext & {
  session: ClientSession;
};

/**
 * Runs a service operation inside a MongoDB replica-set transaction.
 * If the context already carries an active ClientSession, reuses it
 * without starting a nested transaction.
 */
export async function runInTransaction<T>(
  ctx: ServiceExecutionContext,
  operation: (txCtx: TransactionalServiceContext) => Promise<T>,
  options: Omit<DatabaseTransactionOptions, 'requestId'> = {}
): Promise<T> {
  if (ctx.session) {
    return operation({
      ...ctx,
      session: ctx.session,
    });
  }

  return withDatabaseTransaction(
    async (session) =>
      operation({
        ...ctx,
        session,
      }),
    {
      ...options,
      requestId: ctx.requestId,
    }
  );
}

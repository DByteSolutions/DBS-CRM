import { AppError } from '../errors/AppError.js';

export class DatabaseTransactionsUnavailableError extends AppError {
  constructor(
    message = 'Database multi-document transactions are currently unavailable.',
    details?: unknown
  ) {
    super(message, 503, 'DATABASE_TRANSACTIONS_UNAVAILABLE', details);
  }
}

export class DatabaseConnectionError extends AppError {
  constructor(message = 'Database connection is unavailable.', details?: unknown) {
    super(message, 503, 'SERVICE_UNAVAILABLE', details);
  }
}

export class DatabaseTransactionError extends AppError {
  constructor(message = 'Database transaction failed and was rolled back.', details?: unknown) {
    super(message, 500, 'INTERNAL_SERVER_ERROR', details);
  }
}

const TRANSIENT_ERROR_CODES = new Set([
  6,     // HostUnreachable
  7,     // HostNotFound
  89,    // NetworkTimeout
  91,    // ShutdownInProgress
  112,   // WriteConflict
  189,   // PrimarySteppedDown
  9001,  // SocketException
  10107, // NotWritablePrimary
  11600, // InterruptedAtShutdown
  11602, // InterruptedDueToReplStateChange
  13435, // NotPrimaryNoSecondaryOk
  13436, // NotPrimaryOrSecondary
]);

export function hasErrorLabel(err: unknown, label: string): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { errorLabels?: unknown; hasErrorLabel?: (l: string) => boolean };
  if (typeof candidate.hasErrorLabel === 'function') {
    return candidate.hasErrorLabel(label);
  }
  if (Array.isArray(candidate.errorLabels)) {
    return candidate.errorLabels.includes(label);
  }
  return false;
}

/**
 * Determines whether a database error is safely retryable.
 * Never retries application-level errors (validation, auth, permission, conflict)
 * or permanent schema/duplicate-key (11000) errors.
 */
export function isTransientTransactionError(err: unknown): boolean {
  if (err instanceof AppError) {
    return false;
  }

  if (
    hasErrorLabel(err, 'TransientTransactionError') ||
    hasErrorLabel(err, 'UnknownTransactionCommitResult')
  ) {
    return true;
  }

  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'number') {
      if (code === 11000) return false; // DuplicateKey is permanent
      return TRANSIENT_ERROR_CODES.has(code);
    }
  }

  return false;
}

/**
 * Strips username, password, and query credentials from a MongoDB URI before logging.
 */
export function sanitizeMongoUriForLog(uri: string): string {
  try {
    const parsed = new URL(uri);
    const protocol = parsed.protocol;
    const host = parsed.host;
    const pathname = parsed.pathname || '';
    return `${protocol}//${host}${pathname}`;
  } catch {
    return '[REDACTED_MONGODB_URI]';
  }
}

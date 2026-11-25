import { Types } from 'mongoose';

const DEFAULT_SENSITIVE_FIELDS = new Set<string>([
  'password',
  'passwordHash',
  'token',
  'tokenHash',
  'refreshToken',
  'refreshTokenHash',
  'mfaSecret',
  'secret',
  'secretKey',
  'apiKey',
  'encryptedFileKey',
  'privateKey',
  '__v',
]);

export interface SerializeOptions {
  /** Additional field names to strip recursively. */
  stripFields?: readonly string[];
  /** When provided, only these top-level keys (plus 'id' if present) are returned. */
  allowFields?: readonly string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function toPlainValue(value: unknown): unknown {
  if (value instanceof Types.ObjectId) {
    return value.toHexString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (
    value !== null &&
    typeof value === 'object' &&
    'toObject' in value &&
    typeof (value as { toObject?: unknown }).toObject === 'function'
  ) {
    return (value as { toObject: () => unknown }).toObject();
  }
  return value;
}

function sanitizeRecursive(
  input: unknown,
  blocked: Set<string>,
  seen: WeakSet<object>
): unknown {
  const normalized = toPlainValue(input);

  if (normalized === null || typeof normalized !== 'object') {
    return normalized;
  }

  if (seen.has(normalized)) {
    return undefined;
  }
  seen.add(normalized);

  if (Array.isArray(normalized)) {
    return normalized.map((item) => sanitizeRecursive(item, blocked, seen));
  }

  if (!isPlainObject(normalized)) {
    return normalized;
  }

  const output: Record<string, unknown> = {};

  if ('_id' in normalized && normalized._id !== undefined && !('id' in normalized)) {
    output.id = toPlainValue(normalized._id);
  }

  for (const [key, rawVal] of Object.entries(normalized)) {
    if (key === '_id' || blocked.has(key)) {
      continue;
    }
    output[key] = sanitizeRecursive(rawVal, blocked, seen);
  }

  return output;
}

/**
 * Safely serializes a Mongoose document, lean record, or plain DTO for API responses.
 * - Maps `_id` -> `id` and drops `_id` and `__v`
 * - Strips secret/credential/internal fields recursively
 * - Optionally restricts top-level output to an explicit allowlist
 */
export function serializeDto<T extends Record<string, unknown>>(
  input: unknown,
  options: SerializeOptions = {}
): T {
  const blocked = new Set(DEFAULT_SENSITIVE_FIELDS);
  if (options.stripFields) {
    for (const field of options.stripFields) {
      blocked.add(field);
    }
  }

  const sanitized = sanitizeRecursive(input, blocked, new WeakSet()) as Record<
    string,
    unknown
  >;

  if (!options.allowFields || !isPlainObject(sanitized)) {
    return sanitized as T;
  }

  const allowSet = new Set(options.allowFields);
  const projected: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(sanitized)) {
    if (allowSet.has(key)) {
      projected[key] = val;
    }
  }
  return projected as T;
}

export function serializeDtoList<T extends Record<string, unknown>>(
  items: readonly unknown[],
  options: SerializeOptions = {}
): T[] {
  return items.map((item) => serializeDto<T>(item, options));
}

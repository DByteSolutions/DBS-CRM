import crypto from 'node:crypto';
import { CookieOptions, Response } from 'express';
import { ClientSession, Types } from 'mongoose';
import { AuthAssuranceLevel, UserRole } from '@dream-byte/shared';
import { env } from '../../config/env.js';
import { ISession, SessionModel } from '../../models/access/index.js';

export interface SessionRecordWithId extends ISession {
  _id: Types.ObjectId;
  createdAt?: Date;
}

export interface IssuedSessionResult {
  sessionId: string;
  rawSessionToken: string;
  rawCsrfToken: string;
  expiresAt: Date;
  absoluteExpiresAt: Date;
  assuranceLevel: AuthAssuranceLevel;
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

// Sentinel expiry used when idle/absolute timeouts are disabled (env value 0).
// Far enough in the future that the TTL index never evicts the session.
const NEVER_EXPIRES_AT = new Date('9999-06-01T00:00:00.000Z');
// Browsers cap persistent cookie lifetimes at ~400 days; clamp accordingly.
const MAX_SESSION_COOKIE_AGE_MS = 400 * 24 * 60 * 60 * 1000;

export function getIdleTimeoutMsForRole(primaryRole: UserRole): number {
  const minutes =
    primaryRole === 'SUPER_ADMIN'
      ? env.SESSION_ADMIN_IDLE_TIMEOUT_MINUTES
      : env.SESSION_IDLE_TIMEOUT_MINUTES;
  return minutes > 0 ? minutes * 60 * 1000 : Number.POSITIVE_INFINITY;
}

export function getAbsoluteLifetimeMs(
  primaryRole: UserRole,
  rememberMe = false
): number {
  // An absolute lifetime of 0 disables expiry entirely — remember-me cannot
  // shorten an already-unbounded session.
  if (env.SESSION_ABSOLUTE_LIFETIME_HOURS <= 0) {
    return Number.POSITIVE_INFINITY;
  }
  const ms =
    rememberMe && primaryRole !== 'SUPER_ADMIN' && primaryRole !== 'FINANCE'
      ? env.SESSION_REMEMBER_ME_DAYS * 24 * 60 * 60 * 1000
      : env.SESSION_ABSOLUTE_LIFETIME_HOURS * 60 * 60 * 1000;
  return ms > 0 ? ms : Number.POSITIVE_INFINITY;
}

/** Cookie maxAge for the auth cookies — never Infinity, capped at the browser limit. */
export function getSessionCookieMaxAgeMs(
  primaryRole: UserRole,
  rememberMe = false
): number {
  const ms = getAbsoluteLifetimeMs(primaryRole, rememberMe);
  return Number.isFinite(ms) ? Math.min(ms, MAX_SESSION_COOKIE_AGE_MS) : MAX_SESSION_COOKIE_AGE_MS;
}

export function buildSessionCookieOptions(maxAgeMs: number): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function buildCsrfCookieOptions(maxAgeMs: number): CookieOptions {
  return {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function attachAuthCookies(
  res: Response,
  rawSessionToken: string,
  rawCsrfToken: string,
  maxAgeMs: number
): void {
  res.cookie(env.SESSION_COOKIE_NAME, rawSessionToken, buildSessionCookieOptions(maxAgeMs));
  res.cookie(env.CSRF_COOKIE_NAME, rawCsrfToken, buildCsrfCookieOptions(maxAgeMs));
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(env.SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
  res.clearCookie(env.CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
}

export async function createAuthenticatedSession(
  params: {
    userId: Types.ObjectId;
    primaryRole: UserRole;
    rememberMe?: boolean;
    assuranceLevel?: AuthAssuranceLevel;
    ipAddress?: string;
    userAgent?: string;
  },
  dbSession?: ClientSession
): Promise<IssuedSessionResult> {
  const now = new Date();
  const assuranceLevel: AuthAssuranceLevel = params.assuranceLevel ?? 'PASSWORD';
  const ENROLLMENT_SESSION_MS = 15 * 60 * 1000;
  const idleMs =
    assuranceLevel === 'MFA_ENROLLMENT_ONLY'
      ? ENROLLMENT_SESSION_MS
      : getIdleTimeoutMsForRole(params.primaryRole);
  const absoluteMs =
    assuranceLevel === 'MFA_ENROLLMENT_ONLY'
      ? ENROLLMENT_SESSION_MS
      : getAbsoluteLifetimeMs(params.primaryRole, params.rememberMe);
  const absoluteExpiresAt = Number.isFinite(absoluteMs)
    ? new Date(now.getTime() + absoluteMs)
    : NEVER_EXPIRES_AT;
  const expiresAt = Number.isFinite(idleMs)
    ? new Date(Math.min(now.getTime() + idleMs, absoluteExpiresAt.getTime()))
    : absoluteExpiresAt;

  const rawSessionToken = generateOpaqueToken();
  const rawCsrfToken = generateOpaqueToken();

  const doc = new SessionModel({
    userId: params.userId,
    sessionTokenHash: hashOpaqueToken(rawSessionToken),
    csrfTokenHash: hashOpaqueToken(rawCsrfToken),
    assuranceLevel,
    expiresAt,
    absoluteExpiresAt,
    lastActivityAt: now,
    isRevoked: false,
    userAgent: params.userAgent?.slice(0, 512),
    ipAddress: params.ipAddress?.slice(0, 64),
  });

  const saved = await doc.save({ session: dbSession });

  return {
    sessionId: saved._id.toHexString(),
    rawSessionToken,
    rawCsrfToken,
    expiresAt,
    absoluteExpiresAt,
    assuranceLevel,
  };
}

export type SessionLookupOutcome =
  | { status: 'VALID'; session: SessionRecordWithId }
  | { status: 'MISSING' }
  | { status: 'REVOKED' }
  | { status: 'EXPIRED'; sessionId: string; userId: Types.ObjectId };

export async function validateSessionToken(
  rawSessionToken: string,
  primaryRoleForIdle?: UserRole
): Promise<SessionLookupOutcome> {
  if (!rawSessionToken || typeof rawSessionToken !== 'string') {
    return { status: 'MISSING' };
  }

  const tokenHash = hashOpaqueToken(rawSessionToken);
  const session = await SessionModel.findOne({ sessionTokenHash: tokenHash })
    .select('+sessionTokenHash +csrfTokenHash')
    .lean<SessionRecordWithId | null>()
    .exec();

  if (!session) {
    return { status: 'MISSING' };
  }

  if (session.isRevoked) {
    return { status: 'REVOKED' };
  }

  const now = new Date();
  if (
    now.getTime() >= session.absoluteExpiresAt.getTime() ||
    now.getTime() >= session.expiresAt.getTime()
  ) {
    await SessionModel.updateOne(
      { _id: session._id, isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedAt: now,
          revokedReason: 'SESSION_EXPIRED',
        },
      }
    ).exec();

    return {
      status: 'EXPIRED',
      sessionId: session._id.toHexString(),
      userId: session.userId,
    };
  }

  const throttleMs = env.SESSION_ACTIVITY_THROTTLE_SECONDS * 1000;
  if (now.getTime() - session.lastActivityAt.getTime() >= throttleMs) {
    const idleMs = primaryRoleForIdle
      ? getIdleTimeoutMsForRole(primaryRoleForIdle)
      : env.SESSION_IDLE_TIMEOUT_MINUTES > 0
        ? env.SESSION_IDLE_TIMEOUT_MINUTES * 60 * 1000
        : Number.POSITIVE_INFINITY;
    const nextIdle = new Date(
      Math.min(now.getTime() + idleMs, session.absoluteExpiresAt.getTime())
    );

    await SessionModel.updateOne(
      { _id: session._id, isRevoked: false },
      {
        $set: {
          lastActivityAt: now,
          expiresAt: nextIdle,
        },
      }
    ).exec();

    session.lastActivityAt = now;
    session.expiresAt = nextIdle;
  }

  return { status: 'VALID', session };
}

export async function revokeSessionById(
  sessionId: string,
  reason = 'LOGOUT',
  dbSession?: ClientSession
): Promise<boolean> {
  if (!Types.ObjectId.isValid(sessionId)) {
    return false;
  }
  const result = await SessionModel.updateOne(
    { _id: new Types.ObjectId(sessionId), isRevoked: false },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: reason,
      },
    },
    { session: dbSession }
  ).exec();
  return result.modifiedCount > 0;
}

export async function revokeAllUserSessions(
  userId: Types.ObjectId | string,
  reason = 'LOGOUT_ALL',
  dbSession?: ClientSession
): Promise<number> {
  const userObjId =
    typeof userId === 'string' ? new Types.ObjectId(userId) : userId;

  const result = await SessionModel.updateMany(
    { userId: userObjId, isRevoked: false },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: reason,
      },
    },
    { session: dbSession }
  ).exec();
  return result.modifiedCount;
}

export async function listActiveUserSessions(
  userId: Types.ObjectId | string,
  currentSessionId?: string
) {
  const userObjId =
    typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
  const now = new Date();

  const docs = await SessionModel.find({
    userId: userObjId,
    isRevoked: false,
    expiresAt: { $gt: now },
    absoluteExpiresAt: { $gt: now },
  })
    .sort({ lastActivityAt: -1 })
    .lean<SessionRecordWithId[]>()
    .exec();

  return docs.map((s) => ({
    sessionId: s._id.toHexString(),
    isCurrent: currentSessionId ? s._id.toHexString() === currentSessionId : false,
    assuranceLevel: s.assuranceLevel,
    lastActivityAt: s.lastActivityAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    absoluteExpiresAt: s.absoluteExpiresAt.toISOString(),
    ipAddress: s.ipAddress,
    userAgent: s.userAgent,
    createdAt: s.createdAt ? s.createdAt.toISOString() : undefined,
  }));
}

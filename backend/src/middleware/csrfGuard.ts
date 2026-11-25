import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { CsrfInvalidError } from '../errors/AppError.js';
import { hashOpaqueToken } from '../modules/auth/session.service.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function safeHashEqual(hashA: string, hashB: string): boolean {
  const bufA = Buffer.from(hashA, 'hex');
  const bufB = Buffer.from(hashB, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractOriginFromReferer(referer: string): string | null {
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

/**
 * Defense-in-depth CSRF protection for cookie-authenticated state-changing endpoints:
 * 1. Validates Origin / Referer against configured FRONTEND_ORIGINS when present.
 * 2. Requires X-CSRF-Token header matching either:
 *    - the server-stored session.csrfTokenHash (for authenticated requests), OR
 *    - the double-submit dbs_csrf cookie (for pre-auth requests like /login).
 */
export function csrfGuard(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  if (originHeader) {
    if (!env.FRONTEND_ORIGINS.includes(originHeader)) {
      next(new CsrfInvalidError('Request origin is not permitted.'));
      return;
    }
  } else if (refererHeader) {
    const refererOrigin = extractOriginFromReferer(refererHeader);
    if (!refererOrigin || !env.FRONTEND_ORIGINS.includes(refererOrigin)) {
      next(new CsrfInvalidError('Request referer origin is not permitted.'));
      return;
    }
  }

  const headerToken = req.get('x-csrf-token');
  if (!headerToken || typeof headerToken !== 'string' || headerToken.length < 16) {
    next(new CsrfInvalidError('Missing or malformed CSRF token.'));
    return;
  }

  const headerHash = hashOpaqueToken(headerToken);

  if (req.authSession?.csrfTokenHash) {
    if (!safeHashEqual(headerHash, req.authSession.csrfTokenHash)) {
      next(new CsrfInvalidError('CSRF token mismatch for active session.'));
      return;
    }
    next();
    return;
  }

  const cookieToken = req.cookies?.[env.CSRF_COOKIE_NAME] as string | undefined;
  if (!cookieToken || typeof cookieToken !== 'string') {
    next(new CsrfInvalidError('Missing CSRF cookie.'));
    return;
  }

  const cookieHash = hashOpaqueToken(cookieToken);
  if (!safeHashEqual(headerHash, cookieHash)) {
    next(new CsrfInvalidError('CSRF token mismatch.'));
    return;
  }

  next();
}

import { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { env } from '../config/env.js';
import {
  AuthenticationRequiredError,
  MfaRequiredError,
  PermissionDeniedError,
} from '../errors/AppError.js';
import { IUser, UserModel, EmployeeModel, IEmployee } from '../models/identity/index.js';
import {
  clearAuthCookies,
  revokeAllUserSessions,
  SessionRecordWithId,
  validateSessionToken,
} from '../modules/auth/session.service.js';
import { resolveAuthenticatedActor } from '../authorization/roleResolver.js';
import { recordSecurityAuditEvent } from '../modules/auth/auth.audit.js';
import { requiresMfaVerification } from '../authorization/sensitivePermissions.js';

declare global {
  namespace Express {
    interface Request {
      authSession?: SessionRecordWithId;
    }
  }
}

function createAuthenticateMiddleware(allowEnrollmentOnly: boolean) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');

      const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
      if (!rawToken) {
        next(new AuthenticationRequiredError('Authentication session is required.'));
        return;
      }

      const lookup = await validateSessionToken(rawToken);
      if (lookup.status !== 'VALID') {
        clearAuthCookies(res);
        if (lookup.status === 'EXPIRED') {
          await recordSecurityAuditEvent({
            actorUserId: lookup.userId,
            action: 'SESSION_EXPIRED',
            targetResource: 'sessions',
            targetId: lookup.sessionId,
            requestId: req.requestId,
            ipAddress: req.ip,
          });
        }
        next(new AuthenticationRequiredError('Session is invalid or has expired.'));
        return;
      }

      // Fetch user profile and linked employee record in parallel — both only
      // depend on session.userId. This removes one sequential DB round-trip
      // from every authenticated API request.
      const [user, prefetchedEmployee] = await Promise.all([
        UserModel.findById(lookup.session.userId)
          .select('-passwordHash -mfaSecretEncrypted -mfaBackupCodeHashes -passwordHistory')
          .lean<(IUser & { _id: Types.ObjectId }) | null>()
          .exec(),
        EmployeeModel.findOne({
          userId: lookup.session.userId,
          isDeleted: false,
        })
          .lean<(IEmployee & { _id: Types.ObjectId }) | null>()
          .exec(),
      ]);

      if (!user || user.isDeleted || user.status !== 'ACTIVE') {
        if (user) {
          await revokeAllUserSessions(user._id, 'ACCOUNT_INACTIVE');
        }
        clearAuthCookies(res);
        next(new PermissionDeniedError('User account is inactive or disabled.'));
        return;
      }

      if (
        !allowEnrollmentOnly &&
        lookup.session.assuranceLevel === 'MFA_ENROLLMENT_ONLY'
      ) {
        next(
          new MfaRequiredError(
            'MFA enrollment must be completed before accessing CRM resources.'
          )
        );
        return;
      }

      // Re-check role-specific idle timeout (e.g., tighter 30m timeout for SUPER_ADMIN).
      // A configured value of 0 disables the idle timeout entirely.
      const idleTimeoutMinutes =
        user.primaryRole === 'SUPER_ADMIN'
          ? env.SESSION_ADMIN_IDLE_TIMEOUT_MINUTES
          : env.SESSION_IDLE_TIMEOUT_MINUTES;
      const now = Date.now();
      const idleLimitMs = idleTimeoutMinutes * 60 * 1000;
      if (idleTimeoutMinutes > 0 && now - lookup.session.lastActivityAt.getTime() > idleLimitMs) {
        await revokeAllUserSessions(user._id, 'ADMIN_IDLE_TIMEOUT');
        clearAuthCookies(res);
        next(new AuthenticationRequiredError('Session timed out due to inactivity.'));
        return;
      }

      const actor = await resolveAuthenticatedActor(user, lookup.session, prefetchedEmployee);
      req.actor = actor;
      req.authSession = lookup.session;
      next();
    } catch (err) {
      if (err instanceof PermissionDeniedError || err instanceof AuthenticationRequiredError) {
        clearAuthCookies(res);
      }
      next(err);
    }
  };
}

export const authenticateSession = createAuthenticateMiddleware(false);
export const authenticateMfaEnrollmentSession = createAuthenticateMiddleware(true);

/**
 * Optional session middleware: attaches req.authSession if a valid session
 * cookie is present but NEVER blocks the request.  Used on the GET /auth/csrf
 * endpoint so that getCsrfTokenController can detect an active session and
 * return its bound CSRF token without overwriting the cookie.
 */
export async function optionalSession(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
    if (rawToken) {
      const lookup = await validateSessionToken(rawToken);
      if (lookup.status === 'VALID') {
        req.authSession = lookup.session;
      }
    }
  } catch {
    // Best-effort: never block CSRF token retrieval because of a session error.
  }
  next();
}

export function requireMfaVerified(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.actor) {
    next(new AuthenticationRequiredError());
    return;
  }

  if (requiresMfaVerification(req.actor)) {
    next(new MfaRequiredError());
    return;
  }

  next();
}

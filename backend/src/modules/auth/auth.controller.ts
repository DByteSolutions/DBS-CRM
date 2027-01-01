import { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { resolveTrustedClientIp } from '../../utils/clientIp.js';
import { toAuthMeDto } from './auth.dto.js';
import {
  activateAccountWithSetupToken,
  initiateMfaEnrollment,
  initiatePasswordReset,
  loginWithCredentials,
  logoutAllUserSessions,
  logoutSingleSession,
  resetPasswordWithToken,
  validateResetToken,
  validateSetupToken,
  verifyMfaEnrollment,
} from './auth.service.js';
import {
  attachAuthCookies,
  buildCsrfCookieOptions,
  clearAuthCookies,
  generateOpaqueToken,
  getSessionCookieMaxAgeMs,
  listActiveUserSessions,
} from './session.service.js';
import {
  LoginBody,
  SetupAccountBody,
  ValidateSetupTokenBody,
  ForgotPasswordBody,
  ResetPasswordBody,
  ValidateResetTokenBody,
} from './auth.validation.js';

export const getCsrfTokenController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');

    // If the request already carries a valid authenticated session the
    // session.csrfTokenHash already exists in the database and the matching
    // raw token was set in the dbs_csrf cookie when that session was created.
    // Re-generating a new anonymous token here would overwrite that cookie and
    // cause every subsequent state-changing request to fail with
    // "CSRF token mismatch for active session." (csrfGuard compares the
    // submitted header against the session's stored hash, not the cookie).
    //
    // When a session is active: read the existing cookie value and return it.
    // When no session exists: generate a fresh double-submit token as before.
    const existingCookieToken = req.cookies?.[env.CSRF_COOKIE_NAME] as string | undefined;
    if (req.authSession && existingCookieToken && existingCookieToken.length >= 16) {
      // Return the session-bound token already in the cookie without touching it.
      sendSuccess(req, res, { csrfToken: existingCookieToken });
      return;
    }

    const token = generateOpaqueToken();
    const maxAgeMs = env.SESSION_ABSOLUTE_LIFETIME_HOURS * 60 * 60 * 1000;
    res.cookie(env.CSRF_COOKIE_NAME, token, buildCsrfCookieOptions(maxAgeMs));
    sendSuccess(req, res, { csrfToken: token });
  }
);

export const loginController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as LoginBody;
    const existingSessionToken = req.cookies?.[env.SESSION_COOKIE_NAME] as
      | string
      | undefined;

    const resolvedIp = resolveTrustedClientIp(req);
    const { actor, session } = await loginWithCredentials(body, {
      requestId: req.requestId,
      ipAddress: resolvedIp.ip ?? undefined,
      userAgent: req.get('user-agent'),
      existingSessionToken,
    });

    const cookieMaxAgeMs =
      session.assuranceLevel === 'MFA_ENROLLMENT_ONLY'
        ? 15 * 60 * 1000
        : getSessionCookieMaxAgeMs(actor.user.primaryRole, body.rememberMe);
    attachAuthCookies(
      res,
      session.rawSessionToken,
      session.rawCsrfToken,
      cookieMaxAgeMs
    );

    sendSuccess(
      req,
      res,
      {
        ...toAuthMeDto(actor),
        mfaEnrollmentRequired: session.assuranceLevel === 'MFA_ENROLLMENT_ONLY',
      },
      {
        message:
          session.assuranceLevel === 'MFA_ENROLLMENT_ONLY'
            ? 'MFA enrollment is required before accessing CRM resources.'
            : 'Login successful.',
      }
    );
  }
);

export const logoutController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const actor = getTrustedActor(req);

    await logoutSingleSession(actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    clearAuthCookies(res);
    sendSuccess(req, res, { loggedOut: true }, { message: 'Successfully logged out.' });
  }
);

export const logoutAllController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const actor = getTrustedActor(req);

    const revokedCount = await logoutAllUserSessions(actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    clearAuthCookies(res);
    sendSuccess(
      req,
      res,
      { revokedCount },
      { message: 'All active sessions have been revoked.' }
    );
  }
);

export const getMeController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const actor = getTrustedActor(req);
    sendSuccess(req, res, toAuthMeDto(actor));
  }
);

export const getSessionsController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const actor = getTrustedActor(req);
    const sessions = await listActiveUserSessions(
      actor.user.id,
      actor.session.sessionId
    );
    sendSuccess(req, res, { sessions });
  }
);

export const validateSetupTokenController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const { token } = req.body as ValidateSetupTokenBody;
    const result = await validateSetupToken(token);
    sendSuccess(req, res, result);
  }
);

export const setupAccountController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const { token, newPassword } = req.body as SetupAccountBody;
    const activated = await activateAccountWithSetupToken({
      rawSetupToken: token,
      newPassword,
      requestId: req.requestId,
    });

    // Secure automatic sign-in for the activated account. This reuses the
    // standard login pipeline so MFA policy, session creation, audit logging,
    // and session-rotation semantics are identical to a normal login. The
    // session is always created for the activated account only — never for
    // any pre-existing (e.g. admin) session presented with the request.
    try {
      const existingSessionToken = req.cookies?.[env.SESSION_COOKIE_NAME] as
        | string
        | undefined;
      const resolvedIp = resolveTrustedClientIp(req);
      const { actor, session } = await loginWithCredentials(
        {
          email: activated.email,
          password: newPassword,
          rememberMe: false,
        },
        {
          requestId: req.requestId,
          ipAddress: resolvedIp.ip ?? undefined,
          userAgent: req.get('user-agent'),
          existingSessionToken,
        }
      );

      const cookieMaxAgeMs =
        session.assuranceLevel === 'MFA_ENROLLMENT_ONLY'
          ? 15 * 60 * 1000
          : getSessionCookieMaxAgeMs(actor.user.primaryRole, false);
      attachAuthCookies(
        res,
        session.rawSessionToken,
        session.rawCsrfToken,
        cookieMaxAgeMs
      );

      sendSuccess(
        req,
        res,
        {
          activated: true,
          ...toAuthMeDto(actor),
          mfaEnrollmentRequired: session.assuranceLevel === 'MFA_ENROLLMENT_ONLY',
        },
        {
          message:
            session.assuranceLevel === 'MFA_ENROLLMENT_ONLY'
              ? 'Account activated. MFA enrollment is required before accessing CRM resources.'
              : 'Account activated successfully.',
        }
      );
      return;
    } catch (err) {
      // Activation already committed. If the automatic sign-in cannot complete
      // (e.g. the linked employee profile is inactive), fall back to the
      // manual sign-in flow instead of reporting a false activation failure.
      console.error('[SetupAccount] Auto sign-in after activation failed:', err);
    }

    sendSuccess(
      req,
      res,
      { activated: true },
      { message: 'Account activated successfully. You may now sign in.' }
    );
  }
);

export const forgotPasswordController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const { email } = req.body as ForgotPasswordBody;
    await initiatePasswordReset(email, req.requestId);
    sendSuccess(
      req,
      res,
      { success: true },
      { message: 'If an account exists for this email, a password reset link has been sent.' }
    );
  }
);

export const validateResetTokenController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const { token } = req.body as ValidateResetTokenBody;
    const result = await validateResetToken(token);
    sendSuccess(req, res, result);
  }
);

export const resetPasswordController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const { token, newPassword } = req.body as ResetPasswordBody;
    await resetPasswordWithToken({
      rawResetToken: token,
      newPassword,
      requestId: req.requestId,
    });
    sendSuccess(
      req,
      res,
      { reset: true },
      { message: 'Password reset successfully. You may now sign in.' }
    );
  }
);

export const mfaEnrollController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const actor = getTrustedActor(req);
    const enrollment = await initiateMfaEnrollment(actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, enrollment, {
      message: 'MFA enrollment initiated. Scan the URI and verify a 6-digit code.',
    });
  }
);

export const mfaVerifyEnrollmentController = asyncHandler(
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const actor = getTrustedActor(req);
    const { totpCode } = req.body as { totpCode: string };
    const rotated = await verifyMfaEnrollment(actor, totpCode, {
      requestId: req.requestId,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    const cookieMaxAgeMs = getSessionCookieMaxAgeMs(actor.user.primaryRole, false);
    attachAuthCookies(
      res,
      rotated.rawSessionToken,
      rotated.rawCsrfToken,
      cookieMaxAgeMs
    );

    sendSuccess(
      req,
      res,
      {
        mfaEnabled: true,
        assuranceLevel: rotated.assuranceLevel,
      },
      { message: 'MFA enrollment verified and session elevated.' }
    );
  }
);

import { Router, RequestHandler } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import {
  authenticateMfaEnrollmentSession,
  authenticateSession,
  optionalSession,
} from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import {
  createLoginIpRateLimiter,
  loginIpRateLimiter,
} from '../../middleware/authenticationRateLimit.js';
import {
  getCsrfTokenController,
  getMeController,
  getSessionsController,
  loginController,
  logoutAllController,
  logoutController,
  mfaEnrollController,
  mfaVerifyEnrollmentController,
  setupAccountController,
  validateSetupTokenController,
  forgotPasswordController,
  validateResetTokenController,
  resetPasswordController,
} from './auth.controller.js';
import {
  loginBodySchema,
  setupAccountBodySchema,
  validateSetupTokenBodySchema,
  verifyMfaEnrollmentBodySchema,
  forgotPasswordBodySchema,
  validateResetTokenBodySchema,
  resetPasswordBodySchema,
} from './auth.validation.js';

export function createAuthRouter(
  customLoginLimiter: RequestHandler = loginIpRateLimiter
): Router {
  const router = Router();

  router.get('/csrf', optionalSession, getCsrfTokenController);

  router.post(
    '/login',
    customLoginLimiter,
    csrfGuard,
    validateRequest({ body: loginBodySchema }),
    loginController
  );

  router.post(
    '/setup-account/validate',
    customLoginLimiter,
    csrfGuard,
    validateRequest({ body: validateSetupTokenBodySchema }),
    validateSetupTokenController
  );

  router.post(
    '/setup-account',
    customLoginLimiter,
    csrfGuard,
    validateRequest({ body: setupAccountBodySchema }),
    setupAccountController
  );

  router.post(
    '/forgot-password',
    customLoginLimiter,
    csrfGuard,
    validateRequest({ body: forgotPasswordBodySchema }),
    forgotPasswordController
  );

  router.post(
    '/reset-password/validate',
    customLoginLimiter,
    csrfGuard,
    validateRequest({ body: validateResetTokenBodySchema }),
    validateResetTokenController
  );

  router.post(
    '/reset-password',
    customLoginLimiter,
    csrfGuard,
    validateRequest({ body: resetPasswordBodySchema }),
    resetPasswordController
  );

  router.post('/logout', authenticateMfaEnrollmentSession, csrfGuard, logoutController);
  router.post('/logout-all', authenticateSession, csrfGuard, logoutAllController);
  router.get('/me', authenticateSession, getMeController);
  router.get('/sessions', authenticateSession, getSessionsController);

  const mfaRateLimiter = createLoginIpRateLimiter(15, 15 * 60 * 1000);

  router.post(
    '/mfa/enroll',
    mfaRateLimiter,
    authenticateMfaEnrollmentSession,
    csrfGuard,
    mfaEnrollController
  );

  router.post(
    '/mfa/verify-enrollment',
    mfaRateLimiter,
    authenticateMfaEnrollmentSession,
    csrfGuard,
    validateRequest({ body: verifyMfaEnrollmentBodySchema }),
    mfaVerifyEnrollmentController
  );

  return router;
}

export const authRouter = createAuthRouter();

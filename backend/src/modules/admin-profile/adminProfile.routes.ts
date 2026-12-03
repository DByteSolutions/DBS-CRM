import { Router } from 'express';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { createLoginIpRateLimiter } from '../../middleware/authenticationRateLimit.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  changeAdminPasswordController,
  deleteAdminAvatarController,
  deletePortalLogoController,
  disableAdminMfaController,
  enrollAdminMfaController,
  getAdminPreferencesController,
  getAdminProfileController,
  getAdminSecurityController,
  getMyAdminActivityController,
  getMyLoginHistoryController,
  getPortalLogoController,
  getPortalSettingsController,
  revokeMySessionController,
  revokeOtherSessionsController,
  updateAdminPreferencesController,
  updateAdminProfileController,
  updatePortalSettingsController,
  updateSecurityPreferencesController,
  uploadAdminAvatarController,
  uploadPortalLogoController,
  verifyAdminMfaController,
} from './adminProfile.controller.js';
import {
  changeAdminPasswordBodySchema,
  disableAdminMfaBodySchema,
  listAdminLogsQuerySchema,
  updateAdminPreferencesBodySchema,
  updateAdminProfileBodySchema,
  updatePortalSettingsBodySchema,
  updateSecurityPreferencesBodySchema,
  uploadImageAssetBodySchema,
  verifyAdminMfaBodySchema,
} from './adminProfile.validation.js';

export const adminProfileRouter = Router();

const securityActionLimiter = createLoginIpRateLimiter(15, 15 * 60 * 1000);

adminProfileRouter.use(authenticateSession);

// Personal Profile
adminProfileRouter.get('/', getAdminProfileController);
adminProfileRouter.patch(
  '/',
  csrfGuard,
  validateRequest({ body: updateAdminProfileBodySchema }),
  updateAdminProfileController
);
adminProfileRouter.post(
  '/avatar',
  csrfGuard,
  validateRequest({ body: uploadImageAssetBodySchema }),
  uploadAdminAvatarController
);
adminProfileRouter.delete('/avatar', csrfGuard, deleteAdminAvatarController);

// Security & MFA
adminProfileRouter.get('/security', getAdminSecurityController);
adminProfileRouter.post(
  '/change-password',
  securityActionLimiter,
  csrfGuard,
  validateRequest({ body: changeAdminPasswordBodySchema }),
  changeAdminPasswordController
);
adminProfileRouter.post('/mfa/enroll', securityActionLimiter, csrfGuard, enrollAdminMfaController);
adminProfileRouter.post(
  '/mfa/verify',
  securityActionLimiter,
  csrfGuard,
  validateRequest({ body: verifyAdminMfaBodySchema }),
  verifyAdminMfaController
);
adminProfileRouter.post(
  '/mfa/disable',
  securityActionLimiter,
  csrfGuard,
  validateRequest({ body: disableAdminMfaBodySchema }),
  disableAdminMfaController
);
adminProfileRouter.patch(
  '/security-preferences',
  csrfGuard,
  validateRequest({ body: updateSecurityPreferencesBodySchema }),
  updateSecurityPreferencesController
);

// Preferences
adminProfileRouter.get('/preferences', getAdminPreferencesController);
adminProfileRouter.patch(
  '/preferences',
  csrfGuard,
  validateRequest({ body: updateAdminPreferencesBodySchema }),
  updateAdminPreferencesController
);

// Portal Settings (requires organization settings permission)
adminProfileRouter.get(
  '/portal-settings',
  requireModuleAccess('settings', 'view'),
  getPortalSettingsController
);
adminProfileRouter.patch(
  '/portal-settings',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  validateRequest({ body: updatePortalSettingsBodySchema }),
  updatePortalSettingsController
);
adminProfileRouter.get('/portal-settings/logo', getPortalLogoController);
adminProfileRouter.post(
  '/portal-settings/logo',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  validateRequest({ body: uploadImageAssetBodySchema }),
  uploadPortalLogoController
);
adminProfileRouter.delete(
  '/portal-settings/logo',
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  deletePortalLogoController
);

// Activity & Sessions
adminProfileRouter.post(
  '/sessions/:id/revoke',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  revokeMySessionController
);
adminProfileRouter.post('/sessions/revoke-others', csrfGuard, revokeOtherSessionsController);
adminProfileRouter.get(
  '/login-history',
  validateRequest({ query: listAdminLogsQuerySchema }),
  getMyLoginHistoryController
);
adminProfileRouter.get(
  '/activity',
  validateRequest({ query: listAdminLogsQuerySchema }),
  getMyAdminActivityController
);

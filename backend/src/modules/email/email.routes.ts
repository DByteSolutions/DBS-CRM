import { Router } from 'express';
import { authenticateSession, requireMfaVerified } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import {
  getEmailConfigStatusController,
  getEmailLogController,
  getNotificationSettingsController,
  listEmailLogsController,
  listEmailTemplatesController,
  retryEmailLogController,
  sendManualEmailController,
  sendTestEmailController,
  updateNotificationSettingsController,
  verifyEmailConnectionController,
} from './email.controller.js';

// Admin email management — System Settings permission domain, Super Admin oriented.
export const adminEmailRouter = Router();
adminEmailRouter.use(authenticateSession);

adminEmailRouter.get(
  '/config-status',
  requireModuleAccess('settings', 'view'),
  getEmailConfigStatusController
);
adminEmailRouter.get(
  '/templates',
  requireModuleAccess('settings', 'view'),
  listEmailTemplatesController
);
adminEmailRouter.post(
  '/verify',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  verifyEmailConnectionController
);
adminEmailRouter.post(
  '/test',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5, message: 'Too many test emails. Try again later.' }),
  sendTestEmailController
);
adminEmailRouter.get(
  '/notification-settings',
  requireModuleAccess('settings', 'view'),
  getNotificationSettingsController
);
adminEmailRouter.put(
  '/notification-settings',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  updateNotificationSettingsController
);
adminEmailRouter.get(
  '/logs',
  requireModuleAccess('settings', 'view'),
  listEmailLogsController
);
adminEmailRouter.get(
  '/logs/:id',
  requireModuleAccess('settings', 'view'),
  getEmailLogController
);
adminEmailRouter.post(
  '/logs/:id/retry',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  retryEmailLogController
);

// Manual CRM email sending — authenticated users with module-level access.
export const emailRouter = Router();
emailRouter.use(authenticateSession);

emailRouter.post(
  '/send',
  requireMfaVerified,
  csrfGuard,
  createRateLimiter({ windowMs: 60 * 60 * 1000, max: 30, message: 'Email sending rate limit exceeded.' }),
  sendManualEmailController
);

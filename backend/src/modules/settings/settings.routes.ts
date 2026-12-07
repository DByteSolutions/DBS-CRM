import { Router } from 'express';
import { authenticateSession, requireMfaVerified } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import {
  createHolidayController,
  deleteHolidayController,
  getOrganizationSettingsController,
  getPreferencesController,
  getSettingsController,
  getSettingsHistoryController,
  getWorkingScheduleController,
  listHolidaysController,
  updateBrandingSettingsController,
  updateHolidayController,
  updateOrganizationSettingsController,
  updatePreferencesController,
  updateWorkingScheduleController,
} from './settings.controller.js';

export const settingsRouter = Router();

settingsRouter.use(authenticateSession);

settingsRouter.get('/', requireModuleAccess('settings', 'view'), getSettingsController);

settingsRouter.get(
  '/organization',
  requireModuleAccess('settings', 'view'),
  getOrganizationSettingsController
);
settingsRouter.patch(
  '/organization',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  updateOrganizationSettingsController
);

settingsRouter.get(
  '/branding',
  requireModuleAccess('settings', 'view'),
  getOrganizationSettingsController
);
settingsRouter.patch(
  '/branding',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  updateBrandingSettingsController
);

settingsRouter.get(
  '/preferences',
  requireModuleAccess('settings', 'view'),
  getPreferencesController
);
settingsRouter.patch(
  '/preferences',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  updatePreferencesController
);

settingsRouter.get(
  '/working-schedule',
  requireModuleAccess('settings', 'view'),
  getWorkingScheduleController
);
settingsRouter.patch(
  '/working-schedule',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  updateWorkingScheduleController
);

settingsRouter.get('/holidays', requireModuleAccess('settings', 'view'), listHolidaysController);
settingsRouter.post(
  '/holidays',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  createHolidayController
);
settingsRouter.patch(
  '/holidays/:id',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  updateHolidayController
);
settingsRouter.delete(
  '/holidays/:id',
  requireMfaVerified,
  csrfGuard,
  requireModuleAccess('settings', 'edit'),
  deleteHolidayController
);

settingsRouter.get('/history', requireModuleAccess('settings', 'view'), getSettingsHistoryController);

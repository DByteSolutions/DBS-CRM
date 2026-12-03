import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  getMyAdminPreferences,
  updateMyAdminPreferences,
} from './adminProfile.service.js';

const updateUserThemeBodySchema = z
  .object({
    theme: z.enum(['light', 'dark', 'system']).optional(),
  })
  .strict();

export const userPreferencesRouter = Router();

userPreferencesRouter.use(authenticateSession);

userPreferencesRouter.get(
  '/me/preferences',
  asyncHandler(async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const prefs = await getMyAdminPreferences(actor);
    sendSuccess(req, res, {
      theme: prefs.display.theme,
      preferences: prefs,
    });
  })
);

userPreferencesRouter.patch(
  '/me/preferences',
  csrfGuard,
  validateRequest({ body: updateUserThemeBodySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as z.infer<typeof updateUserThemeBodySchema>;
    const prefs = await updateMyAdminPreferences(
      actor,
      body.theme ? { display: { theme: body.theme } } : {},
      { requestId: req.requestId, ipAddress: req.ip }
    );
    sendSuccess(
      req,
      res,
      {
        theme: prefs.display.theme,
        preferences: prefs,
      },
      { message: 'Theme preference saved.' }
    );
  })
);

import type { Request, Response } from 'express';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { sendSuccess } from '../../api/contracts/response.js';
import {
  getWorkspaceDashboard,
  getWorkspacePreferences,
  updateWorkspacePreferences,
} from './dashboard.service.js';

export const getWorkspaceDashboardHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getWorkspaceDashboard(
    {
      tab: req.query.tab === 'team' ? 'team' : 'my',
      datePreset: typeof req.query.datePreset === 'string' ? req.query.datePreset : undefined,
      startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
      granularity:
        req.query.granularity === 'weekly' || req.query.granularity === 'monthly'
          ? req.query.granularity
          : 'daily',
    },
    actor
  );
  sendSuccess(req, res, data);
});

export const getWorkspacePreferencesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const prefs = await getWorkspacePreferences(actor);
  sendSuccess(req, res, prefs);
});

export const updateWorkspacePreferencesHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const prefs = await updateWorkspacePreferences(req.body || {}, actor);
    sendSuccess(req, res, prefs);
  }
);

import type { Request, Response } from 'express';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { sendSuccess } from '../../api/contracts/response.js';
import {
  getWorkspaceDashboard,
  getWorkspacePreferences,
  updateWorkspacePreferences,
  globalSearchWorkspace,
} from './dashboard.service.js';
import {
  AdminDashboardRange,
  getSuperAdminDashboardData,
} from './adminDashboard.service.js';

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

export const globalSearchWorkspaceHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const data = await globalSearchWorkspace(q, actor);
  sendSuccess(req, res, data);
});

export const getSuperAdminOverviewHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const allowedRanges = new Set(['today', '7d', '30d', 'this_month', '90d', 'custom']);
  const rawRange = typeof req.query.range === 'string' ? req.query.range : '30d';
  const range = (allowedRanges.has(rawRange) ? rawRange : '30d') as AdminDashboardRange;
  const from = typeof req.query.from === 'string' ? req.query.from : undefined;
  const to = typeof req.query.to === 'string' ? req.query.to : undefined;
  const trendMetric = req.query.trendMetric === 'open_pipeline' ? 'open_pipeline' : 'won_deals';

  const data = await getSuperAdminDashboardData(actor, { range, from, to, trendMetric });
  sendSuccess(req, res, data);
});

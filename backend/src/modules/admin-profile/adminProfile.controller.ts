import { Request, Response } from 'express';
import { sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import {
  changeMyAdminPassword,
  disableMyAdminMfa,
  enrollMyAdminMfa,
  getAdminProfileOverview,
  getAdminSecurityOverview,
  getMyAdminActivity,
  getMyAdminPreferences,
  getMyLoginHistory,
  getPortalBrandingLogoFile,
  getPortalSettingsOverview,
  removeMyAdminAvatar,
  removePortalBrandingLogo,
  revokeAllOtherMySessions,
  revokeMySessionById,
  updateMyAdminPreferences,
  updateMyAdminProfile,
  updateMySecurityPreferences,
  updatePortalSettingsOverview,
  uploadMyAdminAvatar,
  uploadPortalBrandingLogo,
  verifyMyAdminMfa,
} from './adminProfile.service.js';
import {
  ChangeAdminPasswordBody,
  DisableAdminMfaBody,
  ListAdminLogsQuery,
  UpdateAdminPreferencesBody,
  UpdateAdminProfileBody,
  UpdatePortalSettingsBody,
  UpdateSecurityPreferencesBody,
  UploadImageAssetBody,
  VerifyAdminMfaBody,
} from './adminProfile.validation.js';

export const getAdminProfileController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getAdminProfileOverview(actor);
  sendSuccess(req, res, data);
});

export const updateAdminProfileController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await updateMyAdminProfile(actor, req.body as UpdateAdminProfileBody, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Profile updated successfully.' });
});

export const uploadAdminAvatarController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await uploadMyAdminAvatar(actor, req.body as UploadImageAssetBody, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Profile photo updated.' });
});

export const deleteAdminAvatarController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await removeMyAdminAvatar(actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Profile photo removed.' });
});

export const getAdminSecurityController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getAdminSecurityOverview(actor);
  sendSuccess(req, res, data);
});

export const changeAdminPasswordController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const data = await changeMyAdminPassword(actor, req.body as ChangeAdminPasswordBody, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, data, { message: 'Password updated successfully.' });
  }
);

export const enrollAdminMfaController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await enrollMyAdminMfa(actor);
  sendSuccess(req, res, data);
});

export const verifyAdminMfaController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as VerifyAdminMfaBody;
  const data = await verifyMyAdminMfa(actor, body.code, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Two-factor authentication enabled.' });
});

export const disableAdminMfaController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await disableMyAdminMfa(actor, req.body as DisableAdminMfaBody, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Two-factor authentication disabled.' });
});

export const updateSecurityPreferencesController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const data = await updateMySecurityPreferences(
      actor,
      req.body as UpdateSecurityPreferencesBody,
      {
        requestId: req.requestId,
        ipAddress: req.ip,
      }
    );
    sendSuccess(req, res, data, { message: 'Security preferences saved.' });
  }
);

export const getAdminPreferencesController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getMyAdminPreferences(actor);
  sendSuccess(req, res, data);
});

export const updateAdminPreferencesController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const data = await updateMyAdminPreferences(actor, req.body as UpdateAdminPreferencesBody, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, data, { message: 'Preferences saved.' });
  }
);

export const getPortalSettingsController = asyncHandler(async (_req: Request, res: Response) => {
  const data = await getPortalSettingsOverview();
  sendSuccess(_req, res, data);
});

export const updatePortalSettingsController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const data = await updatePortalSettingsOverview(actor, req.body as UpdatePortalSettingsBody, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, data, { message: 'Portal settings updated.' });
  }
);

export const uploadPortalLogoController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await uploadPortalBrandingLogo(actor, req.body as UploadImageAssetBody, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Organization branding logo uploaded.' });
});

export const getPortalLogoController = asyncHandler(async (_req: Request, res: Response) => {
  const file = await getPortalBrandingLogoFile();
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.status(200).send(file.buffer);
});

export const deletePortalLogoController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await removePortalBrandingLogo(actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Organization branding logo removed.' });
});

export const revokeMySessionController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await revokeMySessionById(actor, String(req.params.id), {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Session revoked.' });
});

export const revokeOtherSessionsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await revokeAllOtherMySessions(actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'All other sessions revoked.' });
});

export const getMyLoginHistoryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getMyLoginHistory(actor, req.query as unknown as ListAdminLogsQuery);
  sendSuccess(req, res, data);
});

export const getMyAdminActivityController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getMyAdminActivity(actor, req.query as unknown as ListAdminLogsQuery);
  sendSuccess(req, res, data);
});

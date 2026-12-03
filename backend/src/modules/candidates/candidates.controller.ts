import { Request, Response } from 'express';
import { sendCreated, sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import {
  addCandidateNote,
  addPoolMember,
  bulkCandidatesAction,
  bulkImportResumes,
  createCandidate,
  createSavedView,
  createTalentPool,
  deleteSavedView,
  downloadCandidateResume,
  getCandidateById,
  getCandidatesOverview,
  listCandidates,
  listImportBatches,
  listRecentActivity,
  listSavedViews,
  listTalentPools,
  removePoolMember,
  updateCandidate,
  updateCandidateStage,
  uploadCandidateResume,
} from './candidates.service.js';
import {
  BulkCandidatesActionBody,
  BulkImportResumesBody,
  CreateCandidateBody,
  CreateSavedViewBody,
  CreateTalentPoolBody,
  ListCandidatesQuery,
  UpdateCandidateBody,
  UpdateCandidateStageBody,
  UploadResumeBody,
} from './candidates.validation.js';

export const getCandidatesOverviewHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const overview = await getCandidatesOverview(actor);
  sendSuccess(req, res, overview);
});

export const listCandidatesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const query = req.query as unknown as ListCandidatesQuery;
  const { items, pagination } = await listCandidates(query, actor);
  sendPaginated(req, res, items, pagination);
});

export const createCandidateHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as CreateCandidateBody;
  const candidate = await createCandidate(body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendCreated(req, res, { candidate }, 'Candidate created successfully.');
});

export const getCandidateByIdHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const detail = await getCandidateById(req.params.id, actor);
  sendSuccess(req, res, detail);
});

export const updateCandidateHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as UpdateCandidateBody;
  const candidate = await updateCandidate(req.params.id, body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, { candidate }, { message: 'Candidate updated.' });
});

export const updateCandidateStageHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as UpdateCandidateStageBody;
  const candidate = await updateCandidateStage(req.params.id, body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, { candidate }, { message: 'Candidate stage updated.' });
});

export const addCandidateNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const activity = await addCandidateNote(req.params.id, req.body.summary, actor);
  sendCreated(req, res, { activity }, 'Note added.');
});

export const uploadCandidateResumeHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as UploadResumeBody;
  const document = await uploadCandidateResume(req.params.id, body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendCreated(req, res, { document }, 'Resume uploaded securely.');
});

export const downloadCandidateResumeHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const { fileName, mimeType, buffer } = await downloadCandidateResume(
      req.params.id,
      req.params.resumeId,
      actor
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileName.replace(/["\r\n]/g, '')}"`
    );
    res.send(buffer);
  }
);

export const bulkImportResumesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as BulkImportResumesBody;
  const batch = await bulkImportResumes(body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendCreated(req, res, { batch }, 'Resume import batch processed.');
});

export const listImportBatchesHandler = asyncHandler(async (req: Request, res: Response) => {
  const batches = await listImportBatches();
  sendSuccess(req, res, { batches });
});

export const listRecentActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const activities = await listRecentActivity(actor);
  sendSuccess(req, res, { activities });
});

export const bulkCandidatesActionHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as BulkCandidatesActionBody;
  const result = await bulkCandidatesAction(body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, result, { message: 'Bulk operation completed.' });
});

export const listTalentPoolsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const pools = await listTalentPools(actor);
  sendSuccess(req, res, { pools });
});

export const createTalentPoolHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as CreateTalentPoolBody;
  const pool = await createTalentPool(body, actor);
  sendCreated(req, res, { pool }, 'Talent pool created.');
});

export const addPoolMemberHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await addPoolMember(req.params.poolId, req.body.candidateId, actor);
  sendSuccess(req, res, result, { message: 'Candidate added to talent pool.' });
});

export const removePoolMemberHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await removePoolMember(req.params.poolId, req.params.candidateId);
  sendSuccess(req, res, result, { message: 'Candidate removed from talent pool.' });
});

export const listSavedViewsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const views = await listSavedViews(actor);
  sendSuccess(req, res, { views });
});

export const createSavedViewHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const body = req.body as CreateSavedViewBody;
  const view = await createSavedView(body, actor);
  sendCreated(req, res, { view }, 'Saved view created.');
});

export const deleteSavedViewHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await deleteSavedView(req.params.viewId, actor);
  sendSuccess(req, res, result, { message: 'Saved view deleted.' });
});

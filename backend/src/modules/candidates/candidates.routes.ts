import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import {
  addCandidateNoteHandler,
  addPoolMemberHandler,
  bulkCandidatesActionHandler,
  bulkImportResumesHandler,
  createCandidateHandler,
  createSavedViewHandler,
  createTalentPoolHandler,
  deleteSavedViewHandler,
  downloadCandidateResumeHandler,
  getCandidateByIdHandler,
  getCandidatesOverviewHandler,
  listCandidatesHandler,
  listImportBatchesHandler,
  listRecentActivityHandler,
  listSavedViewsHandler,
  listTalentPoolsHandler,
  removePoolMemberHandler,
  updateCandidateHandler,
  updateCandidateStageHandler,
  uploadCandidateResumeHandler,
} from './candidates.controller.js';
import {
  addCandidateNoteBodySchema,
  bulkCandidatesActionBodySchema,
  bulkImportResumesBodySchema,
  createCandidateBodySchema,
  createSavedViewBodySchema,
  createTalentPoolBodySchema,
  listCandidatesQuerySchema,
  poolMembershipBodySchema,
  updateCandidateBodySchema,
  updateCandidateStageBodySchema,
  uploadResumeBodySchema,
} from './candidates.validation.js';

export const candidatesRouter = Router();

candidatesRouter.use(authenticateSession);

candidatesRouter.get(
  '/overview',
  requireModuleAccess('resumes', 'view'),
  getCandidatesOverviewHandler
);

candidatesRouter.get(
  '/imports',
  requireModuleAccess('resumes', 'view'),
  listImportBatchesHandler
);

candidatesRouter.post(
  '/imports',
  csrfGuard,
  requireModuleAccess('resumes', 'create'),
  validateRequest({ body: bulkImportResumesBodySchema }),
  bulkImportResumesHandler
);

candidatesRouter.get(
  '/activity',
  requireModuleAccess('resumes', 'view'),
  listRecentActivityHandler
);

candidatesRouter.post(
  '/bulk',
  csrfGuard,
  requireModuleAccess('resumes', 'edit'),
  validateRequest({ body: bulkCandidatesActionBodySchema }),
  bulkCandidatesActionHandler
);

candidatesRouter.get(
  '/talent-pools',
  requireModuleAccess('resumes', 'view'),
  listTalentPoolsHandler
);

candidatesRouter.post(
  '/talent-pools',
  csrfGuard,
  requireModuleAccess('resumes', 'create'),
  validateRequest({ body: createTalentPoolBodySchema }),
  createTalentPoolHandler
);

candidatesRouter.post(
  '/talent-pools/:poolId/members',
  csrfGuard,
  requireModuleAccess('resumes', 'edit'),
  validateRequest({ body: poolMembershipBodySchema }),
  addPoolMemberHandler
);

candidatesRouter.delete(
  '/talent-pools/:poolId/members/:candidateId',
  csrfGuard,
  requireModuleAccess('resumes', 'edit'),
  removePoolMemberHandler
);

candidatesRouter.get(
  '/saved-views',
  requireModuleAccess('resumes', 'view'),
  listSavedViewsHandler
);

candidatesRouter.post(
  '/saved-views',
  csrfGuard,
  requireModuleAccess('resumes', 'create'),
  validateRequest({ body: createSavedViewBodySchema }),
  createSavedViewHandler
);

candidatesRouter.delete(
  '/saved-views/:viewId',
  csrfGuard,
  requireModuleAccess('resumes', 'delete'),
  deleteSavedViewHandler
);

candidatesRouter.get(
  '/',
  requireModuleAccess('resumes', 'view'),
  validateRequest({ query: listCandidatesQuerySchema }),
  listCandidatesHandler
);

candidatesRouter.post(
  '/',
  csrfGuard,
  requireModuleAccess('resumes', 'create'),
  validateRequest({ body: createCandidateBodySchema }),
  createCandidateHandler
);

candidatesRouter.get(
  '/:id',
  requireModuleAccess('resumes', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getCandidateByIdHandler
);

candidatesRouter.patch(
  '/:id',
  csrfGuard,
  requireModuleAccess('resumes', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: updateCandidateBodySchema }),
  updateCandidateHandler
);

candidatesRouter.patch(
  '/:id/stage',
  csrfGuard,
  requireModuleAccess('resumes', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: updateCandidateStageBodySchema }),
  updateCandidateStageHandler
);

candidatesRouter.post(
  '/:id/notes',
  csrfGuard,
  requireModuleAccess('resumes', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: addCandidateNoteBodySchema }),
  addCandidateNoteHandler
);

candidatesRouter.post(
  '/:id/resumes',
  csrfGuard,
  requireModuleAccess('resumes', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: uploadResumeBodySchema }),
  uploadCandidateResumeHandler
);

candidatesRouter.get(
  '/:id/resumes/:resumeId',
  requireModuleAccess('resumes', 'view'),
  downloadCandidateResumeHandler
);

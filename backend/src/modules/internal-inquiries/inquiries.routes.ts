import { Router } from 'express';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  addInquiryUpdateController,
  addInternalNoteController,
  approveInquiryController,
  archiveInquiryController,
  assignInquiryController,
  bulkManageInquiriesController,
  cancelInquiryController,
  closeInquiryController,
  createInquiryController,
  downloadInquiryAttachmentController,
  duplicateInquiryController,
  escalateInquiryController,
  forwardApprovalController,
  getInquiryDetailController,
  listInquiriesController,
  rejectInquiryController,
  reopenInquiryController,
  requestApprovalController,
  requestClarificationController,
  resolveInquiryController,
  startInquiryController,
  submitInquiryController,
  updateInquiryController,
  uploadInquiryAttachmentController,
} from './inquiries.controller.js';
import {
  addInquiryMessageBodySchema,
  assignInquiryBodySchema,
  bulkInquiryActionBodySchema,
  createInquiryBodySchema,
  inquiryReasonBodySchema,
  listInquiriesQuerySchema,
  resolveInquiryBodySchema,
  updateInquiryBodySchema,
  uploadInquiryAttachmentBodySchema,
} from './inquiries.validation.js';

export const inquiriesRouter = Router();

inquiriesRouter.use(authenticateSession);

inquiriesRouter.get(
  '/',
  validateRequest({ query: listInquiriesQuerySchema }),
  listInquiriesController
);

inquiriesRouter.post(
  '/',
  csrfGuard,
  validateRequest({ body: createInquiryBodySchema }),
  createInquiryController
);

inquiriesRouter.post(
  '/bulk',
  csrfGuard,
  validateRequest({ body: bulkInquiryActionBodySchema }),
  bulkManageInquiriesController
);

inquiriesRouter.get(
  '/:id',
  validateRequest({ params: objectIdParamSchema }),
  getInquiryDetailController
);

inquiriesRouter.patch(
  '/:id',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: updateInquiryBodySchema }),
  updateInquiryController
);

inquiriesRouter.post(
  '/:id/submit',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  submitInquiryController
);

inquiriesRouter.post(
  '/:id/cancel',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  cancelInquiryController
);

inquiriesRouter.post(
  '/:id/assign',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: assignInquiryBodySchema }),
  assignInquiryController
);

inquiriesRouter.post(
  '/:id/start',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  startInquiryController
);

inquiriesRouter.post(
  '/:id/updates',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: addInquiryMessageBodySchema }),
  addInquiryUpdateController
);

inquiriesRouter.post(
  '/:id/request-clarification',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: inquiryReasonBodySchema }),
  requestClarificationController
);

inquiriesRouter.post(
  '/:id/internal-notes',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: addInquiryMessageBodySchema }),
  addInternalNoteController
);

inquiriesRouter.post(
  '/:id/escalate',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: inquiryReasonBodySchema }),
  escalateInquiryController
);

inquiriesRouter.post(
  '/:id/request-approval',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  requestApprovalController
);

inquiriesRouter.post(
  '/:id/approve',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  approveInquiryController
);

inquiriesRouter.post(
  '/:id/reject',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: inquiryReasonBodySchema }),
  rejectInquiryController
);

inquiriesRouter.post(
  '/:id/forward-approval',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  forwardApprovalController
);

inquiriesRouter.post(
  '/:id/resolve',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: resolveInquiryBodySchema }),
  resolveInquiryController
);

inquiriesRouter.post(
  '/:id/close',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  closeInquiryController
);

inquiriesRouter.post(
  '/:id/reopen',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  reopenInquiryController
);

inquiriesRouter.post(
  '/:id/archive',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  archiveInquiryController
);

inquiriesRouter.post(
  '/:id/duplicate',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema }),
  duplicateInquiryController
);

inquiriesRouter.post(
  '/:id/attachments',
  csrfGuard,
  validateRequest({ params: objectIdParamSchema, body: uploadInquiryAttachmentBodySchema }),
  uploadInquiryAttachmentController
);

inquiriesRouter.get(
  '/:id/attachments/:attachmentId/download',
  downloadInquiryAttachmentController
);

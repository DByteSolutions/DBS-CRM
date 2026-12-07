import { Request, Response } from 'express';
import { sendCreated, sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import {
  addInquiryInternalNote,
  addInquiryUpdate,
  assignOrReassignInquiry,
  bulkManageInquiries,
  cancelInquiry,
  createInquiry,
  downloadInquiryAttachment,
  duplicateInquiryAsDraft,
  escalateInquiry,
  getInquiryDetail,
  listInquiries,
  processInquiryApproval,
  requestInquiryApproval,
  resolveInquiry,
  startInquiryProgress,
  submitDraftInquiry,
  transitionClosedLifecycle,
  updateInquiryDraftOrDetails,
  uploadInquiryAttachment,
} from './inquiries.service.js';
import {
  AssignInquiryBody,
  BulkInquiryActionBody,
  CreateInquiryBody,
  ListInquiriesQuery,
  ResolveInquiryBody,
  UpdateInquiryBody,
  UploadInquiryAttachmentBody,
} from './inquiries.validation.js';

export const createInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const inquiry = await createInquiry(actor, req.body as CreateInquiryBody, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendCreated(req, res, { inquiry }, 'Inquiry saved successfully.');
});

export const listInquiriesController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const query = req.query as unknown as ListInquiriesQuery;
  const result = await listInquiries(actor, query);
  sendSuccess(req, res, result);
});

export const getInquiryDetailController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getInquiryDetail(actor, String(req.params.id));
  sendSuccess(req, res, data);
});

export const updateInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await updateInquiryDraftOrDetails(
    actor,
    String(req.params.id),
    req.body as UpdateInquiryBody,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Inquiry updated.' });
});

export const submitInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await submitDraftInquiry(actor, String(req.params.id), {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Inquiry submitted.' });
});

export const cancelInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await cancelInquiry(actor, String(req.params.id), {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Inquiry cancelled.' });
});

export const assignInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await assignOrReassignInquiry(
    actor,
    String(req.params.id),
    req.body as AssignInquiryBody,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Inquiry assignment updated.' });
});

export const startInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await startInquiryProgress(actor, String(req.params.id), {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Inquiry moved to In Progress.' });
});

export const addInquiryUpdateController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await addInquiryUpdate(
    actor,
    String(req.params.id),
    String(req.body.message),
    false,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Update posted.' });
});

export const requestClarificationController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await addInquiryUpdate(
    actor,
    String(req.params.id),
    String(req.body.reason),
    true,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Clarification requested.' });
});

export const addInternalNoteController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await addInquiryInternalNote(
    actor,
    String(req.params.id),
    String(req.body.message),
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Internal note added.' });
});

export const escalateInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await escalateInquiry(
    actor,
    String(req.params.id),
    String(req.body.reason),
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Inquiry escalated.' });
});

export const requestApprovalController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await requestInquiryApproval(actor, String(req.params.id), {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Approval requested.' });
});

export const approveInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await processInquiryApproval(
    actor,
    String(req.params.id),
    'APPROVED',
    req.body?.reason,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Inquiry approved.' });
});

export const rejectInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await processInquiryApproval(
    actor,
    String(req.params.id),
    'REJECTED',
    req.body?.reason,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Inquiry rejected.' });
});

export const forwardApprovalController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await processInquiryApproval(
    actor,
    String(req.params.id),
    'FORWARD',
    req.body?.reason,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Forwarded to next approval level.' });
});

export const resolveInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await resolveInquiry(
    actor,
    String(req.params.id),
    req.body as ResolveInquiryBody,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendSuccess(req, res, data, { message: 'Inquiry marked as resolved.' });
});

export const closeInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await transitionClosedLifecycle(actor, String(req.params.id), 'CLOSED', {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Inquiry closed.' });
});

export const reopenInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await transitionClosedLifecycle(actor, String(req.params.id), 'REOPENED', {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Inquiry reopened.' });
});

export const archiveInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await transitionClosedLifecycle(actor, String(req.params.id), 'ARCHIVED', {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, data, { message: 'Inquiry archived.' });
});

export const duplicateInquiryController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const inquiry = await duplicateInquiryAsDraft(actor, String(req.params.id), {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendCreated(req, res, { inquiry }, 'Inquiry duplicated as draft.');
});

export const uploadInquiryAttachmentController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const attachment = await uploadInquiryAttachment(
    actor,
    String(req.params.id),
    req.body as UploadInquiryAttachmentBody,
    { requestId: req.requestId, ipAddress: req.ip }
  );
  sendCreated(req, res, { attachment }, 'Attachment uploaded.');
});

export const downloadInquiryAttachmentController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const file = await downloadInquiryAttachment(
      actor,
      String(req.params.id),
      String(req.params.attachmentId)
    );
    const safeName = file.fileName.replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.status(200).send(file.buffer);
  }
);

export const bulkManageInquiriesController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await bulkManageInquiries(actor, req.body as BulkInquiryActionBody, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, result, { message: 'Bulk inquiry update completed.' });
});

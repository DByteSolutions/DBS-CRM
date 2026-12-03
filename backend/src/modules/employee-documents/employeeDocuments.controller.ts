import { Request, Response } from 'express';
import { sendCreated, sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import {
  archiveEmployeeDocument,
  bulkDocumentsAction,
  changeDocumentCategory,
  createDocumentType,
  downloadOrPreviewEmployeeDocument,
  exportEmployeeDocumentsCsv,
  getDocumentsSummary,
  getEmployeeDocumentById,
  listDocumentActivities,
  listDocumentTypes,
  listEmployeeDocuments,
  rejectEmployeeDocument,
  replaceEmployeeDocument,
  requestDocumentReplacement,
  updateDocumentExpiry,
  updateDocumentType,
  uploadEmployeeDocument,
  verifyEmployeeDocument,
} from './employeeDocuments.service.js';

export const getDocumentsSummaryHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getDocumentsSummary(actor);
  sendSuccess(req, res, data);
});

export const listEmployeeDocumentsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await listEmployeeDocuments(actor, req.query as any);
  sendPaginated(req, res, result.items, result.pagination);
});

export const getEmployeeDocumentByIdHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getEmployeeDocumentById(actor, String(req.params.id));
  sendSuccess(req, res, data);
});

export const uploadEmployeeDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await uploadEmployeeDocument(actor, req.body);
  sendCreated(req, res, data);
});

export const downloadEmployeeDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const mode = req.query.mode === 'preview' ? 'preview' : 'download';
  const file = await downloadOrPreviewEmployeeDocument(actor, String(req.params.id), mode);
  const safeName = file.fileName.replace(/["\r\n]/g, '_');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.setHeader(
    'Content-Disposition',
    `${mode === 'preview' ? 'inline' : 'attachment'}; filename="${safeName}"`
  );
  res.status(200).send(file.buffer);
});

export const verifyEmployeeDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await verifyEmployeeDocument(actor, String(req.params.id), req.body || {});
  sendSuccess(req, res, data);
});

export const rejectEmployeeDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await rejectEmployeeDocument(actor, String(req.params.id), req.body);
  sendSuccess(req, res, data);
});

export const requestDocumentReplacementHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await requestDocumentReplacement(actor, String(req.params.id), req.body);
  sendSuccess(req, res, data);
});

export const replaceEmployeeDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await replaceEmployeeDocument(actor, String(req.params.id), req.body);
  sendCreated(req, res, data);
});

export const updateDocumentExpiryHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await updateDocumentExpiry(actor, String(req.params.id), req.body);
  sendSuccess(req, res, data);
});

export const changeDocumentCategoryHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await changeDocumentCategory(actor, String(req.params.id), req.body);
  sendSuccess(req, res, data);
});

export const archiveEmployeeDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await archiveEmployeeDocument(actor, String(req.params.id));
  sendSuccess(req, res, data);
});

export const bulkDocumentsActionHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await bulkDocumentsAction(actor, req.body);
  sendSuccess(req, res, data);
});

export const listDocumentTypesHandler = asyncHandler(async (req: Request, res: Response) => {
  getTrustedActor(req);
  const types = await listDocumentTypes();
  sendSuccess(req, res, { types });
});

export const createDocumentTypeHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const type = await createDocumentType(actor, req.body);
  sendCreated(req, res, { type });
});

export const updateDocumentTypeHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const type = await updateDocumentType(actor, String(req.params.typeId), req.body);
  sendSuccess(req, res, { type });
});

export const listDocumentActivitiesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await listDocumentActivities(actor, req.query as any);
  sendPaginated(req, res, result.items, result.pagination);
});

export const exportEmployeeDocumentsCsvHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const csv = await exportEmployeeDocumentsCsv(actor, req.query as any);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="employee-documents-vault.csv"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(csv);
});

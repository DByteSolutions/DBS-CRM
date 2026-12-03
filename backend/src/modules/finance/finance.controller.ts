import { Request, Response } from 'express';
import { sendCreated, sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import {
  convertQuotationToInvoice,
  createInvoice,
  exportReceivablesCsv,
  getFinanceOverview,
  getFinanceReports,
  getInvoiceDetail,
  issueInvoice,
  listPayments,
  recordPayment,
  rejectPayment,
  reversePayment,
  updateQuotation,
  verifyPayment,
  voidInvoice,
} from './finance.service.js';
import {
  duplicateInvoiceById,
  exportInvoicesCsv,
  getInvoicesSummary,
  importInvoicesFromRows,
  listInvoicesPaginated,
  updateDraftInvoice,
} from './invoices.service.js';
import {
  createFullQuotation,
  duplicateQuotationById,
  exportQuotationsCsv,
  getQuotationDetailById,
  getQuotationsSummary,
  importQuotationsFromRows,
  listQuotationsPaginated,
  transitionQuotationStatus,
} from './quotations.service.js';

export const getFinanceOverviewHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getFinanceOverview(actor, req.query as any);
  sendSuccess(req, res, data);
});

export const getFinanceReportsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getFinanceReports(actor, req.query as any);
  sendSuccess(req, res, data);
});

export const exportReceivablesCsvHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const csv = await exportReceivablesCsv(actor, req.query as any);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="accounts-receivable.csv"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(csv);
});

export const getQuotationsSummaryHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getQuotationsSummary(actor);
  sendSuccess(req, res, data);
});

export const listQuotationsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await listQuotationsPaginated(actor, req.query as any);
  sendPaginated(req, res, result.items, result.pagination);
});

export const getQuotationDetailHandler = asyncHandler(async (req: Request, res: Response) => {
  getTrustedActor(req);
  const data = await getQuotationDetailById(String(req.params.id));
  sendSuccess(req, res, data);
});

export const createQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const quotation = await createFullQuotation(actor, req.body);
  sendCreated(req, res, { quotation });
});

export const duplicateQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const quotation = await duplicateQuotationById(actor, String(req.params.id));
  sendCreated(req, res, { quotation });
});

export const submitQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const quotation = await transitionQuotationStatus(actor, String(req.params.id), 'Pending Approval');
  sendSuccess(req, res, { quotation });
});

export const acceptQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const quotation = await transitionQuotationStatus(actor, String(req.params.id), 'Accepted');
  sendSuccess(req, res, { quotation });
});

export const rejectQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const quotation = await transitionQuotationStatus(
    actor,
    String(req.params.id),
    'Rejected',
    req.body?.reason
  );
  sendSuccess(req, res, { quotation });
});

export const importQuotationsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await importQuotationsFromRows(actor, req.body.rows);
  sendCreated(req, res, result);
});

export const exportQuotationsCsvHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const csv = await exportQuotationsCsv(actor, req.query as any);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="quotations.csv"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(csv);
});

export const updateQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const quotation = await updateQuotation(actor, String(req.params.id), req.body);
  sendSuccess(req, res, { quotation });
});

export const convertQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const invoice = await convertQuotationToInvoice(actor, String(req.params.id));
  sendCreated(req, res, { invoice });
});

export const getInvoicesSummaryHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const data = await getInvoicesSummary(actor);
  sendSuccess(req, res, data);
});

export const listInvoicesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await listInvoicesPaginated(actor, req.query as any);
  sendPaginated(req, res, result.items, result.pagination);
});

export const createInvoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const invoice = await createInvoice(actor, req.body);
  sendCreated(req, res, { invoice });
});

export const updateInvoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const invoice = await updateDraftInvoice(actor, String(req.params.id), req.body);
  sendSuccess(req, res, { invoice });
});

export const duplicateInvoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const invoice = await duplicateInvoiceById(actor, String(req.params.id));
  sendCreated(req, res, { invoice });
});

export const importInvoicesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await importInvoicesFromRows(actor, req.body.rows);
  sendCreated(req, res, result);
});

export const exportInvoicesCsvHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const csv = await exportInvoicesCsv(actor, req.query as any);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="invoices.csv"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(csv);
});

export const getInvoiceDetailHandler = asyncHandler(async (req: Request, res: Response) => {
  getTrustedActor(req);
  const data = await getInvoiceDetail(String(req.params.id));
  sendSuccess(req, res, data);
});

export const issueInvoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const invoice = await issueInvoice(actor, String(req.params.id));
  sendSuccess(req, res, { invoice });
});

export const voidInvoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const invoice = await voidInvoice(actor, String(req.params.id), req.body.reason);
  sendSuccess(req, res, { invoice });
});

export const listPaymentsHandler = asyncHandler(async (req: Request, res: Response) => {
  getTrustedActor(req);
  const items = await listPayments(req.query as any);
  sendSuccess(req, res, { items });
});

export const recordPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await recordPayment(actor, req.body);
  sendCreated(req, res, result);
});

export const verifyPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const result = await verifyPayment(actor, String(req.params.id));
  sendSuccess(req, res, result);
});

export const rejectPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const payment = await rejectPayment(actor, String(req.params.id), req.body.reason);
  sendSuccess(req, res, { payment });
});

export const reversePaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const payment = await reversePayment(actor, String(req.params.id), req.body.reason);
  sendSuccess(req, res, { payment });
});

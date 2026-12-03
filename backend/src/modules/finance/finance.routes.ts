import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import {
  acceptQuotationHandler,
  convertQuotationHandler,
  createInvoiceHandler,
  createQuotationHandler,
  duplicateInvoiceHandler,
  duplicateQuotationHandler,
  exportInvoicesCsvHandler,
  exportQuotationsCsvHandler,
  exportReceivablesCsvHandler,
  getFinanceOverviewHandler,
  getFinanceReportsHandler,
  getInvoiceDetailHandler,
  getInvoicesSummaryHandler,
  getQuotationDetailHandler,
  getQuotationsSummaryHandler,
  importInvoicesHandler,
  importQuotationsHandler,
  issueInvoiceHandler,
  listInvoicesHandler,
  listPaymentsHandler,
  listQuotationsHandler,
  recordPaymentHandler,
  rejectPaymentHandler,
  rejectQuotationHandler,
  reversePaymentHandler,
  submitQuotationHandler,
  updateInvoiceHandler,
  updateQuotationHandler,
  verifyPaymentHandler,
  voidInvoiceHandler,
} from './finance.controller.js';
import {
  createInvoiceBodySchema,
  createQuotationBodySchema,
  financeOverviewQuerySchema,
  importInvoicesBodySchema,
  importQuotationsBodySchema,
  recordPaymentBodySchema,
  rejectPaymentBodySchema,
  rejectQuotationBodySchema,
  reversePaymentBodySchema,
  updateInvoiceBodySchema,
  updateQuotationBodySchema,
  voidInvoiceBodySchema,
} from './finance.validation.js';

export const financeRouter = Router();

financeRouter.use(authenticateSession);

financeRouter.get(
  '/overview',
  requireModuleAccess('finance_overview', 'view'),
  validateRequest({ query: financeOverviewQuerySchema }),
  getFinanceOverviewHandler
);

financeRouter.get(
  '/reports',
  requireModuleAccess('finance_overview', 'view'),
  validateRequest({ query: financeOverviewQuerySchema }),
  getFinanceReportsHandler
);

financeRouter.get(
  '/receivables/export',
  requireModuleAccess('finance_overview', 'export'),
  exportReceivablesCsvHandler
);

financeRouter.get(
  '/quotations/summary',
  requireModuleAccess('quotations', 'view'),
  getQuotationsSummaryHandler
);

financeRouter.get(
  '/quotations/export',
  requireModuleAccess('quotations', 'export'),
  exportQuotationsCsvHandler
);

financeRouter.post(
  '/quotations/import',
  csrfGuard,
  requireModuleAccess('quotations', 'create'),
  validateRequest({ body: importQuotationsBodySchema }),
  importQuotationsHandler
);

financeRouter.get(
  '/quotations',
  requireModuleAccess('quotations', 'view'),
  listQuotationsHandler
);

financeRouter.post(
  '/quotations',
  csrfGuard,
  requireModuleAccess('quotations', 'create'),
  validateRequest({ body: createQuotationBodySchema }),
  createQuotationHandler
);

financeRouter.get(
  '/quotations/:id',
  requireModuleAccess('quotations', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getQuotationDetailHandler
);

financeRouter.patch(
  '/quotations/:id',
  csrfGuard,
  requireModuleAccess('quotations', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: updateQuotationBodySchema }),
  updateQuotationHandler
);

financeRouter.post(
  '/quotations/:id/duplicate',
  csrfGuard,
  requireModuleAccess('quotations', 'create'),
  validateRequest({ params: objectIdParamSchema }),
  duplicateQuotationHandler
);

financeRouter.post(
  '/quotations/:id/submit',
  csrfGuard,
  requireModuleAccess('quotations', 'edit'),
  validateRequest({ params: objectIdParamSchema }),
  submitQuotationHandler
);

financeRouter.post(
  '/quotations/:id/accept',
  csrfGuard,
  requireModuleAccess('quotations', 'approve'),
  validateRequest({ params: objectIdParamSchema }),
  acceptQuotationHandler
);

financeRouter.post(
  '/quotations/:id/reject',
  csrfGuard,
  requireModuleAccess('quotations', 'approve'),
  validateRequest({ params: objectIdParamSchema, body: rejectQuotationBodySchema }),
  rejectQuotationHandler
);

financeRouter.post(
  '/quotations/:id/convert-to-invoice',
  csrfGuard,
  requireModuleAccess('invoices', 'create'),
  validateRequest({ params: objectIdParamSchema }),
  convertQuotationHandler
);

financeRouter.get(
  '/invoices/summary',
  requireModuleAccess('invoices', 'view'),
  getInvoicesSummaryHandler
);

financeRouter.get(
  '/invoices/export',
  requireModuleAccess('invoices', 'export'),
  exportInvoicesCsvHandler
);

financeRouter.post(
  '/invoices/import',
  csrfGuard,
  requireModuleAccess('invoices', 'create'),
  validateRequest({ body: importInvoicesBodySchema }),
  importInvoicesHandler
);

financeRouter.get(
  '/invoices',
  requireModuleAccess('invoices', 'view'),
  listInvoicesHandler
);

financeRouter.post(
  '/invoices',
  csrfGuard,
  requireModuleAccess('invoices', 'create'),
  validateRequest({ body: createInvoiceBodySchema }),
  createInvoiceHandler
);

financeRouter.get(
  '/invoices/:id',
  requireModuleAccess('invoices', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getInvoiceDetailHandler
);

financeRouter.patch(
  '/invoices/:id',
  csrfGuard,
  requireModuleAccess('invoices', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: updateInvoiceBodySchema }),
  updateInvoiceHandler
);

financeRouter.post(
  '/invoices/:id/duplicate',
  csrfGuard,
  requireModuleAccess('invoices', 'create'),
  validateRequest({ params: objectIdParamSchema }),
  duplicateInvoiceHandler
);

financeRouter.post(
  '/invoices/:id/issue',
  csrfGuard,
  requireModuleAccess('invoices', 'edit'),
  validateRequest({ params: objectIdParamSchema }),
  issueInvoiceHandler
);

financeRouter.post(
  '/invoices/:id/void',
  csrfGuard,
  requireModuleAccess('invoices', 'manage'),
  validateRequest({ params: objectIdParamSchema, body: voidInvoiceBodySchema }),
  voidInvoiceHandler
);

financeRouter.get(
  '/payments',
  requireModuleAccess('payments', 'view'),
  listPaymentsHandler
);

financeRouter.post(
  '/payments',
  csrfGuard,
  requireModuleAccess('payments', 'create'),
  validateRequest({ body: recordPaymentBodySchema }),
  recordPaymentHandler
);

financeRouter.post(
  '/payments/:id/verify',
  csrfGuard,
  requireModuleAccess('payments', 'approve'),
  validateRequest({ params: objectIdParamSchema }),
  verifyPaymentHandler
);

financeRouter.post(
  '/payments/:id/reject',
  csrfGuard,
  requireModuleAccess('payments', 'approve'),
  validateRequest({ params: objectIdParamSchema, body: rejectPaymentBodySchema }),
  rejectPaymentHandler
);

financeRouter.post(
  '/payments/:id/reverse',
  csrfGuard,
  requireModuleAccess('payments', 'manage'),
  validateRequest({ params: objectIdParamSchema, body: reversePaymentBodySchema }),
  reversePaymentHandler
);

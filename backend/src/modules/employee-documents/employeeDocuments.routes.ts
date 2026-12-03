import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import {
  archiveEmployeeDocumentHandler,
  bulkDocumentsActionHandler,
  changeDocumentCategoryHandler,
  createDocumentTypeHandler,
  downloadEmployeeDocumentHandler,
  exportEmployeeDocumentsCsvHandler,
  getDocumentsSummaryHandler,
  getEmployeeDocumentByIdHandler,
  listDocumentActivitiesHandler,
  listDocumentTypesHandler,
  listEmployeeDocumentsHandler,
  rejectEmployeeDocumentHandler,
  replaceEmployeeDocumentHandler,
  requestDocumentReplacementHandler,
  updateDocumentExpiryHandler,
  updateDocumentTypeHandler,
  uploadEmployeeDocumentHandler,
  verifyEmployeeDocumentHandler,
} from './employeeDocuments.controller.js';
import {
  bulkDocumentsActionBodySchema,
  changeCategoryBodySchema,
  createDocumentTypeBodySchema,
  listDocumentActivityQuerySchema,
  listEmployeeDocumentsQuerySchema,
  rejectDocumentBodySchema,
  replaceDocumentBodySchema,
  requestReplacementBodySchema,
  updateDocumentTypeBodySchema,
  updateExpiryBodySchema,
  uploadEmployeeDocumentBodySchema,
  verifyDocumentBodySchema,
} from './employeeDocuments.validation.js';

export const employeeDocumentsRouter = Router();

employeeDocumentsRouter.use(authenticateSession);

employeeDocumentsRouter.get(
  '/summary',
  requireModuleAccess('hr_documents', 'view'),
  getDocumentsSummaryHandler
);

employeeDocumentsRouter.get(
  '/types',
  requireModuleAccess('hr_documents', 'view'),
  listDocumentTypesHandler
);

employeeDocumentsRouter.post(
  '/types',
  csrfGuard,
  requireModuleAccess('hr_documents', 'manage'),
  validateRequest({ body: createDocumentTypeBodySchema }),
  createDocumentTypeHandler
);

employeeDocumentsRouter.patch(
  '/types/:typeId',
  csrfGuard,
  requireModuleAccess('hr_documents', 'manage'),
  validateRequest({ body: updateDocumentTypeBodySchema }),
  updateDocumentTypeHandler
);

employeeDocumentsRouter.get(
  '/activity',
  requireModuleAccess('hr_documents', 'view'),
  validateRequest({ query: listDocumentActivityQuerySchema }),
  listDocumentActivitiesHandler
);

employeeDocumentsRouter.get(
  '/export',
  requireModuleAccess('hr_documents', 'view'),
  exportEmployeeDocumentsCsvHandler
);

employeeDocumentsRouter.post(
  '/bulk',
  csrfGuard,
  requireModuleAccess('hr_documents', 'edit'),
  validateRequest({ body: bulkDocumentsActionBodySchema }),
  bulkDocumentsActionHandler
);

employeeDocumentsRouter.get(
  '/',
  requireModuleAccess('hr_documents', 'view'),
  validateRequest({ query: listEmployeeDocumentsQuerySchema }),
  listEmployeeDocumentsHandler
);

employeeDocumentsRouter.post(
  '/',
  csrfGuard,
  requireModuleAccess('hr_documents', 'create'),
  validateRequest({ body: uploadEmployeeDocumentBodySchema }),
  uploadEmployeeDocumentHandler
);

employeeDocumentsRouter.get(
  '/:id',
  requireModuleAccess('hr_documents', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  getEmployeeDocumentByIdHandler
);

employeeDocumentsRouter.get(
  '/:id/download',
  requireModuleAccess('hr_documents', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  downloadEmployeeDocumentHandler
);

employeeDocumentsRouter.post(
  '/:id/verify',
  csrfGuard,
  requireModuleAccess('hr_documents', 'approve'),
  validateRequest({ params: objectIdParamSchema, body: verifyDocumentBodySchema }),
  verifyEmployeeDocumentHandler
);

employeeDocumentsRouter.post(
  '/:id/reject',
  csrfGuard,
  requireModuleAccess('hr_documents', 'approve'),
  validateRequest({ params: objectIdParamSchema, body: rejectDocumentBodySchema }),
  rejectEmployeeDocumentHandler
);

employeeDocumentsRouter.post(
  '/:id/request-replacement',
  csrfGuard,
  requireModuleAccess('hr_documents', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: requestReplacementBodySchema }),
  requestDocumentReplacementHandler
);

employeeDocumentsRouter.post(
  '/:id/replace',
  csrfGuard,
  requireModuleAccess('hr_documents', 'create'),
  validateRequest({ params: objectIdParamSchema, body: replaceDocumentBodySchema }),
  replaceEmployeeDocumentHandler
);

employeeDocumentsRouter.patch(
  '/:id/expiry',
  csrfGuard,
  requireModuleAccess('hr_documents', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: updateExpiryBodySchema }),
  updateDocumentExpiryHandler
);

employeeDocumentsRouter.patch(
  '/:id/category',
  csrfGuard,
  requireModuleAccess('hr_documents', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: changeCategoryBodySchema }),
  changeDocumentCategoryHandler
);

employeeDocumentsRouter.delete(
  '/:id',
  csrfGuard,
  requireModuleAccess('hr_documents', 'delete'),
  validateRequest({ params: objectIdParamSchema }),
  archiveEmployeeDocumentHandler
);

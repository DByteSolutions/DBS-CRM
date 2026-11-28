import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import * as ctrl from './data-collection.controller.js';

export const dataCollectionRouter = Router();

// ==========================================
// PUBLIC FORM & WEBHOOK ENDPOINTS (No CRM session required)
// ==========================================
dataCollectionRouter.get('/public/forms/:slug', ctrl.getPublicFormController);
dataCollectionRouter.post('/public/forms/:slug/submit', ctrl.submitPublicFormController);

// Meta (Facebook / Instagram) Lead Ads Webhooks
dataCollectionRouter.get('/webhooks/meta', ctrl.metaWebhookHandshakeController);
dataCollectionRouter.post('/webhooks/meta', ctrl.metaWebhookReceiveController);

// ==========================================
// AUTHENTICATED CRM PROSPECT ENDPOINTS
// ==========================================
dataCollectionRouter.use(authenticateSession);

// Meta Integration Status & Lead Simulator (Authenticated)
dataCollectionRouter.get(
  '/webhooks/meta/status',
  requireModuleAccess('data_collection', 'view'),
  ctrl.getMetaStatusController
);
dataCollectionRouter.post(
  '/webhooks/meta/simulate',
  csrfGuard,
  requireModuleAccess('data_collection', 'create'),
  ctrl.simulateMetaLeadController
);

dataCollectionRouter.get(
  '/assignees',
  requireModuleAccess('data_collection', 'view'),
  ctrl.getAssigneesController
);

dataCollectionRouter.get(
  '/prospects',
  requireModuleAccess('data_collection', 'view'),
  ctrl.queryProspectsController
);
dataCollectionRouter.get(
  '/prospects/export',
  requireModuleAccess('data_collection', 'export'),
  ctrl.exportProspectsCsvController
);
dataCollectionRouter.post(
  '/prospects',
  csrfGuard,
  requireModuleAccess('data_collection', 'create'),
  ctrl.createProspectController
);
dataCollectionRouter.get(
  '/prospects/:id',
  requireModuleAccess('data_collection', 'view'),
  ctrl.getProspectByIdController
);
dataCollectionRouter.patch(
  '/prospects/:id',
  csrfGuard,
  requireModuleAccess('data_collection', 'edit'),
  ctrl.updateProspectController
);
dataCollectionRouter.post(
  '/prospects/:id/verify',
  csrfGuard,
  requireModuleAccess('data_collection', 'edit'),
  ctrl.verifyProspectController
);
dataCollectionRouter.post(
  '/prospects/:id/resolve-duplicate',
  csrfGuard,
  requireModuleAccess('data_collection', 'edit'),
  ctrl.resolveDuplicateController
);
dataCollectionRouter.post(
  '/prospects/:id/notes',
  csrfGuard,
  requireModuleAccess('data_collection', 'edit'),
  ctrl.addProspectNoteController
);
dataCollectionRouter.post(
  '/prospects/:id/convert',
  csrfGuard,
  requireModuleAccess('data_collection', 'edit'),
  ctrl.convertProspectToLeadController
);

// ==========================================
// FORMS MANAGEMENT ENDPOINTS
// ==========================================
dataCollectionRouter.get(
  '/forms',
  requireModuleAccess('data_collection', 'view'),
  ctrl.queryFormsController
);
dataCollectionRouter.post(
  '/forms',
  csrfGuard,
  requireModuleAccess('data_collection', 'create'),
  ctrl.createFormController
);
dataCollectionRouter.get(
  '/forms/:id',
  requireModuleAccess('data_collection', 'view'),
  ctrl.getFormByIdController
);
dataCollectionRouter.patch(
  '/forms/:id',
  csrfGuard,
  requireModuleAccess('data_collection', 'edit'),
  ctrl.updateFormController
);
dataCollectionRouter.post(
  '/forms/:id/duplicate',
  csrfGuard,
  requireModuleAccess('data_collection', 'create'),
  ctrl.duplicateFormController
);
dataCollectionRouter.delete(
  '/forms/:id',
  csrfGuard,
  requireModuleAccess('data_collection', 'edit'),
  ctrl.deleteFormController
);

// ==========================================
// CSV IMPORT DATA ENDPOINTS
// ==========================================
dataCollectionRouter.post(
  '/import/validate',
  csrfGuard,
  requireModuleAccess('data_collection', 'create'),
  ctrl.validateCsvDataController
);
dataCollectionRouter.post(
  '/import/execute',
  csrfGuard,
  requireModuleAccess('data_collection', 'create'),
  ctrl.executeCsvImportController
);
dataCollectionRouter.get(
  '/import/jobs',
  requireModuleAccess('data_collection', 'view'),
  ctrl.getImportJobsController
);

// ==========================================
// CAPTURE SOURCES ENDPOINTS
// ==========================================
dataCollectionRouter.get(
  '/sources',
  requireModuleAccess('data_collection', 'view'),
  ctrl.queryCaptureSourcesController
);
dataCollectionRouter.post(
  '/sources',
  csrfGuard,
  requireModuleAccess('data_collection', 'create'),
  ctrl.createCaptureSourceController
);
dataCollectionRouter.patch(
  '/sources/:id/toggle',
  csrfGuard,
  requireModuleAccess('data_collection', 'edit'),
  ctrl.toggleCaptureSourceController
);

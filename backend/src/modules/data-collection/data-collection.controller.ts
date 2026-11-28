import { Request, Response } from 'express';
import { sendSuccess, sendCreated } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { AuthActorContext } from '../leads/lead.service.js';
import * as service from './data-collection.service.js';
import * as metaService from './meta-lead.service.js';

function toActorContext(req: Request): AuthActorContext {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
    requestId: req.requestId || 'req-dc',
  };
}

// ==========================================
// PROSPECT CONTROLLERS
// ==========================================

export const queryProspectsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.queryProspects(
    {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string,
      statusTab: req.query.statusTab as any,
      verification: req.query.verification as string,
      source: req.query.source as string,
      ownerId: req.query.ownerId as string,
      duplicateStatus: req.query.duplicateStatus as string,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as any,
    },
    actor
  );

  sendSuccess(req, res, result);
});

export const getProspectByIdController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const prospect = await service.getProspectById(req.params.id, actor);
  sendSuccess(req, res, { prospect });
});

export const createProspectController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const prospect = await service.createProspect(req.body, actor);
  sendCreated(req, res, { prospect }, 'Prospect created successfully');
});

export const updateProspectController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const prospect = await service.updateProspect(req.params.id, req.body, actor);
  sendSuccess(req, res, { prospect }, { message: 'Prospect updated successfully' });
});

export const verifyProspectController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { decision, notes } = req.body;
  const prospect = await service.verifyProspect(req.params.id, decision || 'Verified', notes, actor);
  sendSuccess(req, res, { prospect }, { message: `Prospect marked ${decision || 'Verified'}` });
});

export const resolveDuplicateController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { action, notes } = req.body;
  const prospect = await service.resolveDuplicate(req.params.id, action || 'mark_unique', notes, actor);
  sendSuccess(req, res, { prospect }, { message: 'Duplicate status resolved' });
});

export const addProspectNoteController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const prospect = await service.addProspectNote(req.params.id, req.body.text, actor);
  sendSuccess(req, res, { prospect }, { message: 'Note added successfully' });
});

export const convertProspectToLeadController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.convertProspectToLead(req.params.id, actor);
  sendSuccess(req, res, result, { message: 'Prospect converted to Lead successfully' });
});

export const exportProspectsCsvController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.queryProspects({ limit: 1000 }, actor);

  const headers = [
    'Prospect Code',
    'Prospect Name',
    'Company',
    'Source',
    'Verification',
    'Duplicate',
    'Collected On',
    'Owner',
    'Email',
    'Phone',
    'Status',
  ];

  const escapeCsv = (val: any) => {
    if (val === undefined || val === null) return '""';
    let s = String(val).replace(/"/g, '""');
    if (/^[=\+\-@]/.test(s)) s = `'${s}`;
    return `"${s}"`;
  };

  const lines = [headers.join(',')];
  for (const p of result.prospects) {
    lines.push(
      [
        escapeCsv(p.prospectCode),
        escapeCsv(p.contactPerson?.name || ''),
        escapeCsv(p.companyName || ''),
        escapeCsv(p.source || ''),
        escapeCsv(p.verificationStatus || 'Pending'),
        escapeCsv(p.isDuplicate ? 'Yes' : 'No'),
        escapeCsv(p.createdAt ? new Date(p.createdAt).toISOString() : ''),
        escapeCsv(p.assignedOwnerName || ''),
        escapeCsv(p.contactPerson?.email || ''),
        escapeCsv(p.contactPerson?.phone || ''),
        escapeCsv(p.status || ''),
      ].join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="prospects.csv"');
  res.status(200).send(lines.join('\n'));
});

// ==========================================
// FORMS CONTROLLERS
// ==========================================

export const queryFormsController = asyncHandler(async (req: Request, res: Response) => {
  const forms = await service.queryForms({
    search: req.query.search as string,
    status: req.query.status as string,
  });
  sendSuccess(req, res, { forms });
});

export const getFormByIdController = asyncHandler(async (req: Request, res: Response) => {
  const form = await service.getFormById(req.params.id);
  sendSuccess(req, res, { form });
});

export const createFormController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const form = await service.createForm(req.body, actor);
  sendCreated(req, res, { form }, 'Form created successfully');
});

export const updateFormController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const form = await service.updateForm(req.params.id, req.body, actor);
  sendSuccess(req, res, { form }, { message: 'Form updated successfully' });
});

export const duplicateFormController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const form = await service.duplicateForm(req.params.id, actor);
  sendCreated(req, res, { form }, 'Form duplicated successfully');
});

export const deleteFormController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  await service.deleteForm(req.params.id, actor);
  sendSuccess(req, res, { message: 'Form deleted successfully' });
});

// Public Form Submissions
export const getPublicFormController = asyncHandler(async (req: Request, res: Response) => {
  const form = await service.getFormBySlug(req.params.slug);
  sendSuccess(req, res, { form });
});

export const submitPublicFormController = asyncHandler(async (req: Request, res: Response) => {
  const result = await service.submitPublicForm(req.params.slug, req.body);
  sendSuccess(req, res, result);
});

// ==========================================
// CSV IMPORT CONTROLLERS
// ==========================================

export const validateCsvDataController = asyncHandler(async (req: Request, res: Response) => {
  const { rows, mapping } = req.body;
  const result = await service.validateCsvData(rows || [], mapping || {});
  sendSuccess(req, res, result);
});

export const executeCsvImportController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { filename, rows, mapping } = req.body;
  const result = await service.executeCsvImport(filename || 'imported_file.csv', rows || [], mapping || {}, actor);
  sendSuccess(req, res, result, { message: 'CSV data imported successfully' });
});

export const getImportJobsController = asyncHandler(async (req: Request, res: Response) => {
  const jobs = await service.getImportJobs();
  sendSuccess(req, res, { jobs });
});

// ==========================================
// CAPTURE SOURCES CONTROLLERS
// ==========================================

export const queryCaptureSourcesController = asyncHandler(async (req: Request, res: Response) => {
  const sources = await service.queryCaptureSources();
  sendSuccess(req, res, { sources });
});

export const createCaptureSourceController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const source = await service.createCaptureSource(req.body, actor);
  sendSuccess(req, res, { source }, { message: 'Capture source created successfully' });
});

export const toggleCaptureSourceController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const source = await service.toggleCaptureSource(req.params.id, actor);
  sendSuccess(req, res, { source }, { message: `Capture source ${source.status}` });
});

export const getAssigneesController = asyncHandler(async (req: Request, res: Response) => {
  const assignees = await service.searchAssignees(req.query.search as string);
  sendSuccess(req, res, { assignees });
});

// ==========================================
// META (FACEBOOK / INSTAGRAM) LEAD WEBHOOKS
// ==========================================

export const metaWebhookHandshakeController = (req: Request, res: Response) => {
  const mode = req.query['hub.mode'] as string;
  const token = req.query['hub.verify_token'] as string;
  const challenge = req.query['hub.challenge'] as string;

  const result = metaService.verifyMetaWebhookHandshake(mode, token, challenge);
  if (result.valid && result.challenge) {
    res.status(200).send(result.challenge);
    return;
  }

  res.status(403).send('Forbidden: Invalid Meta verification token');
};

export const metaWebhookReceiveController = asyncHandler(async (req: Request, res: Response) => {
  const result = await metaService.ingestMetaLead(req.body);
  // Meta expects an immediate 200 OK acknowledgment
  res.status(200).json({
    status: 'EVENT_RECEIVED',
    prospectCode: result.prospectCode,
    isDuplicate: result.isDuplicate,
  });
});

export const getMetaStatusController = asyncHandler(async (req: Request, res: Response) => {
  const host = req.get('host') || undefined;
  const protocol = req.protocol || 'https';
  const status = await metaService.getMetaIntegrationStatus(host, protocol);
  sendSuccess(req, res, status);
});

export const simulateMetaLeadController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await metaService.ingestMetaLead(req.body, {
    isSimulation: true,
    actorName: actor.fullName,
    actorId: actor.employeeId,
  });
  sendSuccess(req, res, result, { message: 'Meta Lead simulated successfully' });
});


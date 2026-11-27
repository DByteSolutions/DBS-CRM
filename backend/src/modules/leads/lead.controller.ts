import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import {
  addLeadNote,
  assignLead,
  convertLeadToDeal,
  bulkAssignLeads,
  bulkImportLeads,
  bulkUpdateLeadStage,
  createLead,
  createLeadTask,
  exportLeadsToCsv,
  getLeadById,
  getLeadKpiMetrics,
  logLeadActivity,
  queryLeads,
  updateLead,
  updateLeadFollowUp,
  updateLeadStage,
  updateLeadTask,
} from './lead.service.js';
import {
  getOrCreateLeadScoringConfig,
  recalculateLeadScores,
} from './scoring.service.js';
import { LeadModel, LeadScoringConfigModel } from '../../models/crm/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { ValidationError } from '../../errors/AppError.js';

function toActorContext(req: Request) {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
    requestId: req.requestId || 'req-lead',
  };
}

export const queryLeadsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { items, pagination } = await queryLeads(req.query as any, actor);
  sendPaginated(req, res, items, pagination);
});

export const getLeadKpisController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const kpis = await getLeadKpiMetrics(actor);
  sendSuccess(req, res, kpis);
});

export const getLeadByIdController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const data = await getLeadById(req.params.id, actor);
  sendSuccess(req, res, data);
});

export const createLeadController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const lead = await createLead(req.body, actor);
  sendSuccess(req, res, { lead }, { message: 'Lead created successfully.' });
});

export const updateLeadController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const lead = await updateLead(req.params.id, req.body, actor);
  sendSuccess(req, res, { lead }, { message: 'Lead updated successfully.' });
});

export const updateLeadStageController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const lead = await updateLeadStage(req.params.id, req.body.stage, actor);
  sendSuccess(req, res, { lead }, { message: `Lead stage updated to ${req.body.stage}.` });
});

export const assignLeadController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const lead = await assignLead(req.params.id, req.body.employeeId, actor);
  sendSuccess(req, res, { lead }, { message: 'Lead reassigned successfully.' });
});

export const logLeadActivityController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const activity = await logLeadActivity(req.params.id, req.body, actor);
  const leadData = await getLeadById(req.params.id, actor);
  sendSuccess(req, res, { activity, lead: leadData.lead }, { message: 'Activity logged successfully.' });
});

export const addLeadNoteController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const note = await addLeadNote(req.params.id, req.body.text, actor);
  const leadData = await getLeadById(req.params.id, actor);
  sendSuccess(req, res, { note, lead: leadData.lead }, { message: 'Note added successfully.' });
});

export const createLeadTaskController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const task = await createLeadTask(req.params.id, req.body, actor);
  const leadData = await getLeadById(req.params.id, actor);
  sendSuccess(req, res, { task, lead: leadData.lead }, { message: 'Task created successfully.' });
});

export const updateLeadTaskController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const task = await updateLeadTask(req.params.id, req.params.taskId, req.body);
  const leadData = await getLeadById(req.params.id, actor);
  sendSuccess(req, res, { task, lead: leadData.lead }, { message: 'Task updated successfully.' });
});

export const updateLeadFollowUpController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const lead = await updateLeadFollowUp(req.params.id, req.body, actor);
  sendSuccess(req, res, { lead }, { message: 'Follow-up updated successfully.' });
});

export const convertLeadToDealController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await convertLeadToDeal(req.params.id, req.body, actor);
  sendSuccess(req, res, result, { message: 'Lead successfully converted to Deal.' });
});

export const exportLeadsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const csv = await exportLeadsToCsv(req.query as any, actor);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="leads-export-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  res.status(200).send(csv);
});

export const getScoringConfigController = asyncHandler(async (req: Request, res: Response) => {
  const config = await getOrCreateLeadScoringConfig();
  sendSuccess(req, res, { config });
});

export const updateScoringConfigController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { activityPoints, engagementWindowDays, qualityCriteria, thresholds } = req.body;

  let config = await LeadScoringConfigModel.findOne({ configKey: 'default_lead_scoring' });
  if (!config) {
    config = new LeadScoringConfigModel({ configKey: 'default_lead_scoring' });
  }

  config.version += 1;
  if (activityPoints) config.activityPoints = activityPoints;
  if (engagementWindowDays) config.engagementWindowDays = engagementWindowDays;
  if (qualityCriteria) config.qualityCriteria = qualityCriteria;
  if (thresholds) config.thresholds = thresholds;
  config.updatedBy = new Types.ObjectId(actor.userId);
  await config.save();

  // Audit
  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: req.requestId || 'req-lead-scoring',
    module: 'settings',
    action: 'SETTINGS_UPDATED',
    targetResource: 'lead_scoring_config',
    outcome: 'SUCCESS',
    metadata: {
      version: { next: config.version },
    },
  });

  sendSuccess(req, res, { config: config.toObject() }, { message: 'Lead scoring configuration updated.' });
});

export const recalculateAllScoresController = asyncHandler(async (req: Request, res: Response) => {
  const leads = await LeadModel.find({ isDeleted: false }).select('_id').lean();
  let updatedCount = 0;

  for (const l of leads) {
    await recalculateLeadScores(l._id);
    updatedCount++;
  }

  sendSuccess(
    req,
    res,
    { recalculatedCount: updatedCount },
    { message: `Recalculated scores for ${updatedCount} leads.` }
  );
});

export const bulkUpdateLeadStageController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { leadIds, stage } = req.body;
  if (!Array.isArray(leadIds) || !stage) {
    throw new ValidationError('leadIds array and stage are required.');
  }
  const result = await bulkUpdateLeadStage(leadIds, stage, actor);
  sendSuccess(req, res, result, { message: `Updated stage for ${result.updatedCount} leads.` });
});

export const bulkAssignLeadsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { leadIds, employeeId } = req.body;
  if (!Array.isArray(leadIds) || !employeeId) {
    throw new ValidationError('leadIds array and employeeId are required.');
  }
  const result = await bulkAssignLeads(leadIds, employeeId, actor);
  sendSuccess(req, res, result, { message: `Reassigned ${result.updatedCount} leads.` });
});

export const bulkImportLeadsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const { leads } = req.body;
  if (!Array.isArray(leads) || leads.length === 0) {
    throw new ValidationError('leads array is required and must not be empty.');
  }
  const result = await bulkImportLeads(leads, actor);
  sendSuccess(req, res, result, { message: `Imported ${result.importedCount} leads successfully.` });
});

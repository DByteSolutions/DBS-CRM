import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { env } from '../../config/env.js';
import {
  EmployeeModel,
  EmployeeRequestModel,
  IOutboxEvent,
  LeadModel,
} from '../../models/index.js';
import { logger } from '../../utils/logger.js';
import { registerEventHandler } from '../events/outbox.worker.js';
import { enqueueEmail, isAutomaticNotificationEnabled } from './email.service.js';
import type { EnqueueEmailInput } from './email.service.js';
import { isEmailEnabled } from './email.config.js';
import { renderEmailTemplate } from './email.templates.js';

function frontendOrigin(): string {
  return (env.FRONTEND_ORIGINS[0] ?? 'http://localhost:3000').replace(/\/+$/, '');
}

async function employeeContact(
  employeeId: string | undefined | null
): Promise<{ email?: string; name?: string } | null> {
  if (!employeeId || !Types.ObjectId.isValid(employeeId)) return null;
  const emp = await EmployeeModel.findOne({
    _id: new Types.ObjectId(employeeId),
    isDeleted: false,
  })
    .select('workEmail fullName')
    .lean();
  if (!emp) return null;
  return { email: emp.workEmail, name: emp.fullName };
}

function str(v: unknown): string {
  return v === undefined || v === null ? '' : String(v);
}

/**
 * Enqueues an automatic notification only when the admin-enabled notification
 * preferences permit it. Transactional emails (invites, password resets) do
 * NOT go through this gate — they are essential account security messages.
 */
async function enqueueAutomaticEmail(input: EnqueueEmailInput): Promise<void> {
  const key = input.templateId ?? input.messageType;
  if (!(await isAutomaticNotificationEnabled(key))) {
    logger.info(
      { messageType: key, recipient: input.recipient },
      'Automatic email notification skipped (disabled by notification settings)'
    );
    return;
  }
  await enqueueEmail(input);
}

// ---------------------------------------------------------------------------
// Account invitation (contains a single-use setup token — enqueued at
// provisioning time where the raw token is available, never via outbox payload)
// ---------------------------------------------------------------------------

export async function enqueueAccountInvitationEmail(params: {
  employeeId: string;
  employeeEmail: string;
  employeeName: string;
  role: string;
  setupToken: string;
  expiresAt: Date | string;
  invitedByName?: string;
}): Promise<void> {
  if (!isEmailEnabled()) return;
  const activationUrl = `${frontendOrigin()}/setup-account?token=${encodeURIComponent(params.setupToken)}`;
  const tokenHash = createHash('sha256').update(params.setupToken).digest('hex').slice(0, 16);
  const templateParams = {
    recipientName: params.employeeName,
    inviterName: params.invitedByName || 'The Dream Byte Solutions team',
    role: params.role,
    activationUrl,
    expiresAt: new Date(params.expiresAt).toUTCString(),
  };
  // Render now and persist the body: the activation URL contains a single-use
  // token that must never be stored in templateParams or previews.
  const rendered = await renderEmailTemplate('account_invitation', templateParams);
  await enqueueEmail({
    messageType: 'account_invitation',
    templateId: 'account_invitation',
    direction: 'AUTOMATIC',
    relatedModule: 'accounts',
    relatedRecordId: params.employeeId,
    recipient: params.employeeEmail,
    subject: rendered?.subject ?? `You've been invited to ${env.MAIL_FROM_NAME}`,
    html: rendered?.html,
    text: rendered?.text,
    persistBody: true,
    idempotencyKey: `email:invite:${params.employeeId}:${tokenHash}`,
  });
}

/**
 * Sends a single-use setup/reset link email. Used for account invitations and
 * admin-initiated password resets. The raw token only exists in the rendered
 * email body and the delivery-time template params.
 */
export async function enqueueSetupLinkEmail(params: {
  templateId: 'account_invitation' | 'password_reset';
  recipient: string;
  recipientName?: string;
  setupToken: string;
  expiresAt: Date | string;
  relatedRecordId?: string;
  extraParams?: Record<string, unknown>;
}): Promise<void> {
  if (!isEmailEnabled()) return;
  const resetUrl = params.templateId === 'password_reset'
    ? `${frontendOrigin()}/reset-password?token=${encodeURIComponent(params.setupToken)}`
    : `${frontendOrigin()}/setup-account?token=${encodeURIComponent(params.setupToken)}`;
  const tokenHash = createHash('sha256').update(params.setupToken).digest('hex').slice(0, 16);
  const templateParams = {
    recipientName: params.recipientName,
    resetUrl,
    activationUrl: resetUrl,
    expiresAt: new Date(params.expiresAt).toUTCString(),
    ...params.extraParams,
  };
  const rendered = await renderEmailTemplate(params.templateId, templateParams);
  await enqueueEmail({
    messageType: params.templateId,
    templateId: params.templateId,
    direction: 'AUTOMATIC',
    relatedModule: 'accounts',
    relatedRecordId: params.relatedRecordId,
    recipient: params.recipient,
    subject:
      rendered?.subject ??
      (params.templateId === 'password_reset'
        ? 'Password reset request for Dream Byte Solutions CRM'
        : `You've been invited to ${env.MAIL_FROM_NAME}`),
    html: rendered?.html,
    text: rendered?.text,
    persistBody: true,
    idempotencyKey: `email:${params.templateId}:${params.relatedRecordId ?? params.recipient}:${tokenHash}`,
  });
}

// ---------------------------------------------------------------------------
// Outbox event -> email notification mappings (genuine backend events only)
// ---------------------------------------------------------------------------

async function handleLeadAssigned(event: IOutboxEvent): Promise<void> {
  const p = event.payload;
  const email = str(p.assignedEmployeeEmail);
  if (!email) return;
  await enqueueAutomaticEmail({
    messageType: 'lead_assigned',
    templateId: 'lead_assigned',
    direction: 'AUTOMATIC',
    relatedModule: 'leads',
    relatedRecordId: event.aggregateId,
    recipient: email,
    subject: `Lead assigned: ${str(p.leadCode)}`,
    idempotencyKey: `email:lead-assigned:${event.eventId}`,
    templateParams: {
      recipientName: str(p.assignedEmployeeName),
      leadCode: str(p.leadCode),
      companyName: str(p.companyName),
      leadUrl: `${frontendOrigin()}/leads/${event.aggregateId}`,
    },
  });
}

async function handleAccountActivation(event: IOutboxEvent): Promise<void> {
  const contact = await employeeContact(str(event.payload.employeeId));
  if (!contact?.email) return;
  await enqueueAutomaticEmail({
    messageType: 'account_activation',
    templateId: 'account_activation',
    direction: 'AUTOMATIC',
    relatedModule: 'accounts',
    relatedRecordId: str(event.payload.employeeId),
    recipient: contact.email,
    subject: 'Your Dream Byte Solutions CRM account is active',
    idempotencyKey: `email:activation:${event.eventId}`,
    templateParams: { recipientName: contact.name },
  });
}

async function handleEmployeeRequestEvent(event: IOutboxEvent): Promise<void> {
  const p = event.payload;
  const isSubmitted = event.eventType === 'EMPLOYEE_REQUEST_SUBMITTED';
  // Submitted -> notify approver; transitions -> notify the requester.
  const targetEmployeeId = isSubmitted
    ? str(p.approverEmployeeId)
    : str(p.employeeId);
  const contact = await employeeContact(targetEmployeeId);
  if (!contact?.email) return;

  let requestType = 'Request';
  if (event.aggregateId && Types.ObjectId.isValid(event.aggregateId)) {
    const reqDoc = await EmployeeRequestModel.findById(event.aggregateId)
      .select('requestType')
      .lean();
    if (reqDoc?.requestType) requestType = String(reqDoc.requestType);
  } else if (p.requestType) {
    requestType = str(p.requestType);
  }

  const status = isSubmitted ? 'Submitted' : str(p.status) || event.eventType.replace('EMPLOYEE_REQUEST_', '');
  await enqueueAutomaticEmail({
    messageType: 'employee_request_update',
    templateId: 'employee_request_update',
    direction: 'AUTOMATIC',
    relatedModule: 'employee_requests',
    relatedRecordId: event.aggregateId,
    recipient: contact.email,
    subject: `Request ${status.toLowerCase()}: ${requestType}`,
    idempotencyKey: `email:emp-request:${event.eventType}:${event.eventId}`,
    templateParams: {
      recipientName: contact.name,
      requestType,
      requestId: str(p.requestId),
      status,
      notes: str(p.notes) || undefined,
    },
  });
}

async function handleLeadConverted(event: IOutboxEvent): Promise<void> {
  const p = event.payload;
  if (!event.aggregateId || !Types.ObjectId.isValid(event.aggregateId)) return;
  const lead = await LeadModel.findById(event.aggregateId)
    .select('leadCode companyName assignedTo contactPerson')
    .lean();
  if (!lead) return;

  // Notify the assigned owner when present; otherwise notify via the lead's
  // contact is not appropriate (external), so skip when no internal owner.
  const assigneeId = (lead as { assignedTo?: unknown }).assignedTo;
  if (!assigneeId || !Types.ObjectId.isValid(String(assigneeId))) return;
  const contact = await employeeContact(String(assigneeId));
  if (!contact?.email) return;

  const dealCode = str(p.dealCode);
  await enqueueAutomaticEmail({
    messageType: 'lead_status_update',
    templateId: 'lead_status_update',
    direction: 'AUTOMATIC',
    relatedModule: 'leads',
    relatedRecordId: event.aggregateId,
    recipient: contact.email,
    subject: `Lead converted to deal: ${str(p.leadCode)}`,
    idempotencyKey: `email:lead-converted:${event.eventId}`,
    templateParams: {
      recipientName: contact.name,
      leadCode: str(p.leadCode) || (lead as { leadCode?: string }).leadCode,
      companyName:
        str(p.companyName) || (lead as { companyName?: string }).companyName,
      message: `Lead ${str(p.leadCode)} has been converted to deal ${dealCode || 'N/A'} and moved into the sales pipeline.`,
      leadUrl: `${frontendOrigin()}/leads/${event.aggregateId}`,
    },
  });
}

async function handleAccessRequestReviewed(event: IOutboxEvent): Promise<void> {
  const contact = await employeeContact(str(event.payload.employeeId));
  if (!contact?.email) return;
  const status = str(event.payload.status) || 'Reviewed';
  const roleCode = str(event.payload.roleCode);
  await enqueueAutomaticEmail({
    messageType: 'access_request_update',
    templateId: 'employee_request_update',
    direction: 'AUTOMATIC',
    relatedModule: 'access_requests',
    relatedRecordId: event.aggregateId,
    recipient: contact.email,
    subject: `Access request ${status.toLowerCase()}: ${roleCode || 'role access'}`,
    idempotencyKey: `email:access-request:${event.eventType}:${event.eventId}`,
    templateParams: {
      recipientName: contact.name,
      requestType: `Access request${roleCode ? ` (${roleCode})` : ''}`,
      requestId: event.aggregateId ?? '',
      status,
      notes: str(event.payload.notes) || undefined,
    },
  });
}

async function handleRoleAssignmentChanged(event: IOutboxEvent): Promise<void> {
  const p = event.payload;
  const contact = await employeeContact(str(p.employeeId));
  if (!contact?.email) return;
  const roleCode = str(p.roleCode);
  const isPrimary = p.isPrimary === true;
  await enqueueAutomaticEmail({
    messageType: 'security_notification',
    templateId: 'security_notification',
    direction: 'AUTOMATIC',
    relatedModule: 'roles',
    relatedRecordId: event.aggregateId,
    recipient: contact.email,
    subject: 'Security notification: your CRM role assignment changed',
    idempotencyKey: `email:role-change:${event.eventId}`,
    templateParams: {
      recipientName: contact.name,
      message: `Your CRM role assignment was updated${roleCode ? ` to "${roleCode}"` : ''}${isPrimary ? ' as your primary role' : ''}. If you did not expect this change, contact your administrator immediately.`,
    },
  });
}

async function handleEmployeeProfileUpdated(event: IOutboxEvent): Promise<void> {
  const p = event.payload;
  const contact = await employeeContact(str(p.employeeId));
  if (!contact?.email) return;
  await enqueueAutomaticEmail({
    messageType: 'employee_profile_update',
    templateId: 'employee_request_update',
    direction: 'AUTOMATIC',
    relatedModule: 'employees',
    relatedRecordId: event.aggregateId,
    recipient: contact.email,
    subject: 'Your employee profile was updated',
    idempotencyKey: `email:emp-profile:${event.eventId}`,
    templateParams: {
      recipientName: contact.name,
      requestType: 'Profile Update',
      requestId: event.aggregateId ?? '',
      status: 'Updated',
      notes: 'Your employee profile information has been updated by HR.',
    },
  });
}

async function handleInquirySubmitted(event: IOutboxEvent): Promise<void> {
  const p = event.payload;
  // Notify assigned team if available, otherwise skip
  const teamName = str(p.assignedTeamName);
  if (!teamName) return;
  // For now, skip - would need team member lookup
  logger.info({ eventId: event.eventId }, 'Inquiry submitted event received (team notification not implemented)');
}

async function handleTeamCreated(event: IOutboxEvent): Promise<void> {
  const p = event.payload;
  const teamName = str(p.name);
  const teamCode = str(p.code);
  // Notify team members if teamId is available
  const teamId = str(p.teamId);
  if (!teamId) return;
  // Would need to look up team members - for now, log only
  logger.info({ eventId: event.eventId, teamName, teamCode }, 'Team created event received (member notification not implemented)');
}

async function handleTeamUpdated(event: IOutboxEvent): Promise<void> {
  const p = event.payload;
  const teamName = str(p.name);
  const teamCode = str(p.code);
  // Notify team members if teamId is available
  const teamId = str(p.teamId);
  if (!teamId) return;
  // Would need to look up team members - for now, log only
  logger.info({ eventId: event.eventId, teamName, teamCode }, 'Team updated event received (member notification not implemented)');
}

async function handleTaskAssigned(payload: Record<string, unknown>, actorId?: string): Promise<void> {
  const { taskId, taskCode, title, assignedTo, assignedToName, createdByEmployeeName, dueDate, dueTime, priority } = payload as {
    taskId: string;
    taskCode: string;
    title: string;
    assignedTo: string;
    assignedToName?: string;
    createdByEmployeeName?: string;
    dueDate?: string;
    dueTime?: string;
    priority?: string;
  };

  if (!assignedTo) return;

  // Get assignee's email
  const assignee = await EmployeeModel.findById(assignedTo).select('workEmail fullName').lean();
  if (!assignee?.workEmail) {
    logger.warn({ assignedTo, taskId }, 'Task assignee has no email address');
    return;
  }

  const frontendUrl = process.env.FRONTEND_URL || 'https://dreambytesolution.com';
  const taskUrl = `${frontendUrl}/tasks/${taskId}`;

  const rendered = await renderEmailTemplate('task_assigned', {
    title,
    taskCode,
    createdByEmployeeName,
    dueDate,
    dueTime,
    priority,
    taskUrl,
  });

  if (!rendered) {
    logger.error({ taskId }, 'Failed to render task assignment template');
    return;
  }

  const email: EnqueueEmailInput = {
    messageType: 'task_assigned',
    templateId: 'task_assigned',
    recipient: assignee.workEmail,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  };
  try {
    await enqueueAutomaticEmail(email);
  } catch (err) {
    logger.error({ err, recipient: assignee.workEmail }, 'Failed to enqueue task assignment email');
  }
}

async function handleProjectAssigned(payload: Record<string, unknown>, actorId?: string): Promise<void> {
  const { projectId, projectCode, title, projectManagerId, projectManagerName, createdByName, deadline, priority } = payload as {
    projectId: string;
    projectCode: string;
    title: string;
    projectManagerId: string;
    projectManagerName?: string;
    createdByName?: string;
    deadline?: string;
    priority?: string;
  };

  if (!projectManagerId) return;

  // Get project manager's email
  const manager = await EmployeeModel.findById(projectManagerId).select('workEmail fullName').lean();
  if (!manager?.workEmail) {
    logger.warn({ projectManagerId, projectId }, 'Project manager has no email address');
    return;
  }

  const frontendUrl = process.env.FRONTEND_URL || 'https://dreambytesolution.com';
  const projectUrl = `${frontendUrl}/projects/${projectId}`;

  const rendered = await renderEmailTemplate('project_assigned', {
    title,
    projectCode,
    createdByName,
    deadline,
    priority,
    projectUrl,
  });

  if (!rendered) {
    logger.error({ projectId }, 'Failed to render project assignment template');
    return;
  }

  const email: EnqueueEmailInput = {
    messageType: 'project_assigned',
    templateId: 'project_assigned',
    recipient: manager.workEmail,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  };
  try {
    await enqueueAutomaticEmail(email);
  } catch (err) {
    logger.error({ err, recipient: manager.workEmail }, 'Failed to enqueue project assignment email');
  }
}

async function handleDealAssigned(payload: Record<string, unknown>, actorId?: string): Promise<void> {
  const { dealId, dealCode, title, ownerId, ownerName, createdByName, dealValueRupees, stage, expectedCloseDate } = payload as {
    dealId: string;
    dealCode: string;
    title: string;
    ownerId: string;
    ownerName?: string;
    createdByName?: string;
    dealValueRupees?: number;
    stage?: string;
    expectedCloseDate?: string;
  };

  if (!ownerId) return;

  // Get owner's email
  const owner = await EmployeeModel.findById(ownerId).select('workEmail fullName').lean();
  if (!owner?.workEmail) {
    logger.warn({ ownerId, dealId }, 'Deal owner has no email address');
    return;
  }

  const frontendUrl = process.env.FRONTEND_URL || 'https://dreambytesolution.com';
  const dealUrl = `${frontendUrl}/deals/${dealId}`;

  const rendered = await renderEmailTemplate('deal_assigned', {
    title,
    dealCode,
    createdByName,
    dealValueRupees,
    stage,
    expectedCloseDate,
    dealUrl,
  });

  if (!rendered) {
    logger.error({ dealId }, 'Failed to render deal assignment template');
    return;
  }

  const email: EnqueueEmailInput = {
    messageType: 'deal_assigned',
    templateId: 'deal_assigned',
    recipient: owner.workEmail,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  };
  try {
    await enqueueAutomaticEmail(email);
  } catch (err) {
    logger.error({ err, recipient: owner.workEmail }, 'Failed to enqueue deal assignment email');
  }
}

export function registerEmailNotificationHandlers(): void {
  registerEventHandler('LEAD_ASSIGNED', async (event) => {
    try {
      await handleLeadAssigned(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue lead-assigned email');
      throw err; // let outbox retry
    }
  });

  registerEventHandler('ACCOUNT_ACTIVATION_NOTIFICATION', async (event) => {
    try {
      await handleAccountActivation(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue activation email');
      throw err;
    }
  });

  registerEventHandler('LEAD_CONVERTED_TO_DEAL', async (event) => {
    try {
      await handleLeadConverted(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue lead-conversion email');
      throw err;
    }
  });

  registerEventHandler('ACCESS_REQUEST_REVIEW_NOTIFICATION', async (event) => {
    try {
      await handleAccessRequestReviewed(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue access-request email');
      throw err;
    }
  });

  registerEventHandler('ROLE_ASSIGNMENT_CHANGED', async (event) => {
    try {
      await handleRoleAssignmentChanged(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue role-change email');
      throw err;
    }
  });

  registerEventHandler('employee.profile_updated', async (event) => {
    try {
      await handleEmployeeProfileUpdated(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue profile-update email');
      throw err;
    }
  });

  registerEventHandler('inquiry.submitted', async (event) => {
    try {
      await handleInquirySubmitted(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue inquiry-submitted email');
      throw err;
    }
  });

  registerEventHandler('team.created', async (event) => {
    try {
      await handleTeamCreated(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue team-created email');
      throw err;
    }
  });

  registerEventHandler('team.updated', async (event) => {
    try {
      await handleTeamUpdated(event);
    } catch (err) {
      logger.error({ err, eventId: event.eventId }, 'Failed to enqueue team-updated email');
      throw err;
    }
  });

  for (const type of [
    'EMPLOYEE_REQUEST_SUBMITTED',
    'EMPLOYEE_REQUEST_APPROVED',
    'EMPLOYEE_REQUEST_REJECTED',
    'EMPLOYEE_REQUEST_MOREINFORQUIRED',
    'EMPLOYEE_REQUEST_CANCELLED',
  ]) {
    registerEventHandler(type, async (event) => {
      try {
        await handleEmployeeRequestEvent(event);
      } catch (err) {
        logger.error({ err, eventId: event.eventId, eventType: type }, 'Failed to enqueue request email');
        throw err;
      }
    });
  }

  // Register task assignment handler
  registerEventHandler('task.assigned', async (event) => {
    try {
      await handleTaskAssigned(event.payload as Record<string, unknown>, event.actorId);
    } catch (err) {
      logger.error({ err, eventId: event.eventId, eventType: 'task.assigned' }, 'Failed to enqueue task assignment email');
      throw err;
    }
  });

  // Register project assignment handler
  registerEventHandler('project.assigned', async (event) => {
    try {
      await handleProjectAssigned(event.payload as Record<string, unknown>, event.actorId);
    } catch (err) {
      logger.error({ err, eventId: event.eventId, eventType: 'project.assigned' }, 'Failed to enqueue project assignment email');
      throw err;
    }
  });

  // Register deal assignment handler
  registerEventHandler('deal.assigned', async (event) => {
    try {
      await handleDealAssigned(event.payload as Record<string, unknown>, event.actorId);
    } catch (err) {
      logger.error({ err, eventId: event.eventId, eventType: 'deal.assigned' }, 'Failed to enqueue deal assignment email');
      throw err;
    }
  });

  logger.info('Email notification handlers registered');
}

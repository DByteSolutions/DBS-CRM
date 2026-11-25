import {
  AuthenticatedActor,
  PermissionAction,
  SensitivePermission,
} from '@dream-byte/shared';
import {
  hasModulePermission,
  hasSensitivePermission,
} from './permissionEvaluator.js';

export interface LeadResource {
  ownerEmployeeId?: string | null;
  assignedToEmployeeId?: string | null;
  teamId?: string | null;
}

export interface ProjectResource {
  projectManagerId?: string | null;
  teamMemberIds?: readonly string[];
  teamId?: string | null;
}

export interface TaskResource {
  assignedToEmployeeId?: string | null;
  createdByEmployeeId?: string | null;
  teamId?: string | null;
}

export interface CandidateResource {
  assignedRecruiterEmployeeId?: string | null;
  interviewerEmployeeIds?: readonly string[];
}

export interface FinanceResource {
  ownerEmployeeId?: string | null;
  clientAssignedEmployeeIds?: readonly string[];
}

export interface RebacActorContext {
  teamIds?: readonly string[];
}

export function canAccessLead(
  actor: AuthenticatedActor,
  lead: LeadResource,
  action: PermissionAction = 'view',
  ctx: RebacActorContext = {}
): boolean {
  if (!hasModulePermission(actor, 'leads', action)) {
    return false;
  }
  const grant = actor.effectiveGrants.modules.leads!;
  if (grant.scope === 'all') {
    return true;
  }

  const empId = actor.employee.id;
  if (grant.scope === 'team' && lead.teamId && ctx.teamIds?.includes(lead.teamId)) {
    return true;
  }

  if (
    (grant.scope === 'assigned' || grant.scope === 'team') &&
    (lead.assignedToEmployeeId === empId || lead.ownerEmployeeId === empId)
  ) {
    return true;
  }

  return lead.ownerEmployeeId === empId;
}

export function canAccessProject(
  actor: AuthenticatedActor,
  project: ProjectResource,
  action: PermissionAction = 'view',
  ctx: RebacActorContext = {}
): boolean {
  if (!hasModulePermission(actor, 'projects', action)) {
    return false;
  }
  const grant = actor.effectiveGrants.modules.projects!;
  if (grant.scope === 'all') {
    return true;
  }

  const empId = actor.employee.id;
  if (grant.scope === 'team' && project.teamId && ctx.teamIds?.includes(project.teamId)) {
    return true;
  }

  const isMember = project.teamMemberIds?.includes(empId) ?? false;
  const isManager = project.projectManagerId === empId;

  if (grant.scope === 'assigned' || grant.scope === 'team') {
    return isManager || isMember;
  }

  return isManager;
}

export function canAccessTask(
  actor: AuthenticatedActor,
  task: TaskResource,
  action: PermissionAction = 'view',
  ctx: RebacActorContext = {}
): boolean {
  if (!hasModulePermission(actor, 'tasks', action)) {
    return false;
  }
  const grant = actor.effectiveGrants.modules.tasks!;
  if (grant.scope === 'all') {
    return true;
  }

  const empId = actor.employee.id;
  if (grant.scope === 'team' && task.teamId && ctx.teamIds?.includes(task.teamId)) {
    return true;
  }

  if (
    (grant.scope === 'assigned' || grant.scope === 'team') &&
    (task.assignedToEmployeeId === empId || task.createdByEmployeeId === empId)
  ) {
    return true;
  }

  return task.createdByEmployeeId === empId;
}

export function canAccessEmployeeConfidential(
  actor: AuthenticatedActor,
  requiredSensitiveGrant: Extract<
    SensitivePermission,
    'hr:view_record' | 'hr:view_compensation' | 'hr:update_compensation' | 'hr:view_confidential_notes' | 'hr:review_documents'
  >
): boolean {
  const hasHrModule =
    hasModulePermission(actor, 'hr_records', 'view') ||
    hasModulePermission(actor, 'hr_documents', 'view');

  if (!hasHrModule) {
    return false;
  }

  return hasSensitivePermission(actor, requiredSensitiveGrant);
}

export function canAccessCandidateRecord(
  actor: AuthenticatedActor,
  candidate: CandidateResource,
  options: { includeRestrictedNotes?: boolean } = {}
): boolean {
  if (!hasModulePermission(actor, 'resumes', 'view')) {
    return false;
  }

  if (
    options.includeRestrictedNotes &&
    !hasSensitivePermission(actor, 'recruitment:view_restricted_notes')
  ) {
    return false;
  }

  const grant = actor.effectiveGrants.modules.resumes!;
  if (grant.scope === 'all') {
    return true;
  }

  const empId = actor.employee.id;
  return (
    candidate.assignedRecruiterEmployeeId === empId ||
    (candidate.interviewerEmployeeIds?.includes(empId) ?? false)
  );
}

export function canAccessFinanceRecord(
  actor: AuthenticatedActor,
  resource: FinanceResource,
  moduleId: 'quotations' | 'invoices' | 'payments' | 'finance_overview',
  action: PermissionAction = 'view',
  sensitivePermission?: SensitivePermission
): boolean {
  if (!hasModulePermission(actor, moduleId, action)) {
    return false;
  }

  if (sensitivePermission && !hasSensitivePermission(actor, sensitivePermission)) {
    return false;
  }

  const grant = actor.effectiveGrants.modules[moduleId]!;
  if (grant.scope === 'all') {
    return true;
  }

  const empId = actor.employee.id;
  return (
    resource.ownerEmployeeId === empId ||
    (resource.clientAssignedEmployeeIds?.includes(empId) ?? false)
  );
}

/**
 * Enforces strict conversation membership for Internal Chat.
 * Even SUPER_ADMIN is denied access to private conversations without active membership.
 */
export function canAccessChatConversation(
  actor: AuthenticatedActor,
  isConversationMember: boolean
): boolean {
  if (!hasModulePermission(actor, 'chat', 'view')) {
    return false;
  }
  return isConversationMember === true;
}

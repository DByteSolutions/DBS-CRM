import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import {
  EmployeeModel,
  IEmployee,
  ITeam,
  ITeamMembership,
  TeamMembershipModel,
  TeamModel,
} from '../../models/identity/index.js';
import {
  HolidayCalendarModel,
  IHolidayCalendar,
  IWorkdayTemplate,
  WorkdayTemplateModel,
} from '../../models/system/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import {
  ConflictError,
  InvalidStateTransitionError,
  NotFoundError,
  ValidationError,
} from '../../errors/AppError.js';
import { parsePaginationQuery } from '../../api/contracts/pagination.js';
import { buildPaginationMeta } from '../../api/contracts/response.js';
import { createSearchParser } from '../../api/contracts/filtering.js';
import {
  AddMembersBody,
  CreateHolidayCalendarBody,
  CreateTeamBody,
  CreateWorkdayTemplateBody,
  ListTeamsQuery,
  SetReportingManagerBody,
  SetTeamLeadBody,
  TransferMemberBody,
  UpdateHolidayCalendarBody,
  UpdateTeamBody,
  UpdateWorkdayTemplateBody,
} from './team.validation.js';

export interface AuthActorContext {
  userId: string;
  employeeId?: string;
  role: string;
  fullName: string;
  requestId?: string;
}

type TeamLean = ITeam & { _id: Types.ObjectId };
type EmployeeLean = IEmployee & { _id: Types.ObjectId };
type MembershipLean = ITeamMembership & { _id: Types.ObjectId };

const parseTeamSearch = createSearchParser({ maxLength: 100 });

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toObjectId(value?: string | null): Types.ObjectId | null {
  if (!value) return null;
  if (!Types.ObjectId.isValid(value)) return null;
  return new Types.ObjectId(value);
}

function sanitizeTeamCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

async function generateTeamCode(name: string): Promise<string> {
  const base = sanitizeTeamCode(name) || 'TEAM';
  let candidate = base;
  let counter = 1;
  // Keep it short; append a numeric suffix if the base code is already taken.
  while (await TeamModel.exists({ code: candidate.toLowerCase(), isDeleted: false })) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

/**
 * Walks up the parent chain to ensure reparenting a team does not create a cycle.
 */
async function wouldCreateCycle(teamId: Types.ObjectId, newParentId: Types.ObjectId): Promise<boolean> {
  if (teamId.equals(newParentId)) return true;
  let currentParentId: Types.ObjectId | null = newParentId;
  const visited = new Set<string>();
  while (currentParentId) {
    if (visited.has(currentParentId.toHexString())) return true; // cycle in existing tree
    visited.add(currentParentId.toHexString());
    if (currentParentId.equals(teamId)) return true;
    const parent = await TeamModel.findOne({ _id: currentParentId, isDeleted: false })
      .select('parentTeamId')
      .lean<TeamLean | null>()
      .exec();
    if (!parent) return false;
    currentParentId = parent.parentTeamId ?? null;
  }
  return false;
}

async function getDirectMemberCount(teamId: Types.ObjectId): Promise<number> {
  return TeamMembershipModel.countDocuments({ teamId }).exec();
}

async function getCumulativeMemberCount(rootTeamId: Types.ObjectId): Promise<number> {
  // Collect all descendant team IDs (BFS), then count distinct employees across them.
  const teamIds: Types.ObjectId[] = [rootTeamId];
  const queue: Types.ObjectId[] = [rootTeamId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = await TeamModel.find({ parentTeamId: current, isDeleted: false })
      .select('_id')
      .lean<{ _id: Types.ObjectId }[]>()
      .exec();
    for (const child of children) {
      teamIds.push(child._id);
      queue.push(child._id);
    }
  }
  const memberships = await TeamMembershipModel.find({ teamId: { $in: teamIds } })
    .select('employeeId')
    .lean<MembershipLean[]>()
    .exec();
  const uniqueEmployees = new Set(memberships.map((m) => m.employeeId.toHexString()));
  return uniqueEmployees.size;
}

async function hydrateTeam(team: TeamLean): Promise<any> {
  const [lead, parent, directCount, cumulativeCount, members] = await Promise.all([
    team.leadEmployeeId
      ? EmployeeModel.findById(team.leadEmployeeId).select('fullName employeeCode').lean().exec()
      : Promise.resolve(null),
    team.parentTeamId
      ? TeamModel.findById(team.parentTeamId).select('name code').lean().exec()
      : Promise.resolve(null),
    getDirectMemberCount(team._id),
    getCumulativeMemberCount(team._id),
    TeamMembershipModel.find({ teamId: team._id }).select('employeeId roleInTeam joinedAt').lean().exec(),
  ]);

  const memberIds = members.map((m) => m.employeeId);
  const memberEmployees = memberIds.length
    ? await EmployeeModel.find({ _id: { $in: memberIds }, isDeleted: false })
        .select('fullName employeeCode workEmail designation employmentStatus initials')
        .lean<EmployeeLean[]>()
        .exec()
    : [];
  const memberMap = new Map(memberEmployees.map((e) => [e._id.toHexString(), e]));

  return {
    ...team,
    id: team._id.toHexString(),
    teamCode: team.code,
    parentTeam: parent ? { id: parent._id.toString(), name: (parent as any).name, code: (parent as any).code } : null,
    teamLead: lead
      ? { id: (lead as any)._id.toString(), fullName: (lead as any).fullName, employeeCode: (lead as any).employeeCode }
      : null,
    directMembersCount: directCount,
    cumulativeMembersCount: cumulativeCount,
    members: members
      .map((m) => {
        const emp = memberMap.get(m.employeeId.toHexString());
        if (!emp) return null;
        return {
          id: emp._id.toHexString(),
          employeeId: emp._id.toHexString(),
          employeeCode: emp.employeeCode,
          fullName: emp.fullName,
          workEmail: emp.workEmail,
          designation: emp.designation,
          employmentStatus: emp.employmentStatus,
          initials: emp.initials,
          roleInTeam: m.roleInTeam,
          joinedAt: m.joinedAt,
        };
      })
      .filter(Boolean),
  };
}

// ---------------------------------------------------------------------------
// Team listing & detail
// ---------------------------------------------------------------------------
export async function listTeams(params: ListTeamsQuery): Promise<{ items: any[]; pagination: any }> {
  const { page, limit, skip } = parsePaginationQuery(params);
  const { escaped } = parseTeamSearch(params);

  const filter: Record<string, unknown> = { isDeleted: false };
  if (params.status === 'Active') filter.isActive = true;
  else if (params.status === 'Inactive') filter.isActive = false;

  if (params.parentTeamId) {
    const pid = toObjectId(params.parentTeamId);
    if (pid) filter.parentTeamId = pid;
  }

  if (escaped) {
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { code: regex }, { department: regex }];
  }

  const sortField = params.sortBy || 'name';
  const sortOrder = params.sortOrder === 'desc' ? -1 : 1;
  const mongoSort: Record<string, 1 | -1> = { [sortField]: sortOrder };

  const [teams, totalCount] = await Promise.all([
    TeamModel.find(filter).sort(mongoSort).skip(skip).limit(limit).lean<TeamLean[]>().exec(),
    TeamModel.countDocuments(filter).exec(),
  ]);

  const items = await Promise.all(teams.map(hydrateTeam));
  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalCount),
  };
}

export async function getTeamById(teamId: string): Promise<any> {
  if (!Types.ObjectId.isValid(teamId)) throw new ValidationError('Invalid team identifier.');
  const team = await TeamModel.findOne({ _id: new Types.ObjectId(teamId), isDeleted: false })
    .lean<TeamLean | null>()
    .exec();
  if (!team) throw new NotFoundError('Team not found.');
  return hydrateTeam(team);
}

// ---------------------------------------------------------------------------
// Team hierarchy (tree)
// ---------------------------------------------------------------------------
export async function getTeamHierarchy(): Promise<any[]> {
  const teams = await TeamModel.find({ isDeleted: false })
    .sort({ name: 1 })
    .lean<TeamLean[]>()
    .exec();

  const memberships = await TeamMembershipModel.find({
    teamId: { $in: teams.map((t) => t._id) },
  })
    .select('teamId employeeId')
    .lean<MembershipLean[]>()
    .exec();

  const memberCountByTeam = new Map<string, Set<string>>();
  for (const m of memberships) {
    const key = m.teamId.toHexString();
    if (!memberCountByTeam.has(key)) memberCountByTeam.set(key, new Set());
    memberCountByTeam.get(key)!.add(m.employeeId.toHexString());
  }

  const teamMap = new Map<string, any>();
  for (const t of teams) {
    teamMap.set(t._id.toHexString(), {
      id: t._id.toHexString(),
      name: t.name,
      code: t.code,
      parentTeamId: t.parentTeamId ? t.parentTeamId.toHexString() : null,
      isActive: t.isActive,
      memberCount: memberCountByTeam.get(t._id.toHexString())?.size ?? 0,
      children: [] as any[],
    });
  }

  const roots: any[] = [];
  for (const node of teamMap.values()) {
    if (node.parentTeamId && teamMap.has(node.parentTeamId)) {
      teamMap.get(node.parentTeamId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

// ---------------------------------------------------------------------------
// KPIs
// ---------------------------------------------------------------------------
export async function getTeamSummary(): Promise<{
  totalTeams: number;
  activeMembers: number;
  parentTeams: number;
  subteams: number;
  onLeave: number;
}> {
  const teams = await TeamModel.find({ isDeleted: false }).lean<TeamLean[]>().exec();
  const teamIds = teams.map((t) => t._id);

  const parentSet = new Set<string>();
  const subteamCount = teams.filter((t) => t.parentTeamId).length;
  for (const t of teams) {
    if (t.parentTeamId) parentSet.add(t.parentTeamId.toHexString());
  }

  const memberships = await TeamMembershipModel.find({ teamId: { $in: teamIds } })
    .select('employeeId')
    .lean<MembershipLean[]>()
    .exec();
  const uniqueEmployeeIds = Array.from(new Set(memberships.map((m) => m.employeeId.toHexString())));

  let activeMembers = 0;
  let onLeave = 0;
  if (uniqueEmployeeIds.length > 0) {
    const employees = await EmployeeModel.find({
      _id: { $in: uniqueEmployeeIds.map((id) => new Types.ObjectId(id)) },
      isDeleted: false,
    })
      .select('employmentStatus')
      .lean<EmployeeLean[]>()
      .exec();
    for (const e of employees) {
      if (e.employmentStatus === 'Active' || e.employmentStatus === 'Probation') activeMembers += 1;
    }
    // On-leave employees are sourced from attendance where available; otherwise approximate via
    // employment status. We do not claim employees are on leave unless attendance says so.
    onLeave = 0;
  }

  return {
    totalTeams: teams.length,
    activeMembers,
    parentTeams: parentSet.size,
    subteams: subteamCount,
    onLeave,
  };
}

// ---------------------------------------------------------------------------
// Create / Update / Archive
// ---------------------------------------------------------------------------
export async function createTeam(body: CreateTeamBody, actor: AuthActorContext): Promise<any> {
  const name = body.name.trim();
  const code = body.code ? sanitizeTeamCode(body.code) : await generateTeamCode(name);

  // Unique code check
  if (await TeamModel.exists({ code: code.toLowerCase(), isDeleted: false })) {
    throw new ConflictError(`Team code "${code}" is already in use.`);
  }

  // Parent validation + cycle detection
  let parentTeamId: Types.ObjectId | null = null;
  if (body.parentTeamId) {
    parentTeamId = toObjectId(body.parentTeamId);
    if (!parentTeamId) throw new ValidationError('Invalid parent team.');
    const parent = await TeamModel.findOne({ _id: parentTeamId, isDeleted: false }).lean().exec();
    if (!parent) throw new NotFoundError('Parent team not found.');
  }

  // Validate team lead
  let leadEmployeeId: Types.ObjectId | null = null;
  if (body.leadEmployeeId) {
    leadEmployeeId = toObjectId(body.leadEmployeeId);
    if (!leadEmployeeId) throw new ValidationError('Invalid team lead employee.');
    const lead = await EmployeeModel.findOne({ _id: leadEmployeeId, isDeleted: false }).lean().exec();
    if (!lead) throw new NotFoundError('Team lead employee not found.');
  }

  // Validate members
  const memberIds = (body.memberEmployeeIds || [])
    .map((id) => toObjectId(id))
    .filter((id): id is Types.ObjectId => Boolean(id));
  if (memberIds.length > 0) {
    const validCount = await EmployeeModel.countDocuments({
      _id: { $in: memberIds },
      isDeleted: false,
    }).exec();
    if (validCount !== memberIds.length) {
      throw new NotFoundError('One or more selected employees do not exist.');
    }
  }
  if (leadEmployeeId && !memberIds.some((id) => id.equals(leadEmployeeId!))) {
    memberIds.push(leadEmployeeId);
  }

  const created = await withDatabaseTransaction(
    async (session) => {
      const team = await TeamModel.create(
        [
          {
            code: code.toLowerCase(),
            name,
            department: body.department.trim(),
            parentTeamId,
            leadEmployeeId,
            description: body.description?.trim(),
            workdayTemplateId: toObjectId(body.workdayTemplateId),
            holidayCalendarId: toObjectId(body.holidayCalendarId),
            defaultDashboardId: body.defaultDashboardId || null,
            smartViewIds: body.smartViewIds || [],
            createdBy: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
            isActive: body.isActive ?? true,
            version: 1,
          },
        ],
        { session }
      );
      const teamDoc = team[0];

      if (memberIds.length > 0) {
        const membershipDocs = memberIds.map((employeeId) => ({
          teamId: teamDoc._id,
          employeeId,
          roleInTeam: leadEmployeeId && employeeId.equals(leadEmployeeId) ? 'Lead' : 'Member',
        }));
        await TeamMembershipModel.insertMany(membershipDocs, { session });
      }

      await recordAuditEvent(
        {
          actorUserId: actor.userId,
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          primaryRole: actor.role,
          requestId: actor.requestId || randomUUID(),
          module: 'teams',
          action: 'BUSINESS_RECORD_CREATED',
          targetResource: 'teams',
          targetId: teamDoc._id.toHexString(),
          outcome: 'SUCCESS',
          metadata: { teamCode: code, teamName: name, memberCount: memberIds.length },
        },
        session
      );

      await createOutboxEvent(
        {
          eventType: 'team.created',
          aggregateType: 'team',
          aggregateId: teamDoc._id.toHexString(),
          payload: { teamCode: code, teamName: name },
        },
        session
      );

      return teamDoc;
    },
    { requestId: actor.requestId }
  );

  return getTeamById(created._id.toHexString());
}

export async function updateTeam(
  teamId: string,
  body: UpdateTeamBody,
  actor: AuthActorContext
): Promise<any> {
  if (!Types.ObjectId.isValid(teamId)) throw new ValidationError('Invalid team identifier.');
  const oid = new Types.ObjectId(teamId);

  const existing = await TeamModel.findOne({ _id: oid, isDeleted: false }).lean<TeamLean | null>().exec();
  if (!existing) throw new NotFoundError('Team not found.');

  // Parent reparenting cycle detection
  let parentTeamId: Types.ObjectId | null | undefined = undefined;
  if (body.parentTeamId !== undefined) {
    parentTeamId = toObjectId(body.parentTeamId) ?? null;
    if (parentTeamId) {
      const parent = await TeamModel.findOne({ _id: parentTeamId, isDeleted: false }).lean().exec();
      if (!parent) throw new NotFoundError('Parent team not found.');
      if (await wouldCreateCycle(oid, parentTeamId)) {
        throw new ConflictError('Cannot reparent team: this would create a hierarchy cycle.');
      }
    }
  }

  let leadEmployeeId: Types.ObjectId | null | undefined = undefined;
  if (body.leadEmployeeId !== undefined) {
    leadEmployeeId = toObjectId(body.leadEmployeeId) ?? null;
    if (leadEmployeeId) {
      const lead = await EmployeeModel.findOne({ _id: leadEmployeeId, isDeleted: false }).lean().exec();
      if (!lead) throw new NotFoundError('Team lead employee not found.');
    }
  }

  const update: Record<string, unknown> = {};
  if (body.name !== undefined) update.name = body.name.trim();
  if (body.department !== undefined) update.department = body.department.trim();
  if (parentTeamId !== undefined) update.parentTeamId = parentTeamId;
  if (leadEmployeeId !== undefined) update.leadEmployeeId = leadEmployeeId;
  if (body.description !== undefined) update.description = body.description.trim();
  if (body.workdayTemplateId !== undefined) update.workdayTemplateId = toObjectId(body.workdayTemplateId);
  if (body.holidayCalendarId !== undefined) update.holidayCalendarId = toObjectId(body.holidayCalendarId);
  if (body.defaultDashboardId !== undefined) update.defaultDashboardId = body.defaultDashboardId || null;
  if (body.smartViewIds !== undefined) update.smartViewIds = body.smartViewIds;
  if (body.isActive !== undefined) update.isActive = body.isActive;
  update.$inc = { version: 1 };

  await withDatabaseTransaction(
    async (session) => {
      const updated = await TeamModel.findOneAndUpdate(
        { _id: oid, isDeleted: false },
        update,
        { new: true, runValidators: true, session }
      )
        .lean<TeamLean | null>()
        .exec();
      if (!updated) throw new NotFoundError('Team not found.');

      // If lead changed, ensure the lead is a member.
      if (leadEmployeeId && leadEmployeeId !== existing.leadEmployeeId) {
        await TeamMembershipModel.updateOne(
          { teamId: oid, employeeId: leadEmployeeId },
          { $setOnInsert: { teamId: oid, employeeId: leadEmployeeId, roleInTeam: 'Lead' } },
          { upsert: true, session }
        ).exec();
      }

      await recordAuditEvent(
        {
          actorUserId: actor.userId,
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          primaryRole: actor.role,
          requestId: actor.requestId || randomUUID(),
          module: 'teams',
          action: 'BUSINESS_RECORD_UPDATED',
          targetResource: 'teams',
          targetId: oid.toHexString(),
          outcome: 'SUCCESS',
          metadata: { updatedFields: Object.keys(update).filter((k) => k !== '$inc') },
        },
        session
      );

      await createOutboxEvent(
        {
          eventType: 'team.updated',
          aggregateType: 'team',
          aggregateId: oid.toHexString(),
          payload: { updatedFields: Object.keys(update).filter((k) => k !== '$inc') },
        },
        session
      );
    },
    { requestId: actor.requestId }
  );

  return getTeamById(teamId);
}

export async function archiveTeam(teamId: string, actor: AuthActorContext): Promise<any> {
  if (!Types.ObjectId.isValid(teamId)) throw new ValidationError('Invalid team identifier.');
  const oid = new Types.ObjectId(teamId);

  const team = await TeamModel.findOne({ _id: oid, isDeleted: false }).lean<TeamLean | null>().exec();
  if (!team) throw new NotFoundError('Team not found.');

  const childCount = await TeamModel.countDocuments({ parentTeamId: oid, isDeleted: false }).exec();
  if (childCount > 0) {
    throw new InvalidStateTransitionError(
      'Cannot archive a team that has subteams. Reassign or archive subteams first.'
    );
  }
  const memberCount = await TeamMembershipModel.countDocuments({ teamId: oid }).exec();
  if (memberCount > 0) {
    throw new InvalidStateTransitionError(
      'Cannot archive a team that still has members. Transfer or remove them first.'
    );
  }

  await withDatabaseTransaction(
    async (session) => {
      await TeamModel.findOneAndUpdate(
        { _id: oid },
        { $set: { isDeleted: true, isActive: false, deletedAt: new Date() } },
        { session }
      ).exec();

      await recordAuditEvent(
        {
          actorUserId: actor.userId,
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          primaryRole: actor.role,
          requestId: actor.requestId || randomUUID(),
          module: 'teams',
          action: 'BUSINESS_RECORD_DELETED',
          targetResource: 'teams',
          targetId: oid.toHexString(),
          outcome: 'SUCCESS',
          metadata: { teamCode: team.code, teamName: team.name },
        },
        session
      );
    },
    { requestId: actor.requestId }
  );

  return { success: true, teamId };
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------
export async function getTeamMembers(teamId: string): Promise<any[]> {
  if (!Types.ObjectId.isValid(teamId)) throw new ValidationError('Invalid team identifier.');
  const oid = new Types.ObjectId(teamId);

  const memberships = await TeamMembershipModel.find({ teamId: oid })
    .sort({ joinedAt: 1 })
    .lean<MembershipLean[]>()
    .exec();

  if (memberships.length === 0) return [];

  const employeeIds = memberships.map((m) => m.employeeId);
  const employees = await EmployeeModel.find({ _id: { $in: employeeIds }, isDeleted: false })
    .lean<EmployeeLean[]>()
    .exec();
  const empMap = new Map(employees.map((e) => [e._id.toHexString(), e]));

  const managerIds = Array.from(
    new Set(employees.map((e) => e.reportingManagerId?.toHexString()).filter(Boolean) as string[])
  );
  const managers = managerIds.length
    ? await EmployeeModel.find({ _id: { $in: managerIds }, isDeleted: false })
        .select('fullName employeeCode')
        .lean()
        .exec()
    : [];
  const managerMap = new Map(managers.map((m: any) => [m._id.toHexString(), m]));

  return memberships.map((m) => {
    const emp = empMap.get(m.employeeId.toHexString());
    if (!emp) return null;
    const manager = emp.reportingManagerId
      ? managerMap.get(emp.reportingManagerId.toHexString())
      : null;
    return {
      id: emp._id.toHexString(),
      employeeId: emp._id.toHexString(),
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      workEmail: emp.workEmail,
      workPhone: emp.workPhone,
      designation: emp.designation,
      department: emp.department,
      employmentStatus: emp.employmentStatus,
      initials: emp.initials,
      roleInTeam: m.roleInTeam,
      joinedAt: m.joinedAt,
      reportingManager: manager
        ? { id: (manager as any)._id.toString(), fullName: (manager as any).fullName }
        : null,
    };
  }).filter(Boolean);
}

export async function addTeamMembers(
  teamId: string,
  body: AddMembersBody,
  actor: AuthActorContext
): Promise<any> {
  if (!Types.ObjectId.isValid(teamId)) throw new ValidationError('Invalid team identifier.');
  const oid = new Types.ObjectId(teamId);

  const team = await TeamModel.findOne({ _id: oid, isDeleted: false }).lean().exec();
  if (!team) throw new NotFoundError('Team not found.');

  const employeeIds = body.employeeIds
    .map((id) => toObjectId(id))
    .filter((id): id is Types.ObjectId => Boolean(id));
  if (employeeIds.length === 0) throw new ValidationError('No valid employees selected.');

  const validCount = await EmployeeModel.countDocuments({
    _id: { $in: employeeIds },
    isDeleted: false,
  }).exec();
  if (validCount !== employeeIds.length) {
    throw new NotFoundError('One or more selected employees do not exist.');
  }

  const added = await withDatabaseTransaction(
    async (session) => {
      const existing = await TeamMembershipModel.find({ teamId: oid, employeeId: { $in: employeeIds } })
        .select('employeeId')
        .lean()
        .exec();
      const existingIds = new Set(existing.map((e: any) => e.employeeId.toHexString()));
      const toAdd = employeeIds.filter((id) => !existingIds.has(id.toHexString()));

      if (toAdd.length > 0) {
        const docs = toAdd.map((employeeId) => ({ teamId: oid, employeeId, roleInTeam: 'Member' as const }));
        await TeamMembershipModel.insertMany(docs, { session });
      }

      await recordAuditEvent(
        {
          actorUserId: actor.userId,
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          primaryRole: actor.role,
          requestId: actor.requestId || randomUUID(),
          module: 'teams',
          action: 'BUSINESS_RECORD_UPDATED',
          targetResource: 'teams',
          targetId: oid.toHexString(),
          outcome: 'SUCCESS',
          metadata: { action: 'members_added', addedCount: toAdd.length, idempotentSkipped: existingIds.size },
        },
        session
      );

      return toAdd.length;
    },
    { requestId: actor.requestId }
  );

  return { success: true, added, teamId };
}

export async function removeTeamMember(
  teamId: string,
  employeeId: string,
  actor: AuthActorContext
): Promise<any> {
  if (!Types.ObjectId.isValid(teamId) || !Types.ObjectId.isValid(employeeId)) {
    throw new ValidationError('Invalid team or employee identifier.');
  }
  const teamOid = new Types.ObjectId(teamId);
  const empOid = new Types.ObjectId(employeeId);

  const team = await TeamModel.findOne({ _id: teamOid, isDeleted: false }).lean().exec();
  if (!team) throw new NotFoundError('Team not found.');

  // Prevent removing the team lead without reassigning first.
  if (team.leadEmployeeId && team.leadEmployeeId.equals(empOid)) {
    throw new InvalidStateTransitionError(
      'Cannot remove the team lead. Assign a new team lead before removing this member.'
    );
  }

  await withDatabaseTransaction(
    async (session) => {
      const result = await TeamMembershipModel.deleteOne({ teamId: teamOid, employeeId: empOid }, { session }).exec();
      if (result.deletedCount === 0) {
        throw new NotFoundError('Employee is not a member of this team.');
      }

      await recordAuditEvent(
        {
          actorUserId: actor.userId,
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          primaryRole: actor.role,
          requestId: actor.requestId || randomUUID(),
          module: 'teams',
          action: 'BUSINESS_RECORD_UPDATED',
          targetResource: 'teams',
          targetId: teamOid.toHexString(),
          outcome: 'SUCCESS',
          metadata: { action: 'member_removed', employeeId: employeeId },
        },
        session
      );
    },
    { requestId: actor.requestId }
  );

  return { success: true, teamId, employeeId };
}

export async function transferTeamMember(
  body: TransferMemberBody,
  actor: AuthActorContext
): Promise<any> {
  const fromOid = toObjectId(body.fromTeamId);
  const toOid = toObjectId(body.toTeamId);
  const empOid = toObjectId(body.employeeId);
  if (!fromOid || !toOid || !empOid) throw new ValidationError('Invalid identifiers provided.');
  if (fromOid.equals(toOid)) throw new ValidationError('Source and destination teams are the same.');

  const [fromTeam, toTeam] = await Promise.all([
    TeamModel.findOne({ _id: fromOid, isDeleted: false }).lean().exec(),
    TeamModel.findOne({ _id: toOid, isDeleted: false }).lean().exec(),
  ]);
  if (!fromTeam) throw new NotFoundError('Source team not found.');
  if (!toTeam) throw new NotFoundError('Destination team not found.');

  const employee = await EmployeeModel.findOne({ _id: empOid, isDeleted: false }).lean().exec();
  if (!employee) throw new NotFoundError('Employee not found.');

  await withDatabaseTransaction(
    async (session) => {
      const removed = await TeamMembershipModel.deleteOne(
        { teamId: fromOid, employeeId: empOid },
        { session }
      ).exec();
      if (removed.deletedCount === 0) {
        throw new NotFoundError('Employee is not a member of the source team.');
      }

      await TeamMembershipModel.updateOne(
        { teamId: toOid, employeeId: empOid },
        { $setOnInsert: { teamId: toOid, employeeId: empOid, roleInTeam: 'Member' } },
        { upsert: true, session }
      ).exec();

      await recordAuditEvent(
        {
          actorUserId: actor.userId,
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          primaryRole: actor.role,
          requestId: actor.requestId || randomUUID(),
          module: 'teams',
          action: 'BUSINESS_RECORD_UPDATED',
          targetResource: 'teams',
          targetId: toOid.toHexString(),
          outcome: 'SUCCESS',
          metadata: {
            action: 'member_transferred',
            employeeId: body.employeeId,
            fromTeamId: body.fromTeamId,
            toTeamId: body.toTeamId,
          },
        },
        session
      );
    },
    { requestId: actor.requestId }
  );

  return { success: true, employeeId: body.employeeId, fromTeamId: body.fromTeamId, toTeamId: body.toTeamId };
}

export async function setTeamLead(
  teamId: string,
  body: SetTeamLeadBody,
  actor: AuthActorContext
): Promise<any> {
  if (!Types.ObjectId.isValid(teamId)) throw new ValidationError('Invalid team identifier.');
  const teamOid = new Types.ObjectId(teamId);
  const empOid = toObjectId(body.employeeId);
  if (!empOid) throw new ValidationError('Invalid employee identifier.');

  const team = await TeamModel.findOne({ _id: teamOid, isDeleted: false }).lean().exec();
  if (!team) throw new NotFoundError('Team not found.');
  const employee = await EmployeeModel.findOne({ _id: empOid, isDeleted: false }).lean().exec();
  if (!employee) throw new NotFoundError('Employee not found.');

  await withDatabaseTransaction(
    async (session) => {
      // Downgrade previous lead's membership role if any
      if (team.leadEmployeeId) {
        await TeamMembershipModel.updateOne(
          { teamId: teamOid, employeeId: team.leadEmployeeId },
          { $set: { roleInTeam: 'Member' } },
          { session }
        ).exec();
      }

      await TeamModel.findOneAndUpdate(
        { _id: teamOid },
        { $set: { leadEmployeeId: empOid }, $inc: { version: 1 } },
        { session }
      ).exec();

      await TeamMembershipModel.updateOne(
        { teamId: teamOid, employeeId: empOid },
        { $set: { roleInTeam: 'Lead' }, $setOnInsert: { teamId: teamOid, employeeId: empOid } },
        { upsert: true, session }
      ).exec();

      await recordAuditEvent(
        {
          actorUserId: actor.userId,
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          primaryRole: actor.role,
          requestId: actor.requestId || randomUUID(),
          module: 'teams',
          action: 'BUSINESS_RECORD_UPDATED',
          targetResource: 'teams',
          targetId: teamOid.toHexString(),
          outcome: 'SUCCESS',
          metadata: { action: 'team_lead_changed', newLeadEmployeeId: body.employeeId },
        },
        session
      );
    },
    { requestId: actor.requestId }
  );

  return getTeamById(teamId);
}

// ---------------------------------------------------------------------------
// Reporting Hierarchy
// ---------------------------------------------------------------------------
export async function getReportingHierarchy(filters?: {
  teamId?: string;
  search?: string;
}): Promise<any[]> {
  const employeeFilter: Record<string, unknown> = { isDeleted: false };
  if (filters?.teamId) {
    const teamOid = toObjectId(filters.teamId);
    if (teamOid) {
      const memberships = await TeamMembershipModel.find({ teamId: teamOid })
        .select('employeeId')
        .lean()
        .exec();
      const empIds = memberships.map((m: any) => m.employeeId);
      if (empIds.length === 0) return [];
      employeeFilter._id = { $in: empIds };
    }
  }
  if (filters?.search) {
    const regex = new RegExp(filters.search, 'i');
    employeeFilter.$or = [{ fullName: regex }, { employeeCode: regex }, { workEmail: regex }];
  }

  const employees = await EmployeeModel.find(employeeFilter)
    .sort({ fullName: 1 })
    .lean<EmployeeLean[]>()
    .exec();

  const empMap = new Map(employees.map((e) => [e._id.toHexString(), e]));

  // Build tree from reportingManagerId
  const nodeMap = new Map<string, any>();
  for (const e of employees) {
    nodeMap.set(e._id.toHexString(), {
      id: e._id.toHexString(),
      employeeCode: e.employeeCode,
      fullName: e.fullName,
      workEmail: e.workEmail,
      workPhone: e.workPhone,
      designation: e.designation,
      department: e.department,
      employmentStatus: e.employmentStatus,
      initials: e.initials,
      reportingManagerId: e.reportingManagerId ? e.reportingManagerId.toHexString() : null,
      directReports: [] as any[],
    });
  }

  const roots: any[] = [];
  for (const node of nodeMap.values()) {
    if (node.reportingManagerId && nodeMap.has(node.reportingManagerId)) {
      nodeMap.get(node.reportingManagerId)!.directReports.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

async function wouldCreateReportingCycle(
  employeeId: Types.ObjectId,
  newManagerId: Types.ObjectId
): Promise<boolean> {
  if (employeeId.equals(newManagerId)) return true;
  let currentManagerId: Types.ObjectId | null = newManagerId;
  const visited = new Set<string>();
  while (currentManagerId) {
    if (visited.has(currentManagerId.toHexString())) return true;
    visited.add(currentManagerId.toHexString());
    if (currentManagerId.equals(employeeId)) return true;
    const emp = await EmployeeModel.findOne({ _id: currentManagerId, isDeleted: false })
      .select('reportingManagerId')
      .lean<EmployeeLean | null>()
      .exec();
    if (!emp) return false;
    currentManagerId = emp.reportingManagerId ?? null;
  }
  return false;
}

export async function setReportingManager(
  employeeId: string,
  body: SetReportingManagerBody,
  actor: AuthActorContext
): Promise<any> {
  if (!Types.ObjectId.isValid(employeeId)) throw new ValidationError('Invalid employee identifier.');
  const empOid = new Types.ObjectId(employeeId);
  const managerOid = toObjectId(body.reportingManagerId);

  const employee = await EmployeeModel.findOne({ _id: empOid, isDeleted: false })
    .lean<EmployeeLean | null>()
    .exec();
  if (!employee) throw new NotFoundError('Employee not found.');

  if (managerOid) {
    const manager = await EmployeeModel.findOne({ _id: managerOid, isDeleted: false })
      .lean()
      .exec();
    if (!manager) throw new NotFoundError('Reporting manager employee not found.');
    if (await wouldCreateReportingCycle(empOid, managerOid)) {
      throw new ConflictError('Cannot set reporting manager: this would create a reporting cycle.');
    }
  }

  await withDatabaseTransaction(
    async (session) => {
      await EmployeeModel.findOneAndUpdate(
        { _id: empOid },
        { $set: { reportingManagerId: managerOid } },
        { session }
      ).exec();

      await recordAuditEvent(
        {
          actorUserId: actor.userId,
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          primaryRole: actor.role,
          requestId: actor.requestId || randomUUID(),
          module: 'teams',
          action: 'BUSINESS_RECORD_UPDATED',
          targetResource: 'employees',
          targetId: empOid.toHexString(),
          outcome: 'SUCCESS',
          metadata: {
            action: 'reporting_manager_changed',
            newReportingManagerId: body.reportingManagerId || null,
          },
        },
        session
      );
    },
    { requestId: actor.requestId }
  );

  return {
    success: true,
    employeeId,
    reportingManagerId: body.reportingManagerId || null,
  };
}

// ---------------------------------------------------------------------------
// Workday Templates
// ---------------------------------------------------------------------------
export async function listWorkdayTemplates(): Promise<IWorkdayTemplate[]> {
  return WorkdayTemplateModel.find({ isDeleted: false }).sort({ name: 1 }).lean().exec();
}

export async function createWorkdayTemplate(body: CreateWorkdayTemplateBody): Promise<IWorkdayTemplate> {
  const name = body.name.trim();
  if (await WorkdayTemplateModel.exists({ name, isDeleted: false })) {
    throw new ConflictError('A workday template with this name already exists.');
  }
  const workingDays = Array.from(new Set(body.workingDays));
  const weeklyOffDays = body.weeklyOffDays
    ? Array.from(new Set(body.weeklyOffDays))
    : [0, 1, 2, 3, 4, 5, 6].filter((d) => !workingDays.includes(d));

  return WorkdayTemplateModel.create({
    name,
    timezone: body.timezone || 'Asia/Kolkata',
    workingDays,
    weeklyOffDays,
    workdayStart: body.workdayStart,
    workdayEnd: body.workdayEnd,
    breakDurationMinutes: body.breakDurationMinutes ?? 60,
    description: body.description?.trim(),
  });
}

export async function updateWorkdayTemplate(
  id: string,
  body: UpdateWorkdayTemplateBody
): Promise<IWorkdayTemplate> {
  if (!Types.ObjectId.isValid(id)) throw new ValidationError('Invalid template identifier.');
  const update: Record<string, unknown> = {};
  if (body.name !== undefined) update.name = body.name.trim();
  if (body.timezone !== undefined) update.timezone = body.timezone;
  if (body.workingDays !== undefined) update.workingDays = Array.from(new Set(body.workingDays));
  if (body.weeklyOffDays !== undefined) update.weeklyOffDays = Array.from(new Set(body.weeklyOffDays));
  if (body.workdayStart !== undefined) update.workdayStart = body.workdayStart;
  if (body.workdayEnd !== undefined) update.workdayEnd = body.workdayEnd;
  if (body.breakDurationMinutes !== undefined) update.breakDurationMinutes = body.breakDurationMinutes;
  if (body.description !== undefined) update.description = body.description.trim();

  const updated = await WorkdayTemplateModel.findOneAndUpdate(
    { _id: new Types.ObjectId(id), isDeleted: false },
    { $set: update },
    { new: true, runValidators: true }
  )
    .lean<IWorkdayTemplate | null>()
    .exec();
  if (!updated) throw new NotFoundError('Workday template not found.');
  return updated;
}

// ---------------------------------------------------------------------------
// Holiday Calendars
// ---------------------------------------------------------------------------
export async function listHolidayCalendars(): Promise<any[]> {
  const calendars = await HolidayCalendarModel.find({ isDeleted: false })
    .sort({ year: -1, name: 1 })
    .populate('holidayIds', 'date name isMandatory')
    .lean<IHolidayCalendar[]>()
    .exec();
  return calendars;
}

export async function createHolidayCalendar(body: CreateHolidayCalendarBody): Promise<IHolidayCalendar> {
  const name = body.name.trim();
  if (
    await HolidayCalendarModel.exists({ name, year: body.year, isDeleted: false })
  ) {
    throw new ConflictError('A holiday calendar with this name and year already exists.');
  }
  return HolidayCalendarModel.create({
    name,
    year: body.year,
    holidayIds: body.holidayIds?.map((id) => new Types.ObjectId(id)) || [],
    description: body.description?.trim(),
  });
}

export async function updateHolidayCalendar(
  id: string,
  body: UpdateHolidayCalendarBody
): Promise<IHolidayCalendar> {
  if (!Types.ObjectId.isValid(id)) throw new ValidationError('Invalid calendar identifier.');
  const update: Record<string, unknown> = {};
  if (body.name !== undefined) update.name = body.name.trim();
  if (body.year !== undefined) update.year = body.year;
  if (body.holidayIds !== undefined)
    update.holidayIds = body.holidayIds.map((hid) => new Types.ObjectId(hid));
  if (body.description !== undefined) update.description = body.description.trim();

  const updated = await HolidayCalendarModel.findOneAndUpdate(
    { _id: new Types.ObjectId(id), isDeleted: false },
    { $set: update },
    { new: true, runValidators: true }
  )
    .lean<IHolidayCalendar | null>()
    .exec();
  if (!updated) throw new NotFoundError('Holiday calendar not found.');
  return updated;
}

export { DAY_NAMES };

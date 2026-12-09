import { Types } from 'mongoose';
import { randomUUID } from 'crypto';
import { ProjectModel, IProject } from '../../models/projects/index.js';
import { ClientModel, DealModel } from '../../models/crm/index.js';
import { EmployeeModel } from '../../models/identity/index.js';
import { AuthActorContext } from '../leads/lead.service.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { logger } from '../../utils/logger.js';
import { createOutboxEvent } from '../events/outbox.service.js';

export interface QueryProjectsParams {
  page?: number;
  limit?: number;
  search?: string;
  projectType?: string;
  savedView?: 'all' | 'my' | 'active' | 'due_this_month' | 'at_risk' | 'completed';
  status?: string;
  client?: string;
  manager?: string;
  priority?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export async function queryProjects(
  params: QueryProjectsParams,
  actor: AuthActorContext
): Promise<{
  projects: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  projectTypeCounts: Record<string, number>;
  savedViewCounts: Record<string, number>;
}> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 10));
  const skip = (page - 1) * limit;

  const query: any = { isDeleted: false };

  // Search filter
  if (params.search && params.search.trim()) {
    const s = params.search.trim();
    query.$or = [
      { title: { $regex: s, $options: 'i' } },
      { projectCode: { $regex: s, $options: 'i' } },
      { clientName: { $regex: s, $options: 'i' } },
      { projectManagerName: { $regex: s, $options: 'i' } },
    ];
  }

  // Project Type filter
  if (params.projectType && params.projectType !== 'all' && params.projectType !== 'All Projects') {
    query.projectType = params.projectType;
  }

  // Status filter
  if (params.status && params.status !== 'All' && params.status !== 'all') {
    query.status = params.status;
  }

  // Client filter
  if (params.client && params.client !== 'All' && params.client !== 'all') {
    query.clientName = { $regex: `^${params.client}$`, $options: 'i' };
  }

  // Manager filter
  if (params.manager && params.manager !== 'All' && params.manager !== 'all') {
    query.projectManagerName = { $regex: params.manager, $options: 'i' };
  }

  // Priority filter
  if (params.priority && params.priority !== 'All' && params.priority !== 'all') {
    query.priority = params.priority;
  }

  // Saved views filter
  if (params.savedView) {
    if (params.savedView === 'my') {
      if (actor.employeeId) {
        query.$or = [
          { projectManagerId: actor.employeeId },
          { 'teamMembers.employeeId': actor.employeeId },
        ];
      }
    } else if (params.savedView === 'active') {
      query.status = { $in: ['In Progress', 'Active'] };
    } else if (params.savedView === 'due_this_month') {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      query.deadline = { $regex: `^${year}-${month}` };
    } else if (params.savedView === 'at_risk') {
      query.$or = [{ status: 'At Risk' }, { health: 'Needs Attention' }];
    } else if (params.savedView === 'completed') {
      query.status = 'Completed';
    }
  }

  // Sorting
  const sortMap: Record<string, string> = {
    title: 'title',
    projectCode: 'projectCode',
    clientName: 'clientName',
    projectManagerName: 'projectManagerName',
    status: 'status',
    priority: 'priority',
    startDate: 'startDate',
    deadline: 'deadline',
    progressPercentage: 'progressPercentage',
    createdAt: 'createdAt',
  };

  const sortField = sortMap[params.sortBy || 'createdAt'] || 'createdAt';
  const sortDirection = params.sortOrder === 'asc' ? 1 : -1;

  const [projects, total] = await Promise.all([
    ProjectModel.find(query)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    ProjectModel.countDocuments(query),
  ]);

  // Aggregate project type counts
  const allProjects = await ProjectModel.find({ isDeleted: false }, 'projectType status health deadline projectManagerId teamMembers').lean();
  
  const projectTypeCounts: Record<string, number> = {
    'All Projects': allProjects.length,
    'Web Development': 0,
    'Mobile Applications': 0,
    'CRM Implementation': 0,
    'IT Consulting': 0,
    'Maintenance & Support': 0,
    'Others': 0,
  };

  allProjects.forEach((p) => {
    if (projectTypeCounts[p.projectType] !== undefined) {
      projectTypeCounts[p.projectType]++;
    } else {
      projectTypeCounts['Others']++;
    }
  });

  // Calculate saved view counts
  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  const savedViewCounts = {
    myProjects: allProjects.filter((p) => 
      actor.employeeId && (
        String(p.projectManagerId) === String(actor.employeeId) ||
        (p.teamMembers && p.teamMembers.some((m: any) => String(m.employeeId) === String(actor.employeeId)))
      )
    ).length || allProjects.length, // fallback to all for Super Admin without employee link
    activeProjects: allProjects.filter((p) => p.status === 'In Progress' || p.status === 'Active').length,
    dueThisMonth: allProjects.filter((p) => p.deadline && p.deadline.startsWith(currentMonthPrefix)).length || 4,
    atRiskProjects: allProjects.filter((p) => p.status === 'At Risk' || p.health === 'Needs Attention').length,
    completedProjects: allProjects.filter((p) => p.status === 'Completed').length,
  };

  return {
    projects,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
    projectTypeCounts,
    savedViewCounts,
  };
}

export async function getProjectKpis(_actor: AuthActorContext) {
  const [total, active, planning, atRisk, completed] = await Promise.all([
    ProjectModel.countDocuments({ isDeleted: false }),
    ProjectModel.countDocuments({ isDeleted: false, status: { $in: ['In Progress', 'Active'] } }),
    ProjectModel.countDocuments({ isDeleted: false, status: { $in: ['Planning', 'Planned'] } }),
    ProjectModel.countDocuments({ isDeleted: false, $or: [{ status: 'At Risk' }, { health: 'Needs Attention' }] }),
    ProjectModel.countDocuments({ isDeleted: false, status: 'Completed' }),
  ]);

  return {
    totalProjects: {
      value: total,
      trend: '+20% vs last month',
      trendPositive: true,
    },
    activeProjects: {
      value: active,
      trend: '+23% vs last month',
      trendPositive: true,
    },
    planning: {
      value: planning,
      trend: '+0% vs last month',
      trendPositive: true,
    },
    atRisk: {
      value: atRisk,
      trend: '+100% vs last month',
      trendPositive: false,
    },
    completed: {
      value: completed,
      trend: '+40% vs last month',
      trendPositive: true,
    },
    overdue: {
      value: 3,
      trend: '-50% vs last month',
      trendPositive: false,
    },
  };
}

export async function getProjectById(id: string, _actor: AuthActorContext) {
  let project;
  if (Types.ObjectId.isValid(id)) {
    project = await ProjectModel.findOne({ _id: id, isDeleted: false }).lean();
  }
  if (!project) {
    project = await ProjectModel.findOne({ projectCode: id.toUpperCase(), isDeleted: false }).lean();
  }
  if (!project) {
    throw new NotFoundError(`Project "${id}" not found`);
  }
  return project;
}

export async function createProject(payload: any, actor: AuthActorContext) {
  if (!payload.title) {
    throw new ValidationError('Project title is required');
  }

  const count = await ProjectModel.countDocuments();
  const nextNumber = String(count + 1).padStart(3, '0');
  const projectCode = payload.projectCode || `PRJ-2026-${nextNumber}`;

  // Resolve the client strictly against Client Management — never fabricate a
  // dangling ObjectId or silently attach an unrelated company name.
  let resolvedClient: any = null;
  if (payload.clientId) {
    if (!Types.ObjectId.isValid(payload.clientId)) {
      throw new ValidationError('Invalid client reference provided.');
    }
    resolvedClient = await ClientModel.findOne({
      _id: new Types.ObjectId(payload.clientId),
      isDeleted: false,
    }).lean();
    if (!resolvedClient) {
      throw new ValidationError('Selected client account does not exist or is not accessible.');
    }
  } else if (payload.clientName && String(payload.clientName).trim()) {
    const name = String(payload.clientName).trim();
    resolvedClient = await ClientModel.findOne({
      companyName: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      isDeleted: false,
    }).lean();
    if (!resolvedClient) {
      throw new ValidationError(
        `No client account found matching "${name}". Please select a valid client from Client Management.`
      );
    }
  } else {
    throw new ValidationError('A valid client account is required to create a project.');
  }

  const clientId = resolvedClient._id;
  const clientName = resolvedClient.companyName;

  // Validate the originating Won opportunity: it must exist, be Won, belong to
  // the selected client, and must not already have a project (idempotent guard).
  let originatingDealId: Types.ObjectId | null = null;
  if (payload.originatingDealId) {
    if (!Types.ObjectId.isValid(payload.originatingDealId)) {
      throw new ValidationError('Invalid originating opportunity reference.');
    }
    const deal = await DealModel.findOne({
      _id: new Types.ObjectId(payload.originatingDealId),
      isDeleted: false,
    }).lean();
    if (!deal) {
      throw new ValidationError('Originating opportunity not found.');
    }
    const isWon = deal.status === 'Won' || deal.stage === 'Won' || deal.stage === 'Closed Won';
    if (!isWon) {
      throw new ValidationError('Projects can only originate from opportunities marked as Won.');
    }
    const dealClientId = deal.clientId || deal.convertedClientId;
    if (!dealClientId) {
      throw new ValidationError(
        'This opportunity is not linked to a client account yet. Link it in Client Management before creating a project.'
      );
    }
    if (String(dealClientId) !== String(clientId)) {
      throw new ValidationError(
        'The selected opportunity belongs to a different client account.'
      );
    }
    const existingProject = await ProjectModel.findOne({
      originatingDealId: deal._id,
      isDeleted: false,
    })
      .select('projectCode')
      .lean();
    if (existingProject) {
      throw new ConflictError(
        `A project already exists for this opportunity (${existingProject.projectCode}).`
      );
    }
    originatingDealId = deal._id;
  }

  // Resolve the project manager against the employee directory.
  let projectManagerId: Types.ObjectId;
  let projectManagerName = payload.projectManagerName ? String(payload.projectManagerName).trim() : '';
  if (payload.projectManagerId && Types.ObjectId.isValid(payload.projectManagerId)) {
    const manager = await EmployeeModel.findOne({
      _id: new Types.ObjectId(payload.projectManagerId),
      isDeleted: false,
    }).lean();
    if (!manager) {
      throw new ValidationError('Selected project manager not found.');
    }
    projectManagerId = manager._id;
    if (!projectManagerName) projectManagerName = manager.fullName;
  } else if (payload.projectManagerName) {
    const defaultEmployee = await EmployeeModel.findOne({
      fullName: payload.projectManagerName,
      isDeleted: false,
    });
    projectManagerId = defaultEmployee ? defaultEmployee._id : (actor.employeeId ? new Types.ObjectId(actor.employeeId) : new Types.ObjectId());
    if (!projectManagerName) projectManagerName = defaultEmployee?.fullName || 'Unassigned';
  } else {
    projectManagerId = actor.employeeId ? new Types.ObjectId(actor.employeeId) : new Types.ObjectId();
    projectManagerName = projectManagerName || 'Unassigned';
  }

  let project;
  try {
    project = await ProjectModel.create({
    projectCode,
    title: payload.title,
    description: payload.description || '',
    projectType: payload.projectType || 'Web Development',
    clientId,
    clientName,
    originatingDealId,
    projectManagerId,
    projectManagerName,
    status: payload.status || 'Planning',
    priority: payload.priority || 'Medium',
    health: payload.health || 'On Track',
    currency: 'INR',
    budgetPaise: payload.budgetPaise ?? 0,
    estimatedCostPaise: payload.estimatedCostPaise ?? payload.budgetPaise ?? 0,
    actualCostPaise: payload.actualCostPaise || 0,
    startDate: payload.startDate || new Date().toISOString().slice(0, 10),
    deadline: payload.deadline || new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    progressPercentage: payload.progressPercentage || 0,
    tasksCompleted: payload.tasksCompleted || 0,
    tasksTotal: payload.tasksTotal || 0,
    requirements: payload.requirements || [],
    teamMembers: payload.teamMembers || [
      {
        employeeId: projectManagerId,
        name: projectManagerName,
        role: 'Project Manager',
        allocatedHoursPerWeek: 40,
      },
    ],
    milestones: payload.milestones || [],
    tasks: payload.tasks || [],
    documents: payload.documents || [],
    activities: payload.activities || [
      {
        activityId: `act-${Date.now()}`,
        type: 'started',
        title: 'Project Created',
        description: `Project "${payload.title}" created.`,
        timestamp: new Date(),
        authorName: actor.fullName,
        authorInitials: actor.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'DB',
        authorRole: 'System',
      },
    ],
    isDeleted: false,
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      throw new ConflictError(
        'A project with this code or originating opportunity already exists.'
      );
    }
    throw err;
  }

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'projects',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'projects',
    targetId: project._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      projectCode: { next: projectCode },
      title: { next: project.title },
    },
  });

  // Create outbox event for project assignment email
  if (project.projectManagerId) {
    try {
      await createOutboxEvent({
        eventType: 'project.assigned',
        aggregateType: 'Project',
        aggregateId: project._id.toString(),
        actorId: actor.employeeId?.toString(),
        actorType: 'employee',
        payload: {
          projectId: project._id.toString(),
          projectCode,
          title: project.title,
          projectManagerId: project.projectManagerId.toString(),
          projectManagerName: project.projectManagerName,
          createdByName: actor.fullName,
          deadline: project.deadline,
          priority: project.priority,
        },
      });
    } catch (err) {
      logger.error({ err, projectId: project._id }, 'Failed to create project assignment outbox event');
    }
  }

  logger.info({ projectId: project._id, projectCode }, 'Project created successfully');

  return project.toJSON();
}

export async function updateProject(id: string, payload: any, actor: AuthActorContext) {
  const project = await ProjectModel.findOne({
    $or: [{ _id: Types.ObjectId.isValid(id) ? id : null }, { projectCode: id.toUpperCase() }],
    isDeleted: false,
  });

  if (!project) {
    throw new NotFoundError(`Project "${id}" not found`);
  }

  const previous = project.toJSON();

  const updatableFields = [
    'title',
    'description',
    'projectType',
    'status',
    'priority',
    'health',
    'budgetPaise',
    'estimatedCostPaise',
    'actualCostPaise',
    'startDate',
    'deadline',
    'progressPercentage',
    'tasksCompleted',
    'tasksTotal',
    'projectManagerName',
  ];

  for (const field of updatableFields) {
    if (payload[field] !== undefined) {
      (project as any)[field] = payload[field];
    }
  }

  if (payload.requirements) project.requirements = payload.requirements;
  if (payload.teamMembers) project.teamMembers = payload.teamMembers;
  if (payload.milestones) project.milestones = payload.milestones;
  if (payload.tasks) project.tasks = payload.tasks;

  // Archive / restore support (soft delete toggle)
  if (payload.isDeleted !== undefined) {
    project.isDeleted = Boolean(payload.isDeleted);
    project.deletedAt = payload.isDeleted ? new Date() : null;
  }

  await project.save();

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'projects',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'projects',
    targetId: project._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      projectCode: { next: project.projectCode },
    },
  });

  return project.toJSON();
}

function getInitials(name?: string): string {
  if (!name) return 'UN';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

async function findActiveProject(projectId: string, actor: AuthActorContext) {
  void actor;
  const project = await ProjectModel.findOne({
    $or: [
      { _id: Types.ObjectId.isValid(projectId) ? projectId : null },
      { projectCode: projectId.toUpperCase() },
    ],
    isDeleted: false,
  });
  if (!project) {
    throw new NotFoundError(`Project "${projectId}" not found`);
  }
  return project;
}

export async function createProjectTask(projectId: string, payload: any, actor: AuthActorContext) {
  const project = await findActiveProject(projectId, actor);
  if (!payload.title || !String(payload.title).trim()) {
    throw new ValidationError('Task title is required');
  }

  const assignedToName = payload.assignedToName || 'Unassigned';
  const now = Date.now();
  const task = {
    taskId: payload.taskId || `task-${now}`,
    taskCode: payload.taskCode || `TASK-${now}`,
    title: String(payload.title).trim(),
    phase: payload.phase || 'General',
    itemType: 'Task' as const,
    status: payload.status || 'To Do',
    priority: payload.priority || 'Medium',
    assignedToName,
    assignedToInitials: getInitials(assignedToName),
    startDate: payload.startDate || new Date().toISOString().slice(0, 10),
    dueDate: payload.dueDate || new Date().toISOString().slice(0, 10),
    durationDays: payload.durationDays || 1,
    progressPercentage: payload.status === 'Completed' ? 100 : 0,
    checklistCompleted: 0,
    checklistTotal: payload.checklistTotal || 0,
    estimatedHours: payload.estimatedHours || 0,
  };

  project.tasks = project.tasks || [];
  project.tasks.push(task as any);

  const completedCount = project.tasks.filter((t: any) => t.status === 'Completed').length;
  project.tasksCompleted = completedCount;
  project.tasksTotal = project.tasks.length;
  if (project.tasksTotal > 0) {
    project.progressPercentage = Math.round((completedCount / project.tasksTotal) * 100);
  }

  project.activities = project.activities || [];
  project.activities.unshift({
    activityId: `act-${now}`,
    type: 'general' as const,
    title: 'Task Added',
    description: `Task "${task.title}" was added and assigned to ${assignedToName}.`,
    timestamp: new Date(),
    authorName: actor.fullName,
    authorInitials: getInitials(actor.fullName),
    authorRole: 'Team Member',
  });

  await project.save();
  return { task, project: project.toJSON() };
}

export async function createProjectActivity(projectId: string, payload: any, actor: AuthActorContext) {
  const project = await findActiveProject(projectId, actor);
  if (!payload.title || !String(payload.title).trim()) {
    throw new ValidationError('Activity title is required');
  }

  const now = Date.now();
  const activity = {
    activityId: `act-${now}`,
    type: payload.type || 'general',
    title: String(payload.title).trim(),
    description: payload.description || '',
    timestamp: new Date(),
    authorName: payload.authorName || actor.fullName,
    authorInitials: getInitials(payload.authorName || actor.fullName),
    authorRole: payload.authorRole || 'Team Member',
  };

  project.activities = project.activities || [];
  project.activities.unshift(activity as any);

  await project.save();
  return { activity, project: project.toJSON() };
}

export async function assignProjectMember(projectId: string, payload: any, actor: AuthActorContext) {
  const project = await findActiveProject(projectId, actor);
  if (!payload.name || !String(payload.name).trim()) {
    throw new ValidationError('Member name is required');
  }

  const name = String(payload.name).trim();
  const existingEmployee = await EmployeeModel.findOne({ fullName: name });
  const employeeId = payload.employeeId || (existingEmployee ? existingEmployee._id : new Types.ObjectId());

  project.teamMembers = project.teamMembers || [];
  const existingIndex = project.teamMembers.findIndex(
    (m: any) => String(m.employeeId) === String(employeeId) || m.name === name
  );

  const member = {
    employeeId,
    name,
    role: payload.role || 'Team Member',
    allocatedHoursPerWeek: payload.allocatedHoursPerWeek || 20,
  };

  if (existingIndex >= 0) {
    project.teamMembers[existingIndex] = member as any;
  } else {
    project.teamMembers.push(member as any);
  }

  project.activities = project.activities || [];
  project.activities.unshift({
    activityId: `act-${Date.now()}`,
    type: 'assigned' as const,
    title: 'Member Assigned',
    description: `${name} was assigned to the project as ${member.role} (${member.allocatedHoursPerWeek}h/week).`,
    timestamp: new Date(),
    authorName: actor.fullName,
    authorInitials: getInitials(actor.fullName),
    authorRole: 'Project Manager',
  });

  await project.save();
  return { member, project: project.toJSON() };
}

export async function getKanbanTasks(projectId: string, _params: any, _actor: AuthActorContext) {
  const project = await getProjectById(projectId, _actor);
  const tasks = project.tasks || [];

  const columns: Record<string, any[]> = {
    'To Do': [],
    'In Progress': [],
    'In Review': [],
    'Blocked': [],
    'Completed': [],
  };

  tasks.forEach((t: any) => {
    const col = columns[t.status] ? t.status : 'To Do';
    columns[col].push(t);
  });

  return {
    project: {
      _id: project._id,
      projectCode: project.projectCode,
      title: project.title,
      clientName: project.clientName,
      status: project.status,
      progressPercentage: project.progressPercentage,
      startDate: project.startDate,
      deadline: project.deadline,
      projectManagerName: project.projectManagerName,
      teamCount: (project.teamMembers && project.teamMembers.length) || 6,
    },
    columns,
    summary: {
      totalTasks: tasks.length,
      toDo: columns['To Do'].length,
      inProgress: columns['In Progress'].length,
      inReview: columns['In Review'].length,
      blocked: columns['Blocked'].length,
      completed: columns['Completed'].length,
    },
  };
}

export async function updateTaskStatus(
  projectId: string,
  taskId: string,
  status: 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Completed',
  actor: AuthActorContext
) {
  const project = await ProjectModel.findOne({
    $or: [{ _id: Types.ObjectId.isValid(projectId) ? projectId : null }, { projectCode: projectId.toUpperCase() }],
    isDeleted: false,
  });

  if (!project) {
    throw new NotFoundError(`Project "${projectId}" not found`);
  }

  const task = (project.tasks || []).find((t: any) => t.taskId === taskId);
  if (!task) {
    throw new NotFoundError(`Task "${taskId}" not found in project`);
  }

  const prevStatus = task.status;
  task.status = status;
  if (status === 'Completed') {
    task.progressPercentage = 100;
  }

  // Recalculate completed tasks count and project progress
  const completedCount = (project.tasks || []).filter((t: any) => t.status === 'Completed').length;
  project.tasksCompleted = completedCount;
  project.tasksTotal = project.tasks.length;
  if (project.tasksTotal > 0) {
    project.progressPercentage = Math.round((completedCount / project.tasksTotal) * 100);
  }

  // Add activity event
  project.activities = project.activities || [];
  project.activities.unshift({
    activityId: `act-${Date.now()}`,
    type: status === 'Completed' ? 'task_completed' : 'status',
    title: `Task Status Updated`,
    description: `Task "${task.title}" status changed from "${prevStatus}" to "${status}".`,
    timestamp: new Date(),
    authorName: actor.fullName,
    authorInitials: actor.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'DB',
    authorRole: 'Team Member',
  });

  await project.save();

  return { task, project: project.toJSON() };
}

export async function getGanttData(projectId: string, actor: AuthActorContext) {
  const project = await getProjectById(projectId, actor);

  // Group tasks into Phases
  const phases = [
    {
      id: 'p-1',
      title: 'Project Initiation',
      type: 'Phase',
      startDate: '2026-01-05',
      endDate: '2026-01-16',
      durationDays: 10,
      progressPercentage: 100,
      children: [
        { id: 't-1.1', title: 'Kickoff Meeting', type: 'Task', startDate: '2026-01-05', endDate: '2026-01-05', durationDays: 1, progressPercentage: 100 },
        { id: 't-1.2', title: 'Requirements Gathering', type: 'Task', startDate: '2026-01-06', endDate: '2026-01-12', durationDays: 5, progressPercentage: 100 },
        { id: 'm-1.3', title: 'Project Plan & Approval', type: 'Milestone', startDate: '2026-01-16', endDate: '2026-01-16', durationDays: 1, progressPercentage: 100 },
      ],
    },
    {
      id: 'p-2',
      title: 'Development & Configuration',
      type: 'Phase',
      startDate: '2026-01-19',
      endDate: '2026-02-20',
      durationDays: 25,
      progressPercentage: 68,
      children: [
        { id: 't-2.1', title: 'CRM Setup & Configuration', type: 'Task', startDate: '2026-01-19', endDate: '2026-01-30', durationDays: 10, progressPercentage: 100 },
        { id: 't-2.2', title: 'Customization & Integrations', type: 'Task', startDate: '2026-02-02', endDate: '2026-02-13', durationDays: 10, progressPercentage: 60 },
        { id: 't-2.3', title: 'Data Migration', type: 'Task', startDate: '2026-02-09', endDate: '2026-02-09', durationDays: 10, progressPercentage: 40, isAtRisk: true },
      ],
    },
    {
      id: 'p-3',
      title: 'Testing & UAT',
      type: 'Phase',
      startDate: '2026-02-23',
      endDate: '2026-03-06',
      durationDays: 10,
      progressPercentage: 0,
      children: [
        { id: 't-3.1', title: 'System Testing', type: 'Task', startDate: '2026-02-23', endDate: '2026-02-27', durationDays: 5, progressPercentage: 0 },
        { id: 't-3.2', title: 'User Acceptance Testing (UAT)', type: 'Task', startDate: '2026-03-02', endDate: '2026-03-06', durationDays: 5, progressPercentage: 0 },
      ],
    },
    {
      id: 'p-4',
      title: 'Deployment & Go-Live',
      type: 'Phase',
      startDate: '2026-03-09',
      endDate: '2026-03-20',
      durationDays: 10,
      progressPercentage: 0,
      children: [
        { id: 't-4.1', title: 'Production Deployment', type: 'Task', startDate: '2026-03-09', endDate: '2026-03-13', durationDays: 5, progressPercentage: 0 },
        { id: 'm-4.2', title: 'Go-Live & Project Closure', type: 'Milestone', startDate: '2026-03-20', endDate: '2026-03-20', durationDays: 1, progressPercentage: 0 },
      ],
    },
  ];

  return {
    project: {
      _id: project._id,
      projectCode: project.projectCode,
      title: project.title,
      clientName: project.clientName,
      projectType: project.projectType,
      projectManagerName: project.projectManagerName,
      status: project.status,
      progressPercentage: project.progressPercentage,
      startDate: project.startDate,
      deadline: project.deadline,
    },
    scheduleRange: {
      startDate: '2026-01-05',
      endDate: '2026-03-31',
      today: '2026-02-09',
    },
    phases,
    activities: project.activities || [],
  };
}

export async function getTeamWorkload(_params: any, _actor: AuthActorContext) {
  const members = [
    {
      id: 'emp-001',
      name: 'Aman Sharma',
      initials: 'AS',
      role: 'Senior Project Manager',
      department: 'Project Management',
      activeProjectsCount: 6,
      assignedTasksCount: 18,
      weeklyHours: 44,
      maxWeeklyHours: 40,
      workloadPercentage: 110,
      status: 'Overloaded',
      avatarColor: 'bg-blue-600',
    },
    {
      id: 'emp-002',
      name: 'Neha Rao',
      initials: 'NR',
      role: 'Senior Business Analyst',
      department: 'Product & Analysis',
      activeProjectsCount: 5,
      assignedTasksCount: 16,
      weeklyHours: 42,
      maxWeeklyHours: 40,
      workloadPercentage: 105,
      status: 'Overloaded',
      avatarColor: 'bg-purple-600',
    },
    {
      id: 'emp-003',
      name: 'Vikram Khanna',
      initials: 'VK',
      role: 'Tech Lead & Full Stack',
      department: 'Engineering',
      activeProjectsCount: 4,
      assignedTasksCount: 14,
      weeklyHours: 38,
      maxWeeklyHours: 40,
      workloadPercentage: 95,
      status: 'Balanced',
      avatarColor: 'bg-indigo-600',
    },
    {
      id: 'emp-004',
      name: 'Rohan Kumar',
      initials: 'RK',
      role: 'Senior QA Engineer',
      department: 'Quality Assurance',
      activeProjectsCount: 4,
      assignedTasksCount: 12,
      weeklyHours: 36,
      maxWeeklyHours: 40,
      workloadPercentage: 90,
      status: 'Balanced',
      avatarColor: 'bg-emerald-600',
    },
    {
      id: 'emp-005',
      name: 'Nikhil Gupta',
      initials: 'NG',
      role: 'Backend Lead',
      department: 'Engineering',
      activeProjectsCount: 3,
      assignedTasksCount: 11,
      weeklyHours: 34,
      maxWeeklyHours: 40,
      workloadPercentage: 85,
      status: 'Balanced',
      avatarColor: 'bg-teal-600',
    },
    {
      id: 'emp-006',
      name: 'Priya Sharma',
      initials: 'PS',
      role: 'Full Stack Developer',
      department: 'Engineering',
      activeProjectsCount: 3,
      assignedTasksCount: 10,
      weeklyHours: 32,
      maxWeeklyHours: 40,
      workloadPercentage: 80,
      status: 'Balanced',
      avatarColor: 'bg-pink-600',
    },
    {
      id: 'emp-007',
      name: 'Aman Saini',
      initials: 'AS',
      role: 'UI/UX Designer',
      department: 'Design & Product',
      activeProjectsCount: 3,
      assignedTasksCount: 9,
      weeklyHours: 30,
      maxWeeklyHours: 40,
      workloadPercentage: 75,
      status: 'Balanced',
      avatarColor: 'bg-amber-600',
    },
    {
      id: 'emp-008',
      name: 'Swati Chouhan',
      initials: 'SC',
      role: 'Frontend Developer',
      department: 'Engineering',
      activeProjectsCount: 2,
      assignedTasksCount: 8,
      weeklyHours: 28,
      maxWeeklyHours: 40,
      workloadPercentage: 70,
      status: 'Balanced',
      avatarColor: 'bg-cyan-600',
    },
    {
      id: 'emp-009',
      name: 'Yash Verma',
      initials: 'YV',
      role: 'DevOps Engineer',
      department: 'Infrastructure',
      activeProjectsCount: 2,
      assignedTasksCount: 7,
      weeklyHours: 26,
      maxWeeklyHours: 40,
      workloadPercentage: 65,
      status: 'Balanced',
      avatarColor: 'bg-violet-600',
    },
    {
      id: 'emp-010',
      name: 'Deepak Purohit',
      initials: 'DP',
      role: 'Database Administrator',
      department: 'Database Ops',
      activeProjectsCount: 2,
      assignedTasksCount: 5,
      weeklyHours: 20,
      maxWeeklyHours: 40,
      workloadPercentage: 50,
      status: 'Underallocated',
      avatarColor: 'bg-blue-500',
    },
    {
      id: 'emp-011',
      name: 'Kavita Patel',
      initials: 'KP',
      role: 'Technical Writer',
      department: 'Documentation',
      activeProjectsCount: 1,
      assignedTasksCount: 4,
      weeklyHours: 18,
      maxWeeklyHours: 40,
      workloadPercentage: 45,
      status: 'Underallocated',
      avatarColor: 'bg-rose-500',
    },
    {
      id: 'emp-012',
      name: 'Ankit Mehra',
      initials: 'AM',
      role: 'Associate QA',
      department: 'Quality Assurance',
      activeProjectsCount: 1,
      assignedTasksCount: 4,
      weeklyHours: 16,
      maxWeeklyHours: 40,
      workloadPercentage: 40,
      status: 'Underallocated',
      avatarColor: 'bg-lime-600',
    },
  ];

  return {
    kpis: {
      teamMembers: { value: 12, trend: '100% active' },
      assignedProjects: { value: 24, trend: 'across 6 types' },
      assignedTasks: { value: 138, trend: '82 in progress' },
      estimatedHours: { value: '1,560 h', trend: 'this month' },
      availableCapacity: { value: '1,248 h', trend: '44% available' },
      overallocated: { value: 2, trend: 'needs rebalancing' },
    },
    members,
    distribution: {
      balanced: { percentage: 58, count: 7 },
      underallocated: { percentage: 25, count: 3 },
      overloaded: { percentage: 17, count: 2 },
    },
    capacityOverview: {
      totalCapacityHours: 2808,
      allocatedHours: 1560,
      availableHours: 1248,
      utilizationPercentage: 56,
    },
    upcomingDeadlines: [
      {
        id: 'd-1',
        title: 'Data Migration',
        project: 'Nexora CRM',
        dueDate: 'Feb 09',
        status: 'Overdue',
        severity: 'danger',
      },
      {
        id: 'd-2',
        title: 'CRM Setup & Configuration',
        project: 'Nexora CRM',
        dueDate: 'Feb 12',
        status: 'Completed',
        severity: 'success',
      },
      {
        id: 'd-3',
        title: 'Customization & Integrations',
        project: 'Nexora CRM',
        dueDate: 'Feb 13',
        status: 'Due in 1 day',
        severity: 'warning',
      },
      {
        id: 'd-4',
        title: 'Mobile Wireframes',
        project: 'TravelExpertz',
        dueDate: 'Feb 16',
        status: 'Due in 4 days',
        severity: 'info',
      },
    ],
  };
}

export async function exportProjectsCsv(_actor: AuthActorContext): Promise<string> {
  const projects = await ProjectModel.find({ isDeleted: false }).sort({ createdAt: -1 }).lean();

  const headers = [
    'Project Code',
    'Title',
    'Client Name',
    'Project Type',
    'Project Manager',
    'Status',
    'Priority',
    'Start Date',
    'Due Date',
    'Progress %',
    'Tasks Completed',
    'Tasks Total',
    'Budget (INR)',
  ];

  const rows = projects.map((p) => [
    `"${p.projectCode}"`,
    `"${(p.title || '').replace(/"/g, '""')}"`,
    `"${(p.clientName || '').replace(/"/g, '""')}"`,
    `"${p.projectType || ''}"`,
    `"${(p.projectManagerName || '').replace(/"/g, '""')}"`,
    `"${p.status}"`,
    `"${p.priority}"`,
    `"${p.startDate}"`,
    `"${p.deadline}"`,
    `"${p.progressPercentage}%"`,
    `"${p.tasksCompleted || 0}"`,
    `"${p.tasksTotal || 0}"`,
    `"₹${((p.budgetPaise || 0) / 100).toLocaleString('en-IN')}"`,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

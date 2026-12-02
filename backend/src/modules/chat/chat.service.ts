import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Types } from 'mongoose';
import {
  ConversationModel,
  ConversationMemberModel,
  MessageModel,
} from '../../models/communication/index.js';
import { EmployeeModel, TeamModel, TeamMembershipModel } from '../../models/identity/index.js';
import { ProjectModel, TaskModel, NotificationModel } from '../../models/projects/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';
import {
  emitToEmployees,
  isEmployeeOnline,
  setTypingIndicator,
} from './chat.realtime.js';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'chat');
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ChatActor {
  userId: string;
  employeeId?: Types.ObjectId;
  role: string;
  fullName: string;
}

function requireEmployeeId(actor: ChatActor): Types.ObjectId {
  if (!actor.employeeId) {
    throw new ValidationError('Employee profile is required for Internal Chat');
  }
  return actor.employeeId;
}

async function assertActiveMember(conversationId: string, employeeId: Types.ObjectId) {
  if (!Types.ObjectId.isValid(conversationId)) {
    throw new ValidationError('Invalid conversation ID');
  }
  const conv = await ConversationModel.findOne({ _id: conversationId, isDeleted: false }).lean();
  if (!conv) {
    throw new NotFoundError('Conversation not found');
  }
  const membership = await ConversationMemberModel.findOne({
    conversationId: conv._id,
    employeeId,
    removedAt: null,
  }).lean();
  if (!membership) {
    throw new ValidationError('You are not an authorized participant of this conversation');
  }
  return { conv, membership };
}

async function getActiveMemberIds(conversationId: Types.ObjectId): Promise<string[]> {
  const members = await ConversationMemberModel.find({
    conversationId,
    removedAt: null,
  })
    .select('employeeId')
    .lean();
  return members.map((m: any) => m.employeeId.toString());
}

export async function listConversationsForEmployee(
  actor: ChatActor,
  filter?: { type?: string; search?: string; unreadOnly?: boolean }
) {
  const empId = requireEmployeeId(actor);
  const memberships = await ConversationMemberModel.find({
    employeeId: empId,
    removedAt: null,
  }).lean();

  if (memberships.length === 0) {
    return { conversations: [] };
  }

  const membershipByConv = new Map<string, any>();
  const convIds = memberships.map((m: any) => {
    membershipByConv.set(m.conversationId.toString(), m);
    return m.conversationId;
  });

  const convQuery: any = { _id: { $in: convIds }, isDeleted: false, isArchived: false };
  if (filter?.type && filter.type !== 'All') {
    if (filter.type === 'Direct') convQuery.type = 'DIRECT';
    else if (filter.type === 'Teams') convQuery.type = { $in: ['TEAM', 'GROUP'] };
    else if (filter.type === 'Projects') convQuery.type = 'PROJECT';
  }

  const conversations = await ConversationModel.find(convQuery)
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .lean();

  // Gather all active members for these conversations to compute direct peer names & online status
  const allMembers = await ConversationMemberModel.find({
    conversationId: { $in: conversations.map((c: any) => c._id) },
    removedAt: null,
  }).lean();

  const peerEmployeeIds = Array.from(
    new Set(allMembers.map((m: any) => m.employeeId.toString()))
  ).map((id) => new Types.ObjectId(id));

  const employees = await EmployeeModel.find({ _id: { $in: peerEmployeeIds } })
    .select('fullName designation workEmail employmentStatus')
    .lean();
  const empMap = new Map<string, any>();
  employees.forEach((e: any) => empMap.set(e._id.toString(), e));

  const unreadByConv = new Map<string, number>();
  if (conversations.length > 0) {
    const unreadOr = conversations.map((conv: any) => {
      const mem = membershipByConv.get(conv._id.toString());
      return {
        conversationId: conv._id,
        ...(mem?.lastReadAt ? { createdAt: { $gt: mem.lastReadAt } } : {}),
      };
    });
    const unreadAgg = await MessageModel.aggregate([
      {
        $match: {
          isDeleted: false,
          senderEmployeeId: { $ne: empId },
          $or: unreadOr,
        },
      },
      { $group: { _id: '$conversationId', count: { $sum: 1 } } },
    ]);
    for (const row of unreadAgg) {
      unreadByConv.set(row._id.toString(), row.count);
    }
  }

  const enriched = conversations.map((conv: any) => {
    const mem = membershipByConv.get(conv._id.toString());
    const convMembers = allMembers.filter(
      (m: any) => m.conversationId.toString() === conv._id.toString()
    );

    let displayName = conv.name;
    let peerOnline = false;
    let peerEmployeeId: string | undefined;

    if (conv.type === 'DIRECT') {
      const peer = convMembers.find((m: any) => m.employeeId.toString() !== empId.toString());
      if (peer) {
        const emp = empMap.get(peer.employeeId.toString());
        if (emp) displayName = emp.fullName;
        peerEmployeeId = peer.employeeId.toString();
        if (peerEmployeeId) peerOnline = isEmployeeOnline(peerEmployeeId);
      }
    }

    const unreadCount = unreadByConv.get(conv._id.toString()) || 0;

    return {
      _id: conv._id.toString(),
      type: conv.type,
      name: displayName,
      description: conv.description,
      projectId: conv.projectId?.toString() || null,
      teamId: conv.teamId?.toString() || null,
      lastMessageAt: conv.lastMessageAt,
      lastMessagePreview: conv.lastMessagePreview || 'No messages yet',
      lastMessageSenderName: conv.lastMessageSenderName || '',
      memberCount: convMembers.length,
      unreadCount,
      isPinned: Boolean(mem?.isPinned),
      isMuted: Boolean(mem?.isMuted),
      myRole: mem?.role || 'MEMBER',
      peerEmployeeId,
      isOnline: peerOnline,
    };
  });

  let result = enriched;
  if (filter?.unreadOnly) {
    result = result.filter((c) => c.unreadCount > 0);
  }
  if (filter?.search && filter.search.trim()) {
    const q = filter.search.trim().toLowerCase();
    result = result.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.lastMessagePreview || '').toLowerCase().includes(q)
    );
  }

  return { conversations: result };
}

export async function createOrGetDirectConversation(targetEmployeeId: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  if (!Types.ObjectId.isValid(targetEmployeeId)) {
    throw new ValidationError('Invalid target employee ID');
  }
  if (targetEmployeeId === empId.toString()) {
    throw new ValidationError('Cannot start a direct chat with yourself');
  }

  const targetEmp = await EmployeeModel.findOne({ _id: targetEmployeeId, isDeleted: false })
    .select('fullName employmentStatus')
    .lean();
  if (!targetEmp) {
    throw new NotFoundError('Target employee not found');
  }

  const pairKey = [empId.toString(), targetEmployeeId].sort().join(':');
  let conv = await ConversationModel.findOne({
    type: 'DIRECT',
    directPairKey: pairKey,
    isDeleted: false,
  }).lean();

  if (!conv) {
    const created = await ConversationModel.create({
      type: 'DIRECT',
      name: (targetEmp as any).fullName,
      creatorEmployeeId: empId,
      directPairKey: pairKey,
      lastMessageAt: new Date(),
      lastMessagePreview: 'Direct conversation started',
    });
    conv = created.toObject();

    await ConversationMemberModel.insertMany([
      { conversationId: created._id, employeeId: empId, role: 'ADMIN', lastReadAt: new Date() },
      { conversationId: created._id, employeeId: new Types.ObjectId(targetEmployeeId), role: 'MEMBER' },
    ]);

    await recordAuditEvent({
      actorUserId: actor.userId,
      actorEmployeeId: empId,
      actorName: actor.fullName,
      module: 'chat',
      action: 'BUSINESS_RECORD_CREATED',
      targetResource: 'Conversation',
      targetId: created._id.toString(),
      requestId: 'chat-direct-create',
      metadata: { type: 'DIRECT', targetEmployeeId },
    });
  }

  return { conversationId: conv._id.toString() };
}

export async function createGroupConversation(
  input: { name: string; description?: string; memberEmployeeIds: string[] },
  actor: ChatActor
) {
  const empId = requireEmployeeId(actor);
  if (!input.name || !input.name.trim()) {
    throw new ValidationError('Group name is required');
  }

  const uniqueMemberIds = Array.from(
    new Set([empId.toString(), ...(input.memberEmployeeIds || []).filter((id) => Types.ObjectId.isValid(id))])
  );

  const created = await ConversationModel.create({
    type: 'GROUP',
    name: input.name.trim(),
    description: input.description?.trim(),
    creatorEmployeeId: empId,
    lastMessageAt: new Date(),
    lastMessagePreview: `${actor.fullName} created the group`,
  });

  await ConversationMemberModel.insertMany(
    uniqueMemberIds.map((id) => ({
      conversationId: created._id,
      employeeId: new Types.ObjectId(id),
      role: id === empId.toString() ? 'ADMIN' : 'MEMBER',
      lastReadAt: id === empId.toString() ? new Date() : null,
    }))
  );

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: empId,
    actorName: actor.fullName,
    module: 'chat',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'Conversation',
    targetId: created._id.toString(),
    requestId: 'chat-group-create',
    metadata: { type: 'GROUP', name: input.name.trim(), memberCount: uniqueMemberIds.length },
  });

  emitToEmployees(uniqueMemberIds, 'conversation_updated', { conversationId: created._id.toString() });

  return { conversationId: created._id.toString() };
}

export async function openOrCreateProjectConversation(projectId: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  if (!Types.ObjectId.isValid(projectId)) {
    throw new ValidationError('Invalid project ID');
  }

  const project = await ProjectModel.findOne({ _id: projectId, isDeleted: false }).lean();
  if (!project) {
    throw new NotFoundError('Project not found');
  }

  const isPrivileged = ['SUPER_ADMIN', 'PROJECT_MANAGER'].includes(actor.role);
  const isMember =
    isPrivileged ||
    String((project as any).projectManagerId) === empId.toString() ||
    ((project as any).teamMembers || []).some((m: any) => String(m.employeeId) === empId.toString());

  if (!isMember) {
    throw new ValidationError('You are not authorized to access this project conversation');
  }

  let conv = await ConversationModel.findOne({
    type: 'PROJECT',
    projectId: (project as any)._id,
    isDeleted: false,
  }).lean();

  const projectEmpIds = Array.from(
    new Set(
      [
        empId.toString(),
        (project as any).projectManagerId?.toString(),
        ...((project as any).teamMembers || []).map((m: any) => m.employeeId?.toString()),
      ].filter(Boolean)
    )
  );

  if (!conv) {
    const created = await ConversationModel.create({
      type: 'PROJECT',
      name: `Project: ${(project as any).title}`,
      description: (project as any).description || `Project workspace for ${(project as any).clientName || ''}`,
      creatorEmployeeId: empId,
      projectId: (project as any)._id,
      lastMessageAt: new Date(),
      lastMessagePreview: 'Project workspace chat initialized',
    });
    conv = created.toObject();

    await ConversationMemberModel.insertMany(
      projectEmpIds.map((id) => ({
        conversationId: created._id,
        employeeId: new Types.ObjectId(id),
        role: id === (project as any).projectManagerId?.toString() || id === empId.toString() ? 'ADMIN' : 'MEMBER',
        lastReadAt: id === empId.toString() ? new Date() : null,
      }))
    );
  } else {
    // Ensure current authorized actor is a member
    await ConversationMemberModel.updateOne(
      { conversationId: conv._id, employeeId: empId },
      { $setOnInsert: { role: 'MEMBER', joinedAt: new Date() }, $set: { removedAt: null } },
      { upsert: true }
    );
  }

  return { conversationId: conv._id.toString() };
}

export async function openOrCreateTeamConversation(teamId: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  if (!Types.ObjectId.isValid(teamId)) {
    throw new ValidationError('Invalid team ID');
  }

  const team = await TeamModel.findOne({ _id: teamId, isDeleted: false }).lean();
  if (!team) {
    throw new NotFoundError('Team not found');
  }

  const memberships = await TeamMembershipModel.find({ teamId: (team as any)._id, isActive: true }).lean();
  const isPrivileged = ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'HR'].includes(actor.role);
  const isTeamMember = isPrivileged || memberships.some((m: any) => String(m.employeeId) === empId.toString());
  if (!isTeamMember) {
    throw new ValidationError('You are not authorized to access this team conversation');
  }

  let conv = await ConversationModel.findOne({
    type: 'TEAM',
    teamId: (team as any)._id,
    isDeleted: false,
  }).lean();

  if (!conv) {
    const teamEmpIds = Array.from(
      new Set([empId.toString(), ...memberships.map((m: any) => m.employeeId.toString())])
    );
    const created = await ConversationModel.create({
      type: 'TEAM',
      name: (team as any).name,
      description: (team as any).description || 'Team collaboration channel',
      creatorEmployeeId: empId,
      teamId: (team as any)._id,
      lastMessageAt: new Date(),
      lastMessagePreview: 'Team chat created',
    });
    conv = created.toObject();

    await ConversationMemberModel.insertMany(
      teamEmpIds.map((id) => ({
        conversationId: created._id,
        employeeId: new Types.ObjectId(id),
        role: id === empId.toString() ? 'ADMIN' : 'MEMBER',
        lastReadAt: id === empId.toString() ? new Date() : null,
      }))
    );
  } else {
    await ConversationMemberModel.updateOne(
      { conversationId: conv._id, employeeId: empId },
      { $setOnInsert: { role: 'MEMBER', joinedAt: new Date() }, $set: { removedAt: null } },
      { upsert: true }
    );
  }

  return { conversationId: conv._id.toString() };
}

export async function getConversationDetails(conversationId: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  const { conv, membership } = await assertActiveMember(conversationId, empId);

  const memberDocs = await ConversationMemberModel.find({
    conversationId: conv._id,
    removedAt: null,
  }).lean();

  const empDocs = await EmployeeModel.find({
    _id: { $in: memberDocs.map((m: any) => m.employeeId) },
  })
    .select('fullName designation workEmail employmentStatus')
    .lean();
  const empMap = new Map<string, any>();
  empDocs.forEach((e: any) => empMap.set(e._id.toString(), e));

  const members = memberDocs.map((m: any) => {
    const emp = empMap.get(m.employeeId.toString());
    return {
      employeeId: m.employeeId.toString(),
      fullName: emp?.fullName || 'Employee',
      designation: emp?.designation || '',
      role: m.role,
      isOnline: isEmployeeOnline(m.employeeId.toString()),
    };
  });

  // Project context if PROJECT conversation
  let projectContext: any = null;
  let linkedTasks: any[] = [];
  if (conv.projectId) {
    const proj = await ProjectModel.findOne({ _id: conv.projectId, isDeleted: false })
      .select('projectCode title clientName status description progressPercentage')
      .lean();
    if (proj) {
      projectContext = {
        _id: (proj as any)._id.toString(),
        projectCode: (proj as any).projectCode,
        title: (proj as any).title,
        clientName: (proj as any).clientName,
        status: (proj as any).status,
        description: (proj as any).description,
        progressPercentage: (proj as any).progressPercentage,
      };
    }

    const tasks = await TaskModel.find({ projectId: conv.projectId, isDeleted: false })
      .select('taskCode title status dueDate priority')
      .sort({ dueDate: 1 })
      .limit(10)
      .lean();
    linkedTasks = tasks.map((t: any) => ({
      _id: t._id.toString(),
      taskCode: t.taskCode,
      title: t.title,
      status: t.status,
      dueDate: t.dueDate,
      priority: t.priority,
    }));
  }

  // Shared files from conversation messages
  const attachmentMsgs = await MessageModel.find({
    conversationId: conv._id,
    isDeleted: false,
    'attachments.0': { $exists: true },
  })
    .select('attachments createdAt senderName')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  const sharedFiles = attachmentMsgs.flatMap((m: any) =>
    (m.attachments || []).map((att: any) => ({
      messageId: m._id.toString(),
      attachmentId: att._id.toString(),
      fileName: att.fileName,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      uploadedAt: m.createdAt,
      uploadedBy: m.senderName || 'Team Member',
    }))
  );

  // Pinned messages
  let pinnedMessages: any[] = [];
  if (conv.pinnedMessageIds && conv.pinnedMessageIds.length > 0) {
    const pins = await MessageModel.find({
      _id: { $in: conv.pinnedMessageIds },
      isDeleted: false,
    })
      .select('content senderName createdAt')
      .lean();
    pinnedMessages = pins.map((p: any) => ({
      _id: p._id.toString(),
      content: p.content,
      senderName: p.senderName,
      createdAt: p.createdAt,
    }));
  }

  return {
    conversation: {
      _id: conv._id.toString(),
      type: conv.type,
      name: conv.name,
      description: conv.description,
      isPinned: Boolean((membership as any).isPinned),
      isMuted: Boolean((membership as any).isMuted),
      myRole: (membership as any).role,
    },
    members,
    projectContext,
    linkedTasks,
    sharedFiles,
    pinnedMessages,
  };
}

export async function getConversationMessages(
  conversationId: string,
  actor: ChatActor,
  options?: { before?: string; limit?: number }
) {
  const empId = requireEmployeeId(actor);
  await assertActiveMember(conversationId, empId);

  const limit = Math.min(100, Math.max(10, options?.limit || 40));
  const query: any = { conversationId: new Types.ObjectId(conversationId) };
  if (options?.before && Types.ObjectId.isValid(options.before)) {
    query._id = { $lt: new Types.ObjectId(options.before) };
  }

  const msgs = await MessageModel.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  // Populate reply previews and linked tasks
  const replyIds = msgs.map((m: any) => m.replyToMessageId).filter(Boolean);
  const taskIds = msgs.map((m: any) => m.linkedTaskId).filter(Boolean);

  const [replyMsgs, taskDocs] = await Promise.all([
    replyIds.length > 0
      ? MessageModel.find({ _id: { $in: replyIds } }).select('content senderName isDeleted').lean()
      : Promise.resolve([]),
    taskIds.length > 0
      ? TaskModel.find({ _id: { $in: taskIds }, isDeleted: false }).select('taskCode title status dueDate relatedEntity').lean()
      : Promise.resolve([]),
  ]);

  const replyMap = new Map<string, any>();
  replyMsgs.forEach((r: any) => replyMap.set(r._id.toString(), r));

  const taskMap = new Map<string, any>();
  taskDocs.forEach((t: any) => taskMap.set(t._id.toString(), t));

  const formatted = msgs.reverse().map((m: any) => {
    const reply = m.replyToMessageId ? replyMap.get(m.replyToMessageId.toString()) : null;
    const task = m.linkedTaskId ? taskMap.get(m.linkedTaskId.toString()) : null;
    return {
      _id: m._id.toString(),
      conversationId: m.conversationId.toString(),
      senderEmployeeId: m.senderEmployeeId?.toString() || null,
      senderName: m.senderName || 'Team Member',
      messageType: m.messageType,
      content: m.isDeleted ? '[Message removed]' : m.content,
      attachments: m.isDeleted
        ? []
        : (m.attachments || []).map((a: any) => ({
            _id: a._id?.toString(),
            fileName: a.fileName,
            mimeType: a.mimeType,
            sizeBytes: a.sizeBytes,
          })),
      mentions: m.mentions || [],
      reactions: m.reactions || [],
      replyTo: reply
        ? {
            _id: reply._id.toString(),
            senderName: reply.senderName || 'Team Member',
            content: reply.isDeleted ? '[Message removed]' : reply.content,
          }
        : null,
      linkedTask: task
        ? {
            _id: task._id.toString(),
            taskCode: task.taskCode,
            title: task.title,
            status: task.status,
            dueDate: task.dueDate,
            relatedLabel: task.relatedEntity?.label,
          }
        : null,
      location: m.isDeleted ? null : (m.location || null),
      isEdited: Boolean(m.isEdited),
      isDeleted: Boolean(m.isDeleted),
      createdAt: m.createdAt,
    };
  });

  return { messages: formatted, hasMore: msgs.length === limit };
}

export interface LocationMessageInput {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  label?: string;
  address?: string;
  locationKind: 'CURRENT' | 'SELECTED';
}

export async function sendMessage(
  conversationId: string,
  input: {
    content?: string;
    messageType?: 'TEXT' | 'ATTACHMENT' | 'TASK_CARD' | 'LOCATION';
    type?: 'LOCATION';
    location?: LocationMessageInput;
    replyToMessageId?: string;
    linkedTaskId?: string;
    mentions?: Array<{ employeeId: string; employeeName: string }>;
    clientRequestId?: string;
  },
  actor: ChatActor
) {
  const empId = requireEmployeeId(actor);
  const { conv } = await assertActiveMember(conversationId, empId);

  const isLocation = input.messageType === 'LOCATION' || input.type === 'LOCATION' || Boolean(input.location);
  let validatedLocation: LocationMessageInput | null = null;

  if (isLocation) {
    const loc = input.location;
    if (!loc || typeof loc !== 'object') {
      throw new ValidationError('Location coordinates are required');
    }
    const lat = Number(loc.latitude);
    const lng = Number(loc.longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new ValidationError('Latitude must be between -90 and 90');
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new ValidationError('Longitude must be between -180 and 180');
    }
    const kind = loc.locationKind === 'CURRENT' || loc.locationKind === 'SELECTED' ? loc.locationKind : null;
    if (!kind) {
      throw new ValidationError('Invalid locationKind; must be CURRENT or SELECTED');
    }
    const accuracyMeters =
      loc.accuracyMeters !== undefined && loc.accuracyMeters !== null
        ? Number(loc.accuracyMeters)
        : undefined;
    if (accuracyMeters !== undefined && (!Number.isFinite(accuracyMeters) || accuracyMeters < 0)) {
      throw new ValidationError('Accuracy must be a non-negative number');
    }
    const label = typeof loc.label === 'string' ? loc.label.trim().slice(0, 200) : undefined;
    const address = typeof loc.address === 'string' ? loc.address.trim().slice(0, 500) : undefined;
    validatedLocation = {
      latitude: lat,
      longitude: lng,
      ...(accuracyMeters !== undefined ? { accuracyMeters: Math.round(accuracyMeters) } : {}),
      ...(label ? { label } : {}),
      ...(address ? { address } : {}),
      locationKind: kind,
    };
  } else if (!input.content || !input.content.trim()) {
    throw new ValidationError('Message content cannot be empty');
  }

  // Idempotency check
  if (input.clientRequestId) {
    const existing = await MessageModel.findOne({
      conversationId: conv._id,
      clientRequestId: input.clientRequestId,
    }).lean();
    if (existing) {
      return { message: existing };
    }
  }

  const resolvedContent = isLocation
    ? (input.content?.trim() || validatedLocation?.label || 'Shared Location').slice(0, 4000)
    : input.content!.trim();
  const resolvedPreview = isLocation
    ? `📍 ${(validatedLocation?.label || 'Shared Location').slice(0, 110)}`
    : resolvedContent.slice(0, 120);

  const msg = await MessageModel.create({
    conversationId: conv._id,
    senderEmployeeId: empId,
    senderName: actor.fullName,
    messageType: isLocation ? 'LOCATION' : input.messageType || (input.linkedTaskId ? 'TASK_CARD' : 'TEXT'),
    content: resolvedContent,
    location: validatedLocation,
    replyToMessageId:
      input.replyToMessageId && Types.ObjectId.isValid(input.replyToMessageId)
        ? new Types.ObjectId(input.replyToMessageId)
        : null,
    linkedTaskId:
      input.linkedTaskId && Types.ObjectId.isValid(input.linkedTaskId)
        ? new Types.ObjectId(input.linkedTaskId)
        : null,
    mentions: (input.mentions || [])
      .filter((m) => Types.ObjectId.isValid(m.employeeId))
      .map((m) => ({ employeeId: new Types.ObjectId(m.employeeId), employeeName: m.employeeName })),
    clientRequestId: input.clientRequestId,
  });

  await ConversationModel.updateOne(
    { _id: conv._id },
    {
      $set: {
        lastMessageAt: msg.createdAt,
        lastMessagePreview: resolvedPreview,
        lastMessageSenderName: actor.fullName,
      },
    }
  );

  // Update sender's read cursor
  await ConversationMemberModel.updateOne(
    { conversationId: conv._id, employeeId: empId },
    { $set: { lastReadAt: msg.createdAt } }
  );

  // Trigger mention notifications
  if (input.mentions && input.mentions.length > 0) {
    const activeIds = await getActiveMemberIds(conv._id);
    for (const m of input.mentions) {
      if (m.employeeId !== empId.toString() && activeIds.includes(m.employeeId)) {
        await NotificationModel.create({
          recipientEmployeeId: new Types.ObjectId(m.employeeId),
          category: 'chat_mention',
          title: `${actor.fullName} mentioned you in ${conv.name}`,
          message: resolvedContent.slice(0, 180),
          dedupKey: `chat_mention:${msg._id.toString()}:${m.employeeId}`,
        }).catch(() => {});
      }
    }
  }

  // Real-time delivery
  const memberIds = await getActiveMemberIds(conv._id);
  emitToEmployees(memberIds, 'new_message', {
    conversationId: conv._id.toString(),
    messageId: msg._id.toString(),
    senderEmployeeId: empId.toString(),
    senderName: actor.fullName,
    content: msg.content,
    createdAt: msg.createdAt,
  });

  return { message: msg };
}

export async function uploadAttachmentMessage(
  conversationId: string,
  payload: { fileName: string; mimeType: string; base64Data: string; caption?: string },
  actor: ChatActor
) {
  const empId = requireEmployeeId(actor);
  const { conv } = await assertActiveMember(conversationId, empId);

  if (!payload.fileName || !payload.base64Data) {
    throw new ValidationError('File name and content are required');
  }

  const rawBase64 = payload.base64Data.includes(',')
    ? payload.base64Data.split(',')[1]
    : payload.base64Data;
  const buffer = Buffer.from(rawBase64, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new ValidationError('File size must be between 1 byte and 10 MB');
  }

  const safeName = path.basename(payload.fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const convDir = path.join(UPLOAD_ROOT, conv._id.toString());
  fs.mkdirSync(convDir, { recursive: true });
  const storageKey = `${conv._id.toString()}/${crypto.randomUUID()}_${safeName}`;
  const fullPath = path.join(UPLOAD_ROOT, storageKey);
  fs.writeFileSync(fullPath, buffer);

  const msg = await MessageModel.create({
    conversationId: conv._id,
    senderEmployeeId: empId,
    senderName: actor.fullName,
    messageType: 'ATTACHMENT',
    content: payload.caption?.trim() || `Shared file: ${safeName}`,
    attachments: [
      {
        fileName: safeName,
        mimeType: payload.mimeType || 'application/octet-stream',
        sizeBytes: buffer.length,
        storageKey,
      },
    ],
  });

  await ConversationModel.updateOne(
    { _id: conv._id },
    {
      $set: {
        lastMessageAt: msg.createdAt,
        lastMessagePreview: `Attachment: ${safeName}`,
        lastMessageSenderName: actor.fullName,
      },
    }
  );

  const memberIds = await getActiveMemberIds(conv._id);
  emitToEmployees(memberIds, 'new_message', {
    conversationId: conv._id.toString(),
    messageId: msg._id.toString(),
  });

  return { message: msg };
}

export async function getAuthorizedAttachment(
  messageId: string,
  attachmentId: string,
  actor: ChatActor
) {
  const empId = requireEmployeeId(actor);
  if (!Types.ObjectId.isValid(messageId)) {
    throw new ValidationError('Invalid message ID');
  }
  const msg = await MessageModel.findOne({ _id: messageId, isDeleted: false }).lean();
  if (!msg) throw new NotFoundError('Attachment message not found');

  await assertActiveMember((msg as any).conversationId.toString(), empId);

  const att = ((msg as any).attachments || []).find(
    (a: any) => a._id?.toString() === attachmentId
  );
  if (!att) throw new NotFoundError('Attachment not found');

  const resolvedPath = path.resolve(UPLOAD_ROOT, att.storageKey);
  if (!resolvedPath.startsWith(UPLOAD_ROOT) || !fs.existsSync(resolvedPath)) {
    throw new NotFoundError('File not found on storage');
  }

  return {
    filePath: resolvedPath,
    fileName: att.fileName,
    mimeType: att.mimeType,
  };
}

export async function toggleReaction(messageId: string, emoji: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  const msg = await MessageModel.findOne({ _id: messageId, isDeleted: false });
  if (!msg) throw new NotFoundError('Message not found');

  await assertActiveMember(msg.conversationId.toString(), empId);

  const existingIdx = msg.reactions.findIndex(
    (r: any) => r.emoji === emoji && String(r.employeeId) === empId.toString()
  );

  if (existingIdx >= 0) {
    msg.reactions.splice(existingIdx, 1);
  } else {
    msg.reactions.push({
      emoji,
      employeeId: empId,
      employeeName: actor.fullName,
    });
  }

  await msg.save();

  const memberIds = await getActiveMemberIds(msg.conversationId);
  emitToEmployees(memberIds, 'reaction_updated', {
    conversationId: msg.conversationId.toString(),
    messageId: msg._id.toString(),
    reactions: msg.reactions,
  });

  return { reactions: msg.reactions };
}

export async function editOwnMessage(messageId: string, content: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  const msg = await MessageModel.findOne({ _id: messageId, isDeleted: false });
  if (!msg) throw new NotFoundError('Message not found');
  await assertActiveMember(msg.conversationId.toString(), empId);

  if (String(msg.senderEmployeeId) !== empId.toString()) {
    throw new ValidationError('You can only edit your own messages');
  }
  if (!content.trim()) {
    throw new ValidationError('Message content cannot be empty');
  }

  msg.content = content.trim();
  msg.isEdited = true;
  msg.editedAt = new Date();
  await msg.save();

  const memberIds = await getActiveMemberIds(msg.conversationId);
  emitToEmployees(memberIds, 'message_edited', {
    conversationId: msg.conversationId.toString(),
    messageId: msg._id.toString(),
    content: msg.content,
  });

  return { message: msg };
}

export async function deleteOwnMessage(messageId: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  const msg = await MessageModel.findOne({ _id: messageId, isDeleted: false });
  if (!msg) throw new NotFoundError('Message not found');
  const { membership } = await assertActiveMember(msg.conversationId.toString(), empId);

  if (String(msg.senderEmployeeId) !== empId.toString() && (membership as any).role !== 'ADMIN') {
    throw new ValidationError('You are not authorized to remove this message');
  }

  msg.isDeleted = true;
  msg.deletedAt = new Date();
  await msg.save();

  const memberIds = await getActiveMemberIds(msg.conversationId);
  emitToEmployees(memberIds, 'message_deleted', {
    conversationId: msg.conversationId.toString(),
    messageId: msg._id.toString(),
  });

  return { deleted: true };
}

export async function markConversationRead(conversationId: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  await assertActiveMember(conversationId, empId);

  const now = new Date();
  await ConversationMemberModel.updateOne(
    { conversationId: new Types.ObjectId(conversationId), employeeId: empId },
    { $set: { lastReadAt: now } }
  );

  const memberIds = await getActiveMemberIds(new Types.ObjectId(conversationId));
  emitToEmployees(memberIds, 'read_receipt', {
    conversationId,
    employeeId: empId.toString(),
    readAt: now,
  });

  return { readAt: now };
}

export async function updateConversationPreferences(
  conversationId: string,
  prefs: { isPinned?: boolean; isMuted?: boolean },
  actor: ChatActor
) {
  const empId = requireEmployeeId(actor);
  await assertActiveMember(conversationId, empId);

  const updates: any = {};
  if (typeof prefs.isPinned === 'boolean') updates.isPinned = prefs.isPinned;
  if (typeof prefs.isMuted === 'boolean') updates.isMuted = prefs.isMuted;

  await ConversationMemberModel.updateOne(
    { conversationId: new Types.ObjectId(conversationId), employeeId: empId },
    { $set: updates }
  );

  return { updated: true };
}

export async function togglePinMessage(conversationId: string, messageId: string, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  const { conv } = await assertActiveMember(conversationId, empId);

  const msg = await MessageModel.findOne({ _id: messageId, conversationId: conv._id, isDeleted: false }).lean();
  if (!msg) throw new NotFoundError('Message not found');

  const isPinned = (conv.pinnedMessageIds || []).some((id: any) => id.toString() === messageId);
  if (isPinned) {
    await ConversationModel.updateOne(
      { _id: conv._id },
      { $pull: { pinnedMessageIds: new Types.ObjectId(messageId) } }
    );
  } else {
    await ConversationModel.updateOne(
      { _id: conv._id },
      { $addToSet: { pinnedMessageIds: new Types.ObjectId(messageId) } }
    );
  }

  const memberIds = await getActiveMemberIds(conv._id);
  emitToEmployees(memberIds, 'conversation_updated', { conversationId });

  return { pinned: !isPinned };
}

export async function addOrRemoveMember(
  conversationId: string,
  targetEmployeeId: string,
  action: 'add' | 'remove',
  actor: ChatActor
) {
  const empId = requireEmployeeId(actor);
  const { conv, membership } = await assertActiveMember(conversationId, empId);

  if (conv.type === 'DIRECT') {
    throw new ValidationError('Cannot modify members of a direct conversation');
  }
  if ((membership as any).role !== 'ADMIN' && targetEmployeeId !== empId.toString()) {
    throw new ValidationError('Only group admins can manage members');
  }

  if (action === 'add') {
    await ConversationMemberModel.updateOne(
      { conversationId: conv._id, employeeId: new Types.ObjectId(targetEmployeeId) },
      { $setOnInsert: { role: 'MEMBER', joinedAt: new Date() }, $set: { removedAt: null } },
      { upsert: true }
    );
  } else {
    await ConversationMemberModel.updateOne(
      { conversationId: conv._id, employeeId: new Types.ObjectId(targetEmployeeId) },
      { $set: { removedAt: new Date() } }
    );
  }

  const memberIds = await getActiveMemberIds(conv._id);
  emitToEmployees([...memberIds, targetEmployeeId], 'member_changed', {
    conversationId,
    targetEmployeeId,
    action,
  });

  return { success: true };
}

export async function notifyTyping(conversationId: string, isTyping: boolean, actor: ChatActor) {
  const empId = requireEmployeeId(actor);
  await assertActiveMember(conversationId, empId);
  const memberIds = await getActiveMemberIds(new Types.ObjectId(conversationId));
  setTypingIndicator(conversationId, empId.toString(), actor.fullName, isTyping, memberIds);
  return { ok: true };
}

export async function relayCallSignal(
  conversationId: string,
  payload: {
    signalType:
      | 'call_invite'
      | 'call_accept'
      | 'call_reject'
      | 'call_end'
      | 'webrtc_offer'
      | 'webrtc_answer'
      | 'webrtc_ice';
    callType?: 'audio' | 'video';
    targetEmployeeId?: string;
    data?: any;
  },
  actor: ChatActor
) {
  const empId = requireEmployeeId(actor);
  const { conv } = await assertActiveMember(conversationId, empId);
  const memberIds = await getActiveMemberIds(conv._id);

  const recipients = payload.targetEmployeeId
    ? memberIds.filter((id) => id === payload.targetEmployeeId && id !== empId.toString())
    : memberIds.filter((id) => id !== empId.toString());

  emitToEmployees(recipients, 'call_signal', {
    conversationId,
    conversationName: conv.name,
    fromEmployeeId: empId.toString(),
    fromName: actor.fullName,
    signalType: payload.signalType,
    callType: payload.callType || 'audio',
    data: payload.data,
  });

  // Persist call history as a SYSTEM message in the chat thread
  const callLabel = payload.callType === 'video' ? 'Video call' : 'Voice call';
  let systemContent: string | null = null;
  if (payload.signalType === 'call_invite') {
    systemContent = `${callLabel} started by ${actor.fullName}`;
  } else if (payload.signalType === 'call_reject') {
    systemContent = `${callLabel} declined by ${actor.fullName}`;
  } else if (payload.signalType === 'call_end') {
    const durSec = Number(payload.data?.durationSec || 0);
    if (durSec > 0) {
      const m = Math.floor(durSec / 60);
      const s = durSec % 60;
      systemContent = `${callLabel} ended (${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')})`;
    } else {
      systemContent = `${callLabel} ended`;
    }
  }

  if (systemContent) {
    const sysMsg = await MessageModel.create({
      conversationId: conv._id,
      senderEmployeeId: empId,
      senderName: actor.fullName,
      messageType: 'SYSTEM',
      content: systemContent,
    });

    await ConversationModel.updateOne(
      { _id: conv._id },
      {
        $set: {
          lastMessageAt: sysMsg.createdAt,
          lastMessagePreview: systemContent,
          lastMessageSenderName: actor.fullName,
        },
      }
    );

    emitToEmployees(memberIds, 'new_message', {
      conversationId,
      messageId: sysMsg._id.toString(),
      senderEmployeeId: empId.toString(),
      senderName: actor.fullName,
      content: sysMsg.content,
      createdAt: sysMsg.createdAt,
    });
  }

  return { deliveredTo: recipients.length };
}

export async function searchAuthorizedMessages(query: string, actor: ChatActor, conversationId?: string) {
  const empId = requireEmployeeId(actor);
  if (!query || !query.trim()) {
    return { results: [] };
  }

  const memberships = await ConversationMemberModel.find({
    employeeId: empId,
    removedAt: null,
    ...(conversationId && Types.ObjectId.isValid(conversationId)
      ? { conversationId: new Types.ObjectId(conversationId) }
      : {}),
  }).lean();

  if (memberships.length === 0) return { results: [] };

  const convIds = memberships.map((m: any) => m.conversationId);
  const matches = await MessageModel.find({
    conversationId: { $in: convIds },
    isDeleted: false,
    content: { $regex: query.trim(), $options: 'i' },
  })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  return {
    results: matches.map((m: any) => ({
      _id: m._id.toString(),
      conversationId: m.conversationId.toString(),
      senderName: m.senderName || 'Team Member',
      content: m.content,
      createdAt: m.createdAt,
    })),
  };
}

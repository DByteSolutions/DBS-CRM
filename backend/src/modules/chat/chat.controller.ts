import { Request, Response } from 'express';
import crypto from 'node:crypto';
import { Types } from 'mongoose';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { sendSuccess, sendCreated } from '../../api/contracts/response.js';
import { registerChatSseClient } from './chat.realtime.js';
import {
  ChatActor,
  listConversationsForEmployee,
  createOrGetDirectConversation,
  createGroupConversation,
  openOrCreateProjectConversation,
  openOrCreateTeamConversation,
  getConversationDetails,
  getConversationMessages,
  sendMessage,
  uploadAttachmentMessage,
  getAuthorizedAttachment,
  toggleReaction,
  editOwnMessage,
  deleteOwnMessage,
  markConversationRead,
  updateConversationPreferences,
  togglePinMessage,
  addOrRemoveMember,
  notifyTyping,
  relayCallSignal,
  searchAuthorizedMessages,
} from './chat.service.js';

function toChatActor(req: Request): ChatActor {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id ? new Types.ObjectId(actor.employee.id) : undefined,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
  };
}

export const streamChatEventsHandler = (req: Request, res: Response) => {
  const actor = toChatActor(req);
  if (!actor.employeeId) {
    res.status(401).json({ success: false, message: 'Employee identity required' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = crypto.randomUUID();
  const cleanup = registerChatSseClient(actor.employeeId.toString(), clientId, res);

  res.write(`event: connected\ndata: ${JSON.stringify({ employeeId: actor.employeeId.toString() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    cleanup();
  });
};

export const listConversationsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await listConversationsForEmployee(actor, {
    type: req.query.type as string | undefined,
    search: req.query.search as string | undefined,
    unreadOnly: req.query.unreadOnly === 'true',
  });
  sendSuccess(req, res, result);
});

export const createConversationHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const { type, targetEmployeeId, name, description, memberEmployeeIds, projectId, teamId } = req.body;

  if (type === 'DIRECT') {
    const result = await createOrGetDirectConversation(targetEmployeeId, actor);
    sendCreated(req, res, result);
    return;
  }
  if (type === 'PROJECT') {
    const result = await openOrCreateProjectConversation(projectId, actor);
    sendCreated(req, res, result);
    return;
  }
  if (type === 'TEAM') {
    const result = await openOrCreateTeamConversation(teamId, actor);
    sendCreated(req, res, result);
    return;
  }

  const result = await createGroupConversation(
    { name, description, memberEmployeeIds: memberEmployeeIds || [] },
    actor
  );
  sendCreated(req, res, result);
});

export const getConversationDetailsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await getConversationDetails(req.params.id, actor);
  sendSuccess(req, res, result);
});

export const updateConversationPrefsHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await updateConversationPreferences(req.params.id, req.body, actor);
  sendSuccess(req, res, result);
});

export const getMessagesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await getConversationMessages(req.params.id, actor, {
    before: req.query.before as string | undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });
  sendSuccess(req, res, result);
});

export const sendMessageHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await sendMessage(req.params.id, req.body, actor);
  sendCreated(req, res, result);
});

export const uploadAttachmentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await uploadAttachmentMessage(req.params.id, req.body, actor);
  sendCreated(req, res, result);
});

export const downloadAttachmentHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const { filePath, fileName, mimeType } = await getAuthorizedAttachment(
    req.params.messageId,
    req.params.attachmentId,
    actor
  );
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.sendFile(filePath);
});

export const toggleReactionHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await toggleReaction(req.params.id, req.body.emoji, actor);
  sendSuccess(req, res, result);
});

export const editMessageHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await editOwnMessage(req.params.id, req.body.content, actor);
  sendSuccess(req, res, result);
});

export const deleteMessageHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await deleteOwnMessage(req.params.id, actor);
  sendSuccess(req, res, result);
});

export const markReadHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await markConversationRead(req.params.id, actor);
  sendSuccess(req, res, result);
});

export const togglePinMessageHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await togglePinMessage(req.params.id, req.body.messageId, actor);
  sendSuccess(req, res, result);
});

export const addMemberHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await addOrRemoveMember(req.params.id, req.body.employeeId, 'add', actor);
  sendSuccess(req, res, result);
});

export const removeMemberHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await addOrRemoveMember(req.params.id, req.params.employeeId, 'remove', actor);
  sendSuccess(req, res, result);
});

export const typingHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await notifyTyping(req.params.id, Boolean(req.body.isTyping), actor);
  sendSuccess(req, res, result);
});

export const callSignalHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await relayCallSignal(req.params.id, req.body, actor);
  sendSuccess(req, res, result);
});

export const searchMessagesHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = toChatActor(req);
  const result = await searchAuthorizedMessages(
    (req.query.q as string) || '',
    actor,
    req.query.conversationId as string | undefined
  );
  sendSuccess(req, res, result);
});

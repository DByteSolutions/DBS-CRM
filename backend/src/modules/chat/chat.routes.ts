import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import {
  streamChatEventsHandler,
  listConversationsHandler,
  createConversationHandler,
  getConversationDetailsHandler,
  updateConversationPrefsHandler,
  getMessagesHandler,
  sendMessageHandler,
  uploadAttachmentHandler,
  downloadAttachmentHandler,
  toggleReactionHandler,
  editMessageHandler,
  deleteMessageHandler,
  markReadHandler,
  togglePinMessageHandler,
  addMemberHandler,
  removeMemberHandler,
  typingHandler,
  callSignalHandler,
  searchMessagesHandler,
} from './chat.controller.js';

export const chatRouter = Router();

chatRouter.use(authenticateSession);

// Fixed-path routes first
chatRouter.get('/stream', streamChatEventsHandler);
chatRouter.get('/search', searchMessagesHandler);
chatRouter.get('/attachments/:messageId/:attachmentId', downloadAttachmentHandler);

// Conversations
chatRouter.get('/conversations', listConversationsHandler);
chatRouter.post(
  '/conversations',
  csrfGuard,
  requireModuleAccess('chat', 'create'),
  createConversationHandler
);
chatRouter.get('/conversations/:id', getConversationDetailsHandler);
chatRouter.patch(
  '/conversations/:id',
  csrfGuard,
  requireModuleAccess('chat', 'edit'),
  updateConversationPrefsHandler
);

// Members
chatRouter.post(
  '/conversations/:id/members',
  csrfGuard,
  requireModuleAccess('chat', 'edit'),
  addMemberHandler
);
chatRouter.delete(
  '/conversations/:id/members/:employeeId',
  csrfGuard,
  requireModuleAccess('chat', 'edit'),
  removeMemberHandler
);

// Messages
chatRouter.get('/conversations/:id/messages', getMessagesHandler);
chatRouter.post(
  '/conversations/:id/messages',
  csrfGuard,
  requireModuleAccess('chat', 'create'),
  sendMessageHandler
);
chatRouter.post(
  '/conversations/:id/attachments',
  csrfGuard,
  requireModuleAccess('chat', 'create'),
  uploadAttachmentHandler
);
chatRouter.post(
  '/conversations/:id/read',
  csrfGuard,
  markReadHandler
);
chatRouter.post(
  '/conversations/:id/pin',
  csrfGuard,
  requireModuleAccess('chat', 'edit'),
  togglePinMessageHandler
);
chatRouter.post(
  '/conversations/:id/typing',
  csrfGuard,
  typingHandler
);
chatRouter.post(
  '/conversations/:id/call-signal',
  csrfGuard,
  callSignalHandler
);

// Message-level actions
chatRouter.post(
  '/messages/:id/reactions',
  csrfGuard,
  toggleReactionHandler
);
chatRouter.patch(
  '/messages/:id',
  csrfGuard,
  requireModuleAccess('chat', 'edit'),
  editMessageHandler
);
chatRouter.delete(
  '/messages/:id',
  csrfGuard,
  requireModuleAccess('chat', 'delete'),
  deleteMessageHandler
);

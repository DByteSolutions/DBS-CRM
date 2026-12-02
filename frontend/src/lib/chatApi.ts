import { apiRequest, getApiBaseUrl } from './apiClient';

export interface ChatConversationSummary {
  _id: string;
  type: 'DIRECT' | 'GROUP' | 'TEAM' | 'PROJECT';
  name: string;
  description?: string;
  projectId?: string | null;
  teamId?: string | null;
  lastMessageAt?: string | null;
  lastMessagePreview?: string;
  lastMessageSenderName?: string;
  memberCount: number;
  unreadCount: number;
  isPinned: boolean;
  isMuted: boolean;
  myRole: 'ADMIN' | 'MEMBER';
  peerEmployeeId?: string;
  isOnline?: boolean;
}

export interface ChatLocationPayload {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  label?: string;
  address?: string;
  locationKind: 'CURRENT' | 'SELECTED';
}

export interface ChatMessageItem {
  _id: string;
  conversationId: string;
  senderEmployeeId?: string | null;
  senderName: string;
  messageType: 'TEXT' | 'ATTACHMENT' | 'TASK_CARD' | 'LOCATION' | 'SYSTEM';
  content: string;
  attachments: Array<{
    _id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  }>;
  location?: ChatLocationPayload | null;
  mentions: Array<{ employeeId: string; employeeName: string }>;
  reactions: Array<{ emoji: string; employeeId: string; employeeName: string }>;
  replyTo?: {
    _id: string;
    senderName: string;
    content: string;
  } | null;
  linkedTask?: {
    _id: string;
    taskCode: string;
    title: string;
    status: string;
    dueDate: string;
    relatedLabel?: string;
  } | null;
  isEdited: boolean;
  isDeleted: boolean;
  createdAt: string;
}

export interface ChatConversationDetails {
  conversation: {
    _id: string;
    type: 'DIRECT' | 'GROUP' | 'TEAM' | 'PROJECT';
    name: string;
    description?: string;
    isPinned: boolean;
    isMuted: boolean;
    myRole: 'ADMIN' | 'MEMBER';
  };
  members: Array<{
    employeeId: string;
    fullName: string;
    designation: string;
    role: 'ADMIN' | 'MEMBER';
    isOnline: boolean;
  }>;
  projectContext?: {
    _id: string;
    projectCode: string;
    title: string;
    clientName?: string;
    status: string;
    description?: string;
    progressPercentage?: number;
  } | null;
  linkedTasks: Array<{
    _id: string;
    taskCode: string;
    title: string;
    status: string;
    dueDate: string;
    priority: string;
  }>;
  sharedFiles: Array<{
    messageId: string;
    attachmentId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    uploadedAt: string;
    uploadedBy: string;
  }>;
  pinnedMessages: Array<{
    _id: string;
    content: string;
    senderName: string;
    createdAt: string;
  }>;
}

export async function fetchConversations(params?: {
  type?: string;
  search?: string;
  unreadOnly?: boolean;
}): Promise<{ conversations: ChatConversationSummary[] }> {
  const qs = new URLSearchParams();
  if (params?.type && params.type !== 'All') qs.set('type', params.type);
  if (params?.search) qs.set('search', params.search);
  if (params?.unreadOnly) qs.set('unreadOnly', 'true');
  return apiRequest<{ conversations: ChatConversationSummary[] }>(
    `/chat/conversations?${qs.toString()}`,
    { method: 'GET' }
  );
}

export async function createOrOpenConversation(payload: {
  type: 'DIRECT' | 'GROUP' | 'TEAM' | 'PROJECT';
  targetEmployeeId?: string;
  name?: string;
  description?: string;
  memberEmployeeIds?: string[];
  projectId?: string;
  teamId?: string;
}): Promise<{ conversationId: string }> {
  return apiRequest<{ conversationId: string }>('/chat/conversations', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchConversationDetails(
  conversationId: string
): Promise<ChatConversationDetails> {
  return apiRequest<ChatConversationDetails>(`/chat/conversations/${conversationId}`, {
    method: 'GET',
  });
}

export async function updateConversationPrefs(
  conversationId: string,
  prefs: { isPinned?: boolean; isMuted?: boolean }
) {
  return apiRequest<{ updated: boolean }>(`/chat/conversations/${conversationId}`, {
    method: 'PATCH',
    body: prefs,
  });
}

export async function fetchConversationMessages(
  conversationId: string,
  before?: string
): Promise<{ messages: ChatMessageItem[]; hasMore: boolean }> {
  const qs = new URLSearchParams();
  if (before) qs.set('before', before);
  return apiRequest<{ messages: ChatMessageItem[]; hasMore: boolean }>(
    `/chat/conversations/${conversationId}/messages?${qs.toString()}`,
    { method: 'GET' }
  );
}

export async function sendChatMessage(
  conversationId: string,
  payload: {
    content?: string;
    messageType?: 'TEXT' | 'ATTACHMENT' | 'TASK_CARD' | 'LOCATION';
    location?: ChatLocationPayload;
    replyToMessageId?: string;
    linkedTaskId?: string;
    mentions?: Array<{ employeeId: string; employeeName: string }>;
    clientRequestId?: string;
  }
) {
  return apiRequest<{ message: any }>(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: payload,
  });
}

export async function uploadChatAttachment(
  conversationId: string,
  payload: { fileName: string; mimeType: string; base64Data: string; caption?: string }
) {
  return apiRequest<{ message: any }>(`/chat/conversations/${conversationId}/attachments`, {
    method: 'POST',
    body: payload,
  });
}

export function getChatAttachmentDownloadUrl(messageId: string, attachmentId: string): string {
  return `${getApiBaseUrl()}/chat/attachments/${messageId}/${attachmentId}`;
}

export function getChatStreamUrl(): string {
  return `${getApiBaseUrl()}/chat/stream`;
}

export async function markConversationRead(conversationId: string) {
  return apiRequest<{ readAt: string }>(`/chat/conversations/${conversationId}/read`, {
    method: 'POST',
  });
}

export async function toggleMessageReaction(messageId: string, emoji: string) {
  return apiRequest<{ reactions: any[] }>(`/chat/messages/${messageId}/reactions`, {
    method: 'POST',
    body: { emoji },
  });
}

export async function editChatMessage(messageId: string, content: string) {
  return apiRequest<{ message: any }>(`/chat/messages/${messageId}`, {
    method: 'PATCH',
    body: { content },
  });
}

export async function deleteChatMessage(messageId: string) {
  return apiRequest<{ deleted: boolean }>(`/chat/messages/${messageId}`, {
    method: 'DELETE',
  });
}

export async function togglePinChatMessage(conversationId: string, messageId: string) {
  return apiRequest<{ pinned: boolean }>(`/chat/conversations/${conversationId}/pin`, {
    method: 'POST',
    body: { messageId },
  });
}

export async function sendTypingIndicator(conversationId: string, isTyping: boolean) {
  return apiRequest<{ ok: boolean }>(`/chat/conversations/${conversationId}/typing`, {
    method: 'POST',
    body: { isTyping },
  });
}

export type CallSignalType =
  | 'call_invite'
  | 'call_accept'
  | 'call_reject'
  | 'call_end'
  | 'webrtc_offer'
  | 'webrtc_answer'
  | 'webrtc_ice';

export async function sendCallSignal(
  conversationId: string,
  payload: {
    signalType: CallSignalType;
    callType?: 'audio' | 'video';
    targetEmployeeId?: string;
    data?: unknown;
  }
) {
  return apiRequest<{ deliveredTo: number }>(`/chat/conversations/${conversationId}/call-signal`, {
    method: 'POST',
    body: payload,
  });
}

export async function searchChatMessages(query: string, conversationId?: string) {
  const qs = new URLSearchParams({ q: query });
  if (conversationId) qs.set('conversationId', conversationId);
  return apiRequest<{
    results: Array<{
      _id: string;
      conversationId: string;
      senderName: string;
      content: string;
      createdAt: string;
    }>;
  }>(`/chat/search?${qs.toString()}`, { method: 'GET' });
}

export async function manageConversationMember(
  conversationId: string,
  employeeId: string,
  action: 'add' | 'remove'
) {
  if (action === 'add') {
    return apiRequest<{ success: boolean }>(`/chat/conversations/${conversationId}/members`, {
      method: 'POST',
      body: { employeeId },
    });
  }
  return apiRequest<{ success: boolean }>(
    `/chat/conversations/${conversationId}/members/${employeeId}`,
    { method: 'DELETE' }
  );
}

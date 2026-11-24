/**
 * Dream Byte Solutions — CRM Internal Chat Types
 * Phase 2 — Step 2.10 Complete Internal Chat Frontend UI
 */

export type ChatConversationType = 'DIRECT' | 'GROUP' | 'TEAM' | 'PROJECT';

export const CHAT_CONVERSATION_TYPES: readonly ChatConversationType[] = [
  'DIRECT',
  'GROUP',
  'TEAM',
  'PROJECT',
] as const;

export type ChatMemberRole = 'ADMIN' | 'MEMBER';

export interface ChatMember {
  employeeId: string;
  fullName: string;
  email?: string;
  designation?: string;
  department?: string;
  avatarUrl?: string;
  role: ChatMemberRole;
  joinedAt: string;
  lastReadMessageId?: string;
  lastReadAt?: string;
}

export interface ChatAttachment {
  id: string;
  fileName: string;
  fileSize: number; // Bytes
  formattedSize: string; // e.g. "1.8 MB"
  mimeType: string;
  previewUrl?: string; // In-memory Object URL or local SVG/data preview
  uploadedAt: string;
}

export type ChatMessageType = 'TEXT' | 'ATTACHMENT' | 'SYSTEM';

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string; // 'system' or canonical employeeId
  senderName: string;
  senderAvatar?: string;
  content: string;
  messageType: ChatMessageType;
  attachments?: ChatAttachment[];
  replyToMessageId?: string;
  isEdited?: boolean;
  createdAt: string; // ISO string
  timestamp: string; // Display string (e.g. "10:30 AM")
}

export interface ChatConversation {
  id: string;
  type: ChatConversationType;
  name: string; // Direct conversation name will resolve dynamically to the counterpart's name
  description?: string;
  avatar?: string;
  memberIds: string[];
  members: ChatMember[];
  creatorId: string;
  teamId?: string; // Optional link to TeamContext team
  teamName?: string;
  projectId?: string; // Optional link to ProjectContext project
  projectCode?: string;
  projectName?: string;
  lastMessageAt: string; // ISO string
  lastMessagePreview?: string;
  isArchived?: boolean;
  isMuted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ChatFilterCategory =
  | 'ALL'
  | 'DIRECT'
  | 'GROUP'
  | 'TEAM'
  | 'PROJECT'
  | 'UNREAD';

export const CHAT_FILTER_CATEGORIES: readonly {
  id: ChatFilterCategory;
  label: string;
}[] = [
  { id: 'ALL', label: 'All Chats' },
  { id: 'DIRECT', label: 'Direct Messages' },
  { id: 'GROUP', label: 'Groups' },
  { id: 'TEAM', label: 'Team Chats' },
  { id: 'PROJECT', label: 'Project Chats' },
  { id: 'UNREAD', label: 'Unread' },
] as const;

export interface SendMessageInput {
  conversationId: string;
  content: string;
  attachments?: ChatAttachment[];
  replyToMessageId?: string;
}

export interface CreateGroupInput {
  name: string;
  description?: string;
  participantIds: string[];
}

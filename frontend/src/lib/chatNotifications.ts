export interface ChatMessage {
  _id: string;
  conversationId: string;
  senderEmployeeId: string;
  senderName: string;
  senderAvatar?: string;
  messageType: 'TEXT' | 'ATTACHMENT' | 'TASK_CARD' | 'LOCATION' | 'SYSTEM';
  content: string;
  attachments?: Array<{
    _id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  }>;
  location?: {
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
    label?: string;
    address?: string;
    locationKind: 'CURRENT' | 'SELECTED';
  } | null;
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

export interface ChatNotification {
  message: ChatMessage;
  conversationId: string;
  conversationName?: string;
  timestamp: number;
  isActive: boolean;
}

export interface ChatNotificationState {
  activeNotification: ChatNotification | null;
  isSoundEnabled: boolean;
  lastNotifiedMessageId: string | null;
  lastNotifiedTimestamp: number;
}

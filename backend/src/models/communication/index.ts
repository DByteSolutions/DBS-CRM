import mongoose, { Schema, Types } from 'mongoose';

export interface IConversation {
  type: 'DIRECT' | 'GROUP' | 'TEAM' | 'PROJECT';
  name: string;
  description?: string;
  creatorEmployeeId: Types.ObjectId;
  teamId?: Types.ObjectId | null;
  projectId?: Types.ObjectId | null;
  directPairKey?: string;
  lastMessageAt?: Date | null;
  lastMessagePreview?: string;
  lastMessageSenderName?: string;
  pinnedMessageIds: Types.ObjectId[];
  isArchived: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const ConversationSchema = new Schema<IConversation>(
  {
    type: { type: String, required: true, enum: ['DIRECT', 'GROUP', 'TEAM', 'PROJECT'] },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 400 },
    creatorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    directPairKey: { type: String, trim: true },
    lastMessageAt: { type: Date, default: null },
    lastMessagePreview: { type: String, trim: true, maxlength: 300 },
    lastMessageSenderName: { type: String, trim: true, maxlength: 120 },
    pinnedMessageIds: { type: [Schema.Types.ObjectId], ref: 'Message', default: [] },
    isArchived: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'conversations' }
);

ConversationSchema.index(
  { directPairKey: 1 },
  {
    name: 'uniq_direct_conversation_pair',
    unique: true,
    partialFilterExpression: {
      type: 'DIRECT',
      directPairKey: { $exists: true, $type: 'string' },
      isDeleted: false,
    },
  }
);
ConversationSchema.index({ lastMessageAt: -1 }, { name: 'idx_conversation_last_message' });
ConversationSchema.index({ projectId: 1, type: 1 }, { name: 'idx_conversation_project' });
ConversationSchema.index({ teamId: 1, type: 1 }, { name: 'idx_conversation_team' });

export interface IConversationMember {
  conversationId: Types.ObjectId;
  employeeId: Types.ObjectId;
  role: 'ADMIN' | 'MEMBER';
  joinedAt: Date;
  removedAt?: Date | null;
  lastReadAt?: Date | null;
  isPinned: boolean;
  isMuted: boolean;
}

const ConversationMemberSchema = new Schema<IConversationMember>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    role: { type: String, enum: ['ADMIN', 'MEMBER'], default: 'MEMBER' },
    joinedAt: { type: Date, default: Date.now },
    removedAt: { type: Date, default: null },
    lastReadAt: { type: Date, default: null },
    isPinned: { type: Boolean, default: false },
    isMuted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'conversation_members' }
);

ConversationMemberSchema.index(
  { conversationId: 1, employeeId: 1 },
  { name: 'uniq_conversation_member', unique: true }
);
ConversationMemberSchema.index({ employeeId: 1 }, { name: 'idx_conversation_member_employee' });

export interface IMessageLocation {
  latitude: number;
  longitude: number;
  accuracyMeters?: number | null;
  label?: string;
  address?: string;
  locationKind: 'CURRENT' | 'SELECTED';
}

export interface IMessage {
  conversationId: Types.ObjectId;
  senderEmployeeId?: Types.ObjectId | null;
  senderName?: string;
  messageType: 'TEXT' | 'ATTACHMENT' | 'TASK_CARD' | 'LOCATION' | 'SYSTEM';
  content: string;
  attachments: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
  }>;
  location?: IMessageLocation | null;
  mentions: Array<{
    employeeId: Types.ObjectId;
    employeeName: string;
  }>;
  reactions: Array<{
    emoji: string;
    employeeId: Types.ObjectId;
    employeeName: string;
  }>;
  linkedTaskId?: Types.ObjectId | null;
  replyToMessageId?: Types.ObjectId | null;
  clientRequestId?: string;
  isEdited: boolean;
  editedAt?: Date | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const MessageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    senderEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    senderName: { type: String, trim: true },
    messageType: { type: String, enum: ['TEXT', 'ATTACHMENT', 'TASK_CARD', 'LOCATION', 'SYSTEM'], default: 'TEXT' },
    content: { type: String, required: true, trim: true, maxlength: 4000 },
    attachments: {
      type: [
        {
          fileName: { type: String, required: true },
          mimeType: { type: String, required: true },
          sizeBytes: { type: Number, required: true, min: 1 },
          storageKey: { type: String, required: true },
        },
      ],
      default: [],
    },
    location: {
      type: {
        latitude: { type: Number, required: true, min: -90, max: 90 },
        longitude: { type: Number, required: true, min: -180, max: 180 },
        accuracyMeters: { type: Number, min: 0, default: null },
        label: { type: String, trim: true, maxlength: 200 },
        address: { type: String, trim: true, maxlength: 500 },
        locationKind: { type: String, enum: ['CURRENT', 'SELECTED'], required: true },
      },
      default: null,
    },
    mentions: {
      type: [
        {
          employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
          employeeName: { type: String, required: true },
        },
      ],
      default: [],
    },
    reactions: {
      type: [
        {
          emoji: { type: String, required: true },
          employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
          employeeName: { type: String, required: true },
        },
      ],
      default: [],
    },
    linkedTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    replyToMessageId: { type: Schema.Types.ObjectId, ref: 'Message', default: null },
    clientRequestId: { type: String, trim: true },
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'messages' }
);

MessageSchema.index({ conversationId: 1, createdAt: -1 }, { name: 'idx_message_conv_time' });
MessageSchema.index(
  { conversationId: 1, clientRequestId: 1 },
  {
    name: 'uniq_message_client_req',
    unique: true,
    partialFilterExpression: { clientRequestId: { $exists: true, $type: 'string' } },
  }
);

export interface IMessageReceipt {
  messageId: Types.ObjectId;
  conversationId: Types.ObjectId;
  employeeId: Types.ObjectId;
  readAt: Date;
}

const MessageReceiptSchema = new Schema<IMessageReceipt>(
  {
    messageId: { type: Schema.Types.ObjectId, ref: 'Message', required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    readAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true, collection: 'message_receipts' }
);

MessageReceiptSchema.index(
  { messageId: 1, employeeId: 1 },
  { name: 'uniq_message_receipt_member', unique: true }
);

export const ConversationModel =
  mongoose.models.Conversation ||
  mongoose.model<IConversation>('Conversation', ConversationSchema);
export const ConversationMemberModel =
  mongoose.models.ConversationMember ||
  mongoose.model<IConversationMember>('ConversationMember', ConversationMemberSchema);
export const MessageModel =
  mongoose.models.Message || mongoose.model<IMessage>('Message', MessageSchema);
export const MessageReceiptModel =
  mongoose.models.MessageReceipt ||
  mongoose.model<IMessageReceipt>('MessageReceipt', MessageReceiptSchema);

export * from './emailLog.model.js';
export * from './emailSettings.model.js';

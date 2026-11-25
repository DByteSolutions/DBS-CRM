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

export interface IConversationMember {
  conversationId: Types.ObjectId;
  employeeId: Types.ObjectId;
  role: 'ADMIN' | 'MEMBER';
  joinedAt: Date;
  lastReadAt?: Date | null;
}

const ConversationMemberSchema = new Schema<IConversationMember>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    role: { type: String, enum: ['ADMIN', 'MEMBER'], default: 'MEMBER' },
    joinedAt: { type: Date, default: Date.now },
    lastReadAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'conversation_members' }
);

ConversationMemberSchema.index(
  { conversationId: 1, employeeId: 1 },
  { name: 'uniq_conversation_member', unique: true }
);
ConversationMemberSchema.index({ employeeId: 1 }, { name: 'idx_conversation_member_employee' });

export interface IMessage {
  conversationId: Types.ObjectId;
  senderEmployeeId?: Types.ObjectId | null;
  messageType: 'TEXT' | 'ATTACHMENT' | 'SYSTEM';
  content: string;
  attachments: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
  }>;
  replyToMessageId?: Types.ObjectId | null;
  isEdited: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const MessageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    senderEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    messageType: { type: String, enum: ['TEXT', 'ATTACHMENT', 'SYSTEM'], default: 'TEXT' },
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
    replyToMessageId: { type: Schema.Types.ObjectId, ref: 'Message', default: null },
    isEdited: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'messages' }
);

MessageSchema.index({ conversationId: 1, createdAt: -1 }, { name: 'idx_message_conv_time' });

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

import mongoose, { Schema, Types } from 'mongoose';
import { ISO_DATE_VALIDATOR, SAFE_PAISE_VALIDATOR } from '../../validators/modelValidators.js';

export interface IProject {
  projectCode: string;
  title: string;
  description?: string;
  projectType:
    | 'Web Development'
    | 'Mobile Applications'
    | 'CRM Implementation'
    | 'IT Consulting'
    | 'Maintenance & Support'
    | 'Others';
  clientId: Types.ObjectId;
  clientName?: string;
  originatingDealId?: Types.ObjectId | null;
  projectManagerId: Types.ObjectId;
  projectManagerName?: string;
  status:
    | 'Planning'
    | 'In Progress'
    | 'At Risk'
    | 'Completed'
    | 'On Hold'
    | 'Cancelled'
    | 'Planned'
    | 'Active'
    | 'Review';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  health: 'On Track' | 'Needs Attention' | 'Overdue' | 'Completed';
  currency: 'INR';
  budgetPaise: number;
  estimatedCostPaise?: number;
  actualCostPaise?: number;
  startDate: string;
  deadline: string;
  progressPercentage: number;
  tasksCompleted: number;
  tasksTotal: number;
  requirements?: string[];
  teamMembers?: Array<{
    employeeId: Types.ObjectId;
    name: string;
    role: string;
    allocatedHoursPerWeek: number;
    avatarUrl?: string;
  }>;
  milestones?: Array<{
    milestoneId: string;
    title: string;
    dueDate: string;
    status: 'Planned' | 'In Progress' | 'Completed';
    progressPercentage?: number;
    deliverablesCount?: number;
    completedAt?: Date | null;
  }>;
  tasks?: Array<{
    taskId: string;
    taskCode: string;
    title: string;
    phase?: string;
    itemType?: 'Phase' | 'Task' | 'Milestone';
    status: 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Completed';
    priority: 'Urgent' | 'High' | 'Medium' | 'Low';
    assignedToName?: string;
    assignedToInitials?: string;
    startDate?: string;
    dueDate?: string;
    durationDays?: number;
    progressPercentage?: number;
    checklistCompleted?: number;
    checklistTotal?: number;
    blockedReason?: string;
    dependencies?: string[];
    estimatedHours?: number;
  }>;
  documents?: Array<{
    docId: string;
    name: string;
    fileUrl: string;
    fileType?: string;
    fileSizeBytes?: number;
    uploadedByName: string;
    uploadedAt: Date;
  }>;
  activities?: Array<{
    activityId: string;
    type: 'started' | 'assigned' | 'milestone' | 'status' | 'task_overdue' | 'task_completed' | 'client_approval' | 'general';
    title: string;
    description: string;
    timestamp: Date;
    authorName: string;
    authorInitials: string;
    authorRole: string;
  }>;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const ProjectSchema = new Schema<IProject>(
  {
    projectCode: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true },
    projectType: {
      type: String,
      required: true,
      enum: [
        'Web Development',
        'Mobile Applications',
        'CRM Implementation',
        'IT Consulting',
        'Maintenance & Support',
        'Others',
      ],
      default: 'Web Development',
    },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    clientName: { type: String, trim: true },
    originatingDealId: { type: Schema.Types.ObjectId, ref: 'Deal', default: null },
    projectManagerId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    projectManagerName: { type: String, trim: true },
    status: {
      type: String,
      required: true,
      enum: [
        'Planning',
        'In Progress',
        'At Risk',
        'Completed',
        'On Hold',
        'Cancelled',
        'Planned',
        'Active',
        'Review',
      ],
      default: 'Planning',
    },
    priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
    health: {
      type: String,
      enum: ['On Track', 'Needs Attention', 'Overdue', 'Completed'],
      default: 'On Track',
    },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    budgetPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR, default: 0 },
    estimatedCostPaise: { type: Number, default: 0 },
    actualCostPaise: { type: Number, default: 0 },
    startDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    deadline: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    progressPercentage: { type: Number, min: 0, max: 100, default: 0 },
    tasksCompleted: { type: Number, default: 0 },
    tasksTotal: { type: Number, default: 0 },
    requirements: { type: [String], default: [] },
    teamMembers: {
      type: [
        {
          employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
          name: { type: String, required: true, trim: true },
          role: { type: String, required: true, trim: true },
          allocatedHoursPerWeek: { type: Number, default: 20 },
          avatarUrl: { type: String },
        },
      ],
      default: [],
    },
    milestones: {
      type: [
        {
          milestoneId: { type: String, required: true },
          title: { type: String, required: true, trim: true },
          dueDate: { type: String, required: true },
          status: { type: String, enum: ['Planned', 'In Progress', 'Completed'], default: 'Planned' },
          progressPercentage: { type: Number, default: 0 },
          deliverablesCount: { type: Number, default: 0 },
          completedAt: { type: Date, default: null },
        },
      ],
      default: [],
    },
    tasks: {
      type: [
        {
          taskId: { type: String, required: true },
          taskCode: { type: String, required: true },
          title: { type: String, required: true, trim: true },
          phase: { type: String },
          itemType: { type: String, enum: ['Phase', 'Task', 'Milestone'], default: 'Task' },
          status: {
            type: String,
            enum: ['To Do', 'In Progress', 'In Review', 'Blocked', 'Completed'],
            default: 'To Do',
          },
          priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
          assignedToName: { type: String },
          assignedToInitials: { type: String },
          startDate: { type: String },
          dueDate: { type: String },
          durationDays: { type: Number },
          progressPercentage: { type: Number, default: 0 },
          checklistCompleted: { type: Number, default: 0 },
          checklistTotal: { type: Number, default: 0 },
          blockedReason: { type: String },
          dependencies: { type: [String], default: [] },
          estimatedHours: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    documents: {
      type: [
        {
          docId: { type: String, required: true },
          name: { type: String, required: true },
          fileUrl: { type: String, required: true },
          fileType: { type: String },
          fileSizeBytes: { type: Number },
          uploadedByName: { type: String, required: true },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    activities: {
      type: [
        {
          activityId: { type: String, required: true },
          type: {
            type: String,
            enum: [
              'started',
              'assigned',
              'milestone',
              'status',
              'task_overdue',
              'task_completed',
              'client_approval',
              'general',
            ],
            default: 'general',
          },
          title: { type: String, required: true },
          description: { type: String, required: true },
          timestamp: { type: Date, default: Date.now },
          authorName: { type: String, required: true },
          authorInitials: { type: String, required: true },
          authorRole: { type: String, required: true },
        },
      ],
      default: [],
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'projects' }
);

ProjectSchema.index(
  { projectCode: 1 },
  { name: 'uniq_active_project_code', unique: true, partialFilterExpression: { isDeleted: false } }
);
ProjectSchema.index(
  { originatingDealId: 1 },
  {
    name: 'uniq_project_originating_deal',
    unique: true,
    partialFilterExpression: { originatingDealId: { $exists: true, $type: 'objectId' }, isDeleted: false },
  }
);
ProjectSchema.index({ projectManagerId: 1, status: 1 }, { name: 'idx_project_pm_status' });
ProjectSchema.index({ clientId: 1 }, { name: 'idx_project_client' });

export interface IProjectMember {
  projectId: Types.ObjectId;
  employeeId: Types.ObjectId;
  projectRole: string;
  allocatedHoursPerWeek: number;
}

const ProjectMemberSchema = new Schema<IProjectMember>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    projectRole: { type: String, required: true, trim: true },
    allocatedHoursPerWeek: { type: Number, min: 0, max: 60, default: 20 },
  },
  { timestamps: true, collection: 'project_members' }
);

ProjectMemberSchema.index(
  { projectId: 1, employeeId: 1 },
  { name: 'uniq_project_employee_member', unique: true }
);

export interface IProjectMilestone {
  projectId: Types.ObjectId;
  title: string;
  dueDate: string;
  status: 'Planned' | 'In Progress' | 'Completed';
  deliverables: Array<{
    title: string;
    isRequired: boolean;
    isCompleted: boolean;
    completedAt?: Date | null;
  }>;
  completedAt?: Date | null;
}

const ProjectMilestoneSchema = new Schema<IProjectMilestone>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    dueDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    status: {
      type: String,
      enum: ['Planned', 'In Progress', 'Completed'],
      default: 'Planned',
    },
    deliverables: {
      type: [
        {
          title: { type: String, required: true, trim: true },
          isRequired: { type: Boolean, default: true },
          isCompleted: { type: Boolean, default: false },
          completedAt: { type: Date, default: null },
        },
      ],
      default: [],
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'project_milestones' }
);

// Invariant: Milestone cannot be marked Completed while required deliverables remain unfinished
ProjectMilestoneSchema.pre('validate', function () {
  if (this.status === 'Completed') {
    const hasIncompleteRequired = this.deliverables.some(
      (d) => d.isRequired && !d.isCompleted
    );
    if (hasIncompleteRequired) {
      throw new Error(
        'Milestone cannot be completed while required deliverables remain unfinished.'
      );
    }
  }
});

ProjectMilestoneSchema.index({ projectId: 1, dueDate: 1 }, { name: 'idx_milestone_project_due' });

export interface ITask {
  taskCode: string;
  title: string;
  description?: string;
  assignedTo: Types.ObjectId;
  assignedToName?: string;
  createdByEmployeeId: Types.ObjectId;
  createdByEmployeeName?: string;
  status: 'To Do' | 'In Progress' | 'In Review' | 'Completed' | 'Cancelled';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  taskType: 'Follow-up Call' | 'Meeting' | 'Demo' | 'Email' | 'To-Do' | 'Project Task';
  category:
    | 'Lead Follow-up'
    | 'Deal Negotiation'
    | 'Client Check-in'
    | 'Project Deliverable'
    | 'Research & Prospecting'
    | 'Internal Operation';
  startDate?: string;
  dueDate: string;
  dueTime?: string;
  relatedEntity?: {
    entityType: 'Lead' | 'Deal' | 'Client' | 'Project' | 'Prospect' | 'General';
    entityId?: Types.ObjectId | null;
    label?: string;
  };
  projectId?: Types.ObjectId | null;
  milestoneId?: string | null;
  participants?: Array<{
    employeeId: Types.ObjectId;
    employeeName: string;
  }>;
  reminder?: {
    enabled: boolean;
    minutesBefore?: number;
    scheduledAt?: Date;
    deliveredAt?: Date;
    status: 'pending' | 'delivered' | 'failed' | 'cancelled';
  };
  recurrence?: {
    enabled: boolean;
    frequency: 'daily' | 'weekly' | 'monthly' | 'none';
    interval?: number;
    seriesId?: string;
    nextOccurrenceAt?: Date;
  };
  completedAt?: Date | null;
  completedByEmployeeId?: Types.ObjectId | null;
  completedByEmployeeName?: string;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const TaskSchema = new Schema<ITask>(
  {
    taskCode: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    assignedToName: { type: String, trim: true },
    createdByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    createdByEmployeeName: { type: String, trim: true },
    status: {
      type: String,
      required: true,
      enum: ['To Do', 'In Progress', 'In Review', 'Completed', 'Cancelled'],
      default: 'To Do',
    },
    priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
    taskType: {
      type: String,
      required: true,
      enum: ['Follow-up Call', 'Meeting', 'Demo', 'Email', 'To-Do', 'Project Task'],
      default: 'To-Do',
    },
    category: {
      type: String,
      enum: [
        'Lead Follow-up',
        'Deal Negotiation',
        'Client Check-in',
        'Project Deliverable',
        'Research & Prospecting',
        'Internal Operation',
      ],
      default: 'Internal Operation',
    },
    startDate: { type: String, validate: ISO_DATE_VALIDATOR },
    dueDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    dueTime: { type: String, trim: true },
    relatedEntity: {
      entityType: {
        type: String,
        enum: ['Lead', 'Deal', 'Client', 'Project', 'Prospect', 'General'],
        default: 'General',
      },
      entityId: { type: Schema.Types.ObjectId, default: null },
      label: { type: String, trim: true },
    },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    milestoneId: { type: String, trim: true },
    participants: [
      {
        employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
        employeeName: { type: String, required: true, trim: true },
      },
    ],
    reminder: {
      enabled: { type: Boolean, default: false },
      minutesBefore: { type: Number, min: 0 },
      scheduledAt: { type: Date },
      deliveredAt: { type: Date },
      status: {
        type: String,
        enum: ['pending', 'delivered', 'failed', 'cancelled'],
        default: 'pending',
      },
    },
    recurrence: {
      enabled: { type: Boolean, default: false },
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'monthly', 'none'],
        default: 'none',
      },
      interval: { type: Number, min: 1 },
      seriesId: { type: String, trim: true },
      nextOccurrenceAt: { type: Date },
    },
    completedAt: { type: Date, default: null },
    completedByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    completedByEmployeeName: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'tasks' }
);

TaskSchema.index(
  { taskCode: 1 },
  { name: 'uniq_active_task_code', unique: true, partialFilterExpression: { isDeleted: false } }
);
TaskSchema.index({ assignedTo: 1, dueDate: 1, status: 1 }, { name: 'idx_task_assignee_due_status' });
TaskSchema.index({ status: 1, dueDate: 1 }, { name: 'idx_task_status_due' });
TaskSchema.index({ taskType: 1, status: 1 }, { name: 'idx_task_type_status' });
TaskSchema.index({ 'relatedEntity.entityType': 1, 'relatedEntity.entityId': 1 }, { name: 'idx_task_related_entity' });
TaskSchema.index({ projectId: 1, status: 1 }, { name: 'idx_task_project_status' });
TaskSchema.index({ 'reminder.enabled': 1, 'reminder.scheduledAt': 1 }, { name: 'idx_task_reminder_schedule' });
TaskSchema.index({ 'recurrence.seriesId': 1 }, { name: 'idx_task_recurrence_series' });
TaskSchema.index({ createdByEmployeeId: 1, status: 1 }, { name: 'idx_task_creator_status' });

export interface ITaskComment {
  taskId: Types.ObjectId;
  authorEmployeeId: Types.ObjectId;
  message: string;
}

const TaskCommentSchema = new Schema<ITaskComment>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true },
    authorEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true, collection: 'task_comments' }
);

TaskCommentSchema.index({ taskId: 1, createdAt: 1 }, { name: 'idx_task_comment_thread' });

export interface ICalendarEvent {
  title: string;
  eventType:
    | 'Meeting'
    | 'Client Call'
    | 'Lead Follow-up'
    | 'Deal Follow-up'
    | 'Team Meeting'
    | 'Task Deadline'
    | 'Project Deadline'
    | 'Project Milestone'
    | 'General Reminder';
  status: 'Scheduled' | 'Completed' | 'Cancelled' | 'Rescheduled';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  ownerEmployeeId: Types.ObjectId;
  participantEmployeeIds: Types.ObjectId[];
  isAllDay: boolean;
  startAt: Date;
  endAt: Date;
  visibility: 'Private' | 'Team' | 'Organization';
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const CalendarEventSchema = new Schema<ICalendarEvent>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    eventType: {
      type: String,
      required: true,
      enum: [
        'Meeting',
        'Client Call',
        'Lead Follow-up',
        'Deal Follow-up',
        'Team Meeting',
        'Task Deadline',
        'Project Deadline',
        'Project Milestone',
        'General Reminder',
      ],
    },
    status: {
      type: String,
      enum: ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'],
      default: 'Scheduled',
    },
    priority: { type: String, enum: ['Urgent', 'High', 'Medium', 'Low'], default: 'Medium' },
    ownerEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    participantEmployeeIds: { type: [Schema.Types.ObjectId], ref: 'Employee', default: [] },
    isAllDay: { type: Boolean, default: false },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    visibility: { type: String, enum: ['Private', 'Team', 'Organization'], default: 'Team' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'calendar_events' }
);

CalendarEventSchema.index({ ownerEmployeeId: 1, startAt: 1 }, { name: 'idx_calendar_owner_start' });
CalendarEventSchema.index(
  { participantEmployeeIds: 1, startAt: 1 },
  { name: 'idx_calendar_participant_start' }
);

export interface INotification {
  recipientEmployeeId: Types.ObjectId;
  category: string;
  title: string;
  message: string;
  dedupKey?: string;
  isRead: boolean;
  readAt?: Date | null;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipientEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    category: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    dedupKey: { type: String, trim: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'notifications' }
);

NotificationSchema.index(
  { recipientEmployeeId: 1, isRead: 1, createdAt: -1 },
  { name: 'idx_notification_recipient_unread' }
);
NotificationSchema.index(
  { dedupKey: 1 },
  {
    name: 'uniq_notification_dedup',
    unique: true,
    partialFilterExpression: { dedupKey: { $exists: true, $type: 'string' } },
  }
);

export const ProjectModel =
  mongoose.models.Project || mongoose.model<IProject>('Project', ProjectSchema);
export const ProjectMemberModel =
  mongoose.models.ProjectMember ||
  mongoose.model<IProjectMember>('ProjectMember', ProjectMemberSchema);
export const ProjectMilestoneModel =
  mongoose.models.ProjectMilestone ||
  mongoose.model<IProjectMilestone>('ProjectMilestone', ProjectMilestoneSchema);
export const TaskModel = mongoose.models.Task || mongoose.model<ITask>('Task', TaskSchema);
export const TaskCommentModel =
  mongoose.models.TaskComment || mongoose.model<ITaskComment>('TaskComment', TaskCommentSchema);
export const CalendarEventModel =
  mongoose.models.CalendarEvent ||
  mongoose.model<ICalendarEvent>('CalendarEvent', CalendarEventSchema);
export const NotificationModel =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', NotificationSchema);

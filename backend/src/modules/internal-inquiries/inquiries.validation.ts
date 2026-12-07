import { z } from 'zod';
import { objectIdSchema } from '../../api/contracts/filtering.js';
import {
  INQUIRY_CATEGORIES,
  INQUIRY_PRIORITIES,
  INQUIRY_STATUSES,
} from '../../models/communication/inquiry.model.js';

export const createInquiryBodySchema = z
  .object({
    title: z.string().trim().min(3, 'Subject must be at least 3 characters').max(200),
    category: z.enum(INQUIRY_CATEGORIES),
    description: z.string().trim().min(5, 'Description is required').max(5000),
    priority: z.enum(INQUIRY_PRIORITIES).default('MEDIUM'),
    department: z.string().trim().min(1).max(100).default('General'),
    assignedTeamId: objectIdSchema.nullable().optional(),
    assignedTeamName: z.string().trim().max(120).optional(),
    projectId: objectIdSchema.nullable().optional(),
    relatedEmployeeId: objectIdSchema.nullable().optional(),
    dueAt: z.string().trim().max(40).optional().or(z.literal('')),
    approvalRequired: z.boolean().default(false),
    linkedRequestId: z.string().trim().max(64).optional(),
    saveAsDraft: z.boolean().default(false),
  })
  .strict();

export const updateInquiryBodySchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    category: z.enum(INQUIRY_CATEGORIES).optional(),
    description: z.string().trim().min(5).max(5000).optional(),
    priority: z.enum(INQUIRY_PRIORITIES).optional(),
    department: z.string().trim().min(1).max(100).optional(),
    assignedTeamId: objectIdSchema.nullable().optional(),
    assignedTeamName: z.string().trim().max(120).optional(),
    dueAt: z.string().trim().max(40).nullable().optional(),
    approvalRequired: z.boolean().optional(),
  })
  .strict();

export const listInquiriesQuerySchema = z.object({
  tab: z.enum(['me', 'team', 'all', 'assigned', 'approvals', 'closed']).default('me'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(6),
  search: z.string().trim().max(100).optional(),
  status: z.enum(INQUIRY_STATUSES).optional(),
  approvalStatus: z.string().trim().max(40).optional(),
  category: z.string().trim().max(100).optional(),
  priority: z.enum(INQUIRY_PRIORITIES).optional(),
  department: z.string().trim().max(100).optional(),
  teamId: objectIdSchema.optional(),
  raisedByRole: z.string().trim().max(40).optional(),
  sortBy: z.enum(['latest', 'oldest', 'due_soon', 'priority']).default('latest'),
});

export const assignInquiryBodySchema = z
  .object({
    assignedTeamId: objectIdSchema.nullable().optional(),
    assignedTeamName: z.string().trim().max(120).optional(),
    assignedUserId: objectIdSchema.nullable().optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const addInquiryMessageBodySchema = z
  .object({
    message: z.string().trim().min(1).max(2000),
  })
  .strict();

export const inquiryReasonBodySchema = z
  .object({
    reason: z.string().trim().min(2, 'Reason is required').max(1000),
  })
  .strict();

export const resolveInquiryBodySchema = z
  .object({
    resolutionSummary: z.string().trim().min(3, 'Resolution summary is required').max(2000),
    rootCauseAction: z.string().trim().max(2000).optional(),
  })
  .strict();

export const uploadInquiryAttachmentBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(200),
    mimeType: z.string().trim().min(1).max(120),
    fileBase64: z.string().min(4).max(36 * 1024 * 1024),
  })
  .strict();

export const bulkInquiryActionBodySchema = z
  .object({
    inquiryIds: z.array(objectIdSchema).min(1).max(30),
    action: z.enum(['CLOSE', 'ARCHIVE', 'ASSIGN_TEAM']),
    assignedTeamId: objectIdSchema.optional(),
    assignedTeamName: z.string().trim().max(120).optional(),
  })
  .strict();

export type CreateInquiryBody = z.infer<typeof createInquiryBodySchema>;
export type UpdateInquiryBody = z.infer<typeof updateInquiryBodySchema>;
export type ListInquiriesQuery = z.infer<typeof listInquiriesQuerySchema>;
export type AssignInquiryBody = z.infer<typeof assignInquiryBodySchema>;
export type ResolveInquiryBody = z.infer<typeof resolveInquiryBodySchema>;
export type UploadInquiryAttachmentBody = z.infer<typeof uploadInquiryAttachmentBodySchema>;
export type BulkInquiryActionBody = z.infer<typeof bulkInquiryActionBodySchema>;

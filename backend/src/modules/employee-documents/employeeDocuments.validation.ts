import { z } from 'zod';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

export const listEmployeeDocumentsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  employeeId: z.string().regex(OBJECT_ID_RE).optional(),
  category: z.string().trim().max(120).optional(),
  verificationStatus: z
    .enum(['Not Provided', 'Pending Review', 'Verified', 'Rejected', 'Expired'])
    .optional(),
  expiryState: z
    .enum(['expiring_soon', 'expired', 'no_expiry', 'valid', 'expiring_7', 'expiring_30', 'expiring_60'])
    .optional(),
  department: z.string().trim().max(100).optional(),
  confidentialityLevel: z.enum(['Confidential', 'Strictly Restricted']).optional(),
  uploadedFrom: z.string().regex(ISO_DATE_RE).optional(),
  uploadedTo: z.string().regex(ISO_DATE_RE).optional(),
  expiryFrom: z.string().regex(ISO_DATE_RE).optional(),
  expiryTo: z.string().regex(ISO_DATE_RE).optional(),
  sortBy: z.enum(['createdAt', 'title', 'expiryDate', 'verificationStatus']).optional(),
  sortDirection: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const uploadEmployeeDocumentBodySchema = z.object({
  employeeId: z.string().regex(OBJECT_ID_RE, 'Valid employeeId is required.'),
  category: z.string().trim().min(2).max(120),
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(500).optional(),
  confidentialityLevel: z.enum(['Confidential', 'Strictly Restricted']).optional(),
  issueDate: z.string().regex(ISO_DATE_RE).optional(),
  expiryDate: z.string().regex(ISO_DATE_RE).optional(),
  replacesDocumentId: z.string().regex(OBJECT_ID_RE).optional(),
  fileName: z.string().trim().min(1).max(220),
  mimeType: z.string().trim().min(1).max(160),
  contentBase64: z.string().min(8),
});

export const verifyDocumentBodySchema = z.object({
  notes: z.string().trim().max(1000).optional(),
  expectedVersion: z.number().int().min(1).optional(),
});

export const rejectDocumentBodySchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters.').max(1000),
  expectedVersion: z.number().int().min(1).optional(),
});

export const requestReplacementBodySchema = z.object({
  reason: z.string().trim().min(3, 'Replacement reason is required.').max(500),
});

export const replaceDocumentBodySchema = z.object({
  fileName: z.string().trim().min(1).max(220),
  mimeType: z.string().trim().min(1).max(160),
  contentBase64: z.string().min(8),
  issueDate: z.string().regex(ISO_DATE_RE).optional(),
  expiryDate: z.string().regex(ISO_DATE_RE).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateExpiryBodySchema = z.object({
  expiryDate: z.string().regex(ISO_DATE_RE).nullable(),
  notes: z.string().trim().max(500).optional(),
});

export const changeCategoryBodySchema = z.object({
  category: z.string().trim().min(2).max(120),
});

export const bulkDocumentsActionBodySchema = z.object({
  documentIds: z.array(z.string().regex(OBJECT_ID_RE)).min(1).max(100),
  action: z.enum(['verify', 'change_category', 'archive']),
  category: z.string().trim().min(2).max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const createDocumentTypeBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional(),
  requiredForEnrollment: z.boolean().optional(),
  expiryRequired: z.boolean().optional(),
  verificationRequired: z.boolean().optional(),
  allowedFileTypes: z.array(z.string().trim().min(1).max(16)).min(1).max(10).optional(),
  maxFileSizeMb: z.coerce.number().int().min(1).max(25).optional(),
  retentionClassification: z.enum(['Standard HR', 'Statutory', 'Permanent']).optional(),
  isActive: z.boolean().optional(),
});

export const updateDocumentTypeBodySchema = createDocumentTypeBodySchema.partial();

export const listDocumentActivityQuerySchema = z.object({
  employeeId: z.string().regex(OBJECT_ID_RE).optional(),
  documentId: z.string().regex(OBJECT_ID_RE).optional(),
  actionType: z.string().trim().max(60).optional(),
  fromDate: z.string().regex(ISO_DATE_RE).optional(),
  toDate: z.string().regex(ISO_DATE_RE).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

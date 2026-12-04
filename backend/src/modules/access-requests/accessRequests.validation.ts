import { z } from 'zod';
import { objectIdSchema } from '../../api/contracts/filtering.js';

export const createAccessRequestBodySchema = z.object({
  requestedRoleId: objectIdSchema,
  requestedModules: z.array(z.string().trim().min(1).max(64)).max(50).default([]),
  justification: z.string().trim().min(10, 'Justification must be at least 10 characters.').max(1000),
});

export const reviewAccessRequestBodySchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

export const listAccessRequestsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['Pending', 'Approved', 'Rejected', 'ChangesRequested']).optional(),
  search: z.string().trim().max(100).optional(),
  department: z.string().trim().max(100).optional(),
});

export type CreateAccessRequestBody = z.infer<typeof createAccessRequestBodySchema>;
export type ReviewAccessRequestBody = z.infer<typeof reviewAccessRequestBodySchema>;
export type ListAccessRequestsQuery = z.infer<typeof listAccessRequestsQuerySchema>;

import { z } from 'zod';
import { objectIdSchema } from '../../api/contracts/filtering.js';

export const ACCOUNT_STATUSES = [
  'INVITED',
  'ACTIVE',
  'SUSPENDED',
  'DEACTIVATED',
] as const;

export const PROVISIONABLE_ROLES = [
  'SALES_MANAGER',
  'PROJECT_MANAGER',
  'EMPLOYEE',
  'HR',
  'FINANCE',
] as const;

export const listAccountsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  search: z.string().trim().max(100).optional(),
  status: z.enum(ACCOUNT_STATUSES).optional(),
  department: z.string().trim().max(100).optional(),
  roleCode: z.string().trim().max(64).optional(),
  lockedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const provisionAccountBodySchema = z.object({
  employeeId: objectIdSchema,
  primaryRole: z.enum(PROVISIONABLE_ROLES).default('EMPLOYEE'),
});

export const updateAccountStatusBodySchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED', 'UNLOCKED']),
  reason: z
    .string()
    .trim()
    .min(5, 'Administrative reason must be at least 5 characters.')
    .max(300),
});

export const revokeAccountSessionsBodySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3)
    .max(300)
    .optional()
    .default('Administrative session revocation'),
});

export const updateAccountRoleBodySchema = z.object({
  roleId: objectIdSchema,
  reason: z
    .string()
    .trim()
    .min(5, 'Administrative reason must be at least 5 characters.')
    .max(300),
});

export const deleteAccountBodySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Administrative reason must be at least 5 characters.')
    .max(300),
});

export type ListAccountsQuery = z.infer<typeof listAccountsQuerySchema>;
export type ProvisionAccountBody = z.infer<typeof provisionAccountBodySchema>;
export type UpdateAccountStatusBody = z.infer<typeof updateAccountStatusBodySchema>;
export type RevokeAccountSessionsBody = z.infer<typeof revokeAccountSessionsBodySchema>;
export type UpdateAccountRoleBody = z.infer<typeof updateAccountRoleBodySchema>;
export type DeleteAccountBody = z.infer<typeof deleteAccountBodySchema>;

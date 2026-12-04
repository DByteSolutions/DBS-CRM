import { z } from 'zod';
import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULE_IDS,
  PERMISSION_SCOPES,
  PermissionAction,
  PermissionScope,
  SENSITIVE_PERMISSIONS,
  SensitivePermission,
} from '@dream-byte/shared';
import { objectIdSchema } from '../../api/contracts/filtering.js';

const VALID_MODULES = new Set<string>(PERMISSION_MODULE_IDS);

export const modulePermissionGrantSchema = z.object({
  actions: z
    .array(
      z.enum(
        PERMISSION_ACTIONS as unknown as [PermissionAction, ...PermissionAction[]]
      )
    )
    .max(PERMISSION_ACTIONS.length),
  scope: z.enum(
    PERMISSION_SCOPES as unknown as [PermissionScope, ...PermissionScope[]]
  ),
});

export const permissionsMapSchema = z
  .record(z.string(), modulePermissionGrantSchema)
  .superRefine((obj, ctx) => {
    for (const key of Object.keys(obj)) {
      if (!VALID_MODULES.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `Unknown permission module '${key}'.`,
        });
      }
    }
  });

export const sensitiveGrantsSchema = z.array(
  z.enum(
    SENSITIVE_PERMISSIONS as unknown as [
      SensitivePermission,
      ...SensitivePermission[],
    ]
  )
);

export const listRolesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  type: z.enum(['System', 'Custom']).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createRoleBodySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9][A-Z0-9_-]{1,62}$/,
      'Role code must be 2-63 uppercase alphanumeric, underscore, or hyphen characters.'
    )
    .optional(),
  name: z.string().trim().min(2, 'Role name must be at least 2 characters.').max(100),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters.')
    .max(500),
  category: z.string().trim().min(2).max(60).optional().default('Custom'),
  status: z.enum(['Active', 'Inactive']).optional().default('Active'),
  templateRoleId: objectIdSchema.optional(),
  permissions: permissionsMapSchema.optional().default({}),
  sensitiveGrants: sensitiveGrantsSchema.optional().default([]),
});

export const updateRoleBodySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  permissions: permissionsMapSchema.optional(),
  sensitiveGrants: sensitiveGrantsSchema.optional(),
  reason: z.string().trim().min(3).max(300).optional(),
});

export const duplicateRoleBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9_-]{1,62}$/)
    .optional(),
  description: z.string().trim().min(5).max(500).optional(),
});

export const updateRoleStatusBodySchema = z.object({
  status: z.enum(['Active', 'Inactive']),
  reason: z.string().trim().min(3).max(300).optional(),
});

export const listRoleAssignmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  employeeId: objectIdSchema.optional(),
  roleId: objectIdSchema.optional(),
  status: z.enum(['Active', 'Revoked']).optional().default('Active'),
});

export const createRoleAssignmentBodySchema = z.object({
  employeeId: objectIdSchema,
  roleId: objectIdSchema,
  isPrimary: z.boolean().optional().default(false),
});

export type ListRolesQuery = z.infer<typeof listRolesQuerySchema>;
export type CreateRoleBody = z.infer<typeof createRoleBodySchema>;
export type UpdateRoleBody = z.infer<typeof updateRoleBodySchema>;
export type DuplicateRoleBody = z.infer<typeof duplicateRoleBodySchema>;
export type UpdateRoleStatusBody = z.infer<typeof updateRoleStatusBodySchema>;
export type ListRoleAssignmentsQuery = z.infer<typeof listRoleAssignmentsQuerySchema>;
export type CreateRoleAssignmentBody = z.infer<typeof createRoleAssignmentBodySchema>;

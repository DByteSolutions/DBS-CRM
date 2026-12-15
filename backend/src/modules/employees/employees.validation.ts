import { z } from 'zod';
import { PERMISSION_ACTIONS, PERMISSION_SCOPES } from '@dream-byte/shared';
import { objectIdSchema } from '../../api/contracts/filtering.js';

export const EMPLOYEE_DEPARTMENTS = [
  'Development',
  'Sales & Business Development',
  'Design',
  'Project Operations',
  'Human Resources',
  'Finance',
] as const;

export const EMPLOYMENT_STATUSES = [
  'Active',
  'Probation',
  'Notice Period',
  'Inactive',
  'Exited',
] as const;

export const listEmployeesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  search: z.string().trim().max(100).optional(),
  department: z.string().trim().min(2).max(120).optional(),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  hasAccount: z.enum(['true', 'false']).optional(),
  teamId: objectIdSchema.optional(),
  roleCode: z.string().trim().max(40).optional(),
  hrStatus: z.enum(['Enrolled', 'Not Enrolled']).optional(),
  reportingManagerId: objectIdSchema.optional(),
});

export const updateEmployeeDirectoryBodySchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    workPhone: z.string().trim().max(32).optional(),
    designation: z.string().trim().min(2).max(120).optional(),
    location: z.string().trim().min(2).max(120).optional(),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
    skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    reportingManagerId: objectIdSchema.nullable().optional(),
  })
  .strict();

export const bulkUpdateEmployeeStatusBodySchema = z
  .object({
    employeeIds: z.array(objectIdSchema).min(1).max(50),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES),
  })
  .strict();

export const bulkUpdateEmployeeTeamBodySchema = z
  .object({
    employeeIds: z.array(objectIdSchema).min(1).max(50),
    teamId: objectIdSchema,
  })
  .strict();

export const createEmployeeBodySchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    workEmail: z
      .string()
      .trim()
      .toLowerCase()
      .email('A valid work email is required')
      .max(254),
    workPhone: z.string().trim().max(32).optional(),
    designation: z.string().trim().min(2, 'Designation is required').max(120),
    department: z.string().trim().min(2, 'Department is required').max(120),
    teamId: objectIdSchema.nullable().optional(),
    reportingManagerId: objectIdSchema.nullable().optional(),
    location: z.string().trim().min(2, 'Work location is required').max(120).default('Gurugram'),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).default('Active'),
    joinDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'joinDate must be in YYYY-MM-DD format')
      .optional(),
    createAccount: z.boolean().default(true),
  })
  .strict();

export const upsertHrRecordBodySchema = z
  .object({
    employmentStatus: z
      .enum(['Active', 'Probation', 'Notice Period', 'Inactive', 'Exited'])
      .default('Active'),
    workArrangement: z.enum(['In Office', 'Remote', 'Hybrid']).default('In Office'),
    leaveStatus: z
      .enum(['No Recorded Leave', 'On Approved Leave'])
      .default('No Recorded Leave'),
    employmentType: z
      .enum(['Full-time Permanent', 'Full-time Contract', 'Part-time', 'Internship'])
      .default('Full-time Permanent'),
    dateOfJoining: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateOfJoining must be in YYYY-MM-DD format'),
    probationEndDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'probationEndDate must be in YYYY-MM-DD format')
      .optional()
      .or(z.literal('')),
    exitDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'exitDate must be in YYYY-MM-DD format')
      .optional()
      .or(z.literal('')),
    noticePeriodDays: z.coerce.number().int().min(0).max(180).default(60),
    workLocation: z.string().trim().min(1).max(120).default('Gurugram'),
    annualCtcINR: z.coerce.number().min(0).default(0),
    monthlyGrossINR: z.coerce.number().min(0).default(0),
  })
  .strict();

export type UpsertHrRecordBody = z.infer<typeof upsertHrRecordBodySchema>;
export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;
export type CreateEmployeeBody = z.infer<typeof createEmployeeBodySchema>;
export type UpdateEmployeeDirectoryBody = z.infer<
  typeof updateEmployeeDirectoryBodySchema
>;
export type BulkUpdateEmployeeStatusBody = z.infer<
  typeof bulkUpdateEmployeeStatusBodySchema
>;
export type BulkUpdateEmployeeTeamBody = z.infer<
  typeof bulkUpdateEmployeeTeamBodySchema
>;

export const updateEmployeeAdminProfileBodySchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    workEmail: z.string().trim().toLowerCase().email().max(254).optional(),
    workPhone: z.string().trim().max(32).optional(),
    alternatePhone: z.string().trim().max(32).optional(),
    dateOfBirth: z.string().trim().max(32).optional(),
    gender: z.string().trim().max(32).optional(),
    address: z
      .object({
        line1: z.string().trim().max(200).optional(),
        line2: z.string().trim().max(200).optional(),
        city: z.string().trim().max(100).optional(),
        state: z.string().trim().max(100).optional(),
        pinCode: z.string().trim().max(20).optional(),
        country: z.string().trim().max(100).optional(),
      })
      .optional(),
    department: z.string().trim().min(2).max(120).optional(),
    designation: z.string().trim().min(2).max(120).optional(),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
    workArrangement: z.enum(['In Office', 'Remote', 'Hybrid']).optional(),
    employmentType: z
      .enum([
        'Full-time Permanent',
        'Full-time Contract',
        'Part-time',
        'Internship',
        'Contract',
        'Intern',
        'Consultant',
      ])
      .optional(),
    location: z.string().trim().max(120).optional(),
    joinDate: z.string().trim().max(32).optional(),
    skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    reportingManagerId: objectIdSchema.nullable().optional(),
    teamId: objectIdSchema.nullable().optional(),
  })
  .strict();

export const uploadEmployeeAvatarBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(200),
    mimeType: z.string().trim().min(1).max(64),
    fileBase64: z.string().min(8).max(4 * 1024 * 1024),
  })
  .strict();

export const updateEmployeePermissionsBodySchema = z
  .object({
    primaryRoleCode: z.string().trim().min(2).max(80),
    additionalRoleCodes: z.array(z.string().trim().min(2).max(80)).max(10).optional(),
    customModuleOverrides: z
      .record(
        z.string(),
        z.object({
          actions: z.array(z.enum(PERMISSION_ACTIONS)),
          scope: z.enum(PERMISSION_SCOPES),
        })
      )
      .optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export const resetEmployeePasswordBodySchema = z
  .object({
    mode: z.enum(['temporary_password', 'reset_link']),
    temporaryPassword: z.string().min(10).max(128).optional(),
    forceChangeOnNextLogin: z.boolean().optional(),
    revokeActiveSessions: z.boolean().optional(),
    notifyEmployee: z.boolean().optional(),
  })
  .strict();

export const deactivateEmployeeBodySchema = z
  .object({
    reason: z.string().trim().min(2, 'Deactivation reason is required').max(200),
    effectiveDate: z.string().trim().max(32).optional(),
    notes: z.string().trim().max(1000).optional(),
    employmentStatus: z.enum(['Inactive', 'Exited']).optional(),
  })
  .strict();

export const reactivateEmployeeBodySchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export type UpdateEmployeeAdminProfileBody = z.infer<
  typeof updateEmployeeAdminProfileBodySchema
>;
export type UploadEmployeeAvatarBody = z.infer<typeof uploadEmployeeAvatarBodySchema>;
export type UpdateEmployeePermissionsBody = z.infer<
  typeof updateEmployeePermissionsBodySchema
>;
export type ResetEmployeePasswordBody = z.infer<typeof resetEmployeePasswordBodySchema>;
export type DeactivateEmployeeBody = z.infer<typeof deactivateEmployeeBodySchema>;
export type ReactivateEmployeeBody = z.infer<typeof reactivateEmployeeBodySchema>;

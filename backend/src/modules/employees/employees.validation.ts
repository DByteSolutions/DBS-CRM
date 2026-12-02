import { z } from 'zod';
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
  department: z.enum(EMPLOYEE_DEPARTMENTS).optional(),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  hasAccount: z.enum(['true', 'false']).optional(),
});

export const updateEmployeeDirectoryBodySchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    workPhone: z.string().trim().max(32).optional(),
    designation: z.string().trim().min(2).max(120).optional(),
    location: z.string().trim().min(2).max(120).optional(),
    skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    reportingManagerId: objectIdSchema.nullable().optional(),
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
    department: z.enum(EMPLOYEE_DEPARTMENTS),
    teamId: objectIdSchema.nullable().optional(),
    reportingManagerId: objectIdSchema.nullable().optional(),
    location: z.string().trim().min(2, 'Work location is required').max(120).default('Gurugram'),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).default('Active'),
    joinDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'joinDate must be in YYYY-MM-DD format')
      .optional(),
  })
  .strict();

export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;
export type CreateEmployeeBody = z.infer<typeof createEmployeeBodySchema>;
export type UpdateEmployeeDirectoryBody = z.infer<
  typeof updateEmployeeDirectoryBodySchema
>;

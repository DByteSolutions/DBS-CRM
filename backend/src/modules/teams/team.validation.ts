import { z } from 'zod';
import { objectIdSchema } from '../../api/contracts/filtering.js';

export const listTeamsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['Active', 'Inactive', 'All']).optional(),
  parentTeamId: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sortBy: z
    .enum(['name', 'code', 'department', 'createdAt', 'updatedAt'])
    .optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export type ListTeamsQuery = z.infer<typeof listTeamsQuerySchema>;

export const createTeamBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(40).optional(),
  department: z.string().trim().min(2).max(120),
  parentTeamId: objectIdSchema.optional().or(z.literal('')),
  leadEmployeeId: objectIdSchema.optional().or(z.literal('')),
  description: z.string().trim().max(500).optional(),
  memberEmployeeIds: z.array(objectIdSchema).optional(),
  workdayTemplateId: objectIdSchema.optional().or(z.literal('')),
  holidayCalendarId: objectIdSchema.optional().or(z.literal('')),
  defaultDashboardId: z.string().trim().max(120).optional(),
  smartViewIds: z.array(z.string().trim().max(120)).optional(),
  isActive: z.boolean().optional(),
});

export type CreateTeamBody = z.infer<typeof createTeamBodySchema>;

export const updateTeamBodySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  department: z.string().trim().min(2).max(120).optional(),
  parentTeamId: objectIdSchema.optional().or(z.literal('')),
  leadEmployeeId: objectIdSchema.optional().or(z.literal('')),
  description: z.string().trim().max(500).optional(),
  workdayTemplateId: objectIdSchema.optional().or(z.literal('')),
  holidayCalendarId: objectIdSchema.optional().or(z.literal('')),
  defaultDashboardId: z.string().trim().max(120).optional().or(z.literal('')),
  smartViewIds: z.array(z.string().trim().max(120)).optional(),
  isActive: z.boolean().optional(),
  version: z.coerce.number().int().min(1).optional(),
});

export type UpdateTeamBody = z.infer<typeof updateTeamBodySchema>;

export const addMembersBodySchema = z.object({
  employeeIds: z.array(objectIdSchema).min(1),
});

export type AddMembersBody = z.infer<typeof addMembersBodySchema>;

export const transferMemberBodySchema = z.object({
  employeeId: objectIdSchema,
  fromTeamId: objectIdSchema,
  toTeamId: objectIdSchema,
});

export type TransferMemberBody = z.infer<typeof transferMemberBodySchema>;

export const setTeamLeadBodySchema = z.object({
  employeeId: objectIdSchema,
});

export type SetTeamLeadBody = z.infer<typeof setTeamLeadBodySchema>;

export const setReportingManagerBodySchema = z.object({
  reportingManagerId: objectIdSchema.or(z.literal('')),
});

export type SetReportingManagerBody = z.infer<typeof setReportingManagerBodySchema>;

export const createWorkdayTemplateBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  timezone: z.string().trim().min(2).max(80).optional(),
  workingDays: z.array(z.number().int().min(0).max(6)).min(1),
  weeklyOffDays: z.array(z.number().int().min(0).max(6)).optional(),
  workdayStart: z.string().trim().min(4).max(8),
  workdayEnd: z.string().trim().min(4).max(8),
  breakDurationMinutes: z.number().int().min(0).max(180).optional(),
  description: z.string().trim().max(300).optional(),
});

export type CreateWorkdayTemplateBody = z.infer<typeof createWorkdayTemplateBodySchema>;

export const updateWorkdayTemplateBodySchema = createWorkdayTemplateBodySchema.partial();

export type UpdateWorkdayTemplateBody = z.infer<typeof updateWorkdayTemplateBodySchema>;

export const createHolidayCalendarBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  year: z.coerce.number().int().min(2020).max(2100),
  holidayIds: z.array(objectIdSchema).optional(),
  description: z.string().trim().max(300).optional(),
});

export type CreateHolidayCalendarBody = z.infer<typeof createHolidayCalendarBodySchema>;

export const updateHolidayCalendarBodySchema = createHolidayCalendarBodySchema.partial();

export type UpdateHolidayCalendarBody = z.infer<typeof updateHolidayCalendarBodySchema>;

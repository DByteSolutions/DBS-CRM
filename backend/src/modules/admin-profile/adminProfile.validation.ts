import { z } from 'zod';

export const updateAdminProfileBodySchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120).optional(),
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
  })
  .strict();

export const uploadImageAssetBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(200),
    mimeType: z.string().trim().min(1).max(64),
    fileBase64: z.string().min(8).max(4 * 1024 * 1024),
  })
  .strict();

export const changeAdminPasswordBodySchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: z.string().min(10, 'New password must be at least 10 characters').max(128),
    confirmPassword: z.string().min(10).max(128),
    revokeOtherSessions: z.boolean().default(true),
  })
  .strict();

export const verifyAdminMfaBodySchema = z
  .object({
    code: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit authenticator code'),
  })
  .strict();

export const disableAdminMfaBodySchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    code: z.string().trim().min(6).max(16),
  })
  .strict();

export const updateSecurityPreferencesBodySchema = z
  .object({
    notifyNewLogins: z.boolean().optional(),
    requireMfaAllLogins: z.boolean().optional(),
    recoveryEmail: z.string().trim().toLowerCase().email().max(254).optional().or(z.literal('')),
    recoveryPhone: z.string().trim().max(32).optional(),
    currentPasswordForRecovery: z.string().min(1).max(128).optional(),
  })
  .strict();

export const updateAdminPreferencesBodySchema = z
  .object({
    notifications: z
      .object({
        enabled: z.boolean().optional(),
        projectTaskUpdates: z.boolean().optional(),
        teamEmployeeUpdates: z.boolean().optional(),
        systemSecurityAlerts: z.boolean().optional(),
      })
      .optional(),
    emailAlerts: z
      .object({
        dailySummary: z.boolean().optional(),
        projectUpdates: z.boolean().optional(),
        employeeHrUpdates: z.boolean().optional(),
        securityAlerts: z.boolean().optional(),
      })
      .optional(),
    inApp: z
      .object({
        mentionsAssignments: z.boolean().optional(),
        approvalsRequests: z.boolean().optional(),
        announcements: z.boolean().optional(),
      })
      .optional(),
    display: z
      .object({
        language: z.string().trim().min(2).max(60).optional(),
        timezone: z.literal('Asia/Kolkata').optional(),
        dateFormat: z.enum(['DD MMM, YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD']).optional(),
        currencyDisplay: z.literal('INR').optional(),
        theme: z.enum(['light', 'dark', 'system']).optional(),
      })
      .optional(),
    dashboardDefault: z
      .enum(['/dashboard', '/tasks', '/projects', '/team'])
      .optional(),
    tableDensity: z.enum(['comfortable', 'standard', 'compact']).optional(),
  })
  .strict();

export const updatePortalSettingsBodySchema = z
  .object({
    organizationName: z.string().trim().min(2).max(120).optional(),
    portalName: z.string().trim().min(2).max(120).optional(),
    supportEmail: z.string().trim().toLowerCase().email().max(254).optional(),
    phone: z.string().trim().min(5).max(32).optional(),
    businessAddress: z.string().trim().min(4).max(300).optional(),
    website: z.string().trim().max(200).optional().or(z.literal('')),
  })
  .strict();

export const listAdminLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(5),
  result: z.enum(['ALL', 'ALLOWED', 'DENIED']).optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
  search: z.string().trim().max(100).optional(),
});

export type UpdateAdminProfileBody = z.infer<typeof updateAdminProfileBodySchema>;
export type UploadImageAssetBody = z.infer<typeof uploadImageAssetBodySchema>;
export type ChangeAdminPasswordBody = z.infer<typeof changeAdminPasswordBodySchema>;
export type VerifyAdminMfaBody = z.infer<typeof verifyAdminMfaBodySchema>;
export type DisableAdminMfaBody = z.infer<typeof disableAdminMfaBodySchema>;
export type UpdateSecurityPreferencesBody = z.infer<typeof updateSecurityPreferencesBodySchema>;
export type UpdateAdminPreferencesBody = z.infer<typeof updateAdminPreferencesBodySchema>;
export type UpdatePortalSettingsBody = z.infer<typeof updatePortalSettingsBodySchema>;
export type ListAdminLogsQuery = z.infer<typeof listAdminLogsQuerySchema>;

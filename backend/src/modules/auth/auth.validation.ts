import { z } from 'zod';

export const loginBodySchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid work email address.')
    .max(254),
  password: z
    .string()
    .min(1, 'Password is required.')
    .max(128, 'Password exceeds maximum allowed length.'),
  rememberMe: z.boolean().optional().default(false),
  totpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Authenticator code must be 6 digits.')
    .optional(),
  backupCode: z.string().trim().min(6).max(32).optional(),
});

export const verifyMfaEnrollmentBodySchema = z.object({
  totpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Authenticator code must be 6 digits.'),
});

export type LoginBody = z.infer<typeof loginBodySchema>;

export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
});

export const validateSetupTokenBodySchema = z.object({
  token: z.string().trim().min(16, 'Setup token is invalid.').max(256),
});

export const setupAccountBodySchema = z.object({
  token: z.string().trim().min(16, 'Setup token is invalid.').max(256),
  newPassword: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(128, 'Password exceeds maximum allowed length.'),
});

export const forgotPasswordBodySchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address.')
    .max(254),
});

export const resetPasswordBodySchema = z.object({
  token: z.string().trim().min(16, 'Reset token is invalid.').max(256),
  newPassword: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(128, 'Password exceeds maximum allowed length.'),
});

export const validateResetTokenBodySchema = z.object({
  token: z.string().trim().min(16, 'Reset token is invalid.').max(256),
});

export type ValidateSetupTokenBody = z.infer<typeof validateSetupTokenBodySchema>;
export type SetupAccountBody = z.infer<typeof setupAccountBodySchema>;
export type ForgotPasswordBody = z.infer<typeof forgotPasswordBodySchema>;
export type ResetPasswordBody = z.infer<typeof resetPasswordBodySchema>;
export type ValidateResetTokenBody = z.infer<typeof validateResetTokenBodySchema>;

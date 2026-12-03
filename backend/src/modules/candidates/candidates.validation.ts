import { z } from 'zod';
import { objectIdSchema } from '../../api/contracts/filtering.js';

export const CANDIDATE_SOURCES = [
  'Company Website',
  'LinkedIn',
  'Naukri',
  'Indeed',
  'Employee Referral',
  'Recruitment Agency',
  'Direct Application',
  'Email',
  'Job Fair',
  'Other',
] as const;

export const CANDIDATE_STAGES = [
  'New',
  'Screening',
  'Shortlisted',
  'Interview',
  'Offered',
  'Hired',
  'Rejected',
  'Archived',
] as const;

export const CANDIDATE_AVAILABILITY = ['Available', 'Notice Period', 'Not Available'] as const;

export const ALLOWED_RESUME_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const listCandidatesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  minExp: z.coerce.number().min(0).max(60).optional(),
  maxExp: z.coerce.number().min(0).max(60).optional(),
  skills: z.string().trim().max(300).optional(),
  skillsMode: z.enum(['ANY', 'ALL']).default('ANY'),
  source: z.enum(CANDIDATE_SOURCES).optional(),
  stage: z.enum(CANDIDATE_STAGES).optional(),
  location: z.string().trim().max(120).optional(),
  availability: z.enum(CANDIDATE_AVAILABILITY).optional(),
  poolId: objectIdSchema.optional(),
  hasResume: z.enum(['true', 'false']).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'experienceYears', 'fullName']).default('createdAt'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const createCandidateBodySchema = z
  .object({
    fullName: z.string().trim().min(2).max(140),
    email: z.string().trim().toLowerCase().email().max(254),
    phone: z.string().trim().min(7).max(24),
    targetRole: z.string().trim().min(2).max(140),
    source: z.enum(CANDIDATE_SOURCES).default('Direct Application'),
    stage: z.enum(CANDIDATE_STAGES).default('New'),
    skills: z.array(z.string().trim().min(1).max(50)).max(30).default([]),
    experienceYears: z.coerce.number().min(0).max(60).default(0),
    expectedCtcPaise: z.coerce.number().int().min(0).optional(),
    noticePeriod: z.string().trim().max(60).default('30 Days'),
    location: z.string().trim().max(140).default('Bengaluru, KA'),
    availability: z.enum(CANDIDATE_AVAILABILITY).default('Available'),
    currentCompany: z.string().trim().max(140).optional(),
    education: z.string().trim().max(200).optional(),
    linkedinUrl: z.string().trim().max(300).optional(),
    portfolioUrl: z.string().trim().max(300).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    recruiterNotes: z.string().trim().max(2000).optional(),
    consentRecorded: z.boolean().default(false),
    consentBasis: z.string().trim().max(160).optional(),
    talentPoolId: objectIdSchema.optional(),
    allowDuplicateOverride: z.boolean().default(false),
  })
  .strict();

export const updateCandidateBodySchema = createCandidateBodySchema.partial().strict();

export const updateCandidateStageBodySchema = z
  .object({
    stage: z.enum(CANDIDATE_STAGES),
    summary: z.string().trim().max(500).optional(),
  })
  .strict();

export const addCandidateNoteBodySchema = z
  .object({
    summary: z.string().trim().min(2).max(1000),
  })
  .strict();

export const uploadResumeBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(200),
    mimeType: z.enum(ALLOWED_RESUME_MIME_TYPES),
    contentBase64: z.string().min(8),
  })
  .strict();

export const bulkImportResumesBodySchema = z
  .object({
    files: z
      .array(
        z.object({
          fileName: z.string().trim().min(1).max(200),
          mimeType: z.string().trim().min(1).max(150),
          contentBase64: z.string().min(4),
          fullName: z.string().trim().max(140).optional(),
          email: z.string().trim().toLowerCase().email().optional(),
          phone: z.string().trim().max(24).optional(),
          targetRole: z.string().trim().max(140).optional(),
          source: z.enum(CANDIDATE_SOURCES).default('Direct Application'),
        })
      )
      .min(1)
      .max(25),
  })
  .strict();

export const bulkCandidatesActionBodySchema = z
  .object({
    candidateIds: z.array(objectIdSchema).min(1).max(50),
    action: z.enum(['stage', 'pool', 'archive']),
    stage: z.enum(CANDIDATE_STAGES).optional(),
    talentPoolId: objectIdSchema.optional(),
  })
  .strict();

export const createTalentPoolBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(400).optional(),
    roleFocus: z.string().trim().max(120).optional(),
    skills: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
    visibility: z.enum(['Private', 'Team', 'Organization']).default('Team'),
  })
  .strict();

export const poolMembershipBodySchema = z
  .object({
    candidateId: objectIdSchema,
  })
  .strict();

export const createSavedViewBodySchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    visibility: z.enum(['Private', 'Shared']).default('Private'),
    filters: z.record(z.string(), z.unknown()),
  })
  .strict();

export type ListCandidatesQuery = z.infer<typeof listCandidatesQuerySchema>;
export type CreateCandidateBody = z.infer<typeof createCandidateBodySchema>;
export type UpdateCandidateBody = z.infer<typeof updateCandidateBodySchema>;
export type UpdateCandidateStageBody = z.infer<typeof updateCandidateStageBodySchema>;
export type UploadResumeBody = z.infer<typeof uploadResumeBodySchema>;
export type BulkImportResumesBody = z.infer<typeof bulkImportResumesBodySchema>;
export type BulkCandidatesActionBody = z.infer<typeof bulkCandidatesActionBodySchema>;
export type CreateTalentPoolBody = z.infer<typeof createTalentPoolBodySchema>;
export type CreateSavedViewBody = z.infer<typeof createSavedViewBodySchema>;

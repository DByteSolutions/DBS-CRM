import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });

const logLevels = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
const SAFE_DB_NAME_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_REPLICA_SET_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    FRONTEND_ORIGIN: z.string().min(1).default('http://localhost:3000'),
    LOG_LEVEL: z.enum(logLevels).default('info'),
    BODY_LIMIT: z.string().min(1).default('1mb'),
    TRUST_PROXY: z
      .string()
      .default('false')
      .transform((val) => {
        if (val === 'true') return true;
        if (val === 'false') return false;
        const num = Number(val);
        return Number.isNaN(num) ? val : num;
      }),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),
    ENABLE_OPENAPI_DOCS: z
      .string()
      .default('false')
      .transform((val) => val === 'true'),
    OFFICE_NETWORK_ATTENDANCE_ENABLED: z
      .string()
      .default('false')
      .transform((val) => val === 'true'),
    INTERNAL_PROXY_SECRET: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),

    // MongoDB Configuration (Step 3.3)
    MONGODB_URI: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    MONGODB_DATABASE: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    MONGODB_REPLICA_SET: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    MONGODB_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(10000),
    MONGODB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(10000),
    MONGODB_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(20),
    MONGODB_REQUIRE_REPLICA_SET: z
      .string()
      .default('true')
      .transform((val) => val !== 'false'),

    // Authentication & Session Policy (Step 3.6)
    SESSION_SECRET: z.string().optional(),
    ENCRYPTION_KEY: z.string().optional(),
    SESSION_COOKIE_NAME: z.string().min(1).default('dbs_session'),
    CSRF_COOKIE_NAME: z.string().min(1).default('dbs_csrf'),
    // Set to 0 to disable the timeout entirely (session stays valid until manual logout).
    SESSION_IDLE_TIMEOUT_MINUTES: z.coerce.number().int().min(0).max(1440).default(60),
    SESSION_ADMIN_IDLE_TIMEOUT_MINUTES: z.coerce.number().int().min(0).max(1440).default(30),
    SESSION_ABSOLUTE_LIFETIME_HOURS: z.coerce.number().int().min(0).max(720).default(12),
    SESSION_REMEMBER_ME_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    SESSION_ACTIVITY_THROTTLE_SECONDS: z.coerce.number().int().min(0).max(3600).default(120),

    // Meta (Facebook / Instagram) Lead Ads Webhook Configuration
    META_VERIFY_TOKEN: z.string().default('dreambyte_meta_secret_2026'),
    META_PAGE_ACCESS_TOKEN: z.string().optional(),
    META_APP_SECRET: z.string().optional(),

    // Email / SMTP Configuration (Nodemailer)
    // Credentials stay server-side only; never exposed via API responses.
    EMAIL_ENABLED: z
      .string()
      .default('false')
      .transform((val) => val === 'true'),
    SMTP_HOST: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: z
      .string()
      .default('false')
      .transform((val) => val === 'true'),
    SMTP_REQUIRE_TLS: z
      .string()
      .default('true')
      .transform((val) => val !== 'false'),
    SMTP_USER: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    SMTP_PASSWORD: z
      .string()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    MAIL_FROM_NAME: z.string().trim().min(1).max(120).default('Dream Byte Solutions CRM'),
    MAIL_FROM_ADDRESS: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    MAIL_REPLY_TO: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    EMAIL_MAX_RETRIES: z.coerce.number().int().min(0).max(10).default(3),
    EMAIL_TEST_MODE: z
      .string()
      .default('false')
      .transform((val) => val === 'true'),
    // Maximum outbound email submissions per rolling hour (provider safety).
    EMAIL_SEND_RATE_LIMIT_PER_HOUR: z.coerce.number().int().min(1).max(1000).default(60),
    EMAIL_WORKER_POLL_INTERVAL_MS: z.coerce.number().int().min(2000).max(120000).default(15000),
    EMAIL_WORKER_BATCH_SIZE: z.coerce.number().int().min(1).max(25).default(5),

    // IMAP "append to Sent folder" — files a copy of each outbound message into
    // the sender mailbox after successful SMTP delivery. Credentials may fall
    // back to the SMTP account when IMAP_USER/IMAP_PASSWORD are unset.
    EMAIL_APPEND_TO_SENT: z
      .string()
      .default('true')
      .transform((val) => val !== 'false'),
    IMAP_HOST: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    IMAP_PORT: z.coerce.number().int().min(1).max(65535).default(993),
    IMAP_SECURE: z
      .string()
      .default('true')
      .transform((val) => val !== 'false'),
    IMAP_USER: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    IMAP_PASSWORD: z
      .string()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    IMAP_SENT_FOLDER: z.string().trim().min(1).max(200).default('Sent'),
  })
  .superRefine((data, ctx) => {
    const origins = data.FRONTEND_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean);

    if (origins.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FRONTEND_ORIGIN'],
        message: 'At least one allowed FRONTEND_ORIGIN must be configured.',
      });
    }

    if (origins.includes('*')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FRONTEND_ORIGIN'],
        message: 'Wildcard (*) origin is prohibited when credentials are enabled.',
      });
    }

    if (data.MONGODB_URI !== undefined) {
      if (
        !data.MONGODB_URI.startsWith('mongodb://') &&
        !data.MONGODB_URI.startsWith('mongodb+srv://')
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI must start with mongodb:// or mongodb+srv://.',
        });
      }
    }

    if (data.MONGODB_DATABASE !== undefined && !SAFE_DB_NAME_PATTERN.test(data.MONGODB_DATABASE)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_DATABASE'],
        message: 'MONGODB_DATABASE must be 1-64 alphanumeric, underscore, or hyphen characters.',
      });
    }

    if (
      data.MONGODB_REPLICA_SET !== undefined &&
      !SAFE_REPLICA_SET_PATTERN.test(data.MONGODB_REPLICA_SET)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_REPLICA_SET'],
        message: 'MONGODB_REPLICA_SET must be 1-64 alphanumeric, underscore, or hyphen characters.',
      });
    }
  });

export type ParsedEnv = z.infer<typeof envSchema> & {
  FRONTEND_ORIGINS: string[];
};

export function parseEnv(rawEnv: Record<string, string | undefined> = process.env): ParsedEnv {
  const parsed = envSchema.parse(rawEnv);
  const origins = parsed.FRONTEND_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return {
    ...parsed,
    FRONTEND_ORIGINS: origins,
  };
}

export const env: ParsedEnv = parseEnv(process.env);

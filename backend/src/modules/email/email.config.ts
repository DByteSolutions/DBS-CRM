import { env } from '../../config/env.js';
import { ServiceUnavailableError, ValidationError } from '../../errors/AppError.js';

export interface EmailTransportConfig {
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  user?: string;
  password?: string;
  fromName: string;
  fromAddress?: string;
  replyTo?: string;
  enabled: boolean;
  testMode: boolean;
  maxRetries: number;
}

const SMTP_HOST_PATTERN =
  /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;
const IPV4_PATTERN = /^(\d{1,3}\.){3}\d{1,3}$/;
const EMAIL_PATTERN = /^[^\s@<>"'(),;:\\[\]]+@[^\s@<>"'(),;:\\[\]]+\.[^\s@<>"'(),;:\\[\]]{2,}$/;

export function isValidEmailAddress(value: string): boolean {
  return typeof value === 'string' && value.length <= 254 && EMAIL_PATTERN.test(value.trim());
}

export function isEmailEnabled(): boolean {
  return env.EMAIL_ENABLED === true;
}

/**
 * Returns the validated SMTP transport configuration derived exclusively
 * from server-side environment variables. Throws when email is enabled but
 * the configuration is incomplete or unsafe.
 */
export function getEmailTransportConfig(): EmailTransportConfig {
  if (!env.EMAIL_ENABLED) {
    throw new ServiceUnavailableError(
      'Email service is disabled. Set EMAIL_ENABLED=true and configure SMTP environment variables.'
    );
  }

  if (!env.SMTP_HOST) {
    throw new ServiceUnavailableError('SMTP_HOST is not configured.');
  }

  const host = env.SMTP_HOST.trim();
  const isIp = IPV4_PATTERN.test(host);
  if (!isIp && !SMTP_HOST_PATTERN.test(host)) {
    throw new ValidationError('SMTP_HOST is not a valid hostname or IPv4 address.');
  }

  if (!env.MAIL_FROM_ADDRESS || !isValidEmailAddress(env.MAIL_FROM_ADDRESS)) {
    throw new ServiceUnavailableError(
      'MAIL_FROM_ADDRESS is not configured or is not a valid email address.'
    );
  }

  if (env.SMTP_PORT === 465 && env.SMTP_SECURE !== true) {
    throw new ValidationError(
      'SMTP_PORT 465 requires SMTP_SECURE=true (implicit TLS).'
    );
  }
  if (env.SMTP_PORT === 587 && env.SMTP_SECURE === true) {
    throw new ValidationError(
      'SMTP_PORT 587 uses STARTTLS; set SMTP_SECURE=false and SMTP_REQUIRE_TLS=true.'
    );
  }

  return {
    host,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    requireTLS: env.SMTP_REQUIRE_TLS,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    fromName: env.MAIL_FROM_NAME,
    fromAddress: env.MAIL_FROM_ADDRESS,
    replyTo: env.MAIL_REPLY_TO,
    enabled: env.EMAIL_ENABLED,
    testMode: env.EMAIL_TEST_MODE,
    maxRetries: env.EMAIL_MAX_RETRIES,
  };
}

export interface ImapSentConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  sentFolder: string;
}

/**
 * Returns the IMAP configuration used to file a copy of each outbound message
 * into the sender mailbox's Sent folder. Returns null when the feature is
 * disabled or credentials are unavailable — callers treat this as a no-op.
 */
export function getImapSentConfig(): ImapSentConfig | null {
  if (!env.EMAIL_APPEND_TO_SENT || !env.EMAIL_ENABLED) {
    return null;
  }
  const host = env.IMAP_HOST ?? env.SMTP_HOST;
  const user = env.IMAP_USER ?? env.SMTP_USER;
  const password = env.IMAP_PASSWORD ?? env.SMTP_PASSWORD;
  if (!host || !user || !password) {
    return null;
  }
  return {
    host: host.trim(),
    port: env.IMAP_PORT,
    secure: env.IMAP_SECURE,
    user,
    password,
    sentFolder: env.IMAP_SENT_FOLDER,
  };
}

/**
 * Safe, non-secret view of the configuration for admin status endpoints.
 * Never includes the SMTP password or full credentials.
 */
export function getEmailProviderLabel(host?: string | null): string {
  const h = (host ?? '').toLowerCase();
  if (h.includes('hostinger')) return 'Hostinger Business Email';
  if (h.includes('titan')) return 'Titan Email';
  if (h.includes('gmail') || h.includes('google')) return 'Google Workspace';
  if (h.includes('outlook') || h.includes('office365')) return 'Microsoft 365';
  return 'SMTP';
}

export function getEmailConfigurationStatus() {
  const configured = env.EMAIL_ENABLED === true;
  return {
    enabled: env.EMAIL_ENABLED,
    configured,
    provider: 'SMTP' as const,
    providerLabel: getEmailProviderLabel(env.SMTP_HOST),
    host: env.SMTP_HOST ?? null,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    requireTLS: env.SMTP_REQUIRE_TLS,
    tlsMode: env.SMTP_SECURE
      ? 'implicit-tls'
      : env.SMTP_REQUIRE_TLS
        ? 'starttls-required'
        : 'plaintext',
    authConfigured: Boolean(env.SMTP_USER && env.SMTP_PASSWORD),
    user: env.SMTP_USER ?? null,
    fromName: env.MAIL_FROM_NAME,
    fromAddress: env.MAIL_FROM_ADDRESS ?? null,
    replyTo: env.MAIL_REPLY_TO ?? null,
    testMode: env.EMAIL_TEST_MODE,
    maxRetries: env.EMAIL_MAX_RETRIES,
    sendRateLimitPerHour: env.EMAIL_SEND_RATE_LIMIT_PER_HOUR,
  };
}

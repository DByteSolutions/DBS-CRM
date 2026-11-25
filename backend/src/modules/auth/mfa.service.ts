import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { InternalServerError } from '../../errors/AppError.js';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const TOTP_WINDOW_STEPS = 1;

export function encodeBase32(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Buffer {
  const cleaned = input.replace(/=+$/g, '').toUpperCase().replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new Error('Invalid Base32 character.');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

function getAes256Key(): Buffer {
  const configured = env.ENCRYPTION_KEY?.trim();
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }

  if (env.NODE_ENV === 'production') {
    throw new InternalServerError(
      'ENCRYPTION_KEY must be configured in production for MFA secret storage.'
    );
  }

  // Deterministic development/test fallback key derived from SESSION_SECRET or dev constant
  const devSeed = env.SESSION_SECRET || 'dreambyte-crm-local-dev-mfa-key-v1';
  return crypto.createHash('sha256').update(devSeed).digest();
}

export function encryptTotpSecret(secretBase32: string): string {
  const key = getAes256Key();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(secretBase32, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptTotpSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted TOTP payload.');
  }
  const [ivStr, tagStr, cipherStr] = parts;
  const key = getAes256Key();
  const iv = Buffer.from(ivStr, 'base64url');
  const tag = Buffer.from(tagStr, 'base64url');
  const ciphertext = Buffer.from(cipherStr, 'base64url');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function generateTotpSecretBase32(): string {
  return encodeBase32(crypto.randomBytes(20)); // 160-bit CSPRNG secret
}

export function generateTotpCodeForStep(secretBase32: string, step: number): string {
  const key = decodeBase32(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(step), 0);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % 10 ** TOTP_DIGITS;
  return String(otp).padStart(TOTP_DIGITS, '0');
}

/**
 * Verifies a 6-digit RFC 6238 TOTP code with replay protection.
 * Returns the matched time step on success, or null on failure/replay.
 */
export function verifyTotpCode(params: {
  secretBase32: string;
  code: string;
  lastUsedStep?: number | null;
  nowMs?: number;
}): number | null {
  const normalized = params.code.trim();
  if (!/^\d{6}$/.test(normalized)) {
    return null;
  }

  const nowMs = params.nowMs ?? Date.now();
  const currentStep = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);

  for (let offset = -TOTP_WINDOW_STEPS; offset <= TOTP_WINDOW_STEPS; offset += 1) {
    const step = currentStep + offset;
    if (params.lastUsedStep !== undefined && params.lastUsedStep !== null && step <= params.lastUsedStep) {
      continue; // Replay protection
    }
    const expected = generateTotpCodeForStep(params.secretBase32, step);
    const a = Buffer.from(normalized, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return step;
    }
  }

  return null;
}

export function buildOtpAuthUri(params: {
  email: string;
  secretBase32: string;
  issuer?: string;
}): string {
  const issuer = params.issuer ?? 'DreamByteCRM';
  const label = encodeURIComponent(`${issuer}:${params.email}`);
  return `otpauth://totp/${label}?secret=${params.secretBase32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

export function generateBackupCodes(count = 8): {
  rawCodes: string[];
  hashes: string[];
} {
  const rawCodes: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(5).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 5)}-${raw.slice(5)}`;
    rawCodes.push(formatted);
    hashes.push(hashBackupCode(formatted));
  }
  return { rawCodes, hashes };
}

export function hashBackupCode(code: string): string {
  const normalized = code.trim().toUpperCase().replace(/\s+/g, '');
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

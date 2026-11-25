import argon2 from 'argon2';
import { ValidationError } from '../../errors/AppError.js';

export const ARGON2ID_PARAMETERS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 4,
  hashLength: 32,
} as const;

const PASSWORD_MIN_LENGTH = 10;
const PASSWORD_MAX_LENGTH = 128;

const WEAK_PASSWORD_BLOCKLIST = new Set<string>([
  'password123!',
  'dreambyte2026!',
  'admin@123456',
  'qwerty12345!',
  'welcome1234!',
  'changeme123!',
]);

export function validatePasswordPolicy(password: string): void {
  if (typeof password !== 'string') {
    throw new ValidationError('Password must be a string.');
  }

  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    throw new ValidationError(
      `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`
    );
  }

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(password);

  if (!hasUpper || !hasLower || !hasDigit || !hasSpecial) {
    throw new ValidationError(
      'Password must include uppercase, lowercase, numeric, and special characters.'
    );
  }

  if (WEAK_PASSWORD_BLOCKLIST.has(password.toLowerCase())) {
    throw new ValidationError('Password is too common and cannot be used.');
  }
}

export async function hashPassword(password: string): Promise<string> {
  validatePasswordPolicy(password);
  return argon2.hash(password, ARGON2ID_PARAMETERS);
}

export async function verifyPassword(
  storedHash: string | undefined | null,
  candidatePassword: string
): Promise<boolean> {
  if (
    !storedHash ||
    typeof storedHash !== 'string' ||
    !storedHash.startsWith('$argon2id$') ||
    typeof candidatePassword !== 'string' ||
    candidatePassword.length === 0 ||
    candidatePassword.length > PASSWORD_MAX_LENGTH
  ) {
    return false;
  }

  try {
    return await argon2.verify(storedHash, candidatePassword);
  } catch {
    return false;
  }
}

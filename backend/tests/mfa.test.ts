import { describe, it, expect } from 'vitest';
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateBackupCodes,
  generateTotpCodeForStep,
  generateTotpSecretBase32,
  hashBackupCode,
  verifyTotpCode,
} from '../src/modules/auth/mfa.service.js';

describe('Phase 3 — Special Security Step: TOTP MFA Cryptography & Replay Protection', () => {
  it('24–27. Encrypts/decrypts TOTP secrets with AES-256-GCM, verifies valid TOTP, and blocks replay', () => {
    const secret = generateTotpSecretBase32();
    const encrypted = encryptTotpSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptTotpSecret(encrypted)).toBe(secret);

    const nowMs = 1_700_000_000_000;
    const step = Math.floor(nowMs / 1000 / 30);
    const code = generateTotpCodeForStep(secret, step);

    // Valid code matches current step
    const matched = verifyTotpCode({ secretBase32: secret, code, nowMs });
    expect(matched).toBe(step);

    // Replay of same step is rejected
    const replayed = verifyTotpCode({
      secretBase32: secret,
      code,
      lastUsedStep: step,
      nowMs,
    });
    expect(replayed).toBeNull();

    // Wrong code is rejected
    const wrong = verifyTotpCode({
      secretBase32: secret,
      code: '000000',
      nowMs,
    });
    expect(wrong).toBeNull();

    // Backup codes are hashed deterministically
    const { rawCodes, hashes } = generateBackupCodes(8);
    expect(rawCodes).toHaveLength(8);
    expect(hashes).toHaveLength(8);
    expect(hashBackupCode(rawCodes[0])).toBe(hashes[0]);
  });
});

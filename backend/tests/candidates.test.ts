import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import {
  normalizePhoneDigits,
  validateAndDecodeResumeBuffer,
} from '../src/modules/candidates/candidates.service.js';
import {
  createCandidateBodySchema,
  createTalentPoolBodySchema,
} from '../src/modules/candidates/candidates.validation.js';

describe('Resume Database & Sourcing — Security, File Validation & Schema Tests', () => {
  it('1. Rejects unauthenticated GET /api/v1/candidates, /overview, /talent-pools, /imports with 401', async () => {
    const [list, overview, pools, imports] = await Promise.all([
      request(app).get('/api/v1/candidates'),
      request(app).get('/api/v1/candidates/overview'),
      request(app).get('/api/v1/candidates/talent-pools'),
      request(app).get('/api/v1/candidates/imports'),
    ]);

    expect(list.status).toBe(401);
    expect(overview.status).toBe(401);
    expect(pools.status).toBe(401);
    expect(imports.status).toBe(401);
  });

  it('2. Rejects unauthenticated mutations on /api/v1/candidates with 401/403', async () => {
    const [create, bulk, upload, pool] = await Promise.all([
      request(app).post('/api/v1/candidates').send({}),
      request(app).post('/api/v1/candidates/bulk').send({}),
      request(app).post('/api/v1/candidates/65f1a2b3c4d5e6f7a8b9c0d1/resumes').send({}),
      request(app).post('/api/v1/candidates/talent-pools').send({}),
    ]);

    expect([401, 403]).toContain(create.status);
    expect([401, 403]).toContain(bulk.status);
    expect([401, 403]).toContain(upload.status);
    expect([401, 403]).toContain(pool.status);
  });

  it('3. Validates magic-byte signatures for PDF and DOCX and rejects spoofed extensions', () => {
    const validPdf = Buffer.from('%PDF-1.7\n%sample', 'ascii').toString('base64');
    const pdfRes = validateAndDecodeResumeBuffer('application/pdf', validPdf);
    expect(pdfRes.ext).toBe('pdf');
    expect(pdfRes.sha256.length).toBe(64);

    const fakePdf = Buffer.from('NOT_A_PDF_SCRIPT', 'ascii').toString('base64');
    expect(() => validateAndDecodeResumeBuffer('application/pdf', fakePdf)).toThrow();

    expect(() =>
      validateAndDecodeResumeBuffer('application/x-msdownload', validPdf)
    ).toThrow();
  });

  it('4. Normalizes Indian phone numbers to 10-digit canonical form', () => {
    expect(normalizePhoneDigits('+91 98765-43210')).toBe('9876543210');
    expect(normalizePhoneDigits('09876543210')).toBe('9876543210');
  });

  it('5. Validates candidate creation & talent pool schemas strictly', () => {
    const validCand = createCandidateBodySchema.safeParse({
      fullName: 'Aarav Sharma',
      email: 'AARAV@Example.com',
      phone: '+91 9876543210',
      targetRole: 'Senior Frontend Developer',
      source: 'LinkedIn',
      stage: 'New',
      skills: ['React', 'TypeScript'],
      experienceYears: 5.8,
      location: 'Bengaluru, KA',
      availability: 'Available',
    });
    expect(validCand.success).toBe(true);
    if (validCand.success) {
      expect(validCand.data.email).toBe('aarav@example.com');
    }

    const validPool = createTalentPoolBodySchema.safeParse({
      name: 'Frontend Developers',
      skills: ['React', 'Next.js'],
      visibility: 'Team',
    });
    expect(validPool.success).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  computeDaysRemainingKolkata,
  sanitizeCsvCell,
  validateDocumentFileSignature,
} from '../src/modules/employee-documents/employeeDocuments.service.js';
import {
  rejectDocumentBodySchema,
  uploadEmployeeDocumentBodySchema,
} from '../src/modules/employee-documents/employeeDocuments.validation.js';

const app = createApp();

describe('Employee Documents Vault API & Security Foundation', () => {
  it('blocks unauthenticated GET /api/v1/employee-documents with 401', async () => {
    const res = await request(app).get('/api/v1/employee-documents');
    expect(res.status).toBe(401);
  });

  it('blocks unauthenticated POST /api/v1/employee-documents without session/CSRF', async () => {
    const res = await request(app).post('/api/v1/employee-documents').send({});
    expect([401, 403]).toContain(res.status);
  });

  it('blocks unauthenticated document download (IDOR / direct URL protection)', async () => {
    const res = await request(app).get(
      '/api/v1/employee-documents/507f1f77bcf86cd799439011/download'
    );
    expect(res.status).toBe(401);
  });

  it('validates PDF/DOCX/PNG magic-byte signatures and rejects spoofed/disallowed files', () => {
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
    expect(validateDocumentFileSignature(validPdf, 'contract.pdf', 'application/pdf')).toEqual({
      ext: 'pdf',
      normalizedMime: 'application/pdf',
    });

    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(validateDocumentFileSignature(validPng, 'id-card.png', 'image/png')).toEqual({
      ext: 'png',
      normalizedMime: 'image/png',
    });

    const spoofedPdf = Buffer.from('<script>alert(1)</script>');
    expect(() =>
      validateDocumentFileSignature(spoofedPdf, 'evil.pdf', 'application/pdf')
    ).toThrow(/signature/i);

    expect(() =>
      validateDocumentFileSignature(spoofedPdf, 'payload.html', 'text/html')
    ).toThrow(/permitted/i);
  });

  it('computes calendar-date expiry days remaining accurately and sanitizes CSV cells', () => {
    expect(computeDaysRemainingKolkata('2026-12-15', '2026-12-03')).toBe(12);
    expect(computeDaysRemainingKolkata('2026-12-01', '2026-12-03')).toBe(-2);
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('Employment Agreement')).toBe('"Employment Agreement"');
  });

  it('enforces upload & rejection validation schemas', () => {
    const validUpload = uploadEmployeeDocumentBodySchema.safeParse({
      employeeId: '507f1f77bcf86cd799439011',
      category: 'Employment Agreement',
      fileName: 'contract.pdf',
      mimeType: 'application/pdf',
      contentBase64: 'JVBERi0xLjQK',
    });
    expect(validUpload.success).toBe(true);

    const shortReject = rejectDocumentBodySchema.safeParse({ reason: 'no' });
    expect(shortReject.success).toBe(false);

    const validReject = rejectDocumentBodySchema.safeParse({
      reason: 'Signature missing on page 2.',
    });
    expect(validReject.success).toBe(true);
  });
});

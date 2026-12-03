import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  createQuotationBodySchema,
  importQuotationsBodySchema,
} from '../src/modules/finance/finance.validation.js';

const app = createApp();

describe('Quotations Management API & Validation', () => {
  it('blocks unauthenticated quotation endpoints with 401/403', async () => {
    const sum = await request(app).get('/api/v1/finance/quotations/summary');
    expect(sum.status).toBe(401);

    const list = await request(app).get('/api/v1/finance/quotations');
    expect(list.status).toBe(401);

    const create = await request(app).post('/api/v1/finance/quotations').send({});
    expect([401, 403]).toContain(create.status);

    const imp = await request(app).post('/api/v1/finance/quotations/import').send({});
    expect([401, 403]).toContain(imp.status);
  });

  it('validates createQuotationBodySchema and importQuotationsBodySchema', () => {
    const valid = createQuotationBodySchema.safeParse({
      clientId: '507f1f77bcf86cd799439011',
      title: 'Website Revamp',
      supplyType: 'Intra-State',
      issueDate: '2026-12-03',
      validUntil: '2026-12-17',
      lineItems: [
        {
          description: 'Frontend & API Integration',
          quantity: 1,
          unitPricePaise: 400000_00,
          taxRatePercent: 18,
        },
      ],
    });
    expect(valid.success).toBe(true);

    const emptyImport = importQuotationsBodySchema.safeParse({ rows: [] });
    expect(emptyImport.success).toBe(false);

    const validImport = importQuotationsBodySchema.safeParse({
      rows: [
        {
          clientId: '507f1f77bcf86cd799439011',
          issueDate: '2026-12-03',
          validUntil: '2026-12-17',
          description: 'Support Retainer',
          quantity: 1,
          unitPricePaise: 110000_00,
        },
      ],
    });
    expect(validImport.success).toBe(true);
  });
});

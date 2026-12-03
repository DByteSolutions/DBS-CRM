import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { importInvoicesBodySchema } from '../src/modules/finance/finance.validation.js';

const app = createApp();

describe('Invoices & Billing API & Validation', () => {
  it('blocks unauthenticated invoice endpoints with 401/403', async () => {
    const sum = await request(app).get('/api/v1/finance/invoices/summary');
    expect(sum.status).toBe(401);

    const list = await request(app).get('/api/v1/finance/invoices');
    expect(list.status).toBe(401);

    const exp = await request(app).get('/api/v1/finance/invoices/export');
    expect(exp.status).toBe(401);

    const imp = await request(app).post('/api/v1/finance/invoices/import').send({});
    expect([401, 403]).toContain(imp.status);
  });

  it('validates importInvoicesBodySchema', () => {
    expect(importInvoicesBodySchema.safeParse({ rows: [] }).success).toBe(false);

    const valid = importInvoicesBodySchema.safeParse({
      rows: [
        {
          clientId: '507f1f77bcf86cd799439011',
          issueDate: '2026-12-03',
          dueDate: '2026-12-18',
          description: 'Cloud Migration Retainer',
          quantity: 1,
          unitPricePaise: 360000_00,
          taxRatePercent: 18,
        },
      ],
    });
    expect(valid.success).toBe(true);
  });
});

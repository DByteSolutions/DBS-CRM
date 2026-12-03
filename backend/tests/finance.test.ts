import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  computeLineItemsAndTotals,
  computeReceivablesAgingBucket,
  deriveInvoicePaymentState,
  sanitizeCsvCell,
} from '../src/modules/finance/finance.service.js';
import {
  recordPaymentBodySchema,
  voidInvoiceBodySchema,
} from '../src/modules/finance/finance.validation.js';

const app = createApp();

describe('Finance Management API, Calculations & Security', () => {
  it('blocks unauthenticated finance endpoints with 401/403', async () => {
    const ov = await request(app).get('/api/v1/finance/overview');
    expect(ov.status).toBe(401);

    const inv = await request(app).post('/api/v1/finance/invoices').send({});
    expect([401, 403]).toContain(inv.status);

    const pay = await request(app).post('/api/v1/finance/payments').send({});
    expect([401, 403]).toContain(pay.status);
  });

  it('computes integer-paise line items, discounts, and Intra/Inter-State GST accurately', () => {
    const intra = computeLineItemsAndTotals(
      [
        {
          description: 'CRM License',
          quantity: 2,
          unitPricePaise: 50000_00, // ₹50,000 each
          discountPercent: 10,
          taxRatePercent: 18,
        },
      ],
      'Intra-State'
    );
    expect(intra.subtotalPaise).toBe(100000_00);
    expect(intra.totalDiscountPaise).toBe(10000_00);
    expect(intra.taxableAmountPaise).toBe(90000_00);
    expect(intra.totalTaxPaise).toBe(16200_00);
    expect(intra.cgstPaise).toBe(8100_00);
    expect(intra.sgstPaise).toBe(8100_00);
    expect(intra.igstPaise).toBe(0);
    expect(intra.grandTotalPaise).toBe(106200_00);

    const inter = computeLineItemsAndTotals(
      [
        {
          description: 'Implementation',
          quantity: 1,
          unitPricePaise: 100000_00,
          discountPercent: 0,
          taxRatePercent: 18,
        },
      ],
      'Inter-State'
    );
    expect(inter.cgstPaise).toBe(0);
    expect(inter.sgstPaise).toBe(0);
    expect(inter.igstPaise).toBe(18000_00);
    expect(inter.grandTotalPaise).toBe(118000_00);
  });

  it('derives invoice payment state, overdue/due-soon flags, and aging buckets in Asia/Kolkata', () => {
    const today = '2026-12-03';
    const overdue = deriveInvoicePaymentState(100000, 40000, '2026-11-20', 'Issued', today);
    expect(overdue.balanceDuePaise).toBe(60000);
    expect(overdue.paymentState).toBe('Partially Paid');
    expect(overdue.displayStatus).toBe('Overdue');
    expect(overdue.isOverdue).toBe(true);

    const paid = deriveInvoicePaymentState(100000, 100000, '2026-11-20', 'Issued', today);
    expect(paid.balanceDuePaise).toBe(0);
    expect(paid.displayStatus).toBe('Paid');
    expect(paid.isOverdue).toBe(false);

    const dueSoon = deriveInvoicePaymentState(100000, 0, '2026-12-07', 'Issued', today);
    expect(dueSoon.displayStatus).toBe('Due Soon');
    expect(dueSoon.isDueSoon).toBe(true);

    expect(computeReceivablesAgingBucket('2026-12-10', today)).toBe('current');
    expect(computeReceivablesAgingBucket('2026-11-20', today)).toBe('1_30');
    expect(computeReceivablesAgingBucket('2026-10-20', today)).toBe('31_60');
    expect(computeReceivablesAgingBucket('2026-09-20', today)).toBe('61_90');
    expect(computeReceivablesAgingBucket('2026-08-01', today)).toBe('90_plus');
  });

  it('validates payment amount > 0, void reason, and CSV formula sanitization', () => {
    const zeroPay = recordPaymentBodySchema.safeParse({
      invoiceId: '507f1f77bcf86cd799439011',
      amountPaise: 0,
      paymentMethod: 'UPI',
      paymentDate: '2026-12-03',
    });
    expect(zeroPay.success).toBe(false);

    const validPay = recordPaymentBodySchema.safeParse({
      invoiceId: '507f1f77bcf86cd799439011',
      amountPaise: 50000,
      paymentMethod: 'Bank Transfer',
      paymentDate: '2026-12-03',
    });
    expect(validPay.success).toBe(true);

    expect(voidInvoiceBodySchema.safeParse({ reason: 'no' }).success).toBe(false);
    expect(sanitizeCsvCell('=SUM(A1:A5)')).toBe('"\'=SUM(A1:A5)"');
  });
});

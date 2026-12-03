import { z } from 'zod';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

export const lineItemInputSchema = z.object({
  description: z.string().trim().min(1).max(300),
  hsnSacCode: z.string().trim().max(24).optional(),
  quantity: z.coerce.number().positive(),
  unit: z.string().trim().min(1).max(40).default('Units'),
  unitPricePaise: z.coerce.number().int().min(0),
  discountPercent: z.coerce.number().min(0).max(100).optional(),
  taxRatePercent: z.coerce.number().min(0).max(40).default(18),
});

export const financeOverviewQuerySchema = z.object({
  range: z.enum(['30d', '3m', '6m', '12m', 'custom']).optional(),
  from: z.string().regex(ISO_DATE_RE).optional(),
  to: z.string().regex(ISO_DATE_RE).optional(),
  clientId: z.string().regex(OBJECT_ID_RE).optional(),
  status: z.string().trim().max(40).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const createQuotationBodySchema = z.object({
  clientId: z.string().regex(OBJECT_ID_RE),
  dealId: z.string().regex(OBJECT_ID_RE).optional().nullable(),
  title: z.string().trim().max(200).optional(),
  supplyType: z.enum(['Intra-State', 'Inter-State']).default('Intra-State'),
  issueDate: z.string().regex(ISO_DATE_RE),
  validUntil: z.string().regex(ISO_DATE_RE),
  lineItems: z.array(lineItemInputSchema).min(1),
  paymentTerms: z.string().trim().max(300).optional(),
  termsAndConditions: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(1000).optional(),
  submitImmediately: z.boolean().optional(),
});

export const importQuotationsBodySchema = z.object({
  rows: z
    .array(
      z.object({
        clientId: z.string().regex(OBJECT_ID_RE),
        title: z.string().trim().max(200).optional(),
        issueDate: z.string().regex(ISO_DATE_RE),
        validUntil: z.string().regex(ISO_DATE_RE),
        description: z.string().trim().min(1).max(300),
        quantity: z.coerce.number().positive(),
        unitPricePaise: z.coerce.number().int().min(0),
        taxRatePercent: z.coerce.number().min(0).max(40).optional(),
      })
    )
    .min(1)
    .max(100),
});

export const importInvoicesBodySchema = z.object({
  rows: z
    .array(
      z.object({
        clientId: z.string().regex(OBJECT_ID_RE),
        issueDate: z.string().regex(ISO_DATE_RE),
        dueDate: z.string().regex(ISO_DATE_RE),
        description: z.string().trim().min(1).max(300),
        quantity: z.coerce.number().positive(),
        unitPricePaise: z.coerce.number().int().min(0),
        taxRatePercent: z.coerce.number().min(0).max(40).optional(),
      })
    )
    .min(1)
    .max(100),
});

export const rejectQuotationBodySchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
});

export const updateQuotationBodySchema = createQuotationBodySchema.partial().extend({
  status: z
    .enum(['Draft', 'Pending Approval', 'Approved', 'Rejected', 'Accepted', 'Expired', 'Cancelled'])
    .optional(),
});

export const createInvoiceBodySchema = z.object({
  clientId: z.string().regex(OBJECT_ID_RE),
  quotationId: z.string().regex(OBJECT_ID_RE).optional().nullable(),
  projectId: z.string().regex(OBJECT_ID_RE).optional().nullable(),
  supplyType: z.enum(['Intra-State', 'Inter-State']).default('Intra-State'),
  issueDate: z.string().regex(ISO_DATE_RE),
  dueDate: z.string().regex(ISO_DATE_RE),
  lineItems: z.array(lineItemInputSchema).min(1),
  paymentTerms: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
  issueImmediately: z.boolean().optional(),
});

export const updateInvoiceBodySchema = createInvoiceBodySchema.partial();

export const voidInvoiceBodySchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const recordPaymentBodySchema = z.object({
  invoiceId: z.string().regex(OBJECT_ID_RE),
  amountPaise: z.coerce.number().int().positive('Payment amount must be greater than zero.'),
  paymentMethod: z.enum([
    'UPI',
    'Bank Transfer',
    'NEFT',
    'RTGS',
    'IMPS',
    'Cheque',
    'Cash',
    'Other',
  ]),
  paymentDate: z.string().regex(ISO_DATE_RE),
  paymentReference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().max(120).optional(),
  verifyImmediately: z.boolean().optional(),
});

export const rejectPaymentBodySchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const reversePaymentBodySchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

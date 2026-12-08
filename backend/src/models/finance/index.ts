import mongoose, { Schema, Types } from 'mongoose';
import {
  ISO_DATE_VALIDATOR,
  POSITIVE_PAISE_VALIDATOR,
  SAFE_PAISE_VALIDATOR,
} from '../../validators/modelValidators.js';

const FinancialLineItemSchema = new Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 300 },
    hsnSacCode: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 0.01 },
    unit: { type: String, required: true, default: 'Units' },
    unitPricePaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    discountPercent: { type: Number, min: 0, max: 100 },
    discountAmountPaise: {
      type: Number,
      validate: {
        validator: (v: number | undefined) => v === undefined || SAFE_PAISE_VALIDATOR.validator(v),
        message: SAFE_PAISE_VALIDATOR.message,
      },
    },
    taxRatePercent: { type: Number, required: true, min: 0, max: 40 },
    lineSubtotalPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    lineDiscountPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    lineTaxablePaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    lineTaxPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    lineTotalPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
  },
  { _id: false }
);

export interface IQuotation {
  quoteNumber: string;
  title?: string;
  clientId: Types.ObjectId;
  dealId?: Types.ObjectId | null;
  createdByEmployeeId: Types.ObjectId;
  status:
    | 'Draft'
    | 'Pending Approval'
    | 'Approved'
    | 'Rejected'
    | 'Accepted'
    | 'Expired'
    | 'Cancelled';
  currency: 'INR';
  supplyType: 'Intra-State' | 'Inter-State';
  issueDate: string;
  validUntil: string;
  lineItems: Array<Record<string, unknown>>;
  subtotalPaise: number;
  totalDiscountPaise: number;
  taxableAmountPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  convertedInvoiceId?: Types.ObjectId | null;
  paymentTerms?: string;
  termsAndConditions?: string;
  notes?: string;
  activityHistory?: Array<{
    action: string;
    actorName: string;
    reason?: string;
    timestamp: Date;
  }>;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const QuotationSchema = new Schema<IQuotation>(
  {
    quoteNumber: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, trim: true, maxlength: 200 },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    dealId: { type: Schema.Types.ObjectId, ref: 'Deal', default: null },
    createdByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    status: {
      type: String,
      required: true,
      enum: ['Draft', 'Pending Approval', 'Approved', 'Rejected', 'Accepted', 'Expired', 'Cancelled'],
      default: 'Draft',
    },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    supplyType: { type: String, enum: ['Intra-State', 'Inter-State'], default: 'Intra-State' },
    issueDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    validUntil: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    lineItems: { type: [FinancialLineItemSchema], default: [] },
    subtotalPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    totalDiscountPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    taxableAmountPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    cgstPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    sgstPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    igstPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    totalTaxPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    grandTotalPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    convertedInvoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', default: null },
    paymentTerms: { type: String, trim: true, maxlength: 300 },
    termsAndConditions: { type: String, trim: true, maxlength: 2000 },
    notes: { type: String, trim: true, maxlength: 1000 },
    activityHistory: {
      type: [
        {
          action: { type: String, required: true },
          actorName: { type: String, required: true },
          reason: { type: String },
          timestamp: { type: Date, required: true, default: Date.now },
        },
      ],
      default: [],
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'quotations' }
);

QuotationSchema.index({ quoteNumber: 1 }, { name: 'uniq_quotation_number', unique: true });
QuotationSchema.index({ clientId: 1, status: 1 }, { name: 'idx_quotation_client_status' });

export interface IInvoice {
  invoiceNumber: string;
  clientId: Types.ObjectId;
  quotationId?: Types.ObjectId | null;
  projectId?: Types.ObjectId | null;
  createdByEmployeeId: Types.ObjectId;
  status: 'Draft' | 'Issued' | 'Void';
  currency: 'INR';
  supplyType: 'Intra-State' | 'Inter-State';
  issueDate: string;
  dueDate: string;
  lineItems: Array<Record<string, unknown>>;
  subtotalPaise: number;
  totalDiscountPaise: number;
  taxableAmountPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  paidAmountPaise: number;
  paymentTerms?: string;
  notes?: string;
  voidedAt?: Date | null;
  voidReason?: string;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, trim: true, uppercase: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    quotationId: { type: Schema.Types.ObjectId, ref: 'Quotation', default: null },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    createdByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    status: { type: String, required: true, enum: ['Draft', 'Issued', 'Void'], default: 'Draft' },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    supplyType: { type: String, enum: ['Intra-State', 'Inter-State'], default: 'Intra-State' },
    issueDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    dueDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    lineItems: { type: [FinancialLineItemSchema], default: [] },
    subtotalPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    totalDiscountPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    taxableAmountPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    cgstPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    sgstPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    igstPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    totalTaxPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    grandTotalPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    paidAmountPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR, default: 0 },
    paymentTerms: { type: String, trim: true, maxlength: 200 },
    notes: { type: String, trim: true, maxlength: 1000 },
    voidedAt: { type: Date, default: null },
    voidReason: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'invoices' }
);

// Permanent non-reuse uniqueness on invoiceNumber (even if Void or soft-deleted)
InvoiceSchema.index({ invoiceNumber: 1 }, { name: 'uniq_invoice_number', unique: true });
InvoiceSchema.index({ clientId: 1, status: 1, dueDate: 1 }, { name: 'idx_invoice_client_status_due' });

export interface IPayment {
  paymentNumber: string;
  paymentReference?: string;
  invoiceId: Types.ObjectId;
  clientId: Types.ObjectId;
  currency: 'INR';
  amountPaise: number;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'NEFT' | 'RTGS' | 'IMPS' | 'Cheque' | 'Cash' | 'Other';
  paymentDate: string;
  recordedByEmployeeId: Types.ObjectId;
  verificationStatus: 'Pending Verification' | 'Verified' | 'Rejected';
  verifiedByEmployeeId?: Types.ObjectId | null;
  verifiedAt?: Date | null;
  rejectionReason?: string;
  idempotencyKey?: string;
  isReversed: boolean;
  reversedAt?: Date | null;
  reversalReason?: string;
  notes?: string;
}

const PaymentSchema = new Schema<IPayment>(
  {
    paymentNumber: { type: String, required: true, trim: true, uppercase: true },
    paymentReference: { type: String, trim: true, uppercase: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    amountPaise: { type: Number, required: true, validate: POSITIVE_PAISE_VALIDATOR },
    paymentMethod: {
      type: String,
      required: true,
      enum: ['UPI', 'Bank Transfer', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'Cash', 'Other'],
    },
    paymentDate: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    recordedByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    verificationStatus: {
      type: String,
      enum: ['Pending Verification', 'Verified', 'Rejected'],
      default: 'Pending Verification',
    },
    verifiedByEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    verifiedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    idempotencyKey: { type: String, trim: true, maxlength: 120 },
    isReversed: { type: Boolean, default: false },
    reversedAt: { type: Date, default: null },
    reversalReason: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true, collection: 'payments' }
);

PaymentSchema.index({ paymentNumber: 1 }, { name: 'uniq_payment_number', unique: true });
PaymentSchema.index(
  { idempotencyKey: 1 },
  {
    name: 'uniq_payment_idempotency_key',
    unique: true,
    partialFilterExpression: {
      idempotencyKey: { $exists: true, $type: 'string' },
    },
  }
);
PaymentSchema.index(
  { paymentReference: 1 },
  {
    name: 'uniq_active_payment_reference',
    unique: true,
    partialFilterExpression: {
      paymentReference: { $exists: true, $type: 'string' },
      isReversed: false,
    },
  }
);
PaymentSchema.index({ invoiceId: 1, isReversed: 1 }, { name: 'idx_payment_invoice_active' });
PaymentSchema.index({ clientId: 1, paymentDate: -1 }, { name: 'idx_payment_client_date' });

export const QuotationModel =
  mongoose.models.Quotation || mongoose.model<IQuotation>('Quotation', QuotationSchema);
export const InvoiceModel =
  mongoose.models.Invoice || mongoose.model<IInvoice>('Invoice', InvoiceSchema);
export const PaymentModel =
  mongoose.models.Payment || mongoose.model<IPayment>('Payment', PaymentSchema);

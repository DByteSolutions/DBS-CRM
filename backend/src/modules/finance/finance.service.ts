import { Types } from 'mongoose';
import type { AuthenticatedActor } from '@dream-byte/shared';
import {
  ConflictError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import {
  hasModulePermission,
  hasSensitivePermission,
} from '../../authorization/permissionEvaluator.js';
import { ClientModel } from '../../models/crm/index.js';
import { InvoiceModel, PaymentModel, QuotationModel } from '../../models/finance/index.js';
import { CounterModel } from '../../models/system/index.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';

export function getTodayKolkataIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function daysDiffKolkata(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fMs = Date.UTC(fy, fm - 1, fd);
  const tMs = Date.UTC(ty, tm - 1, td);
  return Math.round((tMs - fMs) / (24 * 60 * 60 * 1000));
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const safe =
    trimmed.startsWith('=') ||
    trimmed.startsWith('+') ||
    trimmed.startsWith('-') ||
    trimmed.startsWith('@')
      ? `'${str}`
      : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function isMongoDuplicateKeyError(error: unknown): error is { code: number } {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 11000);
}

export interface LineItemInput {
  description: string;
  hsnSacCode?: string;
  quantity: number;
  unit?: string;
  unitPricePaise: number;
  discountPercent?: number;
  taxRatePercent: number;
}

export function computeLineItemsAndTotals(
  items: LineItemInput[],
  supplyType: 'Intra-State' | 'Inter-State'
) {
  let subtotalPaise = 0;
  let totalDiscountPaise = 0;
  let taxableAmountPaise = 0;
  let totalTaxPaise = 0;

  const computedItems = items.map((item) => {
    const lineSubtotalPaise = Math.round(item.quantity * item.unitPricePaise);
    const discPct = item.discountPercent ?? 0;
    const lineDiscountPaise = Math.round((lineSubtotalPaise * discPct) / 100);
    const lineTaxablePaise = Math.max(0, lineSubtotalPaise - lineDiscountPaise);
    const lineTaxPaise = Math.round((lineTaxablePaise * item.taxRatePercent) / 100);
    const lineTotalPaise = lineTaxablePaise + lineTaxPaise;

    subtotalPaise += lineSubtotalPaise;
    totalDiscountPaise += lineDiscountPaise;
    taxableAmountPaise += lineTaxablePaise;
    totalTaxPaise += lineTaxPaise;

    return {
      description: item.description,
      hsnSacCode: item.hsnSacCode,
      quantity: item.quantity,
      unit: item.unit || 'Units',
      unitPricePaise: item.unitPricePaise,
      discountPercent: discPct,
      discountAmountPaise: lineDiscountPaise,
      taxRatePercent: item.taxRatePercent,
      lineSubtotalPaise,
      lineDiscountPaise,
      lineTaxablePaise,
      lineTaxPaise,
      lineTotalPaise,
    };
  });

  const cgstPaise = supplyType === 'Intra-State' ? Math.floor(totalTaxPaise / 2) : 0;
  const sgstPaise = supplyType === 'Intra-State' ? totalTaxPaise - cgstPaise : 0;
  const igstPaise = supplyType === 'Inter-State' ? totalTaxPaise : 0;
  const grandTotalPaise = taxableAmountPaise + totalTaxPaise;

  return {
    lineItems: computedItems,
    subtotalPaise,
    totalDiscountPaise,
    taxableAmountPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalTaxPaise,
    grandTotalPaise,
  };
}

export function deriveInvoicePaymentState(
  grandTotalPaise: number,
  paidAmountPaise: number,
  dueDate: string,
  status: string,
  todayIso: string = getTodayKolkataIso()
): {
  balanceDuePaise: number;
  paymentState: 'Unpaid' | 'Partially Paid' | 'Paid';
  displayStatus: string;
  isOverdue: boolean;
  isDueSoon: boolean;
} {
  const balanceDuePaise = Math.max(0, grandTotalPaise - paidAmountPaise);
  const paymentState: 'Unpaid' | 'Partially Paid' | 'Paid' =
    balanceDuePaise === 0
      ? 'Paid'
      : paidAmountPaise > 0
        ? 'Partially Paid'
        : 'Unpaid';

  if (status === 'Draft' || status === 'Void') {
    return {
      balanceDuePaise: status === 'Void' ? 0 : balanceDuePaise,
      paymentState,
      displayStatus: status,
      isOverdue: false,
      isDueSoon: false,
    };
  }

  const daysUntilDue = daysDiffKolkata(todayIso, dueDate);
  const isOverdue = balanceDuePaise > 0 && daysUntilDue < 0;
  const isDueSoon = balanceDuePaise > 0 && daysUntilDue >= 0 && daysUntilDue <= 7;

  const displayStatus =
    paymentState === 'Paid'
      ? 'Paid'
      : isOverdue
        ? 'Overdue'
        : paymentState === 'Partially Paid'
          ? 'Partially Paid'
          : isDueSoon
            ? 'Due Soon'
            : 'Unpaid';

  return {
    balanceDuePaise,
    paymentState,
    displayStatus,
    isOverdue,
    isDueSoon,
  };
}

export function computeReceivablesAgingBucket(
  dueDate: string,
  todayIso: string = getTodayKolkataIso()
): 'current' | '1_30' | '31_60' | '61_90' | '90_plus' {
  const overdueDays = daysDiffKolkata(dueDate, todayIso);
  if (overdueDays <= 0) return 'current';
  if (overdueDays <= 30) return '1_30';
  if (overdueDays <= 60) return '31_60';
  if (overdueDays <= 90) return '61_90';
  return '90_plus';
}

async function nextSequenceNumber(key: string, prefix: string): Promise<string> {
  const yr = getTodayKolkataIso().slice(0, 4);
  const doc = await CounterModel.findOneAndUpdate(
    { key: `${key}_${yr}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `${prefix}-${yr}-${String(doc.seq).padStart(3, '0')}`;
}

function getActorEmpObjectId(actor: AuthenticatedActor): Types.ObjectId {
  const id = actor.employee?.id || actor.user.id;
  return new Types.ObjectId(id);
}

function resolveRangeBounds(range: string = '6m', from?: string, to?: string) {
  const todayIso = getTodayKolkataIso();
  let startIso = todayIso;
  let endIso = todayIso;

  if (range === '30d') {
    const dt = new Date(`${todayIso}T00:00:00.000Z`);
    dt.setUTCDate(dt.getUTCDate() - 29);
    startIso = dt.toISOString().slice(0, 10);
  } else if (range === '3m') {
    const dt = new Date(`${todayIso}T00:00:00.000Z`);
    dt.setUTCMonth(dt.getUTCMonth() - 2, 1);
    startIso = dt.toISOString().slice(0, 10);
  } else if (range === '6m') {
    const dt = new Date(`${todayIso}T00:00:00.000Z`);
    dt.setUTCMonth(dt.getUTCMonth() - 5, 1);
    startIso = dt.toISOString().slice(0, 10);
  } else if (range === '12m') {
    const dt = new Date(`${todayIso}T00:00:00.000Z`);
    dt.setUTCMonth(dt.getUTCMonth() - 11, 1);
    startIso = dt.toISOString().slice(0, 10);
  } else if (range === 'custom' && from && to) {
    startIso = from <= to ? from : to;
    endIso = from <= to ? to : from;
  }

  return { startIso, endIso, todayIso };
}

// ============================================================================
// FINANCE OVERVIEW, CHART, AGING & RECEIVABLES
// ============================================================================

export async function getFinanceOverview(
  _actor: AuthenticatedActor,
  query: {
    range?: string;
    from?: string;
    to?: string;
    clientId?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}
) {
  const bounds = resolveRangeBounds(query.range || '6m', query.from, query.to);
  const invFilter: Record<string, unknown> = { isDeleted: false, status: 'Issued' };
  if (query.clientId) invFilter.clientId = new Types.ObjectId(query.clientId);

  const [issuedInvoices, periodPayments, recentVerifiedPayments] = await Promise.all([
    InvoiceModel.find(invFilter)
      .sort({ dueDate: 1, createdAt: -1 })
      .populate('clientId', 'companyName clientCode')
      .lean(),
    PaymentModel.find({
      isReversed: false,
      verificationStatus: 'Verified',
      paymentDate: { $gte: bounds.startIso, $lte: bounds.endIso },
      ...(query.clientId ? { clientId: new Types.ObjectId(query.clientId) } : {}),
    }).lean(),
    PaymentModel.find({
      isReversed: false,
      verificationStatus: 'Verified',
    })
      .sort({ paymentDate: -1, createdAt: -1 })
      .limit(6)
      .populate('clientId', 'companyName')
      .populate('invoiceId', 'invoiceNumber')
      .lean(),
  ]);

  let totalInvoicedInPeriodPaise = 0;
  let outstandingReceivablesPaise = 0;
  let overdueBalancePaise = 0;
  let unpaidInvoicesCount = 0;
  let partiallyPaidCount = 0;

  const agingMap = {
    current: { label: 'Current (Not due)', amountPaise: 0, count: 0 },
    '1_30': { label: '1 – 30 days', amountPaise: 0, count: 0 },
    '31_60': { label: '31 – 60 days', amountPaise: 0, count: 0 },
    '61_90': { label: '61 – 90 days', amountPaise: 0, count: 0 },
    '90_plus': { label: '90+ days', amountPaise: 0, count: 0 },
  };

  const monthBuckets = new Map<string, { invoicedPaise: number; collectionsPaise: number }>();

  const receivablesAll = issuedInvoices.map((inv: any) => {
    const derived = deriveInvoicePaymentState(
      inv.grandTotalPaise,
      inv.paidAmountPaise,
      inv.dueDate,
      inv.status,
      bounds.todayIso
    );

    if (inv.issueDate >= bounds.startIso && inv.issueDate <= bounds.endIso) {
      totalInvoicedInPeriodPaise += Number(inv.grandTotalPaise || 0);
      const mKey = String(inv.issueDate).slice(0, 7);
      const cur = monthBuckets.get(mKey) || { invoicedPaise: 0, collectionsPaise: 0 };
      cur.invoicedPaise += Number(inv.grandTotalPaise || 0);
      monthBuckets.set(mKey, cur);
    }

    if (derived.balanceDuePaise > 0) {
      outstandingReceivablesPaise += derived.balanceDuePaise;
      if (derived.isOverdue) {
        overdueBalancePaise += derived.balanceDuePaise;
      }
      if (derived.paymentState === 'Unpaid') unpaidInvoicesCount += 1;
      if (derived.paymentState === 'Partially Paid') partiallyPaidCount += 1;

      const bucketKey = computeReceivablesAgingBucket(inv.dueDate, bounds.todayIso);
      agingMap[bucketKey].amountPaise += derived.balanceDuePaise;
      agingMap[bucketKey].count += 1;
    }

    const client = inv.clientId && typeof inv.clientId === 'object' ? inv.clientId : null;
    return {
      id: String(inv._id),
      invoiceNumber: inv.invoiceNumber,
      clientId: client?._id ? String(client._id) : String(inv.clientId),
      clientName: client?.companyName || 'Client',
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      grandTotalPaise: Number(inv.grandTotalPaise || 0),
      paidAmountPaise: Number(inv.paidAmountPaise || 0),
      balanceDuePaise: derived.balanceDuePaise,
      paymentState: derived.paymentState,
      displayStatus: derived.displayStatus,
      isOverdue: derived.isOverdue,
    };
  });

  let collectionsReceivedPaise = 0;
  periodPayments.forEach((p: any) => {
    const amt = Number(p.amountPaise || 0);
    collectionsReceivedPaise += amt;
    const mKey = String(p.paymentDate).slice(0, 7);
    const cur = monthBuckets.get(mKey) || { invoicedPaise: 0, collectionsPaise: 0 };
    cur.collectionsPaise += amt;
    monthBuckets.set(mKey, cur);
  });

  const monthlySeries = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, vals]) => ({
      month,
      invoicedPaise: vals.invoicedPaise,
      collectionsPaise: vals.collectionsPaise,
    }));

  const agingBuckets = Object.entries(agingMap).map(([key, b]) => ({
    key,
    label: b.label,
    amountPaise: b.amountPaise,
    count: b.count,
    percentage:
      outstandingReceivablesPaise > 0
        ? Number(((b.amountPaise / outstandingReceivablesPaise) * 100).toFixed(1))
        : 0,
  }));

  // Filter receivables table
  let filteredReceivables = receivablesAll;
  if (query.status && query.status !== 'All') {
    filteredReceivables = filteredReceivables.filter((r) => r.displayStatus === query.status);
  }
  if (query.search) {
    const q = query.search.toLowerCase();
    filteredReceivables = filteredReceivables.filter(
      (r) =>
        r.invoiceNumber.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q)
    );
  }

  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(query.limit || 10)));
  const totalCount = filteredReceivables.length;
  const pagedReceivables = filteredReceivables.slice((page - 1) * limit, page * limit);

  return {
    dateRange: bounds,
    kpis: {
      totalInvoicedPaise: totalInvoicedInPeriodPaise,
      collectionsReceivedPaise,
      outstandingReceivablesPaise,
      overdueBalancePaise,
      unpaidInvoicesCount,
      partiallyPaidCount,
    },
    invoicesVsCollections: monthlySeries,
    receivablesAging: {
      totalDuePaise: outstandingReceivablesPaise,
      buckets: agingBuckets,
    },
    receivables: {
      items: pagedReceivables,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
    },
    recentPayments: recentVerifiedPayments.map((p: any) => ({
      id: String(p._id),
      paymentNumber: p.paymentNumber,
      invoiceId: p.invoiceId?._id ? String(p.invoiceId._id) : String(p.invoiceId),
      invoiceNumber: p.invoiceId?.invoiceNumber || '',
      clientName: p.clientId?.companyName || 'Client',
      amountPaise: Number(p.amountPaise || 0),
      paymentDate: p.paymentDate,
      paymentMethod: p.paymentMethod,
    })),
  };
}

// ============================================================================
// QUOTATIONS
// ============================================================================

export async function listQuotations(query: { search?: string; status?: string; clientId?: string } = {}) {
  const filter: Record<string, unknown> = { isDeleted: false };
  if (query.status && query.status !== 'All') filter.status = query.status;
  if (query.clientId) filter.clientId = new Types.ObjectId(query.clientId);

  const docs = await QuotationModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('clientId', 'companyName clientCode')
    .lean();

  const items = docs.map((q: any) => ({
    id: String(q._id),
    quoteNumber: q.quoteNumber,
    clientId: q.clientId?._id ? String(q.clientId._id) : String(q.clientId),
    clientName: q.clientId?.companyName || 'Client',
    dealId: q.dealId ? String(q.dealId) : null,
    status: q.status,
    supplyType: q.supplyType,
    issueDate: q.issueDate,
    validUntil: q.validUntil,
    lineItems: q.lineItems || [],
    subtotalPaise: Number(q.subtotalPaise || 0),
    totalDiscountPaise: Number(q.totalDiscountPaise || 0),
    totalTaxPaise: Number(q.totalTaxPaise || 0),
    grandTotalPaise: Number(q.grandTotalPaise || 0),
    convertedInvoiceId: q.convertedInvoiceId ? String(q.convertedInvoiceId) : null,
    notes: q.notes || '',
  }));

  if (query.search) {
    const s = query.search.toLowerCase();
    return items.filter(
      (i) => i.quoteNumber.toLowerCase().includes(s) || i.clientName.toLowerCase().includes(s)
    );
  }
  return items;
}

export async function createQuotation(actor: AuthenticatedActor, body: any) {
  const clientExists = await ClientModel.exists({ _id: body.clientId, isDeleted: false });
  if (!clientExists) throw new NotFoundError('Selected client was not found.');

  const totals = computeLineItemsAndTotals(body.lineItems, body.supplyType || 'Intra-State');
  const quoteNumber = await nextSequenceNumber('quotation', 'DBS-QT');

  const created = await QuotationModel.create({
    quoteNumber,
    clientId: new Types.ObjectId(body.clientId),
    dealId: body.dealId ? new Types.ObjectId(body.dealId) : null,
    createdByEmployeeId: getActorEmpObjectId(actor),
    status: 'Draft',
    currency: 'INR',
    supplyType: body.supplyType || 'Intra-State',
    issueDate: body.issueDate,
    validUntil: body.validUntil,
    notes: body.notes,
    ...totals,
  });

  return created;
}

export async function updateQuotation(actor: AuthenticatedActor, id: string, body: any) {
  const doc = await QuotationModel.findOne({ _id: id, isDeleted: false });
  if (!doc) throw new NotFoundError('Quotation not found.');
  if (doc.convertedInvoiceId) {
    throw new ConflictError('Cannot modify a quotation that has already been converted to an invoice.');
  }

  if (body.status && body.status === 'Approved' && !hasModulePermission(actor, 'quotations', 'approve')) {
    throw new PermissionDeniedError('Missing quotations approve permission.');
  }

  if (body.lineItems) {
    const totals = computeLineItemsAndTotals(
      body.lineItems,
      body.supplyType || doc.supplyType || 'Intra-State'
    );
    Object.assign(doc, totals);
  }
  if (body.supplyType) doc.supplyType = body.supplyType;
  if (body.issueDate) doc.issueDate = body.issueDate;
  if (body.validUntil) doc.validUntil = body.validUntil;
  if (body.status) doc.status = body.status;
  if (body.notes !== undefined) doc.notes = body.notes;
  await doc.save();
  return doc;
}

export async function convertQuotationToInvoice(actor: AuthenticatedActor, quotationId: string) {
  if (!hasModulePermission(actor, 'invoices', 'create')) {
    throw new PermissionDeniedError('Missing invoices create permission.');
  }
  const quote = await QuotationModel.findOne({ _id: quotationId, isDeleted: false });
  if (!quote) throw new NotFoundError('Quotation not found.');
  if (quote.convertedInvoiceId) {
    throw new ConflictError('Quotation has already been converted to an invoice.');
  }
  if (!['Approved', 'Accepted'].includes(quote.status)) {
    throw new ValidationError('Only Approved or Accepted quotations can be converted to an invoice.');
  }

  const todayIso = getTodayKolkataIso();
  const dueDt = new Date(`${todayIso}T00:00:00.000Z`);
  dueDt.setUTCDate(dueDt.getUTCDate() + 15);
  const dueIso = dueDt.toISOString().slice(0, 10);

  const invoiceNumber = await nextSequenceNumber('invoice', 'DBS-INV');
  const invoice = await InvoiceModel.create({
    invoiceNumber,
    clientId: quote.clientId,
    quotationId: quote._id,
    createdByEmployeeId: getActorEmpObjectId(actor),
    status: 'Draft',
    currency: 'INR',
    supplyType: quote.supplyType,
    issueDate: todayIso,
    dueDate: dueIso,
    lineItems: quote.lineItems,
    subtotalPaise: quote.subtotalPaise,
    totalDiscountPaise: quote.totalDiscountPaise,
    taxableAmountPaise: quote.taxableAmountPaise,
    cgstPaise: quote.cgstPaise,
    sgstPaise: quote.sgstPaise,
    igstPaise: quote.igstPaise,
    totalTaxPaise: quote.totalTaxPaise,
    grandTotalPaise: quote.grandTotalPaise,
    paidAmountPaise: 0,
    notes: quote.notes,
  });

  quote.convertedInvoiceId = invoice._id;
  quote.status = 'Accepted';
  await quote.save();

  return invoice;
}

// ============================================================================
// INVOICES
// ============================================================================

export async function listInvoices(query: { search?: string; status?: string; clientId?: string } = {}) {
  const todayIso = getTodayKolkataIso();
  const filter: Record<string, unknown> = { isDeleted: false };
  if (query.clientId) filter.clientId = new Types.ObjectId(query.clientId);

  const docs = await InvoiceModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(150)
    .populate('clientId', 'companyName clientCode')
    .populate('quotationId', 'quoteNumber')
    .lean();

  let items = docs.map((inv: any) => {
    const derived = deriveInvoicePaymentState(
      inv.grandTotalPaise,
      inv.paidAmountPaise,
      inv.dueDate,
      inv.status,
      todayIso
    );
    return {
      id: String(inv._id),
      invoiceNumber: inv.invoiceNumber,
      clientId: inv.clientId?._id ? String(inv.clientId._id) : String(inv.clientId),
      clientName: inv.clientId?.companyName || 'Client',
      quotationNumber: inv.quotationId?.quoteNumber || null,
      status: inv.status,
      displayStatus: derived.displayStatus,
      paymentState: derived.paymentState,
      isOverdue: derived.isOverdue,
      supplyType: inv.supplyType,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      lineItems: inv.lineItems || [],
      subtotalPaise: Number(inv.subtotalPaise || 0),
      totalDiscountPaise: Number(inv.totalDiscountPaise || 0),
      totalTaxPaise: Number(inv.totalTaxPaise || 0),
      grandTotalPaise: Number(inv.grandTotalPaise || 0),
      paidAmountPaise: Number(inv.paidAmountPaise || 0),
      balanceDuePaise: derived.balanceDuePaise,
      paymentTerms: inv.paymentTerms || '',
      notes: inv.notes || '',
    };
  });

  if (query.status && query.status !== 'All') {
    items = items.filter((i) => i.status === query.status || i.displayStatus === query.status);
  }
  if (query.search) {
    const s = query.search.toLowerCase();
    items = items.filter(
      (i) => i.invoiceNumber.toLowerCase().includes(s) || i.clientName.toLowerCase().includes(s)
    );
  }
  return items;
}

export async function createInvoice(actor: AuthenticatedActor, body: any) {
  const clientExists = await ClientModel.exists({ _id: body.clientId, isDeleted: false });
  if (!clientExists) throw new NotFoundError('Selected client was not found.');

  if (body.issueImmediately && !hasSensitivePermission(actor, 'finance:issue_invoice')) {
    throw new PermissionDeniedError('Missing finance:issue_invoice permission to issue directly.');
  }

  const totals = computeLineItemsAndTotals(body.lineItems, body.supplyType || 'Intra-State');
  const invoiceNumber = await nextSequenceNumber('invoice', 'DBS-INV');

  const created = await InvoiceModel.create({
    invoiceNumber,
    clientId: new Types.ObjectId(body.clientId),
    quotationId: body.quotationId ? new Types.ObjectId(body.quotationId) : null,
    projectId: body.projectId ? new Types.ObjectId(body.projectId) : null,
    createdByEmployeeId: getActorEmpObjectId(actor),
    status: body.issueImmediately ? 'Issued' : 'Draft',
    currency: 'INR',
    supplyType: body.supplyType || 'Intra-State',
    issueDate: body.issueDate,
    dueDate: body.dueDate,
    paymentTerms: body.paymentTerms,
    notes: body.notes,
    paidAmountPaise: 0,
    ...totals,
  });

  return created;
}

export async function getInvoiceDetail(id: string) {
  const todayIso = getTodayKolkataIso();
  const inv = await InvoiceModel.findOne({ _id: id, isDeleted: false })
    .populate('clientId', 'companyName clientCode billingAddress')
    .populate('quotationId', 'quoteNumber')
    .lean();
  if (!inv) throw new NotFoundError('Invoice not found.');

  const payments = await PaymentModel.find({ invoiceId: inv._id })
    .sort({ paymentDate: -1, createdAt: -1 })
    .lean();

  const derived = deriveInvoicePaymentState(
    inv.grandTotalPaise,
    inv.paidAmountPaise,
    inv.dueDate,
    inv.status,
    todayIso
  );

  return {
    invoice: {
      id: String(inv._id),
      invoiceNumber: inv.invoiceNumber,
      clientId: (inv as any).clientId?._id ? String((inv as any).clientId._id) : String(inv.clientId),
      clientName: (inv as any).clientId?.companyName || 'Client',
      quotationNumber: (inv as any).quotationId?.quoteNumber || null,
      status: inv.status,
      displayStatus: derived.displayStatus,
      paymentState: derived.paymentState,
      supplyType: inv.supplyType,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      lineItems: inv.lineItems || [],
      subtotalPaise: inv.subtotalPaise,
      totalDiscountPaise: inv.totalDiscountPaise,
      cgstPaise: inv.cgstPaise,
      sgstPaise: inv.sgstPaise,
      igstPaise: inv.igstPaise,
      totalTaxPaise: inv.totalTaxPaise,
      grandTotalPaise: inv.grandTotalPaise,
      paidAmountPaise: inv.paidAmountPaise,
      balanceDuePaise: derived.balanceDuePaise,
      paymentTerms: inv.paymentTerms || '',
      notes: inv.notes || '',
    },
    payments: payments.map((p: any) => ({
      id: String(p._id),
      paymentNumber: p.paymentNumber,
      paymentReference: p.paymentReference || '',
      amountPaise: p.amountPaise,
      paymentMethod: p.paymentMethod,
      paymentDate: p.paymentDate,
      verificationStatus: p.verificationStatus || 'Verified',
      isReversed: Boolean(p.isReversed),
      notes: p.notes || '',
    })),
  };
}

export async function issueInvoice(actor: AuthenticatedActor, invoiceId: string) {
  if (!hasSensitivePermission(actor, 'finance:issue_invoice')) {
    throw new PermissionDeniedError('Missing finance:issue_invoice permission.');
  }
  const inv = await InvoiceModel.findOne({ _id: invoiceId, isDeleted: false });
  if (!inv) throw new NotFoundError('Invoice not found.');
  if (inv.status !== 'Draft') {
    throw new ConflictError(`Only Draft invoices can be issued (current: ${inv.status}).`);
  }
  inv.status = 'Issued';
  await inv.save();

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'SETTINGS_UPDATED',
    targetResource: 'invoices',
    targetId: String(inv._id),
    requestId: 'finance-invoice-issue',
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    metadata: { operation: 'INVOICE_ISSUED', invoiceNumber: inv.invoiceNumber },
  }).catch(() => undefined);

  return inv;
}

export async function voidInvoice(actor: AuthenticatedActor, invoiceId: string, reason: string) {
  const inv = await InvoiceModel.findOne({ _id: invoiceId, isDeleted: false });
  if (!inv) throw new NotFoundError('Invoice not found.');
  if (inv.status === 'Void') throw new ConflictError('Invoice is already void.');
  if (inv.paidAmountPaise > 0) {
    throw new ConflictError('Cannot void an invoice with active verified payments. Reverse payments first.');
  }

  inv.status = 'Void';
  inv.voidedAt = new Date();
  inv.voidReason = reason;
  await inv.save();

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'SETTINGS_UPDATED',
    targetResource: 'invoices',
    targetId: String(inv._id),
    requestId: 'finance-invoice-void',
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    metadata: { operation: 'INVOICE_VOIDED', invoiceNumber: inv.invoiceNumber, reason },
  }).catch(() => undefined);

  return inv;
}

// ============================================================================
// PAYMENTS & COLLECTIONS
// ============================================================================

export async function listPayments(query: {
  search?: string;
  verificationStatus?: string;
  invoiceId?: string;
} = {}) {
  const filter: Record<string, unknown> = {};
  if (query.verificationStatus && query.verificationStatus !== 'All') {
    filter.verificationStatus = query.verificationStatus;
  }
  if (query.invoiceId) filter.invoiceId = new Types.ObjectId(query.invoiceId);

  const docs = await PaymentModel.find(filter)
    .sort({ paymentDate: -1, createdAt: -1 })
    .limit(150)
    .populate('clientId', 'companyName')
    .populate('invoiceId', 'invoiceNumber grandTotalPaise paidAmountPaise')
    .populate('recordedByEmployeeId', 'fullName')
    .lean();

  let items = docs.map((p: any) => ({
    id: String(p._id),
    paymentNumber: p.paymentNumber,
    paymentReference: p.paymentReference || '',
    invoiceId: p.invoiceId?._id ? String(p.invoiceId._id) : String(p.invoiceId),
    invoiceNumber: p.invoiceId?.invoiceNumber || '',
    clientId: p.clientId?._id ? String(p.clientId._id) : String(p.clientId),
    clientName: p.clientId?.companyName || 'Client',
    amountPaise: Number(p.amountPaise || 0),
    paymentMethod: p.paymentMethod,
    paymentDate: p.paymentDate,
    verificationStatus: p.verificationStatus || 'Verified',
    recordedByName: p.recordedByEmployeeId?.fullName || 'Finance User',
    isReversed: Boolean(p.isReversed),
    reversalReason: p.reversalReason || '',
    rejectionReason: p.rejectionReason || '',
    notes: p.notes || '',
  }));

  if (query.search) {
    const s = query.search.toLowerCase();
    items = items.filter(
      (i) =>
        i.paymentNumber.toLowerCase().includes(s) ||
        i.invoiceNumber.toLowerCase().includes(s) ||
        i.clientName.toLowerCase().includes(s) ||
        i.paymentReference.toLowerCase().includes(s)
    );
  }
  return items;
}

export async function recordPayment(
  actor: AuthenticatedActor,
  body: {
    invoiceId: string;
    amountPaise: number;
    paymentMethod: any;
    paymentDate: string;
    paymentReference?: string;
    notes?: string;
    idempotencyKey?: string;
    verifyImmediately?: boolean;
  }
) {
  if (!hasSensitivePermission(actor, 'finance:record_payment')) {
    throw new PermissionDeniedError('Missing finance:record_payment permission.');
  }

  if (body.idempotencyKey) {
    const existingIdem = await PaymentModel.findOne({ idempotencyKey: body.idempotencyKey }).lean();
    if (existingIdem) {
      return { payment: existingIdem, idempotentReplay: true };
    }
  }

  const inv = await InvoiceModel.findOne({ _id: body.invoiceId, isDeleted: false });
  if (!inv) throw new NotFoundError('Invoice not found.');
  if (inv.status !== 'Issued') {
    throw new ValidationError('Payments can only be recorded against Issued invoices.');
  }

  const remainingPaise = Math.max(0, inv.grandTotalPaise - inv.paidAmountPaise);
  if (body.amountPaise <= 0) {
    throw new ValidationError('Payment amount must be greater than zero.');
  }
  if (body.amountPaise > remainingPaise) {
    throw new ValidationError(
      `Payment exceeds outstanding balance of ₹${(remainingPaise / 100).toLocaleString('en-IN')}.`
    );
  }

  const canVerify =
    hasModulePermission(actor, 'payments', 'approve') && Boolean(body.verifyImmediately);
  const paymentNumber = await nextSequenceNumber('payment', 'DBS-PAY');
  const actorEmpId = getActorEmpObjectId(actor);

  let payment;
  try {
    payment = await PaymentModel.create({
      paymentNumber,
      paymentReference: body.paymentReference?.trim() || undefined,
      invoiceId: inv._id,
      clientId: inv.clientId,
      currency: 'INR',
      amountPaise: body.amountPaise,
      paymentMethod: body.paymentMethod,
      paymentDate: body.paymentDate,
      recordedByEmployeeId: actorEmpId,
      verificationStatus: canVerify ? 'Verified' : 'Pending Verification',
      verifiedByEmployeeId: canVerify ? actorEmpId : null,
      verifiedAt: canVerify ? new Date() : null,
      idempotencyKey: body.idempotencyKey || undefined,
      isReversed: false,
      notes: body.notes,
    });
  } catch (error) {
    if (!isMongoDuplicateKeyError(error)) throw error;

    // A concurrent retry with the same key may win the unique index between
    // the replay lookup above and the insert. Return that persisted payment.
    if (body.idempotencyKey) {
      const existingIdem = await PaymentModel.findOne({ idempotencyKey: body.idempotencyKey }).lean();
      if (existingIdem) return { payment: existingIdem, idempotentReplay: true };
    }

    throw new ConflictError('A payment with this reference or request key already exists.');
  }

  if (canVerify) {
    const updatedInv = await InvoiceModel.findOneAndUpdate(
      {
        _id: inv._id,
        status: 'Issued',
        $expr: { $lte: [{ $add: ['$paidAmountPaise', body.amountPaise] }, '$grandTotalPaise'] },
      },
      { $inc: { paidAmountPaise: body.amountPaise } },
      { new: true }
    );
    if (!updatedInv) {
      await PaymentModel.deleteOne({ _id: payment._id });
      throw new ConflictError('Concurrent payment caused overpayment; transaction rolled back.');
    }
  }

  return { payment, idempotentReplay: false };
}

export async function verifyPayment(actor: AuthenticatedActor, paymentId: string) {
  if (!hasModulePermission(actor, 'payments', 'approve')) {
    throw new PermissionDeniedError('Missing payments approve permission to verify payments.');
  }

  const payment = await PaymentModel.findOneAndUpdate(
    { _id: paymentId, verificationStatus: 'Pending Verification', isReversed: false },
    {
      $set: {
        verificationStatus: 'Verified',
        verifiedByEmployeeId: getActorEmpObjectId(actor),
        verifiedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!payment) {
    throw new ConflictError('Payment is not pending verification or was already processed.');
  }

  const updatedInv = await InvoiceModel.findOneAndUpdate(
    {
      _id: payment.invoiceId,
      status: 'Issued',
      $expr: { $lte: [{ $add: ['$paidAmountPaise', payment.amountPaise] }, '$grandTotalPaise'] },
    },
    { $inc: { paidAmountPaise: payment.amountPaise } },
    { new: true }
  );

  if (!updatedInv) {
    await PaymentModel.updateOne(
      { _id: payment._id },
      { $set: { verificationStatus: 'Pending Verification', verifiedAt: null } }
    );
    throw new ConflictError('Verifying this payment would exceed the invoice grand total.');
  }

  return { payment, invoice: updatedInv };
}

export async function rejectPayment(actor: AuthenticatedActor, paymentId: string, reason: string) {
  if (!hasModulePermission(actor, 'payments', 'approve')) {
    throw new PermissionDeniedError('Missing payments approve permission.');
  }
  const payment = await PaymentModel.findOneAndUpdate(
    { _id: paymentId, verificationStatus: 'Pending Verification', isReversed: false },
    {
      $set: {
        verificationStatus: 'Rejected',
        rejectionReason: reason,
        verifiedByEmployeeId: getActorEmpObjectId(actor),
        verifiedAt: new Date(),
      },
    },
    { new: true }
  );
  if (!payment) {
    throw new ConflictError('Only Pending Verification payments can be rejected.');
  }
  return payment;
}

export async function reversePayment(actor: AuthenticatedActor, paymentId: string, reason: string) {
  if (!hasModulePermission(actor, 'payments', 'manage')) {
    throw new PermissionDeniedError('Missing payments manage permission to reverse payments.');
  }

  const payment = await PaymentModel.findOneAndUpdate(
    { _id: paymentId, verificationStatus: 'Verified', isReversed: false },
    {
      $set: {
        isReversed: true,
        reversedAt: new Date(),
        reversalReason: reason,
      },
    },
    { new: true }
  );
  if (!payment) {
    throw new ConflictError('Only active Verified payments can be reversed.');
  }

  await InvoiceModel.updateOne(
    { _id: payment.invoiceId },
    { $inc: { paidAmountPaise: -payment.amountPaise } }
  );

  return payment;
}

// ============================================================================
// FINANCE REPORTS & EXPORT
// ============================================================================

export async function getFinanceReports(
  actor: AuthenticatedActor,
  query: { range?: string; from?: string; to?: string } = {}
) {
  const overview = await getFinanceOverview(actor, query);

  const methodAgg = await PaymentModel.aggregate([
    {
      $match: {
        isReversed: false,
        verificationStatus: 'Verified',
        paymentDate: { $gte: overview.dateRange.startIso, $lte: overview.dateRange.endIso },
      },
    },
    {
      $group: {
        _id: '$paymentMethod',
        totalPaise: { $sum: '$amountPaise' },
        count: { $sum: 1 },
      },
    },
    { $sort: { totalPaise: -1 } },
  ]);

  const clientAgg = await PaymentModel.aggregate([
    {
      $match: {
        isReversed: false,
        verificationStatus: 'Verified',
        paymentDate: { $gte: overview.dateRange.startIso, $lte: overview.dateRange.endIso },
      },
    },
    {
      $group: {
        _id: '$clientId',
        totalPaise: { $sum: '$amountPaise' },
        count: { $sum: 1 },
      },
    },
    { $sort: { totalPaise: -1 } },
    { $limit: 10 },
    {
      $lookup: {
        from: 'clients',
        localField: '_id',
        foreignField: '_id',
        as: 'client',
      },
    },
  ]);

  return {
    ...overview,
    paymentMethodSummary: methodAgg.map((m: any) => ({
      method: String(m._id),
      totalPaise: Number(m.totalPaise || 0),
      count: Number(m.count || 0),
    })),
    clientCollections: clientAgg.map((c: any) => ({
      clientId: String(c._id),
      clientName: c.client?.[0]?.companyName || 'Client',
      totalPaise: Number(c.totalPaise || 0),
      count: Number(c.count || 0),
    })),
  };
}

export async function exportReceivablesCsv(actor: AuthenticatedActor, query: Record<string, any>) {
  if (!hasModulePermission(actor, 'finance_overview', 'export')) {
    throw new PermissionDeniedError('Missing finance_overview export permission.');
  }
  const overview = await getFinanceOverview(actor, { ...query, page: 1, limit: 100 });
  const headers = [
    'Invoice Number',
    'Client',
    'Issue Date',
    'Due Date',
    'Total Invoiced (INR)',
    'Paid Amount (INR)',
    'Balance Due (INR)',
    'Status',
  ];

  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...overview.receivables.items.map((r) =>
      [
        r.invoiceNumber,
        r.clientName,
        r.issueDate,
        r.dueDate,
        (r.grandTotalPaise / 100).toFixed(2),
        (r.paidAmountPaise / 100).toFixed(2),
        (r.balanceDuePaise / 100).toFixed(2),
        r.displayStatus,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];

  return lines.join('\r\n');
}

import { Types } from 'mongoose';
import type { AuthenticatedActor } from '@dream-byte/shared';
import {
  ConflictError,
  NotFoundError,
  PermissionDeniedError,
} from '../../errors/AppError.js';
import { hasModulePermission } from '../../authorization/permissionEvaluator.js';
import { ClientModel } from '../../models/crm/index.js';
import { InvoiceModel } from '../../models/finance/index.js';
import { CounterModel } from '../../models/system/index.js';
import {
  computeLineItemsAndTotals,
  deriveInvoicePaymentState,
  getTodayKolkataIso,
  sanitizeCsvCell,
} from './finance.service.js';

async function nextInvoiceNumber(): Promise<string> {
  const yr = getTodayKolkataIso().slice(0, 4);
  const doc = await CounterModel.findOneAndUpdate(
    { key: `invoice_${yr}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `DBS-INV-${yr}-${String(doc.seq).padStart(3, '0')}`;
}

function getActorEmpId(actor: AuthenticatedActor): Types.ObjectId {
  return new Types.ObjectId(actor.employee?.id || actor.user.id);
}

function serializeInvoiceRow(inv: any, todayIso: string) {
  const client = inv.clientId && typeof inv.clientId === 'object' ? inv.clientId : null;
  const project = inv.projectId && typeof inv.projectId === 'object' ? inv.projectId : null;
  const quote = inv.quotationId && typeof inv.quotationId === 'object' ? inv.quotationId : null;
  const owner =
    inv.createdByEmployeeId && typeof inv.createdByEmployeeId === 'object'
      ? inv.createdByEmployeeId
      : null;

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
    clientId: client?._id ? String(client._id) : String(inv.clientId),
    clientName: client?.companyName || 'Client',
    clientCode: client?.clientCode || '',
    projectId: project?._id ? String(project._id) : inv.projectId ? String(inv.projectId) : null,
    projectName: project?.name || quote?.quoteNumber || '—',
    quotationNumber: quote?.quoteNumber || null,
    ownerId: owner?._id ? String(owner._id) : String(inv.createdByEmployeeId || ''),
    ownerName: owner?.fullName || 'Finance User',
    status: inv.status,
    displayStatus: derived.displayStatus,
    paymentState: derived.paymentState,
    isOverdue: derived.isOverdue,
    isDueSoon: derived.isDueSoon,
    supplyType: inv.supplyType || 'Intra-State',
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    subtotalPaise: Number(inv.subtotalPaise || 0),
    totalDiscountPaise: Number(inv.totalDiscountPaise || 0),
    totalTaxPaise: Number(inv.totalTaxPaise || 0),
    grandTotalPaise: Number(inv.grandTotalPaise || 0),
    paidAmountPaise: Number(inv.paidAmountPaise || 0),
    balanceDuePaise: derived.balanceDuePaise,
    paymentTerms: inv.paymentTerms || '',
    notes: inv.notes || '',
    createdAt: inv.createdAt,
  };
}

export async function getInvoicesSummary(_actor: AuthenticatedActor) {
  const todayIso = getTodayKolkataIso();
  const docs = await InvoiceModel.find({ isDeleted: false })
    .select('status grandTotalPaise paidAmountPaise dueDate')
    .lean();

  let totalInvoices = 0;
  let totalInvoicedValuePaise = 0;
  let totalPaidPaise = 0;
  let outstandingPaise = 0;
  let overduePaise = 0;
  let dueSoonCount = 0;

  let paidCount = 0;
  let partialCount = 0;
  let unpaidCount = 0;
  let overdueCount = 0;
  let draftCount = 0;

  docs.forEach((inv: any) => {
    totalInvoices += 1;
    if (inv.status === 'Draft') {
      draftCount += 1;
      return;
    }
    if (inv.status === 'Void') {
      return;
    }

    const derived = deriveInvoicePaymentState(
      inv.grandTotalPaise,
      inv.paidAmountPaise,
      inv.dueDate,
      inv.status,
      todayIso
    );

    totalInvoicedValuePaise += Number(inv.grandTotalPaise || 0);
    totalPaidPaise += Number(inv.paidAmountPaise || 0);
    outstandingPaise += derived.balanceDuePaise;

    if (derived.isOverdue) {
      overduePaise += derived.balanceDuePaise;
      overdueCount += 1;
    }
    if (derived.isDueSoon) {
      dueSoonCount += 1;
    }
    if (derived.paymentState === 'Paid') paidCount += 1;
    else if (derived.paymentState === 'Partially Paid') partialCount += 1;
    else if (derived.paymentState === 'Unpaid') unpaidCount += 1;
  });

  return {
    kpis: {
      totalInvoices,
      totalInvoicedValuePaise,
      totalPaidPaise,
      outstandingPaise,
      overduePaise,
      dueSoonCount,
    },
    tabs: {
      all: totalInvoices,
      paid: paidCount,
      partial: partialCount,
      unpaid: unpaidCount,
      overdue: overdueCount,
      draft: draftCount,
    },
  };
}

export async function listInvoicesPaginated(
  _actor: AuthenticatedActor,
  query: {
    tab?: string;
    search?: string;
    clientId?: string;
    status?: string;
    ownerId?: string;
    issueDate?: string;
    dueSoonOnly?: string;
    page?: number;
    limit?: number;
  } = {}
) {
  const todayIso = getTodayKolkataIso();
  const filter: Record<string, unknown> = { isDeleted: false };
  if (query.clientId) filter.clientId = new Types.ObjectId(query.clientId);
  if (query.ownerId) filter.createdByEmployeeId = new Types.ObjectId(query.ownerId);
  if (query.issueDate) filter.issueDate = query.issueDate;

  const docs = await InvoiceModel.find(filter)
    .sort({ createdAt: -1 })
    .populate('clientId', 'companyName clientCode')
    .populate('projectId', 'name')
    .populate('quotationId', 'quoteNumber')
    .populate('createdByEmployeeId', 'fullName')
    .lean();

  let rows = docs.map((d: any) => serializeInvoiceRow(d, todayIso));

  if (query.tab === 'paid') {
    rows = rows.filter((r) => r.status === 'Issued' && r.paymentState === 'Paid');
  } else if (query.tab === 'partial') {
    rows = rows.filter((r) => r.status === 'Issued' && r.paymentState === 'Partially Paid');
  } else if (query.tab === 'unpaid') {
    rows = rows.filter((r) => r.status === 'Issued' && r.paymentState === 'Unpaid');
  } else if (query.tab === 'overdue') {
    rows = rows.filter((r) => r.status === 'Issued' && r.isOverdue);
  } else if (query.tab === 'draft') {
    rows = rows.filter((r) => r.status === 'Draft');
  }

  if (query.status && query.status !== 'All') {
    rows = rows.filter((r) => r.displayStatus === query.status || r.status === query.status);
  }
  if (query.dueSoonOnly === 'true') {
    rows = rows.filter((r) => r.isDueSoon);
  }
  if (query.search) {
    const s = query.search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.invoiceNumber.toLowerCase().includes(s) ||
        r.clientName.toLowerCase().includes(s) ||
        r.projectName.toLowerCase().includes(s)
    );
  }

  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(query.limit || 8)));
  const totalCount = rows.length;
  const paged = rows.slice((page - 1) * limit, page * limit);

  return {
    items: paged,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
  };
}

export async function updateDraftInvoice(actor: AuthenticatedActor, id: string, body: any) {
  const inv = await InvoiceModel.findOne({ _id: id, isDeleted: false });
  if (!inv) throw new NotFoundError('Invoice not found.');
  if (inv.status !== 'Draft') {
    throw new ConflictError('Only Draft invoices can be edited. Use void/credit for issued invoices.');
  }

  if (body.lineItems) {
    const totals = computeLineItemsAndTotals(
      body.lineItems,
      body.supplyType || inv.supplyType || 'Intra-State'
    );
    Object.assign(inv, totals);
  }
  if (body.supplyType) inv.supplyType = body.supplyType;
  if (body.issueDate) inv.issueDate = body.issueDate;
  if (body.dueDate) inv.dueDate = body.dueDate;
  if (body.paymentTerms !== undefined) inv.paymentTerms = body.paymentTerms;
  if (body.notes !== undefined) inv.notes = body.notes;
  await inv.save();
  return inv;
}

export async function duplicateInvoiceById(actor: AuthenticatedActor, id: string) {
  const src = await InvoiceModel.findOne({ _id: id, isDeleted: false }).lean();
  if (!src) throw new NotFoundError('Invoice not found.');

  const todayIso = getTodayKolkataIso();
  const dueDt = new Date(`${todayIso}T00:00:00.000Z`);
  dueDt.setUTCDate(dueDt.getUTCDate() + 15);
  const dueIso = dueDt.toISOString().slice(0, 10);

  const invoiceNumber = await nextInvoiceNumber();
  const copy = await InvoiceModel.create({
    invoiceNumber,
    clientId: src.clientId,
    projectId: src.projectId || null,
    quotationId: src.quotationId || null,
    createdByEmployeeId: getActorEmpId(actor),
    status: 'Draft',
    currency: 'INR',
    supplyType: src.supplyType || 'Intra-State',
    issueDate: todayIso,
    dueDate: dueIso,
    lineItems: src.lineItems || [],
    subtotalPaise: src.subtotalPaise,
    totalDiscountPaise: src.totalDiscountPaise,
    taxableAmountPaise: src.taxableAmountPaise,
    cgstPaise: src.cgstPaise,
    sgstPaise: src.sgstPaise,
    igstPaise: src.igstPaise,
    totalTaxPaise: src.totalTaxPaise,
    grandTotalPaise: src.grandTotalPaise,
    paidAmountPaise: 0,
    paymentTerms: src.paymentTerms,
    notes: src.notes,
  });

  return copy;
}

export async function importInvoicesFromRows(
  actor: AuthenticatedActor,
  rows: Array<{
    clientId: string;
    issueDate: string;
    dueDate: string;
    description: string;
    quantity: number;
    unitPricePaise: number;
    taxRatePercent?: number;
  }>
) {
  let imported = 0;
  const errors: Array<{ row: number; message: string }> = [];

  for (let idx = 0; idx < rows.length; idx++) {
    try {
      const r = rows[idx];
      const clientExists = await ClientModel.exists({ _id: r.clientId, isDeleted: false });
      if (!clientExists) throw new NotFoundError('Client not found.');

      const totals = computeLineItemsAndTotals(
        [
          {
            description: r.description,
            quantity: r.quantity || 1,
            unit: 'Units',
            unitPricePaise: r.unitPricePaise,
            discountPercent: 0,
            taxRatePercent: r.taxRatePercent ?? 18,
          },
        ],
        'Intra-State'
      );
      const invoiceNumber = await nextInvoiceNumber();
      await InvoiceModel.create({
        invoiceNumber,
        clientId: new Types.ObjectId(r.clientId),
        createdByEmployeeId: getActorEmpId(actor),
        status: 'Draft',
        currency: 'INR',
        supplyType: 'Intra-State',
        issueDate: r.issueDate,
        dueDate: r.dueDate,
        paidAmountPaise: 0,
        ...totals,
      });
      imported += 1;
    } catch (err: any) {
      errors.push({ row: idx + 1, message: err?.message || 'Invalid row' });
    }
  }

  return { imported, failed: errors.length, errors };
}

export async function exportInvoicesCsv(actor: AuthenticatedActor, query: Record<string, any>) {
  if (!hasModulePermission(actor, 'invoices', 'export')) {
    throw new PermissionDeniedError('Missing invoices export permission.');
  }
  const res = await listInvoicesPaginated(actor, { ...query, page: 1, limit: 100 });
  const headers = [
    'Invoice No.',
    'Client',
    'Project / Reference',
    'Invoice Date',
    'Due Date',
    'Invoice Value (INR)',
    'Paid Amount (INR)',
    'Balance Due (INR)',
    'Status',
  ];
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...res.items.map((inv) =>
      [
        inv.invoiceNumber,
        inv.clientName,
        inv.projectName,
        inv.issueDate,
        inv.dueDate,
        (inv.grandTotalPaise / 100).toFixed(2),
        (inv.paidAmountPaise / 100).toFixed(2),
        (inv.balanceDuePaise / 100).toFixed(2),
        inv.displayStatus,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}

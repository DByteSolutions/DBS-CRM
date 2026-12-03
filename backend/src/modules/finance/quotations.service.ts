import { Types } from 'mongoose';
import type { AuthenticatedActor } from '@dream-byte/shared';
import {
  ConflictError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { hasModulePermission } from '../../authorization/permissionEvaluator.js';
import { ClientModel, DealModel } from '../../models/crm/index.js';
import { QuotationModel } from '../../models/finance/index.js';
import { CounterModel } from '../../models/system/index.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import {
  computeLineItemsAndTotals,
  daysDiffKolkata,
  getTodayKolkataIso,
  sanitizeCsvCell,
} from './finance.service.js';

async function nextQuotationNumber(): Promise<string> {
  const yr = getTodayKolkataIso().slice(0, 4);
  const doc = await CounterModel.findOneAndUpdate(
    { key: `quotation_${yr}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `DBS-QUO-${yr}-${String(doc.seq).padStart(3, '0')}`;
}

function getActorName(actor: AuthenticatedActor): string {
  return actor.employee?.fullName || actor.user.email || 'CRM User';
}

function getActorEmpId(actor: AuthenticatedActor): Types.ObjectId {
  return new Types.ObjectId(actor.employee?.id || actor.user.id);
}

function deriveEffectiveQuotationStatus(status: string, validUntil: string, todayIso: string): string {
  if (['Accepted', 'Rejected', 'Cancelled'].includes(status)) return status;
  if (status === 'Pending Approval' && validUntil < todayIso) return 'Expired';
  if (status === 'Expired') return 'Expired';
  return status;
}

function serializeQuotationRow(q: any, todayIso: string) {
  const client = q.clientId && typeof q.clientId === 'object' ? q.clientId : null;
  const deal = q.dealId && typeof q.dealId === 'object' ? q.dealId : null;
  const owner = q.createdByEmployeeId && typeof q.createdByEmployeeId === 'object' ? q.createdByEmployeeId : null;
  const effectiveStatus = deriveEffectiveQuotationStatus(q.status, q.validUntil, todayIso);
  const daysToExpiry = daysDiffKolkata(todayIso, q.validUntil);
  const isExpiringSoon =
    !['Accepted', 'Rejected', 'Cancelled', 'Expired'].includes(effectiveStatus) &&
    daysToExpiry >= 0 &&
    daysToExpiry <= 7;

  return {
    id: String(q._id),
    quoteNumber: q.quoteNumber,
    title: q.title || q.lineItems?.[0]?.description || 'Commercial Quotation',
    clientId: client?._id ? String(client._id) : String(q.clientId),
    clientName: client?.companyName || 'Client',
    clientCode: client?.clientCode || '',
    dealId: deal?._id ? String(deal._id) : q.dealId ? String(q.dealId) : null,
    opportunityName: deal?.title || '—',
    ownerId: owner?._id ? String(owner._id) : String(q.createdByEmployeeId || ''),
    ownerName: owner?.fullName || 'CRM Representative',
    ownerInitials:
      owner?.initials ||
      String(owner?.fullName || 'CR')
        .split(/\s+/)
        .map((p: string) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
    status: q.status,
    effectiveStatus,
    supplyType: q.supplyType || 'Intra-State',
    issueDate: q.issueDate,
    validUntil: q.validUntil,
    daysToExpiry,
    isExpiringSoon,
    lineItems: q.lineItems || [],
    subtotalPaise: Number(q.subtotalPaise || 0),
    totalDiscountPaise: Number(q.totalDiscountPaise || 0),
    taxableAmountPaise: Number(q.taxableAmountPaise || 0),
    cgstPaise: Number(q.cgstPaise || 0),
    sgstPaise: Number(q.sgstPaise || 0),
    igstPaise: Number(q.igstPaise || 0),
    totalTaxPaise: Number(q.totalTaxPaise || 0),
    grandTotalPaise: Number(q.grandTotalPaise || 0),
    convertedInvoiceId: q.convertedInvoiceId ? String(q.convertedInvoiceId) : null,
    paymentTerms: q.paymentTerms || '',
    termsAndConditions: q.termsAndConditions || '',
    notes: q.notes || '',
    activityHistory: q.activityHistory || [],
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  };
}

export async function getQuotationsSummary(_actor: AuthenticatedActor) {
  const todayIso = getTodayKolkataIso();
  const docs = await QuotationModel.find({ isDeleted: false })
    .select('status validUntil grandTotalPaise issueDate')
    .lean();

  let totalQuotations = 0;
  let totalValuePaise = 0;
  let acceptedCount = 0;
  let acceptedValuePaise = 0;
  let pendingCount = 0;
  let pendingValuePaise = 0;
  let rejectedCount = 0;
  let rejectedValuePaise = 0;
  let expiredCount = 0;
  let expiringSoonCount = 0;

  docs.forEach((q: any) => {
    totalQuotations += 1;
    const val = Number(q.grandTotalPaise || 0);
    totalValuePaise += val;
    const eff = deriveEffectiveQuotationStatus(q.status, q.validUntil, todayIso);
    const days = daysDiffKolkata(todayIso, q.validUntil);

    if (eff === 'Accepted' || eff === 'Approved') {
      acceptedCount += 1;
      acceptedValuePaise += val;
    } else if (eff === 'Pending Approval' || eff === 'Draft') {
      pendingCount += 1;
      pendingValuePaise += val;
    } else if (eff === 'Rejected') {
      rejectedCount += 1;
      rejectedValuePaise += val;
    } else if (eff === 'Expired') {
      expiredCount += 1;
    }

    if (!['Accepted', 'Rejected', 'Cancelled', 'Expired'].includes(eff) && days >= 0 && days <= 7) {
      expiringSoonCount += 1;
    }
  });

  return {
    kpis: {
      totalQuotations,
      totalValuePaise,
      acceptedCount,
      acceptedValuePaise,
      acceptedPct: totalQuotations > 0 ? Number(((acceptedCount / totalQuotations) * 100).toFixed(1)) : 0,
      pendingCount,
      pendingValuePaise,
      pendingPct: totalQuotations > 0 ? Number(((pendingCount / totalQuotations) * 100).toFixed(1)) : 0,
      rejectedCount,
      rejectedValuePaise,
      rejectedPct: totalQuotations > 0 ? Number(((rejectedCount / totalQuotations) * 100).toFixed(1)) : 0,
      expiringSoonCount,
    },
    tabs: {
      all: totalQuotations,
      pending: pendingCount,
      accepted: acceptedCount,
      rejected: rejectedCount,
      expired: expiredCount,
    },
  };
}

export async function listQuotationsPaginated(
  _actor: AuthenticatedActor,
  query: {
    tab?: string;
    search?: string;
    clientId?: string;
    status?: string;
    ownerId?: string;
    issueDate?: string;
    expiringSoon?: string;
    sortBy?: string;
    sortDirection?: string;
    page?: number;
    limit?: number;
  } = {}
) {
  const todayIso = getTodayKolkataIso();
  const filter: Record<string, unknown> = { isDeleted: false };
  if (query.clientId) filter.clientId = new Types.ObjectId(query.clientId);
  if (query.ownerId) filter.createdByEmployeeId = new Types.ObjectId(query.ownerId);
  if (query.issueDate) filter.issueDate = query.issueDate;

  const docs = await QuotationModel.find(filter)
    .sort({ createdAt: -1 })
    .populate('clientId', 'companyName clientCode')
    .populate('dealId', 'title')
    .populate('createdByEmployeeId', 'fullName initials')
    .lean();

  let rows = docs.map((d: any) => serializeQuotationRow(d, todayIso));

  if (query.tab === 'pending') {
    rows = rows.filter((r) => r.effectiveStatus === 'Pending Approval' || r.effectiveStatus === 'Draft');
  } else if (query.tab === 'accepted') {
    rows = rows.filter((r) => r.effectiveStatus === 'Accepted' || r.effectiveStatus === 'Approved');
  } else if (query.tab === 'rejected') {
    rows = rows.filter((r) => r.effectiveStatus === 'Rejected');
  } else if (query.tab === 'expired') {
    rows = rows.filter((r) => r.effectiveStatus === 'Expired');
  }

  if (query.status && query.status !== 'All') {
    rows = rows.filter((r) => r.effectiveStatus === query.status || r.status === query.status);
  }
  if (query.expiringSoon === 'true') {
    rows = rows.filter((r) => r.isExpiringSoon);
  }
  if (query.search) {
    const s = query.search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.quoteNumber.toLowerCase().includes(s) ||
        r.clientName.toLowerCase().includes(s) ||
        r.opportunityName.toLowerCase().includes(s) ||
        r.title.toLowerCase().includes(s)
    );
  }

  if (query.sortBy === 'grandTotalPaise') {
    const dir = query.sortDirection === 'asc' ? 1 : -1;
    rows.sort((a, b) => (a.grandTotalPaise - b.grandTotalPaise) * dir);
  } else if (query.sortBy === 'validUntil') {
    const dir = query.sortDirection === 'asc' ? 1 : -1;
    rows.sort((a, b) => a.validUntil.localeCompare(b.validUntil) * dir);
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

export async function getQuotationDetailById(id: string) {
  const todayIso = getTodayKolkataIso();
  const q = await QuotationModel.findOne({ _id: id, isDeleted: false })
    .populate('clientId', 'companyName clientCode billingAddress')
    .populate('dealId', 'title dealCode')
    .populate('createdByEmployeeId', 'fullName initials')
    .populate('convertedInvoiceId', 'invoiceNumber status grandTotalPaise')
    .lean();

  if (!q) throw new NotFoundError('Quotation not found.');
  return {
    quotation: serializeQuotationRow(q, todayIso),
    convertedInvoice: (q as any).convertedInvoiceId
      ? {
          id: String((q as any).convertedInvoiceId._id),
          invoiceNumber: (q as any).convertedInvoiceId.invoiceNumber,
          status: (q as any).convertedInvoiceId.status,
          grandTotalPaise: Number((q as any).convertedInvoiceId.grandTotalPaise || 0),
        }
      : null,
  };
}

export async function createFullQuotation(actor: AuthenticatedActor, body: any) {
  const clientExists = await ClientModel.exists({ _id: body.clientId, isDeleted: false });
  if (!clientExists) throw new NotFoundError('Selected client was not found.');

  if (body.dealId) {
    const dealExists = await DealModel.exists({ _id: body.dealId, isDeleted: false });
    if (!dealExists) throw new NotFoundError('Referenced sales opportunity was not found.');
  }

  const totals = computeLineItemsAndTotals(body.lineItems, body.supplyType || 'Intra-State');
  const quoteNumber = await nextQuotationNumber();
  const initialStatus = body.submitImmediately ? 'Pending Approval' : 'Draft';

  const created = await QuotationModel.create({
    quoteNumber,
    title: body.title?.trim() || body.lineItems?.[0]?.description || 'Commercial Quotation',
    clientId: new Types.ObjectId(body.clientId),
    dealId: body.dealId ? new Types.ObjectId(body.dealId) : null,
    createdByEmployeeId: getActorEmpId(actor),
    status: initialStatus,
    currency: 'INR',
    supplyType: body.supplyType || 'Intra-State',
    issueDate: body.issueDate,
    validUntil: body.validUntil,
    paymentTerms: body.paymentTerms,
    termsAndConditions: body.termsAndConditions,
    notes: body.notes,
    activityHistory: [
      {
        action: initialStatus === 'Pending Approval' ? 'Quotation Submitted' : 'Quotation Created (Draft)',
        actorName: getActorName(actor),
        timestamp: new Date(),
      },
    ],
    ...totals,
  });

  return created;
}

export async function duplicateQuotationById(actor: AuthenticatedActor, id: string) {
  const src = await QuotationModel.findOne({ _id: id, isDeleted: false }).lean();
  if (!src) throw new NotFoundError('Quotation not found.');

  const quoteNumber = await nextQuotationNumber();
  const copy = await QuotationModel.create({
    quoteNumber,
    title: src.title ? `${src.title} (Copy)` : 'Commercial Quotation (Copy)',
    clientId: src.clientId,
    dealId: src.dealId || null,
    createdByEmployeeId: getActorEmpId(actor),
    status: 'Draft',
    currency: 'INR',
    supplyType: src.supplyType || 'Intra-State',
    issueDate: getTodayKolkataIso(),
    validUntil: src.validUntil,
    lineItems: src.lineItems || [],
    subtotalPaise: src.subtotalPaise,
    totalDiscountPaise: src.totalDiscountPaise,
    taxableAmountPaise: src.taxableAmountPaise,
    cgstPaise: src.cgstPaise,
    sgstPaise: src.sgstPaise,
    igstPaise: src.igstPaise,
    totalTaxPaise: src.totalTaxPaise,
    grandTotalPaise: src.grandTotalPaise,
    paymentTerms: src.paymentTerms,
    termsAndConditions: src.termsAndConditions,
    notes: src.notes,
    activityHistory: [
      {
        action: `Duplicated from ${src.quoteNumber}`,
        actorName: getActorName(actor),
        timestamp: new Date(),
      },
    ],
  });

  return copy;
}

export async function transitionQuotationStatus(
  actor: AuthenticatedActor,
  id: string,
  targetStatus: 'Pending Approval' | 'Accepted' | 'Rejected',
  reason?: string
) {
  if (
    ['Accepted', 'Rejected'].includes(targetStatus) &&
    !hasModulePermission(actor, 'quotations', 'approve')
  ) {
    throw new PermissionDeniedError('Missing quotations approve permission.');
  }

  const doc = await QuotationModel.findOne({ _id: id, isDeleted: false });
  if (!doc) throw new NotFoundError('Quotation not found.');

  const todayIso = getTodayKolkataIso();
  const eff = deriveEffectiveQuotationStatus(doc.status, doc.validUntil, todayIso);

  if (targetStatus === 'Accepted' && eff === 'Expired') {
    throw new ValidationError('Expired quotations cannot be accepted without updating validity.');
  }
  if (doc.convertedInvoiceId && targetStatus === 'Rejected') {
    throw new ConflictError('Cannot reject a quotation already converted to an invoice.');
  }

  doc.status = targetStatus;
  doc.activityHistory = doc.activityHistory || [];
  doc.activityHistory.push({
    action: `Status changed to ${targetStatus}`,
    actorName: getActorName(actor),
    reason,
    timestamp: new Date(),
  });
  await doc.save();

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'SETTINGS_UPDATED',
    targetResource: 'quotations',
    targetId: String(doc._id),
    requestId: 'quotation-lifecycle',
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    metadata: { operation: `QUOTATION_${targetStatus.toUpperCase()}`, quoteNumber: doc.quoteNumber, reason },
  }).catch(() => undefined);

  return doc;
}

export async function importQuotationsFromRows(
  actor: AuthenticatedActor,
  rows: Array<{
    clientId: string;
    title?: string;
    issueDate: string;
    validUntil: string;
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
      await createFullQuotation(actor, {
        clientId: r.clientId,
        title: r.title || r.description,
        issueDate: r.issueDate,
        validUntil: r.validUntil,
        supplyType: 'Intra-State',
        lineItems: [
          {
            description: r.description,
            quantity: r.quantity || 1,
            unit: 'Units',
            unitPricePaise: r.unitPricePaise,
            discountPercent: 0,
            taxRatePercent: r.taxRatePercent ?? 18,
          },
        ],
      });
      imported += 1;
    } catch (err: any) {
      errors.push({ row: idx + 1, message: err?.message || 'Invalid row' });
    }
  }

  return { imported, failed: errors.length, errors };
}

export async function exportQuotationsCsv(actor: AuthenticatedActor, query: Record<string, any>) {
  if (!hasModulePermission(actor, 'quotations', 'export')) {
    throw new PermissionDeniedError('Missing quotations export permission.');
  }
  const res = await listQuotationsPaginated(actor, { ...query, page: 1, limit: 100 });
  const headers = [
    'Quotation No.',
    'Title',
    'Client',
    'Opportunity',
    'Issue Date',
    'Valid Till',
    'Value (INR)',
    'Status',
    'Owner',
  ];
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...res.items.map((q) =>
      [
        q.quoteNumber,
        q.title,
        q.clientName,
        q.opportunityName,
        q.issueDate,
        q.validUntil,
        (q.grandTotalPaise / 100).toFixed(2),
        q.effectiveStatus,
        q.ownerName,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}

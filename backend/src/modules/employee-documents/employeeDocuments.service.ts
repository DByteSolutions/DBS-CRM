import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { Types } from 'mongoose';
import {
  ConflictError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  hasModulePermission,
  hasSensitivePermission,
} from '../../authorization/permissionEvaluator.js';
import { EmployeeModel } from '../../models/identity/index.js';
import {
  DocumentActivityAction,
  EmployeeDocumentActivityModel,
  EmployeeDocumentModel,
  EmployeeDocumentTypeModel,
  HRRecordModel,
} from '../../models/hr/index.js';

const STORAGE_ROOT = path.resolve(process.cwd(), 'uploads', 'employee-documents');

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
]);

const DEFAULT_DOCUMENT_TYPES = [
  {
    name: 'Employment Agreement',
    description: 'Signed employment contract or service agreement.',
    requiredForEnrollment: true,
    expiryRequired: false,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'doc', 'docx'],
    maxFileSizeMb: 15,
    retentionClassification: 'Permanent' as const,
    isActive: true,
    isSystemDefault: true,
  },
  {
    name: 'Offer Letter',
    description: 'Accepted formal offer of employment.',
    requiredForEnrollment: true,
    expiryRequired: false,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'doc', 'docx'],
    maxFileSizeMb: 15,
    retentionClassification: 'Permanent' as const,
    isActive: true,
    isSystemDefault: true,
  },
  {
    name: 'Identity Verification Record',
    description: 'Government-issued identity verification (PAN, Passport, National ID).',
    requiredForEnrollment: true,
    expiryRequired: true,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'png', 'jpg', 'jpeg'],
    maxFileSizeMb: 10,
    retentionClassification: 'Statutory' as const,
    isActive: true,
    isSystemDefault: true,
  },
  {
    name: 'Address Verification Record',
    description: 'Current residential address verification record.',
    requiredForEnrollment: true,
    expiryRequired: false,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'png', 'jpg', 'jpeg'],
    maxFileSizeMb: 10,
    retentionClassification: 'Statutory' as const,
    isActive: true,
    isSystemDefault: true,
  },
  {
    name: 'Education Verification Record',
    description: 'Degree certificates and academic transcripts.',
    requiredForEnrollment: false,
    expiryRequired: false,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'png', 'jpg', 'jpeg'],
    maxFileSizeMb: 15,
    retentionClassification: 'Standard HR' as const,
    isActive: true,
    isSystemDefault: true,
  },
  {
    name: 'Experience Certificate',
    description: 'Prior employment experience and relieving letters.',
    requiredForEnrollment: false,
    expiryRequired: false,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'],
    maxFileSizeMb: 15,
    retentionClassification: 'Standard HR' as const,
    isActive: true,
    isSystemDefault: true,
  },
  {
    name: 'Non-Disclosure Agreement',
    description: 'Confidentiality and IP assignment agreement.',
    requiredForEnrollment: true,
    expiryRequired: true,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'doc', 'docx'],
    maxFileSizeMb: 15,
    retentionClassification: 'Permanent' as const,
    isActive: true,
    isSystemDefault: true,
  },
  {
    name: 'Policy Acknowledgement',
    description: 'Signed employee handbook and compliance policy acknowledgements.',
    requiredForEnrollment: false,
    expiryRequired: true,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'doc', 'docx'],
    maxFileSizeMb: 10,
    retentionClassification: 'Standard HR' as const,
    isActive: true,
    isSystemDefault: true,
  },
  {
    name: 'Other HR Documents',
    description: 'Miscellaneous authorized HR personnel documents.',
    requiredForEnrollment: false,
    expiryRequired: false,
    verificationRequired: true,
    allowedFileTypes: ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'],
    maxFileSizeMb: 15,
    retentionClassification: 'Standard HR' as const,
    isActive: true,
    isSystemDefault: true,
  },
];

export function getTodayKolkataIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function computeDaysRemainingKolkata(expiryIso: string, todayIso: string = getTodayKolkataIso()): number {
  const [ey, em, ed] = expiryIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const expMs = Date.UTC(ey, em - 1, ed);
  const todayMs = Date.UTC(ty, tm - 1, td);
  return Math.round((expMs - todayMs) / (24 * 60 * 60 * 1000));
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

export function validateDocumentFileSignature(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  maxBytes: number = 15 * 1024 * 1024
): { ext: string; normalizedMime: string } {
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new ValidationError(
      `Document file must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`
    );
  }
  const ext = path.extname(fileName).toLowerCase().replace('.', '');
  if (!['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'].includes(ext)) {
    throw new ValidationError('Only PDF, DOC, DOCX, PNG, and JPG/JPEG files are permitted.');
  }

  const normalizedMime = mimeType.toLowerCase().split(';')[0].trim();
  if (!ALLOWED_DOC_MIMES.has(normalizedMime)) {
    throw new ValidationError('Unsupported document MIME type.');
  }

  const head4 = buffer.subarray(0, 4);
  if (ext === 'pdf') {
    if (head4.toString('ascii') !== '%PDF' || normalizedMime !== 'application/pdf') {
      throw new ValidationError('Invalid PDF signature or MIME type mismatch.');
    }
  } else if (ext === 'docx') {
    const isZip = head4[0] === 0x50 && head4[1] === 0x4b && head4[2] === 0x03 && head4[3] === 0x04;
    if (!isZip) {
      throw new ValidationError('Invalid DOCX file signature.');
    }
  } else if (ext === 'doc') {
    const isOle2 =
      head4[0] === 0xd0 && head4[1] === 0xcf && head4[2] === 0x11 && head4[3] === 0xe0;
    if (!isOle2) {
      throw new ValidationError('Invalid DOC file signature.');
    }
  } else if (ext === 'png') {
    const isPng =
      head4[0] === 0x89 && head4[1] === 0x50 && head4[2] === 0x4e && head4[3] === 0x47;
    if (!isPng || normalizedMime !== 'image/png') {
      throw new ValidationError('Invalid PNG file signature or MIME type mismatch.');
    }
  } else if (ext === 'jpg' || ext === 'jpeg') {
    const isJpg = head4[0] === 0xff && head4[1] === 0xd8 && head4[2] === 0xff;
    if (!isJpg || normalizedMime !== 'image/jpeg') {
      throw new ValidationError('Invalid JPEG file signature or MIME type mismatch.');
    }
  }

  return { ext, normalizedMime };
}

function decodeBase64Document(contentBase64: string): Buffer {
  const commaIdx = contentBase64.indexOf(',');
  const raw = commaIdx >= 0 ? contentBase64.slice(commaIdx + 1) : contentBase64;
  return Buffer.from(raw, 'base64');
}

function safeStorageFileName(ext: string): string {
  return `${crypto.randomUUID()}.${ext}`;
}

function resolveSafeStoragePath(storageKey: string): string {
  const cleanKey = path.basename(storageKey);
  const fullPath = path.resolve(STORAGE_ROOT, cleanKey);
  if (!fullPath.startsWith(STORAGE_ROOT)) {
    throw new PermissionDeniedError('Invalid storage path.');
  }
  return fullPath;
}

async function generateDocumentCode(): Promise<string> {
  const count = await EmployeeDocumentModel.countDocuments();
  return `DOC-EMP-${String(count + 1).padStart(5, '0')}`;
}

export async function ensureDefaultDocumentTypes(): Promise<void> {
  const existing = await EmployeeDocumentTypeModel.countDocuments();
  if (existing === 0) {
    await EmployeeDocumentTypeModel.insertMany(DEFAULT_DOCUMENT_TYPES, { ordered: false }).catch(
      () => undefined
    );
  }
}

async function getScopedEmployeeIds(actor: AuthenticatedActor): Promise<Types.ObjectId[] | null> {
  const grant = actor.effectiveGrants.modules.hr_documents;
  if (!grant) {
    throw new PermissionDeniedError('Missing hr_documents view permission.');
  }
  if (grant.scope === 'all') return null;

  const actorEmpId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;
  if (grant.scope === 'own') {
    return actorEmpId ? [actorEmpId] : [];
  }
  if (grant.scope === 'team') {
    if (!actorEmpId) return [];
    const reports = await EmployeeModel.find({
      $or: [{ _id: actorEmpId }, { reportingManagerId: actorEmpId }],
    })
      .select('_id')
      .lean();
    return reports.map((e: any) => new Types.ObjectId(String(e._id)));
  }
  return actorEmpId ? [actorEmpId] : [];
}

function assertDocumentScope(
  actor: AuthenticatedActor,
  docEmployeeId: string,
  allowedIds: Types.ObjectId[] | null
) {
  if (allowedIds === null) return;
  const match = allowedIds.some((id) => String(id) === String(docEmployeeId));
  if (!match) {
    throw new PermissionDeniedError('You are not authorized to access documents for this employee.');
  }
}

async function recordDocumentActivity(params: {
  documentId?: Types.ObjectId | string | null;
  documentCode?: string;
  documentTitle?: string;
  employeeId?: Types.ObjectId | string | null;
  employeeName?: string;
  employeeCode?: string;
  actionType: DocumentActivityAction;
  actor: AuthenticatedActor;
  previousStatus?: string;
  newStatus?: string;
  reason?: string;
  details?: string;
  syncHrRecord?: boolean;
}) {
  await EmployeeDocumentActivityModel.create({
    documentId: params.documentId || null,
    documentCode: params.documentCode,
    documentTitle: params.documentTitle,
    employeeId: params.employeeId || null,
    employeeName: params.employeeName,
    employeeCode: params.employeeCode,
    actionType: params.actionType,
    actorId: params.actor.user?.id ? new Types.ObjectId(params.actor.user.id) : null,
    actorName: params.actor.employee?.fullName || params.actor.user?.email || 'HR Reviewer',
    previousStatus: params.previousStatus,
    newStatus: params.newStatus,
    reason: params.reason,
    details: params.details,
  });

  if (params.syncHrRecord && params.employeeId) {
    await HRRecordModel.updateOne(
      { employeeId: new Types.ObjectId(String(params.employeeId)) },
      {
        $push: {
          activities: {
            actorName: params.actor.employee?.fullName || params.actor.user?.email || 'HR Reviewer',
            action: params.actionType,
            timestamp: new Date().toISOString(),
            details: `${params.documentTitle || 'Document'} (${params.newStatus || 'Updated'})`,
          },
        },
      }
    ).catch(() => undefined);
  }
}

export async function listDocumentTypes() {
  await ensureDefaultDocumentTypes();
  const types = await EmployeeDocumentTypeModel.find().sort({ isSystemDefault: -1, name: 1 }).lean();
  const counts = await EmployeeDocumentModel.aggregate([
    { $match: { isDeleted: false, isCurrentVersion: { $ne: false } } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countMap = new Map<string, number>(counts.map((c: any) => [String(c._id), Number(c.count)]));

  return types.map((t: any) => ({
    id: String(t._id),
    name: t.name,
    description: t.description || '',
    requiredForEnrollment: Boolean(t.requiredForEnrollment),
    expiryRequired: Boolean(t.expiryRequired),
    verificationRequired: Boolean(t.verificationRequired),
    allowedFileTypes: t.allowedFileTypes || ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'],
    maxFileSizeMb: Number(t.maxFileSizeMb || 15),
    retentionClassification: t.retentionClassification || 'Standard HR',
    isActive: Boolean(t.isActive),
    isSystemDefault: Boolean(t.isSystemDefault),
    documentCount: countMap.get(t.name) || 0,
  }));
}

export async function createDocumentType(
  actor: AuthenticatedActor,
  body: Record<string, any>
) {
  if (!hasModulePermission(actor, 'hr_documents', 'manage')) {
    throw new PermissionDeniedError('Managing document types requires hr_documents manage permission.');
  }
  const existing = await EmployeeDocumentTypeModel.findOne({ name: body.name.trim() }).lean();
  if (existing) {
    throw new ConflictError(`Document type "${body.name.trim()}" already exists.`);
  }
  const created = await EmployeeDocumentTypeModel.create({
    name: body.name.trim(),
    description: body.description,
    requiredForEnrollment: Boolean(body.requiredForEnrollment),
    expiryRequired: Boolean(body.expiryRequired),
    verificationRequired: body.verificationRequired ?? true,
    allowedFileTypes: body.allowedFileTypes || ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'],
    maxFileSizeMb: body.maxFileSizeMb ?? 15,
    retentionClassification: body.retentionClassification || 'Standard HR',
    isActive: body.isActive ?? true,
    isSystemDefault: false,
  });
  return created;
}

export async function updateDocumentType(
  actor: AuthenticatedActor,
  typeId: string,
  body: Record<string, any>
) {
  if (!hasModulePermission(actor, 'hr_documents', 'manage')) {
    throw new PermissionDeniedError('Managing document types requires hr_documents manage permission.');
  }
  const docType = await EmployeeDocumentTypeModel.findById(typeId);
  if (!docType) {
    throw new NotFoundError('Document type not found.');
  }
  if (body.name && body.name.trim() !== docType.name) {
    const referenced = await EmployeeDocumentModel.countDocuments({
      category: docType.name,
      isDeleted: false,
    });
    if (referenced > 0) {
      throw new ConflictError(
        `Cannot rename "${docType.name}" while ${referenced} active document(s) reference it.`
      );
    }
    docType.name = body.name.trim();
  }
  if (body.description !== undefined) docType.description = body.description;
  if (body.requiredForEnrollment !== undefined)
    docType.requiredForEnrollment = body.requiredForEnrollment;
  if (body.expiryRequired !== undefined) docType.expiryRequired = body.expiryRequired;
  if (body.verificationRequired !== undefined)
    docType.verificationRequired = body.verificationRequired;
  if (body.allowedFileTypes !== undefined) docType.allowedFileTypes = body.allowedFileTypes;
  if (body.maxFileSizeMb !== undefined) docType.maxFileSizeMb = body.maxFileSizeMb;
  if (body.retentionClassification !== undefined)
    docType.retentionClassification = body.retentionClassification;
  if (body.isActive !== undefined) docType.isActive = body.isActive;
  await docType.save();
  return docType;
}

export async function getDocumentsSummary(actor: AuthenticatedActor) {
  await ensureDefaultDocumentTypes();
  const allowedIds = await getScopedEmployeeIds(actor);
  const todayIso = getTodayKolkataIso();
  const warningDays = 30;
  const warningEndIso = addDaysIso(todayIso, warningDays);

  const baseMatch: Record<string, unknown> = {
    isDeleted: false,
    isCurrentVersion: { $ne: false },
  };
  if (allowedIds !== null) {
    baseMatch.employeeId = { $in: allowedIds };
  }

  const [totalDocuments, verified, pendingReview, rejected, expiringSoon, pendingQueueDocs] =
    await Promise.all([
      EmployeeDocumentModel.countDocuments(baseMatch),
      EmployeeDocumentModel.countDocuments({ ...baseMatch, verificationStatus: 'Verified' }),
      EmployeeDocumentModel.countDocuments({ ...baseMatch, verificationStatus: 'Pending Review' }),
      EmployeeDocumentModel.countDocuments({ ...baseMatch, verificationStatus: 'Rejected' }),
      EmployeeDocumentModel.countDocuments({
        ...baseMatch,
        verificationStatus: { $ne: 'Rejected' },
        expiryDate: { $gte: todayIso, $lte: warningEndIso },
      }),
      EmployeeDocumentModel.find({ ...baseMatch, verificationStatus: 'Pending Review' })
        .sort({ createdAt: 1 })
        .limit(6)
        .populate('employeeId', 'fullName employeeCode department designation')
        .lean(),
    ]);

  const canReview =
    hasModulePermission(actor, 'hr_documents', 'approve') &&
    hasSensitivePermission(actor, 'hr:review_documents');

  const verificationQueue = canReview
    ? pendingQueueDocs.map((d: any) => ({
        id: String(d._id),
        documentCode: d.documentCode || `DOC-${String(d._id).slice(-6).toUpperCase()}`,
        title: d.title,
        fileName: d.fileName || d.title,
        category: d.category,
        mimeType: d.mimeType,
        verificationStatus: d.verificationStatus,
        employeeId: d.employeeId?._id ? String(d.employeeId._id) : '',
        employeeName: d.employeeId?.fullName || 'Unknown Employee',
        employeeCode: d.employeeId?.employeeCode || '',
        createdAt: d.createdAt,
      }))
    : [];

  return {
    kpis: {
      totalDocuments,
      verified,
      pendingReview,
      expiringSoon,
      rejected,
    },
    expiryWarningDays: warningDays,
    verificationQueue,
    canReview,
    scanningNotice:
      'Automated malware scanning (ClamAV) is not configured in this environment; uploads are enforced via magic-byte signature, MIME, extension, and size validation.',
  };
}

function serializeDocumentRow(d: any, todayIso: string, warningDays = 30) {
  const emp = d.employeeId && typeof d.employeeId === 'object' ? d.employeeId : null;
  const reviewer = d.reviewedBy && typeof d.reviewedBy === 'object' ? d.reviewedBy : null;
  const expiryDate = d.expiryDate || null;
  const daysRemaining = expiryDate ? computeDaysRemainingKolkata(expiryDate, todayIso) : null;
  const isExpired = daysRemaining !== null && daysRemaining < 0;
  const isExpiringSoon =
    daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= warningDays;

  return {
    id: String(d._id),
    documentCode: d.documentCode || `DOC-${String(d._id).slice(-6).toUpperCase()}`,
    employeeId: emp?._id ? String(emp._id) : String(d.employeeId || ''),
    employeeName: emp?.fullName || 'Unknown Employee',
    employeeCode: emp?.employeeCode || '',
    department: emp?.department || '',
    designation: emp?.designation || '',
    category: d.category,
    title: d.title,
    description: d.description || '',
    fileName: d.fileName || d.title,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    verificationStatus: d.verificationStatus,
    confidentialityLevel: d.confidentialityLevel,
    issueDate: d.issueDate || null,
    expiryDate,
    daysRemaining,
    isExpired,
    isExpiringSoon,
    versionNumber: d.versionNumber || 1,
    replacesDocumentId: d.replacesDocumentId ? String(d.replacesDocumentId) : null,
    replacementRequested: Boolean(d.replacementRequested),
    replacementRequestedReason: d.replacementRequestedReason || '',
    reviewedByName: reviewer?.fullName || null,
    reviewedAt: d.reviewedAt || null,
    reviewNotes: d.reviewNotes || '',
    verificationHistory: (d.verificationHistory || []).map((h: any) => ({
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      actorName: h.actorName,
      reason: h.reason || '',
      notes: h.notes || '',
      timestamp: h.timestamp,
    })),
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

export async function listEmployeeDocuments(
  actor: AuthenticatedActor,
  query: Record<string, any>
) {
  const allowedIds = await getScopedEmployeeIds(actor);
  const todayIso = getTodayKolkataIso();

  const filter: Record<string, unknown> = {
    isDeleted: false,
    isCurrentVersion: { $ne: false },
  };

  if (allowedIds !== null) {
    filter.employeeId = { $in: allowedIds };
  }

  if (query.employeeId) {
    if (allowedIds !== null && !allowedIds.some((id) => String(id) === query.employeeId)) {
      throw new PermissionDeniedError('Unauthorized employee document scope.');
    }
    filter.employeeId = new Types.ObjectId(query.employeeId);
  }

  if (query.category) filter.category = query.category;
  if (query.verificationStatus) filter.verificationStatus = query.verificationStatus;
  if (query.confidentialityLevel) filter.confidentialityLevel = query.confidentialityLevel;

  if (query.expiryState === 'no_expiry') {
    filter.$or = [{ expiryDate: null }, { expiryDate: { $exists: false } }, { expiryDate: '' }];
  } else if (query.expiryState === 'expired') {
    filter.expiryDate = { $lt: todayIso, $ne: '' };
  } else if (query.expiryState === 'expiring_soon' || query.expiryState === 'expiring_30') {
    filter.expiryDate = { $gte: todayIso, $lte: addDaysIso(todayIso, 30) };
  } else if (query.expiryState === 'expiring_7') {
    filter.expiryDate = { $gte: todayIso, $lte: addDaysIso(todayIso, 7) };
  } else if (query.expiryState === 'expiring_60') {
    filter.expiryDate = { $gte: todayIso, $lte: addDaysIso(todayIso, 60) };
  } else if (query.expiryState === 'valid') {
    filter.$or = [
      { expiryDate: { $gt: addDaysIso(todayIso, 30) } },
      { expiryDate: null },
      { expiryDate: { $exists: false } },
    ];
  }

  if (query.expiryFrom || query.expiryTo) {
    const range: Record<string, string> = {};
    if (query.expiryFrom) range.$gte = query.expiryFrom;
    if (query.expiryTo) range.$lte = query.expiryTo;
    filter.expiryDate = range;
  }

  if (query.uploadedFrom || query.uploadedTo) {
    const createdRange: Record<string, Date> = {};
    if (query.uploadedFrom) createdRange.$gte = new Date(`${query.uploadedFrom}T00:00:00.000+05:30`);
    if (query.uploadedTo) createdRange.$lte = new Date(`${query.uploadedTo}T23:59:59.999+05:30`);
    filter.createdAt = createdRange;
  }

  if (query.department || query.search) {
    const empQuery: Record<string, unknown> = {};
    if (query.department) empQuery.department = query.department;
    if (query.search) {
      const re = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      empQuery.$or = [{ fullName: re }, { employeeCode: re }, { department: re }];
    }
    const matchingEmps = await EmployeeModel.find(empQuery).select('_id').lean();
    const matchingEmpIds = matchingEmps.map((e: any) => e._id);

    if (query.department) {
      filter.employeeId = { $in: matchingEmpIds };
    } else if (query.search) {
      const re = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const searchOr = [
        { title: re },
        { documentCode: re },
        { category: re },
        { fileName: re },
        { employeeId: { $in: matchingEmpIds } },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or as any }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }
  }

  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(query.limit || 10)));
  const sortField = query.sortBy || 'createdAt';
  const sortDir = query.sortDirection === 'asc' ? 1 : -1;

  const [totalCount, rows] = await Promise.all([
    EmployeeDocumentModel.countDocuments(filter),
    EmployeeDocumentModel.find(filter)
      .sort({ [sortField]: sortDir })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('employeeId', 'fullName employeeCode department designation')
      .populate('reviewedBy', 'fullName')
      .lean(),
  ]);

  return {
    items: rows.map((r: any) => serializeDocumentRow(r, todayIso)),
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
  };
}

export async function getEmployeeDocumentById(actor: AuthenticatedActor, documentId: string) {
  const allowedIds = await getScopedEmployeeIds(actor);
  const doc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false })
    .populate('employeeId', 'fullName employeeCode department designation')
    .populate('reviewedBy', 'fullName')
    .lean();

  if (!doc) throw new NotFoundError('Employee document not found.');
  assertDocumentScope(actor, String((doc as any).employeeId?._id || (doc as any).employeeId), allowedIds);

  const todayIso = getTodayKolkataIso();
  const versions = await EmployeeDocumentModel.find({
    $or: [
      { _id: doc._id },
      { replacesDocumentId: doc._id },
      ...(doc.replacesDocumentId ? [{ _id: doc.replacesDocumentId }] : []),
    ],
    isDeleted: false,
  })
    .sort({ versionNumber: -1, createdAt: -1 })
    .select('title fileName versionNumber verificationStatus createdAt reviewedAt')
    .lean();

  return {
    document: serializeDocumentRow(doc, todayIso),
    versions: versions.map((v: any) => ({
      id: String(v._id),
      title: v.title,
      fileName: v.fileName || v.title,
      versionNumber: v.versionNumber || 1,
      verificationStatus: v.verificationStatus,
      createdAt: v.createdAt,
    })),
  };
}

export async function uploadEmployeeDocument(
  actor: AuthenticatedActor,
  body: {
    employeeId: string;
    category: string;
    title?: string;
    description?: string;
    confidentialityLevel?: 'Confidential' | 'Strictly Restricted';
    issueDate?: string;
    expiryDate?: string;
    replacesDocumentId?: string;
    fileName: string;
    mimeType: string;
    contentBase64: string;
  }
) {
  const allowedIds = await getScopedEmployeeIds(actor);
  assertDocumentScope(actor, body.employeeId, allowedIds);

  const employee = await EmployeeModel.findById(body.employeeId)
    .select('fullName employeeCode department')
    .lean();
  if (!employee) {
    throw new NotFoundError('Canonical employee record not found.');
  }

  await ensureDefaultDocumentTypes();
  const docType = await EmployeeDocumentTypeModel.findOne({ name: body.category }).lean();
  if (docType && !docType.isActive) {
    throw new ValidationError(`Document category "${body.category}" is currently inactive.`);
  }
  if (docType?.expiryRequired && !body.expiryDate) {
    throw new ValidationError(`Expiry date is required for category "${body.category}".`);
  }

  const maxBytes = (docType?.maxFileSizeMb || 15) * 1024 * 1024;
  const buffer = decodeBase64Document(body.contentBase64);
  const { ext, normalizedMime } = validateDocumentFileSignature(
    buffer,
    body.fileName,
    body.mimeType,
    maxBytes
  );
  if (docType?.allowedFileTypes?.length && !docType.allowedFileTypes.includes(ext)) {
    throw new ValidationError(
      `File type .${ext} is not allowed for category "${body.category}". Allowed: ${docType.allowedFileTypes.join(', ')}`
    );
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  await fs.mkdir(STORAGE_ROOT, { recursive: true });
  const storageKey = safeStorageFileName(ext);
  const destPath = resolveSafeStoragePath(storageKey);

  let versionNumber = 1;
  let prevDoc: any = null;
  if (body.replacesDocumentId) {
    prevDoc = await EmployeeDocumentModel.findOne({
      _id: body.replacesDocumentId,
      employeeId: employee._id,
      isDeleted: false,
    });
    if (!prevDoc) {
      throw new NotFoundError('Document to replace was not found for this employee.');
    }
    versionNumber = (prevDoc.versionNumber || 1) + 1;
  }

  await fs.writeFile(destPath, buffer);
  try {
    const documentCode = await generateDocumentCode();
    const actorName = actor.employee?.fullName || actor.user?.email || 'HR User';
    const created = await EmployeeDocumentModel.create({
      employeeId: employee._id,
      documentCode,
      category: body.category,
      title: body.title?.trim() || path.basename(body.fileName, path.extname(body.fileName)),
      description: body.description,
      fileName: path.basename(body.fileName),
      storageKey,
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      sha256,
      verificationStatus: 'Pending Review',
      confidentialityLevel: body.confidentialityLevel || 'Confidential',
      issueDate: body.issueDate,
      expiryDate: body.expiryDate,
      uploadedBy: actor.user?.id ? new Types.ObjectId(actor.user.id) : null,
      versionNumber,
      replacesDocumentId: prevDoc ? prevDoc._id : null,
      isCurrentVersion: true,
      replacementRequested: false,
      verificationHistory: [
        {
          previousStatus: prevDoc ? prevDoc.verificationStatus : 'Uploaded',
          newStatus: 'Pending Review',
          actorId: actor.user?.id ? new Types.ObjectId(actor.user.id) : null,
          actorName,
          notes: prevDoc ? `Replaced version ${prevDoc.versionNumber || 1}` : 'Initial upload',
          timestamp: new Date(),
        },
      ],
      isDeleted: false,
    });

    if (prevDoc) {
      prevDoc.isCurrentVersion = false;
      prevDoc.replacementRequested = false;
      await prevDoc.save();
    }

    await recordDocumentActivity({
      documentId: created._id,
      documentCode,
      documentTitle: created.title,
      employeeId: employee._id,
      employeeName: (employee as any).fullName,
      employeeCode: (employee as any).employeeCode,
      actionType: prevDoc ? 'Document Replaced' : 'Document Uploaded',
      actor,
      previousStatus: prevDoc ? prevDoc.verificationStatus : 'New',
      newStatus: 'Pending Review',
      details: prevDoc
        ? `Uploaded replacement v${versionNumber} (${created.fileName})`
        : `Uploaded ${created.fileName} (${created.category})`,
      syncHrRecord: true,
    });

    return { document: serializeDocumentRow(created.toObject(), getTodayKolkataIso()) };
  } catch (err) {
    await fs.unlink(destPath).catch(() => undefined);
    throw err;
  }
}

export async function downloadOrPreviewEmployeeDocument(
  actor: AuthenticatedActor,
  documentId: string,
  mode: 'download' | 'preview'
) {
  const allowedIds = await getScopedEmployeeIds(actor);
  const doc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false })
    .populate('employeeId', 'fullName employeeCode')
    .lean();

  if (!doc) throw new NotFoundError('Employee document not found.');
  assertDocumentScope(actor, String((doc as any).employeeId?._id || doc.employeeId), allowedIds);

  if (mode === 'preview' && !['application/pdf', 'image/png', 'image/jpeg'].includes(doc.mimeType)) {
    throw new ValidationError('Inline preview is only supported for PDF, PNG, and JPEG files. Use download instead.');
  }

  const filePath = resolveSafeStoragePath(doc.storageKey);
  let fileBuffer: Buffer;
  try {
    fileBuffer = await fs.readFile(filePath);
  } catch {
    throw new NotFoundError('Stored document file is unavailable on disk.');
  }

  await recordDocumentActivity({
    documentId: doc._id,
    documentCode: doc.documentCode,
    documentTitle: doc.title,
    employeeId: (doc as any).employeeId?._id || doc.employeeId,
    employeeName: (doc as any).employeeId?.fullName,
    employeeCode: (doc as any).employeeId?.employeeCode,
    actionType: mode === 'preview' ? 'Document Viewed' : 'Document Downloaded',
    actor,
    details: `${mode === 'preview' ? 'Previewed' : 'Downloaded'} ${doc.fileName || doc.title}`,
  });

  return {
    buffer: fileBuffer,
    mimeType: doc.mimeType,
    fileName: doc.fileName || `${doc.title}.${doc.mimeType === 'application/pdf' ? 'pdf' : 'bin'}`,
  };
}

export async function verifyEmployeeDocument(
  actor: AuthenticatedActor,
  documentId: string,
  body: { notes?: string; expectedVersion?: number }
) {
  if (!hasSensitivePermission(actor, 'hr:review_documents')) {
    throw new PermissionDeniedError('Missing hr:review_documents permission to verify documents.');
  }
  const allowedIds = await getScopedEmployeeIds(actor);
  const doc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false })
    .populate('employeeId', 'fullName employeeCode');

  if (!doc) throw new NotFoundError('Employee document not found.');
  assertDocumentScope(actor, String((doc as any).employeeId?._id || doc.employeeId), allowedIds);

  if (!doc.isCurrentVersion) {
    throw new ConflictError('Cannot verify an older superseded document version.');
  }
  if (body.expectedVersion && (doc.versionNumber || 1) !== body.expectedVersion) {
    throw new ConflictError('Document was updated by another reviewer. Refresh and retry.');
  }
  if (doc.verificationStatus === 'Verified') {
    throw new ConflictError('Document is already verified.');
  }

  const prevStatus = doc.verificationStatus;
  const actorName = actor.employee?.fullName || actor.user?.email || 'HR Reviewer';
  doc.verificationStatus = 'Verified';
  doc.reviewedBy = actor.user?.id ? new Types.ObjectId(actor.user.id) : null;
  doc.reviewedAt = new Date();
  if (body.notes !== undefined) doc.reviewNotes = body.notes;
  doc.replacementRequested = false;
  doc.verificationHistory.push({
    previousStatus: prevStatus,
    newStatus: 'Verified',
    actorId: actor.user?.id ? new Types.ObjectId(actor.user.id) : null,
    actorName,
    notes: body.notes || 'Verified by HR',
    timestamp: new Date(),
  });
  await doc.save();

  await recordDocumentActivity({
    documentId: doc._id,
    documentCode: doc.documentCode,
    documentTitle: doc.title,
    employeeId: (doc as any).employeeId?._id || doc.employeeId,
    employeeName: (doc as any).employeeId?.fullName,
    employeeCode: (doc as any).employeeId?.employeeCode,
    actionType: 'Document Verified',
    actor,
    previousStatus: prevStatus,
    newStatus: 'Verified',
    details: body.notes || 'Document verified by HR',
    syncHrRecord: true,
  });

  return { document: serializeDocumentRow(doc.toObject(), getTodayKolkataIso()) };
}

export async function rejectEmployeeDocument(
  actor: AuthenticatedActor,
  documentId: string,
  body: { reason: string; expectedVersion?: number }
) {
  if (!hasSensitivePermission(actor, 'hr:review_documents')) {
    throw new PermissionDeniedError('Missing hr:review_documents permission to reject documents.');
  }
  const allowedIds = await getScopedEmployeeIds(actor);
  const doc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false })
    .populate('employeeId', 'fullName employeeCode');

  if (!doc) throw new NotFoundError('Employee document not found.');
  assertDocumentScope(actor, String((doc as any).employeeId?._id || doc.employeeId), allowedIds);

  if (body.expectedVersion && (doc.versionNumber || 1) !== body.expectedVersion) {
    throw new ConflictError('Document was updated by another reviewer. Refresh and retry.');
  }

  const prevStatus = doc.verificationStatus;
  const actorName = actor.employee?.fullName || actor.user?.email || 'HR Reviewer';
  doc.verificationStatus = 'Rejected';
  doc.reviewedBy = actor.user?.id ? new Types.ObjectId(actor.user.id) : null;
  doc.reviewedAt = new Date();
  doc.reviewNotes = body.reason;
  doc.verificationHistory.push({
    previousStatus: prevStatus,
    newStatus: 'Rejected',
    actorId: actor.user?.id ? new Types.ObjectId(actor.user.id) : null,
    actorName,
    reason: body.reason,
    timestamp: new Date(),
  });
  await doc.save();

  await recordDocumentActivity({
    documentId: doc._id,
    documentCode: doc.documentCode,
    documentTitle: doc.title,
    employeeId: (doc as any).employeeId?._id || doc.employeeId,
    employeeName: (doc as any).employeeId?.fullName,
    employeeCode: (doc as any).employeeId?.employeeCode,
    actionType: 'Document Rejected',
    actor,
    previousStatus: prevStatus,
    newStatus: 'Rejected',
    reason: body.reason,
    details: `Rejected: ${body.reason}`,
    syncHrRecord: true,
  });

  return { document: serializeDocumentRow(doc.toObject(), getTodayKolkataIso()) };
}

export async function requestDocumentReplacement(
  actor: AuthenticatedActor,
  documentId: string,
  body: { reason: string }
) {
  const allowedIds = await getScopedEmployeeIds(actor);
  const doc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false })
    .populate('employeeId', 'fullName employeeCode');

  if (!doc) throw new NotFoundError('Employee document not found.');
  assertDocumentScope(actor, String((doc as any).employeeId?._id || doc.employeeId), allowedIds);

  doc.replacementRequested = true;
  doc.replacementRequestedReason = body.reason;
  doc.replacementRequestedAt = new Date();
  await doc.save();

  await recordDocumentActivity({
    documentId: doc._id,
    documentCode: doc.documentCode,
    documentTitle: doc.title,
    employeeId: (doc as any).employeeId?._id || doc.employeeId,
    employeeName: (doc as any).employeeId?.fullName,
    employeeCode: (doc as any).employeeId?.employeeCode,
    actionType: 'Replacement Requested',
    actor,
    reason: body.reason,
    details: `Replacement requested: ${body.reason}`,
  });

  return { document: serializeDocumentRow(doc.toObject(), getTodayKolkataIso()) };
}

export async function replaceEmployeeDocument(
  actor: AuthenticatedActor,
  documentId: string,
  body: {
    fileName: string;
    mimeType: string;
    contentBase64: string;
    issueDate?: string;
    expiryDate?: string;
    notes?: string;
  }
) {
  const prevDoc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false }).lean();
  if (!prevDoc) throw new NotFoundError('Employee document not found.');

  return uploadEmployeeDocument(actor, {
    employeeId: String(prevDoc.employeeId),
    category: prevDoc.category,
    title: prevDoc.title,
    description: body.notes || prevDoc.description,
    confidentialityLevel: prevDoc.confidentialityLevel,
    issueDate: body.issueDate ?? prevDoc.issueDate,
    expiryDate: body.expiryDate ?? prevDoc.expiryDate,
    replacesDocumentId: String(prevDoc._id),
    fileName: body.fileName,
    mimeType: body.mimeType,
    contentBase64: body.contentBase64,
  });
}

export async function updateDocumentExpiry(
  actor: AuthenticatedActor,
  documentId: string,
  body: { expiryDate: string | null; notes?: string }
) {
  const allowedIds = await getScopedEmployeeIds(actor);
  const doc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false })
    .populate('employeeId', 'fullName employeeCode');

  if (!doc) throw new NotFoundError('Employee document not found.');
  assertDocumentScope(actor, String((doc as any).employeeId?._id || doc.employeeId), allowedIds);

  const prevExpiry = doc.expiryDate || 'None';
  doc.expiryDate = body.expiryDate || undefined;
  await doc.save();

  await recordDocumentActivity({
    documentId: doc._id,
    documentCode: doc.documentCode,
    documentTitle: doc.title,
    employeeId: (doc as any).employeeId?._id || doc.employeeId,
    employeeName: (doc as any).employeeId?.fullName,
    employeeCode: (doc as any).employeeId?.employeeCode,
    actionType: 'Expiry Updated',
    actor,
    details: `Expiry updated from ${prevExpiry} to ${body.expiryDate || 'No Expiry'}${body.notes ? ` (${body.notes})` : ''}`,
  });

  return { document: serializeDocumentRow(doc.toObject(), getTodayKolkataIso()) };
}

export async function changeDocumentCategory(
  actor: AuthenticatedActor,
  documentId: string,
  body: { category: string }
) {
  const allowedIds = await getScopedEmployeeIds(actor);
  const doc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false })
    .populate('employeeId', 'fullName employeeCode');

  if (!doc) throw new NotFoundError('Employee document not found.');
  assertDocumentScope(actor, String((doc as any).employeeId?._id || doc.employeeId), allowedIds);

  const prevCategory = doc.category;
  doc.category = body.category;
  await doc.save();

  await recordDocumentActivity({
    documentId: doc._id,
    documentCode: doc.documentCode,
    documentTitle: doc.title,
    employeeId: (doc as any).employeeId?._id || doc.employeeId,
    employeeName: (doc as any).employeeId?.fullName,
    employeeCode: (doc as any).employeeId?.employeeCode,
    actionType: 'Category Changed',
    actor,
    details: `Category changed from ${prevCategory} to ${body.category}`,
  });

  return { document: serializeDocumentRow(doc.toObject(), getTodayKolkataIso()) };
}

export async function archiveEmployeeDocument(actor: AuthenticatedActor, documentId: string) {
  const allowedIds = await getScopedEmployeeIds(actor);
  const doc = await EmployeeDocumentModel.findOne({ _id: documentId, isDeleted: false })
    .populate('employeeId', 'fullName employeeCode');

  if (!doc) throw new NotFoundError('Employee document not found.');
  assertDocumentScope(actor, String((doc as any).employeeId?._id || doc.employeeId), allowedIds);

  doc.isDeleted = true;
  doc.deletedAt = new Date();
  await doc.save();

  await recordDocumentActivity({
    documentId: doc._id,
    documentCode: doc.documentCode,
    documentTitle: doc.title,
    employeeId: (doc as any).employeeId?._id || doc.employeeId,
    employeeName: (doc as any).employeeId?.fullName,
    employeeCode: (doc as any).employeeId?.employeeCode,
    actionType: 'Document Archived',
    actor,
    previousStatus: doc.verificationStatus,
    newStatus: 'Archived',
    details: `Archived document ${doc.fileName || doc.title}`,
  });

  return { archived: true };
}

export async function bulkDocumentsAction(
  actor: AuthenticatedActor,
  body: {
    documentIds: string[];
    action: 'verify' | 'change_category' | 'archive';
    category?: string;
    notes?: string;
  }
) {
  const results: Array<{ id: string; ok: boolean; message: string }> = [];

  for (const id of body.documentIds) {
    try {
      if (body.action === 'verify') {
        await verifyEmployeeDocument(actor, id, { notes: body.notes });
        results.push({ id, ok: true, message: 'Verified' });
      } else if (body.action === 'change_category') {
        if (!body.category) throw new ValidationError('Category is required.');
        await changeDocumentCategory(actor, id, { category: body.category });
        results.push({ id, ok: true, message: `Updated category to ${body.category}` });
      } else if (body.action === 'archive') {
        if (!hasModulePermission(actor, 'hr_documents', 'delete')) {
          throw new PermissionDeniedError('Missing delete permission for archiving.');
        }
        await archiveEmployeeDocument(actor, id);
        results.push({ id, ok: true, message: 'Archived' });
      }
    } catch (err: any) {
      results.push({ id, ok: false, message: err?.message || 'Action failed' });
    }
  }

  return {
    succeeded: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
}

export async function listDocumentActivities(
  actor: AuthenticatedActor,
  query: Record<string, any>
) {
  const allowedIds = await getScopedEmployeeIds(actor);
  const filter: Record<string, unknown> = {};

  if (allowedIds !== null) {
    filter.employeeId = { $in: allowedIds };
  }
  if (query.employeeId) filter.employeeId = new Types.ObjectId(query.employeeId);
  if (query.documentId) filter.documentId = new Types.ObjectId(query.documentId);
  if (query.actionType) filter.actionType = query.actionType;
  if (query.fromDate || query.toDate) {
    const range: Record<string, Date> = {};
    if (query.fromDate) range.$gte = new Date(`${query.fromDate}T00:00:00.000+05:30`);
    if (query.toDate) range.$lte = new Date(`${query.toDate}T23:59:59.999+05:30`);
    filter.createdAt = range;
  }

  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));

  const [totalCount, items] = await Promise.all([
    EmployeeDocumentActivityModel.countDocuments(filter),
    EmployeeDocumentActivityModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    items: items.map((a: any) => ({
      id: String(a._id),
      documentId: a.documentId ? String(a.documentId) : null,
      documentCode: a.documentCode || '',
      documentTitle: a.documentTitle || '',
      employeeId: a.employeeId ? String(a.employeeId) : null,
      employeeName: a.employeeName || '',
      employeeCode: a.employeeCode || '',
      actionType: a.actionType,
      actorName: a.actorName,
      previousStatus: a.previousStatus || '',
      newStatus: a.newStatus || '',
      reason: a.reason || '',
      details: a.details || '',
      createdAt: a.createdAt,
    })),
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
  };
}

export async function exportEmployeeDocumentsCsv(
  actor: AuthenticatedActor,
  query: Record<string, any>
) {
  const res = await listEmployeeDocuments(actor, { ...query, page: 1, limit: 100 });
  const headers = [
    'Document Code',
    'Document Title',
    'Employee Name',
    'Employee Code',
    'Category',
    'Uploaded (IST)',
    'Expiry Date',
    'Verification Status',
    'Verified By',
  ];

  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...res.items.map((d) =>
      [
        d.documentCode,
        d.fileName || d.title,
        d.employeeName,
        d.employeeCode,
        d.category,
        new Date(d.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        d.expiryDate || 'No Expiry',
        d.verificationStatus,
        d.reviewedByName || '',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];

  await recordDocumentActivity({
    actionType: 'Sensitive Export Performed',
    actor,
    details: `Exported ${res.items.length} employee document metadata row(s) to CSV.`,
  });

  return lines.join('\r\n');
}

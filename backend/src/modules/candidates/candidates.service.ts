import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import { parsePaginationQuery } from '../../api/contracts/pagination.js';
import { buildPaginationMeta } from '../../api/contracts/response.js';
import {
  ConflictError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import {
  CandidateDocumentModel,
  CandidateModel,
  CandidateSavedViewModel,
  RecruitmentActivityModel,
  ResumeImportBatchModel,
  TalentPoolModel,
} from '../../models/recruitment/index.js';
import { EmployeeModel, TeamMembershipModel } from '../../models/identity/index.js';
import { CounterModel } from '../../models/system/index.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import {
  ALLOWED_RESUME_MIME_TYPES,
  BulkCandidatesActionBody,
  BulkImportResumesBody,
  CreateCandidateBody,
  CreateSavedViewBody,
  CreateTalentPoolBody,
  ListCandidatesQuery,
  UpdateCandidateBody,
  UpdateCandidateStageBody,
  UploadResumeBody,
} from './candidates.validation.js';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'resumes');
const MAX_RESUME_BYTES = 15 * 1024 * 1024;
const IST_OFFSET_MS = 330 * 60 * 1000;

function monthStartUtcFromIst(): Date {
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const ym = istNow.toISOString().slice(0, 7);
  return new Date(`${ym}-01T00:00:00+05:30`);
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function validateAndDecodeResumeBuffer(
  mimeType: string,
  contentBase64: string
): { buffer: Buffer; sha256: string; ext: string } {
  if (!ALLOWED_RESUME_MIME_TYPES.includes(mimeType as any)) {
    throw new ValidationError('Unsupported resume format. Allowed: PDF, DOC, DOCX.');
  }

  const cleanB64 = contentBase64.replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(cleanB64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_RESUME_BYTES) {
    throw new ValidationError('Resume file must be between 1 byte and 15 MB.');
  }

  // Verify magic-byte file signature
  if (mimeType === 'application/pdf') {
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new ValidationError('Invalid PDF file signature.');
    }
  } else if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new ValidationError('Invalid DOCX file signature.');
    }
  } else if (mimeType === 'application/msword') {
    if (
      buffer[0] !== 0xd0 ||
      buffer[1] !== 0xcf ||
      buffer[2] !== 0x11 ||
      buffer[3] !== 0xe0
    ) {
      throw new ValidationError('Invalid DOC file signature.');
    }
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const ext =
    mimeType === 'application/pdf'
      ? 'pdf'
      : mimeType === 'application/msword'
      ? 'doc'
      : 'docx';

  return { buffer, sha256, ext };
}

async function persistResumeFile(
  buffer: Buffer,
  ext: string
): Promise<string> {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const storageKey = `${crypto.randomUUID()}.${ext}`;
  const fullPath = path.resolve(UPLOAD_ROOT, path.basename(storageKey));
  if (!fullPath.startsWith(UPLOAD_ROOT)) {
    throw new ValidationError('Invalid storage path.');
  }
  await fs.writeFile(fullPath, buffer);
  return storageKey;
}

async function resolveScopeFilter(actor: AuthenticatedActor): Promise<Record<string, unknown>> {
  const grant = actor.effectiveGrants.modules.resumes;
  const scope = grant?.scope || 'own';
  const empId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;

  if (scope === 'all') {
    return { isDeleted: false };
  }
  if (scope === 'team' && empId) {
    const myMemberships = await TeamMembershipModel.find({
      employeeId: empId,
      isActive: true,
    })
      .select('teamId')
      .lean();
    const teamIds = myMemberships.map((m: any) => m.teamId);
    const peers =
      teamIds.length > 0
        ? await TeamMembershipModel.find({ teamId: { $in: teamIds }, isActive: true })
            .select('employeeId')
            .lean()
        : [];
    const allowedIds = Array.from(
      new Set([empId.toHexString(), ...peers.map((p: any) => p.employeeId?.toString()).filter(Boolean)])
    ).map((hex) => new Types.ObjectId(hex));
    return {
      isDeleted: false,
      $or: [{ assignedRecruiterId: { $in: allowedIds } }, { assignedRecruiterId: null }],
    };
  }
  return {
    isDeleted: false,
    $or: [{ assignedRecruiterId: empId }, { assignedRecruiterId: null }],
  };
}

async function nextCandidateCode(): Promise<string> {
  const existing = await CandidateModel.find({ candidateCode: /^CND-\d+$/i })
    .select('candidateCode')
    .lean();
  let maxSeq = 0;
  for (const row of existing) {
    const num = Number(String(row.candidateCode || '').replace(/^CND-/i, ''));
    if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
  }
  await CounterModel.updateOne(
    { key: 'candidate' },
    { $setOnInsert: { prefix: 'CND-' }, $max: { seq: maxSeq } },
    { upsert: true }
  );
  const counter = await CounterModel.findOneAndUpdate(
    { key: 'candidate' },
    { $setOnInsert: { prefix: 'CND-' }, $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  ).exec();
  const seq = counter?.seq ?? 1;
  return `CND-${String(seq).padStart(4, '0')}`;
}

export async function getCandidatesOverview(actor: AuthenticatedActor) {
  const baseFilter = await resolveScopeFilter(actor);
  const monthStart = monthStartUtcFromIst();

  const [
    totalCandidates,
    newThisMonth,
    shortlisted,
    inReview,
    available,
    stageAgg,
    sourceAgg,
  ] = await Promise.all([
    CandidateModel.countDocuments({ ...baseFilter, stage: { $ne: 'Archived' } }),
    CandidateModel.countDocuments({
      ...baseFilter,
      stage: { $ne: 'Archived' },
      createdAt: { $gte: monthStart },
    }),
    CandidateModel.countDocuments({ ...baseFilter, stage: 'Shortlisted' }),
    CandidateModel.countDocuments({
      ...baseFilter,
      stage: { $in: ['Screening', 'Interview'] },
    }),
    CandidateModel.countDocuments({
      ...baseFilter,
      stage: { $ne: 'Archived' },
      availability: 'Available',
    }),
    CandidateModel.aggregate([
      { $match: { ...baseFilter, stage: { $ne: 'Archived' } } },
      { $group: { _id: '$stage', count: { $sum: 1 } } },
    ]),
    CandidateModel.aggregate([
      { $match: { ...baseFilter, stage: { $ne: 'Archived' } } },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  const stageMap = new Map<string, number>();
  for (const row of stageAgg) {
    stageMap.set(row._id, row.count);
  }
  const orderedStages = ['New', 'Screening', 'Shortlisted', 'Interview', 'Offered', 'Hired'];
  const stageBreakdown = orderedStages.map((stage) => {
    const count = stageMap.get(stage) || 0;
    return {
      stage,
      count,
      percentage: totalCandidates > 0 ? Number(((count / totalCandidates) * 100).toFixed(1)) : 0,
    };
  });

  return {
    kpis: {
      totalCandidates,
      newThisMonth,
      shortlisted,
      inReview,
      available,
    },
    stageBreakdown,
    sourceBreakdown: sourceAgg.map((s: any) => ({ source: s._id || 'Other', count: s.count })),
  };
}

export async function listCandidates(rawQuery: ListCandidatesQuery, actor: AuthenticatedActor) {
  const { page, limit, skip } = parsePaginationQuery(rawQuery);
  const baseFilter = await resolveScopeFilter(actor);
  const andConditions: Record<string, unknown>[] = [baseFilter];

  if (rawQuery.stage) {
    andConditions.push({ stage: rawQuery.stage });
  } else {
    andConditions.push({ stage: { $ne: 'Archived' } });
  }
  if (rawQuery.source) andConditions.push({ source: rawQuery.source });
  if (rawQuery.availability) andConditions.push({ availability: rawQuery.availability });
  if (rawQuery.location) {
    const locEsc = rawQuery.location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    andConditions.push({ location: new RegExp(locEsc, 'i') });
  }
  if (rawQuery.minExp !== undefined || rawQuery.maxExp !== undefined) {
    andConditions.push({
      experienceYears: {
        ...(rawQuery.minExp !== undefined ? { $gte: rawQuery.minExp } : {}),
        ...(rawQuery.maxExp !== undefined ? { $lte: rawQuery.maxExp } : {}),
      },
    });
  }
  if (rawQuery.skills) {
    const skillTerms = rawQuery.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => new RegExp(`^${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    if (skillTerms.length > 0) {
      andConditions.push({
        skills: rawQuery.skillsMode === 'ALL' ? { $all: skillTerms } : { $in: skillTerms },
      });
    }
  }
  if (rawQuery.poolId) {
    const pool = await TalentPoolModel.findOne({
      _id: new Types.ObjectId(rawQuery.poolId),
      isDeleted: false,
    })
      .select('candidateIds')
      .lean<any>();
    andConditions.push({ _id: { $in: pool?.candidateIds || [] } });
  }
  if (rawQuery.hasResume) {
    const docs = await CandidateDocumentModel.find({ isDeleted: false })
      .distinct('candidateId')
      .exec();
    andConditions.push(
      rawQuery.hasResume === 'true' ? { _id: { $in: docs } } : { _id: { $nin: docs } }
    );
  }
  if (rawQuery.search) {
    const esc = rawQuery.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(esc, 'i');
    andConditions.push({
      $or: [
        { fullName: regex },
        { candidateCode: regex },
        { targetRole: regex },
        { email: regex },
        { location: regex },
        { skills: regex },
      ],
    });
  }

  const finalFilter = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };
  const sortDir = rawQuery.sortDirection === 'asc' ? 1 : -1;

  const [candidates, totalCount] = await Promise.all([
    CandidateModel.find(finalFilter)
      .sort({ [rawQuery.sortBy]: sortDir })
      .skip(skip)
      .limit(limit)
      .lean<any[]>()
      .exec(),
    CandidateModel.countDocuments(finalFilter).exec(),
  ]);

  const candIds = candidates.map((c) => c._id);
  const docs =
    candIds.length > 0
      ? await CandidateDocumentModel.find({
          candidateId: { $in: candIds },
          isDeleted: false,
          isPrimaryResume: true,
        })
          .select('candidateId fileName mimeType sizeBytes createdAt')
          .lean<any[]>()
          .exec()
      : [];
  const docMap = new Map(docs.map((d) => [d.candidateId.toString(), d]));

  const items = candidates.map((c) => {
    const doc = docMap.get(c._id.toString());
    return {
      id: c._id.toString(),
      candidateCode: c.candidateCode,
      fullName: c.fullName,
      email: c.email,
      phone: c.phone,
      targetRole: c.targetRole,
      source: c.source,
      stage: c.stage,
      skills: c.skills || [],
      experienceYears: c.experienceYears ?? 0,
      expectedCtcPaise: c.expectedCtcPaise ?? null,
      noticePeriod: c.noticePeriod || '30 Days',
      location: c.location || '—',
      availability: c.availability || 'Available',
      currentCompany: c.currentCompany || '',
      tags: c.tags || [],
      hasResume: Boolean(doc),
      primaryResume: doc
        ? {
            id: doc._id.toString(),
            fileName: doc.fileName,
            mimeType: doc.mimeType,
            sizeBytes: doc.sizeBytes,
          }
        : null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  });

  return { items, pagination: buildPaginationMeta(page, limit, totalCount) };
}

export async function createCandidate(
  body: CreateCandidateBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const normalizedEmail = body.email.trim().toLowerCase();
  const normalizedPhone = normalizePhoneDigits(body.phone);

  if (!body.allowDuplicateOverride) {
    const duplicate = await CandidateModel.findOne({
      isDeleted: false,
      $or: [{ normalizedEmail }, { normalizedPhone }],
    })
      .select('_id candidateCode fullName normalizedEmail normalizedPhone')
      .lean<any>();
    if (duplicate) {
      throw new ConflictError(
        `Potential duplicate candidate found (${duplicate.fullName} — ${duplicate.candidateCode}).`,
        {
          existingCandidateId: duplicate._id.toString(),
          existingCandidateCode: duplicate.candidateCode,
          matchedOn: duplicate.normalizedEmail === normalizedEmail ? 'email' : 'phone',
        }
      );
    }
  }

  const candidateCode = await nextCandidateCode();
  const empObjId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;

  const created = await CandidateModel.create({
    candidateCode,
    fullName: body.fullName,
    email: normalizedEmail,
    phone: body.phone,
    normalizedEmail,
    normalizedPhone,
    targetRole: body.targetRole,
    source: body.source,
    stage: body.stage,
    skills: body.skills,
    experienceYears: body.experienceYears,
    expectedCtcPaise: body.expectedCtcPaise,
    noticePeriod: body.noticePeriod,
    location: body.location,
    availability: body.availability,
    currentCompany: body.currentCompany,
    education: body.education,
    linkedinUrl: body.linkedinUrl,
    portfolioUrl: body.portfolioUrl,
    tags: body.tags,
    recruiterNotes: body.recruiterNotes,
    consentRecorded: body.consentRecorded,
    consentBasis: body.consentBasis,
    assignedRecruiterId: empObjId,
  });

  if (body.talentPoolId) {
    await TalentPoolModel.updateOne(
      { _id: new Types.ObjectId(body.talentPoolId), isDeleted: false },
      { $addToSet: { candidateIds: created._id } }
    );
  }

  await RecruitmentActivityModel.create({
    candidateId: created._id,
    activityType: 'Note',
    summary: `Candidate profile created (${body.stage}) via ${body.source}.`,
    actorEmployeeId: empObjId,
  });

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'candidates',
    targetId: created._id.toString(),
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { candidateCode, source: body.source, stage: body.stage },
  });

  return created.toObject();
}

export async function getCandidateById(candidateId: string, actor: AuthenticatedActor) {
  if (!Types.ObjectId.isValid(candidateId)) {
    throw new ValidationError('Invalid candidate identifier.');
  }
  const baseFilter = await resolveScopeFilter(actor);
  const cand = await CandidateModel.findOne({
    ...baseFilter,
    _id: new Types.ObjectId(candidateId),
  })
    .select('+recruiterNotes')
    .lean<any>()
    .exec();
  if (!cand) {
    throw new NotFoundError('Candidate record not found.');
  }

  const [documents, activities, pools] = await Promise.all([
    CandidateDocumentModel.find({ candidateId: cand._id, isDeleted: false })
      .sort({ createdAt: -1 })
      .lean<any[]>()
      .exec(),
    RecruitmentActivityModel.find({ candidateId: cand._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean<any[]>()
      .exec(),
    TalentPoolModel.find({ candidateIds: cand._id, isDeleted: false })
      .select('_id name roleFocus')
      .lean<any[]>()
      .exec(),
  ]);

  return {
    candidate: {
      ...cand,
      id: cand._id.toString(),
    },
    documents: documents.map((d) => ({
      id: d._id.toString(),
      fileName: d.fileName,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      isPrimaryResume: d.isPrimaryResume,
      createdAt: d.createdAt,
    })),
    activities: activities.map((a) => ({
      id: a._id.toString(),
      activityType: a.activityType,
      summary: a.summary,
      createdAt: a.createdAt,
    })),
    talentPools: pools.map((p) => ({
      id: p._id.toString(),
      name: p.name,
      roleFocus: p.roleFocus || '',
    })),
  };
}

export async function updateCandidate(
  candidateId: string,
  body: UpdateCandidateBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (!Types.ObjectId.isValid(candidateId)) {
    throw new ValidationError('Invalid candidate identifier.');
  }
  const baseFilter = await resolveScopeFilter(actor);
  const updateSet: Record<string, unknown> = { ...body };
  if (body.email) {
    updateSet.email = body.email.toLowerCase();
    updateSet.normalizedEmail = body.email.toLowerCase();
  }
  if (body.phone) {
    updateSet.normalizedPhone = normalizePhoneDigits(body.phone);
  }
  delete updateSet.allowDuplicateOverride;
  delete updateSet.talentPoolId;

  const updated = await CandidateModel.findOneAndUpdate(
    { ...baseFilter, _id: new Types.ObjectId(candidateId) },
    { $set: updateSet },
    { returnDocument: 'after', runValidators: true }
  )
    .lean<any>()
    .exec();

  if (!updated) {
    throw new NotFoundError('Candidate record not found.');
  }

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'candidates',
    targetId: candidateId,
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { updatedFields: Object.keys(updateSet) },
  });

  return updated;
}

export async function updateCandidateStage(
  candidateId: string,
  body: UpdateCandidateStageBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (!Types.ObjectId.isValid(candidateId)) {
    throw new ValidationError('Invalid candidate identifier.');
  }
  const baseFilter = await resolveScopeFilter(actor);
  const existing = await CandidateModel.findOne({
    ...baseFilter,
    _id: new Types.ObjectId(candidateId),
  })
    .lean<any>()
    .exec();
  if (!existing) {
    throw new NotFoundError('Candidate record not found.');
  }

  const updated = await CandidateModel.findOneAndUpdate(
    { _id: existing._id },
    { $set: { stage: body.stage } },
    { returnDocument: 'after' }
  )
    .lean<any>()
    .exec();

  const empObjId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;
  await RecruitmentActivityModel.create({
    candidateId: existing._id,
    activityType: 'Stage Change',
    summary:
      body.summary || `Stage moved from ${existing.stage} to ${body.stage}.`,
    actorEmployeeId: empObjId,
  });

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'candidates',
    targetId: candidateId,
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { previousStage: existing.stage, newStage: body.stage },
  });

  return updated;
}

export async function addCandidateNote(
  candidateId: string,
  summary: string,
  actor: AuthenticatedActor
) {
  if (!Types.ObjectId.isValid(candidateId)) {
    throw new ValidationError('Invalid candidate identifier.');
  }
  const baseFilter = await resolveScopeFilter(actor);
  const exists = await CandidateModel.exists({
    ...baseFilter,
    _id: new Types.ObjectId(candidateId),
  });
  if (!exists) {
    throw new NotFoundError('Candidate record not found.');
  }

  const empObjId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;
  return RecruitmentActivityModel.create({
    candidateId: new Types.ObjectId(candidateId),
    activityType: 'Note',
    summary,
    actorEmployeeId: empObjId,
  });
}

export async function uploadCandidateResume(
  candidateId: string,
  body: UploadResumeBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (!Types.ObjectId.isValid(candidateId)) {
    throw new ValidationError('Invalid candidate identifier.');
  }
  const baseFilter = await resolveScopeFilter(actor);
  const cand = await CandidateModel.findOne({
    ...baseFilter,
    _id: new Types.ObjectId(candidateId),
  })
    .lean<any>()
    .exec();
  if (!cand) {
    throw new NotFoundError('Candidate record not found.');
  }

  const { buffer, sha256, ext } = validateAndDecodeResumeBuffer(body.mimeType, body.contentBase64);
  const dupDoc = await CandidateDocumentModel.findOne({ sha256, isDeleted: false })
    .select('candidateId fileName')
    .lean<any>();
  if (dupDoc && dupDoc.candidateId.toString() === candidateId) {
    throw new ConflictError('This exact resume file is already uploaded for this candidate.');
  }

  const storageKey = await persistResumeFile(buffer, ext);

  await CandidateDocumentModel.updateMany(
    { candidateId: cand._id, isDeleted: false },
    { $set: { isPrimaryResume: false } }
  );

  const doc = await CandidateDocumentModel.create({
    candidateId: cand._id,
    fileName: path.basename(body.fileName),
    storageKey,
    mimeType: body.mimeType,
    sizeBytes: buffer.length,
    sha256,
    isPrimaryResume: true,
  });

  const empObjId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;
  await RecruitmentActivityModel.create({
    candidateId: cand._id,
    activityType: 'Note',
    summary: `Uploaded resume "${path.basename(body.fileName)}" (${Math.round(buffer.length / 1024)} KB).`,
    actorEmployeeId: empObjId,
  });

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'candidate_documents',
    targetId: doc._id.toString(),
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { candidateId, mimeType: body.mimeType, sizeBytes: buffer.length },
  });

  return doc.toObject();
}

export async function downloadCandidateResume(
  candidateId: string,
  resumeId: string,
  actor: AuthenticatedActor
) {
  if (!Types.ObjectId.isValid(candidateId) || !Types.ObjectId.isValid(resumeId)) {
    throw new ValidationError('Invalid identifier.');
  }
  const baseFilter = await resolveScopeFilter(actor);
  const allowed = await CandidateModel.exists({
    ...baseFilter,
    _id: new Types.ObjectId(candidateId),
  });
  if (!allowed) {
    throw new PermissionDeniedError('You are not authorized to access this candidate resume.');
  }

  const doc = await CandidateDocumentModel.findOne({
    _id: new Types.ObjectId(resumeId),
    candidateId: new Types.ObjectId(candidateId),
    isDeleted: false,
  })
    .lean<any>()
    .exec();

  if (!doc) {
    throw new NotFoundError('Resume file not found.');
  }

  const safePath = path.resolve(UPLOAD_ROOT, path.basename(doc.storageKey));
  if (!safePath.startsWith(UPLOAD_ROOT)) {
    throw new ValidationError('Invalid file storage key.');
  }

  const fileBuffer = await fs.readFile(safePath);
  return {
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    buffer: fileBuffer,
  };
}

export async function bulkImportResumes(
  body: BulkImportResumesBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const empObjId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;
  const empDoc = empObjId
    ? await EmployeeModel.findById(empObjId).select('fullName').lean<any>()
    : null;
  const importedByName = empDoc?.fullName || actor.user.email;

  const batchItems: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    status: 'Imported' | 'Duplicate' | 'Requires Review' | 'Failed';
    candidateId?: Types.ObjectId | null;
    message?: string;
  }> = [];

  let importedCount = 0;
  let duplicateCount = 0;
  let reviewCount = 0;
  let failedCount = 0;

  for (const file of body.files) {
    try {
      const { buffer, sha256, ext } = validateAndDecodeResumeBuffer(
        file.mimeType,
        file.contentBase64
      );

      // Duplicate check by SHA-256 hash or email/phone
      const existingDoc = await CandidateDocumentModel.findOne({ sha256, isDeleted: false })
        .select('candidateId')
        .lean<any>();
      if (existingDoc) {
        duplicateCount += 1;
        batchItems.push({
          fileName: file.fileName,
          mimeType: file.mimeType,
          sizeBytes: buffer.length,
          status: 'Duplicate',
          candidateId: existingDoc.candidateId,
          message: 'Exact resume file hash already exists in database.',
        });
        continue;
      }

      if (file.email || file.phone) {
        const dupCand = await CandidateModel.findOne({
          isDeleted: false,
          $or: [
            ...(file.email ? [{ normalizedEmail: file.email.toLowerCase() }] : []),
            ...(file.phone ? [{ normalizedPhone: normalizePhoneDigits(file.phone) }] : []),
          ],
        })
          .select('_id candidateCode')
          .lean<any>();

        if (dupCand) {
          duplicateCount += 1;
          batchItems.push({
            fileName: file.fileName,
            mimeType: file.mimeType,
            sizeBytes: buffer.length,
            status: 'Duplicate',
            candidateId: dupCand._id,
            message: `Matches existing candidate ${dupCand.candidateCode}.`,
          });
          continue;
        }
      }

      const storageKey = await persistResumeFile(buffer, ext);

      // No external parser is configured: only create candidate when required metadata is supplied,
      // otherwise store file & flag as Requires Review without fabricating candidate data.
      if (file.fullName && file.email && file.phone) {
        const candidateCode = await nextCandidateCode();
        const created = await CandidateModel.create({
          candidateCode,
          fullName: file.fullName,
          email: file.email.toLowerCase(),
          phone: file.phone,
          normalizedEmail: file.email.toLowerCase(),
          normalizedPhone: normalizePhoneDigits(file.phone),
          targetRole: file.targetRole || 'Candidate',
          source: file.source || 'Direct Application',
          stage: 'New',
          assignedRecruiterId: empObjId,
        });

        await CandidateDocumentModel.create({
          candidateId: created._id,
          fileName: path.basename(file.fileName),
          storageKey,
          mimeType: file.mimeType,
          sizeBytes: buffer.length,
          sha256,
          isPrimaryResume: true,
        });

        importedCount += 1;
        batchItems.push({
          fileName: file.fileName,
          mimeType: file.mimeType,
          sizeBytes: buffer.length,
          status: 'Imported',
          candidateId: created._id,
          message: `Created ${candidateCode}`,
        });
      } else {
        reviewCount += 1;
        batchItems.push({
          fileName: file.fileName,
          mimeType: file.mimeType,
          sizeBytes: buffer.length,
          status: 'Requires Review',
          message:
            'File stored securely. Automated resume parsing is not configured; complete candidate profile manually.',
        });
      }
    } catch (err: any) {
      failedCount += 1;
      batchItems.push({
        fileName: file.fileName,
        mimeType: file.mimeType,
        sizeBytes: 0,
        status: 'Failed',
        message: err?.message || 'Validation failed.',
      });
    }
  }

  const batchCode = `IMP-${Date.now().toString().slice(-6)}`;
  const batchStatus =
    failedCount === body.files.length
      ? 'Failed'
      : failedCount > 0 || reviewCount > 0 || duplicateCount > 0
      ? 'Partial'
      : 'Completed';

  const batch = await ResumeImportBatchModel.create({
    batchCode,
    importedByUserId: new Types.ObjectId(actor.user.id),
    importedByName,
    totalFiles: body.files.length,
    importedCount,
    duplicateCount,
    reviewCount,
    failedCount,
    status: batchStatus,
    items: batchItems,
  });

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'resume_import_batches',
    targetId: batch._id.toString(),
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { batchCode, totalFiles: body.files.length, importedCount, duplicateCount, reviewCount },
  });

  return batch.toObject();
}

export async function listImportBatches() {
  return ResumeImportBatchModel.find({})
    .sort({ createdAt: -1 })
    .limit(20)
    .lean<any[]>()
    .exec();
}

export async function listRecentActivity(actor: AuthenticatedActor) {
  const baseFilter = await resolveScopeFilter(actor);
  const visibleIds = await CandidateModel.find(baseFilter).distinct('_id').exec();
  const acts = await RecruitmentActivityModel.find({
    candidateId: { $in: visibleIds },
  })
    .sort({ createdAt: -1 })
    .limit(25)
    .lean<any[]>()
    .exec();

  const candIds = Array.from(new Set(acts.map((a) => a.candidateId.toString())));
  const cands = await CandidateModel.find({ _id: { $in: candIds } })
    .select('fullName candidateCode')
    .lean<any[]>()
    .exec();
  const candMap = new Map(cands.map((c) => [c._id.toString(), c]));

  return acts.map((a) => {
    const c = candMap.get(a.candidateId.toString());
    return {
      id: a._id.toString(),
      candidateId: a.candidateId.toString(),
      candidateName: c?.fullName || 'Candidate',
      candidateCode: c?.candidateCode || '',
      activityType: a.activityType,
      summary: a.summary,
      createdAt: a.createdAt,
    };
  });
}

export async function bulkCandidatesAction(
  body: BulkCandidatesActionBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const baseFilter = await resolveScopeFilter(actor);
  const objIds = body.candidateIds.map((id) => new Types.ObjectId(id));
  const authorized = await CandidateModel.find({
    ...baseFilter,
    _id: { $in: objIds },
  })
    .select('_id')
    .lean<any[]>();
  const authIds = authorized.map((c) => c._id);

  if (body.action === 'stage' && body.stage) {
    await CandidateModel.updateMany({ _id: { $in: authIds } }, { $set: { stage: body.stage } });
  } else if (body.action === 'archive') {
    await CandidateModel.updateMany({ _id: { $in: authIds } }, { $set: { stage: 'Archived' } });
  } else if (body.action === 'pool' && body.talentPoolId) {
    await TalentPoolModel.updateOne(
      { _id: new Types.ObjectId(body.talentPoolId), isDeleted: false },
      { $addToSet: { candidateIds: { $each: authIds } } }
    );
  }

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee?.id ?? null,
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'candidates',
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { bulkAction: body.action, updatedCount: authIds.length },
  });

  return { updated: authIds.length };
}

export async function listTalentPools(actor: AuthenticatedActor) {
  const userObjId = new Types.ObjectId(actor.user.id);
  const pools = await TalentPoolModel.find({
    isDeleted: false,
    isArchived: false,
    $or: [{ visibility: { $in: ['Organization', 'Team'] } }, { ownerUserId: userObjId }],
  })
    .sort({ createdAt: -1 })
    .lean<any[]>()
    .exec();

  return pools.map((p) => ({
    id: p._id.toString(),
    name: p.name,
    description: p.description || '',
    roleFocus: p.roleFocus || '',
    skills: p.skills || [],
    visibility: p.visibility,
    candidateIds: (p.candidateIds || []).map((id: any) => id.toString()),
    candidateCount: (p.candidateIds || []).length,
    createdAt: p.createdAt,
  }));
}

export async function createTalentPool(body: CreateTalentPoolBody, actor: AuthenticatedActor) {
  const pool = await TalentPoolModel.create({
    name: body.name,
    description: body.description,
    roleFocus: body.roleFocus,
    skills: body.skills,
    visibility: body.visibility,
    ownerUserId: new Types.ObjectId(actor.user.id),
    ownerEmployeeId: actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null,
    candidateIds: [],
  });
  return {
    id: pool._id.toString(),
    name: pool.name,
    description: pool.description || '',
    roleFocus: pool.roleFocus || '',
    skills: pool.skills || [],
    visibility: pool.visibility,
    candidateIds: [],
    candidateCount: 0,
  };
}

export async function addPoolMember(poolId: string, candidateId: string, actor: AuthenticatedActor) {
  if (!Types.ObjectId.isValid(poolId) || !Types.ObjectId.isValid(candidateId)) {
    throw new ValidationError('Invalid identifier.');
  }
  const baseFilter = await resolveScopeFilter(actor);
  const candExists = await CandidateModel.exists({
    ...baseFilter,
    _id: new Types.ObjectId(candidateId),
  });
  if (!candExists) throw new NotFoundError('Candidate not found.');

  await TalentPoolModel.updateOne(
    { _id: new Types.ObjectId(poolId), isDeleted: false },
    { $addToSet: { candidateIds: new Types.ObjectId(candidateId) } }
  );
  return { ok: true };
}

export async function removePoolMember(poolId: string, candidateId: string) {
  if (!Types.ObjectId.isValid(poolId) || !Types.ObjectId.isValid(candidateId)) {
    throw new ValidationError('Invalid identifier.');
  }
  await TalentPoolModel.updateOne(
    { _id: new Types.ObjectId(poolId), isDeleted: false },
    { $pull: { candidateIds: new Types.ObjectId(candidateId) } }
  );
  return { ok: true };
}

export async function listSavedViews(actor: AuthenticatedActor) {
  const userObjId = new Types.ObjectId(actor.user.id);
  const views = await CandidateSavedViewModel.find({
    $or: [{ ownerUserId: userObjId }, { visibility: 'Shared' }],
  })
    .sort({ createdAt: -1 })
    .lean<any[]>()
    .exec();

  return views.map((v) => ({
    id: v._id.toString(),
    name: v.name,
    visibility: v.visibility,
    filters: v.filters || {},
    isOwner: v.ownerUserId.toString() === actor.user.id,
  }));
}

export async function createSavedView(body: CreateSavedViewBody, actor: AuthenticatedActor) {
  const view = await CandidateSavedViewModel.create({
    name: body.name,
    visibility: body.visibility,
    filters: body.filters,
    ownerUserId: new Types.ObjectId(actor.user.id),
  });
  return {
    id: view._id.toString(),
    name: view.name,
    visibility: view.visibility,
    filters: view.filters || {},
    isOwner: true,
  };
}

export async function deleteSavedView(viewId: string, actor: AuthenticatedActor) {
  if (!Types.ObjectId.isValid(viewId)) {
    throw new ValidationError('Invalid view identifier.');
  }
  const deleted = await CandidateSavedViewModel.deleteOne({
    _id: new Types.ObjectId(viewId),
    ownerUserId: new Types.ObjectId(actor.user.id),
  });
  if (deleted.deletedCount === 0) {
    throw new NotFoundError('Saved view not found or not owned by you.');
  }
  return { ok: true };
}

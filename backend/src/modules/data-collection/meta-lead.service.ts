import { Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import {
  ProspectModel,
  CaptureSourceModel,
  EmployeeModel,
  IProspect,
} from '../../models/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { checkProspectDuplicate, normalizeEmail, normalizePhone } from './data-collection.service.js';

export interface ExtractedMetaLead {
  leadgenId?: string;
  formId?: string;
  pageId?: string;
  adId?: string;
  adName?: string;
  campaignName?: string;
  fullName: string;
  email?: string;
  phone?: string;
  companyName?: string;
  city?: string;
  serviceRequirement?: string;
  estimatedBudgetRupees?: number;
  rawFields?: Record<string, any>;
}

/**
 * 1. Meta Webhook Handshake Verification
 * Responds to Meta's GET verification request: hub.mode, hub.verify_token, hub.challenge
 */
export function verifyMetaWebhookHandshake(
  mode?: string,
  token?: string,
  challenge?: string
): { valid: boolean; challenge?: string } {
  const configuredToken = process.env.META_VERIFY_TOKEN || env.META_VERIFY_TOKEN || 'dreambyte_meta_secret_2026';

  if (mode === 'subscribe' && token === configuredToken) {
    return { valid: true, challenge };
  }

  return { valid: false };
}

/**
 * 2. Fetch Lead details from Meta Graph API using leadgen_id and Page Access Token
 */
export async function fetchMetaLeadFromGraphApi(
  leadgenId: string,
  accessToken?: string
): Promise<any> {
  const token = accessToken || process.env.META_PAGE_ACCESS_TOKEN || env.META_PAGE_ACCESS_TOKEN;
  if (!token) {
    throw new Error('META_PAGE_ACCESS_TOKEN is not configured in .env');
  }

  const url = `https://graph.facebook.com/v19.0/${encodeURIComponent(leadgenId)}?access_token=${encodeURIComponent(token)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Meta Graph API returned status ${response.status}: ${errorText}`);
  }

  return response.json();
}

/**
 * 3. Extract and normalize lead data from either Meta Graph API response, direct webhook payload, or simulation
 */
export function extractMetaLeadData(payload: any): ExtractedMetaLead {
  const extracted: ExtractedMetaLead = {
    fullName: '',
    rawFields: {},
  };

  // Case A: Meta Graph API format with field_data array
  // { field_data: [ { name: "full_name", values: ["..."] }, ... ], ad_name: "...", campaign_name: "..." }
  if (Array.isArray(payload.field_data)) {
    for (const item of payload.field_data) {
      const key = (item.name || '').toLowerCase().trim();
      const val = Array.isArray(item.values) && item.values.length > 0 ? String(item.values[0]).trim() : '';

      extracted.rawFields![key] = val;

      if (['full_name', 'name', 'first_name', 'contact_name'].includes(key)) {
        extracted.fullName = val;
      } else if (['email', 'email_address', 'work_email'].includes(key)) {
        extracted.email = val;
      } else if (['phone_number', 'phone', 'mobile_number', 'contact_number'].includes(key)) {
        extracted.phone = val;
      } else if (['company_name', 'company', 'organization'].includes(key)) {
        extracted.companyName = val;
      } else if (['city', 'location', 'state', 'town'].includes(key)) {
        extracted.city = val;
      } else if (['service', 'interested_service', 'service_requirement', 'what_service_are_you_looking_for?'].includes(key)) {
        extracted.serviceRequirement = val;
      } else if (['budget', 'estimated_budget', 'approximate_budget'].includes(key)) {
        const num = Number(val.replace(/[^0-9]/g, ''));
        if (!isNaN(num) && num > 0) extracted.estimatedBudgetRupees = num;
      }
    }

    if (payload.id) extracted.leadgenId = String(payload.id);
    if (payload.ad_name) extracted.adName = String(payload.ad_name);
    if (payload.campaign_name) extracted.campaignName = String(payload.campaign_name);
    if (payload.form_id) extracted.formId = String(payload.form_id);
  }

  // Case B: Direct or flattened payload (e.g. simulation or direct webhook relay)
  if (!extracted.fullName && (payload.full_name || payload.fullName || payload.name)) {
    extracted.fullName = String(payload.full_name || payload.fullName || payload.name).trim();
  }
  if (!extracted.email && (payload.email || payload.email_address)) {
    extracted.email = String(payload.email || payload.email_address).trim();
  }
  if (!extracted.phone && (payload.phone_number || payload.phone || payload.mobile)) {
    extracted.phone = String(payload.phone_number || payload.phone || payload.mobile).trim();
  }
  if (!extracted.companyName && (payload.company_name || payload.company)) {
    extracted.companyName = String(payload.company_name || payload.company).trim();
  }
  if (!extracted.city && (payload.city || payload.location)) {
    extracted.city = String(payload.city || payload.location).trim();
  }
  if (!extracted.serviceRequirement && (payload.service || payload.serviceRequirement || payload.interested_service)) {
    extracted.serviceRequirement = String(payload.service || payload.serviceRequirement || payload.interested_service).trim();
  }
  if (!extracted.campaignName && (payload.campaign_name || payload.campaignName || payload.campaign)) {
    extracted.campaignName = String(payload.campaign_name || payload.campaignName || payload.campaign).trim();
  }
  if (!extracted.leadgenId && payload.leadgen_id) {
    extracted.leadgenId = String(payload.leadgen_id);
  }
  if (!extracted.formId && payload.form_id) {
    extracted.formId = String(payload.form_id);
  }
  if (!extracted.pageId && payload.page_id) {
    extracted.pageId = String(payload.page_id);
  }

  // Fallback defaults
  if (!extracted.fullName) {
    extracted.fullName = extracted.companyName || 'Meta Lead Inbound';
  }
  if (!extracted.companyName) {
    extracted.companyName = `${extracted.fullName} (Meta Inbound)`;
  }
  if (!extracted.campaignName) {
    extracted.campaignName = 'Meta Lead Ad Campaign';
  }

  return extracted;
}

/**
 * 4. Process incoming Meta webhook or lead payload and persist into MongoDB
 */
export async function ingestMetaLead(
  payload: any,
  options: { isSimulation?: boolean; actorName?: string; actorId?: string } = {}
): Promise<{
  success: boolean;
  prospect: IProspect;
  isDuplicate: boolean;
  duplicateReason?: string;
  prospectCode: string;
}> {
  let leadData: ExtractedMetaLead;

  // Check if standard Meta webhook envelope: { entry: [ { changes: [ { value: { leadgen_id } } ] } ] }
  const webhookEntry = payload?.entry?.[0]?.changes?.[0]?.value;
  const leadgenId = webhookEntry?.leadgen_id || payload?.leadgen_id;

  if (leadgenId && (process.env.META_PAGE_ACCESS_TOKEN || env.META_PAGE_ACCESS_TOKEN)) {
    try {
      const graphData = await fetchMetaLeadFromGraphApi(leadgenId);
      leadData = extractMetaLeadData(graphData);
      leadData.leadgenId = leadgenId;
      leadData.formId = webhookEntry?.form_id || leadData.formId;
      leadData.pageId = webhookEntry?.page_id || leadData.pageId;
    } catch (err: any) {
      console.warn('Could not fetch from Meta Graph API, falling back to payload values:', err.message);
      leadData = extractMetaLeadData(webhookEntry || payload);
      leadData.leadgenId = leadgenId;
    }
  } else {
    leadData = extractMetaLeadData(webhookEntry || payload);
  }

  // Normalize contacts for duplicate detection
  const normEmail = normalizeEmail(leadData.email);
  const normPhone = normalizePhone(leadData.phone);

  let isDup = false;
  let dupReason = '';
  let dupConfidence = 0;
  let matchedRecordId: Types.ObjectId | null = null;

  if (normEmail || normPhone) {
    const dupCheck = await checkProspectDuplicate(normEmail, normPhone);
    if (dupCheck.isDuplicate) {
      isDup = true;
      dupReason = dupCheck.details?.reason || 'Matching contact found in system';
      dupConfidence = dupCheck.details?.confidenceScore || 90;
      matchedRecordId = dupCheck.details?.matchedRecordId || null;
    }
  }

  // Determine assignable employee (Round-robin or default sales rep)
  let assignedOwnerId: Types.ObjectId | null = null;
  let assignedOwnerName = 'Deepansh Tyagi';

  if (options.actorId) {
    assignedOwnerId = new Types.ObjectId(options.actorId);
    assignedOwnerName = options.actorName || 'Deepansh Tyagi';
  } else {
    const defaultEmp = await EmployeeModel.findOne({
      employmentStatus: { $ne: 'Terminated' },
    })
      .sort({ createdAt: 1 })
      .lean();

    if (defaultEmp) {
      assignedOwnerId = defaultEmp._id as Types.ObjectId;
      assignedOwnerName = defaultEmp.fullName;
    }
  }

  // Count existing to generate prospectCode
  const existingCount = await ProspectModel.countDocuments();
  const prospectCode = `DC-${String(existingCount + 1).padStart(4, '0')}`;

  const prospect = new ProspectModel({
    prospectCode,
    companyName: leadData.companyName,
    contactPerson: {
      name: leadData.fullName,
      email: leadData.email,
      phone: leadData.phone,
    },
    location: leadData.city,
    source: 'Meta / Facebook Ads',
    sourceDetails: {
      campaignName: leadData.campaignName,
      formId: leadData.formId,
      referrer: leadData.adName || 'Meta Instant Lead Form',
    },
    serviceRequirement: leadData.serviceRequirement,
    estimatedBudgetRupees: leadData.estimatedBudgetRupees,
    status: isDup ? 'Potential Duplicate' : 'Pending',
    verificationStatus: 'Pending',
    isDuplicate: isDup,
    duplicateStatus: isDup ? 'Possible' : 'None',
    duplicateDetails: isDup
      ? {
          matchedRecordId,
          matchedRecordType: 'Prospect',
          matchedField: normPhone ? 'phone' : 'email',
          matchedValue: normPhone || normEmail,
          reason: dupReason,
          confidenceScore: dupConfidence,
        }
      : undefined,
    normalizedEmail: normEmail || undefined,
    normalizedPhone: normPhone || undefined,
    assignedOwnerId,
    assignedOwnerName,
    verificationHistory: [
      {
        action: options.isSimulation ? 'Simulated Meta Lead Ingested' : 'Meta Lead Webhook Received',
        performedBy: options.actorName || 'Meta Webhook Engine',
        performedAt: new Date(),
        details: options.isSimulation
          ? 'Lead simulated via CRM test tool for Meta integration flow.'
          : `Direct webhook submission from Meta Campaign "${leadData.campaignName}"${leadData.leadgenId ? ` (Leadgen ID: ${leadData.leadgenId})` : ''}.`,
      },
    ],
  });

  await prospect.save();

  // Increment Capture Source counter if exists
  await CaptureSourceModel.findOneAndUpdate(
    { name: { $regex: /Meta|Facebook/i }, isDeleted: false },
    { $inc: { prospectsCount: 1 }, $set: { status: 'Active' } },
    { upsert: false }
  );

  // Record audit log
  await recordAuditEvent({
    actorUserId: options.actorId || 'system-meta-webhook',
    actorName: options.actorName || 'Meta Webhook Engine',
    primaryRole: 'SYSTEM',
    requestId: randomUUID(),
    module: 'data_collection',
    action: options.isSimulation ? 'BUSINESS_RECORD_CREATED' : 'DATA_COLLECTION_INGESTED',
    targetResource: 'prospects',
    targetId: prospect._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      source: { next: 'Meta / Facebook Ads' },
      prospectCode: { next: prospectCode },
      isDuplicate: { next: isDup },
      campaign: { next: leadData.campaignName },
    },
  });

  return {
    success: true,
    prospect: prospect.toObject(),
    isDuplicate: isDup,
    duplicateReason: dupReason,
    prospectCode,
  };
}

/**
 * 5. Return Meta Integration Status and Configuration Details
 */
export async function getMetaIntegrationStatus(reqHost?: string, reqProtocol: string = 'https'): Promise<{
  configured: boolean;
  hasAccessToken: boolean;
  hasVerifyToken: boolean;
  verifyToken: string;
  webhookUrl: string;
  totalMetaLeads: number;
  recentLeads: Array<{
    prospectCode: string;
    name: string;
    company: string;
    phone?: string;
    createdAt: Date;
  }>;
}> {
  const token = process.env.META_PAGE_ACCESS_TOKEN || env.META_PAGE_ACCESS_TOKEN;
  const verifyToken = process.env.META_VERIFY_TOKEN || env.META_VERIFY_TOKEN || 'dreambyte_meta_secret_2026';
  const hasAccessToken = Boolean(token && token.trim().length > 10);
  const hasVerifyToken = Boolean(verifyToken && verifyToken.trim().length > 0);

  const host = reqHost || 'localhost:5001';
  const webhookUrl = `${reqProtocol}://${host}/api/v1/data-collection/webhooks/meta`;

  const totalMetaLeads = await ProspectModel.countDocuments({
    source: { $regex: /Meta|Facebook/i },
    isDeleted: false,
  });

  const recent = await ProspectModel.find({
    source: { $regex: /Meta|Facebook/i },
    isDeleted: false,
  })
    .sort({ createdAt: -1 })
    .limit(5)
    .select('prospectCode contactPerson companyName createdAt')
    .lean();

  return {
    configured: hasAccessToken,
    hasAccessToken,
    hasVerifyToken,
    verifyToken,
    webhookUrl,
    totalMetaLeads,
    recentLeads: recent.map((r) => ({
      prospectCode: r.prospectCode,
      name: r.contactPerson?.name || 'Unknown',
      company: r.companyName,
      phone: r.contactPerson?.phone,
      createdAt: (r as any).createdAt,
    })),
  };
}

import { isIP, isIPv4, isIPv6 } from 'node:net';
import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/AppError.js';
import {
  IOfficeNetwork,
  IOfficeNetworkPolicy,
  NetworkVerificationDecision,
  OfficeNetworkModel,
  OfficeNetworkPolicyModel,
  OfficeNetworkStatus,
  OfficeNetworkVerificationEventModel,
} from '../../models/system/officeNetwork.model.js';
import { recordAuditEvent } from '../audit/audit.service.js';

export type NetworkVerificationResult = {
  verified: boolean;
  decision: NetworkVerificationDecision;
  networkId?: string;
  networkName?: string;
  verifiedAt?: string;
  requiresNetworkVerification: boolean;
  canRetry: boolean;
  reason?: string;
};

// ─── IP Normalization, Masking & Safety ───────────────────────────────────────

export function normalizeIpAddress(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Strip zone index if present (e.g. fe80::1%en0)
  const zoneIdx = cleaned.indexOf('%');
  if (zoneIdx !== -1) {
    cleaned = cleaned.slice(0, zoneIdx);
  }

  // Handle IPv4-mapped IPv6 addresses like ::ffff:106.219.144.130
  if (cleaned.toLowerCase().startsWith('::ffff:')) {
    const v4Candidate = cleaned.slice(7);
    if (isIPv4(v4Candidate)) {
      return v4Candidate;
    }
  }

  // Handle IPv4 with port (defensive)
  if (cleaned.includes('.') && cleaned.includes(':') && !cleaned.startsWith('[')) {
    const lastColon = cleaned.lastIndexOf(':');
    const hostPart = cleaned.slice(0, lastColon);
    if (isIPv4(hostPart)) {
      return hostPart;
    }
  }

  if (isIPv4(cleaned)) return cleaned;
  if (isIPv6(cleaned)) return cleaned.toLowerCase();
  return null;
}

export function isPrivateOrLoopbackIp(ip: string): boolean {
  const normalized = normalizeIpAddress(ip);
  if (!normalized) return true;

  if (isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 10) return true; // 10.0.0.0/8 RFC1918
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
    if (a === 169 && b === 254) return true; // link-local
    if (a === 0) return true;
    return false;
  }

  if (isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fe80:')) return true; // link-local
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
    return false;
  }

  return true;
}

export function maskIpAddress(ip?: string | null): string | null {
  const normalized = normalizeIpAddress(ip);
  if (!normalized) return null;
  if (isIPv4(normalized)) {
    const parts = normalized.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
  }
  const segs = normalized.split(':');
  return `${segs.slice(0, 3).join(':')}:xxxx`;
}

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return ((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + parts[3];
}

export function validatePublicAddressInput(rawAddress: string): {
  address: string;
  addressFamily: 'IPv4' | 'IPv6';
} {
  const trimmed = rawAddress.trim();
  const [base, prefixStr] = trimmed.split('/');

  const normalizedBase = normalizeIpAddress(base);
  if (!normalizedBase) {
    throw new AppError('Invalid public IPv4 or IPv6 address.', 400, 'VALIDATION_ERROR');
  }

  if (isPrivateOrLoopbackIp(normalizedBase)) {
    throw new AppError(
      'Private, loopback, or virtual adapter IP addresses cannot be added to the public office allowlist.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const family: 'IPv4' | 'IPv6' = isIPv4(normalizedBase) ? 'IPv4' : 'IPv6';

  if (prefixStr !== undefined) {
    const prefix = Number(prefixStr);
    if (!Number.isInteger(prefix)) {
      throw new AppError('Invalid CIDR prefix length.', 400, 'VALIDATION_ERROR');
    }
    if (family === 'IPv4' && (prefix < 24 || prefix > 32)) {
      throw new AppError(
        'Broad IPv4 CIDR ranges (< /24) are prohibited. Register exact verified egress IPs or narrow /24–/32 ranges.',
        400,
        'VALIDATION_ERROR'
      );
    }
    if (family === 'IPv6' && (prefix < 64 || prefix > 128)) {
      throw new AppError(
        'Broad IPv6 CIDR ranges (< /64) are prohibited.',
        400,
        'VALIDATION_ERROR'
      );
    }
    return { address: `${normalizedBase}/${prefix}`, addressFamily: family };
  }

  return { address: normalizedBase, addressFamily: family };
}

export function doesIpMatchRegisteredAddress(clientIp: string, registeredAddress: string): boolean {
  const normalizedClient = normalizeIpAddress(clientIp);
  if (!normalizedClient) return false;

  const [base, prefixStr] = registeredAddress.trim().split('/');
  const normalizedBase = normalizeIpAddress(base);
  if (!normalizedBase) return false;

  if (prefixStr === undefined) {
    return normalizedClient === normalizedBase;
  }

  const prefix = Number(prefixStr);
  if (isIPv4(normalizedClient) && isIPv4(normalizedBase) && prefix >= 24 && prefix <= 32) {
    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    return (ipv4ToInt(normalizedClient) & mask) === (ipv4ToInt(normalizedBase) & mask);
  }

  // Exact match fallback for IPv6 unless full prefix matcher is needed
  return normalizedClient === normalizedBase;
}

// ─── Initial Seeding (Idempotent, Non-Active Candidates) ──────────────────────

let seedPromise: Promise<void> | null = null;

export async function ensureInitialOfficeNetworkSetup(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      await OfficeNetworkPolicyModel.findOneAndUpdate(
        { policyKey: 'organization_default' },
        {
          $setOnInsert: {
            policyKey: 'organization_default',
            enabled: env.OFFICE_NETWORK_ATTENDANCE_ENABLED,
            applyToWfo: true,
            applyToHybridOfficeDays: true,
            allowStandardWfhCheckIn: true,
            allowStandardFieldWorkCheckIn: true,
            enableManualReverification: true,
            failureMessage:
              'Your current network is not registered as an authorized office connection.',
            updatedByName: 'System Seed',
          },
        },
        { upsert: true }
      ).exec();

      // Candidate 1: Airtel Office Internet (Pending Verification — NOT active by default)
      await OfficeNetworkModel.findOneAndUpdate(
        { publicAddress: '106.219.144.130', addressFamily: 'IPv4' },
        {
          $setOnInsert: {
            name: 'Airtel Office Internet',
            provider: 'Bharti Airtel Ltd.',
            officeLocationId: 'Head Office',
            addressFamily: 'IPv4',
            publicAddress: '106.219.144.130',
            verificationMethod: 'TRUSTED_PUBLIC_IP',
            status: 'PENDING_VERIFICATION',
            isEnabled: false,
            isDedicated: null,
            isStatic: null,
            sharedNetworkRisk: false,
            securityReviewCompleted: false,
            verificationNotes:
              'Initial candidate from office Airtel line. Static/dynamic allocation and exclusivity not yet confirmed. Observed temporary IPv6 (2401:4900:883c:e738:c085:74d3:c209:81df) excluded from allowlist.',
            createdBy: 'System Seed',
          },
        },
        { upsert: true }
      ).exec();

      // Candidate 2: Local Vendor Office Internet (Security Review Required — Proxy Flagged)
      await OfficeNetworkModel.findOneAndUpdate(
        { publicAddress: '103.143.50.136', addressFamily: 'IPv4' },
        {
          $setOnInsert: {
            name: 'Local Vendor Office Internet',
            provider: 'Precious Netcom Pvt Ltd',
            officeLocationId: 'Head Office',
            addressFamily: 'IPv4',
            publicAddress: '103.143.50.136',
            verificationMethod: 'TRUSTED_PUBLIC_IP',
            status: 'REVIEW_REQUIRED',
            isEnabled: false,
            isDedicated: null,
            isStatic: null,
            sharedNetworkRisk: true,
            securityReviewCompleted: false,
            verificationNotes:
              'Flagged as possible public proxy / CGNAT by external IP checker. Security review required to confirm dedicated office egress before approval.',
            createdBy: 'System Seed',
          },
        },
        { upsert: true }
      ).exec();
    } catch {
      // Non-fatal in case DB isn't connected during isolated unit tests
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}

// ─── Policy Helpers ───────────────────────────────────────────────────────────

export async function getOfficeNetworkPolicy(): Promise<IOfficeNetworkPolicy> {
  await ensureInitialOfficeNetworkSetup();
  const doc = await OfficeNetworkPolicyModel.findOne({ policyKey: 'organization_default' })
    .lean<IOfficeNetworkPolicy>()
    .exec();

  if (doc) return doc;

  return {
    policyKey: 'organization_default',
    enabled: env.OFFICE_NETWORK_ATTENDANCE_ENABLED,
    applyToWfo: true,
    applyToHybridOfficeDays: true,
    allowStandardWfhCheckIn: true,
    allowStandardFieldWorkCheckIn: true,
    enableManualReverification: true,
    failureMessage: 'Your current network is not registered as an authorized office connection.',
    updatedByName: 'System Default',
  };
}

export async function updateOfficeNetworkPolicy(
  input: Partial<
    Pick<
      IOfficeNetworkPolicy,
      | 'enabled'
      | 'applyToWfo'
      | 'applyToHybridOfficeDays'
      | 'allowStandardWfhCheckIn'
      | 'allowStandardFieldWorkCheckIn'
      | 'enableManualReverification'
      | 'failureMessage'
    >
  >,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<IOfficeNetworkPolicy> {
  await ensureInitialOfficeNetworkSetup();

  // Safeguard: prevent enabling policy when there are zero ACTIVE + enabled networks
  if (input.enabled === true) {
    const activeCount = await OfficeNetworkModel.countDocuments({
      status: 'ACTIVE',
      isEnabled: true,
    }).exec();
    if (activeCount === 0) {
      throw new AppError(
        'Cannot enable Office Network Attendance until at least one office network is verified and approved as Active.',
        400,
        'VALIDATION_ERROR'
      );
    }
  }

  const updated = await OfficeNetworkPolicyModel.findOneAndUpdate(
    { policyKey: 'organization_default' },
    {
      $set: {
        ...input,
        updatedBy: new Types.ObjectId(actor.user.id),
        updatedByName: actor.employee.fullName,
      },
    },
    { upsert: true, returnDocument: 'after' }
  )
    .lean<IOfficeNetworkPolicy>()
    .exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    actorName: actor.employee.fullName,
    module: 'settings',
    action: 'OFFICE_NETWORK_POLICY_UPDATED',
    targetResource: 'office_network_policies',
    targetId: 'organization_default',
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: input,
  });

  return updated!;
}

// ─── Core Network Verification Gate ───────────────────────────────────────────

export async function evaluateNetworkGateForWorkMode(params: {
  workArrangement: 'In Office' | 'Work From Home' | 'Field Work';
  rawWorkMode?: string; // e.g. 'Hybrid' or 'In Office'
  ipAddress?: string | null;
}): Promise<NetworkVerificationResult> {
  const policy = await getOfficeNetworkPolicy();

  // Feature flag / policy disabled → existing automatic attendance continues unchanged
  if (!policy.enabled) {
    return {
      verified: true,
      decision: 'NOT_REQUIRED',
      requiresNetworkVerification: false,
      canRetry: false,
    };
  }

  // WFH and Field Work bypass office network requirement when configured
  if (params.workArrangement === 'Work From Home' && policy.allowStandardWfhCheckIn) {
    return {
      verified: true,
      decision: 'NOT_REQUIRED',
      requiresNetworkVerification: false,
      canRetry: false,
    };
  }

  if (params.workArrangement === 'Field Work' && policy.allowStandardFieldWorkCheckIn) {
    return {
      verified: true,
      decision: 'NOT_REQUIRED',
      requiresNetworkVerification: false,
      canRetry: false,
    };
  }

  const isHybrid = params.rawWorkMode === 'Hybrid';
  if (isHybrid && !policy.applyToHybridOfficeDays) {
    return {
      verified: true,
      decision: 'NOT_REQUIRED',
      requiresNetworkVerification: false,
      canRetry: false,
    };
  }

  if (!isHybrid && params.workArrangement === 'In Office' && !policy.applyToWfo) {
    return {
      verified: true,
      decision: 'NOT_REQUIRED',
      requiresNetworkVerification: false,
      canRetry: false,
    };
  }

  // Office verification IS required
  const normalizedIp = normalizeIpAddress(params.ipAddress);
  if (!normalizedIp) {
    return {
      verified: false,
      decision: 'NETWORK_VERIFICATION_UNAVAILABLE',
      requiresNetworkVerification: true,
      canRetry: policy.enableManualReverification,
      reason: 'Trusted client IP address could not be resolved.',
    };
  }

  // Localhost / private LAN IPs are never authorized office egress IPs
  if (isPrivateOrLoopbackIp(normalizedIp)) {
    return {
      verified: false,
      decision: 'NETWORK_NOT_APPROVED',
      requiresNetworkVerification: true,
      canRetry: policy.enableManualReverification,
      reason: 'Private or loopback address is not an authorized public office network.',
    };
  }

  const networks = await OfficeNetworkModel.find({}).lean<(IOfficeNetwork & { _id: Types.ObjectId })[]>().exec();

  // Check active & enabled networks first
  const activeMatch = networks.find(
    (net) =>
      net.status === 'ACTIVE' &&
      net.isEnabled &&
      doesIpMatchRegisteredAddress(normalizedIp, net.publicAddress)
  );

  if (activeMatch) {
    return {
      verified: true,
      decision: 'APPROVED',
      networkId: activeMatch._id.toString(),
      networkName: activeMatch.name,
      verifiedAt: new Date().toISOString(),
      requiresNetworkVerification: true,
      canRetry: false,
    };
  }

  // Check if it matches a network flagged for security review
  const reviewMatch = networks.find(
    (net) =>
      net.status === 'REVIEW_REQUIRED' &&
      doesIpMatchRegisteredAddress(normalizedIp, net.publicAddress)
  );

  if (reviewMatch) {
    return {
      verified: false,
      decision: 'NETWORK_REVIEW_REQUIRED',
      networkId: reviewMatch._id.toString(),
      requiresNetworkVerification: true,
      canRetry: policy.enableManualReverification,
      reason: 'This office connection is awaiting security review before it can authorize attendance.',
    };
  }

  return {
    verified: false,
    decision: 'NETWORK_NOT_APPROVED',
    requiresNetworkVerification: true,
    canRetry: policy.enableManualReverification,
    reason: policy.failureMessage,
  };
}

export async function recordNetworkVerificationEvent(params: {
  employeeId: string;
  userId: string;
  attendanceDate: string;
  effectiveWorkMode: string;
  decision: NetworkVerificationDecision;
  matchedNetworkId?: string | null;
  matchedNetworkName?: string | null;
  ipAddress?: string | null;
  checkInOutcome: 'CHECKED_IN' | 'WITHHELD' | 'SKIPPED' | 'ALREADY_CHECKED_IN';
  failureReason?: string | null;
  requestId: string;
}): Promise<void> {
  try {
    await OfficeNetworkVerificationEventModel.create({
      employeeId: new Types.ObjectId(params.employeeId),
      userId: new Types.ObjectId(params.userId),
      attendanceDate: params.attendanceDate,
      effectiveWorkMode: params.effectiveWorkMode,
      decision: params.decision,
      matchedNetworkId: params.matchedNetworkId ? new Types.ObjectId(params.matchedNetworkId) : null,
      matchedNetworkName: params.matchedNetworkName ?? null,
      sourceIpMasked: maskIpAddress(params.ipAddress),
      checkInOutcome: params.checkInOutcome,
      failureReason: params.failureReason ?? null,
      requestId: params.requestId,
      verifiedAt: new Date(),
    });
  } catch {
    // Audit logging must not break attendance/auth
  }
}

// ─── Admin Network Registry Management ────────────────────────────────────────

export async function listOfficeNetworks() {
  await ensureInitialOfficeNetworkSetup();
  const [networks, policy] = await Promise.all([
    OfficeNetworkModel.find({}).sort({ createdAt: 1 }).lean().exec(),
    getOfficeNetworkPolicy(),
  ]);
  return {
    policy,
    networks: networks.map((n: any) => ({
      ...n,
      id: n._id.toString(),
    })),
  };
}

export async function getOfficeNetworkById(id: string) {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid office network ID.', 400, 'VALIDATION_ERROR');
  }
  const net = await OfficeNetworkModel.findById(id).lean<any>().exec();
  if (!net) {
    throw new AppError('Office network not found.', 404, 'NOT_FOUND');
  }
  return { ...net, id: net._id.toString() };
}

export async function createOfficeNetwork(
  input: {
    name: string;
    provider: string;
    officeLocationId?: string;
    publicAddress: string;
    verificationMethod?: 'TRUSTED_PUBLIC_IP' | 'OFFICE_GATEWAY_PROOF';
    isDedicated?: boolean | null;
    isStatic?: boolean | null;
    sharedNetworkRisk?: boolean;
    verificationNotes?: string;
  },
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const { address, addressFamily } = validatePublicAddressInput(input.publicAddress);

  const existing = await OfficeNetworkModel.findOne({
    publicAddress: address,
    addressFamily,
  })
    .lean()
    .exec();

  if (existing) {
    throw new AppError('This public IP address is already registered.', 409, 'CONFLICT');
  }

  const initialStatus: OfficeNetworkStatus = input.sharedNetworkRisk
    ? 'REVIEW_REQUIRED'
    : 'PENDING_VERIFICATION';

  const created = await OfficeNetworkModel.create({
    name: input.name.trim(),
    provider: input.provider.trim(),
    officeLocationId: input.officeLocationId?.trim() || 'Head Office',
    addressFamily,
    publicAddress: address,
    verificationMethod: input.verificationMethod ?? 'TRUSTED_PUBLIC_IP',
    status: initialStatus,
    isEnabled: false, // Safeguard: never active on creation
    isDedicated: input.isDedicated ?? null,
    isStatic: input.isStatic ?? null,
    sharedNetworkRisk: Boolean(input.sharedNetworkRisk),
    securityReviewCompleted: false,
    verificationNotes: input.verificationNotes?.trim() ?? '',
    createdBy: actor.employee.fullName,
    updatedBy: actor.employee.fullName,
  });

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    actorName: actor.employee.fullName,
    module: 'settings',
    action: 'OFFICE_NETWORK_CREATED',
    targetResource: 'office_networks',
    targetId: created._id.toString(),
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { name: created.name, provider: created.provider, status: created.status },
  });

  return { ...created.toObject(), id: created._id.toString() };
}

export async function updateOfficeNetwork(
  id: string,
  input: {
    name?: string;
    provider?: string;
    officeLocationId?: string;
    publicAddress?: string;
    verificationMethod?: 'TRUSTED_PUBLIC_IP' | 'OFFICE_GATEWAY_PROOF';
    isDedicated?: boolean | null;
    isStatic?: boolean | null;
    sharedNetworkRisk?: boolean;
    securityReviewCompleted?: boolean;
    verificationNotes?: string;
  },
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid office network ID.', 400, 'VALIDATION_ERROR');
  }
  const existing = await OfficeNetworkModel.findById(id).exec();
  if (!existing) {
    throw new AppError('Office network not found.', 404, 'NOT_FOUND');
  }

  const updateFields: Record<string, unknown> = {
    updatedBy: actor.employee.fullName,
  };

  if (input.name !== undefined) updateFields.name = input.name.trim();
  if (input.provider !== undefined) updateFields.provider = input.provider.trim();
  if (input.officeLocationId !== undefined) updateFields.officeLocationId = input.officeLocationId.trim();
  if (input.verificationMethod !== undefined) updateFields.verificationMethod = input.verificationMethod;
  if (input.isDedicated !== undefined) updateFields.isDedicated = input.isDedicated;
  if (input.isStatic !== undefined) updateFields.isStatic = input.isStatic;
  if (input.verificationNotes !== undefined) updateFields.verificationNotes = input.verificationNotes.trim();
  if (input.securityReviewCompleted !== undefined) {
    updateFields.securityReviewCompleted = input.securityReviewCompleted;
  }
  if (input.sharedNetworkRisk !== undefined) {
    updateFields.sharedNetworkRisk = input.sharedNetworkRisk;
    if (input.sharedNetworkRisk && !input.securityReviewCompleted) {
      updateFields.status = 'REVIEW_REQUIRED';
      updateFields.isEnabled = false;
    }
  }

  // If publicAddress changed, reset to PENDING_VERIFICATION and disable
  if (input.publicAddress !== undefined) {
    const { address, addressFamily } = validatePublicAddressInput(input.publicAddress);
    if (address !== existing.publicAddress || addressFamily !== existing.addressFamily) {
      updateFields.publicAddress = address;
      updateFields.addressFamily = addressFamily;
      updateFields.status = 'PENDING_VERIFICATION';
      updateFields.isEnabled = false;
      updateFields.approvedBy = null;
      updateFields.approvedAt = null;
    }
  }

  const updated = await OfficeNetworkModel.findByIdAndUpdate(
    id,
    { $set: updateFields },
    { returnDocument: 'after' }
  )
    .lean<any>()
    .exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    actorName: actor.employee.fullName,
    module: 'settings',
    action: 'OFFICE_NETWORK_UPDATED',
    targetResource: 'office_networks',
    targetId: id,
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: updateFields,
  });

  return { ...updated, id: updated._id.toString() };
}

export async function verifyOfficeNetworkConnection(
  id: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid office network ID.', 400, 'VALIDATION_ERROR');
  }
  const network = await OfficeNetworkModel.findById(id).exec();
  if (!network) {
    throw new AppError('Office network not found.', 404, 'NOT_FOUND');
  }

  const observedIp = normalizeIpAddress(ctx.ipAddress);
  if (!observedIp) {
    throw new AppError(
      'Could not determine trusted source IP for this request.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const isLocalOrPrivate = isPrivateOrLoopbackIp(observedIp);
  const matched =
    !isLocalOrPrivate &&
    doesIpMatchRegisteredAddress(observedIp, network.publicAddress);

  const now = new Date();
  const nextStatus: OfficeNetworkStatus = matched
    ? network.sharedNetworkRisk && !network.securityReviewCompleted
      ? 'REVIEW_REQUIRED'
      : network.status === 'ACTIVE'
      ? 'ACTIVE'
      : 'PENDING_APPROVAL'
    : network.status;

  network.lastObservedIp = maskIpAddress(observedIp);
  if (matched) {
    network.lastVerifiedAt = now;
  }
  network.status = nextStatus;
  network.updatedBy = actor.employee.fullName;
  await network.save();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    actorName: actor.employee.fullName,
    module: 'settings',
    action: 'OFFICE_NETWORK_CONNECTION_TESTED',
    targetResource: 'office_networks',
    targetId: id,
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: {
      matched,
      isLocalOrPrivate,
      observedIpMasked: maskIpAddress(observedIp),
      resultingStatus: nextStatus,
    },
  });

  return {
    matched,
    isLocalOrPrivate,
    observedIpMasked: maskIpAddress(observedIp),
    network: { ...network.toObject(), id: network._id.toString() },
  };
}

export async function approveOfficeNetwork(
  id: string,
  input: {
    securityReviewCompleted?: boolean;
    isDedicated?: boolean | null;
    isStatic?: boolean | null;
    verificationNotes?: string;
  },
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid office network ID.', 400, 'VALIDATION_ERROR');
  }
  const network = await OfficeNetworkModel.findById(id).exec();
  if (!network) {
    throw new AppError('Office network not found.', 404, 'NOT_FOUND');
  }

  const reviewCompleted =
    input.securityReviewCompleted ?? network.securityReviewCompleted;

  if (network.sharedNetworkRisk && !reviewCompleted) {
    throw new AppError(
      'This network was flagged for proxy/shared-IP risk and cannot be activated until the security review is marked completed.',
      400,
      'VALIDATION_ERROR'
    );
  }

  network.securityReviewCompleted = reviewCompleted;
  if (input.isDedicated !== undefined) network.isDedicated = input.isDedicated;
  if (input.isStatic !== undefined) network.isStatic = input.isStatic;
  if (input.verificationNotes !== undefined) network.verificationNotes = input.verificationNotes.trim();
  network.status = 'ACTIVE';
  network.isEnabled = true;
  network.approvedBy = actor.employee.fullName;
  network.approvedAt = new Date();
  network.updatedBy = actor.employee.fullName;
  await network.save();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    actorName: actor.employee.fullName,
    module: 'settings',
    action: 'OFFICE_NETWORK_APPROVED',
    targetResource: 'office_networks',
    targetId: id,
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { name: network.name, securityReviewCompleted: reviewCompleted },
  });

  return { ...network.toObject(), id: network._id.toString() };
}

export async function disableOfficeNetwork(
  id: string,
  reason: string | undefined,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid office network ID.', 400, 'VALIDATION_ERROR');
  }
  const network = await OfficeNetworkModel.findById(id).exec();
  if (!network) {
    throw new AppError('Office network not found.', 404, 'NOT_FOUND');
  }

  network.status = 'DISABLED';
  network.isEnabled = false;
  if (reason) {
    network.verificationNotes = reason.trim();
  }
  network.updatedBy = actor.employee.fullName;
  await network.save();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    actorName: actor.employee.fullName,
    module: 'settings',
    action: 'OFFICE_NETWORK_DISABLED',
    targetResource: 'office_networks',
    targetId: id,
    requestId: ctx.requestId,
    primaryRole: actor.user.primaryRole,
    roleIds: actor.roleAssignments.map((r) => r.roleId),
    ipAddress: ctx.ipAddress,
    metadata: { name: network.name, reason: reason ?? '' },
  });

  return { ...network.toObject(), id: network._id.toString() };
}

export async function listOfficeNetworkAudit(limit = 50) {
  const events = await OfficeNetworkVerificationEventModel.find({})
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(limit, 1), 200))
    .populate('employeeId', 'employeeCode fullName department')
    .lean<any[]>()
    .exec();

  return events.map((ev) => ({
    id: ev._id.toString(),
    employeeId: ev.employeeId?._id?.toString() ?? ev.employeeId?.toString(),
    employeeCode: ev.employeeId?.employeeCode ?? null,
    employeeName: ev.employeeId?.fullName ?? null,
    department: ev.employeeId?.department ?? null,
    attendanceDate: ev.attendanceDate,
    effectiveWorkMode: ev.effectiveWorkMode,
    decision: ev.decision,
    matchedNetworkName: ev.matchedNetworkName ?? null,
    sourceIpMasked: ev.sourceIpMasked ?? null,
    checkInOutcome: ev.checkInOutcome,
    failureReason: ev.failureReason ?? null,
    verifiedAt: ev.verifiedAt,
  }));
}

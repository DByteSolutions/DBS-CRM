import { apiRequest } from './apiClient';

export type OfficeNetworkStatus =
  | 'PENDING_VERIFICATION'
  | 'PENDING_APPROVAL'
  | 'ACTIVE'
  | 'REVIEW_REQUIRED'
  | 'DISABLED'
  | 'REJECTED'
  | 'EXPIRED';

export interface OfficeNetworkRecord {
  id: string;
  name: string;
  provider: string;
  officeLocationId?: string;
  addressFamily: 'IPv4' | 'IPv6';
  publicAddress: string;
  verificationMethod: 'TRUSTED_PUBLIC_IP' | 'OFFICE_GATEWAY_PROOF';
  status: OfficeNetworkStatus;
  isEnabled: boolean;
  isDedicated?: boolean | null;
  isStatic?: boolean | null;
  sharedNetworkRisk: boolean;
  securityReviewCompleted: boolean;
  verificationNotes?: string;
  lastVerifiedAt?: string | null;
  lastObservedIp?: string | null;
  createdBy: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  updatedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface OfficeNetworkPolicy {
  policyKey: string;
  enabled: boolean;
  applyToWfo: boolean;
  applyToHybridOfficeDays: boolean;
  allowStandardWfhCheckIn: boolean;
  allowStandardFieldWorkCheckIn: boolean;
  enableManualReverification: boolean;
  failureMessage: string;
  updatedByName?: string;
  updatedAt?: string;
  envFlagEnabled?: boolean;
  effectiveEnforcementEnabled?: boolean;
}

export interface OfficeNetworkAuditEvent {
  id: string;
  employeeId: string;
  employeeCode: string | null;
  employeeName: string | null;
  department: string | null;
  attendanceDate: string;
  effectiveWorkMode: string;
  decision: string;
  matchedNetworkName: string | null;
  sourceIpMasked: string | null;
  checkInOutcome: string;
  failureReason: string | null;
  verifiedAt: string;
}

export async function fetchOfficeNetworks(): Promise<{
  policy: OfficeNetworkPolicy;
  networks: OfficeNetworkRecord[];
}> {
  return apiRequest('/admin/office-networks');
}

export async function updateOfficeNetworkPolicy(
  payload: Partial<
    Pick<
      OfficeNetworkPolicy,
      | 'enabled'
      | 'applyToWfo'
      | 'applyToHybridOfficeDays'
      | 'allowStandardWfhCheckIn'
      | 'allowStandardFieldWorkCheckIn'
      | 'enableManualReverification'
      | 'failureMessage'
    >
  >
): Promise<OfficeNetworkPolicy> {
  return apiRequest('/admin/office-networks/policy', {
    method: 'PATCH',
    body: payload,
  });
}

export async function createOfficeNetwork(payload: {
  name: string;
  provider: string;
  officeLocationId?: string;
  publicAddress: string;
  verificationMethod?: 'TRUSTED_PUBLIC_IP' | 'OFFICE_GATEWAY_PROOF';
  isDedicated?: boolean | null;
  isStatic?: boolean | null;
  sharedNetworkRisk?: boolean;
  verificationNotes?: string;
}): Promise<OfficeNetworkRecord> {
  return apiRequest('/admin/office-networks', {
    method: 'POST',
    body: payload,
  });
}

export async function updateOfficeNetwork(
  id: string,
  payload: Partial<{
    name: string;
    provider: string;
    officeLocationId: string;
    publicAddress: string;
    verificationMethod: 'TRUSTED_PUBLIC_IP' | 'OFFICE_GATEWAY_PROOF';
    isDedicated: boolean | null;
    isStatic: boolean | null;
    sharedNetworkRisk: boolean;
    securityReviewCompleted: boolean;
    verificationNotes: string;
  }>
): Promise<OfficeNetworkRecord> {
  return apiRequest(`/admin/office-networks/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function verifyOfficeNetworkConnection(id: string): Promise<{
  matched: boolean;
  isLocalOrPrivate?: boolean;
  isInternalProxyIp?: boolean;
  sourceCategory?: string;
  observedIpMasked: string | null;
  diagnosticReason?: string;
  network: OfficeNetworkRecord;
}> {
  return apiRequest(`/admin/office-networks/${id}/verify`, {
    method: 'POST',
    body: {},
  });
}

export async function approveOfficeNetwork(
  id: string,
  payload: {
    securityReviewCompleted?: boolean;
    isDedicated?: boolean | null;
    isStatic?: boolean | null;
    verificationNotes?: string;
  }
): Promise<OfficeNetworkRecord> {
  return apiRequest(`/admin/office-networks/${id}/approve`, {
    method: 'POST',
    body: payload,
  });
}

export async function disableOfficeNetwork(
  id: string,
  reason?: string
): Promise<OfficeNetworkRecord> {
  return apiRequest(`/admin/office-networks/${id}/disable`, {
    method: 'POST',
    body: { reason },
  });
}

export async function fetchOfficeNetworkAudit(
  limit = 50
): Promise<{ items: OfficeNetworkAuditEvent[] }> {
  return apiRequest(`/admin/office-networks/audit?limit=${limit}`);
}

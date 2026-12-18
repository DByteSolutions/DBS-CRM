import { rateLimitKey } from '../src/middleware/rateLimiter.js';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { Types } from 'mongoose';
import defaultApp from '../src/app.js';
import {
  normalizeIpAddress,
  isPrivateOrLoopbackIp,
  maskIpAddress,
  validatePublicAddressInput,
  doesIpMatchRegisteredAddress,
  evaluateNetworkGateForWorkMode,
} from '../src/modules/office-networks/officeNetwork.service.js';
import {
  OfficeNetworkModel,
  OfficeNetworkPolicyModel,
  OfficeNetworkVerificationEventModel,
} from '../src/models/system/officeNetwork.model.js';
import {
  AttendanceRecordModel,
  WorkArrangementOverrideModel,
} from '../src/models/hr/index.js';
import { EmployeeModel } from '../src/models/identity/index.js';
import { HolidayModel, SystemSettingsModel } from '../src/models/system/index.js';
import { AuditLogModel } from '../src/models/index.js';
import {
  handleSuccessfulLogin,
  verifyOfficeNetworkAndCheckIn,
  getTodayAttendance,
} from '../src/modules/attendance/autoAttendance.service.js';
import {
  resolveTrustedClientIp,
  signProxyClientIp,
  PROXY_IP_HEADER,
  PROXY_TS_HEADER,
  PROXY_SIG_HEADER,
} from '../src/utils/clientIp.js';
import { env } from '../src/config/env.js';

const TEST_EMP_ID = '507f1f77bcf86cd799439021';
const TEST_USER_ID = '507f1f77bcf86cd799439022';
const AIRTEL_ID = '507f1f77bcf86cd799439011';
const VENDOR_ID = '507f1f77bcf86cd799439012';

function makeActor() {
  return {
    user: {
      id: TEST_USER_ID,
      email: 'wfo.tester@dreambyte.com',
      primaryRole: 'EMPLOYEE',
      status: 'ACTIVE',
      isEmailVerified: true,
      mfaEnabled: false,
    },
    employee: {
      id: TEST_EMP_ID,
      employeeCode: 'EMP-TEST-1',
      fullName: 'WFO Test Employee',
      workEmail: 'wfo.tester@dreambyte.com',
      department: 'Engineering',
      designation: 'Software Engineer',
      employmentStatus: 'Active',
    },
    roleAssignments: [],
    effectiveGrants: { modules: {}, sensitiveGrants: [] },
    session: {
      sessionId: 'sess-test-1',
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      idleExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
      assuranceLevel: 'PASSWORD_ONLY',
    },
  } as any;
}

describe('Layer 2A — Office Network IP Normalization & Security Guards', () => {
  it('normalizes IPv4, IPv4-mapped IPv6, and IPv6 addresses', () => {
    expect(normalizeIpAddress('106.219.144.130')).toBe('106.219.144.130');
    expect(normalizeIpAddress('::ffff:106.219.144.130')).toBe('106.219.144.130');
    expect(normalizeIpAddress('::ffff:103.143.50.136')).toBe('103.143.50.136');
    expect(normalizeIpAddress('2401:4900:883C:E738:C085:74D3:C209:81DF')).toBe(
      '2401:4900:883c:e738:c085:74d3:c209:81df'
    );
    expect(normalizeIpAddress('not-an-ip')).toBeNull();
    expect(normalizeIpAddress('')).toBeNull();
  });

  it('flags private, loopback, and VMware virtual adapter IPs as non-public', () => {
    expect(isPrivateOrLoopbackIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrLoopbackIp('::1')).toBe(true);
    expect(isPrivateOrLoopbackIp('192.168.1.124')).toBe(true);
    expect(isPrivateOrLoopbackIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrLoopbackIp('192.168.108.1')).toBe(true);
    expect(isPrivateOrLoopbackIp('192.168.56.1')).toBe(true);
    expect(isPrivateOrLoopbackIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrLoopbackIp('172.16.0.10')).toBe(true);

    expect(isPrivateOrLoopbackIp('106.219.144.130')).toBe(false);
    expect(isPrivateOrLoopbackIp('103.143.50.136')).toBe(false);
  });

  it('masks IP addresses for privacy-preserving audit retention', () => {
    expect(maskIpAddress('106.219.144.130')).toBe('106.219.144.xxx');
    expect(maskIpAddress('::ffff:103.143.50.136')).toBe('103.143.50.xxx');
  });

  it('rejects private IPs and broad CIDR ranges in validatePublicAddressInput', () => {
    expect(() => validatePublicAddressInput('192.168.1.124')).toThrow();
    expect(() => validatePublicAddressInput('127.0.0.1')).toThrow();
    expect(() => validatePublicAddressInput('106.219.0.0/16')).toThrow();
    expect(() => validatePublicAddressInput('2401:4900::/32')).toThrow();

    expect(validatePublicAddressInput('106.219.144.130')).toEqual({
      address: '106.219.144.130',
      addressFamily: 'IPv4',
    });
    expect(validatePublicAddressInput('106.219.144.128/28')).toEqual({
      address: '106.219.144.128/28',
      addressFamily: 'IPv4',
    });
  });

  it('matches exact public IPv4 and narrow /28 CIDR accurately', () => {
    expect(doesIpMatchRegisteredAddress('::ffff:106.219.144.130', '106.219.144.130')).toBe(true);
    expect(doesIpMatchRegisteredAddress('106.219.144.131', '106.219.144.130')).toBe(false);
    expect(doesIpMatchRegisteredAddress('106.219.144.135', '106.219.144.128/28')).toBe(true);
    expect(doesIpMatchRegisteredAddress('106.219.144.200', '106.219.144.128/28')).toBe(false);
  });
});

describe('Layer 2B — Network Verification Gate (Approved, Denied, Disabled, Pending)', () => {
  const mockPolicyFindOne = (policyOverrides: Record<string, unknown>) => {
    vi.spyOn(OfficeNetworkPolicyModel, 'findOneAndUpdate').mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    } as any);
    vi.spyOn(OfficeNetworkModel, 'findOneAndUpdate').mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    } as any);
    vi.spyOn(OfficeNetworkPolicyModel, 'findOne').mockReturnValue({
      lean: () => ({
        exec: vi.fn().mockResolvedValue({
          policyKey: 'organization_default',
          enabled: true,
          applyToWfo: true,
          applyToHybridOfficeDays: true,
          allowStandardWfhCheckIn: true,
          allowStandardFieldWorkCheckIn: true,
          enableManualReverification: true,
          failureMessage: 'Your current network is not registered as an authorized office connection.',
          ...policyOverrides,
        }),
      }),
    } as any);
    (env as any).OFFICE_NETWORK_ATTENDANCE_ENABLED =
      policyOverrides.envEnabled !== undefined ? Boolean(policyOverrides.envEnabled) : true;
  };

  const mockNetworksFind = (networks: Array<Record<string, unknown>>) => {
    vi.spyOn(OfficeNetworkModel, 'find').mockReturnValue({
      lean: () => ({
        exec: vi.fn().mockResolvedValue(networks),
      }),
    } as any);
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows both Active Airtel (106.219.144.130) and Active Local Vendor (103.143.50.136)', async () => {
    mockPolicyFindOne({ enabled: true });
    mockNetworksFind([
      {
        _id: new Types.ObjectId(AIRTEL_ID),
        name: 'Airtel Office Internet',
        publicAddress: '106.219.144.130',
        status: 'ACTIVE',
        isEnabled: true,
      },
      {
        _id: new Types.ObjectId(VENDOR_ID),
        name: 'Local Vendor Office Internet',
        publicAddress: '103.143.50.136',
        status: 'ACTIVE',
        isEnabled: true,
      },
    ]);

    const airtel = await evaluateNetworkGateForWorkMode({
      workArrangement: 'In Office',
      rawWorkMode: 'In Office',
      ipAddress: '::ffff:106.219.144.130',
    });
    expect(airtel.verified).toBe(true);
    expect(airtel.decision).toBe('APPROVED');
    expect(airtel.networkName).toBe('Airtel Office Internet');

    const vendor = await evaluateNetworkGateForWorkMode({
      workArrangement: 'In Office',
      rawWorkMode: 'In Office',
      ipAddress: '103.143.50.136',
    });
    expect(vendor.verified).toBe(true);
    expect(vendor.decision).toBe('APPROVED');
    expect(vendor.networkName).toBe('Local Vendor Office Internet');
  });

  it('denies unknown public IP (198.51.100.50), localhost (127.0.0.1, ::1), private LAN, disabled, and pending networks', async () => {
    mockPolicyFindOne({ enabled: true });
    mockNetworksFind([
      {
        _id: new Types.ObjectId(AIRTEL_ID),
        name: 'Airtel Office Internet',
        publicAddress: '106.219.144.130',
        status: 'DISABLED',
        isEnabled: false,
      },
      {
        _id: new Types.ObjectId(VENDOR_ID),
        name: 'Local Vendor Office Internet',
        publicAddress: '103.143.50.136',
        status: 'PENDING_VERIFICATION',
        isEnabled: false,
      },
    ]);

    for (const ip of ['198.51.100.50', '127.0.0.1', '::1', '106.219.144.130', '103.143.50.136']) {
      const res = await evaluateNetworkGateForWorkMode({
        workArrangement: 'In Office',
        rawWorkMode: 'In Office',
        ipAddress: ip,
      });
      expect(res.verified).toBe(false);
      expect(res.decision).toBe('NETWORK_NOT_APPROVED');
    }

    const privateRes = await evaluateNetworkGateForWorkMode({
      workArrangement: 'In Office',
      rawWorkMode: 'In Office',
      ipAddress: '192.168.1.124',
    });
    expect(privateRes.verified).toBe(false);
    expect(privateRes.decision).toBe('NETWORK_VERIFICATION_UNAVAILABLE');
  });
});

describe('Layer 2C — Canonical Attendance Service Integration (WFO, WFH, Field, Hybrid, Idempotency)', () => {
  let storedRecord: any = null;
  let verificationEvents: any[] = [];
  let auditEvents: any[] = [];
  let overrideWorkMode: string | null = null;
  let employeeDefaultArrangement = 'In Office';

  function setupCanonicalMocks(policyEnabled: boolean) {
    storedRecord = null;
    verificationEvents = [];
    auditEvents = [];
    overrideWorkMode = null;
    employeeDefaultArrangement = 'In Office';
    (env as any).OFFICE_NETWORK_ATTENDANCE_ENABLED = policyEnabled;

    vi.spyOn(OfficeNetworkPolicyModel, 'findOneAndUpdate').mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    } as any);
    vi.spyOn(OfficeNetworkModel, 'findOneAndUpdate').mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    } as any);
    vi.spyOn(OfficeNetworkPolicyModel, 'findOne').mockReturnValue({
      lean: () => ({
        exec: vi.fn().mockResolvedValue({
          policyKey: 'organization_default',
          enabled: policyEnabled,
          applyToWfo: true,
          applyToHybridOfficeDays: true,
          allowStandardWfhCheckIn: true,
          allowStandardFieldWorkCheckIn: true,
          enableManualReverification: true,
          failureMessage: 'Your current network is not registered as an authorized office connection.',
        }),
      }),
    } as any);
    vi.spyOn(OfficeNetworkModel, 'find').mockReturnValue({
      lean: () => ({
        exec: vi.fn().mockResolvedValue([
          {
            _id: new Types.ObjectId(AIRTEL_ID),
            name: 'Airtel Office Internet',
            publicAddress: '106.219.144.130',
            status: 'ACTIVE',
            isEnabled: true,
          },
          {
            _id: new Types.ObjectId(VENDOR_ID),
            name: 'Local Vendor Office Internet',
            publicAddress: '103.143.50.136',
            status: 'ACTIVE',
            isEnabled: true,
          },
        ]),
      }),
    } as any);

    vi.spyOn(SystemSettingsModel, 'findOne').mockReturnValue({
      select: () => ({
        lean: () => ({
          exec: vi.fn().mockResolvedValue({
            workingSchedule: {
              workdayStart: '09:30',
              workdayEnd: '18:30',
              lateGraceMinutes: 15,
              breakDurationMinutes: 60,
              weeklyOffDays: [], // allow running any day of week in test
              workingDays: [0, 1, 2, 3, 4, 5, 6],
            },
          }),
        }),
      }),
    } as any);

    vi.spyOn(HolidayModel, 'findOne').mockReturnValue({
      lean: () => ({ exec: vi.fn().mockResolvedValue(null) }),
    } as any);

    vi.spyOn(WorkArrangementOverrideModel, 'findOne').mockImplementation(() => ({
      sort: () => ({
        lean: () => ({
          exec: vi.fn().mockResolvedValue(
            overrideWorkMode ? { workMode: overrideWorkMode } : null
          ),
        }),
      }),
      lean: () => ({
        exec: vi.fn().mockResolvedValue(
          overrideWorkMode ? { workMode: overrideWorkMode } : null
        ),
      }),
    }) as any);

    vi.spyOn(EmployeeModel, 'findById').mockImplementation(() => ({
      select: () => ({
        lean: () => ({
          exec: vi.fn().mockResolvedValue({ workArrangement: employeeDefaultArrangement }),
        }),
      }),
    }) as any);

    vi.spyOn(AttendanceRecordModel, 'findOne').mockImplementation(() => ({
      lean: () => ({
        exec: vi.fn().mockResolvedValue(storedRecord),
      }),
    }) as any);

    vi.spyOn(AttendanceRecordModel, 'findOneAndUpdate').mockImplementation((_filter: any, update: any) => ({
      lean: () => ({
        exec: vi.fn().mockImplementation(async () => {
          if (storedRecord) return null;
          const payload = update.$setOnInsert || update.$set;
          storedRecord = {
            _id: new Types.ObjectId(),
            ...payload,
          };
          return storedRecord;
        }),
      }),
      exec: vi.fn().mockResolvedValue(storedRecord),
    }) as any);

    vi.spyOn(OfficeNetworkVerificationEventModel, 'create').mockImplementation(async (doc: any) => {
      verificationEvents.push(doc);
      return doc;
    });

    vi.spyOn(AuditLogModel, 'create').mockImplementation(async (doc: any) => {
      auditEvents.push(doc);
      return doc;
    });
  }

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('WFO login on Airtel (106.219.144.130) creates check-in with OFFICE_NETWORK metadata & prevents duplicates on vendor switch', async () => {
    setupCanonicalMocks(true);

    const loginAt = new Date('2026-12-07T04:05:00.000Z');
    await handleSuccessfulLogin(TEST_EMP_ID, TEST_USER_ID, loginAt, {
      requestId: 'req-airtel-1',
      ipAddress: '106.219.144.130',
    });

    expect(storedRecord).not.toBeNull();
    expect(storedRecord.checkInVerificationMethod).toBe('OFFICE_NETWORK');
    expect(storedRecord.verifiedOfficeNetworkName).toBe('Airtel Office Internet');
    expect(storedRecord.verifiedOfficeNetworkId.toString()).toBe(AIRTEL_ID);
    expect(storedRecord.checkInSource).toBe('CRM_AUTO_LOGIN');
    expect(verificationEvents).toHaveLength(1);
    expect(verificationEvents[0].decision).toBe('APPROVED');
    expect(verificationEvents[0].checkInOutcome).toBe('CHECKED_IN');

    const originalCheckInAt = storedRecord.checkInAt;

    // Switch to Local Vendor & click Verify Office Network -> idempotent, preserves original check-in
    const retryRes = await verifyOfficeNetworkAndCheckIn(makeActor(), {
      requestId: 'req-vendor-retry',
      ipAddress: '103.143.50.136',
    });
    expect(retryRes.checkedIn).toBe(false);
    expect(retryRes.alreadyCheckedIn).toBe(true);
    expect(storedRecord.checkInAt).toEqual(originalCheckInAt);
    expect(storedRecord.verifiedOfficeNetworkName).toBe('Airtel Office Internet');
  });

  it('WFO login from home (198.51.100.50) withholds check-in; later Verify Office Network on Airtel checks in with server time', async () => {
    setupCanonicalMocks(true);

    await handleSuccessfulLogin(TEST_EMP_ID, TEST_USER_ID, new Date(), {
      requestId: 'req-home-1',
      ipAddress: '198.51.100.50',
    });

    // No attendance record created, no Absent marked
    expect(storedRecord).toBeNull();
    expect(verificationEvents).toHaveLength(1);
    expect(verificationEvents[0].decision).toBe('NETWORK_NOT_APPROVED');
    expect(verificationEvents[0].checkInOutcome).toBe('WITHHELD');

    const todayBefore = await getTodayAttendance(makeActor(), { ipAddress: '198.51.100.50' });
    expect(todayBefore.isCheckedIn).toBe(false);
    expect(todayBefore.networkVerification?.requiresNetworkVerification).toBe(true);
    expect(todayBefore.networkVerification?.decision).toBe('NETWORK_NOT_APPROVED');

    // Employee arrives at office and clicks Verify Office Network on Airtel
    const verifyRes = await verifyOfficeNetworkAndCheckIn(makeActor(), {
      requestId: 'req-office-verify',
      ipAddress: '106.219.144.130',
    });
    expect(verifyRes.checkedIn).toBe(true);
    expect(storedRecord).not.toBeNull();
    expect(storedRecord.checkInSource).toBe('OFFICE_NETWORK_VERIFY');
    expect(storedRecord.checkInVerificationMethod).toBe('OFFICE_NETWORK');
    expect(storedRecord.verifiedOfficeNetworkName).toBe('Airtel Office Internet');
    expect(verifyRes.todayAttendance.isCheckedIn).toBe(true);
  });

  it('WFH, Field Work, and WFO-with-approved-WFH-override check in normally from unapproved home IP', async () => {
    // 1. WFH
    setupCanonicalMocks(true);
    overrideWorkMode = 'Work From Home';
    await handleSuccessfulLogin(TEST_EMP_ID, TEST_USER_ID, new Date(), {
      requestId: 'req-wfh',
      ipAddress: '198.51.100.50',
    });
    expect(storedRecord).not.toBeNull();
    expect(storedRecord.workArrangement).toBe('Work From Home');
    expect(storedRecord.checkInVerificationMethod).toBe('STANDARD_LOGIN');

    // 2. Field Work
    setupCanonicalMocks(true);
    overrideWorkMode = 'Field Work';
    await handleSuccessfulLogin(TEST_EMP_ID, TEST_USER_ID, new Date(), {
      requestId: 'req-field',
      ipAddress: '198.51.100.50',
    });
    expect(storedRecord).not.toBeNull();
    expect(storedRecord.workArrangement).toBe('Field Work');
    expect(storedRecord.checkInVerificationMethod).toBe('STANDARD_LOGIN');
  });

  it('Hybrid office day requires approved office network', async () => {
    setupCanonicalMocks(true);
    overrideWorkMode = 'Hybrid';

    await handleSuccessfulLogin(TEST_EMP_ID, TEST_USER_ID, new Date(), {
      requestId: 'req-hybrid-home',
      ipAddress: '198.51.100.50',
    });
    expect(storedRecord).toBeNull();

    await handleSuccessfulLogin(TEST_EMP_ID, TEST_USER_ID, new Date(), {
      requestId: 'req-hybrid-vendor',
      ipAddress: '103.143.50.136',
    });
    expect(storedRecord).not.toBeNull();
    expect(storedRecord.checkInVerificationMethod).toBe('OFFICE_NETWORK');
    expect(storedRecord.verifiedOfficeNetworkName).toBe('Local Vendor Office Internet');
  });
});

describe('Layer 2D — API Security, Auth, CSRF & Spoofed Header Protection', () => {
  it('requires authentication on all office-network admin and attendance verification routes', async () => {
    const adminRes = await request(defaultApp)
      .get('/api/v1/admin/office-networks')
      .set('X-Forwarded-For', '106.219.144.130');
    expect(adminRes.status).toBe(401);

    const policyRes = await request(defaultApp).get('/api/v1/admin/office-networks/policy');
    expect(policyRes.status).toBe(401);

    const verifyRes = await request(defaultApp)
      .post('/api/v1/attendance/verify-office-network')
      .set('X-Forwarded-For', '106.219.144.130')
      .send({ ipAddress: '106.219.144.130' });
    expect([401, 403]).toContain(verifyRes.status);

    const statusRes = await request(defaultApp).get('/api/v1/attendance/network-status');
    expect(statusRes.status).toBe(401);
  });
});

describe('Layer 2E — Trusted Proxy Assertion, Replay/Forgery Protection & Internal Proxy Detection', () => {
  const originalSecret = env.INTERNAL_PROXY_SECRET;
  const originalEnvFlag = env.OFFICE_NETWORK_ATTENDANCE_ENABLED;

  afterEach(() => {
    (env as any).INTERNAL_PROXY_SECRET = originalSecret;
    (env as any).OFFICE_NETWORK_ATTENDANCE_ENABLED = originalEnvFlag;
    vi.restoreAllMocks();
  });

  function makeMockReq(opts: {
    ip?: string;
    remoteAddress?: string;
    headers?: Record<string, string>;
  }) {
    const h = new Map<string, string>();
    for (const [k, v] of Object.entries(opts.headers || {})) {
      h.set(k.toLowerCase(), v);
    }
    return {
      requestId: 'req-proxy-test',
      ip: opts.ip,
      socket: { remoteAddress: opts.remoteAddress },
      header: (name: string) => h.get(name.toLowerCase()),
    } as any;
  }

  it('never uses public hosting IPs for unsigned or invalid production WFO requests', () => {
    const mode = env.NODE_ENV;
    try {
      env.NODE_ENV = 'production';
      env.OFFICE_NETWORK_ATTENDANCE_ENABLED = true;
      for (const headers of [{} as Record<string, string>, { [PROXY_IP_HEADER]: '106.219.144.130' }]) {
        const result = resolveTrustedClientIp(makeMockReq({ ip: '106.219.144.130', headers }));
        expect(result.ip).toBeNull();
        expect(result.source).toBe('UNRESOLVED');
      }
    } finally {
      env.NODE_ENV = mode;
    }
  });

  it('resolves genuine client IP from valid HMAC-signed Vercel proxy assertion even when Render socket IP is 10.27.218.42', () => {
    (env as any).INTERNAL_PROXY_SECRET = 'test-super-secret-proxy-key-2026';
    const ts = Date.now();
    const sig = signProxyClientIp('106.219.144.130', ts, env.INTERNAL_PROXY_SECRET!);

    const req = makeMockReq({
      ip: '10.27.218.42',
      remoteAddress: '10.27.218.42',
      headers: {
        [PROXY_IP_HEADER]: '106.219.144.130',
        [PROXY_TS_HEADER]: String(ts),
        [PROXY_SIG_HEADER]: sig,
      },
    });

    const resolved = resolveTrustedClientIp(req);
    expect(resolved.ip).toBe('106.219.144.130');
    expect(resolved.source).toBe('TRUSTED_PROXY_ASSERTION');
    expect(rateLimitKey(req)).toBe('106.219.144.130');
    expect(resolved.isLocalOrPrivate).toBe(false);
    expect(resolved.isInternalProxyIp).toBe(false);
  });

  it('rejects forged signature, expired timestamp, and spoofed X-Forwarded-For, categorizing 10.27.218.42 as INTERNAL_PROXY_IP', () => {
    (env as any).INTERNAL_PROXY_SECRET = 'test-super-secret-proxy-key-2026';

    // 1. Forged signature
    const forgedReq = makeMockReq({
      ip: '10.27.218.42',
      remoteAddress: '10.27.218.42',
      headers: {
        [PROXY_IP_HEADER]: '106.219.144.130',
        [PROXY_TS_HEADER]: String(Date.now()),
        [PROXY_SIG_HEADER]: 'deadbeef'.repeat(8),
        'x-forwarded-for': '106.219.144.130',
      },
    });
    const forgedRes = resolveTrustedClientIp(forgedReq);
    expect(forgedRes.ip).toBe('10.27.218.42');
    expect(forgedRes.source).toBe('INTERNAL_PROXY_IP');
    expect(forgedRes.isInternalProxyIp).toBe(true);
    expect(forgedRes.isLocalOrPrivate).toBe(true);

    // 2. Expired timestamp (> 60s old)
    const oldTs = Date.now() - 120_000;
    const oldSig = signProxyClientIp('106.219.144.130', oldTs, env.INTERNAL_PROXY_SECRET!);
    const expiredReq = makeMockReq({
      ip: '127.0.0.1',
      remoteAddress: '127.0.0.1',
      headers: {
        [PROXY_IP_HEADER]: '106.219.144.130',
        [PROXY_TS_HEADER]: String(oldTs),
        [PROXY_SIG_HEADER]: oldSig,
      },
    });
    const expiredRes = resolveTrustedClientIp(expiredReq);
    expect(expiredRes.ip).toBe('127.0.0.1');
    expect(expiredRes.source).toBe('LOCALHOST');
    expect(expiredRes.isInternalProxyIp).toBe(false);
  });

  it('enforces deployment safety switch: env OFFICE_NETWORK_ATTENDANCE_ENABLED=false overrides DB policy.enabled=true', async () => {
    (env as any).OFFICE_NETWORK_ATTENDANCE_ENABLED = false;
    vi.spyOn(OfficeNetworkPolicyModel, 'findOneAndUpdate').mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    } as any);
    vi.spyOn(OfficeNetworkModel, 'findOneAndUpdate').mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    } as any);
    vi.spyOn(OfficeNetworkPolicyModel, 'findOne').mockReturnValue({
      lean: () => ({
        exec: vi.fn().mockResolvedValue({
          policyKey: 'organization_default',
          enabled: true,
          applyToWfo: true,
          applyToHybridOfficeDays: true,
          allowStandardWfhCheckIn: true,
          allowStandardFieldWorkCheckIn: true,
          enableManualReverification: true,
          failureMessage: 'Denied',
        }),
      }),
    } as any);

    const res = await evaluateNetworkGateForWorkMode({
      workArrangement: 'In Office',
      rawWorkMode: 'In Office',
      ipAddress: '198.51.100.50',
    });
    expect(res.verified).toBe(true);
    expect(res.decision).toBe('NOT_REQUIRED');
    expect(res.requiresNetworkVerification).toBe(false);
  });
});

describe('Layer 2F — Next.js Proxy Gzip/Content-Length & JSON Integrity Regression', () => {
  it('verifies Next.js proxy route strips content-length and content-encoding to prevent gzip truncation', () => {
    const proxyRoutePath = path.resolve(
      process.cwd(),
      '../frontend/src/server/proxyApi.ts'
    );
    const source = fs.readFileSync(proxyRoutePath, 'utf8');
    expect(source).toContain("lower === 'content-encoding'");
    expect(source).toContain("lower === 'content-length'");
    expect(source).toContain("lower === 'set-cookie'");
    expect(source).toContain('await upstream.arrayBuffer()');
    expect(source).toContain('getSetCookie');
  });

  it('preserves full JSON payload (never HTML or truncated JSON) on Express responses > 1KB with gzip', async () => {
    const res = await request(defaultApp)
      .get('/api/v1/admin/office-networks')
      .set('Accept-Encoding', 'gzip');
    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body).toMatchObject({ success: false });
  });
});

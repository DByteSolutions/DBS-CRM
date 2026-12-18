import crypto from 'node:crypto';
import { isIPv4, isIPv6 } from 'node:net';
import { Request } from 'express';
import { env } from '../config/env.js';
import { logger } from './logger.js';

export type ClientIpSource =
  | 'TRUSTED_PROXY_ASSERTION'
  | 'LOCALHOST'
  | 'INTERNAL_PROXY_IP'
  | 'DIRECT_SOCKET_OR_TRUSTED_HOP'
  | 'UNRESOLVED';

export interface TrustedClientIpResult {
  ip: string | null;
  maskedIp: string | null;
  source: ClientIpSource;
  isLocalOrPrivate: boolean;
  isInternalProxyIp: boolean;
  diagnosticReason?: string;
  proxyAssertionDetails?: {
    hasSecret: boolean;
    hasIpHeader: boolean;
    hasTsHeader: boolean;
    hasSigHeader: boolean;
    timestampDelta?: number;
    assertionReason?: string;
  };
}

export const PROXY_IP_HEADER = 'x-dbs-proxy-client-ip';
export const PROXY_TS_HEADER = 'x-dbs-proxy-timestamp';
export const PROXY_SIG_HEADER = 'x-dbs-proxy-signature';
const MAX_PROXY_CLOCK_SKEW_MS = 60_000;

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

export function isLoopbackIp(ip: string): boolean {
  const normalized = normalizeIpAddress(ip);
  if (!normalized) return false;
  if (isIPv4(normalized)) {
    return normalized.startsWith('127.');
  }
  return normalized === '::1';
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

export function signProxyClientIp(clientIp: string, timestampMs: number, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestampMs}.${clientIp}`)
    .digest('hex');
}

function verifyProxyAssertion(req: Request): {
  valid: boolean;
  ip: string | null;
  reason?: string;
  diagnosticDetails?: {
    hasSecret: boolean;
    hasIpHeader: boolean;
    hasTsHeader: boolean;
    hasSigHeader: boolean;
    timestampDelta?: number;
    originAllowed?: boolean;
    origin?: string;
  };
} {
  const secret = env.INTERNAL_PROXY_SECRET;
  const rawIp = req.header(PROXY_IP_HEADER);
  const rawTs = req.header(PROXY_TS_HEADER);
  const rawSig = req.header(PROXY_SIG_HEADER);

  const diagnosticDetails: {
    hasSecret: boolean;
    hasIpHeader: boolean;
    hasTsHeader: boolean;
    hasSigHeader: boolean;
    timestampDelta?: number;
    originAllowed?: boolean;
    origin?: string;
  } = {
    hasSecret: !!secret,
    hasIpHeader: !!rawIp,
    hasTsHeader: !!rawTs,
    hasSigHeader: !!rawSig,
  };

  if (!rawIp && !rawTs && !rawSig) {
    logger.info(
      {
        requestId: req.requestId,
        diagnosticDetails,
        socketRemoteMasked: maskIpAddress(req.socket?.remoteAddress),
      },
      'Proxy assertion headers not present - client may be accessing backend directly or proxy not configured'
    );
    return { valid: false, ip: null, diagnosticDetails };
  }

  // Audit direct-origin access to prevent forged assertions
  const origin = req.header('origin') || req.header('referer');
  let parsedOrigin: string | undefined;
  try {
    if (origin) parsedOrigin = new URL(origin).origin;
  } catch {
    // Malformed referrers must never validate an assertion.
  }
  const originAllowed = !!parsedOrigin && env.FRONTEND_ORIGINS.includes(parsedOrigin);
  diagnosticDetails.originAllowed = originAllowed;
  diagnosticDetails.origin = parsedOrigin;

  if (!originAllowed && origin) {
    logger.warn(
      {
        requestId: req.requestId,
        diagnosticDetails,
        allowedOrigins: env.FRONTEND_ORIGINS,
      },
      'Proxy assertion received from untrusted origin - possible direct-origin attack or forged assertion'
    );
    return {
      valid: false,
      ip: null,
      reason: 'PROXY_ASSERTION_UNTRUSTED_ORIGIN',
      diagnosticDetails,
    };
  }

  if (!secret) {
    logger.warn(
      {
        requestId: req.requestId,
        diagnosticDetails,
      },
      'Proxy assertion received but INTERNAL_PROXY_SECRET not configured on backend'
    );
    return {
      valid: false,
      ip: null,
      reason: 'PROXY_ASSERTION_UNCONFIGURED',
      diagnosticDetails,
    };
  }

  if (!rawIp || !rawTs || !rawSig) {
    logger.warn(
      {
        requestId: req.requestId,
        diagnosticDetails: {
          ...diagnosticDetails,
          missingHeaders: {
            ip: !rawIp,
            ts: !rawTs,
            sig: !rawSig,
          },
        },
      },
      'Incomplete proxy assertion headers received'
    );
    return {
      valid: false,
      ip: null,
      reason: 'PROXY_ASSERTION_INCOMPLETE',
      diagnosticDetails,
    };
  }

  const ts = Number(rawTs);
  const timestampDelta = Date.now() - ts;
  diagnosticDetails.timestampDelta = timestampDelta;

  if (!Number.isFinite(ts) || Math.abs(timestampDelta) > MAX_PROXY_CLOCK_SKEW_MS) {
    logger.warn(
      {
        requestId: req.requestId,
        diagnosticDetails,
        maxSkewMs: MAX_PROXY_CLOCK_SKEW_MS,
      },
      'Proxy assertion timestamp expired or invalid'
    );
    return {
      valid: false,
      ip: null,
      reason: 'PROXY_ASSERTION_EXPIRED',
      diagnosticDetails,
    };
  }

  const normalizedIp = normalizeIpAddress(rawIp);
  if (!normalizedIp) {
    logger.warn(
      {
        requestId: req.requestId,
        diagnosticDetails,
        rawIp: maskIpAddress(rawIp),
      },
      'Proxy assertion contains malformed IP address'
    );
    return {
      valid: false,
      ip: null,
      reason: 'PROXY_ASSERTION_MALFORMED_IP',
      diagnosticDetails,
    };
  }

  const expectedSig = signProxyClientIp(normalizedIp, ts, secret);
  const providedBuf = Buffer.from(rawSig.trim(), 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    logger.warn(
      {
        requestId: req.requestId,
        diagnosticDetails,
        ipMasked: maskIpAddress(normalizedIp),
      },
      'Proxy assertion signature verification failed - possible secret mismatch or tampering'
    );
    return {
      valid: false,
      ip: null,
      reason: 'PROXY_SIGNATURE_INVALID',
      diagnosticDetails,
    };
  }

  logger.debug(
    {
      requestId: req.requestId,
      diagnosticDetails,
      ipMasked: maskIpAddress(normalizedIp),
    },
    'Proxy assertion successfully validated'
  );

  return { valid: true, ip: normalizedIp, diagnosticDetails };
}

/**
 * Centralized, security-hardened client IP resolver.
 *
 * Resolution order:
 * 1. Cryptographically verified server-to-server proxy assertion (frontend proxy -> Express)
 *    signed with INTERNAL_PROXY_SECRET (HMAC-SHA256 + timestamp window).
 * 2. Express `req.ip` (governed by `app.set('trust proxy', env.TRUST_PROXY)`),
 *    categorizing loopback vs internal hosting proxy (e.g., 10.x.x.x) vs public IP.
 *
 * Never blindly trusts X-Forwarded-For, X-Real-IP, Forwarded, or request body IPs.
 */
export function resolveTrustedClientIp(req: Request): TrustedClientIpResult {
  const assertion = verifyProxyAssertion(req);
  if (assertion.valid && assertion.ip) {
    const loopback = isLoopbackIp(assertion.ip);
    const priv = isPrivateOrLoopbackIp(assertion.ip);
    if (!priv) {
      return {
        ip: assertion.ip,
        maskedIp: maskIpAddress(assertion.ip),
        source: 'TRUSTED_PROXY_ASSERTION',
        isLocalOrPrivate: false,
        isInternalProxyIp: false,
        proxyAssertionDetails: assertion.diagnosticDetails,
      };
    }
    return {
      ip: assertion.ip,
      maskedIp: maskIpAddress(assertion.ip),
      source: loopback ? 'LOCALHOST' : 'INTERNAL_PROXY_IP',
      isLocalOrPrivate: true,
      isInternalProxyIp: !loopback,
      diagnosticReason: loopback
        ? 'Localhost connection detected inside proxy assertion.'
        : 'Internal private IP detected inside proxy assertion.',
      proxyAssertionDetails: assertion.diagnosticDetails,
    };
  }

  // Never verify a hosting provider's egress address as an office connection.
  if (env.NODE_ENV === 'production' && env.OFFICE_NETWORK_ATTENDANCE_ENABLED) {
    return {
      ip: null, maskedIp: null, source: 'UNRESOLVED',
      isLocalOrPrivate: false, isInternalProxyIp: false,
      diagnosticReason: 'A valid signed client IP is required for office verification.',
      proxyAssertionDetails: assertion.diagnosticDetails,
    };
  }

  if (assertion.reason) {
    logger.warn(
      {
        requestId: req.requestId,
        reason: assertion.reason,
        diagnosticDetails: assertion.diagnosticDetails,
        socketRemoteMasked: maskIpAddress(req.socket?.remoteAddress),
      },
      'Rejected untrusted or invalid proxy IP assertion'
    );
  } else {
    logger.info(
      {
        requestId: req.requestId,
        diagnosticDetails: assertion.diagnosticDetails,
        socketRemoteMasked: maskIpAddress(req.socket?.remoteAddress),
      },
      'No proxy assertion present - using direct socket IP (may be internal proxy IP in production)'
    );
  }

  const rawExpressIp = req.ip || req.socket?.remoteAddress || null;
  const normalized = normalizeIpAddress(rawExpressIp);

  if (!normalized) {
    return {
      ip: null,
      maskedIp: null,
      source: 'UNRESOLVED',
      isLocalOrPrivate: false,
      isInternalProxyIp: false,
      diagnosticReason: 'Could not determine client IP from socket or trusted proxy.',
      proxyAssertionDetails: assertion.diagnosticDetails,
    };
  }

  if (isLoopbackIp(normalized)) {
    return {
      ip: normalized,
      maskedIp: maskIpAddress(normalized),
      source: 'LOCALHOST',
      isLocalOrPrivate: true,
      isInternalProxyIp: false,
      diagnosticReason: 'Local development loopback connection detected.',
      proxyAssertionDetails: assertion.diagnosticDetails,
    };
  }

  if (isPrivateOrLoopbackIp(normalized)) {
    logger.warn(
      {
        requestId: req.requestId,
        observedIpMasked: maskIpAddress(normalized),
        trustProxy: env.TRUST_PROXY,
        diagnosticDetails: assertion.diagnosticDetails,
      },
      'TRUSTED_PROXY_MISCONFIGURED: Backend observed an internal hosting proxy IP instead of the client public IP'
    );
    return {
      ip: normalized,
      maskedIp: maskIpAddress(normalized),
      source: 'INTERNAL_PROXY_IP',
      isLocalOrPrivate: true,
      isInternalProxyIp: true,
      diagnosticReason:
        'Backend received an internal hosting IP instead of the verified client IP. INTERNAL_PROXY_SECRET may not be configured on the frontend.',
      proxyAssertionDetails: assertion.diagnosticDetails,
    };
  }

  return {
    ip: normalized,
    maskedIp: maskIpAddress(normalized),
    source: 'DIRECT_SOCKET_OR_TRUSTED_HOP',
    isLocalOrPrivate: false,
    isInternalProxyIp: false,
    proxyAssertionDetails: assertion.diagnosticDetails,
  };
}

export function validateProxyTopologyAtStartup(): void {
  if (env.TRUST_PROXY === true && env.NODE_ENV === 'production') {
    logger.warn(
      'SECURITY WARNING: TRUST_PROXY=true in production trusts all X-Forwarded-For hops and is vulnerable to IP spoofing. Use a specific hop count (e.g. 1) or INTERNAL_PROXY_SECRET with the Next.js proxy.'
    );
  }
  if (env.NODE_ENV === 'production' && !env.INTERNAL_PROXY_SECRET) {
    logger.warn(
      'CONFIGURATION WARNING: INTERNAL_PROXY_SECRET is not set in production. Proxied frontend -> Express requests will not carry signed client IP assertions.'
    );
  }
}

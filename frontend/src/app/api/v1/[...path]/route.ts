import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PROXY_IP_HEADER = 'x-dbs-proxy-client-ip';
const PROXY_TS_HEADER = 'x-dbs-proxy-timestamp';
const PROXY_SIG_HEADER = 'x-dbs-proxy-signature';

function extractVercelClientIp(req: NextRequest): string | null {
  // On Vercel, x-vercel-forwarded-for is set by Vercel's edge network and cannot
  // be forged by the client browser. Fall back to x-real-ip (also set by Vercel).
  const vercelForwarded = req.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const first = vercelForwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  // Fallback for non-Vercel reverse-proxied Next.js deployments
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return null;
}

function buildBackendTargetUrl(
  backendInternalUrl: string,
  pathSegments: string[],
  search: string
): string {
  const cleanBase = backendInternalUrl
    .trim()
    .replace(/\/api\/v1\/?$/i, '')
    .replace(/\/+$/, '');
  const joinedPath = pathSegments.join('/');
  return `${cleanBase}/api/v1/${joinedPath}${search}`;
}

async function proxyToBackend(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> | { path: string[] } }
) {
  const backendBase = process.env.BACKEND_INTERNAL_URL?.trim();
  if (!backendBase) {
    return NextResponse.json(
      {
        success: false,
        message: 'BACKEND_INTERNAL_URL is not configured on the frontend proxy.',
      },
      { status: 502 }
    );
  }

  const resolvedParams = await Promise.resolve(context.params);
  const pathSegments = resolvedParams.path || [];
  const targetUrl = buildBackendTargetUrl(backendBase, pathSegments, req.nextUrl.search);

  const headers = new Headers();
  req.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    // Strip hop-by-hop headers and any client-spoofed internal proxy assertion headers
    if (
      lower === 'host' ||
      lower === 'connection' ||
      lower === 'content-length' ||
      lower === PROXY_IP_HEADER ||
      lower === PROXY_TS_HEADER ||
      lower === PROXY_SIG_HEADER
    ) {
      return;
    }
    headers.set(key, value);
  });

  // Attach cryptographically signed original client IP assertion if secret is configured
  const clientIp = extractVercelClientIp(req);
  const proxySecret = process.env.INTERNAL_PROXY_SECRET?.trim();

  console.log('[PROXY DIAGNOSTICS]', {
    path: pathSegments.join('/'),
    hasClientIp: !!clientIp,
    clientIpMasked: clientIp ? clientIp.replace(/\.\d+$/, '.xxx') : null,
    hasProxySecret: !!proxySecret,
    timestamp: Date.now(),
  });

  if (clientIp && proxySecret) {
    const timestamp = Date.now();
    const signature = crypto
      .createHmac('sha256', proxySecret)
      .update(`${timestamp}.${clientIp}`)
      .digest('hex');
    headers.set(PROXY_IP_HEADER, clientIp);
    headers.set(PROXY_TS_HEADER, String(timestamp));
    headers.set(PROXY_SIG_HEADER, signature);
    console.log('[PROXY ASSERTION GENERATED]', {
      path: pathSegments.join('/'),
      clientIpMasked: clientIp.replace(/\.\d+$/, '.xxx'),
      timestamp,
    });
  } else {
    console.log('[PROXY ASSERTION SKIPPED]', {
      path: pathSegments.join('/'),
      reason: !clientIp ? 'CLIENT_IP_NOT_EXTRACTED' : 'INTERNAL_PROXY_SECRET_NOT_CONFIGURED',
    });
  }

  const method = req.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await req.arrayBuffer() : undefined;

  const upstream = await fetch(targetUrl, {
    method,
    headers,
    body,
    redirect: 'manual',
  });

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    // CRITICAL: Node fetch() transparently decompresses gzip/br responses, so forwarding
    // the upstream compressed content-length causes response truncation & JSON parse failure!
    if (
      lower === 'set-cookie' ||
      lower === 'content-encoding' ||
      lower === 'content-length' ||
      lower === 'transfer-encoding' ||
      lower === 'connection'
    ) {
      return;
    }
    responseHeaders.set(key, value);
  });

  // Preserve multiple Set-Cookie headers intact
  const getSetCookie = (upstream.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof getSetCookie === 'function') {
    for (const cookie of getSetCookie.call(upstream.headers)) {
      responseHeaders.append('set-cookie', cookie);
    }
  } else {
    const singleCookie = upstream.headers.get('set-cookie');
    if (singleCookie) {
      responseHeaders.append('set-cookie', singleCookie);
    }
  }

  const hasResponseBody =
    method !== 'HEAD' && upstream.status !== 204 && upstream.status !== 304;

  if (!hasResponseBody) {
    return new NextResponse(null, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  }

  const contentType = upstream.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream')) {
    return new NextResponse(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  }

  const responseBuffer = await upstream.arrayBuffer();
  return new NextResponse(responseBuffer, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxyToBackend;
export const POST = proxyToBackend;
export const PUT = proxyToBackend;
export const PATCH = proxyToBackend;
export const DELETE = proxyToBackend;
export const OPTIONS = proxyToBackend;

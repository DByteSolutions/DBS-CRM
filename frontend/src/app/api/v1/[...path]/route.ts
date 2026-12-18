import { isIP } from 'node:net';
import { proxyApi } from '@/server/proxyApi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function proxyToBackend(req: Request) {
  // Netlify handles this path before Next.js. Never infer a platform from headers.
  const ip = process.env.VERCEL === '1' ? req.headers.get('x-vercel-forwarded-for')?.trim() : '';
  return proxyApi(req, {
    base: process.env.BACKEND_INTERNAL_URL,
    secret: process.env.INTERNAL_PROXY_SECRET,
    clientIp: ip && isIP(ip) ? ip : undefined,
    requireSignature: process.env.DBS_NETLIFY_BUILD === 'true',
  });
}

export const GET = proxyToBackend;
export const POST = proxyToBackend;
export const PUT = proxyToBackend;
export const PATCH = proxyToBackend;
export const DELETE = proxyToBackend;
export const OPTIONS = proxyToBackend;

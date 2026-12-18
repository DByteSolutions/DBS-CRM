type ProxyOptions = {
  base?: string;
  secret?: string;
  clientIp?: string;
  requireSignature: boolean;
};

const cacheControl = 'private, no-store';
const failure = (status: number) => Response.json(
  { success: false, message: 'API temporarily unavailable.' },
  { status, headers: { 'cache-control': cacheControl } }
);

async function sign(ip: string, secret: string, headers: Headers) {
  const encoder = new TextEncoder();
  const timestamp = String(Date.now());
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const bytes = await crypto.subtle.sign('HMAC', key, encoder.encode(timestamp + '.' + ip));
  const signature = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
  headers.set('x-dbs-proxy-client-ip', ip);
  headers.set('x-dbs-proxy-timestamp', timestamp);
  headers.set('x-dbs-proxy-signature', signature);
}

// Shared by the Next Node route and Netlify Edge. Only platform adapters supply IPs.
export async function proxyApi(req: Request, options: ProxyOptions): Promise<Response> {
  const { base, requireSignature } = options;
  // Match the backend's canonical IP before signing, including IPv4-mapped IPv6.
  const clientIp = options.clientIp?.trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, '');
  const secret = options.secret?.trim();
  if (!base || (requireSignature && (!clientIp || !secret))) return failure(503);
  const timeout = AbortSignal.timeout(25_000);
  try {
    const incoming = new URL(req.url);
    const target = new URL(base);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname);
    if (
      (target.protocol !== 'https:' && !(local && !requireSignature && target.protocol === 'http:')) ||
      target.username || target.password || target.search || target.hash ||
      target.host === incoming.host || req.headers.has('x-dbs-proxy-hop')
    ) return failure(502);
    if (!incoming.pathname.startsWith('/api/v1/')) return failure(400);
    target.pathname = target.pathname.replace(/(?:\/api(?:\/v1)?)?\/*$/i, '') + incoming.pathname;
    target.search = incoming.search;

    const headers = new Headers(req.headers);
    for (const name of [...headers.keys()]) {
      if (/^(?:x-dbs-proxy-|x-forwarded-|x-vercel-|x-nf-|cf-|cdn-|proxy-)/.test(name) ||
          ['host', 'connection', 'content-length', 'transfer-encoding', 'accept-encoding',
           'forwarded', 'x-real-ip', 'true-client-ip', 'client-ip', 'upgrade', 'keep-alive',
           'te', 'trailer', 'expect', 'x-middleware-subrequest'].includes(name)) headers.delete(name);
    }
    headers.set('x-dbs-proxy-hop', '1');
    headers.set('accept-encoding', 'identity');
    if (secret && clientIp) await sign(clientIp, secret, headers);

    const stream = incoming.pathname === '/api/v1/chat/stream' && req.method === 'GET';
    const controller = new AbortController();
    const abort = () => controller.abort();
    timeout.addEventListener('abort', abort, { once: true });
    const init: RequestInit & { duplex: 'half' } = {
      method: req.method, headers, body: req.body, duplex: 'half',
      redirect: 'manual', cache: 'no-store',
      signal: AbortSignal.any([req.signal, controller.signal]),
    };
    const upstream = await fetch(target, init);
    const responseHeaders = new Headers();
    upstream.headers.forEach((value, lower) => {
      // Fetch transparently decompresses responses. Preserve cookies separately.
      if (lower === 'content-encoding' || lower === 'content-length' || lower === 'set-cookie' ||
          lower === 'transfer-encoding' || lower === 'connection' || lower.startsWith('x-dbs-proxy-') ||
          lower.endsWith('cdn-cache-control')) return;
      responseHeaders.set(lower, value);
    });
    for (const cookie of upstream.headers.getSetCookie()) responseHeaders.append('set-cookie', cookie);
    responseHeaders.set('cache-control', cacheControl);
    const response = { status: upstream.status, headers: responseHeaders };
    if (!upstream.body) return new Response(null, response);
    if (stream && upstream.ok && upstream.headers.get('content-type')?.includes('text/event-stream')) {
      // Bound the handshake only. Browser disconnects still cancel the upstream request.
      timeout.removeEventListener('abort', abort);
      return new Response(upstream.body, response);
    }
    return new Response(await upstream.arrayBuffer(), response);
  } catch {
    return failure(timeout.aborted ? 504 : 502);
  }
}

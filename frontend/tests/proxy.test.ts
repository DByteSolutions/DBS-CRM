import { strict as assert } from 'node:assert';
import { createHmac, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { proxyApi } from '../src/server/proxyApi';

const options = {
  base: 'https://backend.example.test/api/',
  clientIp: '203.0.113.21',
  requireSignature: true,
  secret: randomUUID(),
};
const origin = 'https://crm.example.test';
const url = origin + '/api/v1/auth/login?next=a%2Fb';

test('signed proxy preserves body, query, CSRF and separate cookies, ignores spoofed headers', async t => {
  let sent: Request | undefined;
  t.mock.method(globalThis, 'fetch', async (target: URL, init: RequestInit) => {
    sent = new Request(target, init);
    const headers = new Headers({ 'Content-Encoding': 'gzip', 'Content-Length': '4',
      'Cache-Control': 'public', 'X-DBS-Proxy-Signature': 'do-not-reflect' });
    headers.append('set-cookie', 'session=a; Secure; HttpOnly; Path=/; SameSite=Lax');
    headers.append('set-cookie', 'csrf=b; Secure; Path=/; SameSite=Lax');
    return new Response('decoded', { headers });
  });
  const response = await proxyApi(new Request(url, {
    method: 'POST', body: 'payload', headers: {
      origin, cookie: 'csrf=b', 'x-csrf-token': 'b', 'x-dbs-client': 'CRM',
      'x-forwarded-for': '1.2.3.4', 'x-real-ip': '1.2.3.4', 'x-vercel-forwarded-for': '1.2.3.4',
      'x-nf-client-connection-ip': '1.2.3.4', 'x-dbs-proxy-signature': 'invalid',
      'x-dbs-proxy-client-ip': '1.2.3.4',
    },
  }), { ...options, clientIp: '::FFFF:' + options.clientIp });
  assert.ok(sent);
  assert.equal(sent.url, 'https://backend.example.test/api/v1/auth/login?next=a%2Fb');
  assert.equal(await sent.text(), 'payload');
  const h = sent.headers;
  assert.equal(h.get('origin'), origin);
  assert.equal(h.get('cookie'), 'csrf=b');
  assert.equal(h.get('x-csrf-token'), 'b');
  assert.equal(h.get('x-dbs-client'), 'CRM');
  assert.equal(h.get('x-dbs-proxy-client-ip'), options.clientIp);
  for (const name of ['x-forwarded-for', 'x-real-ip', 'x-vercel-forwarded-for', 'x-nf-client-connection-ip']) {
    assert.equal(h.has(name), false);
  }
  const payload = h.get('x-dbs-proxy-timestamp') + '.' + options.clientIp;
  assert.equal(h.get('x-dbs-proxy-signature'), createHmac('sha256', options.secret).update(payload).digest('hex'));
  assert.equal(JSON.stringify([...h]).includes(options.secret), false);
  assert.equal(response.headers.getSetCookie().length, 2);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(response.headers.has('x-dbs-proxy-signature'), false);
  assert.equal(response.headers.has('content-encoding'), false);
  assert.equal(response.headers.has('content-length'), false);
  assert.equal(await response.text(), 'decoded');
});

test('rejects missing trust inputs, insecure targets and recursive calls before fetch', async t => {
  const spy = t.mock.method(globalThis, 'fetch', () => { throw new Error(); });
  for (const override of [{ secret: '' }, { clientIp: '' }, { base: origin }, { base: 'http://remote.test' }]) {
    assert.ok((await proxyApi(new Request(url), { ...options, ...override })).status >= 500);
  }
  await proxyApi(new Request(url, { headers: { 'x-dbs-proxy-hop': '1' } }), options);
  assert.equal(spy.mock.callCount(), 0);
});

test('streams chat without buffering and handles bodyless status codes', async t => {
  const sse = new Response('event: connected\n\n', { headers: { 'content-type': 'text/event-stream' } });
  const replies = [sse, new Response(null, { status: 204 })];
  t.mock.method(globalThis, 'fetch', async () => replies.shift());
  const res = await proxyApi(new Request(origin + '/api/v1/chat/stream'), options);
  assert.equal(res.body, sse.body);
  assert.equal((await proxyApi(new Request(url), options)).status, 204);
});

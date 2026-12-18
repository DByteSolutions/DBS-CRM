import { proxyApi } from '../../frontend/src/server/proxyApi.ts';

declare const Netlify: { env: { get(name: string): string | undefined } };

export default function handler(request: Request, context: { ip: string }) {
  return proxyApi(request, {
    base: Netlify.env.get('BACKEND_INTERNAL_URL'),
    secret: Netlify.env.get('INTERNAL_PROXY_SECRET'),
    clientIp: context.ip,
    requireSignature: true,
  });
}

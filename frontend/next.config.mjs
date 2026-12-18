const netlify = process.env.NETLIFY === 'true';
const api = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
if (netlify && api !== '/api' && api !== '/api/v1') {
  throw new Error('Netlify requires NEXT_PUBLIC_API_URL=/api or /api/v1');
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@dream-byte/shared'],
  webpack: (config) => {
    config.cache = false;
    return config;
  },

  // Normalize once for every browser client, including direct fetch and SSE.
  env: {
    DBS_NETLIFY_BUILD: String(netlify),
    ...(api === '/api' || api === '/api/v1' ? { NEXT_PUBLIC_API_URL: '/api/v1' } : {}),
  },
};

export default nextConfig;

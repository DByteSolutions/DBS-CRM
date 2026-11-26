/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@dream-byte/shared'],
  webpack: (config) => {
    config.cache = false;
    return config;
  },

  /**
   * API Proxy Rewrite
   *
   * In production, the browser talks to /api/v1/* on the Vercel origin
   * (dbs-crm-nine.vercel.app). Vercel rewrites that to the Render backend.
   * This makes all API requests same-origin, so SameSite: Lax cookies
   * (dbs_csrf, dbs_session) are set and sent correctly without weakening
   * SameSite or disabling CSRF.
   *
   * In local development NEXT_PUBLIC_BACKEND_INTERNAL_URL is undefined, so
   * no rewrite is added and the browser continues to hit localhost:5001
   * directly (credentials: include still works for same-site localhost).
   */
  async rewrites() {
    const backendUrl = process.env.BACKEND_INTERNAL_URL;
    if (!backendUrl) {
      // Local dev: no proxy needed, browser talks to localhost:5001 directly
      return [];
    }
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;

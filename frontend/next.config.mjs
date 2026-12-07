/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@dream-byte/shared'],
  webpack: (config) => {
    config.cache = false;
    return config;
  },

  /**
   * API Proxy
   *
   * In production, /api/v1/* is handled by the Next.js Route Handler at
   * src/app/api/v1/[...path]/route.ts, which forwards requests to
   * BACKEND_INTERNAL_URL while attaching a signed client-IP assertion
   * from Vercel's trusted edge headers.
   *
   * In local development, NEXT_PUBLIC_API_URL defaults to http://localhost:5001/api/v1
   * so the browser talks directly to the Express dev server.
   */
};

export default nextConfig;

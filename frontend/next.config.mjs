/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@dream-byte/shared'],
  webpack: (config) => {
    config.cache = false;
    return config;
  },
};

export default nextConfig;

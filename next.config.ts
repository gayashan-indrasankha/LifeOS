import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  experimental: {
    staleTimes: {
      dynamic: 60,
    },
  },
  ...(process.env.LIFEOS_E2E_ISOLATED ? { distDir: '.next-e2e' } : {}),
};

export default nextConfig;

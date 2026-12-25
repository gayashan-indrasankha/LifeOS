import type { NextConfig } from 'next';

// The Content-Security-Policy needs a fresh nonce per request, so proxy.ts sets it.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
];

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  experimental: {
    staleTimes: {
      dynamic: 60,
    },
  },
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
  ...(process.env.LIFEOS_E2E_ISOLATED ? { distDir: '.next-e2e' } : {}),
};

export default nextConfig;

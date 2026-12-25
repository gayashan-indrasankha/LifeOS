import type { MetadataRoute } from 'next';

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/dashboard',
        '/today',
        '/week',
        '/habits',
        '/goals',
        '/review',
        '/notes',
        '/settings',
      ],
    },
    sitemap: new URL('/sitemap.xml', appUrl).href,
  };
}

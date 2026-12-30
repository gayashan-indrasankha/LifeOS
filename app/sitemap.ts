import type { MetadataRoute } from 'next';

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/login', '/register', '/privacy', '/delete-account'].map((path) => ({
    url: new URL(path, appUrl).href,
  }));
}

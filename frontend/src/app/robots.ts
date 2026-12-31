import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '') || 'http://localhost:3000';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/discover', '/e/'],
        disallow: ['/workspace', '/organizations', '/events', '/security', '/api/', '/login', '/register'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

import type { MetadataRoute } from 'next';
import { getBackendInternalUrl } from '@/lib/backend-url';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '') || 'http://localhost:3000';
  const items: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/discover`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 0.9,
    },
  ];

  try {
    const res = await fetch(`${getBackendInternalUrl()}/api/v1/public/events/sitemap`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { entries?: Array<{ orgSlug: string; eventSlug: string; updatedAt: string }> };
      };
      for (const entry of json.data?.entries ?? []) {
        items.push({
          url: `${baseUrl}/e/${encodeURIComponent(entry.orgSlug)}/${encodeURIComponent(entry.eventSlug)}`,
          lastModified: new Date(entry.updatedAt),
          changeFrequency: 'daily',
          priority: 0.8,
        });
      }
    }
  } catch {
    // Return static /discover entry if backend is unavailable during build/startup
  }

  return items;
}

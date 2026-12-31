import type { Metadata } from 'next';
import { getBackendInternalUrl } from '@/lib/backend-url';
import {
  PublicEventDiscoveryView,
  type PublicDiscoveryItem,
} from '@/components/PublicEventDiscoveryView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Discover Public Events | AIScripto Events',
  description:
    'Explore upcoming public conferences, workshops, webinars, and enterprise events hosted on AIScripto.',
  alternates: { canonical: '/discover' },
  openGraph: {
    title: 'Discover Public Events | AIScripto Events',
    description:
      'Explore upcoming public conferences, workshops, webinars, and enterprise events hosted on AIScripto.',
    type: 'website',
  },
};

export default async function DiscoverEventsPage() {
  const fallback = {
    items: [] as PublicDiscoveryItem[],
    pagination: { page: 1, limit: 12, total: 0, totalPages: 1 },
  };

  try {
    const res = await fetch(`${getBackendInternalUrl()}/api/v1/public/events?upcoming=true&limit=12`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: typeof fallback };
      if (json.data) {
        return <PublicEventDiscoveryView initialData={json.data} />;
      }
    }
  } catch {
    // Render clean empty discovery fallback if backend is temporarily unreachable
  }

  return <PublicEventDiscoveryView initialData={fallback} />;
}

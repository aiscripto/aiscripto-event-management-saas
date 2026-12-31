import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getBackendInternalUrl } from '@/lib/backend-url';
import {
  PublicEventDetailView,
  type PublicEventDetail,
} from '@/components/PublicEventDetailView';

export const dynamic = 'force-dynamic';

async function fetchPublicEvent(orgSlug: string, eventSlug: string): Promise<PublicEventDetail | null> {
  try {
    const res = await fetch(
      `${getBackendInternalUrl()}/api/v1/public/events/${encodeURIComponent(orgSlug)}/${encodeURIComponent(eventSlug)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: { event?: PublicEventDetail } };
    return body.data?.event ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
}): Promise<Metadata> {
  const { orgSlug, eventSlug } = await params;
  const event = await fetchPublicEvent(orgSlug, eventSlug);

  if (!event) {
    return {
      title: 'Event Not Found | AIScripto Events',
      robots: { index: false, follow: false },
    };
  }

  const canonical = `/e/${encodeURIComponent(event.organizationSlug)}/${encodeURIComponent(event.eventSlug)}`;
  const description =
    event.summary ?? event.subtitle ?? `${event.title} hosted by ${event.organizationName}`;
  const ogImages = event.bannerFileId
    ? [
        {
          url: `/api/v1/public/events/${encodeURIComponent(event.organizationSlug)}/${encodeURIComponent(event.eventSlug)}/media/${encodeURIComponent(event.bannerFileId)}`,
          alt: `${event.title} cover`,
        },
      ]
    : undefined;

  return {
    title: `${event.title} | ${event.organizationName}`,
    description,
    alternates: { canonical },
    robots:
      event.visibility === 'PUBLIC'
        ? { index: true, follow: true }
        : { index: false, follow: false },
    openGraph: {
      title: event.title,
      description,
      type: 'website',
      url: canonical,
      images: ogImages,
    },
    twitter: {
      card: ogImages ? 'summary_large_image' : 'summary',
      title: event.title,
      description,
    },
  };
}

export default async function PublicEventPage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
}) {
  const { orgSlug, eventSlug } = await params;
  const event = await fetchPublicEvent(orgSlug, eventSlug);

  if (!event) {
    notFound();
  }

  const attendanceMode =
    event.eventFormat === 'VIRTUAL'
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : event.eventFormat === 'HYBRID'
        ? 'https://schema.org/MixedEventAttendanceMode'
        : 'https://schema.org/OfflineEventAttendanceMode';

  const schemaStatus =
    event.status === 'CANCELLED'
      ? 'https://schema.org/EventCancelled'
      : 'https://schema.org/EventScheduled';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.summary ?? event.subtitle ?? event.title,
    startDate: event.startAt,
    endDate: event.endAt,
    eventAttendanceMode: attendanceMode,
    eventStatus: schemaStatus,
    organizer: {
      '@type': 'Organization',
      name: event.organizer.name,
      ...(event.organizer.websiteUrl ? { url: event.organizer.websiteUrl } : {}),
    },
    ...(event.venue.name
      ? {
          location: {
            '@type': 'Place',
            name: event.venue.name,
          },
        }
      : {
          location: {
            '@type': 'VirtualLocation',
            name: 'Online Event',
          },
        }),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicEventDetailView event={event} />
    </>
  );
}

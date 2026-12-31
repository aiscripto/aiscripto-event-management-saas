import { EventPublicPageBuilderView } from '@/components/EventPublicPageBuilderView';

export default async function EventPublicPageBuilderRoute({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <EventPublicPageBuilderView eventId={eventId} />;
}

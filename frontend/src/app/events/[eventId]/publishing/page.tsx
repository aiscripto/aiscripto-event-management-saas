import { EventPublishingView } from '@/components/EventPublishingView';

export default async function EventPublishingPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <EventPublishingView eventId={eventId} />;
}

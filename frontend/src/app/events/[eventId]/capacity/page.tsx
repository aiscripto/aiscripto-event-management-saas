import { EventCapacityView } from '@/components/EventCapacityView';

export default async function EventCapacityPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <EventCapacityView eventId={eventId} />;
}

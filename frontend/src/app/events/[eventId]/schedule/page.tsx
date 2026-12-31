import { EventScheduleView } from '@/components/EventScheduleView';

export default async function EventSchedulePage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <EventScheduleView eventId={eventId} />;
}

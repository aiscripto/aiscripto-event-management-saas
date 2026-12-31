import { EventAgendaBuilderView } from '@/components/EventAgendaBuilderView';

export default async function EventAgendaPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <EventAgendaBuilderView eventId={eventId} />;
}

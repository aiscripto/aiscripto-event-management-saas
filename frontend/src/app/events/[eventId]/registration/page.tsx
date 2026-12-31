import { EventRegistrationConfigView } from '@/components/EventRegistrationConfigView';

export default async function EventRegistrationPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <EventRegistrationConfigView eventId={eventId} />;
}

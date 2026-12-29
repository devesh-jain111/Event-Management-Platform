'use client';

import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import RequireAuth from '@/components/RequireAuth';
import EventForm from '@/components/EventForm';
import { BackLink, PageHeader } from '@/components/ui';

export default function NewEventClient() {
  const router = useRouter();
  return (
    <RequireAuth roles={['organizer', 'admin']}>
      <main className="app-container max-w-4xl py-10">
        <BackLink href="/organizer">Organizer dashboard</BackLink>
        <PageHeader eyebrow="NEW EVENT" title="Create an event" subtitle="Published events appear on the Explore page immediately." />
        <EventForm
          submitLabel="Create event"
          onSubmit={async (data) => {
            const { event } = await api('/events', { method: 'POST', body: data });
            router.push(`/events/${event._id}`);
          }}
        />
      </main>
    </RequireAuth>
  );
}

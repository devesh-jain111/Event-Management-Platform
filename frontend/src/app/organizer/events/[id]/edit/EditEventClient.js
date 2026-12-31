'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import RequireAuth from '@/components/RequireAuth';
import EventForm from '@/components/EventForm';
import { BackLink, ErrorState, PageHeader, PageLoader } from '@/components/ui';

export default function EditEventClient() {
  return (
    <RequireAuth roles={['organizer', 'admin']}>
      <Edit />
    </RequireAuth>
  );
}

function Edit() {
  const { id } = useParams();
  const router = useRouter();
  const [state, setState] = useState({ loading: true, error: '', event: null });
  const load = useCallback(() => {
    api(`/events/${id}`)
      .then((d) => setState({ loading: false, error: '', event: d.event }))
      .catch((e) => setState({ loading: false, error: e.message, event: null }));
  }, [id]);
  useEffect(load, [load]);

  if (state.loading) return <PageLoader />;
  if (state.error) return <main className="app-container py-12"><ErrorState message={state.error} onRetry={load} /></main>;
  const e = state.event;
  return (
    <main className="app-container max-w-4xl py-10">
      <BackLink href="/organizer">Organizer dashboard</BackLink>
      <PageHeader eyebrow="EDIT EVENT" title={e.title} subtitle={`${e.ticketsSold} ticket(s) sold — capacity can't go below that.`} />
      <EventForm
        initial={e}
        submitLabel="Save changes"
        onSubmit={async (data) => {
          if (data.status === 'cancelled' && e.status !== 'cancelled' && !window.confirm('Cancelling will cancel every booking and request refunds for captured Razorpay payments. Continue?')) return;
          await api(`/events/${id}`, { method: 'PUT', body: data });
          router.push(`/events/${id}`);
        }}
      />
    </main>
  );
}

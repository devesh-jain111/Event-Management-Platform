'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import RequireAuth from '@/components/RequireAuth';
import { Alert, BackLink, EmptyState, ErrorState, PageHeader, PageLoader, StatCard, StatusBadge } from '@/components/ui';

export default function AttendeesClient() {
  return (
    <RequireAuth roles={['organizer', 'admin']}>
      <Attendees />
    </RequireAuth>
  );
}

function Attendees() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(() => {
    api(`/events/${id}/attendees`)
      .then((d) => setState({ loading: false, error: '', data: d }))
      .catch((e) => setState({ loading: false, error: e.message, data: null }));
  }, [id]);
  useEffect(load, [load]);

  const checkIn = async (code) => {
    try {
      const r = await api('/tickets/check-in', { method: 'POST', body: { code } });
      setMsg({ type: 'success', text: `${r.ticket.user?.name} checked in (${code}).` });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  if (state.loading) return <PageLoader />;
  if (state.error) return <main className="app-container py-12"><ErrorState message={state.error} onRetry={load} /></main>;
  const { event, bookings, tickets, stats } = state.data;
  const ticketsFor = (bid) => tickets.filter((t) => t.booking === bid);

  return (
    <main className="app-container py-10">
      <BackLink href="/organizer">Organizer dashboard</BackLink>
      <PageHeader eyebrow="ATTENDEES" title={event.title} subtitle={formatDateTime(event.startDate)} />
      <Alert type={msg.type || 'info'} className="mb-6">{msg.text}</Alert>
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Tickets sold" value={`${stats.ticketsSold}/${stats.capacity}`} />
        <StatCard label="Checked in" value={stats.checkedIn} />
        <StatCard label="Bookings" value={bookings.filter((b) => b.status === 'confirmed').length} />
      </div>
      {bookings.length === 0 ? (
        <EmptyState icon="👥" title="No bookings yet" message="Share your event to start getting attendees." />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b._id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{b.user?.name} <span className="font-normal text-muted">· {b.user?.email}</span></p>
                  <p className="text-xs text-muted">{b.quantity} ticket(s) · {formatPrice(b.totalAmount)} · booked {formatDateTime(b.createdAt)}</p>
                </div>
                <StatusBadge status={b.status} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {ticketsFor(b._id).map((t) => (
                  <div key={t._id} className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs">
                    <span className="font-mono">{t.code}</span>
                    <StatusBadge status={t.status} />
                    {t.status === 'valid' && <button className="btn btn-primary btn-sm !px-3 !py-1" onClick={() => checkIn(t.code)}>Check in</button>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

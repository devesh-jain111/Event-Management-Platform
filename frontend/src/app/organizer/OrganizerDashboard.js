'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import RequireAuth from '@/components/RequireAuth';
import { Alert, EmptyState, ErrorState, PageHeader, PageLoader, StatCard, StatusBadge } from '@/components/ui';

export default function OrganizerDashboard() {
  return (
    <RequireAuth roles={['organizer', 'admin']}>
      <Dashboard />
    </RequireAuth>
  );
}

function Dashboard() {
  const [state, setState] = useState({ loading: true, error: '', events: [] });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(() => {
    api('/events/mine')
      .then((d) => setState({ loading: false, error: '', events: d.events }))
      .catch((e) => setState({ loading: false, error: e.message, events: [] }));
  }, []);
  useEffect(load, [load]);

  const remove = async (ev) => {
    const warn = ev.ticketsSold ? ` ${ev.ticketsSold} ticket(s) will be cancelled; captured Razorpay payments will be refunded.` : '';
    if (!window.confirm(`Delete "${ev.title}"? This cannot be undone.${warn}`)) return;
    try {
      const r = await api(`/events/${ev._id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: `Event deleted${r.cancelledBookings ? `; ${r.cancelledBookings} booking(s) cancelled` : ''}.` });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  const { events } = state;
  const sold = events.reduce((s, e) => s + e.ticketsSold, 0);
  const revenue = events.reduce((s, e) => s + e.ticketsSold * e.price, 0);
  const upcoming = events.filter((e) => new Date(e.startDate) > new Date() && e.status === 'published').length;

  return (
    <main className="app-container py-12">
      <PageHeader
        eyebrow="ORGANIZER DASHBOARD"
        title="Your events"
        subtitle="Create events, track sales and check in attendees."
        actions={
          <>
            <Link href="/organizer/check-in" className="btn btn-ghost">Check-in scanner</Link>
            <Link href="/organizer/events/new" className="btn btn-primary">+ Create event</Link>
          </>
        }
      />
      <Alert type={msg.type || 'info'} className="mb-6">{msg.text}</Alert>
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Events" value={events.length} />
        <StatCard label="Upcoming & live" value={upcoming} />
        <StatCard label="Tickets sold" value={sold} />
        <StatCard label="Ticket value" value={formatPrice(revenue)} hint="Based on current ticket count and price" />
      </div>

      {state.loading ? (
        <PageLoader label="Loading your events…" />
      ) : state.error ? (
        <ErrorState message={state.error} onRetry={() => { setState((s) => ({ ...s, loading: true, error: '' })); load(); }} />
      ) : events.length === 0 ? (
        <EmptyState icon="✦" title="No events yet" message="Create your first event and start selling tickets." action={<Link href="/organizer/events/new" className="btn btn-primary">Create event</Link>} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-muted">
              <tr><th className="p-4">Event</th><th className="p-4">Date</th><th className="p-4">Status</th><th className="p-4">Sold</th><th className="p-4">Price</th><th className="p-4 text-right">Actions</th></tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e._id} className="border-b border-white/5 last:border-0">
                  <td className="p-4"><Link href={`/events/${e._id}`} className="font-bold hover:text-violet">{e.title}</Link><p className="text-xs text-muted">{e.city} · {e.category}</p></td>
                  <td className="p-4 text-muted">{formatDateTime(e.startDate)}</td>
                  <td className="p-4"><StatusBadge status={e.status} /></td>
                  <td className="p-4">
                    {e.ticketsSold}/{e.capacity}
                    <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-violet" style={{ width: `${Math.min(100, (e.ticketsSold / e.capacity) * 100)}%` }} /></div>
                  </td>
                  <td className="p-4">{formatPrice(e.price)}</td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <Link href={`/organizer/events/${e._id}/attendees`} className="btn btn-ghost btn-sm">Attendees</Link>
                      <Link href={`/organizer/events/${e._id}/edit`} className="btn btn-ghost btn-sm">Edit</Link>
                      <button onClick={() => remove(e)} className="btn btn-danger btn-sm">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

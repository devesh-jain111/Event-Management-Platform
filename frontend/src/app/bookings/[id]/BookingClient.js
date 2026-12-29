'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import RequireAuth from '@/components/RequireAuth';
import { Alert, BackLink, DemoNotice, ErrorState, PageLoader, StatusBadge } from '@/components/ui';

export default function BookingClient() {
  return (
    <RequireAuth>
      <Booking />
    </RequireAuth>
  );
}

function Booking() {
  const { id } = useParams();
  const isNew = useSearchParams().get('new') === '1';
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(() => {
    api(`/bookings/${id}`)
      .then((d) => setState({ loading: false, error: '', data: d }))
      .catch((e) => setState({ loading: false, error: e.message, data: null }));
  }, [id]);
  useEffect(load, [load]);

  const cancel = async () => {
    if (!window.confirm('Cancel this booking? Your tickets will be voided.')) return;
    try {
      const r = await api(`/bookings/${id}/cancel`, { method: 'PATCH', body: { reason: 'Cancelled by attendee' } });
      setMsg({ type: 'success', text: r.refund ? `Booking cancelled. Demo refund of ${formatPrice(r.refund.amount)} recorded.` : 'Booking cancelled.' });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  if (state.loading) return <PageLoader label="Loading booking…" />;
  if (state.error) return <main className="app-container py-12"><ErrorState message={state.error} onRetry={() => { setState((s) => ({ ...s, loading: true, error: '' })); load(); }} /></main>;
  const { booking, tickets, payment, refund } = state.data;
  const ev = booking.event;
  const upcoming = ev && new Date(ev.startDate) > new Date();

  return (
    <main className="app-container max-w-4xl py-10">
      <BackLink href="/dashboard">My dashboard</BackLink>
      {isNew && booking.status === 'confirmed' && <Alert type="success" className="mb-6">🎉 Booking confirmed! Your tickets are below. Show the QR code at the entrance.</Alert>}
      <Alert type={msg.type || 'info'} className="mb-6">{msg.text}</Alert>

      <div className="card mb-6 p-6 md:p-8">
        <div className="mb-3 flex flex-wrap gap-2"><StatusBadge status={booking.status} /><StatusBadge status={booking.paymentStatus} /></div>
        <h1 className="text-3xl font-extrabold">{ev ? <Link href={`/events/${ev._id}`}>{ev.title}</Link> : 'Deleted event'}</h1>
        {ev && <p className="mt-2 text-sm text-muted">{formatDateTime(ev.startDate)} · {ev.venue}, {ev.city}</p>}
        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-4">
          <div><dt className="text-muted">Booking ID</dt><dd className="font-mono text-xs">{booking._id}</dd></div>
          <div><dt className="text-muted">Tickets</dt><dd className="font-bold">{booking.quantity}</dd></div>
          <div><dt className="text-muted">Total</dt><dd className="font-bold">{formatPrice(booking.totalAmount)}</dd></div>
          <div><dt className="text-muted">Booked</dt><dd>{formatDateTime(booking.createdAt)}</dd></div>
        </dl>
        {payment && (
          <div className="mt-6 space-y-2">
            <DemoNotice />
            <p className="text-xs text-muted">Payment ref <span className="font-mono">{payment.reference}</span> · {payment.status}{refund && ` · refunded ${formatPrice(refund.amount)} on ${formatDateTime(refund.createdAt)}`}</p>
          </div>
        )}
        {booking.status === 'confirmed' && upcoming && (
          <button className="btn btn-danger btn-sm mt-6" onClick={cancel}>Cancel booking{payment ? ' & refund (demo)' : ''}</button>
        )}
      </div>

      <h2 className="mb-4 text-xl font-extrabold">Tickets</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {tickets.map((t, i) => (
          <Link key={t._id} href={`/tickets/${t._id}`} className="card flex items-center justify-between p-5 transition hover:border-violet/40">
            <div>
              <p className="text-xs text-muted">Ticket {i + 1} of {tickets.length}</p>
              <p className="font-mono font-bold">{t.code}</p>
            </div>
            <div className="flex items-center gap-3"><StatusBadge status={t.status} /><span>↗</span></div>
          </Link>
        ))}
      </div>
    </main>
  );
}

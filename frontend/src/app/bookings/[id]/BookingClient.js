'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import RequireAuth from '@/components/RequireAuth';
import { Alert, BackLink, ErrorState, PageLoader, StatusBadge } from '@/components/ui';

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
  const [paying, setPaying] = useState(false);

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
      setMsg({ type: 'success', text: r.refund ? `Booking cancelled. A Razorpay refund of ${formatPrice(r.refund.amount)} was submitted.` : 'Booking cancelled.' });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  const retryPayment = async () => {
    setPaying(true);
    setMsg({ type: '', text: '' });
    try {
      const result = await api(`/bookings/${id}/checkout`, { method: 'POST' });
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = resolve;
          script.onerror = () => reject(new Error('Could not load the secure Razorpay checkout.'));
          document.body.appendChild(script);
        });
      }
      const checkout = new window.Razorpay({
        key: result.checkout.keyId,
        order_id: result.payment.orderId,
        amount: Math.round(result.payment.amount * 100),
        currency: result.payment.currency,
        name: 'Eventify',
        description: `${result.booking.event?.title || 'Event tickets'} · ${result.booking.quantity} ticket(s)`,
        prefill: { name: result.booking.user?.name, email: result.booking.user?.email },
        notes: { bookingId: result.booking._id },
        theme: { color: '#7c5cff' },
        handler: async (response) => {
          try {
            const verified = await api('/payments/verify', { method: 'POST', body: response });
            setMsg(verified.verified
              ? { type: 'success', text: 'Payment verified. Your tickets are ready.' }
              : { type: 'info', text: 'Payment is processing. This page will show your tickets after Razorpay confirms capture.' });
          } catch (e) {
            setMsg({ type: 'warning', text: `${e.message} Payment status is still being checked; refresh this page shortly.` });
          } finally {
            setPaying(false);
            load();
          }
        },
        modal: { ondismiss: () => { setPaying(false); load(); } },
      });
      checkout.on('payment.failed', (response) => {
        setMsg({ type: 'error', text: response.error?.description || 'Payment failed. You can retry checkout.' });
        setPaying(false);
      });
      checkout.open();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
      setPaying(false);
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
            <p className="text-xs text-muted">Payment ref <span className="font-mono">{payment.reference}</span> · {payment.status}{refund && ` · refunded ${formatPrice(refund.amount)} on ${formatDateTime(refund.createdAt)}`}</p>
          </div>
        )}
        {booking.status === 'pending_payment' && (
          <div className="mt-6 space-y-3">
            <Alert type="info">Your seats are reserved while payment is pending. Tickets appear here only after Razorpay confirms the payment.</Alert>
            <button className="btn btn-primary" disabled={paying} onClick={retryPayment}>{paying ? 'Opening secure checkout…' : `Pay ${formatPrice(booking.totalAmount)} with Razorpay`}</button>
            <button className="btn btn-ghost ml-2" onClick={load}>Refresh payment status</button>
          </div>
        )}
        {booking.status === 'pending_payment' && upcoming && (
          <button className="btn btn-danger btn-sm mt-4" onClick={cancel}>Cancel pending booking</button>
        )}
        {booking.status === 'confirmed' && upcoming && (
          <button className="btn btn-danger btn-sm mt-6" onClick={cancel}>Cancel booking{payment ? ' & request refund' : ''}</button>
        )}
      </div>

      <h2 className="mb-4 text-xl font-extrabold">Tickets</h2>
      {tickets.length === 0 && booking.status === 'pending_payment' && <p className="card p-5 text-sm text-muted">Tickets will be generated automatically after verified payment.</p>}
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

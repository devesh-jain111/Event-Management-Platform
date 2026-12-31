'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { CATEGORY_STYLE, formatDateTime, formatPrice } from '@/lib/format';
import { Alert, BackLink, ErrorState, Field, PageLoader, StatusBadge } from '@/components/ui';

export default function EventDetailClient() {
  const { id } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: '', event: null, myBooking: null, status: 0 });

  const load = useCallback(() => {
    api(`/events/${id}`)
      .then((d) => setState({ loading: false, error: '', event: d.event, myBooking: d.myBooking }))
      .catch((e) => setState({ loading: false, error: e.message, status: e.status, event: null }));
  }, [id]);
  useEffect(load, [load, user]);

  if (state.loading) return <PageLoader label="Loading event…" />;
  if (state.error)
    return (
      <main className="app-container py-12">
        <ErrorState title={state.status === 404 ? 'Event not found' : "Couldn't load event"} message={state.error} onRetry={state.status === 404 ? undefined : () => { setState((s) => ({ ...s, loading: true, error: '' })); load(); }} />
        <div className="text-center">
          <Link href="/events" className="btn btn-ghost">
            Browse events
          </Link>
        </div>
      </main>
    );

  const { event, myBooking } = state;
  const style = CATEGORY_STYLE[event.category] || CATEGORY_STYLE.Other;
  const isPast = new Date(event.startDate) <= new Date();
  const canManage = user && (user.role === 'admin' || event.organizer?._id === user._id);

  return (
    <main className="app-container py-10">
      <BackLink href="/events">All events</BackLink>
      <div
        className={`event-art ${style.color} ${event.imageUrl ? 'event-art-image' : ''} mb-8 !h-[260px] rounded-3xl md:!h-[360px]`}
        style={event.imageUrl ? { backgroundImage: `url(${event.imageUrl})` } : undefined}
      >
        {!event.imageUrl && <span className="event-art-symbol">{style.symbol}</span>}
        <span className="event-tag">{event.category.toUpperCase()}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <section>
          <div className="mb-3 flex flex-wrap gap-2">
            {event.status !== 'published' && <StatusBadge status={event.status} />}
            {isPast && <span className="badge bg-white/10">Past event</span>}
          </div>
          <h1 className="mb-4 text-4xl font-extrabold tracking-tight md:text-5xl">{event.title}</h1>
          <div className="mb-8 grid gap-3 text-sm text-muted sm:grid-cols-2">
            <p>📅 {formatDateTime(event.startDate)} – {formatDateTime(event.endDate)}</p>
            <p>⌖ {event.venue}, {event.city}</p>
            <p>👤 Hosted by {event.organizer?.name}</p>
            <p>🎟 {event.seatsLeft} of {event.capacity} seats left</p>
          </div>
          <h2 className="mb-3 text-lg font-extrabold">About this event</h2>
          <p className="whitespace-pre-line leading-7 text-[#d6d3e6]">{event.description}</p>

          {canManage && (
            <div className="card mt-8 flex flex-wrap items-center gap-3 p-5">
              <span className="text-sm text-muted">You manage this event:</span>
              <Link className="btn btn-ghost btn-sm" href={`/organizer/events/${event._id}/edit`}>Edit</Link>
              <Link className="btn btn-ghost btn-sm" href={`/organizer/events/${event._id}/attendees`}>Attendees &amp; check-in</Link>
            </div>
          )}
        </section>

        <aside>
          <BookingPanel event={event} myBooking={myBooking} user={user} isPast={isPast} onBooked={(b) => router.push(`/bookings/${b._id}?new=1`)} />
        </aside>
      </div>
    </main>
  );
}

function BookingPanel({ event, myBooking, user, isPast, onBooked }) {
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const total = event.price * quantity;
  const maxQty = Math.min(10, event.seatsLeft);

  const openCheckout = async (booking, payment, keyId) => {
    if (!window.Razorpay) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = resolve;
        script.onerror = () => reject(new Error('Could not load the secure Razorpay checkout. Please try again.'));
        document.body.appendChild(script);
      });
    }
    const checkout = new window.Razorpay({
      key: keyId,
      order_id: payment.orderId,
      amount: Math.round(payment.amount * 100),
      currency: payment.currency,
      name: 'Eventify',
      description: `${event.title} · ${booking.quantity} ticket(s)`,
      prefill: { name: user.name, email: user.email },
      notes: { bookingId: booking._id },
      theme: { color: '#7c5cff' },
      handler: async (response) => {
        try {
          const verified = await api('/payments/verify', { method: 'POST', body: response });
          if (verified.verified) onBooked(verified.booking);
          else onBooked(booking, true);
        } catch (verifyError) {
          setError(`${verifyError.message} Your booking is still being checked. You can review its status from your dashboard.`);
          setBusy(false);
          setTimeout(() => onBooked(booking, true), 900);
        }
      },
      modal: { ondismiss: () => { setBusy(false); onBooked(booking, true); } },
    });
    checkout.on('payment.failed', (response) => {
      setError(response.error?.description || 'Payment failed. You can retry securely from the booking page.');
      setBusy(false);
    });
    checkout.open();
  };

  const book = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const idempotencyKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const res = await api('/bookings', {
        method: 'POST',
        body: { eventId: event._id, quantity: Number(quantity) },
        headers: { 'Idempotency-Key': idempotencyKey },
      });
      if (event.price === 0) return onBooked(res.booking);
      try {
        await openCheckout(res.booking, res.payment, res.checkout.keyId);
      } catch (checkoutError) {
        onBooked(res.booking, true);
        throw checkoutError;
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="card sticky top-6 p-6">
      <p className="text-xs font-bold uppercase tracking-wider text-muted">{event.price ? 'Price per ticket' : 'Entry'}</p>
      <p className="mb-5 text-3xl font-extrabold">{formatPrice(event.price)}</p>

      {myBooking ? (
        <div className="space-y-4">
          <Alert type={myBooking.status === 'confirmed' ? 'success' : 'info'}>{myBooking.status === 'confirmed' ? `You're going! You booked ${myBooking.quantity} ticket(s).` : 'Your booking is awaiting payment confirmation.'}</Alert>
          <Link href={`/bookings/${myBooking._id}`} className="btn btn-primary w-full">{myBooking.status === 'confirmed' ? 'View my tickets' : 'View payment status'}</Link>
        </div>
      ) : event.status !== 'published' ? (
        <Alert type="warning">This event is not open for booking ({event.status}).</Alert>
      ) : isPast ? (
        <Alert type="info">This event has already started.</Alert>
      ) : event.seatsLeft === 0 ? (
        <Alert type="warning">Sold out. All {event.capacity} seats have been booked.</Alert>
      ) : !user ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">Log in to book your tickets.</p>
          <Link href={`/login?next=/events/${event._id}`} className="btn btn-primary w-full">Log in to book</Link>
          <Link href={`/register?next=/events/${event._id}`} className="btn btn-ghost w-full">Create an account</Link>
        </div>
      ) : (
        <form onSubmit={book} className="space-y-4">
          <Alert>{error}</Alert>
          <Field label="Tickets">
            <select className="input" value={quantity} onChange={(e) => setQuantity(e.target.value)}>
              {Array.from({ length: maxQty }, (_, i) => (
                <option key={i + 1} value={i + 1}>{i + 1}</option>
              ))}
            </select>
          </Field>
          {event.price > 0 && (
            <div className="space-y-2 rounded-2xl border border-white/10 p-4 text-sm">
              <p className="font-semibold">Secure payment with Razorpay</p>
              <p className="text-xs leading-5 text-muted">Choose from the payment methods enabled for this merchant account, including UPI, cards, net banking and supported wallets.</p>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-white/10 pt-4 text-sm">
            <span className="text-muted">Total</span>
            <strong className="text-lg">{formatPrice(total)}</strong>
          </div>
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Opening secure checkout…' : event.price > 0 ? `Continue to pay ${formatPrice(total)}` : 'Reserve free ticket'}
          </button>
          <p className="text-center text-xs text-muted">{event.seatsLeft} seat(s) left · max 10 per booking · one booking per person</p>
        </form>
      )}
    </div>
  );
}


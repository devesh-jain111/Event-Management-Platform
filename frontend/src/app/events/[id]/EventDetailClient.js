'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { CATEGORY_STYLE, formatDateTime, formatPrice } from '@/lib/format';
import { Alert, BackLink, DemoNotice, ErrorState, Field, PageLoader, StatusBadge } from '@/components/ui';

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
  const [card, setCard] = useState({ number: '4242 4242 4242 4242', name: '', expiry: '12/30', cvc: '123' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const total = event.price * quantity;
  const maxQty = Math.min(10, event.seatsLeft);

  const book = async (e) => {
    e.preventDefault();
    setError('');
    const digits = card.number.replace(/\s/g, '');
    if (event.price > 0 && !/^\d{12,19}$/.test(digits)) return setError('Enter a 12–19 digit demo card number');
    setBusy(true);
    try {
      const res = await api('/bookings', {
        method: 'POST',
        body: { eventId: event._id, quantity: Number(quantity), ...(event.price > 0 ? { payment: { cardNumber: digits } } : {}) },
      });
      onBooked(res.booking);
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
          <Alert type="success">You&apos;re going! You booked {myBooking.quantity} ticket(s).</Alert>
          <Link href={`/bookings/${myBooking._id}`} className="btn btn-primary w-full">View my tickets</Link>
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
            <div className="space-y-3 rounded-2xl border border-white/10 p-4">
              <DemoNotice>Demo checkout: payment is simulated, no real money is charged. Cards ending in 0000 are declined.</DemoNotice>
              <Field label="Card number">
                <input className="input font-mono" inputMode="numeric" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Expiry"><input className="input" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value })} /></Field>
                <Field label="CVC"><input className="input" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value })} /></Field>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-white/10 pt-4 text-sm">
            <span className="text-muted">Total</span>
            <strong className="text-lg">{formatPrice(total)}</strong>
          </div>
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Booking…' : event.price > 0 ? `Pay ${formatPrice(total)} (demo)` : 'Reserve free ticket'}
          </button>
          <p className="text-center text-xs text-muted">{event.seatsLeft} seat(s) left · max 10 per booking · one booking per person</p>
        </form>
      )}
    </div>
  );
}

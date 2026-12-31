'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime, formatPrice } from '@/lib/format';
import RequireAuth from '@/components/RequireAuth';
import { Alert, EmptyState, ErrorState, Field, PageHeader, PageLoader, StatCard, StatusBadge } from '@/components/ui';

export default function AttendeeDashboard() {
  return (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: '', bookings: [] });
  const [tab, setTab] = useState('upcoming');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(() => {
    api('/bookings/mine')
      .then((d) => setState({ loading: false, error: '', bookings: d.bookings }))
      .catch((e) => setState({ loading: false, error: e.message, bookings: [] }));
  }, []);
  useEffect(load, [load]);

  const cancel = async (b) => {
    if (!window.confirm(`Cancel your booking for "${b.event?.title}"?${b.paymentStatus === 'paid' ? ' A Razorpay refund will be requested.' : ''}`)) return;
    try {
      const r = await api(`/bookings/${b._id}/cancel`, { method: 'PATCH', body: { reason: 'Cancelled by attendee' } });
      setMsg({ type: 'success', text: r.refund ? `Booking cancelled. A Razorpay refund of ${formatPrice(r.refund.amount)} was submitted.` : 'Booking cancelled.' });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  const now = new Date();
  const upcoming = state.bookings.filter((b) => ['confirmed', 'pending_payment'].includes(b.status) && b.event && new Date(b.event.startDate) > now);
  const past = state.bookings.filter((b) => b.status === 'confirmed' && b.event && new Date(b.event.startDate) <= now);
  const cancelled = state.bookings.filter((b) => b.status === 'cancelled');
  const lists = { upcoming, past, cancelled };
  const list = lists[tab];

  return (
    <main className="app-container py-12">
      <PageHeader
        eyebrow="ATTENDEE DASHBOARD"
        title={`Hi, ${user.name.split(' ')[0]}`}
        subtitle="Your bookings and tickets in one place."
        actions={<Link href="/events" className="btn btn-primary">Find events ↗</Link>}
      />
      <Alert type={msg.type || 'info'} className="mb-6">{msg.text}</Alert>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Upcoming" value={upcoming.length} />
        <StatCard label="Tickets held" value={upcoming.reduce((s, b) => s + b.quantity, 0)} />
        <StatCard label="Attended / past" value={past.length} />
      </div>

      <div className="mb-5 flex gap-2">
        {Object.keys(lists).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`btn btn-sm ${tab === t ? 'btn-light' : 'btn-ghost'}`}>
            {t[0].toUpperCase() + t.slice(1)} ({lists[t].length})
          </button>
        ))}
      </div>

      {state.loading ? (
        <PageLoader label="Loading your bookings…" />
      ) : state.error ? (
        <ErrorState message={state.error} onRetry={() => { setState((s) => ({ ...s, loading: true, error: '' })); load(); }} />
      ) : list.length === 0 ? (
        <EmptyState icon="🎟" title={`No ${tab} bookings`} message={tab === 'upcoming' ? 'Browse events and book your first ticket.' : undefined} action={tab === 'upcoming' && <Link href="/events" className="btn btn-primary">Explore events</Link>} />
      ) : (
        <div className="space-y-3">
          {list.map((b) => (
            <div key={b._id} className="card flex flex-col gap-4 p-5 md:flex-row md:items-center">
              <div className="flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={b.status} />
                  <StatusBadge status={b.paymentStatus} />
                </div>
                <h3 className="text-lg font-extrabold">{b.event?.title || 'Deleted event'}</h3>
                {b.event && <p className="text-sm text-muted">{formatDateTime(b.event.startDate)} · {b.event.venue}, {b.event.city}</p>}
                <p className="text-sm text-muted">{b.quantity} ticket(s) · {formatPrice(b.totalAmount)}</p>
              </div>
              <div className="flex gap-2">
                <Link href={`/bookings/${b._id}`} className="btn btn-primary btn-sm">{b.status === 'confirmed' ? 'View tickets' : b.status === 'pending_payment' ? 'Payment status' : 'Details'}</Link>
                {tab === 'upcoming' && <button onClick={() => cancel(b)} className="btn btn-danger btn-sm">Cancel</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {user.role === 'attendee' && <OrganizerRequest />}
    </main>
  );
}

function OrganizerRequest() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ organization: '', message: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const status = user.organizerRequest?.status || 'none';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.organization.trim().length < 2) return setError('Organization name is required');
    setBusy(true);
    try {
      const r = await api('/auth/organizer-request', { method: 'POST', body: form });
      setUser(r.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card mt-12 p-6 md:p-8">
      <span className="eyebrow">HOST ON EVENTIFY</span>
      <h2 className="mt-2 text-2xl font-extrabold">Want to organize events?</h2>
      {status === 'pending' ? (
        <Alert type="info" className="mt-4">Your organizer request for “{user.organizerRequest.organization}” is pending admin review.</Alert>
      ) : (
        <>
          {status === 'rejected' && <Alert type="warning" className="mt-4">Your previous request was not approved. You can submit a new one.</Alert>}
          <p className="mb-5 mt-2 text-sm text-muted">Organizer accounts are approved by an admin. Tell us about your organization.</p>
          <form onSubmit={submit} className="grid gap-4 md:grid-cols-[1fr_2fr_auto] md:items-end">
            <Field label="Organization"><input className="input" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} /></Field>
            <Field label="Message (optional)"><input className="input" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></Field>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Request access'}</button>
          </form>
          <Alert className="mt-4">{error}</Alert>
        </>
      )}
    </section>
  );
}

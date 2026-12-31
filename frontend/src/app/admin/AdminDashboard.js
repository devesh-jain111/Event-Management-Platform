'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime, formatPrice } from '@/lib/format';
import RequireAuth from '@/components/RequireAuth';
import { Alert, EmptyState, ErrorState, PageHeader, PageLoader, StatCard, StatusBadge } from '@/components/ui';

export default function AdminDashboard() {
  return (
    <RequireAuth roles={['admin']}>
      <Admin />
    </RequireAuth>
  );
}

const TABS = ['requests', 'users', 'events', 'bookings'];

function Admin() {
  const [tab, setTab] = useState('requests');
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadStats = useCallback(() => {
    api('/admin/stats').then((d) => setStats(d.stats)).catch((e) => setStatsError(e.message));
  }, []);
  useEffect(loadStats, [loadStats]);

  const notify = (type, text) => {
    setMsg({ type, text });
    loadStats();
  };

  return (
    <main className="app-container py-12">
      <PageHeader eyebrow="ADMIN" title="Platform overview" subtitle="Manage users, organizer approvals, events and bookings." />
      <Alert className="mb-4">{statsError}</Alert>
      <div className="mb-8 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Users" value={stats?.users ?? '—'} />
        <StatCard label="Organizers" value={stats?.organizers ?? '—'} />
        <StatCard label="Events" value={stats?.events ?? '—'} />
        <StatCard label="Active bookings" value={stats?.bookings ?? '—'} />
        <StatCard label="Checked in" value={stats?.checkedIn ?? '—'} />
        <StatCard label="Net sales" value={stats ? formatPrice(stats.revenue) : '—'} hint="Verified Razorpay payments" />
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`btn btn-sm ${tab === t ? 'btn-light' : 'btn-ghost'}`}>
            {t === 'requests' ? `Organizer requests${stats?.pendingRequests ? ` (${stats.pendingRequests})` : ''}` : t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      <Alert type={msg.type || 'info'} className="mb-4">{msg.text}</Alert>
      {tab === 'requests' && <Requests notify={notify} />}
      {tab === 'users' && <Users notify={notify} />}
      {tab === 'events' && <Events notify={notify} />}
      {tab === 'bookings' && <Bookings />}
    </main>
  );
}

function useList(path) {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const load = useCallback(() => {
    api(path)
      .then((d) => setState({ loading: false, error: '', data: d }))
      .catch((e) => setState({ loading: false, error: e.message, data: null }));
  }, [path]);
  useEffect(load, [load]);
  const retry = () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    load();
  };
  return { ...state, reload: load, retry };
}

function Table({ head, children }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-muted">
          <tr>{head.map((h) => <th key={h} className="p-4">{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function ListState({ s, empty, children }) {
  if (s.loading) return <PageLoader />;
  if (s.error) return <ErrorState message={s.error} onRetry={s.retry} />;
  if (empty) return <EmptyState title="Nothing here yet" />;
  return children;
}

function Requests({ notify }) {
  const s = useList('/admin/organizer-requests');
  const review = async (u, decision) => {
    try {
      await api(`/admin/organizer-requests/${u._id}`, { method: 'PATCH', body: { decision } });
      notify('success', `${u.name} was ${decision === 'approve' ? 'approved as an organizer' : 'rejected'}.`);
      s.reload();
    } catch (e) {
      notify('error', e.message);
    }
  };
  return (
    <ListState s={s} empty={s.data && s.data.users.length === 0}>
      <div className="space-y-3">
        {s.data?.users.map((u) => (
          <div key={u._id} className="card flex flex-col gap-3 p-5 md:flex-row md:items-center">
            <div className="flex-1">
              <p className="font-bold">{u.name} <span className="font-normal text-muted">· {u.email}</span></p>
              <p className="text-sm">Organization: <strong>{u.organizerRequest.organization}</strong></p>
              {u.organizerRequest.message && <p className="text-sm text-muted">“{u.organizerRequest.message}”</p>}
              <p className="text-xs text-muted">Requested {formatDateTime(u.organizerRequest.requestedAt)}</p>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-primary btn-sm" onClick={() => review(u, 'approve')}>Approve</button>
              <button className="btn btn-danger btn-sm" onClick={() => review(u, 'reject')}>Reject</button>
            </div>
          </div>
        ))}
      </div>
    </ListState>
  );
}

function Users({ notify }) {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const s = useList(`/admin/users${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  const update = async (u, body, label) => {
    try {
      await api(`/admin/users/${u._id}`, { method: 'PATCH', body });
      notify('success', `${u.name}: ${label}.`);
      s.reload();
    } catch (e) {
      notify('error', e.message);
    }
  };
  return (
    <>
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}>
        <input className="input max-w-sm" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-ghost">Search</button>
      </form>
      <ListState s={s} empty={s.data && s.data.users.length === 0}>
        <Table head={['User', 'Role', 'Status', 'Joined', 'Actions']}>
          {s.data?.users.map((u) => {
            const self = u._id === me._id;
            return (
              <tr key={u._id} className="border-b border-white/5 last:border-0">
                <td className="p-4"><p className="font-bold">{u.name}{self && ' (you)'}</p><p className="text-xs text-muted">{u.email}</p></td>
                <td className="p-4">
                  <select className="input !w-auto !py-1.5 text-xs" value={u.role} disabled={self} onChange={(e) => update(u, { role: e.target.value }, `role set to ${e.target.value}`)}>
                    <option value="attendee">attendee</option>
                    <option value="organizer">organizer</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td className="p-4"><span className={`badge ${u.isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>{u.isActive ? 'active' : 'disabled'}</span></td>
                <td className="p-4 text-muted">{formatDateTime(u.createdAt)}</td>
                <td className="p-4">
                  {!self && (
                    <button className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-ghost'}`} onClick={() => update(u, { isActive: !u.isActive }, u.isActive ? 'disabled' : 'enabled')}>
                      {u.isActive ? 'Disable' : 'Enable'}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      </ListState>
    </>
  );
}

function Events({ notify }) {
  const s = useList('/admin/events');
  const remove = async (e) => {
    if (!window.confirm(`Delete "${e.title}"? All bookings will be cancelled; captured Razorpay payments will be refunded.`)) return;
    try {
      await api(`/events/${e._id}`, { method: 'DELETE' });
      notify('success', `Deleted "${e.title}".`);
      s.reload();
    } catch (err) {
      notify('error', err.message);
    }
  };
  return (
    <ListState s={s} empty={s.data && s.data.events.length === 0}>
      <Table head={['Event', 'Organizer', 'Date', 'Status', 'Sold', 'Actions']}>
        {s.data?.events.map((e) => (
          <tr key={e._id} className="border-b border-white/5 last:border-0">
            <td className="p-4"><Link href={`/events/${e._id}`} className="font-bold hover:text-violet">{e.title}</Link><p className="text-xs text-muted">{e.city} · {formatPrice(e.price)}</p></td>
            <td className="p-4 text-muted">{e.organizer?.name}</td>
            <td className="p-4 text-muted">{formatDateTime(e.startDate)}</td>
            <td className="p-4"><StatusBadge status={e.status} /></td>
            <td className="p-4">{e.ticketsSold}/{e.capacity}</td>
            <td className="p-4"><div className="flex gap-2"><Link href={`/organizer/events/${e._id}/edit`} className="btn btn-ghost btn-sm">Edit</Link><button className="btn btn-danger btn-sm" onClick={() => remove(e)}>Delete</button></div></td>
          </tr>
        ))}
      </Table>
    </ListState>
  );
}

function Bookings() {
  const s = useList('/admin/bookings');
  return (
    <ListState s={s} empty={s.data && s.data.bookings.length === 0}>
      <Table head={['Attendee', 'Event', 'Qty', 'Total', 'Status', 'Booked']}>
        {s.data?.bookings.map((b) => (
          <tr key={b._id} className="border-b border-white/5 last:border-0">
            <td className="p-4"><p className="font-bold">{b.user?.name}</p><p className="text-xs text-muted">{b.user?.email}</p></td>
            <td className="p-4">{b.event?.title || 'Deleted event'}</td>
            <td className="p-4">{b.quantity}</td>
            <td className="p-4">{formatPrice(b.totalAmount)}</td>
            <td className="p-4"><div className="flex gap-1"><StatusBadge status={b.status} /><StatusBadge status={b.paymentStatus} /></div></td>
            <td className="p-4 text-muted"><Link href={`/bookings/${b._id}`} className="hover:text-violet">{formatDateTime(b.createdAt)}</Link></td>
          </tr>
        ))}
      </Table>
    </ListState>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import RequireAuth from '@/components/RequireAuth';
import { BackLink, ErrorState, PageLoader, StatusBadge } from '@/components/ui';

export default function TicketClient() {
  return (
    <RequireAuth>
      <Ticket />
    </RequireAuth>
  );
}

function Ticket() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true, error: '', ticket: null, qr: '' });
  const load = useCallback(() => {
    api(`/tickets/${id}`)
      .then((d) => setState({ loading: false, error: '', ticket: d.ticket, qr: d.qr }))
      .catch((e) => setState({ loading: false, error: e.message, ticket: null, qr: '' }));
  }, [id]);
  useEffect(load, [load]);

  if (state.loading) return <PageLoader label="Loading ticket…" />;
  if (state.error) return <main className="app-container py-12"><ErrorState message={state.error} onRetry={() => { setState((s) => ({ ...s, loading: true, error: '' })); load(); }} /></main>;
  const { ticket, qr } = state;
  const ev = ticket.event;

  return (
    <main className="app-container max-w-md py-10">
      <BackLink href={`/bookings/${ticket.booking}`}>Back to booking</BackLink>
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#1c1640] to-[#0f0f24] shadow-2xl">
        <div className="bg-gradient-to-br from-violet to-violet-deep p-6">
          <p className="text-xs font-bold tracking-[3px] text-white/80">EVENTIFY TICKET</p>
          <h1 className="mt-2 text-2xl font-extrabold">{ev?.title}</h1>
        </div>
        <div className="space-y-1 p-6 text-sm">
          <p>📅 {ev && formatDateTime(ev.startDate)}</p>
          <p>⌖ {ev?.venue}, {ev?.city}</p>
          <p>👤 {ticket.user?.name}</p>
        </div>
        <div className="border-t border-dashed border-white/20 p-6 text-center">
          <div className={`mx-auto w-fit rounded-2xl bg-white p-3 ${ticket.status !== 'valid' ? 'opacity-40' : ''}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt={`QR code for ticket ${ticket.code}`} width={220} height={220} />
          </div>
          <p className="mt-4 font-mono text-lg font-bold tracking-widest">{ticket.code}</p>
          <div className="mt-3"><StatusBadge status={ticket.status} /></div>
          {ticket.checkedInAt && <p className="mt-2 text-xs text-muted">Checked in {formatDateTime(ticket.checkedInAt)}</p>}
          <button className="btn btn-ghost btn-sm mt-6" onClick={() => window.print()}>Print / save ticket</button>
        </div>
      </div>
    </main>
  );
}

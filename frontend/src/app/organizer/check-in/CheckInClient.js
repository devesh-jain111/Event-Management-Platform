'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import RequireAuth from '@/components/RequireAuth';
import { Alert, BackLink, Field, PageHeader, StatusBadge } from '@/components/ui';

export default function CheckInClient() {
  return (
    <RequireAuth roles={['organizer', 'admin']}>
      <CheckIn />
    </RequireAuth>
  );
}

function CheckIn() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    const c = code.trim().toUpperCase();
    if (!c) return setMsg({ type: 'error', text: 'Enter or scan a ticket code' });
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      if (action === 'verify') {
        const r = await api(`/tickets/verify/${encodeURIComponent(c)}`);
        setResult(r);
        setMsg({ type: r.valid ? 'success' : 'warning', text: r.valid ? 'Ticket is valid and not yet used.' : `Ticket is ${r.ticket.status.replace('_', ' ')}.` });
      } else {
        const r = await api('/tickets/check-in', { method: 'POST', body: { code: c } });
        setResult({ ...r, valid: false });
        setMsg({ type: 'success', text: `✓ ${r.ticket.user?.name} checked in to ${r.event.title}.` });
        setCode('');
      }
    } catch (e) {
      setResult(null);
      setMsg({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app-container max-w-xl py-10">
      <BackLink href="/organizer">Organizer dashboard</BackLink>
      <PageHeader eyebrow="CHECK-IN" title="Verify tickets" subtitle="Type the code printed under the QR, or use a USB/phone QR scanner that types into this field." />
      <form onSubmit={(e) => { e.preventDefault(); run('checkin'); }} className="card space-y-4 p-6">
        <Field label="Ticket code">
          <input autoFocus className="input font-mono text-lg tracking-widest" placeholder="EVT-XXXXXXXXXXXX" value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
        <div className="flex gap-3">
          <button type="button" className="btn btn-ghost flex-1" disabled={busy} onClick={() => run('verify')}>Verify only</button>
          <button className="btn btn-primary flex-1" disabled={busy}>Check in</button>
        </div>
        <Alert type={msg.type || 'info'}>{msg.text}</Alert>
        {result?.ticket && (
          <div className="rounded-xl border border-white/10 p-4 text-sm">
            <p className="font-bold">{result.event?.title}</p>
            <p className="text-muted">{result.ticket.user?.name} · {result.ticket.user?.email}</p>
            <div className="mt-2 flex items-center gap-2"><span className="font-mono">{result.ticket.code}</span><StatusBadge status={result.ticket.status} /></div>
            {result.ticket.checkedInAt && <p className="mt-1 text-xs text-muted">Checked in {formatDateTime(result.ticket.checkedInAt)}</p>}
          </div>
        )}
      </form>
    </main>
  );
}

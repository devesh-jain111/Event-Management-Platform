'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, dashboardPath } from '@/context/AuthContext';
import { Alert, Field } from '@/components/ui';

export const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null);

export default function LoginClient() {
  const { login, user, loading } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace(next || dashboardPath(user.role));
  }, [loading, user, next, router]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password) return setError('Email and password are required');
    setBusy(true);
    try {
      await login(form.email.trim(), form.password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to manage your tickets and events.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert>{error}</Alert>
        <Field label="Email">
          <input type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password">
          <input type="password" autoComplete="current-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        New to Eventify? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-bold text-violet">Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function AuthShell({ title, subtitle, children }) {
  return (
    <main className="relative flex min-h-[calc(100vh-82px)] items-center justify-center overflow-hidden px-5 py-16">
      <div className="hero-glow glow-one" />
      <div className="card relative w-full max-w-md p-8">
        <span className="eyebrow">EVENTIFY</span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="mb-7 mt-2 text-sm text-muted">{subtitle}</p>
        {children}
      </div>
    </main>
  );
}

'use client';

import Link from 'next/link';

export function Spinner({ className = '' }) {
  return <div className={`spinner ${className}`} role="status" aria-label="Loading" />;
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-muted">
      <Spinner />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function Alert({ type = 'error', children, className = '' }) {
  const styles = {
    error: 'border-rose-400/30 bg-rose-500/10 text-rose-200',
    success: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200',
    info: 'border-violet/30 bg-violet/10 text-violet-100',
    warning: 'border-amber-400/30 bg-amber-500/10 text-amber-100',
  };
  if (!children) return null;
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${styles[type]} ${className}`}>
      {children}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="card mx-auto my-12 max-w-lg p-8 text-center">
      <div className="mb-3 text-4xl">⚠</div>
      <h2 className="mb-2 text-xl font-extrabold">{title}</h2>
      {message && <p className="mb-6 text-sm text-muted">{message}</p>}
      {onRetry && (
        <button className="btn btn-primary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon = '✦', title, message, action }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-violet/15 text-2xl text-violet">{icon}</div>
      <h3 className="mb-2 text-lg font-extrabold">{title}</h3>
      {message && <p className="mb-6 max-w-md text-sm text-muted">{message}</p>}
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 text-3xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

const STATUS = {
  confirmed: 'bg-emerald-500/15 text-emerald-300',
  valid: 'bg-emerald-500/15 text-emerald-300',
  published: 'bg-emerald-500/15 text-emerald-300',
  paid: 'bg-emerald-500/15 text-emerald-300',
  approved: 'bg-emerald-500/15 text-emerald-300',
  checked_in: 'bg-violet/20 text-violet',
  free: 'bg-sky-500/15 text-sky-300',
  draft: 'bg-amber-500/15 text-amber-300',
  pending: 'bg-amber-500/15 text-amber-300',
  cancelled: 'bg-rose-500/15 text-rose-300',
  refunded: 'bg-rose-500/15 text-rose-300',
  rejected: 'bg-rose-500/15 text-rose-300',
  admin: 'bg-fuchsia-500/15 text-fuchsia-300',
  organizer: 'bg-violet/20 text-violet',
  attendee: 'bg-sky-500/15 text-sky-300',
};
export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS[status] || 'bg-white/10 text-white'}`}>{String(status).replace('_', ' ')}</span>;
}

export function Field({ label, error, children, hint }) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-rose-300">{error}</span>}
    </label>
  );
}

export function BackLink({ href, children }) {
  return (
    <Link href={href} className="mb-6 inline-flex items-center gap-2 text-sm text-muted hover:text-white">
      ← {children}
    </Link>
  );
}

export function DemoNotice({ children }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
      <span className="font-extrabold">DEMO</span>
      <span>{children || 'Payments are simulated. No real money is charged or refunded.'}</span>
    </div>
  );
}

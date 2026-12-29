'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { CATEGORIES } from '@/lib/format';
import EventCard, { EventCardSkeleton } from '@/components/EventCard';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui';

export default function EventsClient() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(params.get('q') || '');
  const [city, setCity] = useState(params.get('city') || '');
  const [state, setState] = useState({ key: null, error: '', events: [], pagination: null });

  const category = params.get('category') || '';
  const sort = params.get('sort') || 'date';
  const price = params.get('price') || '';
  const page = Number(params.get('page') || 1);

  const update = useCallback(
    (changes) => {
      const next = new URLSearchParams(params.toString());
      Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      if (!('page' in changes)) next.delete('page');
      router.push(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, router, pathname]
  );

  const load = useCallback(() => {
    const key = params.toString();
    const query = { q: params.get('q'), city: params.get('city'), category, sort, page, limit: 9 };
    if (price === 'free') query.maxPrice = 0;
    if (price === 'paid') query.minPrice = 0.01;
    api('/events', { query, auth: false })
      .then((d) => setState({ key, error: '', events: d.events, pagination: d.pagination }))
      .catch((e) => setState({ key, error: e.message, events: [], pagination: null }));
  }, [params, category, sort, page, price]);

  useEffect(load, [load]);
  const loading = state.key !== params.toString();
  const retry = () => {
    setState((s) => ({ ...s, key: null }));
    load();
  };

  const onSearch = (e) => {
    e.preventDefault();
    update({ q: q.trim(), city: city.trim() });
  };
  const hasFilters = params.get('q') || params.get('city') || category || price;

  return (
    <main className="app-container py-12">
      <PageHeader eyebrow="EXPLORE" title={<>Find your next <span className="gradient-text">something.</span></>} subtitle="Search upcoming events by name, city, category or price." />

      <form onSubmit={onSearch} className="card mb-5 grid gap-3 p-4 md:grid-cols-[2fr_1fr_auto]">
        <input className="input" placeholder="Search events, venues…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
        <input className="input" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} aria-label="City" />
        <button className="btn btn-primary">Search</button>
      </form>

      <div className="mb-8 flex flex-wrap items-center gap-2">
        <button onClick={() => update({ category: '' })} className={`btn btn-sm ${!category ? 'btn-light' : 'btn-ghost'}`}>
          All
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => update({ category: c })} className={`btn btn-sm ${category === c ? 'btn-light' : 'btn-ghost'}`}>
            {c}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <select className="input !w-auto !py-2 text-xs" value={price} onChange={(e) => update({ price: e.target.value })} aria-label="Price">
            <option value="">Any price</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
          <select className="input !w-auto !py-2 text-xs" value={sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort">
            <option value="date">Soonest first</option>
            <option value="-date">Latest first</option>
            <option value="price">Price: low to high</option>
            <option value="-price">Price: high to low</option>
            <option value="newest">Newly added</option>
          </select>
        </div>
      </div>

      {!loading && state.error ? (
        <ErrorState title="Couldn't load events" message={state.error} onRetry={retry} />
      ) : loading ? (
        <div className="event-grid">
          {Array.from({ length: 6 }, (_, i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      ) : state.events.length === 0 ? (
        <EmptyState
          icon="⌕"
          title="No events found"
          message={hasFilters ? 'Try a different search or clear your filters.' : 'There are no upcoming events yet. Check back soon!'}
          action={
            hasFilters && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setQ('');
                  setCity('');
                  router.push(pathname);
                }}
              >
                Clear filters
              </button>
            )
          }
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">{state.pagination.total} event(s)</p>
          <div className="event-grid">
            {state.events.map((e) => (
              <EventCard key={e._id} event={e} />
            ))}
          </div>
          {state.pagination.pages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-3">
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                ← Prev
              </button>
              <span className="text-sm text-muted">
                Page {page} of {state.pagination.pages}
              </span>
              <button className="btn btn-ghost btn-sm" disabled={page >= state.pagination.pages} onClick={() => update({ page: String(page + 1) })}>
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import EventCard, { EventCardSkeleton } from './EventCard';

export default function FeaturedEvents() {
  const [state, setState] = useState({ loading: true, events: [], error: '' });

  useEffect(() => {
    api('/events', { query: { limit: 3, sort: 'date' }, auth: false })
      .then((d) => setState({ loading: false, events: d.events, error: '' }))
      .catch((e) => setState({ loading: false, events: [], error: e.message }));
  }, []);

  if (state.loading) {
    return (
      <div className="event-grid">
        {[0, 1, 2].map((i) => (
          <EventCardSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (state.error) {
    return <p className="rounded-xl border border-white/10 p-6 text-center text-sm text-muted">Live events are unavailable right now. {state.error}</p>;
  }
  if (!state.events.length) {
    return (
      <p className="rounded-xl border border-white/10 p-6 text-center text-sm text-muted">
        No upcoming events yet. <Link className="text-violet underline" href="/register">Be the first to host one.</Link>
      </p>
    );
  }
  return (
    <div className="event-grid">
      {state.events.map((e) => (
        <EventCard key={e._id} event={e} />
      ))}
    </div>
  );
}

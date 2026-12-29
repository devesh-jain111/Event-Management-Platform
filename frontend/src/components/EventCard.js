import Link from 'next/link';
import { CATEGORY_STYLE, formatDate, formatPrice } from '@/lib/format';

export default function EventCard({ event }) {
  const style = CATEGORY_STYLE[event.category] || CATEGORY_STYLE.Other;
  const seatsLeft = event.seatsLeft ?? Math.max(0, event.capacity - event.ticketsSold);
  const tag = seatsLeft === 0 ? 'SOLD OUT' : seatsLeft <= Math.max(5, event.capacity * 0.1) ? `${seatsLeft} LEFT` : event.price === 0 ? 'FREE' : null;
  return (
    <Link href={`/events/${event._id}`} className="block">
      <article className="event-card h-full">
        <div
          className={`event-art ${style.color} ${event.imageUrl ? 'event-art-image' : ''}`}
          style={event.imageUrl ? { backgroundImage: `url(${event.imageUrl})` } : undefined}
        >
          {tag && <span className="event-tag">{tag}</span>}
          {!event.imageUrl && <span className="event-art-symbol">{style.symbol}</span>}
          <span className="event-art-name">{event.category.toUpperCase()}</span>
        </div>
        <div className="event-info">
          <span className="event-date">{formatDate(event.startDate).toUpperCase()}</span>
          <h3>{event.title}</h3>
          <p className="event-location">
            ⌖ {event.venue}, {event.city}
          </p>
          <div className="event-footer">
            <div>
              <small>{event.price ? 'Starting from' : 'Entry'}</small>
              <strong>{formatPrice(event.price)}</strong>
            </div>
            <span aria-hidden className="grid h-[38px] w-[38px] place-items-center rounded-full bg-white/10">↗</span>
          </div>
        </div>
      </article>
    </Link>
  );
}

export function EventCardSkeleton() {
  return <div className="skeleton h-[360px]" />;
}

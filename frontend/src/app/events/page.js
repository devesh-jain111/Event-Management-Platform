import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import EventsClient from './EventsClient';

export const metadata = { title: 'Explore events | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <EventsClient />
    </Suspense>
  );
}

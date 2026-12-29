import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import EventDetailClient from './EventDetailClient';

export const metadata = { title: 'Event | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <EventDetailClient />
    </Suspense>
  );
}

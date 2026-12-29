import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import BookingClient from './BookingClient';

export const metadata = { title: 'Booking | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <BookingClient />
    </Suspense>
  );
}

import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import AttendeesClient from './AttendeesClient';

export const metadata = { title: 'Attendees | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AttendeesClient />
    </Suspense>
  );
}

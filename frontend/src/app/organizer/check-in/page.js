import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import CheckInClient from './CheckInClient';

export const metadata = { title: 'Check-in | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <CheckInClient />
    </Suspense>
  );
}

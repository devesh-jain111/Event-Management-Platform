import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import NewEventClient from './NewEventClient';

export const metadata = { title: 'Create event | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <NewEventClient />
    </Suspense>
  );
}

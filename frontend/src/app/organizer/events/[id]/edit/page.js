import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import EditEventClient from './EditEventClient';

export const metadata = { title: 'Edit event | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <EditEventClient />
    </Suspense>
  );
}

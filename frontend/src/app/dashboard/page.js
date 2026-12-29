import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import AttendeeDashboard from './AttendeeDashboard';

export const metadata = { title: 'My dashboard | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AttendeeDashboard />
    </Suspense>
  );
}

import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import OrganizerDashboard from './OrganizerDashboard';

export const metadata = { title: 'Organizer dashboard | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <OrganizerDashboard />
    </Suspense>
  );
}

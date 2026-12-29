import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import AdminDashboard from './AdminDashboard';

export const metadata = { title: 'Admin dashboard | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminDashboard />
    </Suspense>
  );
}

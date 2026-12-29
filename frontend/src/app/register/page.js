import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import RegisterClient from './RegisterClient';

export const metadata = { title: 'Sign up | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RegisterClient />
    </Suspense>
  );
}

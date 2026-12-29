import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import LoginClient from './LoginClient';

export const metadata = { title: 'Log in | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <LoginClient />
    </Suspense>
  );
}

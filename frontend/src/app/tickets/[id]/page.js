import { Suspense } from 'react';
import { PageLoader } from '@/components/ui';
import TicketClient from './TicketClient';

export const metadata = { title: 'Ticket | Eventify' };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <TicketClient />
    </Suspense>
  );
}

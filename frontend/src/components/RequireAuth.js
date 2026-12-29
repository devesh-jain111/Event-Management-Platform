'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { PageLoader, ErrorState } from './ui';

/** Client-side guard. The API enforces the same rules server-side. */
export default function RequireAuth({ roles, children }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) return <PageLoader label="Checking your session…" />;
  if (roles && !roles.includes(user.role)) {
    return <ErrorState title="Access denied" message="Your account does not have permission to view this page." />;
  }
  return children;
}

'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth, dashboardPath } from '@/context/AuthContext';

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const links = [{ href: '/events', label: 'Explore' }];
  if (pathname === '/') links.push({ href: '/#features', label: 'Why Eventify' }, { href: '/#about', label: 'About' });
  if (user) {
    links.push({ href: '/dashboard', label: 'My tickets' });
    if (user.role === 'organizer' || user.role === 'admin') links.push({ href: '/organizer', label: 'Organizer' });
    if (user.role === 'admin') links.push({ href: '/admin', label: 'Admin' });
  }
  const isActive = (href) => href !== '/' && !href.includes('#') && pathname.startsWith(href);

  return (
    <nav className="navbar">
      <Link className="brand" href="/">
        <span className="brand-icon">e</span>
        eventify<span className="brand-dot">.</span>
      </Link>

      <button
        className="mobile-menu-button btn btn-ghost btn-sm"
        aria-label="Toggle menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? '✕' : '☰'}
      </button>

      <div className={`nav-collapse flex flex-1 items-center justify-between pl-10 ${open ? 'open' : ''}`} onClick={(e) => e.target.closest('a,button') && setOpen(false)}>
        <div className="nav-links">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={isActive(l.href) ? 'text-white' : ''}>
              {l.label}
            </Link>
          ))}
        </div>

        <div className="nav-actions">
          {loading ? (
            <span className="h-9 w-32 rounded-full skeleton" />
          ) : user ? (
            <>
              <Link href={dashboardPath(user.role)} className="flex items-center gap-2 text-white">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet to-violet-deep text-xs font-extrabold">
                  {user.name?.[0]?.toUpperCase()}
                </span>
                <span className="max-w-[140px] truncate">{user.name}</span>
              </Link>
              <button
                className="login-link cursor-pointer"
                onClick={() => {
                  logout();
                  router.push('/');
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="login-link">
                Log in
              </Link>
              <Link href="/register" className="nav-button">
                Sign up ↗
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

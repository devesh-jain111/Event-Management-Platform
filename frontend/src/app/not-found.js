import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="app-container flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="eyebrow">404</span>
      <h1 className="mt-3 text-4xl font-extrabold">This page took the night off.</h1>
      <p className="mt-3 text-muted">The page you&apos;re looking for doesn&apos;t exist.</p>
      <Link href="/events" className="btn btn-primary mt-8">Explore events</Link>
    </main>
  );
}

import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="footer">
      <Link className="brand" href="/">
        <span className="brand-icon">e</span>
        eventify<span className="brand-dot">.</span>
      </Link>
      <p>Discover events. Book tickets. Create experiences.</p>
      <span>© 2026 Eventify. All rights reserved.</span>
    </footer>
  );
}

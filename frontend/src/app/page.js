import Link from "next/link";
import FeaturedEvents from "@/components/FeaturedEvents";

const features = [
  {
    icon: "✦",
    title: "Discover experiences",
    description:
      "Find events that match your interests and make every moment count.",
    href: "/events",
    label: "Discover experiences: browse all events",
  },
  {
    icon: "◈",
    title: "Simple ticket booking",
    description:
      "Book your tickets in a few clicks with a smooth checkout experience.",
    href: "/events",
    label: "Simple ticket booking: find an event and book tickets",
  },
  {
    icon: "⌁",
    title: "Everything in one place",
    description:
      "Manage registrations and access your event tickets with ease.",
    href: "/dashboard",
    label: "Everything in one place: open your dashboard",
  },
];

export default function Home() {
  return (
    <main>

      <section className="hero" id="about">
        <div className="hero-glow glow-one" />
        <div className="hero-glow glow-two" />

        <div className="hero-content">
          <div className="announcement">
            <span className="announcement-dot" />
            YOUR NEXT EXPERIENCE STARTS HERE
          </div>

          <h1>
            Life is better
            <br />
            <span>when you&apos;re</span>
            <br />
            <span className="gradient-text">there.</span>
          </h1>

          <p className="hero-description">
            Discover extraordinary events, connect with amazing people, and turn
            ordinary days into unforgettable memories.
          </p>

          <div className="hero-actions">
            <Link href="/events" className="primary-button">
              Discover events <span>↗</span>
            </Link>
            <a href="#features" className="secondary-button">
              How it works <span>→</span>
            </a>
          </div>

          <div className="hero-trust">
            <div className="avatar-stack">
              <span>J</span>
              <span>A</span>
              <span>M</span>
              <span>S</span>
            </div>
            <p>
              <strong>Made for moments.</strong>
              <br />
              Built for people like you.
            </p>
          </div>
        </div>

        <div className="hero-art">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />

          <div className="art-card art-card-main">
            <div className="art-card-top">
              <span>EVENTIFY ORIGINAL</span>
              <span className="live-dot">● LIVE</span>
            </div>
            <div className="art-symbol">✳</div>
            <div className="art-card-bottom">
              <span>MAKE IT</span>
              <strong>MEMORABLE.</strong>
            </div>
          </div>

          <div className="floating-card floating-top">
            <span className="floating-icon">✦</span>
            <div>
              <strong>Find your people</strong>
              <small>Experiences worth sharing</small>
            </div>
          </div>

          <div className="floating-card floating-bottom">
            <span className="ticket-icon">▤</span>
            <div>
              <strong>Your next ticket</strong>
              <small>Just a few clicks away</small>
            </div>
          </div>
        </div>

        <div className="hero-bottom-label">
          <span>01 / DISCOVER</span>
          <span>SCROLL TO EXPLORE ↓</span>
        </div>
      </section>

      <section className="events-section" id="explore">
        <div className="section-heading">
          <div>
            <span className="eyebrow">CURATED FOR YOU</span>
            <h2>
              Find your next <span>something.</span>
            </h2>
            <p>Good times are closer than you think.</p>
          </div>
          <Link href="/events" className="view-all">
            Explore all events ↗
          </Link>
        </div>

        <FeaturedEvents />
      </section>

      <section className="features-section" id="features">
        <div className="features-intro">
          <span className="eyebrow">THE EVENTIFY DIFFERENCE</span>
          <h2>
            Less searching.
            <br />
            <span>More experiencing.</span>
          </h2>
          <p>
            We believe the best memories begin with a simple discovery. We make
            finding and attending events easier.
          </p>
        </div>

        <div className="feature-list">
          {features.map((feature, index) => (
            <Link
              href={feature.href}
              className="feature-item"
              key={feature.title}
              aria-label={feature.label}
            >
              <span className="feature-number" aria-hidden="true">
                0{index + 1}
              </span>
              <span className="feature-icon" aria-hidden="true">
                {feature.icon}
              </span>
              <div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
              <span className="feature-arrow" aria-hidden="true">
                ↗
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="cta-section">
        <span className="eyebrow">YOUR STORY STARTS HERE</span>
        <h2>
          Don&apos;t just hear about it.
          <br />
          <span>Be there.</span>
        </h2>
        <Link href="/register" className="primary-button">
          Find your next event ↗
        </Link>
      </section>
    </main>
  );
}

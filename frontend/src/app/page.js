const events = [
  {
    category: "MUSIC",
    title: "The Midnight Festival",
    date: "JAN 18, 2027",
    location: "Mumbai, India",
    price: "₹1,499",
    color: "event-purple",
    symbol: "♫",
    tag: "TRENDING",
  },
  {
    category: "TECHNOLOGY",
    title: "Future Forward Summit",
    date: "JAN 24, 2027",
    location: "Bengaluru, India",
    price: "₹999",
    color: "event-blue",
    symbol: "✳",
    tag: "POPULAR",
  },
  {
    category: "ART & CULTURE",
    title: "Colors of Creativity",
    date: "FEB 02, 2027",
    location: "Ahmedabad, India",
    price: "₹799",
    color: "event-orange",
    symbol: "✺",
    tag: "NEW",
  },
];

const features = [
  {
    icon: "✦",
    title: "Discover experiences",
    description:
      "Find events that match your interests and make every moment count.",
  },
  {
    icon: "◈",
    title: "Simple ticket booking",
    description:
      "Book your tickets in a few clicks with a smooth checkout experience.",
  },
  {
    icon: "⌁",
    title: "Everything in one place",
    description:
      "Manage registrations and access your event tickets with ease.",
  },
];

export default function Home() {
  return (
    <main>
      <nav className="navbar">
        <a className="brand" href="#">
          <span className="brand-icon">e</span>
          eventify<span className="brand-dot">.</span>
        </a>

        <div className="nav-links">
          <a href="#explore">Explore</a>
          <a href="#features">Why Eventify</a>
          <a href="#about">About</a>
        </div>

        <div className="nav-actions">
          <a href="#explore" className="login-link">
            Log in
          </a>
          <a href="#explore" className="nav-button">
            Explore events ↗
          </a>
        </div>
      </nav>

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
            <a href="#explore" className="primary-button">
              Discover events <span>↗</span>
            </a>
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
          <a href="#explore" className="view-all">
            Explore all events ↗
          </a>
        </div>

        <div className="event-grid">
          {events.map((event) => (
            <article className="event-card" key={event.title}>
              <div className={`event-art ${event.color}`}>
                <span className="event-tag">{event.tag}</span>
                <span className="event-art-symbol">{event.symbol}</span>
                <span className="event-art-name">{event.category}</span>
              </div>

              <div className="event-info">
                <span className="event-date">{event.date}</span>
                <h3>{event.title}</h3>
                <p className="event-location">⌖ {event.location}</p>
                <div className="event-footer">
                  <div>
                    <small>Starting from</small>
                    <strong>{event.price}</strong>
                  </div>
                  <a href="#features" aria-label={`View ${event.title}`}>
                    ↗
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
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
            <div className="feature-item" key={feature.title}>
              <span className="feature-number">0{index + 1}</span>
              <span className="feature-icon">{feature.icon}</span>
              <div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
              <span className="feature-arrow">↗</span>
            </div>
          ))}
        </div>
      </section>

      <section className="cta-section">
        <span className="eyebrow">YOUR STORY STARTS HERE</span>
        <h2>
          Don't just hear about it.
          <br />
          <span>Be there.</span>
        </h2>
        <a href="#explore" className="primary-button">
          Find your next event ↗
        </a>
      </section>

      <footer className="footer">
        <a className="brand" href="#">
          <span className="brand-icon">e</span>
          eventify<span className="brand-dot">.</span>
        </a>
        <p>Discover events. Book tickets. Create experiences.</p>
        <span>© 2026 Eventify. All rights reserved.</span>
      </footer>
    </main>
  );
}

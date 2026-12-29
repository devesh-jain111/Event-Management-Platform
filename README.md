# Eventify — Event Management Platform

Full-stack event discovery and ticketing platform. Attendees find events, book tickets (free or **demo** paid), get QR-code tickets and can cancel for a demo refund. Organizers create and manage events, view attendees and check in tickets. Admins approve organizer requests and manage users, events and bookings.

| Layer | Tech |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| Backend | Node.js ≥ 18, Express 4, Mongoose 8, JWT, bcrypt, express-validator, Helmet, rate limiting |
| Database | MongoDB (local or MongoDB Atlas) |
| Tests | Node test runner + Supertest + mongodb-memory-server (API); Playwright (browser E2E) |

> **Payments are simulated.** No payment provider is connected. The checkout is clearly labelled "Demo checkout", no real card data is processed, and refunds are recorded in the database only.

## Features

- **Auth:** register / login with JWT, bcrypt-hashed passwords, roles `attendee`, `organizer`, `admin`. Public sign-up always creates an attendee (role escalation is blocked); attendees can request organizer access, which an admin approves.
- **Events:** public listing with text search, category / city / price filters, sorting and pagination; event details; organizers create, edit, unpublish (draft), cancel or delete their events.
- **Bookings:** 1–10 tickets per booking, atomic seat reservation (no overselling under concurrent load), duplicate-booking prevention (also enforced by a unique index), demo payment for paid events, cancellation with demo refund and seat release.
- **Tickets:** one ticket per seat with a unique code and QR image; organizers verify and check in each ticket exactly once.
- **Dashboards:** attendee (my bookings), organizer (events, sales, attendees, check-in), admin (stats, organizer approvals, users, events, bookings).
- Responsive UI with loading, empty and error states.

## Project structure

```
backend/     Express API (app.js, server.js, src/{config,controllers,middleware,models,routes,utils,validators}, tests/)
frontend/    Next.js app (src/app routes, src/components, src/context, src/lib)
docs/        API documentation, database design, screenshots/
testing/     TEST_REPORT.md, integration-tests/e2e.py (Playwright)
deployment/  DEPLOYMENT.md, render.yaml
```

## Local setup

Prerequisites: Node.js 18+ (tested on 24), npm, and MongoDB running locally **or** a MongoDB Atlas connection string.

```bash
# 1. Backend
cd backend
cp .env.example .env          # set MONGODB_URI and a long random JWT_SECRET
npm install
npm run seed                  # optional: demo users + 8 demo events (wipes existing data)
npm run dev                   # http://localhost:5000  (health: /api/health)

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:5000
npm install
npm run dev                   # http://localhost:3000
```

### Environment variables

| Backend (`backend/.env`) | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret for signing tokens (required, ≥ 32 random chars in production) |
| `JWT_EXPIRES_IN` | Token lifetime, default `7d` |
| `CLIENT_URL` | Comma-separated allowed frontend origins for CORS |
| `PORT`, `NODE_ENV` | Server port (default 5000) and environment |

| Frontend (`frontend/.env.local`) | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of the API, without `/api` (embedded at build time) |

## Demo accounts (created by `npm run seed`, fictional)

| Role | Email | Password |
|---|---|---|
| Admin | admin@eventify.demo | Demo@12345 |
| Organizer | organizer@eventify.demo | Demo@12345 |
| Attendee | attendee@eventify.demo | Demo@12345 |

Demo card numbers: any 16-digit number succeeds; a number ending in `0000` is declined (to show the failure path).

## Tests

```bash
cd backend && npm test                                   # 48 API tests, in-memory MongoDB
# Browser E2E (needs backend + frontend running and seeded data; pip install playwright)
python3 testing/integration-tests/e2e.py http://localhost:3000 docs/screenshots
```

Results: see [testing/TEST_REPORT.md](testing/TEST_REPORT.md).

## Documentation

- [API documentation](docs/api-documentation.md)
- [Database design](docs/database-design.md)
- [Deployment guide](deployment/DEPLOYMENT.md)
- [Screenshots](docs/screenshots)

## Known limitations

- Payments and refunds are simulated (no Stripe/Razorpay keys). Swap `bookingController` payment step for a real provider to go live.
- Tickets are checked in by typing/pasting the ticket code; there is no camera QR scanner.
- No email notifications or password reset.
- Tokens are stored in `localStorage` (simple, but readable by injected scripts; httpOnly cookies would be stronger).

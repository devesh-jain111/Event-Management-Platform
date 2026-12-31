# Eventify — Event Management Platform

Full-stack event discovery and ticketing platform. Attendees find events, book free or paid tickets through Razorpay Checkout, get QR-code tickets after verified payment, and can request refunds through Razorpay. Organizers create and manage events, view attendees and check in tickets. Admins approve organizer requests and manage users, events and bookings.

| Layer | Tech |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| Backend | Node.js ≥ 18, Express 4, Mongoose 8, JWT, bcrypt, express-validator, Helmet, rate limiting |
| Database | MongoDB (local or MongoDB Atlas) |
| Tests | Node test runner + Supertest + mongodb-memory-server (API); Playwright (browser E2E) |

Paid bookings use Razorpay Standard Checkout. The backend creates orders, verifies checkout signatures, confirms capture through a server API lookup or signed webhook, and only then confirms bookings and issues tickets. Free-event bookings remain immediate.

## Features

- **Auth:** register / login with JWT, bcrypt-hashed passwords, roles `attendee`, `organizer`, `admin`. Public sign-up always creates an attendee (role escalation is blocked); attendees can request organizer access, which an admin approves.
- **Events:** public listing with text search, category / city / price filters, sorting and pagination; event details; organizers create, edit, unpublish (draft), cancel or delete their events.
- **Bookings:** 1–10 tickets per booking, atomic seat reservation, idempotent payment order creation, verified Razorpay payment, real Razorpay refunds, expired pending holds, and free-event booking.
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
| `RAZORPAY_MODE` | `test` by default; key prefix is checked against the selected mode |
| `RAZORPAY_KEY_ID` | Razorpay key ID (server environment; only the public key ID is returned to checkout) |
| `RAZORPAY_KEY_SECRET` | Razorpay API secret (backend only) |
| `RAZORPAY_WEBHOOK_SECRET` | Secret configured for this webhook in Razorpay Dashboard |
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

The seed users and events are fictional development data. Paid checkout requires your own Razorpay **Test Mode** credentials.

## Razorpay test setup

1. In Razorpay Dashboard, switch to **Test Mode** and create API keys.
2. Set `RAZORPAY_MODE=test`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and a generated `RAZORPAY_WEBHOOK_SECRET` in the backend environment. Never put the key secret in Vercel or frontend variables.
3. Configure a Razorpay webhook URL at `https://<your-render-service>.onrender.com/api/payments/webhook`, enter the same webhook secret, and subscribe to `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, and `refund.failed`.
4. Use Razorpay's test instruments to exercise success, failure and checkout dismissal. Refund tests can be performed on captured Test Mode payments. The Razorpay checkout presents the methods enabled for your merchant account.
5. Only after merchant approval, replace all test credentials with Live Mode credentials, set `RAZORPAY_MODE=live`, configure a separate Live Mode webhook and secret, and deploy. This code has not been verified against a live merchant account.

For setup detail and deployment configuration, see [deployment/DEPLOYMENT.md](deployment/DEPLOYMENT.md).

## Tests

```bash
cd backend && npm test                                   # API tests, in-memory MongoDB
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

- Live payments are not verified until a merchant account is approved and its Live Mode credentials and webhook are configured.
- Tickets are checked in by typing/pasting the ticket code; there is no camera QR scanner.
- No email notifications or password reset.
- Tokens are stored in `localStorage` (simple, but readable by injected scripts; httpOnly cookies would be stronger).

# Eventify API

Base URL: `{API_URL}/api` (local: `http://localhost:5000/api`). JSON in/out. Authenticated routes need `Authorization: Bearer <token>`.

Responses: success → `{ "success": true, ... }`; error → `{ "success": false, "message": "...", "errors"?: [{ "field", "message" }] }`.
Status codes: 400 validation / bad id, 401 missing or invalid token, 403 wrong role or not owner, 404 not found, 409 conflict (duplicate email, duplicate booking, sold out, already checked in), 429 rate limited, 500 server error.

## Health
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | – | `{ status: "ok", database: "connected", uptime }` |

## Auth
| Method | Path | Auth | Body / notes |
|---|---|---|---|
| POST | `/auth/register` | – | `{ name, email, password (≥8 chars) }` → `{ token, user }`. Always role `attendee`. Rate limited. |
| POST | `/auth/login` | – | `{ email, password }` → `{ token, user }`. Rate limited. |
| GET | `/auth/me` | any | Current user |
| POST | `/auth/organizer-request` | attendee | `{ organization, message? }` → request set to `pending` |

## Events
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/events` | – | Published upcoming events. Query: `q`, `category`, `city`, `minPrice`, `maxPrice`, `free=true`, `sort` (`date`,`-date`,`price`,`-price`,`popular`), `page`, `limit` (≤50). Returns `{ events, pagination }` |
| GET | `/events/categories` | – | Category list |
| GET | `/events/mine` | organizer/admin | Own events (all statuses) |
| GET | `/events/:id` | optional | Event detail; drafts only visible to owner/admin. Includes `myBooking` when logged in |
| POST | `/events` | organizer/admin | `{ title, description, category, venue, city, startDate, endDate, capacity, price, imageUrl?, status? }` |
| PUT | `/events/:id` | owner/admin | Partial update. Capacity can't go below `ticketsSold`. Setting `status: "cancelled"` cancels & refunds all bookings |
| DELETE | `/events/:id` | owner/admin | Deletes event; bookings cancelled and refunded first |
| GET | `/events/:id/attendees` | owner/admin | Bookings with tickets + check-in stats |

## Bookings
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/bookings` | any | `{ eventId, quantity (1-10) }`; include an `Idempotency-Key` header. Free events return confirmed bookings and tickets. Paid events return a pending booking and server-created Razorpay order. |
| POST | `/bookings/:id/checkout` | owner | Creates a new Razorpay order after a failed attempt, or returns the current pending attempt. |
| GET | `/bookings/mine` | any | My bookings |
| GET | `/bookings/:id` | owner/admin | Booking with tickets and payment |
| PATCH | `/bookings/:id/cancel` | owner/admin | Cancels, releases seats, voids tickets, and requests a Razorpay refund for a captured payment |

## Payments
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/payments/verify` | owner | Verifies Razorpay checkout signature, fetches payment status from Razorpay, and confirms only a captured payment |
| POST | `/payments/webhook` | Razorpay signature | Validates `X-Razorpay-Signature` against the raw request body; handles payment capture/failure and refund processed/failed events idempotently |

## Tickets
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/tickets/mine` | any | My tickets |
| GET | `/tickets/:id` | owner/organizer of event/admin | Ticket + `qrCode` (PNG data URL) |
| GET | `/tickets/verify/:code` | organizer/admin | Look up a ticket without checking in |
| POST | `/tickets/check-in` | organizer (own events)/admin | `{ code }` — 409 if already checked in or cancelled |

## Admin (admin only)
| Method | Path | Description |
|---|---|---|
| GET | `/admin/stats` | Counts + verified net Razorpay revenue |
| GET | `/admin/users?q=&role=` | Users |
| PATCH | `/admin/users/:id` | `{ role?, isActive? }` (cannot change self) |
| GET | `/admin/organizer-requests` | Pending requests |
| PATCH | `/admin/organizer-requests/:id` | `{ decision: "approve" \| "reject" }` |
| GET | `/admin/events` | All events |
| GET | `/admin/bookings` | All bookings |

## Example
```bash
TOKEN=$(curl -s -X POST localhost:5000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"attendee@eventify.demo","password":"Demo@12345"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
curl -s -X POST localhost:5000/api/bookings -H "Authorization: Bearer $TOKEN" -H 'Idempotency-Key: <unique-request-id>' -H 'Content-Type: application/json' \
  -d '{"eventId":"<id>","quantity":2}'
```

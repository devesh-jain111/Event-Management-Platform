# Database design (MongoDB / Mongoose)

```
User 1─* Event (organizer)
User 1─* Booking *─1 Event
Booking 1─* Ticket        Booking 1─* Payment 1─0..1 Refund
```

## users
| Field | Type | Notes |
|---|---|---|
| name | String | required, ≤80 |
| email | String | required, **unique**, lowercase |
| password | String | bcrypt hash, `select: false` |
| role | enum `attendee`,`organizer`,`admin` | default attendee |
| organizerRequest | { status `none/pending/approved/rejected`, organization, message, requestedAt } | |
| isActive | Boolean | disabled users are rejected by auth middleware |

## events
| Field | Type | Notes |
|---|---|---|
| title, description, venue, city | String | required |
| category | enum | Music, Technology, Business, Sports, Arts, Food, Education, Health, Other |
| startDate, endDate | Date | end must be after start |
| capacity | Number 1–100000 | |
| ticketsSold | Number | updated atomically with `$inc` guarded by `ticketsSold + qty ≤ capacity` |
| price | Number ≥ 0 | INR; 0 = free |
| imageUrl | String | optional |
| status | enum `draft`,`published`,`cancelled` | |
| organizer | ObjectId → users | |

Indexes: text index on title/description/venue/city; `{category, startDate}`.

## bookings
| Field | Type | Notes |
|---|---|---|
| user, event | ObjectId | |
| quantity | 1–10 | |
| unitPrice, totalAmount | Number | price snapshot at booking time |
| status | `pending_payment` / `confirmed` / `cancelled` | Paid bookings remain pending until capture is verified. |
| paymentStatus | `free` / `pending` / `failed` / `cancelled` / `paid` / `refund_pending` / `refund_failed` / `refunded` | |
| idempotencyKey | String | Unique per user when present; avoids duplicate orders from retries. |
| expiresAt | Date | Pending paid reservations expire after 15 minutes and release their seats. |
| cancelledAt | Date | |

**Partial unique index** `{user, event}` where `status` is `pending_payment` or `confirmed` — one active booking per user per event, even under concurrent requests. Cancelled bookings don't block re-booking.

## tickets
`code` (unique, `EVT-XXXXXXXXXXXX`), booking, optional unique seatIndex within a booking, event, user, status `valid/checked_in/cancelled`, checkedInAt, checkedInBy. Check-in uses a conditional update (`status: valid → checked_in`) so a ticket is admitted once. Seat indexes prevent duplicate issuance under repeated payment callbacks.

## payments
booking, user, amount in INR, currency, provider `razorpay`, unique Razorpay order/reference, optional unique payment ID, and status `pending/authorized/succeeded/failed/refund_pending/refunded`. No card data is stored.

## refunds
payment, booking, user, amount, reason, Razorpay refund ID, and status.

## Consistency
Free booking: reserve seats atomically → confirmed booking → tickets. Paid booking: reserve seats atomically → pending booking → Razorpay order → verified capture → confirmed booking and tickets. Checkout and webhook delivery are idempotent. Abandoned pending bookings expire and release seats; late captures are refunded. Cancellation releases seats and requests an actual Razorpay refund for a captured payment.

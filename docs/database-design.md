# Database design (MongoDB / Mongoose)

```
User 1─* Event (organizer)
User 1─* Booking *─1 Event
Booking 1─* Ticket        Booking 1─0..1 Payment 1─0..1 Refund
```

## users
| Field | Type | Notes |
|---|---|---|
| name | String | required, ≤80 |
| email | String | required, **unique**, lowercase |
| password | String | bcrypt hash, `select: false` |
| role | enum `attendee`,`organizer`,`admin` | default attendee |
| organizerRequest | { status `none/pending/approved/rejected`, organization, message, requestedAt, reviewedAt } | |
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

Indexes: text index on title/description/venue/city; `{category, startDate}`; `{organizer}`; `{status, startDate}`.

## bookings
| Field | Type | Notes |
|---|---|---|
| user, event | ObjectId | |
| quantity | 1–10 | |
| unitPrice, totalAmount | Number | price snapshot at booking time |
| status | `confirmed` / `cancelled` | |
| paymentStatus | `free` / `paid` / `refunded` | |
| cancelledAt | Date | |

**Partial unique index** `{user, event}` where `status = "confirmed"` — one active booking per user per event, even under concurrent requests. Cancelled bookings don't block re-booking.

## tickets
`code` (unique, `EVT-XXXXXXXXXXXX`), booking, event, user, status `valid/checked_in/cancelled`, checkedInAt, checkedInBy. Check-in uses a conditional update (`status: valid → checked_in`) so a ticket is admitted once.

## payments (demo)
booking, user, amount, currency `INR`, provider `demo`, unique reference, cardLast4, status `succeeded/refunded`. No card numbers are stored.

## refunds (demo)
payment, booking, user, amount, reason, status `processed`.

## Consistency
Booking: reserve seats atomically → create booking → payment → tickets; on any failure the seats are released and partial records removed. Cancellation reverses all of these.

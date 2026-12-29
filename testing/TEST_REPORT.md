# Test report

Run date: 29 Dec 2026. Environment: Linux sandbox, Node 24.24.0, MongoDB 8 (in-memory for API tests; local `mongod` for E2E), Chromium headless.

## 1. Frontend build & lint
- `npx eslint src` → 0 problems
- `npx next build` → compiled successfully, 17 routes generated

## 2. Backend API tests — `cd backend && npm test`
**48 tests, 48 passed, 0 failed** (~27 s). Files in `backend/tests/`.

| Area | Tests |
|---|---|
| Auth (auth.test.js) | register returns JWT; role escalation ignored; duplicate email rejected; input validation; login + wrong password; bcrypt hashing; /me needs valid token; disabled users blocked; health reports DB connection |
| Events (events.test.js) | attendees/anonymous can't create; organizer creates; field validation; other organizers can't edit/delete, admins can; drafts hidden; invalid ids → 400; /mine; text search; category filter; city + price + sort; pagination; invalid category; regex escaping |
| Bookings (bookings.test.js) | free booking issues tickets; duplicate booking blocked; **duplicate blocked under concurrent requests**; capacity enforced; **never oversells under concurrent load**; quantity limits; no booking draft/cancelled events; paid events need demo payment; cancel refunds + releases seats + voids tickets; re-book after cancel; bookings are private; cancelling an event cancels bookings; capacity ≥ tickets sold; ticket QR; my tickets; check-in permissions; check-in exactly once; unknown code 404; attendee list stats |
| Admin (admin.test.js) | non-admins forbidden; stats + users; organizer request → approval; role change / disable but not self; all events and bookings; unknown routes JSON 404 |

## 3. Integration (manual curl against running servers)
- `GET /api/health` → `{"status":"ok","database":"connected"}`
- CORS: origin `http://localhost:3000` gets `Access-Control-Allow-Origin`; an unlisted origin gets no CORS header.
- Frontend `/` and `/events` → HTTP 200 from `next start`.

## 4. Browser E2E — `testing/integration-tests/e2e.py`
Real Next.js production build → real Express API → real MongoDB, seeded data. **17/17 steps passed.**

| # | Step | Result |
|---|---|---|
| 1 | Landing page loads live events from API | PASS |
| 2 | Events listing: search + category filter + empty state | PASS |
| 3 | Register new attendee | PASS |
| 4 | Book a free event, confirmation | PASS |
| 5 | Duplicate booking blocked in UI | PASS |
| 6 | Paid event: demo payment decline, then success | PASS |
| 7 | QR ticket page renders | PASS |
| 8 | Attendee dashboard; cancel paid booking with demo refund | PASS |
| 9 | Attendee requests organizer access | PASS |
| 10 | Attendee blocked from admin page | PASS |
| 11 | Organizer creates and edits an event | PASS |
| 12 | Organizer checks in ticket; second check-in rejected | PASS |
| 13 | Organizer views attendee list | PASS |
| 14 | Organizer deletes event | PASS |
| 15 | Admin approves organizer request, views users | PASS |
| 16 | Promoted user sees organizer dashboard | PASS |
| 17 | Responsive mobile navigation | PASS |

Screenshots from this run: `docs/screenshots/01…19`.

## Bugs found and fixed during testing
- Jest + mongodb-memory-server failed with a BSON cross-realm handshake error → switched to Node's built-in test runner.
- React lint errors (setState synchronously in effects) in 9 places → refactored data loading.
- `express-rate-limit` deprecated default import → named import.

## Known issues
- The browser logs React hydration warning #418 (text mismatch) on some pages. Pages render and work correctly; most likely cause is locale/time-zone date formatting differing between server prerender and browser. Not yet fixed.
- Not tested: production deployment (not deployed), real payment provider (none connected), camera QR scanning (not implemented).

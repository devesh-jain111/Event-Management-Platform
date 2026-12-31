# Test report

The backend suite includes mocked Razorpay API tests for pending orders, rejection of a forged checkout signature, capture verification before ticket issuance, duplicate and concurrent retries, failed-payment webhooks, refund requests and processed-refund webhooks, late capture after cancellation, and expiry of abandoned reservations.

The backend suite passed: 52 tests, 0 failures (`cd backend && npm test`). The Next.js production build passed with `npx next build --webpack`. The default Turbopack build could not start a worker in this environment, so webpack was used for build verification. The Playwright suite was not run; completing payment end-to-end requires Razorpay Test Mode credentials and should be performed manually with Razorpay's test instruments.


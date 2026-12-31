# Deployment guide

Target: **MongoDB Atlas** (database) → **Render** (API) → **Vercel** (frontend). All three have free tiers. You need your own accounts; nothing is deployed yet.

## 1. MongoDB Atlas
1. Create a free M0 cluster at https://cloud.mongodb.com.
2. Database Access → add a user with a strong password (read/write).
3. Network Access → add `0.0.0.0/0` (Render free instances don't have fixed IPs).
4. Connect → Drivers → copy the string and add the database name:
   `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/eventify?retryWrites=true&w=majority`

## 2. Backend on Render
1. https://dashboard.render.com → New → Web Service → connect the GitHub repo, branch to deploy.
2. Root directory `backend`, build `npm ci`, start `npm start`, health check path `/api/health`.
   (Or New → Blueprint and point it at `deployment/render.yaml`.)
3. Environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=<Atlas string>`
   - `JWT_SECRET=<output of node -e "console.log(require('crypto').randomBytes(48).toString('hex'))">`
   - `CLIENT_URL=<your Vercel URL, set after step 3, e.g. https://eventify.vercel.app>` (comma-separate multiple)
   - `RAZORPAY_MODE=test`
   - `RAZORPAY_KEY_ID=<Razorpay Test Mode key ID>`
   - `RAZORPAY_KEY_SECRET=<Razorpay Test Mode key secret>`
   - `RAZORPAY_WEBHOOK_SECRET=<secret configured for the Razorpay webhook>`
4. Deploy, then open `https://<service>.onrender.com/api/health` → expect `"database":"connected"`.
5. Optional sample events: set `SEED_DEMO_EVENTS=true` and deploy. This adds eight clearly labeled fictional test events without clearing existing users, events, or bookings. It is blocked unless `RAZORPAY_MODE=test`. Set it to `false` after the events appear. Do not run `npm run seed` on a database that contains data; that command resets collections.

## 3. Frontend on Vercel
1. https://vercel.com/new → import the repo, root directory `frontend` (Next.js detected).
2. Environment variable `NEXT_PUBLIC_API_URL=https://<service>.onrender.com` (no trailing slash, no `/api`).
3. Deploy. Then go back to Render and set `CLIENT_URL` to the Vercel URL and redeploy the API so CORS allows it.

## 4. Verify
- Health URL returns ok; the home page shows events; log in with a demo account; book a free event; open the ticket QR; log in as organizer and check in the code.
- Run E2E against production: `python3 testing/integration-tests/e2e.py https://<your-app>.vercel.app /tmp/shots` (creates test data).

## Razorpay Test Mode and webhook
1. In Razorpay Dashboard, switch to Test Mode and generate API keys. Store the key ID, key secret, and webhook secret as Render environment variables. `RAZORPAY_MODE=test` rejects keys that do not start with `rzp_test_`.
2. Add this webhook URL in Razorpay Test Mode: `https://<service>.onrender.com/api/payments/webhook`.
3. Set the webhook secret to the exact value in Render's `RAZORPAY_WEBHOOK_SECRET` and subscribe to `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, and `refund.failed`.
4. Use Razorpay Test Mode payment instruments to exercise successful, failed, and dismissed checkout flows. Confirm that a booking stays pending until capture, tickets appear only after server verification, and captured payment cancellation creates a Razorpay refund.

## Live Mode after merchant approval
After Razorpay approves the merchant account, replace the Test Mode values with Live Mode values and set `RAZORPAY_MODE=live` (`rzp_live_` key IDs are required). Create a separate Live Mode webhook with the same events and its own webhook secret. Keep all secrets in Render only. Redeploy the API and verify a small live payment and refund before announcing live payment availability. Live functionality has not been verified by this change.

Notes: Render free instances sleep after inactivity; the first request may take ~30–60 s. Changing `NEXT_PUBLIC_API_URL` requires a Vercel redeploy.

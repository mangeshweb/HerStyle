# HerStyle
Node 18+.  `npm run install:all` -> `npm run dev:api` (port 4000) -> `npm run dev:web` (port 5173)
Demo logins: meera@herstyle.in/meera123 (customer), seller@herstyle.in/seller123, admin@herstyle.in/admin123

## Images
No SVG artwork is used any more. Put your photos in `client/public` (e.g. `client/public/images/`), see
`client/public/images/PUT_YOUR_IMAGES_HERE.txt` for the naming keywords. The API scans that folder and assigns images
to products, category tiles, the Instagram strip and homepage banners. No restart is needed after adding files.

## Razorpay
1. Create test keys at dashboard.razorpay.com (Test mode).
2. `cp server/.env.example server/.env` and fill RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET (and RAZORPAY_WEBHOOK_SECRET). Restart the API.
3. Webhook: point Razorpay to https://<your-domain>/api/v1/webhooks/razorpay and enable payment.captured.
Flow: /payments/create builds a Razorpay order from the server-side cart total, checkout opens in the browser,
/payments/verify checks the HMAC signature, then the order is created (the webhook is a safety net, idempotent).
Without keys the app runs in demo-payment mode (no real checkout). Test cards/UPI: razorpay.com/docs/payments/payments/test-card-upi-details

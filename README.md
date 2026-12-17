# HerStyle
Node 18+.  npm run install:all  ->  npm run dev:api (port 4000)  ->  npm run dev:web (port 5173)
Demo logins: meera@herstyle.in/meera123 (customer), seller@herstyle.in/seller123, admin@herstyle.in/admin123

## Razorpay
1. Create test keys at dashboard.razorpay.com (Test mode).
2. Start the API with: RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=xxx npm run dev:api
3. Webhook: point Razorpay to https://<your-domain>/api/v1/webhooks/razorpay and enable payment.captured.
Without keys the app runs in demo-payment mode (no real checkout). Test cards/UPI: razorpay.com/docs/payments/payments/test-card-upi-details

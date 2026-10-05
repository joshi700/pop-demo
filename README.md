# POP demo: Payment Optimisation Platform

Merchant console for Lumen Fitness, a subscription merchant. A recurring $100 MIT declines (51 Insufficient
funds). The merchant adds the cardholder to a POP watch list. POP watches network signals and, when the
predicted approval passes the merchant's threshold, sends a webhook. The merchant presses **Try it now** to retry
the MIT, which is approved.

The watch list, signals and webhook format are **illustrative**; they don't describe the production POP service.

## Pages

- `/`: guided demo (billing run → watch list → signals → webhook → MIT retry → recovered), with a blind-retry comparison
- `/webhooks`: live log of the real webhook endpoint, with a curl to send your own events
- `/how-it-works`: talk track and sequence
- `/settings`: Mock / Live Gateway mode, plus the token and agreement ID for the live MIT

## Endpoints

- `POST /api/webhooks/pop`: real webhook receiver (optional HMAC check via `POP_WEBHOOK_SECRET`, header `X-POP-Signature`)
- `GET /api/webhooks/pop`: received events (in memory)
- `POST /api/pop/simulate`: acts as POP: builds a signed event and delivers it to the webhook over HTTP
- `POST /api/retry`: MIT retry. Mock, or a real `PUT …/order/{id}/transaction/{id}` with `apiOperation: PAY`,
  `agreement`, `sourceOfFunds.token` and `transaction.source: MERCHANT` on the Gateway (`GATEWAY_*` env vars)

## Run

```bash
npm install
npm run dev
```

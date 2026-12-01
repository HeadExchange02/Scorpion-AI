# bKash payments (Phase 3)

Customers buy an agent on its page with **Buy with bKash**. Access is granted only after the API confirms the payment
with bKash itself. Admin locks always win over payments.

## How it works

1. The customer (signed in) clicks **Buy with bKash** on `/agents/<slug>`.
2. `POST /api/payments/bkash/checkout` creates a `pending` Order and a bKash payment (Tokenized Checkout, `mode 0011`,
   `intent sale`, amount from the agent's BDT price, invoice `SA<orderId>`), and returns bKash's payment page.
3. The customer pays on bKash. bKash sends the browser to `/api/payments/bkash/callback?paymentID=…&status=…`.
4. The API ignores the `status` in the URL except to skip cancelled/failed payments. For `success` it calls bKash
   **execute** (and **query** if execute fails) and marks the order paid only if bKash says `Completed` **and** the amount
   and invoice match the order. Double callbacks are safe (the order moves from `pending` to `paid` once).
5. Paid order → the customer's Entitlement is created or renewed: `month` = 30 days, `year` = 365 days, `one_time` =
   no expiry. Renewing adds the days on top of the time the customer still has.
6. The browser lands on `/portal/payment?result=paid|cancelled|failed|pending`.

**Locks:** a customer whose access is `locked` or `revoked` cannot start a payment. If admin locks access while a
payment is in progress, the order is still recorded as paid but access is **not** unlocked; the order note says so.

**Customer closed the tab after paying?** The order stays `pending`. In the admin app, open **Orders** and press
**Re-check with bKash** to confirm it and grant access.

## What can be bought online

An agent is buyable when it is `published`, `available`, has a price above 0 **in BDT**, and billing is `month`, `year` or
`one_time`. Other agents keep the "Request this agent" form. If the bKash credentials are not set, the buy button is hidden.

## Setup

Set these on the **API** only (never in the Frontend, never committed):

| Variable | Sandbox | Live |
| --- | --- | --- |
| `BKASH_BASE_URL` | `https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout` (default) | `https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized/checkout` |
| `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD` | sandbox credentials from the bKash developer portal | your merchant credentials from bKash |
| `BKASH_CALLBACK_URL` | optional; default `FRONTEND_URL/api/payments/bkash/callback` | same |

Sandbox test wallets and OTP/PIN are listed on the bKash developer portal (Tokenized Checkout → sandbox).

## Testing checklist before going live

1. Sandbox: buy an agent, pay with a sandbox wallet → `/portal/payment?result=paid`, agent shows Active in My agents, order shows Paid with a bKash transaction id in admin.
2. Sandbox: cancel on the bKash page → result cancelled, no access.
3. Sandbox: pay, close the tab before returning → order Pending in admin → **Re-check with bKash** → Paid.
4. Lock a customer in admin, then try to buy → refused.
5. Switch to live credentials and `BKASH_BASE_URL`, make one small real payment, and refund it from the bKash merchant panel.

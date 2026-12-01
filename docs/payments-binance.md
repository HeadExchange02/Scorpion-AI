# Binance Pay payments

Customers can pay for an agent with **Pay with Binance Pay**, next to **Buy with bKash** on `/agents/<slug>`.
It follows the same rules as bKash: access is granted only after the API confirms the payment with Binance
itself, the amount, currency and invoice must match, and admin locks always win over payments.

## How it works

1. The customer (signed in) clicks **Pay with Binance Pay** on `/agents/<slug>`.
2. `POST /api/payments/binance/checkout` creates a `pending` Order (method `binance_pay`, amount in USDT from the
   agent's **Binance Pay price**) and a Binance Pay order (`POST /binancepay/openapi/v3/order`, `merchantTradeNo`
   `SA<orderId>`), and returns Binance's checkout page.
3. The customer pays in Binance. Two things can then tell the API to look at the order:
   - Binance's **webhook** to `/api/payments/binance/webhook`. Its RSA signature must verify against Binance's
     public certificate (fetched from Binance's certificate API, cached 12 hours). A bad signature gets `401`.
   - The customer's browser coming back to `/api/payments/binance/return/<orderId>` (or `/cancel/<orderId>`).
4. In both cases the API ignores what the webhook or URL says and **queries the order from Binance**
   (`POST /binancepay/openapi/v2/order/query`). The order is marked paid only if Binance says `PAID` **and** the amount,
   currency (`USDT`) and `merchantTradeNo` match exactly. A wrong amount or currency marks the order failed with a note,
   and no access is given. Repeated webhooks are safe (the order moves from `pending` to `paid` once).
5. Paid order → Entitlement created or renewed, same as bKash: `month` = 30 days, `year` = 365 days, `one_time` = no expiry.
6. The browser lands on `/portal/payment?result=paid|cancelled|failed|pending&via=binance`.

**Locks:** a customer whose access is `locked` or `revoked` cannot start a payment. If admin locks access while a
payment is in progress, the order is still recorded as paid but access is **not** unlocked; the order note says so.

**Cancel:** pressing cancel on Binance shows "Payment cancelled", but the order stays `pending` until Binance itself
closes it (its webhook or an admin re-check then marks it `cancelled`). This way a late payment is never lost.

**Webhook didn't arrive?** Admin → **Orders** → **Re-check with Binance Pay** asks Binance and settles the order. If
the API can't reach Binance while handling a webhook it answers `500`, so Binance sends it again later.

## What can be bought with Binance Pay

An agent is buyable with Binance Pay when it is `published`, `available`, billing is `month`, `year` or `one_time`,
and its **Binance Pay price (USDT)** in the admin agent form is above 0. The BDT price is still used for bKash; an
agent can have one or both. If the Binance Pay keys or base URL are not set, the button is hidden.

## Setup

Set these on the **API** only (never in the Frontend, never committed):

| Variable | Testing | Live |
| --- | --- | --- |
| `BINANCE_PAY_BASE_URL` | the test URL Binance gives your merchant account (see note) | `https://bpay.binanceapi.com` |
| `BINANCE_PAY_API_KEY` | API key from the Binance Merchant portal | live API key |
| `BINANCE_PAY_SECRET_KEY` | secret key from the Binance Merchant portal | live secret key |
| `BINANCE_PAY_WEBHOOK_URL` | optional; default `API_URL/api/payments/binance/webhook` | same, must be public **https** |
| `BINANCE_PAY_TIMEOUT_MS` | optional; default `30000` | same |

`BINANCE_PAY_BASE_URL` has **no default**, so the code can never talk to the live API by accident. Leave it empty and
Binance Pay stays switched off.

**Note on sandbox:** Binance does not publish a public sandbox URL in its Binance Pay docs (checked December 2026).
Ask Binance merchant support if they can give your account a test environment. If not, test on live with the
smallest amount (for example a test agent priced at 0.10 USDT) and refund it.

Also: in the Merchant portal, allow your server's IP for the API key if Binance asks for an IP allow-list, and set
the same webhook URL there.

After pulling this change, run `npm run migrate` once (lets orders use `binance_pay` and USDT amounts, and adds the
agent `priceUsdt` field to the database validators).

## Testing checklist before going live

1. Set the three variables, restart the API, and check `GET /api/payments/config` shows `binancePay: true`.
2. In admin, give a test agent a Binance Pay price (for example 0.10 USDT). The agent page shows **Pay with Binance Pay**.
3. Buy it and pay → `/portal/payment?result=paid`, agent shows Active in My agents, admin Orders shows Paid with a
   Binance transaction id as the reference.
4. Check the API log: the webhook arrived and was accepted (no "bad signature" warning). If you see that warning,
   the certificate check is failing: check the webhook URL and keys before going further.
5. Start a payment and press cancel on Binance → "Payment cancelled", no access. Later the order shows Cancelled
   (after Binance closes it, or after **Re-check with Binance Pay**).
6. Pay, then close the tab before returning → order turns Paid by itself from the webhook. If it stays Pending, press
   **Re-check with Binance Pay**.
7. Lock a customer in admin, then try to buy → refused.
8. Refund the test payment from the Binance Merchant portal. (Refunds do not remove access by themselves: lock or
   revoke the customer's access in admin if needed.)

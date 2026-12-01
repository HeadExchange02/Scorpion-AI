# Manual Binance payment (pay to your Binance UID)

Customers can pay for an agent by sending **USDT** to your Binance account. There is no Binance merchant API here:
you check each payment in your Binance app and approve it in admin. Nothing is unlocked until you approve.

## Switch it on

1. Admin → **Site settings** → **Binance payments (manual)**:
   - **Binance UID**: the UID from your Binance profile (digits only). Leave empty to switch Binance payment off.
   - **Binance name shown to customers** (optional): the name customers see in Binance when they pay, so they know it is you.
   - **Binance QR image URL** (optional): an https link to your Binance Pay QR picture.
2. Admin → **Agents** → open the agent → **Binance price (USDT)**, for example `25.00`. `0` means the agent is not
   sold with Binance. Billing must be per month, per year or one-time, and the agent must be Published and Available.
3. Save. The agent page shows **Pay with Binance (USDT)** within a few seconds (at most 5 minutes).

The UID is stored in the database, not in the code.

## What the customer does

1. Signs in, opens `/agents/<slug>` and clicks **Pay with Binance (USDT)**.
2. Sends the exact USDT amount to the UID shown (copy buttons for the amount and the UID).
3. Copies the **Order ID** from the payment details in Binance, pastes it and clicks **I have paid**.
4. The order appears in **Account & orders** as "Waiting for confirmation".

Rules the API checks: the customer must be signed in on the website; the agent must have a USDT price; one Binance
order ID can be used once; a customer can have only one waiting Binance payment per agent; locked or revoked access
cannot pay; an agent owned for life cannot be bought again.

## What you do

Admin → **Orders** shows a yellow banner and a **Needs review** tab when payments are waiting (the dashboard shows it too).

1. In Binance, open Pay → History and find the order ID the customer gave.
2. Check the amount is right and it is USDT.
3. **Approve**: the order becomes paid and the agent unlocks for 30 days (month), 365 days (year) or for life
   (one-time). Unused days carry over on renewals. Admin locks always win: a locked customer stays locked.
4. **Reject** (with a reason) if you cannot find the payment or the amount is wrong. The customer gets no access and
   sees the order as failed.

Every approve and reject is written to the audit log.

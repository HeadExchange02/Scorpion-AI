"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, CheckCircle2, Coins, Copy, Loader2, Send } from "lucide-react";
import { cx } from "@/components/ui";
import { postJson } from "@/lib/client-api";
import { formatUsdt } from "@/lib/format";

/**
 * Manual Binance payment: the customer sends USDT to our Binance UID, then gives us
 * the Binance order ID. The order stays pending until admin confirms it in Binance.
 */
export function BinancePay({ slug, priceUsdt, binance, variant = "secondary", returnTo }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState("");

  async function copy(value, key) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      /* clipboard blocked: the value is still visible to copy by hand */
    }
  }

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    const res = await postJson("/api/payments/binance-uid/orders", { agentSlug: slug, binanceOrderId: orderId.trim() });
    if (res.status === 401) {
      router.push(`/login?next=${encodeURIComponent(returnTo ?? window.location.pathname)}`);
      return;
    }
    setPending(false);
    if (!res.ok) {
      setError(res.fields?.binanceOrderId?.[0] ?? res.message ?? "We could not save this payment. Please try again.");
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div role="status" className="rounded-xl border border-[rgba(52,211,153,0.35)] bg-[rgba(16,185,129,0.1)] p-4 text-[0.85rem] leading-relaxed text-[#bbf7d0]">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 size={16} aria-hidden /> Payment sent for review
        </p>
        <p className="mt-1.5 text-[#a7f3d0]">We check your Binance payment and unlock the agent, usually within a few hours. You can follow it in Account &amp; orders.</p>
        <Link href="/portal/account" className="mt-2 inline-block font-semibold text-white underline">
          View my orders
        </Link>
      </div>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={cx("btn w-full", `btn-${variant}`)}>
        <BinanceMark /> Pay with Binance (USDT)
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-[rgba(240,185,11,0.3)] bg-[rgba(240,185,11,0.05)] p-4">
      <p className="flex items-center gap-2 text-[0.85rem] font-semibold text-white">
        <BinanceMark /> Pay with Binance
      </p>

      <ol className="mt-3 space-y-3 text-[0.82rem] leading-relaxed text-[#b6c2d4]">
        <li className="flex gap-2.5">
          <Step n={1} />
          <div className="min-w-0 flex-1">
            In the Binance app, open <span className="text-white">Pay → Send</span> and send exactly
            <button type="button" onClick={() => copy((priceUsdt / 100).toFixed(2), "amount")} className="ml-1 inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[0.8rem] text-white hover:border-white/25">
              {formatUsdt(priceUsdt)} {copied === "amount" ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
              <span className="sr-only">{copied === "amount" ? "Copied" : "Copy amount"}</span>
            </button>
          </div>
        </li>
        <li className="flex gap-2.5">
          <Step n={2} />
          <div className="min-w-0 flex-1">
            to this Binance UID{binance.name ? <> ({binance.name})</> : null}:
            <div className="mt-1.5 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-[rgba(5,8,18,0.7)] px-3 py-2 font-mono text-[0.95rem] tracking-wider text-white">{binance.uid}</code>
              <button type="button" onClick={() => copy(binance.uid, "uid")} className="btn btn-secondary shrink-0 !px-3 !py-2 text-[0.78rem]">
                {copied === "uid" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                {copied === "uid" ? "Copied" : "Copy"}
              </button>
            </div>
            {binance.qrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={binance.qrUrl} alt="Binance Pay QR code" width={160} height={160} className="mt-3 h-40 w-40 rounded-lg bg-white object-contain p-1.5" />
            ) : null}
          </div>
        </li>
        <li className="flex gap-2.5">
          <Step n={3} />
          <div className="min-w-0 flex-1">Copy the <span className="text-white">Order ID</span> from the payment details in Binance and paste it below.</div>
        </li>
      </ol>

      <form onSubmit={submit} className="mt-4">
        <label htmlFor={`binance-order-${slug}`} className="label">
          Binance order ID
        </label>
        <input
          id={`binance-order-${slug}`}
          className="field font-mono"
          value={orderId}
          onChange={(event) => setOrderId(event.target.value)}
          placeholder="e.g. 3125484019870215"
          autoComplete="off"
          inputMode="text"
          required
          minLength={6}
          maxLength={64}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `binance-error-${slug}` : undefined}
        />
        {error ? (
          <p id={`binance-error-${slug}`} role="alert" className="mt-2 text-[0.78rem] text-[#fca5a5]">
            {error}
          </p>
        ) : null}
        <div className="mt-3 flex gap-2">
          <button type="submit" disabled={pending || orderId.trim().length < 6} className="btn btn-primary flex-1">
            {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Send size={15} aria-hidden />}
            {pending ? "Sending…" : "I have paid"}
          </button>
          <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">
            Cancel
          </button>
        </div>
      </form>
      <p className="mt-3 text-[0.72rem] leading-relaxed text-[#7d8ca3]">We check every payment in Binance before unlocking. Send USDT only; other coins or a different amount delay your access.</p>
    </div>
  );
}

function Step({ n }) {
  return <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[rgba(240,185,11,0.4)] bg-[rgba(240,185,11,0.12)] text-[0.65rem] font-semibold text-[#f8d33a]">{n}</span>;
}

function BinanceMark() {
  return <Coins size={16} className="text-[#f0b90b]" aria-hidden />;
}

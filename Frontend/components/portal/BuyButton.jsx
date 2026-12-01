"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Coins, Loader2, Wallet } from "lucide-react";
import { cx } from "@/components/ui";
import { postJson } from "@/lib/client-api";

const METHODS = {
  bkash: { path: "/api/payments/bkash/checkout", label: "Buy with bKash", opening: "Opening bKash…", Icon: Wallet },
  binance: { path: "/api/payments/binance/checkout", label: "Pay with Binance Pay", opening: "Opening Binance Pay…", Icon: Coins },
};

/**
 * Starts an online payment (bKash or Binance Pay). The API creates the order and
 * returns the gateway's page; access is granted only after the API confirms the
 * payment with the gateway itself.
 */
export function BuyButton({ slug, method = "bkash", label, variant = "primary", className, returnTo }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const config = METHODS[method] ?? METHODS.bkash;
  const { Icon } = config;

  async function buy() {
    setPending(true);
    setError("");
    const res = await postJson(config.path, { agentSlug: slug });
    if (res.status === 401) {
      router.push(`/login?next=${encodeURIComponent(returnTo ?? window.location.pathname)}`);
      return;
    }
    const target = res.data?.bkashURL ?? res.data?.checkoutUrl;
    if (!res.ok || !target) {
      setPending(false);
      setError(res.message || "The payment could not be started. Please try again.");
      return;
    }
    window.location.assign(target);
  }

  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <button type="button" onClick={buy} disabled={pending} className={cx("btn", `btn-${variant}`)}>
        {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Icon size={16} aria-hidden />}
        {pending ? config.opening : (label ?? config.label)}
      </button>
      {error ? (
        <p role="alert" className="text-[0.78rem] text-[#fca5a5]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

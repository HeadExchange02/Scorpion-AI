"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Wallet } from "lucide-react";
import { cx } from "@/components/ui";
import { postJson } from "@/lib/client-api";

/**
 * Starts a bKash payment. The API creates the order and returns bKash's page;
 * access is granted only after the API confirms the payment with bKash.
 */
export function BuyButton({ slug, label = "Buy with bKash", variant = "primary", className, returnTo }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function buy() {
    setPending(true);
    setError("");
    const res = await postJson("/api/payments/bkash/checkout", { agentSlug: slug });
    if (res.status === 401) {
      router.push(`/login?next=${encodeURIComponent(returnTo ?? window.location.pathname)}`);
      return;
    }
    if (!res.ok || !res.data?.bkashURL) {
      setPending(false);
      setError(res.message || "The payment could not be started. Please try again.");
      return;
    }
    window.location.assign(res.data.bkashURL);
  }

  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <button type="button" onClick={buy} disabled={pending} className={cx("btn", `btn-${variant}`)}>
        {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Wallet size={16} aria-hidden />}
        {pending ? "Opening bKash…" : label}
      </button>
      {error ? (
        <p role="alert" className="text-[0.78rem] text-[#fca5a5]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

import Link from "next/link";
import { ArrowRight, Bot, CalendarClock, Lock } from "lucide-react";
import { Badge, ButtonLink } from "@/components/ui";
import { BuyButton } from "@/components/portal/BuyButton";
import { Notice } from "@/components/portal/Notice";
import { STATE } from "@/components/portal/states";
import { getPaymentsConfig } from "@/lib/content";
import { formatDate, t } from "@/lib/format";
import { getMyAgents } from "@/lib/portal";

export const metadata = { title: "My agents" };

function daysLeft(expiresAt) {
  if (!expiresAt) return null;
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86_400_000);
}

export default async function MyAgentsPage() {
  const [{ data, status }, payments] = await Promise.all([getMyAgents(), getPaymentsConfig()]);
  const items = data ?? [];

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">My agents</h1>
          <p className="mt-2 text-[0.92rem] text-[#9aa8bd]">The agents you have bought. Open one to run it.</p>
        </div>
        <ButtonLink href="/agents" variant="secondary">
          Browse agents
        </ButtonLink>
      </div>

      {status !== 200 ? <Notice tone="error" className="mt-6">Your agents could not be loaded right now. Please refresh in a minute.</Notice> : null}

      {status === 200 && items.length === 0 ? (
        <div className="card mt-8 flex flex-col items-start gap-3 p-6">
          <Bot size={22} className="text-[#a48cff]" aria-hidden />
          <h2 className="text-lg font-semibold text-white">No agents yet</h2>
          <p className="text-[0.9rem] text-[#9aa8bd]">When you buy an agent it appears here, ready to run.</p>
          <ButtonLink href="/agents">See available agents</ButtonLink>
        </div>
      ) : null}

      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const state = STATE[item.state] ?? { label: item.state, tone: "muted" };
          const left = daysLeft(item.expiresAt);
          const canRun = item.state === "active" && item.agent.runnable;
          const renewDue = item.state === "expired" || (item.state === "active" && left !== null && left <= 7);
          const canRenew = renewDue && payments.bkash && item.agent.price?.amount > 0 && (item.agent.price?.currency ?? "BDT") === "BDT";
          const canRenewBinance = renewDue && payments.binancePay && item.agent.priceUsdt > 0;
          return (
            <li key={item.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold text-white">{item.agent.name}</h2>
                  <p className="mt-1 line-clamp-2 text-[0.86rem] text-[#9aa8bd]">{t(item.agent.tagline)}</p>
                </div>
                <Badge tone={state.tone}>{state.label}</Badge>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[0.8rem] text-[#93a1b5]">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock size={13} aria-hidden />
                  {item.expiresAt ? `${item.state === "expired" ? "Expired" : "Expires"} ${formatDate(item.expiresAt)}` : "No expiry date"}
                </span>
                {item.state === "active" && left !== null ? <span>{left <= 0 ? "Ends today" : `${left} day${left === 1 ? "" : "s"} left`}</span> : null}
              </div>

              {item.state === "locked" ? (
                <Notice tone="warning" className="mt-4">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Lock size={13} aria-hidden /> Access locked.
                  </span>{" "}
                  {item.lockedReason ? `Reason: ${item.lockedReason}. ` : ""}Please{" "}
                  <Link href="/contact" className="underline">
                    contact support
                  </Link>
                  .
                </Notice>
              ) : null}
              {item.state === "expired" ? <Notice tone="warning" className="mt-4">Your access has ended. Renew to keep using this agent.</Notice> : null}
              {item.state === "scheduled" ? <Notice className="mt-4">Your access starts on {formatDate(item.startsAt)}.</Notice> : null}
              {item.state === "active" && !item.agent.runnable ? <Notice className="mt-4">This agent is paused for maintenance. Please try again later.</Notice> : null}

              <div className="mt-auto flex flex-wrap gap-2 pt-5">
                {canRun ? (
                  <Link href={`/portal/agents/${item.agent.slug}`} className="btn btn-primary">
                    Open agent <ArrowRight size={15} aria-hidden />
                  </Link>
                ) : null}
                {canRenew ? <BuyButton slug={item.agent.slug} method="bkash" label="Renew with bKash" variant={canRun ? "secondary" : "primary"} /> : null}
                {canRenewBinance ? <BuyButton slug={item.agent.slug} method="binance" label="Renew with Binance Pay" variant={canRun || canRenew ? "secondary" : "primary"} /> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

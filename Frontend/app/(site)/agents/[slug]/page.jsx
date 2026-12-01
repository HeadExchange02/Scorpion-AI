import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ShieldCheck, Sparkles } from "lucide-react";
import { ArrowLink, AvailabilityBadge, Badge, ButtonLink, Container, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { AgentCard, accentFor } from "@/components/site/cards";
import { CtaBand } from "@/components/site/CtaBand";
import { BuyButton } from "@/components/portal/BuyButton";
import { getAgent, getAgents, getPaymentsConfig, getSettings } from "@/lib/content";
import { formatMoney, t, tl } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const agent = await getAgent(slug);
  if (!agent) return { title: "Agent not found" };
  return {
    title: t(agent.seo?.title) || agent.name,
    description: t(agent.seo?.description) || t(agent.tagline),
    alternates: { canonical: `/agents/${agent.slug}` },
    openGraph: { title: `${agent.name} · Scorpion AI`, description: t(agent.tagline) },
  };
}

const DEPLOY_STEPS = [
  "We map your current workflow and tools, then choose one job.",
  "Agent boundaries, approval steps and escalation are agreed in writing.",
  "Staging tests run on your real examples; you review the logs.",
  "Launch with approval gates, then monitoring and regular reviews.",
];
const BILLING = { month: "/ month", year: "/ year", one_time: "one-time", custom: "" };

export default async function AgentDetailPage({ params }) {
  const { slug } = await params;
  const [agent, agents, settings, payments] = await Promise.all([getAgent(slug), getAgents(), getSettings(), getPaymentsConfig()]);
  if (!agent) notFound();

  const available = agent.availability === "available";
  const related = agents.filter((item) => item.id !== agent.id).slice(0, 3);
  const useCases = tl(agent.useCases);
  // Same rules as the API (it checks again): available, standard billing, and a price for the method
  // (BDT price for bKash, USDT price for Binance Pay).
  const standard = available && ["month", "year", "one_time"].includes(agent.billing);
  const bkashBuyable = payments.bkash && standard && agent.price?.amount > 0 && (agent.price?.currency ?? "BDT") === "BDT";
  const binanceBuyable = payments.binancePay && standard && agent.priceUsdt > 0;
  const buyable = bkashBuyable || binanceBuyable;
  const usdtPrice = { amount: agent.priceUsdt ?? 0, currency: "USDT" };

  return (
    <>
      <PageIntro
        eyebrow="AI agent"
        title={agent.name}
        intro={t(agent.tagline)}
        meta={
          <>
            <AvailabilityBadge available={available} />
            {agent.price?.amount > 0 ? (
              <Badge tone="violet">
                From {formatMoney(agent.price)} {BILLING[agent.billing] ?? ""}
              </Badge>
            ) : null}
            {agent.category && agent.category !== "general" ? <Badge tone="muted">{agent.category}</Badge> : null}
          </>
        }
      >
        <Link href="/agents" className="inline-flex items-center gap-1.5 text-[0.82rem] text-[#9aa8bd] hover:text-white">
          <ArrowLeft size={14} aria-hidden /> All agents
        </Link>
      </PageIntro>

      <Section>
        <div className="grid gap-10 lg:grid-cols-[1.35fr_0.65fr]">
          <div>
            {!available ? (
              <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[rgba(251,191,36,0.32)] bg-[rgba(251,191,36,0.08)] p-4 text-[0.86rem] text-[#fde68a]">
                <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden />
                <p>This agent is in development. We are not selling it as a live product. Submitting a request records your interest for early access.</p>
              </div>
            ) : null}

            <h2 className="text-xl font-semibold text-white">What this agent does</h2>
            <p className="mt-3 whitespace-pre-line text-[0.96rem] leading-relaxed text-[#a3b0c4]">{t(agent.description)}</p>

            {tl(agent.capabilities).length > 0 ? (
              <>
                <h3 className="mt-8 text-lg font-semibold text-white">Capabilities</h3>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {tl(agent.capabilities).map((capability) => (
                    <li key={capability} className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-[0.87rem] text-[#b6c2d4]">
                      <Check size={15} className="mt-0.5 shrink-0 text-[#6ee7b7]" aria-hidden />
                      {capability}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            {useCases.length > 0 ? (
              <>
                <h3 className="mt-8 text-lg font-semibold text-white">Use cases</h3>
                <ul className="mt-4 space-y-2">
                  {useCases.map((item) => (
                    <li key={item} className="text-[0.88rem] text-[#a9b6c9]">
                      • {item}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            <h3 className="mt-8 text-lg font-semibold text-white">How we would deploy it</h3>
            <div className="mt-4 space-y-3">
              {DEPLOY_STEPS.map((step) => (
                <div key={step} className="flex items-start gap-3 rounded-xl border border-white/[0.07] p-3.5">
                  <Sparkles size={15} className="mt-0.5 shrink-0 text-[#a48cff]" aria-hidden />
                  <p className="text-[0.87rem] leading-relaxed text-[#a9b6c9]">{step}</p>
                </div>
              ))}
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            {buyable ? (
              <div className="card p-5">
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#7d8ca3]">Buy this agent</p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {bkashBuyable ? formatMoney(agent.price) : formatMoney(usdtPrice)} <span className="text-[0.85rem] font-medium text-[#9aa8bd]">{BILLING[agent.billing] ?? ""}</span>
                </p>
                {bkashBuyable && binanceBuyable ? <p className="mt-1 text-[0.82rem] text-[#9aa8bd]">or {formatMoney(usdtPrice)} with Binance Pay</p> : null}
                <p className="mt-2 text-[0.85rem] leading-relaxed text-[#9aa8bd]">{agent.billing === "one_time" ? "Pay once and keep access." : `Access for ${agent.billing === "year" ? "1 year" : "30 days"}. Renew any time; unused days carry over.`}</p>
                {bkashBuyable ? <BuyButton slug={agent.slug} method="bkash" className="mt-4" returnTo={`/agents/${agent.slug}`} /> : null}
                {binanceBuyable ? <BuyButton slug={agent.slug} method="binance" variant={bkashBuyable ? "secondary" : "primary"} className={bkashBuyable ? "mt-2" : "mt-4"} returnTo={`/agents/${agent.slug}`} /> : null}
                <p className="mt-3 text-[0.72rem] leading-relaxed text-[#6f7d92]">You pay on {bkashBuyable && binanceBuyable ? "bKash's or Binance Pay's" : bkashBuyable ? "bKash's" : "Binance Pay's"} secure page. The agent unlocks in your account as soon as the payment is confirmed.</p>
                <Link href="/portal" className="mt-3 inline-block text-[0.8rem] text-[#c2b4ff] hover:text-white">
                  Already bought it? Open My agents
                </Link>
              </div>
            ) : null}
            <div className="card p-5">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#7d8ca3]">{buyable ? "Need something custom?" : "Request this agent"}</p>
              <p className="mt-2 text-[0.87rem] leading-relaxed text-[#9aa8bd]">{available ? "Tell us the job to be done — we reply within one business day." : "Join the early-access list and we will contact you when it is ready."}</p>
              <ButtonLink href={`/contact?agent=${agent.slug}`} variant={buyable ? "secondary" : "primary"} className="mt-4 w-full">
                {available ? (buyable ? "Talk to us" : "Request this agent") : "Request early access"}
              </ButtonLink>
              {!buyable ? <p className="mt-3 text-[0.72rem] leading-relaxed text-[#6f7d92]">Access is granted to your account after purchase is confirmed.</p> : null}
            </div>
            {related.length > 0 ? (
              <div className="card p-5">
                <p className="text-[0.8rem] font-semibold text-white">Other agents</p>
                <ul className="mt-3 space-y-2">
                  {related.map((item) => (
                    <li key={item.id}>
                      <ArrowLink href={`/agents/${item.slug}`}>{item.name}</ArrowLink>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      </Section>

      {agents.length > 1 ? (
        <Section className="bg-[rgba(7,11,26,0.5)]">
          <SectionHeading title="The rest of the team" body="Together these agents form one system, not a pile of disconnected chatbots." />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {agents.slice(0, 8).map((item, index) => (
              <AgentCard key={item.id} agent={item} accent={accentFor(index)} />
            ))}
          </div>
        </Section>
      ) : null}

      <Container className="pb-4" />
      <CtaBand settings={settings} />
    </>
  );
}

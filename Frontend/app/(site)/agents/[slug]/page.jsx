import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ShieldCheck, Sparkles } from "lucide-react";
import { ArrowLink, AvailabilityBadge, Badge, ButtonLink, Container, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { AgentCard, accentFor } from "@/components/site/cards";
import { CtaBand } from "@/components/site/CtaBand";
import { BinancePay } from "@/components/portal/BinancePay";
import { BuyButton } from "@/components/portal/BuyButton";
import { AUTH_ENABLED } from "@/lib/features";
import { getAgent, getAgents, getPaymentsConfig, getSettings } from "@/lib/content";
import { formatMoney, formatUsdt, t, tl } from "@/lib/format";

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
  // Same rule as the API (it checks again): available, priced in BDT, standard billing.
  const standardBilling = AUTH_ENABLED && available && ["month", "year", "one_time"].includes(agent.billing);
  const bkashBuyable = payments.bkash && standardBilling && agent.price?.amount > 0 && (agent.price?.currency ?? "BDT") === "BDT";
  const binanceBuyable = payments.binanceUid?.enabled && standardBilling && agent.priceUsdt > 0;
  const buyable = bkashBuyable || binanceBuyable;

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
            {!(agent.price?.amount > 0) && agent.priceUsdt > 0 ? (
              <Badge tone="violet">
                {formatUsdt(agent.priceUsdt)} {BILLING[agent.billing] ?? ""}
              </Badge>
            ) : null}
            {agent.category && agent.category !== "general" ? <Badge tone="muted">{agent.category}</Badge> : null}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-4">
          {buyable ? (
            <a href="#buy" className="btn btn-primary lg:hidden">
              Buy this agent
            </a>
          ) : null}
          <Link href="/hire" className="inline-flex items-center gap-1.5 text-[0.82rem] text-[#a9b0a7] hover:text-white">
            <ArrowLeft size={14} aria-hidden /> All agents
          </Link>
        </div>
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
            <p className="mt-3 whitespace-pre-line text-[0.96rem] leading-relaxed text-[#b1b7b0]">{t(agent.description)}</p>

            {tl(agent.capabilities).length > 0 ? (
              <>
                <h3 className="mt-8 text-lg font-semibold text-white">Capabilities</h3>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {tl(agent.capabilities).map((capability) => (
                    <li key={capability} className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-[0.87rem] text-[#c3c8c2]">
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
                    <li key={item} className="text-[0.88rem] text-[#b7bcb6]">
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
                  <Sparkles size={15} className="mt-0.5 shrink-0 text-[#8ffb74]" aria-hidden />
                  <p className="text-[0.87rem] leading-relaxed text-[#b7bcb6]">{step}</p>
                </div>
              ))}
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            {buyable ? (
              <div id="buy" className="card scroll-mt-28 p-5">
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#8c968a]">Buy this agent</p>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  {bkashBuyable ? <span className="text-2xl font-semibold text-white">{formatMoney(agent.price)}</span> : null}
                  {bkashBuyable && binanceBuyable ? <span className="text-[0.8rem] text-[#7c877a]">or</span> : null}
                  {binanceBuyable ? <span className={bkashBuyable ? "text-lg font-semibold text-[#e8eae8]" : "text-2xl font-semibold text-white"}>{formatUsdt(agent.priceUsdt)}</span> : null}
                  <span className="text-[0.85rem] font-medium text-[#a9b0a7]">{BILLING[agent.billing] ?? ""}</span>
                </div>
                <p className="mt-2 text-[0.85rem] leading-relaxed text-[#a9b0a7]">{agent.billing === "one_time" ? "Pay once and keep access." : `Access for ${agent.billing === "year" ? "1 year" : "30 days"}. Renew any time; unused days carry over.`}</p>
                <div className="mt-4 space-y-2.5">
                  {bkashBuyable ? <BuyButton slug={agent.slug} returnTo={`/agents/${agent.slug}`} className="[&>button]:w-full" /> : null}
                  {binanceBuyable ? <BinancePay slug={agent.slug} priceUsdt={agent.priceUsdt} binance={payments.binanceUid} variant={bkashBuyable ? "secondary" : "primary"} returnTo={`/agents/${agent.slug}`} /> : null}
                </div>
                <p className="mt-3 text-[0.72rem] leading-relaxed text-[#7c877a]">
                  {bkashBuyable ? "bKash: you pay on bKash's secure page and the agent unlocks as soon as bKash confirms. " : ""}
                  {binanceBuyable ? "Binance: the agent unlocks after we confirm your payment." : ""}
                </p>
                <Link href="/portal" className="mt-3 inline-block text-[0.8rem] text-[#8ffb74] hover:text-white">
                  Already bought it? Open My agents
                </Link>
              </div>
            ) : null}
            <div className="card p-5">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#8c968a]">{buyable ? "Need something custom?" : "Hire this agent"}</p>
              <p className="mt-2 text-[0.87rem] leading-relaxed text-[#a9b0a7]">{available ? "Tell us the job to be done — we reply within one business day." : "Join the early-access list and we will contact you when it is ready."}</p>
              <ButtonLink href={`/hire?agent=${agent.slug}#request`} variant={buyable ? "secondary" : "primary"} className="mt-4 w-full">
                {available ? (buyable ? "Talk to us" : "Hire this agent") : "Reserve this agent"}
              </ButtonLink>
              {!buyable && AUTH_ENABLED ? <p className="mt-3 text-[0.72rem] leading-relaxed text-[#7c877a]">Access is granted to your account after purchase is confirmed.</p> : null}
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
        <Section className="bg-[rgba(10,11,10,0.5)]">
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

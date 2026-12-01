/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Bot, Check, Database, GitBranch, Headphones, MonitorSmartphone, PenLine, Plus, Sparkles, Target, TrendingUp, Workflow } from "lucide-react";
import { ArrowLink, AvailabilityBadge, Badge, ButtonLink, WorkKindBadge } from "@/components/ui";
import { formatMoney, initials, t, tl } from "@/lib/format";

const SERVICE_ICONS = {
  bot: Bot,
  workflow: Workflow,
  target: Target,
  "trending-up": TrendingUp,
  headset: Headphones,
  "monitor-smartphone": MonitorSmartphone,
  "pen-line": PenLine,
  "git-branch": GitBranch,
  database: Database,
  sparkles: Sparkles,
};

const ACCENTS = ["#7c5cff", "#38bdf8", "#34d399", "#f472b6", "#fbbf24", "#a78bfa", "#22d3ee", "#fb7185"];
export const accentFor = (index) => ACCENTS[index % ACCENTS.length];

export function ServiceCard({ service }) {
  const Icon = SERVICE_ICONS[service.icon] ?? Sparkles;
  return (
    <article className="card card-hover flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[rgba(164,140,255,0.28)] bg-[rgba(124,92,255,0.12)] text-[#c2b4ff]">
          <Icon size={18} aria-hidden />
        </span>
        <Badge tone="muted">{service.startingPrice?.amount > 0 ? formatMoney(service.startingPrice) : "Scoped"}</Badge>
      </div>
      <h3 className="mt-4 text-[1.05rem] font-semibold leading-snug text-[#f1f5f9]">{t(service.title)}</h3>
      <p className="mt-2 flex-1 text-[0.88rem] leading-relaxed text-[#94a3b8]">{t(service.summary)}</p>
      <div className="mt-4 border-t border-white/5 pt-4">
        <ArrowLink href={`/services/${service.slug}`}>Service details</ArrowLink>
      </div>
    </article>
  );
}

export function AgentCard({ agent, accent = "#7c5cff" }) {
  const available = agent.availability === "available";
  return (
    <article className="card card-hover flex h-full flex-col overflow-hidden">
      <div aria-hidden className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border text-[0.7rem] font-bold" style={{ borderColor: `${accent}55`, background: `${accent}18`, color: accent }} aria-hidden>
            {initials(agent.name)}
          </span>
          <AvailabilityBadge available={available} />
        </div>
        <h3 className="mt-4 text-[1.02rem] font-semibold text-[#f1f5f9]">{agent.name}</h3>
        <p className="mt-1.5 flex-1 text-[0.87rem] leading-relaxed text-[#94a3b8]">{t(agent.tagline)}</p>
        <ul className="mt-3 space-y-1.5">
          {tl(agent.capabilities)
            .slice(0, 2)
            .map((capability) => (
              <li key={capability} className="flex items-start gap-1.5 text-[0.8rem] text-[#a9b6c9]">
                <Check size={13} className="mt-0.5 shrink-0 text-[#7dd3fc]" aria-hidden />
                {capability}
              </li>
            ))}
        </ul>
        <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3.5">
          <Link href={`/agents/${agent.slug}`} className="text-[0.8rem] font-medium text-[#9aa8bd] hover:text-white">
            Details
          </Link>
          <ButtonLink href={`/contact?agent=${agent.slug}`} variant={available ? "primary" : "secondary"} className="!px-3 !py-1.5 !text-[0.76rem]">
            {available ? "Request this agent" : "Join early access"}
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}

const INTERVAL_LABEL = { month: "/ month", year: "/ year", one_time: "one-time", custom: "starting" };

export function PricingCard({ plan }) {
  const features = tl(plan.features);
  return (
    <article className={`card flex h-full flex-col p-6 ${plan.highlighted ? "border-[rgba(164,140,255,0.5)] shadow-[0_30px_70px_-40px_rgba(124,92,255,0.85)]" : ""}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-[#f4f7fc]">{t(plan.name)}</h3>
        {plan.highlighted ? <Badge tone="violet">Most scoped</Badge> : null}
      </div>
      <p className="mt-1.5 text-[0.85rem] text-[#94a3b8]">{t(plan.description)}</p>
      <div className="mt-5 flex items-end gap-2">
        <span className="text-3xl font-semibold tracking-tight text-white">{plan.price?.amount > 0 ? formatMoney(plan.price) : "Custom"}</span>
        <span className="pb-1 text-[0.78rem] text-[#7d8ca3]">{INTERVAL_LABEL[plan.interval] ?? "starting"}</span>
      </div>
      <ul className="mt-5 flex-1 space-y-2.5">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-[0.85rem] text-[#b6c2d4]">
            <Check size={14} className="mt-0.5 shrink-0 text-[#a48cff]" aria-hidden />
            {feature}
          </li>
        ))}
      </ul>
      <ButtonLink href={plan.ctaHref || "/contact"} variant={plan.highlighted ? "primary" : "secondary"} className="mt-6 w-full">
        {t(plan.ctaLabel) || "Start a conversation"}
      </ButtonLink>
    </article>
  );
}

export function PortfolioCard({ item }) {
  return (
    <article className="card card-hover group flex h-full flex-col overflow-hidden">
      <Link href={`/portfolio/${item.slug}`} className="block">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0a1020]">
          {/* The branded panel sits underneath, so a missing or slow image never leaves an empty box. */}
          <PortfolioPlaceholder item={item} />
          {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-[1.03]" /> : null}
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#05070f] via-transparent to-transparent" />
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <WorkKindBadge kind={item.kind} />
          {(item.tags ?? []).slice(0, 1).map((tag) => (
            <span key={tag} className="text-[0.72rem] text-[#6f7d92]">
              {tag}
            </span>
          ))}
        </div>
        <h3 className="mt-3 text-[1rem] font-semibold leading-snug text-[#f1f5f9]">{t(item.title)}</h3>
        <p className="mt-2 flex-1 text-[0.86rem] leading-relaxed text-[#94a3b8]">{t(item.summary)}</p>
        <div className="mt-4 border-t border-white/5 pt-3.5">
          <ArrowLink href={`/portfolio/${item.slug}`}>View project</ArrowLink>
        </div>
      </div>
    </article>
  );
}

export function FaqAccordion({ items }) {
  if (!items?.length) return null;
  return (
    <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.09] bg-[rgba(9,13,28,0.6)]">
      {items.map((faq) => (
        <details key={faq._id} className="group px-5 py-4 open:bg-white/[0.02]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[0.92rem] font-medium text-[#e6ebf4] marker:hidden [&::-webkit-details-marker]:hidden">
            {t(faq.question)}
            <Plus size={17} aria-hidden className="shrink-0 text-[#a48cff] transition-transform duration-200 group-open:rotate-45" />
          </summary>
          <p className="mt-3 max-w-3xl text-[0.88rem] leading-relaxed text-[#94a3b8]">{t(faq.answer)}</p>
        </details>
      ))}
    </div>
  );
}

/** Shown when a portfolio item has no image yet: a branded panel instead of an empty box. */
function PortfolioPlaceholder({ item }) {
  const Icon = item.kind === "client" ? Target : item.kind === "internal" ? Database : Workflow;
  return (
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(124,92,255,0.28),transparent_60%),radial-gradient(circle_at_85%_90%,rgba(64,92,255,0.18),transparent_55%)]">
      <div aria-hidden className="circuit-grid absolute inset-0 opacity-80" />
      <div className="relative flex h-full flex-col items-center justify-center gap-3">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[rgba(164,140,255,0.35)] bg-[rgba(124,92,255,0.16)] text-[#c9bcff] shadow-[0_10px_30px_-12px_rgba(124,92,255,0.8)] transition-transform duration-500 group-hover:scale-110">
          <Icon size={22} aria-hidden />
        </span>
        <span className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-[#8b9ab1]">{initials(t(item.title)) || "SA"}</span>
      </div>
    </div>
  );
}

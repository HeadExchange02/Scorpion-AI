/* eslint-disable @next/next/no-img-element */
import { Activity, ArrowRight, CalendarClock, Inbox, Layers, MessageSquare, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import { ArrowLink, Badge, ButtonLink, Container, Section, SectionHeading } from "@/components/ui";
import { Hero } from "@/components/site/Hero";
import { AgentCard, FaqAccordion, PortfolioCard, PricingCard, ServiceCard, accentFor } from "@/components/site/cards";
import { getAgents, getCaseStudies, getFaqs, getPortfolioItems, getPricingPlans, getServices, getTestimonials } from "@/lib/content";
import { t } from "@/lib/format";

const heading = (section) => ({ eyebrow: t(section.eyebrow), title: t(section.heading), body: t(section.body) });
const items = (section) => (Array.isArray(section.items) ? section.items.filter((item) => item && typeof item === "object") : []);

/** Renders one homepage section from the CMS. Unknown types render nothing. */
export async function SectionRenderer({ section, settings }) {
  switch (section.type) {
    case "hero":
      return <Hero section={section} />;

    case "problems": {
      const icons = [Inbox, MessageSquare, Layers, Activity];
      return (
        <Section>
          <SectionHeading {...heading(section)} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {items(section).map((item, index) => {
              const Icon = icons[index % icons.length];
              return (
                <article key={`${t(item.title)}-${index}`} className="card card-hover p-5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8ffb74]">
                    <Icon size={16} aria-hidden />
                  </span>
                  <h3 className="mt-3.5 text-[0.98rem] font-semibold text-[#f3f4f2]">{t(item.title)}</h3>
                  <p className="mt-2 text-[0.86rem] leading-relaxed text-[#a3aaa2]">{t(item.body)}</p>
                </article>
              );
            })}
          </div>
        </Section>
      );
    }

    case "services": {
      const services = await getServices();
      if (services.length === 0) return null;
      return (
        <Section id="services">
          <SectionHeading {...heading(section)} action={<ArrowLink href="/services">All services</ArrowLink>} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.slice(0, 6).map((service) => (
              <ServiceCard key={service._id} service={service} />
            ))}
          </div>
        </Section>
      );
    }

    case "agents": {
      const agents = await getAgents();
      if (agents.length === 0) return null;
      const note = t(section.note);
      return (
        <Section id="agents" className="bg-[rgba(10,11,10,0.55)]">
          <SectionHeading {...heading(section)} action={<ArrowLink href="/agents">See the full team</ArrowLink>} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {agents.slice(0, 8).map((agent, index) => (
              <AgentCard key={agent.id} agent={agent} accent={accentFor(index)} />
            ))}
          </div>
          {note ? (
            <p className="mt-5 flex items-start gap-2 text-[0.78rem] leading-relaxed text-[#8c968a]">
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#6ee7b7]" aria-hidden />
              {note}
            </p>
          ) : null}
        </Section>
      );
    }

    case "workflow": {
      const steps = items(section);
      return (
        <Section id="how-it-works">
          <SectionHeading {...heading(section)} />
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <article key={`${t(step.title)}-${index}`} className="relative rounded-2xl border border-white/[0.09] bg-[rgba(11,12,11,0.6)] p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(77,253,33,0.16)] text-[0.8rem] font-semibold text-[#8ffb74]">{index + 1}</span>
                  {index < steps.length - 1 ? <ArrowRight size={15} className="text-[#4d534c]" aria-hidden /> : null}
                </div>
                <h3 className="mt-3.5 text-[0.95rem] font-semibold text-[#f3f4f2]">{t(step.title)}</h3>
                <p className="mt-2 text-[0.84rem] leading-relaxed text-[#a1a99f]">{t(step.body)}</p>
              </article>
            ))}
          </div>
          <div className="mt-6">
            <ArrowLink href="/how-it-works">See the full process</ArrowLink>
          </div>
        </Section>
      );
    }

    case "work":
    case "portfolio": {
      const work = await getPortfolioItems();
      if (work.length === 0) return null;
      return (
        <Section id="work" className="bg-[rgba(10,11,10,0.55)]">
          <SectionHeading {...heading(section)} action={<ArrowLink href="/portfolio">All work</ArrowLink>} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {work.slice(0, 3).map((item) => (
              <PortfolioCard key={item._id} item={item} />
            ))}
          </div>
        </Section>
      );
    }

    case "caseStudies": {
      const studies = await getCaseStudies();
      if (studies.length === 0) return null;
      return (
        <Section>
          <SectionHeading {...heading(section)} action={<ArrowLink href="/case-studies">All case studies</ArrowLink>} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {studies.slice(0, 2).map((study) => (
              <article key={study._id} className="card p-5">
                <Badge tone="violet">{study.clientName || "Client"}</Badge>
                <h3 className="mt-3 text-[1rem] font-semibold text-white">{t(study.title)}</h3>
                <p className="mt-2 text-[0.86rem] leading-relaxed text-[#a3aaa2]">{t(study.challenge)}</p>
              </article>
            ))}
          </div>
        </Section>
      );
    }

    case "testimonials": {
      const quotes = await getTestimonials();
      if (quotes.length === 0) return null;
      return (
        <Section>
          <SectionHeading title={t(section.heading)} body={t(section.body)} align="center" />
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {quotes.map((item) => (
              <figure key={item._id} className="card p-5">
                <blockquote className="text-[0.92rem] leading-relaxed text-[#dfe2de]">“{t(item.quote)}”</blockquote>
                <figcaption className="mt-4 text-[0.78rem] text-[#9ba399]">{[item.author, t(item.role), item.company].filter(Boolean).join(" · ")}</figcaption>
              </figure>
            ))}
          </div>
        </Section>
      );
    }

    case "pricing": {
      const plans = await getPricingPlans();
      if (plans.length === 0) return null;
      const pricingNote = t(settings.pricingNote);
      return (
        <Section id="pricing">
          <SectionHeading {...heading(section)} action={<ArrowLink href="/pricing">Pricing details</ArrowLink>} />
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {plans.map((plan) => (
              <PricingCard key={plan._id} plan={plan} />
            ))}
          </div>
          {pricingNote ? <p className="mt-5 max-w-3xl text-[0.78rem] leading-relaxed text-[#8c968a]">{pricingNote}</p> : null}
        </Section>
      );
    }

    case "faq": {
      const faqs = await getFaqs();
      if (faqs.length === 0) return null;
      return (
        <Section id="faq">
          <div className="grid items-start gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="lg:sticky lg:top-28">
              <SectionHeading eyebrow={t(section.eyebrow)} title={t(section.heading)} body={t(section.body) || "Still unsure? Write to us — we reply within one business day."} />
            </div>
            <FaqAccordion items={faqs} />
          </div>
        </Section>
      );
    }

    case "cta": {
      const booking = settings.bookingUrl || "/contact";
      const eyebrow = t(section.eyebrow);
      return (
        <Section className="pb-20">
          <div className="card relative overflow-hidden border-[rgba(143,251,116,0.28)] p-7 sm:p-10">
            <div aria-hidden className="circuit-grid absolute inset-0 opacity-60" />
            <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[rgba(77,253,33,0.24)] blur-3xl" />
            <div className="relative max-w-2xl">
              {eyebrow ? <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-[#8ffb74]">{eyebrow}</span> : null}
              <h2 className="mt-3 text-balance text-3xl font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[2.6rem]">{t(section.heading)}</h2>
              <p className="mt-4 text-[0.95rem] leading-relaxed text-[#b7bcb6]">{t(section.body)}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink href={section.primaryCta?.href || "/contact"}>{t(section.primaryCta?.label) || "Start a conversation"}</ButtonLink>
                <ButtonLink href={booking} variant="secondary">
                  <CalendarClock size={15} aria-hidden />
                  {t(section.secondaryCta?.label) || "Book a scoping call"}
                </ButtonLink>
                {settings.contactEmail ? (
                  <ButtonLink href={`mailto:${settings.contactEmail}`} variant="ghost">
                    {settings.contactEmail}
                  </ButtonLink>
                ) : null}
              </div>
            </div>
          </div>
        </Section>
      );
    }

    case "richText":
    default: {
      const list = items(section);
      return (
        <Section>
          <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <SectionHeading {...heading(section)} />
              {list.length > 0 ? (
                <ul className="mt-5 space-y-2">
                  {list.map((item, index) => (
                    <li key={`${t(item.title)}-${index}`} className="flex items-start gap-2 text-[0.88rem] text-[#b7bcb6]">
                      <Sparkles size={14} className="mt-0.5 shrink-0 text-[#8ffb74]" aria-hidden />
                      <span>
                        {t(item.title) ? <strong className="font-semibold text-[#eceeec]">{t(item.title)} </strong> : null}
                        {t(item.body)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {section.primaryCta?.href && t(section.primaryCta?.label) ? (
                <div className="mt-6">
                  <ButtonLink href={section.primaryCta.href}>{t(section.primaryCta.label)}</ButtonLink>
                </div>
              ) : null}
            </div>
            {section.imageUrl ? (
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/10">
                <img src={section.imageUrl} alt={t(section.heading)} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              </div>
            ) : null}
          </div>
        </Section>
      );
    }
  }
}

export function TrustStrip() {
  const strip = [
    { icon: Workflow, label: "Automation workflows" },
    { icon: ShieldCheck, label: "Human approval" },
    { icon: MessageSquare, label: "Clear written scope" },
    { icon: Layers, label: "You own the accounts" },
  ];
  return (
    <div className="border-y border-white/[0.06] bg-[rgba(10,11,10,0.45)]">
      <Container className="flex flex-wrap items-center justify-between gap-4 py-4">
        {strip.map((item) => (
          <div key={item.label} className="flex items-center gap-2 text-[0.76rem] text-[#9ba399]">
            <item.icon size={14} className="text-[#4dfd21]" aria-hidden />
            {item.label}
          </div>
        ))}
      </Container>
    </div>
  );
}

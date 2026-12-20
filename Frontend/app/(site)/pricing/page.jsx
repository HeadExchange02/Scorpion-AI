import { Check, Info, X } from "lucide-react";
import { Badge, ButtonLink, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { FaqAccordion, PricingCard } from "@/components/site/cards";
import { CtaBand } from "@/components/site/CtaBand";
import { getFaqs, getPage, getPricingPlans, getSettings } from "@/lib/content";
import { t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("pricing");
  return { title: "Pricing", description: t(page?.intro) || "Indicative starting points for AI agent and automation builds, confirmed after a free scoping call.", alternates: { canonical: "/pricing" } };
}

const INCLUDED = ["A written scope with a fixed price", "Staging tests on your real examples", "Documentation and a handover call", "Ownership of tools and data stays with you", "A defined post-launch support period"];
const EXCLUDED = ["Third-party tool subscriptions and API usage", "Unapproved automated outbound messaging", "Guarantees of specific revenue or sales", "Publishing client work without approval"];

export default async function PricingPage() {
  const [page, plans, settings, faqs] = await Promise.all([getPage("pricing"), getPricingPlans(), getSettings(), getFaqs()]);
  const pricingNote = t(settings.pricingNote);
  return (
    <>
      <PageIntro
        eyebrow="Pricing"
        title={t(page?.title) || "Pricing"}
        intro={t(page?.intro)}
        meta={
          <>
            <Badge tone="violet">Indicative starting points</Badge>
            <Badge tone="muted">Free scoping call</Badge>
          </>
        }
      />
      <Section>
        {plans.length === 0 ? (
          <p className="text-sm text-[#a3aaa2]">Pricing is shared after a scoping call.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {plans.map((plan) => (
              <PricingCard key={plan._id} plan={plan} />
            ))}
          </div>
        )}
        {pricingNote ? (
          <p className="mt-6 flex max-w-3xl items-start gap-2 text-[0.8rem] leading-relaxed text-[#8c968a]">
            <Info size={14} className="mt-0.5 shrink-0 text-[#8ffb74]" aria-hidden />
            {pricingNote}
          </p>
        ) : null}
      </Section>
      <Section className="bg-[rgba(10,11,10,0.5)]">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white">Included in every package</h2>
            <ul className="mt-4 space-y-2.5">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[0.88rem] text-[#c3c8c2]">
                  <Check size={15} className="mt-0.5 shrink-0 text-[#6ee7b7]" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white">Not included</h2>
            <ul className="mt-4 space-y-2.5">
              {EXCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[0.88rem] text-[#c3c8c2]">
                  <X size={15} className="mt-0.5 shrink-0 text-[#f0abfc]" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>
      <Section>
        <SectionHeading eyebrow="FAQ" title="Pricing questions" />
        <div className="mt-6">
          <FaqAccordion items={faqs.slice(0, 5)} />
        </div>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <ButtonLink href="/contact">Request a quote</ButtonLink>
          <ButtonLink href="/services" variant="secondary">
            Browse services
          </ButtonLink>
        </div>
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

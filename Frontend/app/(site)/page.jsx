import { Film } from "@/components/home/Film";
import { HireDesk } from "@/components/home/HireDesk";
import { Plans } from "@/components/home/Plans";
import { Reveal } from "@/components/home/Reveal";
import { Band, FaqList, FlowProject, HireBand, ServiceList, TextLink } from "@/components/home/blocks";
import { getAgents, getFaqs, getServices, getSettings } from "@/lib/content";
import { siteUrl, t } from "@/lib/format";

export const revalidate = 300;

const DESCRIPTION = "Hire unlimited AI employees on a monthly subscription. Scorpion agents handle sales, support, leads and operations 24 hours a day.";

export async function generateMetadata() {
  const settings = await getSettings();
  return { title: { absolute: `${settings.brandName}: hire AI employees that work 24/7` }, description: DESCRIPTION, alternates: { canonical: "/" } };
}

export default async function HomePage() {
  const [settings, agents, services, faqs] = await Promise.all([getSettings(), getAgents(), getServices(), getFaqs()]);
  const shownFaqs = faqs.slice(0, 6);

  const structuredData = [
    { "@context": "https://schema.org", "@type": "Organization", name: settings.brandName, url: siteUrl(), logo: `${siteUrl()}/brand/scorpion-logo.svg`, ...(settings.contactEmail ? { email: settings.contactEmail } : {}), description: DESCRIPTION, areaServed: "Worldwide" },
    { "@context": "https://schema.org", "@type": "WebSite", name: settings.brandName, url: siteUrl(), inLanguage: "en" },
    ...(shownFaqs.length > 0
      ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: shownFaqs.map((faq) => ({ "@type": "Question", name: t(faq.question), acceptedAnswer: { "@type": "Answer", text: t(faq.answer) } })) }]
      : []),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <Film />
      <Band id="hire" title="Meet the staff you can hire" body="Agents marked ready can start now. You can reserve the ones that are coming soon." action={<TextLink href="/hire">How hiring works</TextLink>}>
        <HireDesk agents={agents} />
      </Band>
      <Band id="work" title="An agent at work" body="A workflow we built, with the steps it takes for every new message." action={<TextLink href="/portfolio">All our work</TextLink>} className="overflow-hidden bg-[#070907]">
        <FlowProject />
      </Band>
      <Band id="services" title="What we build for you" action={<TextLink href="/services">All services</TextLink>}>
        <ServiceList services={services.slice(0, 6)} />
      </Band>
      <Band id="plans" title="One monthly subscription" body="Start with one agent and change your plan as the work grows. You get the exact price in writing before anything starts." className="bg-[#070907]">
        <Reveal>
          <Plans />
        </Reveal>
      </Band>
      {shownFaqs.length ? (
        <Band>
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <h2 className="display-2">Questions before you hire</h2>
            <FaqList items={shownFaqs} />
          </div>
        </Band>
      ) : null}
      <HireBand />
    </>
  );
}

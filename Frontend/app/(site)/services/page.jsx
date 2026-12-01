import { Badge, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { ServiceCard } from "@/components/site/cards";
import { CtaBand } from "@/components/site/CtaBand";
import { getPage, getServices, getSettings } from "@/lib/content";
import { t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("services");
  return {
    title: "Services",
    description: t(page?.intro) || "AI agent development, automation, lead generation, sales automation, support agents, AI websites, content systems, workflow and CRM automation.",
    alternates: { canonical: "/services" },
  };
}

const PRINCIPLES = [
  { title: "Bottleneck first", body: "We fix one defined business problem before touching new technology." },
  { title: "Human approval", body: "Sensitive actions keep an approval step, from day one." },
  { title: "Measurable", body: "We define success before building, then measure exactly that." },
];

export default async function ServicesPage() {
  const [page, services, settings] = await Promise.all([getPage("services"), getServices(), getSettings()]);
  return (
    <>
      <PageIntro
        eyebrow="Services"
        title={t(page?.title) || "Services"}
        intro={t(page?.intro)}
        meta={
          <>
            <Badge tone="violet">{services.length} services</Badge>
            <Badge tone="muted">Every engagement scoped in writing</Badge>
          </>
        }
      />
      <Section>
        {services.length === 0 ? (
          <p className="text-sm text-[#94a3b8]">Nothing published here yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceCard key={service._id} service={service} />
            ))}
          </div>
        )}
        <p className="mt-6 max-w-3xl text-[0.8rem] leading-relaxed text-[#7d8ca3]">
          Prices shown are indicative starting points. Real pricing depends on integrations, data readiness and scope — confirmed in writing after the scoping call.
        </p>
      </Section>
      <Section className="bg-[rgba(7,11,26,0.5)]">
        <SectionHeading eyebrow="How we work" title="You keep ownership of the accounts, data and prompts." body="We create tools and databases under your organisation, hand over documentation, and avoid lock-in." />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {PRINCIPLES.map((item) => (
            <article key={item.title} className="card p-5">
              <h3 className="text-[0.98rem] font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-[0.87rem] leading-relaxed text-[#94a3b8]">{item.body}</p>
            </article>
          ))}
        </div>
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

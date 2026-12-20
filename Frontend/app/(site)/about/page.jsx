import { Check, ShieldCheck, X } from "lucide-react";
import { Badge, ButtonLink, Prose, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/CtaBand";
import { getAgents, getPage, getSettings } from "@/lib/content";
import { bodyBlocks, t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("about");
  return { title: "About", description: t(page?.intro) || "An AI automation studio that builds systems, documents them and stays accountable.", alternates: { canonical: "/about" } };
}

const PRINCIPLES = [
  { title: "Start with the bottleneck", body: "A defined business problem before new technology." },
  { title: "Written scope", body: "What is included and what is not, agreed before work starts." },
  { title: "Human control", body: "Sensitive actions always keep an approval gate." },
  { title: "Honest labels", body: "Client, internal and demo work are clearly separated." },
  { title: "Your ownership", body: "Accounts, data and prompts stay yours." },
  { title: "Measured success", body: "We define the measure first, then report against it." },
];
const DONT = ["Fabricated testimonials or borrowed client names", "Performance numbers without evidence", "Automated outbound messages without approval"];

export default async function AboutPage() {
  const [page, settings, agents] = await Promise.all([getPage("about"), getSettings(), getAgents()]);
  const blocks = bodyBlocks(page?.body);
  return (
    <>
      <PageIntro
        eyebrow="About"
        title={t(page?.title) || "About Scorpion AI"}
        intro={t(page?.intro)}
        meta={
          <>
            <Badge tone="violet">{settings.brandName}</Badge>
            <Badge tone="muted">{agents.length} agents in catalogue</Badge>
            <Badge tone="success">
              <ShieldCheck size={12} aria-hidden /> No client results without approval
            </Badge>
          </>
        }
      />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          {blocks.length > 0 ? <Prose blocks={blocks} /> : <Prose blocks={[{ type: "paragraph", text: t(page?.intro) }]} />}
          <aside className="space-y-4">
            <div className="card p-5">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#8c968a]">How we work</p>
              <ul className="mt-3 space-y-3">
                {PRINCIPLES.map((item) => (
                  <li key={item.title} className="flex items-start gap-2">
                    <Check size={14} className="mt-0.5 shrink-0 text-[#6ee7b7]" aria-hidden />
                    <div>
                      <p className="text-[0.86rem] font-medium text-[#eceeec]">{item.title}</p>
                      <p className="text-[0.8rem] leading-relaxed text-[#9ba399]">{item.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-5">
              <p className="text-[0.8rem] font-semibold text-white">What we don&apos;t do</p>
              <ul className="mt-3 space-y-2">
                {DONT.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[0.82rem] text-[#a9b0a7]">
                    <X size={13} className="mt-0.5 shrink-0 text-[#f0abfc]" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </Section>
      <Section className="bg-[rgba(10,11,10,0.5)]">
        <SectionHeading
          eyebrow="Roadmap"
          title="Agents you buy, access you control."
          body="We build each agent as a tested workflow, then add it to the catalogue. Customers get access to the agents they buy, and we can pause or extend that access at any time."
          action={<ButtonLink href="/contact">Talk to us</ButtonLink>}
        />
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

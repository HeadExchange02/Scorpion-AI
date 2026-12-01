import { Badge, Container, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { AgentCard, accentFor } from "@/components/site/cards";
import { CtaBand } from "@/components/site/CtaBand";
import { getAgents, getPage, getSettings } from "@/lib/content";
import { t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("agents");
  return {
    title: "AI Agents",
    description: t(page?.intro) || "A team of AI agents for sales, support, lead generation, marketing, content, operations and analytics.",
    alternates: { canonical: "/agents" },
  };
}

const BUILD_STEPS = [
  "Written job description: inputs, decisions, boundaries and escalation.",
  "Tool connections with the minimum permissions required.",
  "Testing against your real examples, including failure cases.",
  "Launch with human approval, then monitoring and periodic review.",
];

export default async function AgentsPage() {
  const [page, agents, settings] = await Promise.all([getPage("agents"), getAgents(), getSettings()]);
  const available = agents.filter((agent) => agent.availability === "available");
  const developing = agents.filter((agent) => agent.availability === "coming_soon");

  return (
    <>
      <PageIntro
        eyebrow="The agent team"
        title={t(page?.title) || "AI Agents"}
        intro={t(page?.intro)}
        meta={
          <>
            <Badge tone="success">{available.length} available</Badge>
            <Badge tone="warning">{developing.length} in development</Badge>
            <Badge tone="muted">Status maintained in admin</Badge>
          </>
        }
      />

      <Section>
        <SectionHeading
          eyebrow="Catalogue"
          title="Choose the specialist your workflow actually needs."
          body="Each card shows current availability. Agents that are not available are not for sale; requests are recorded as early-access interest."
        />
        {agents.length === 0 ? (
          <p className="mt-6 text-sm text-[#94a3b8]">No agents are published yet.</p>
        ) : (
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {agents.map((agent, index) => (
              <AgentCard key={agent.id} agent={agent} accent={accentFor(index)} />
            ))}
          </div>
        )}
      </Section>

      <Section className="bg-[rgba(7,11,26,0.5)]">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-white">How an agent gets built</h2>
            <ol className="mt-5 space-y-4">
              {BUILD_STEPS.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[rgba(164,140,255,0.35)] bg-[rgba(124,92,255,0.14)] text-[0.7rem] font-semibold text-[#c9bcff]">{index + 1}</span>
                  <p className="text-[0.9rem] leading-relaxed text-[#a9b6c9]">{step}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="card p-6">
            <h3 className="text-[1rem] font-semibold text-white">Our availability policy</h3>
            <p className="mt-3 text-[0.9rem] leading-relaxed text-[#9aa8bd]">
              &quot;Coming soon&quot; means the system is still in development and is not for sale. We do not present unbuilt agents as live. Availability is changed only by the owner in the admin panel — never padded with invented numbers.
            </p>
            <p className="mt-3 text-[0.82rem] leading-relaxed text-[#7d8ca3]">
              Each customer only gets the agents they have bought. Access is checked on our server on every run, so a locked or expired agent cannot be used.
            </p>
          </div>
        </div>
      </Section>

      <Container className="pb-4" />
      <CtaBand settings={settings} />
    </>
  );
}

import { HireDesk } from "@/components/home/HireDesk";
import { Plans } from "@/components/home/Plans";
import { Band } from "@/components/home/blocks";
import { PageIntro } from "@/components/site/PageIntro";
import { LeadForm } from "@/components/site/LeadForm";
import { getAgents, getServices, getSettings } from "@/lib/content";
import { t } from "@/lib/format";
import { HIRE_PLANS } from "@/lib/plans";

export const metadata = { title: "Hire an agent", description: "Hire AI employees on a monthly subscription. Choose an agent, choose a plan, and it works for your company 24 hours a day.", alternates: { canonical: "/hire" } };

const STEPS = [
  ["Choose the job", "Pick an agent from the list, or describe the work and we suggest one."],
  ["We set it up", "We connect your tools, agree the rules and test it on your real examples."],
  ["It starts its shift", "The agent works around the clock. You pay monthly and can add more agents."],
];

export default async function HirePage({ searchParams }) {
  const params = await searchParams;
  const [agents, services, settings] = await Promise.all([getAgents(), getServices(), getSettings()]);
  const agent = agents.find((item) => item.slug === params?.agent);
  const plan = HIRE_PLANS.find((item) => item.key === params?.plan);

  return (
    <>
      <PageIntro title="Hire an AI employee by the month" intro="Unlimited agents, each with one job, working 24 hours a day for your company. No recruitment and no shifts to plan." />
      <Band className="!pt-4">
        <HireDesk key={agent?.slug} agents={agents} selected={agent?.slug} as="h2" />
      </Band>
      <Band title="How hiring works" className="bg-[#070907]">
        <ol className="grid gap-10 md:grid-cols-3">
          {STEPS.map(([title, body], index) => (
            <li key={title} className="border-t border-[#32fa00] pt-5">
              <h3 className="text-[1.55rem] text-white">
                {index + 1}. {title}
              </h3>
              <p className="mt-2 text-[1.08rem] leading-relaxed text-[#b9beb8]">{body}</p>
            </li>
          ))}
        </ol>
      </Band>
      <Band id="plans" title="Monthly plans" body="The price depends on the job and the tools involved. You get it in writing before anything starts.">
        <Plans />
      </Band>
      <Band id="request" className="bg-[#070907]">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
          <div>
            <h2 className="display-2">{agent ? `${agent.availability === "available" ? "Hire" : "Reserve"} ${agent.name}` : "Tell us the job"}</h2>
            <p className="mt-5 text-[1.15rem] leading-relaxed text-[#b9beb8]">We reply within one business day with the right agent, the setup steps and the monthly price.</p>
            {settings.contactEmail ? (
              <a href={`mailto:${settings.contactEmail}`} className="mt-5 inline-block text-[1.1rem] text-[#32fa00] underline-offset-4 hover:underline">
                {settings.contactEmail}
              </a>
            ) : null}
          </div>
          <LeadForm
            key={`${agent?.slug}-${plan?.key}`}
            defaultAgentSlug={agent?.slug ?? ""}
            defaultMessage={plan ? `I am interested in the ${plan.name} plan. ` : ""}
            source="hire"
            contactEmail={settings.contactEmail}
            services={services.map((service) => ({ value: service.slug, label: t(service.title) }))}
            agents={agents.map((item) => ({ value: item.slug, label: `${item.name} (${item.availability === "available" ? "ready now" : "coming soon"})` }))}
          />
        </div>
      </Band>
    </>
  );
}

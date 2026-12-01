import { Check, Clock3, FileText, ShieldCheck } from "lucide-react";
import { Badge, ButtonLink, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { FaqAccordion } from "@/components/site/cards";
import { CtaBand } from "@/components/site/CtaBand";
import { getFaqs, getPage, getSettings } from "@/lib/content";
import { t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("how-it-works");
  return { title: "How it works", description: t(page?.intro) || "A five-step process from scoping call to a running, monitored AI system.", alternates: { canonical: "/how-it-works" } };
}

const STEPS = [
  { title: "Scoping call", time: "30 minutes · free", body: "We map your current workflow, the tools you pay for, who approves what, and the one problem worth fixing first.", deliverable: "Written scope, price and timeline" },
  { title: "Agent or workflow design", time: "2–3 working days", body: "The job description for the agent: inputs, decisions, boundaries, approval steps and the failure path. You sign off before we build.", deliverable: "Signed-off design document" },
  { title: "Build and staging tests", time: "1–2 weeks", body: "Tested against your real examples and deliberate failure cases. You see the logs; nothing goes live unreviewed.", deliverable: "Staging link and test log" },
  { title: "Launch", time: "1 working day", body: "We go live with the agreed approval gates, turn on monitoring and confirm the rollback path.", deliverable: "Live system, access and rollback plan" },
  { title: "Run and improve", time: "Monthly", body: "A review of what the agent handled, where a human stepped in, and what should change next.", deliverable: "Review report and next steps" },
];
const NEEDS = ["One decision maker and one subject-matter expert", "A real example of the workflow as it runs today", "Access to the relevant tools (later, securely)", "A one-line definition of success"];
const NOT_DONE = ["Automated outbound messages without approval", "Guaranteed revenue or ranking promises", "Publishing client names or results without permission", "Systems that silently drop work when something fails"];

export default async function HowItWorksPage() {
  const [page, settings, faqs] = await Promise.all([getPage("how-it-works"), getSettings(), getFaqs()]);
  return (
    <>
      <PageIntro
        eyebrow="Process"
        title={t(page?.title) || "How it works"}
        intro={t(page?.intro)}
        meta={
          <>
            <Badge tone="violet">5 steps</Badge>
            <Badge tone="success">
              <ShieldCheck size={12} aria-hidden /> Review at every step
            </Badge>
          </>
        }
      />
      <Section>
        <div className="relative space-y-4">
          {STEPS.map((step, index) => (
            <article key={step.title} className="card grid gap-4 p-5 sm:grid-cols-[auto_1fr_auto] sm:items-start">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(164,140,255,0.35)] bg-[rgba(124,92,255,0.14)] text-[0.9rem] font-semibold text-[#c9bcff]">{index + 1}</span>
              <div>
                <h2 className="text-[1.05rem] font-semibold text-white">{step.title}</h2>
                <p className="mt-1.5 text-[0.9rem] leading-relaxed text-[#9aa8bd]">{step.body}</p>
              </div>
              <div className="flex flex-col gap-1.5 sm:items-end">
                <span className="inline-flex items-center gap-1.5 text-[0.75rem] text-[#7d8ca3]">
                  <Clock3 size={13} aria-hidden /> {step.time}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[0.72rem] text-[#b6c2d4]">
                  <FileText size={12} aria-hidden /> {step.deliverable}
                </span>
              </div>
            </article>
          ))}
        </div>
      </Section>
      <Section className="bg-[rgba(7,11,26,0.5)]">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <SectionHeading eyebrow="From you" title="What we need to start" />
            <ul className="mt-4 space-y-2.5">
              {NEEDS.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[0.88rem] text-[#b6c2d4]">
                  <Check size={15} className="mt-0.5 shrink-0 text-[#6ee7b7]" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-6">
            <SectionHeading eyebrow="Boundaries" title="What we do not do" />
            <ul className="mt-4 space-y-2.5">
              {NOT_DONE.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[0.88rem] text-[#b6c2d4]">
                  <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#f0abfc]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
        {faqs.length > 0 ? (
          <div className="mt-8">
            <SectionHeading eyebrow="Questions" title="Common questions about the process" />
            <div className="mt-6">
              <FaqAccordion items={faqs.slice(0, 5)} />
            </div>
          </div>
        ) : null}
        <div className="mt-5">
          <ButtonLink href="/contact">Start with a scoping call</ButtonLink>
        </div>
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

import { Check } from "lucide-react";
import { Badge, ButtonLink, Prose, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/CtaBand";
import { getPage, getServices, getSettings } from "@/lib/content";
import { bodyBlocks, t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("solutions");
  return { title: "Solutions", description: t(page?.intro) || "AI systems for getting customers, serving them well and operating smarter.", alternates: { canonical: "/solutions" } };
}

const SOLUTIONS = [
  {
    id: "get-customers",
    label: "Get customers",
    title: "Turn attention into qualified conversations.",
    body: "A research and intake workflow that qualifies enquiries, routes them to the right person and follows up on time — with a human approving every outbound message.",
    points: ["Lead intake and qualification", "Enrichment without duplicate records", "First-touch drafts for approval", "Follow-up reminders on your CRM"],
    services: ["lead-generation", "crm-automation", "sales-automation"],
  },
  {
    id: "serve-customers",
    label: "Serve customers",
    title: "Answer faster without losing the human touch.",
    body: "Support agents grounded in your approved documents, with citations, refusal rules and a handoff the moment confidence drops.",
    points: ["Answers from your own knowledge base", "Escalation rules and ticket creation", "Clear, on-brand conversations", "Weekly transcript review"],
    services: ["customer-support", "ai-agent-development", "ai-websites"],
  },
  {
    id: "operate-smarter",
    label: "Operate smarter",
    title: "Remove the manual glue between your tools.",
    body: "Workflows that sync records, raise alerts when a step breaks and give the owner a dashboard they can read in a minute.",
    points: ["Process mapping before automation", "Error alerts and retries", "Approval routing", "Documented runbooks"],
    services: ["workflow-automation", "ai-automation", "content-systems"],
  },
];

export default async function SolutionsPage() {
  const [page, settings, services] = await Promise.all([getPage("solutions"), getSettings(), getServices()]);
  const blocks = bodyBlocks(page?.body);
  return (
    <>
      <PageIntro
        eyebrow="Solutions"
        title={t(page?.title) || "Solutions"}
        intro={t(page?.intro)}
        meta={
          <>
            <Badge tone="violet">3 focus areas</Badge>
            <Badge tone="muted">Start with one, then widen</Badge>
          </>
        }
      />
      <Section>
        <div className="space-y-6">
          {SOLUTIONS.map((solution, index) => (
            <article key={solution.id} id={solution.id} className="card p-6 sm:p-8">
              <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                <div>
                  <span className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#8ffb74]">
                    0{index + 1} · {solution.label}
                  </span>
                  <h2 className="mt-3 text-2xl font-semibold leading-snug tracking-[-0.02em] text-white">{solution.title}</h2>
                  <p className="mt-3 text-[0.94rem] leading-relaxed text-[#a9b0a7]">{solution.body}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {solution.services.map((slug) => {
                      const service = services.find((item) => item.slug === slug);
                      if (!service) return null;
                      return (
                        <ButtonLink key={slug} href={`/services/${slug}`} variant="secondary" className="!px-3 !py-1.5 !text-[0.78rem]">
                          {t(service.title)}
                        </ButtonLink>
                      );
                    })}
                  </div>
                </div>
                <ul className="space-y-2 self-center">
                  {solution.points.map((point) => (
                    <li key={point} className="flex items-start gap-2 text-[0.87rem] text-[#c3c8c2]">
                      <Check size={15} className="mt-0.5 shrink-0 text-[#6ee7b7]" aria-hidden />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
        {blocks.length > 0 ? <Prose blocks={blocks} className="mt-10 max-w-3xl" /> : null}
      </Section>
      <Section className="bg-[rgba(10,11,10,0.5)]">
        <SectionHeading
          eyebrow="Where to start"
          title="Fix the most repeated job first."
          body="Most engagements start with intake or support, prove the result, then extend into sales and operations."
          action={<ButtonLink href="/contact">Book a scoping call</ButtonLink>}
        />
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

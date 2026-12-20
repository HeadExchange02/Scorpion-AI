import { Badge, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/CtaBand";
import { getCaseStudies, getPage, getSettings } from "@/lib/content";
import { t, tl } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("case-studies");
  return { title: "Case studies", description: t(page?.intro) || "Client outcomes published only with written approval.", alternates: { canonical: "/case-studies" } };
}

export default async function CaseStudiesPage() {
  const [page, studies, settings] = await Promise.all([getPage("case-studies"), getCaseStudies(), getSettings()]);
  return (
    <>
      <PageIntro eyebrow="Evidence" title={t(page?.title) || "Case studies"} intro={t(page?.intro)} meta={<Badge tone="muted">{studies.length} published</Badge>} />
      <Section>
        {studies.length === 0 ? (
          <div className="card max-w-3xl p-7">
            <h2 className="text-xl font-semibold text-white">No approved case studies yet.</h2>
            <p className="mt-3 text-[0.94rem] leading-relaxed text-[#a9b0a7]">
              This section is deliberately empty. We do not publish a client&apos;s name, screenshots, timeline or result numbers without written approval. Each approved study will state the problem, the approach, the timeframe and the verifiable outcome.
            </p>
            <p className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 text-[0.84rem] leading-relaxed text-[#a1a99f]">
              In the meantime, look at the process and the labelled work: internal and demo builds in the portfolio, and the step-by-step process page.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {studies.map((study) => {
              const results = tl(study.results);
              return (
                <article key={study._id} className="card p-6">
                  <Badge tone="violet">{study.clientName || "Client"}</Badge>
                  <h2 className="mt-3 text-xl font-semibold text-white">{t(study.title)}</h2>
                  <div className="mt-5 grid gap-4 sm:grid-cols-3">
                    {[
                      { label: "Challenge", body: t(study.challenge) },
                      { label: "Approach", body: t(study.solution) },
                      { label: "Outcome", body: results.join(" · ") },
                    ]
                      .filter((block) => block.body)
                      .map((block) => (
                        <div key={block.label} className="rounded-xl border border-white/[0.07] p-3.5">
                          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#9ba399]">{block.label}</p>
                          <p className="mt-1.5 text-[0.86rem] leading-relaxed text-[#c3c8c2]">{block.body}</p>
                        </div>
                      ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Section>
      <Section className="bg-[rgba(10,11,10,0.5)]">
        <SectionHeading
          eyebrow="Our evidence policy"
          title="We publish only outcomes we can verify."
          body="Every number is tied to a source, a timeframe and a measurement method, and the client approves the wording. Nothing is replaced with an estimate or an industry average."
        />
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

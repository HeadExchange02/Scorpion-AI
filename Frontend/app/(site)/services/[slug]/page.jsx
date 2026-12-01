import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Sparkles } from "lucide-react";
import { ArrowLink, Badge, ButtonLink, NumberedSteps, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { ServiceCard } from "@/components/site/cards";
import { CtaBand } from "@/components/site/CtaBand";
import { getItem, getServices, getSettings } from "@/lib/content";
import { bodyBlocks, formatMoney, t, tl } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const service = await getItem("services", slug);
  if (!service) return { title: "Service not found" };
  return {
    title: t(service.seo?.title) || t(service.title),
    description: t(service.seo?.description) || t(service.summary),
    alternates: { canonical: `/services/${service.slug}` },
  };
}

const DELIVERY = [
  "Free 30-minute scoping call and a written scope.",
  "Design review covering boundaries, approvals and failure paths.",
  "Build and staging tests using your real examples.",
  "Handover, documentation and a post-launch review.",
];

export default async function ServiceDetailPage({ params }) {
  const { slug } = await params;
  const [service, services, settings] = await Promise.all([getItem("services", slug), getServices(), getSettings()]);
  if (!service) notFound();
  const related = services.filter((item) => item._id !== service._id).slice(0, 3);
  const blocks = bodyBlocks(service.body);
  const features = tl(service.features);

  return (
    <>
      <PageIntro
        eyebrow="Service"
        title={t(service.title)}
        intro={t(service.summary)}
        meta={
          <>
            <Badge tone="violet">{service.startingPrice?.amount > 0 ? `From ${formatMoney(service.startingPrice)}` : "Scoped pricing"}</Badge>
            <Badge tone="muted">Human approval included</Badge>
          </>
        }
      >
        <Link href="/services" className="inline-flex items-center gap-1.5 text-[0.82rem] text-[#9aa8bd] hover:text-white">
          <ArrowLeft size={14} aria-hidden /> All services
        </Link>
      </PageIntro>

      <Section>
        <div className="grid gap-10 lg:grid-cols-[1.35fr_0.65fr]">
          <div>
            <h2 className="text-xl font-semibold text-white">The problem this solves</h2>
            {blocks.map((block, index) =>
              block.type === "heading" ? (
                <h3 key={index} className="mt-6 text-lg font-semibold text-white">
                  {block.text}
                </h3>
              ) : (
                <p key={index} className="mt-3 text-[0.96rem] leading-relaxed text-[#a3b0c4]">
                  {block.text}
                </p>
              ),
            )}

            {features.length > 0 ? (
              <>
                <h3 className="mt-8 text-lg font-semibold text-white">What&apos;s included</h3>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {features.map((item) => (
                    <li key={item} className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-[0.87rem] text-[#b6c2d4]">
                      <Check size={15} className="mt-0.5 shrink-0 text-[#6ee7b7]" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            <h3 className="mt-8 text-lg font-semibold text-white">Delivery process</h3>
            <NumberedSteps steps={DELIVERY} />

            <div className="mt-8 rounded-xl border border-[rgba(164,140,255,0.24)] bg-[rgba(124,92,255,0.07)] p-4">
              <p className="flex items-start gap-2 text-[0.84rem] leading-relaxed text-[#c9bcff]">
                <Sparkles size={15} className="mt-0.5 shrink-0" aria-hidden />
                We do not promise specific revenue, rankings or savings. We agree the success measure up front, then report against it.
              </p>
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            <div className="card p-5">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#7d8ca3]">Get started</p>
              <p className="mt-2 text-[0.87rem] leading-relaxed text-[#9aa8bd]">Describe the workflow and we will return a scope with a written price.</p>
              <ButtonLink href={`/contact?service=${service.slug}`} className="mt-4 w-full">
                Send an enquiry
              </ButtonLink>
            </div>
            {related.length > 0 ? (
              <div className="card p-5">
                <p className="text-[0.8rem] font-semibold text-white">Related services</p>
                <ul className="mt-3 space-y-2">
                  {related.map((item) => (
                    <li key={item._id}>
                      <ArrowLink href={`/services/${item.slug}`}>{t(item.title)}</ArrowLink>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      </Section>

      {related.length > 0 ? (
        <Section className="bg-[rgba(7,11,26,0.5)]">
          <SectionHeading title="More services" body="These services work best together." />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ServiceCard key={item._id} service={item} />
            ))}
          </div>
        </Section>
      ) : null}

      <CtaBand settings={settings} />
    </>
  );
}

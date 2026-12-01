/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ButtonLink, Prose, Section, WorkKindBadge } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/CtaBand";
import { getItem, getPortfolioItems, getSettings } from "@/lib/content";
import { bodyBlocks, t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const item = await getItem("portfolio", slug);
  if (!item) return { title: "Project not found" };
  return { title: t(item.title), description: t(item.summary), alternates: { canonical: `/portfolio/${item.slug}` }, openGraph: { images: item.imageUrl ? [item.imageUrl] : undefined } };
}

const KIND_NOTE = {
  client: "Published with client approval.",
  internal: "Built for our own operation — no client metrics are claimed.",
  demo: "This is a demo or concept, not a live client system.",
};

export default async function PortfolioDetailPage({ params }) {
  const { slug } = await params;
  const [item, items, settings] = await Promise.all([getItem("portfolio", slug), getPortfolioItems(), getSettings()]);
  if (!item) notFound();
  const others = items.filter((entry) => entry._id !== item._id).slice(0, 3);
  const blocks = bodyBlocks(item.body);

  return (
    <>
      <PageIntro
        eyebrow="Project"
        title={t(item.title)}
        intro={t(item.summary)}
        meta={
          <>
            <WorkKindBadge kind={item.kind} />
            {item.clientName ? <span className="text-[0.78rem] text-[#8b9ab1]">{item.clientName}</span> : null}
            {(item.tags ?? []).map((tag) => (
              <span key={tag} className="text-[0.78rem] text-[#8b9ab1]">
                {tag}
              </span>
            ))}
          </>
        }
      >
        <Link href="/portfolio" className="inline-flex items-center gap-1.5 text-[0.82rem] text-[#9aa8bd] hover:text-white">
          <ArrowLeft size={14} aria-hidden /> All work
        </Link>
      </PageIntro>
      <Section>
        <div className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
          <div>
            {item.imageUrl ? (
              <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-white/10">
                <img src={item.imageUrl} alt={t(item.title)} className="absolute inset-0 h-full w-full object-cover" />
              </div>
            ) : null}
            <h2 className="mt-8 text-xl font-semibold text-white">About this build</h2>
            {blocks.length > 0 ? <Prose blocks={blocks} className="mt-3" /> : <p className="mt-3 text-[0.96rem] leading-relaxed text-[#a3b0c4]">{t(item.summary)}</p>}
          </div>
          <aside className="space-y-4">
            <div className="card p-5">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#7d8ca3]">Classification</p>
              <div className="mt-2">
                <WorkKindBadge kind={item.kind} />
              </div>
              <p className="mt-3 text-[0.82rem] leading-relaxed text-[#94a3b8]">{KIND_NOTE[item.kind] ?? KIND_NOTE.demo}</p>
            </div>
            {item.projectUrl ? (
              <ButtonLink href={item.projectUrl} external variant="secondary" className="w-full">
                View live
              </ButtonLink>
            ) : null}
            {others.length > 0 ? (
              <div className="card p-5">
                <p className="text-[0.8rem] font-semibold text-white">More work</p>
                <ul className="mt-3 space-y-2">
                  {others.map((entry) => (
                    <li key={entry._id}>
                      <Link href={`/portfolio/${entry.slug}`} className="text-[0.85rem] text-[#a9b6c9] hover:text-white">
                        {t(entry.title)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

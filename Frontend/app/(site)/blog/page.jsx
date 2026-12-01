import Link from "next/link";
import { Badge, Section } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/CtaBand";
import { getPage, getPosts, getSettings } from "@/lib/content";
import { formatDate, readingMinutes, t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("blog");
  return { title: "Insights", description: t(page?.intro) || "Practical notes on scoping agents, auditing workflows and running automation safely.", alternates: { canonical: "/blog" } };
}

export default async function BlogPage() {
  const [page, posts, settings] = await Promise.all([getPage("blog"), getPosts(), getSettings()]);
  return (
    <>
      <PageIntro eyebrow="Insights" title={t(page?.title) || "Insights"} intro={t(page?.intro)} meta={<Badge tone="muted">{posts.length} published notes</Badge>} />
      <Section>
        {posts.length === 0 ? (
          <p className="text-sm text-[#9aa8bd]">No insights have been published yet.</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {posts.map((post) => (
              <article key={post._id} className="card card-hover overflow-hidden">
                <Link href={`/blog/${post.slug}`} className="group block">
                  <div className="relative aspect-[16/9] overflow-hidden bg-[#0a1020]">
                    {post.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={post.coverUrl} alt={t(post.title)} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="h-full w-full bg-[radial-gradient(circle_at_30%_30%,rgba(124,92,255,0.35),transparent_60%)]" />
                    )}
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-[0.72rem] text-[#7d8ca3]">
                      {post.publishedAt ? (
                        <>
                          <span>{formatDate(post.publishedAt)}</span>
                          <span aria-hidden>·</span>
                        </>
                      ) : null}
                      <span>{readingMinutes(post.body)} min read</span>
                    </div>
                    <h2 className="mt-2.5 text-balance text-lg font-semibold leading-snug text-[#f1f5f9]">{t(post.title)}</h2>
                    <p className="mt-2 text-[0.88rem] leading-relaxed text-[#94a3b8]">{t(post.excerpt)}</p>
                    <p className="mt-4 text-[0.8rem] font-semibold text-[#c2b4ff]">Read the note →</p>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        )}
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

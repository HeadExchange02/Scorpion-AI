/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Prose, Section } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/CtaBand";
import { getItem, getPosts, getSettings } from "@/lib/content";
import { bodyBlocks, formatDate, readingMinutes, siteUrl, t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await getItem("posts", slug);
  if (!post) return { title: "Insight not found" };
  return {
    title: t(post.seo?.title) || t(post.title),
    description: t(post.seo?.description) || t(post.excerpt),
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", title: t(post.title), description: t(post.excerpt), images: post.coverUrl ? [post.coverUrl] : undefined, publishedTime: post.publishedAt ?? undefined },
  };
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const [post, posts, settings] = await Promise.all([getItem("posts", slug), getPosts(), getSettings()]);
  if (!post) notFound();
  const related = posts.filter((item) => item._id !== post._id).slice(0, 2);
  const articleData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: t(post.title),
    description: t(post.excerpt),
    author: { "@type": "Organization", name: post.authorName || settings.brandName },
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    mainEntityOfPage: `${siteUrl()}/blog/${post.slug}`,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleData).replace(/</g, "\\u003c") }} />
      <PageIntro
        eyebrow="Insight"
        title={t(post.title)}
        intro={t(post.excerpt)}
        meta={
          <>
            {post.publishedAt ? <span className="text-[0.78rem] text-[#8b9ab1]">{formatDate(post.publishedAt)}</span> : null}
            <span className="text-[0.78rem] text-[#8b9ab1]">{readingMinutes(post.body)} min read</span>
            <span className="text-[0.78rem] text-[#8b9ab1]">By {post.authorName || settings.brandName}</span>
          </>
        }
      >
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-[0.82rem] text-[#9aa8bd] hover:text-white">
          <ArrowLeft size={14} aria-hidden /> All insights
        </Link>
      </PageIntro>
      <Section>
        <div className="mx-auto max-w-3xl">
          {post.coverUrl ? (
            <div className="relative mb-8 aspect-[16/9] overflow-hidden rounded-2xl border border-white/10">
              <img src={post.coverUrl} alt={t(post.title)} className="absolute inset-0 h-full w-full object-cover" />
            </div>
          ) : null}
          <article>
            <Prose blocks={bodyBlocks(post.body)} />
          </article>
          <p className="mt-8 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 text-[0.8rem] leading-relaxed text-[#8b9ab1]">This note is general information, not specific advice. Write to us to talk through your own situation.</p>
        </div>
        {related.length > 0 ? (
          <div className="mx-auto mt-12 max-w-3xl border-t border-white/[0.07] pt-8">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#7d8ca3]">Keep reading</p>
            <ul className="mt-3 space-y-2">
              {related.map((item) => (
                <li key={item._id}>
                  <Link href={`/blog/${item.slug}`} className="text-[0.92rem] text-[#c2b4ff] hover:text-white">
                    {t(item.title)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

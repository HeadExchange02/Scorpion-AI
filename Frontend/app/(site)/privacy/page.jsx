import { Prose, Section } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { getPage, getSettings } from "@/lib/content";
import { bodyBlocks, formatDate, t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("privacy");
  return { title: "Privacy notice", description: t(page?.intro) || "How Scorpion AI handles enquiry data.", alternates: { canonical: "/privacy" } };
}

export default async function PrivacyPage() {
  const [page, settings] = await Promise.all([getPage("privacy"), getSettings()]);
  const blocks = bodyBlocks(page?.body);
  return (
    <>
      <PageIntro
        eyebrow="Legal"
        title={t(page?.title) || "Privacy notice"}
        intro={t(page?.intro)}
        meta={page?.updatedAt ? <span className="text-[0.78rem] text-[#7d8ca3]">Last updated {formatDate(page.updatedAt)}</span> : null}
      />
      <Section>
        {blocks.length > 0 ? <Prose blocks={blocks} className="max-w-3xl" /> : <p className="text-sm text-[#9aa8bd]">This page is being updated.</p>}
        {settings.contactEmail ? <p className="mt-8 max-w-3xl text-[0.8rem] leading-relaxed text-[#6f7d92]">Questions about this page: {settings.contactEmail}</p> : null}
      </Section>
    </>
  );
}

import { Prose, Section } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { getPage, getSettings } from "@/lib/content";
import { bodyBlocks, formatDate, t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("terms");
  return { title: "Terms of use", description: t(page?.intro) || "The rules for using the Scorpion AI website.", alternates: { canonical: "/terms" } };
}

export default async function TermsPage() {
  const [page, settings] = await Promise.all([getPage("terms"), getSettings()]);
  const blocks = bodyBlocks(page?.body);
  return (
    <>
      <PageIntro
        eyebrow="Legal"
        title={t(page?.title) || "Terms of use"}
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

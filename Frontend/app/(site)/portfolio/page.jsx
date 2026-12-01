import { Badge, Section, SectionHeading } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { PortfolioCard } from "@/components/site/cards";
import { CtaBand } from "@/components/site/CtaBand";
import { getPage, getPortfolioItems, getSettings } from "@/lib/content";
import { t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const page = await getPage("portfolio");
  return { title: "Portfolio", description: t(page?.intro) || "Internal builds, demos and client work — each labelled for what it is.", alternates: { canonical: "/portfolio" } };
}

const GROUPS = [
  { kind: "client", label: "Client projects", body: "Published with the client's approval." },
  { kind: "internal", label: "Internal builds", body: "Built for our own business — no client metrics are claimed." },
  { kind: "demo", label: "Demos & concepts", body: "Demonstrations of a concept or pattern, not a live client system." },
];

export default async function PortfolioPage() {
  const [page, items, settings] = await Promise.all([getPage("portfolio"), getPortfolioItems(), getSettings()]);
  const groups = GROUPS.filter((group) => items.some((item) => item.kind === group.kind));
  return (
    <>
      <PageIntro
        eyebrow="Work"
        title={t(page?.title) || "Portfolio"}
        intro={t(page?.intro)}
        meta={
          <>
            <Badge tone="violet">{items.length} published items</Badge>
            <Badge tone="muted">Every item labelled</Badge>
          </>
        }
      />
      <Section>
        {items.length === 0 ? (
          <div className="card p-6">
            <p className="text-sm text-[#9aa8bd]">No work has been published yet. Approved work will appear here once ready.</p>
          </div>
        ) : (
          <div className="space-y-12">
            {groups.map((group) => (
              <div key={group.kind}>
                <SectionHeading title={group.label} body={group.body} />
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items
                    .filter((item) => item.kind === group.kind)
                    .map((item) => (
                      <PortfolioCard key={item._id} item={item} />
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>
      <Section className="bg-[rgba(7,11,26,0.5)]">
        <SectionHeading
          eyebrow="Transparency"
          title="Why not every project is listed here"
          body="Some work sits under an NDA. We never publish a client name, screenshot or result without written approval. When approval is given, the case study is added here."
        />
      </Section>
      <CtaBand settings={settings} />
    </>
  );
}

import { Band, FlowProject, HireBand, WorkList } from "@/components/home/blocks";
import { PageIntro } from "@/components/site/PageIntro";
import { getPortfolioItems } from "@/lib/content";

export const revalidate = 300;
export const metadata = { title: "Portfolio", description: "Agents, workflows and websites built by Scorpion.", alternates: { canonical: "/portfolio" } };

export default async function PortfolioPage() {
  const items = await getPortfolioItems();
  return (
    <>
      <PageIntro title="Our work" intro="Agents, workflows and websites we have built. Our own builds and demos are labelled as such." />
      <Band className="overflow-hidden !pt-4">
        <FlowProject as="h2" />
        {items.length ? (
          <div className="mt-20 lg:mt-28">
            <WorkList items={items} />
          </div>
        ) : null}
      </Band>
      <HireBand />
    </>
  );
}

import { Band, HireBand, ServiceList } from "@/components/home/blocks";
import { PageIntro } from "@/components/site/PageIntro";
import { getServices } from "@/lib/content";

export const revalidate = 300;
export const metadata = { title: "Our services", description: "AI agents, automation, lead generation, support and websites, built around one job at a time.", alternates: { canonical: "/services" } };

export default async function ServicesPage() {
  const services = await getServices();
  return (
    <>
      <PageIntro title="Our services" intro="Each service starts from one job in your company and ends with a system that does it." />
      <Band className="!pt-4">
        <ServiceList services={services} />
      </Band>
      <HireBand />
    </>
  );
}

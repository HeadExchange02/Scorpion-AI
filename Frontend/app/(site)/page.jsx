import { SectionRenderer, TrustStrip } from "@/components/site/sections";
import { getFaqs, getPage, getSettings } from "@/lib/content";
import { siteUrl, t } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata() {
  const settings = await getSettings();
  return { title: { absolute: t(settings.seo?.title) || "Scorpion AI" }, description: t(settings.seo?.description), alternates: { canonical: "/" } };
}

export default async function HomePage() {
  const [settings, page, faqs] = await Promise.all([getSettings(), getPage("home"), getFaqs()]);
  const sections = page?.sections ?? [];

  const structuredData = [
    { "@context": "https://schema.org", "@type": "Organization", name: settings.brandName, url: siteUrl(), ...(settings.contactEmail ? { email: settings.contactEmail } : {}), description: t(settings.seo?.description), areaServed: "Worldwide" },
    { "@context": "https://schema.org", "@type": "WebSite", name: settings.brandName, url: siteUrl(), inLanguage: "en" },
    ...(faqs.length > 0
      ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((faq) => ({ "@type": "Question", name: t(faq.question), acceptedAnswer: { "@type": "Answer", text: t(faq.answer) } })) }]
      : []),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      {sections.length > 0 ? (
        sections.map((section) => <SectionRenderer key={section._id ?? section.key} section={section} settings={settings} />)
      ) : (
        <div className="container-site py-20">
          <h1 className="text-3xl font-semibold text-white">{settings.brandName}</h1>
          <p className="mt-3 text-lg text-[#a3b0c4]">{t(settings.tagline)}</p>
          <p className="mt-6 text-sm text-[#7d8ca3]">The homepage is being updated. Please check back shortly, or contact us directly.</p>
        </div>
      )}
      <TrustStrip />
    </>
  );
}

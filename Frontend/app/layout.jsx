import "./globals.css";
import { getSettings } from "@/lib/content";
import { siteUrl, t } from "@/lib/format";

export async function generateMetadata() {
  const settings = await getSettings();
  const title = t(settings.seo?.title) || "Scorpion AI";
  const description = t(settings.seo?.description) || "AI agents, automation workflows and digital business systems.";
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s · ${settings.brandName}` },
    description,
    applicationName: settings.brandName,
    keywords: ["AI agents", "AI automation", "lead generation automation", "customer support AI", "workflow automation", "n8n", "Scorpion AI"],
    alternates: { canonical: "/" },
    openGraph: { type: "website", siteName: settings.brandName, title, description, url: siteUrl(), locale: "en_US" },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}

export const viewport = { themeColor: "#05070f" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}

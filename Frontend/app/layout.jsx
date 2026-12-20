import { Jost } from "next/font/google";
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

/* Jost is drawn on the same geometric skeleton as the lettering in the scorpion logo. */
const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });

export const viewport = { themeColor: "#000000" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={jost.variable} data-scroll-behavior="smooth">
      <body className="antialiased">{children}</body>
    </html>
  );
}

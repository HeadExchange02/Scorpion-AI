import Link from "next/link";
import { Container, Logo } from "@/components/ui";
import { SiteNav } from "@/components/site/SiteNav";
import { t } from "@/lib/format";

export const NAV_LINKS = [
  { href: "/agents", label: "AI Agents" },
  { href: "/solutions", label: "Solutions" },
  { href: "/services", label: "Services" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/pricing", label: "Pricing" },
  { href: "/blog", label: "Insights" },
  { href: "/about", label: "About" },
];

export function SiteHeader({ settings }) {
  const announcement = settings.announcementEnabled ? t(settings.announcement) : "";
  return (
    <div className="sticky top-0 z-50">
      {announcement ? (
        <div className="border-b border-[rgba(124,92,255,0.24)] bg-[rgba(124,92,255,0.12)] px-4 py-2 text-center text-[0.76rem] text-[#d6ccff]">{announcement}</div>
      ) : null}
      <header className="relative border-b border-white/[0.07] bg-[#05070f]/85 backdrop-blur-xl">
        <Container className="flex h-[4.25rem] items-center justify-between gap-4">
          <Link href="/" aria-label={`${settings.brandName} home`} className="shrink-0">
            <Logo />
          </Link>
          <SiteNav links={NAV_LINKS} ctaLabel="Build Your AI System" />
        </Container>
      </header>
    </div>
  );
}

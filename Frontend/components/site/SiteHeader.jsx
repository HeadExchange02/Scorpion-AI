import Link from "next/link";
import { Container, Logo } from "@/components/ui";
import { SiteNav } from "@/components/site/SiteNav";
import { t } from "@/lib/format";

export const NAV_LINKS = [
  { href: "/services", label: "Our services" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/hire#plans", label: "Plans" },
];

export function SiteHeader({ settings }) {
  const announcement = settings.announcementEnabled ? t(settings.announcement) : "";
  return (
    <>
      {announcement ? <p className="bg-[#32fa00] px-4 py-2 text-center text-[1rem] text-black">{announcement}</p> : null}
      <header className="site-header">
        <Container className="flex h-[4.5rem] items-center justify-between gap-6">
          <Link href="/" aria-label={`${settings.brandName} home`} className="shrink-0">
            <Logo className="h-9" />
          </Link>
          <SiteNav links={NAV_LINKS} ctaLabel="Hire an agent" />
        </Container>
      </header>
    </>
  );
}

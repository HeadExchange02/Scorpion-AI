import Link from "next/link";
import { Container, Logo } from "@/components/ui";
import { safeHref, t } from "@/lib/format";

const LINKS = [
  { href: "/services", label: "Our services" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/hire", label: "Hire an agent" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export function SiteFooter({ settings }) {
  const location = t(settings.location);
  const socials = (settings.socials ?? []).filter((social) => /^https:\/\//i.test(social.href ?? ""));

  return (
    <footer className="bg-black">
      <Container className="py-14 lg:py-20">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <Logo className="h-14" />
            <p className="mt-5 max-w-xs text-[1.05rem] leading-relaxed text-[#b9beb8]">{t(settings.footerNote) || "AI employees on a monthly subscription, at work 24 hours a day."}</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-14 gap-y-3 sm:grid-cols-3">
            {LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="text-[1.05rem] text-[#c3c8c2] hover:text-[#32fa00]">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-14 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/15 pt-6 text-[1rem] text-[#8c968a]">
          <p>
            © {new Date().getFullYear()} {settings.brandName}
          </p>
          {location ? <p>{location}</p> : null}
          {settings.contactEmail ? (
            <a href={`mailto:${settings.contactEmail}`} className="hover:text-[#32fa00]">
              {settings.contactEmail}
            </a>
          ) : null}
          {socials.map((social) => (
            <a key={`${social.label}-${social.href}`} href={safeHref(social.href)} target="_blank" rel="noopener noreferrer" className="hover:text-[#32fa00]">
              {social.label}
            </a>
          ))}
        </div>
      </Container>
    </footer>
  );
}

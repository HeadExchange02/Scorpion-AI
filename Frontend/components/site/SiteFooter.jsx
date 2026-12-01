import Link from "next/link";
import { Mail, MapPin, ShieldCheck } from "lucide-react";
import { Container, Logo } from "@/components/ui";
import { safeHref, t } from "@/lib/format";

const EXPLORE = [
  { href: "/agents", label: "AI Agents" },
  { href: "/services", label: "Services" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/blog", label: "Insights" },
];
const COMPANY = [
  { href: "/about", label: "About" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/case-studies", label: "Case studies" },
  { href: "/contact", label: "Contact" },
];
const LEGAL = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export function SiteFooter({ settings }) {
  const year = new Date().getFullYear();
  const footerNote = t(settings.footerNote);
  const location = t(settings.location);
  const socials = (settings.socials ?? []).filter((social) => /^https:\/\//i.test(social.href ?? ""));

  return (
    <footer className="border-t border-white/[0.07] bg-[#04060d]">
      <Container className="py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#93a1b5]">AI agents, automation workflows and digital business systems.</p>
            {footerNote ? <p className="mt-3 max-w-xs text-[0.78rem] leading-relaxed text-[#6f7d92]">{footerNote}</p> : null}
            <div className="mt-5 space-y-2 text-[0.82rem] text-[#9aa8bd]">
              {settings.contactEmail ? (
                <a href={`mailto:${settings.contactEmail}`} className="flex items-center gap-2 hover:text-white">
                  <Mail size={14} aria-hidden /> {settings.contactEmail}
                </a>
              ) : null}
              {location ? (
                <p className="flex items-center gap-2">
                  <MapPin size={14} aria-hidden /> {location}
                </p>
              ) : null}
            </div>
          </div>
          <FooterColumn title="Explore" links={EXPLORE} />
          <FooterColumn title="Company" links={COMPANY} />
          <FooterColumn title="Legal" links={LEGAL} />
        </div>

        {socials.length > 0 ? (
          <div className="mt-10 flex flex-wrap gap-4 border-t border-white/5 pt-6 text-[0.8rem] text-[#9aa8bd]">
            {socials.map((social) => (
              <a key={`${social.label}-${social.href}`} href={safeHref(social.href)} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                {social.label}
              </a>
            ))}
          </div>
        ) : null}

        <div className="mt-8 flex flex-col gap-3 border-t border-white/5 pt-6 text-[0.75rem] text-[#6f7d92] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {settings.brandName}. All rights reserved.
          </p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck size={13} aria-hidden /> Staff access is restricted to a separate, private admin app.
          </p>
        </div>
      </Container>
    </footer>
  );
}

function FooterColumn({ title, links }) {
  return (
    <div>
      <p className="text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[#7d8ca3]">{title}</p>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-[0.86rem] text-[#a9b6c9] transition-colors hover:text-white">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

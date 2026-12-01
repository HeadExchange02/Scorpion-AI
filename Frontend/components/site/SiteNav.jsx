"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, UserRound, X } from "lucide-react";
import { cx } from "@/components/ui";

export function SiteNav({ links, ctaLabel }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isActive = (href) => pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive(link.href) ? "page" : undefined}
            className={cx("rounded-lg px-3 py-2 text-[0.84rem] font-medium transition-colors", isActive(link.href) ? "text-white" : "text-[#9aa8bd] hover:text-white")}
          >
            {link.label}
          </Link>
        ))}
      </nav>

      <div className="hidden items-center gap-2 lg:flex">
        <Link href="/portal" className={cx("inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[0.84rem] font-medium transition-colors", isActive("/portal") ? "text-white" : "text-[#9aa8bd] hover:text-white")}>
          <UserRound size={15} aria-hidden /> My agents
        </Link>
        <Link href="/contact" className="btn btn-primary text-[0.82rem]">
          {ctaLabel}
        </Link>
      </div>

      <div className="flex items-center gap-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#e2e8f0]"
        >
          {open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
        </button>
      </div>

      {open ? (
        <div id="mobile-nav" className="absolute left-0 right-0 top-full border-b border-white/10 bg-[#070b18]/98 px-5 pb-6 pt-3 backdrop-blur-xl lg:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {links.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className={cx("border-b border-white/5 py-3 text-[0.95rem]", isActive(link.href) ? "text-white" : "text-[#a9b6c9]")}>
                {link.label}
              </Link>
            ))}
            <Link href="/portal" onClick={() => setOpen(false)} className={cx("border-b border-white/5 py-3 text-[0.95rem]", isActive("/portal") ? "text-white" : "text-[#a9b6c9]")}>
              My agents / Sign in
            </Link>
          </nav>
          <Link href="/contact" onClick={() => setOpen(false)} className="btn btn-primary mt-5 w-full">
            {ctaLabel}
          </Link>
        </div>
      ) : null}
    </>
  );
}

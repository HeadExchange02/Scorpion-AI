"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { cx } from "@/components/ui";
import { AUTH_ENABLED } from "@/lib/features";

export function SiteNav({ links, ctaLabel }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const all = AUTH_ENABLED ? [...links, { href: "/portal", label: "My agents" }] : links;
  const isActive = (href) => pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const item = (link, className) => (
    <Link key={link.href} href={link.href} onClick={() => setOpen(false)} aria-current={isActive(link.href) ? "page" : undefined} className={cx("transition-colors hover:text-[#32fa00]", isActive(link.href) ? "text-[#32fa00]" : "text-white", className)}>
      {link.label}
    </Link>
  );

  return (
    <>
      <div className="hidden items-center gap-9 md:flex">
        <nav aria-label="Main" className="flex items-center gap-8">
          {all.map((link) => item(link, "text-[1.05rem]"))}
        </nav>
        <Link href="/hire" className="btn btn-primary">
          {ctaLabel}
        </Link>
      </div>

      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Close menu" : "Open menu"} className="-mr-2 inline-flex h-11 w-11 items-center justify-center text-white md:hidden">
        {open ? <X size={24} aria-hidden /> : <Menu size={24} aria-hidden />}
      </button>

      {open ? (
        <div id="mobile-nav" className="absolute left-0 right-0 top-full border-b border-white/15 bg-black px-5 pb-7 pt-2 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {all.map((link) => item(link, "border-b border-white/15 py-4 text-[1.5rem]"))}
          </nav>
          <Link href="/hire" onClick={() => setOpen(false)} className="btn btn-primary btn-lg mt-6 w-full">
            {ctaLabel}
          </Link>
        </div>
      ) : null}
    </>
  );
}

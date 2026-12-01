"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { cx } from "@/components/ui";
import { postJson } from "@/lib/client-api";

const LINKS = [
  { href: "/portal", label: "My agents", exact: true },
  { href: "/portal/runs", label: "Run history" },
  { href: "/portal/account", label: "Account & orders" },
];

export function PortalNav({ name }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const active = (link) => (link.exact ? pathname === link.href || pathname.startsWith("/portal/agents") : pathname.startsWith(link.href));

  async function signOut() {
    setPending(true);
    await postJson("/api/auth/sign-out");
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-4 sm:flex-row sm:items-center sm:justify-between">
      <nav aria-label="Portal" className="hide-scrollbar -mx-1 flex gap-1 overflow-x-auto">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active(link) ? "page" : undefined}
            className={cx("whitespace-nowrap rounded-lg px-3 py-2 text-[0.85rem] font-medium transition-colors", active(link) ? "bg-white/[0.07] text-white" : "text-[#9aa8bd] hover:text-white")}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-3 text-[0.82rem] text-[#9aa8bd]">
        <span className="truncate">Signed in as {name}</span>
        <button type="button" onClick={signOut} disabled={pending} className="btn btn-ghost px-3 py-1.5 text-[0.8rem]">
          <LogOut size={14} aria-hidden /> Sign out
        </button>
      </div>
    </div>
  );
}

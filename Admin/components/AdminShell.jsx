"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { Bot, ClipboardList, ExternalLink, FileText, Gauge, Image as ImageIcon, KeyRound, LayoutTemplate, Library, LogOut, Menu, Receipt, Settings, ShieldCheck, Users, UserCog } from "lucide-react";
import { api } from "@/lib/api";
import { COLLECTIONS } from "@/lib/fields";
import { Loading, ToastProvider, cx } from "@/components/ui";

const MeContext = createContext(null);
export const useMe = () => useContext(MeContext);
export const useCan = () => {
  const me = useMe();
  return (permission) => Boolean(me?.permissions?.includes(permission));
};

const NAV = [
  { href: "/", label: "Dashboard", icon: Gauge, permission: "content:read" },
  { href: "/leads", label: "Leads", icon: ClipboardList, permission: "leads:read" },
  { group: "Website" },
  { href: "/pages", label: "Pages & homepage", icon: LayoutTemplate, permission: "content:read" },
  ...Object.entries(COLLECTIONS).map(([key, config]) => ({ href: `/content/${key}`, label: config.label, icon: key === "posts" ? FileText : Library, permission: "content:read" })),
  { href: "/media", label: "Media", icon: ImageIcon, permission: "content:read" },
  { href: "/settings", label: "Site settings", icon: Settings, permission: "content:read" },
  { group: "Agents & customers" },
  { href: "/agents", label: "Agents", icon: Bot, permission: "content:read" },
  { href: "/customers", label: "Customers & access", icon: Users, permission: "customers:read" },
  { href: "/orders", label: "Orders", icon: Receipt, permission: "customers:read" },
  { group: "Security" },
  { href: "/team", label: "Team", icon: UserCog, permission: "team:write" },
  { href: "/audit", label: "Audit log", icon: ShieldCheck, permission: "audit:read" },
  { href: "/account", label: "My account", icon: KeyRound },
];

export function AdminShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api("/me")
      .then((json) => {
        if (json.data.mustChangePassword || !json.data.twoFactorEnabled) router.replace("/setup");
        else setMe(json.data);
      })
      .catch(setError);
  }, [router]);

  useEffect(() => setOpen(false), [pathname]);

  async function signOut() {
    await api("/api/admin-auth/sign-out", { method: "POST", body: {} }).catch(() => undefined);
    window.location.assign("/login");
  }

  if (error) {
    return (
      <div className="p-8">
        <div role="alert" className="alert alert-error alert-soft">
          {error.message}
        </div>
      </div>
    );
  }
  if (!me) return <Loading label="Checking your session…" />;

  const isActive = (href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const visible = NAV.filter((item) => item.group || !item.permission || me.permissions.includes(item.permission));
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  return (
    <MeContext.Provider value={me}>
      <ToastProvider>
        <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
          <aside className={cx("fixed inset-y-0 left-0 z-40 w-60 overflow-y-auto border-r border-base-content/10 bg-base-200/95 p-3 backdrop-blur transition-transform lg:static lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
            <Link href="/" className="mb-5 flex items-center gap-2 px-2 pt-2" aria-label="Scorpion admin home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/scorpion-logo.svg" alt="Scorpion" width={762} height={186} className="h-6 w-auto" />
              <span className="rounded-full border border-primary/40 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-primary">Admin</span>
            </Link>
            <nav aria-label="Admin" className="admin-nav">
              <ul className="menu menu-sm w-full p-0">
                {visible.map((item) =>
                  item.group ? (
                    <li key={item.group} className="menu-title mt-3 text-[0.65rem] uppercase tracking-wider">
                      {item.group}
                    </li>
                  ) : (
                    <li key={item.href}>
                      <Link href={item.href} className={cx(isActive(item.href) && "menu-active")} aria-current={isActive(item.href) ? "page" : undefined}>
                        <item.icon size={15} aria-hidden /> {item.label}
                      </Link>
                    </li>
                  ),
                )}
              </ul>
            </nav>
          </aside>
          {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} /> : null}

          <div className="min-w-0">
            <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-base-content/10 bg-black/80 px-4 py-2.5 backdrop-blur">
              <button type="button" className="btn btn-sm btn-ghost lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
                <Menu size={16} aria-hidden />
              </button>
              <div className="hidden text-xs text-base-content/50 lg:block">Separate staff session · two-factor protected</div>
              <div className="flex items-center gap-2">
                <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-ghost">
                  <ExternalLink size={14} aria-hidden /> View site
                </a>
                <span className="hidden text-right text-xs sm:block">
                  <span className="block font-medium text-white">{me.name}</span>
                  <span className="text-base-content/50">{me.role.replace("_", " ").toLowerCase()}</span>
                </span>
                <button type="button" className="btn btn-sm btn-outline border-base-content/20" onClick={signOut}>
                  <LogOut size={14} aria-hidden /> Sign out
                </button>
              </div>
            </header>
            <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
          </div>
        </div>
      </ToastProvider>
    </MeContext.Provider>
  );
}

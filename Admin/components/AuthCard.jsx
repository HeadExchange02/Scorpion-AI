import { ShieldCheck } from "lucide-react";

export function AuthCard({ title, subtitle, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-base-300 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2 text-sm font-semibold tracking-[0.18em] text-white">
          <ShieldCheck size={18} className="text-primary" aria-hidden />
          SCORPION AI <span className="text-primary">ADMIN</span>
        </div>
        <div className="card border border-base-content/10 bg-base-100">
          <div className="card-body">
            <h1 className="text-lg font-semibold text-white">{title}</h1>
            {subtitle ? <p className="text-sm text-base-content/60">{subtitle}</p> : null}
            <div className="mt-2">{children}</div>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-base-content/40">Staff only. Accounts are invite-only and two-factor authentication is required.</p>
      </div>
    </main>
  );
}

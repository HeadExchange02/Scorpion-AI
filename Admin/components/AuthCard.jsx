export function AuthCard({ title, subtitle, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-7 flex items-center justify-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/scorpion-logo.svg" alt="Scorpion" width={762} height={186} className="h-9 w-auto" />
          <span className="rounded-full border border-primary/40 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-primary">Admin</span>
        </div>
        <div className="card border border-base-content/10 bg-base-100/90 shadow-[0_0_80px_-30px_rgba(77,253,33,0.35)] backdrop-blur">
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

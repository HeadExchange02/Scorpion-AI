"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useMe } from "@/components/AdminShell";
import { PageHeader, useAction } from "@/components/ui";

export default function AccountPage() {
  const me = useMe();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [message, setMessage] = useState("");
  const { pending, run } = useAction();

  async function changePassword(event) {
    event.preventDefault();
    setMessage("");
    if (form.newPassword !== form.confirm) return setMessage("The new passwords do not match.");
    const { ok } = await run(() => api("/me/password", { method: "POST", body: { currentPassword: form.currentPassword, newPassword: form.newPassword } }), "Password changed. Other sessions were signed out.");
    if (ok) setForm({ currentPassword: "", newPassword: "", confirm: "" });
  }

  return (
    <>
      <PageHeader title="My account" description={me ? `${me.name} · ${me.email} · ${me.role.replace("_", " ").toLowerCase()}` : undefined} />
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={changePassword} className="card space-y-3 border border-base-content/10 bg-base-100 p-5">
          <h2 className="text-sm font-semibold text-white">Change password</h2>
          <div>
            <label className="field-label" htmlFor="a-current">
              Current password
            </label>
            <input id="a-current" type="password" autoComplete="current-password" required className="input input-sm w-full" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="a-new">
              New password (12+ characters)
            </label>
            <input id="a-new" type="password" autoComplete="new-password" required minLength={12} maxLength={128} className="input input-sm w-full" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="a-confirm">
              Repeat new password
            </label>
            <input id="a-confirm" type="password" autoComplete="new-password" required className="input input-sm w-full" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
          </div>
          {message ? <p className="text-sm text-error">{message}</p> : null}
          <button type="submit" className="btn btn-sm btn-primary" disabled={pending}>
            Change password
          </button>
        </form>
        <div className="card space-y-2 border border-base-content/10 bg-base-100 p-5 text-sm">
          <h2 className="font-semibold text-white">Two-factor authentication</h2>
          <p className="text-base-content/70">Two-factor is required for every staff account and cannot be turned off. If you lose your phone, use one of your backup codes to sign in, or ask a super admin to reset it.</p>
        </div>
      </div>
    </>
  );
}

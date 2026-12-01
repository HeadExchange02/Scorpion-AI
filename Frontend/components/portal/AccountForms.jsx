"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Notice } from "@/components/portal/Notice";
import { postJson } from "@/lib/client-api";

function useForm() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null); // { tone, text }
  return { pending, setPending, result, setResult };
}

export function ProfileForm({ me }) {
  const router = useRouter();
  const { pending, setPending, result, setResult } = useForm();

  async function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (name.length < 2) return setResult({ tone: "error", text: "Please enter your name." });
    setPending(true);
    const res = await postJson("/api/auth/update-user", { name, phone: String(form.get("phone") ?? "").trim().slice(0, 40), company: String(form.get("company") ?? "").trim().slice(0, 160) });
    setPending(false);
    setResult(res.ok ? { tone: "success", text: "Saved." } : { tone: "error", text: res.message });
    if (res.ok) router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-white">Profile</h2>
      {result ? <Notice tone={result.tone}>{result.text}</Notice> : null}
      <div>
        <label className="label" htmlFor="p-email">
          Email
        </label>
        <input id="p-email" className="field opacity-70" value={me.email} readOnly />
      </div>
      <div>
        <label className="label" htmlFor="p-name">
          Name
        </label>
        <input id="p-name" name="name" className="field" defaultValue={me.name} maxLength={120} autoComplete="name" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="p-phone">
            Phone
          </label>
          <input id="p-phone" name="phone" type="tel" className="field" defaultValue={me.phone ?? ""} maxLength={40} autoComplete="tel" />
        </div>
        <div>
          <label className="label" htmlFor="p-company">
            Company
          </label>
          <input id="p-company" name="company" className="field" defaultValue={me.company ?? ""} maxLength={160} autoComplete="organization" />
        </div>
      </div>
      <button type="submit" className="btn btn-secondary" disabled={pending}>
        {pending ? <Loader2 size={15} className="animate-spin" aria-hidden /> : null} Save profile
      </button>
    </form>
  );
}

export function PasswordForm() {
  const { pending, setPending, result, setResult } = useForm();

  async function onSubmit(event) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const currentPassword = String(form.get("current") ?? "");
    const newPassword = String(form.get("next") ?? "");
    if (newPassword.length < 10) return setResult({ tone: "error", text: "Use at least 10 characters for the new password." });
    if (newPassword !== String(form.get("confirm") ?? "")) return setResult({ tone: "error", text: "The new passwords do not match." });
    setPending(true);
    const res = await postJson("/api/auth/change-password", { currentPassword, newPassword, revokeOtherSessions: true });
    setPending(false);
    if (res.ok) {
      formEl.reset();
      setResult({ tone: "success", text: "Password changed. Other devices were signed out." });
    } else {
      setResult({ tone: "error", text: res.status === 400 || res.status === 401 ? "Your current password is not correct." : res.message });
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-white">Change password</h2>
      {result ? <Notice tone={result.tone}>{result.text}</Notice> : null}
      <div>
        <label className="label" htmlFor="pw-current">
          Current password
        </label>
        <input id="pw-current" name="current" type="password" className="field" autoComplete="current-password" maxLength={128} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="pw-next">
            New password
          </label>
          <input id="pw-next" name="next" type="password" className="field" autoComplete="new-password" minLength={10} maxLength={128} required />
        </div>
        <div>
          <label className="label" htmlFor="pw-confirm">
            Confirm new password
          </label>
          <input id="pw-confirm" name="confirm" type="password" className="field" autoComplete="new-password" maxLength={128} required />
        </div>
      </div>
      <button type="submit" className="btn btn-secondary" disabled={pending}>
        {pending ? <Loader2 size={15} className="animate-spin" aria-hidden /> : null} Change password
      </button>
    </form>
  );
}

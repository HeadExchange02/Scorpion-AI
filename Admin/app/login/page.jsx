"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState("password"); // password | totp | backup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function afterSignIn() {
    // The panel decides: password change and MFA setup come first if needed.
    const me = await api("/me", { redirectOn401: false }).catch(() => null);
    router.replace(me?.data && (me.data.mustChangePassword || !me.data.twoFactorEnabled) ? "/setup" : "/");
  }

  async function submitPassword(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const result = await api("/api/admin-auth/sign-in/email", { method: "POST", body: { email: email.trim().toLowerCase(), password }, redirectOn401: false });
      if (result?.twoFactorRedirect) {
        setStep("totp");
        setPassword("");
      } else {
        await afterSignIn();
      }
    } catch (err) {
      setError(err.status === 401 ? "Email or password is incorrect." : err.message);
    } finally {
      setPending(false);
    }
  }

  async function submitCode(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const path = step === "backup" ? "/api/admin-auth/two-factor/verify-backup-code" : "/api/admin-auth/two-factor/verify-totp";
      await api(path, { method: "POST", body: { code: code.trim() }, redirectOn401: false });
      await afterSignIn();
    } catch (err) {
      setError(err.status === 401 ? "That code is not valid. Check the time on your phone and try again." : err.message);
    } finally {
      setPending(false);
    }
  }

  if (step === "password") {
    return (
      <AuthCard title="Staff sign in" subtitle="Use the email and password from your invite.">
        <form onSubmit={submitPassword} className="space-y-3">
          {error ? (
            <div role="alert" className="alert alert-error alert-soft text-sm">
              {error}
            </div>
          ) : null}
          <div>
            <label className="field-label" htmlFor="email">
              Email
            </label>
            <input id="email" type="email" className="input w-full" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="password">
              Password
            </label>
            <input id="password" type="password" className="input w-full" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary w-full" disabled={pending}>
            {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null} Continue
          </button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Two-factor check" subtitle={step === "backup" ? "Enter one of your saved backup codes." : "Enter the 6-digit code from your authenticator app."}>
      <form onSubmit={submitCode} className="space-y-3">
        {error ? (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {error}
          </div>
        ) : null}
        <div>
          <label className="field-label" htmlFor="code">
            {step === "backup" ? "Backup code" : "Authentication code"}
          </label>
          <input
            id="code"
            className="input w-full font-mono tracking-widest"
            autoComplete="one-time-code"
            inputMode={step === "backup" ? "text" : "numeric"}
            pattern={step === "backup" ? undefined : "[0-9]{6}"}
            maxLength={step === "backup" ? 32 : 6}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null} Verify and sign in
        </button>
        <div className="flex justify-between text-xs">
          <button type="button" className="link link-hover text-base-content/60" onClick={() => { setStep(step === "backup" ? "totp" : "backup"); setCode(""); setError(""); }}>
            {step === "backup" ? "Use the authenticator app" : "Lost your phone? Use a backup code"}
          </button>
          <button type="button" className="link link-hover text-base-content/60" onClick={() => { setStep("password"); setCode(""); setError(""); }}>
            Start again
          </button>
        </div>
      </form>
    </AuthCard>
  );
}

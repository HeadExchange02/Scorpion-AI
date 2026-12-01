"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { Copy, Download, Loader2 } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { api } from "@/lib/api";

/**
 * First sign-in for staff: change the temporary password, then set up TOTP.
 * The API refuses every admin request until both are done.
 */
export default function SetupPage() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      const json = await api("/me");
      setMe(json.data);
      if (!json.data.mustChangePassword && json.data.twoFactorEnabled) router.replace("/");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return (
      <AuthCard title="Account setup">
        <div role="alert" className="alert alert-error alert-soft text-sm">
          {error}
        </div>
      </AuthCard>
    );
  }
  if (!me) {
    return (
      <AuthCard title="Account setup">
        <div className="flex items-center gap-2 text-sm text-base-content/60">
          <Loader2 size={16} className="animate-spin" aria-hidden /> Loading…
        </div>
      </AuthCard>
    );
  }
  if (me.mustChangePassword) return <ChangePassword onDone={load} />;
  if (!me.twoFactorEnabled) return <EnableMfa onDone={() => router.replace("/")} />;
  return null;
}

function ChangePassword({ onDone }) {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (form.newPassword.length < 12) return setError("Use at least 12 characters.");
    if (form.newPassword !== form.confirm) return setError("The two new passwords do not match.");
    setPending(true);
    try {
      await api("/me/password", { method: "POST", body: { currentPassword: form.currentPassword, newPassword: form.newPassword } });
      await onDone();
    } catch (err) {
      setError(err.fields?.newPassword ?? err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthCard title="Step 1 of 2: choose your own password" subtitle="Your invite came with a temporary password. Replace it with one only you know.">
      <form onSubmit={submit} className="space-y-3">
        {error ? (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {error}
          </div>
        ) : null}
        {[
          ["currentPassword", "Temporary (current) password", "current-password"],
          ["newPassword", "New password (12+ characters)", "new-password"],
          ["confirm", "Repeat new password", "new-password"],
        ].map(([key, label, autoComplete]) => (
          <div key={key}>
            <label className="field-label" htmlFor={key}>
              {label}
            </label>
            <input id={key} type="password" className="input w-full" autoComplete={autoComplete} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          </div>
        ))}
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null} Save password
        </button>
      </form>
    </AuthCard>
  );
}

function EnableMfa({ onDone }) {
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState(null); // { totpURI, backupCodes, qr, secret }
  const [code, setCode] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function start(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const result = await api("/api/admin-auth/two-factor/enable", { method: "POST", body: { password }, redirectOn401: false });
      const qr = await QRCode.toDataURL(result.totpURI, { margin: 1, width: 220 });
      setSetup({ ...result, qr, secret: new URL(result.totpURI).searchParams.get("secret") });
      setPassword("");
    } catch (err) {
      setError(err.status === 400 || err.status === 401 ? "Password is incorrect." : err.message);
    } finally {
      setPending(false);
    }
  }

  async function verify(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await api("/api/admin-auth/two-factor/verify-totp", { method: "POST", body: { code: code.trim() }, redirectOn401: false });
      onDone();
    } catch (err) {
      setError(err.status === 401 ? "That code is not valid. Check the time on your phone and try again." : err.message);
    } finally {
      setPending(false);
    }
  }

  const codesText = setup?.backupCodes?.join("\n") ?? "";

  if (!setup) {
    return (
      <AuthCard title="Step 2 of 2: turn on two-factor authentication" subtitle="Required for every staff account. You will need an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy…).">
        <form onSubmit={start} className="space-y-3">
          {error ? (
            <div role="alert" className="alert alert-error alert-soft text-sm">
              {error}
            </div>
          ) : null}
          <div>
            <label className="field-label" htmlFor="mfa-password">
              Confirm your password
            </label>
            <input id="mfa-password" type="password" className="input w-full" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary w-full" disabled={pending}>
            {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null} Show my QR code
          </button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Scan, save, confirm" subtitle="Scan the QR code with your authenticator app, save the backup codes, then enter the 6-digit code.">
      <div className="space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={setup.qr} alt="QR code for your authenticator app" width={220} height={220} className="mx-auto rounded-lg bg-white p-2" />
        <details className="text-xs text-base-content/60">
          <summary className="cursor-pointer">Can&apos;t scan? Enter this key manually</summary>
          <code className="mt-2 block break-all rounded bg-base-200 p-2 font-mono">{setup.secret}</code>
        </details>
        <div>
          <p className="field-label">Backup codes (each works once if you lose your phone)</p>
          <pre className="rounded-box bg-base-200 p-3 font-mono text-xs leading-6">{codesText}</pre>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-sm" onClick={() => navigator.clipboard?.writeText(codesText)}>
              <Copy size={14} aria-hidden /> Copy
            </button>
            <a className="btn btn-sm" download="scorpion-admin-backup-codes.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(codesText)}`}>
              <Download size={14} aria-hidden /> Download
            </a>
          </div>
          <label className="label mt-3 cursor-pointer gap-2 text-sm">
            <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={saved} onChange={(e) => setSaved(e.target.checked)} />I have saved my backup codes somewhere safe
          </label>
        </div>
        <form onSubmit={verify} className="space-y-3">
          {error ? (
            <div role="alert" className="alert alert-error alert-soft text-sm">
              {error}
            </div>
          ) : null}
          <div>
            <label className="field-label" htmlFor="totp">
              6-digit code from the app
            </label>
            <input id="totp" className="input w-full font-mono tracking-widest" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary w-full" disabled={pending || !saved}>
            {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null} Turn on two-factor
          </button>
        </form>
      </div>
    </AuthCard>
  );
}

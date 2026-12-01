"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Notice } from "@/components/portal/Notice";
import { postJson, safeNext } from "@/lib/client-api";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({ id, label, error, hint, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} name={id} className="field" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props} />
      {hint && !error ? <p className="mt-1 text-[0.74rem] text-[#7d8ca3]">{hint}</p> : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-[0.76rem] text-[#fca5a5]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Submit({ pending, children }) {
  return (
    <button type="submit" className="btn btn-primary w-full" disabled={pending}>
      {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

function Card({ title, intro, children, footer }) {
  return (
    <div className="mx-auto w-full max-w-md">
      <div className="card p-6 sm:p-7">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">{title}</h1>
        {intro ? <p className="mt-2 text-[0.9rem] leading-relaxed text-[#9aa8bd]">{intro}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
      {footer ? <p className="mt-5 text-center text-[0.85rem] text-[#9aa8bd]">{footer}</p> : null}
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});

  async function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const fieldErrors = {};
    if (!EMAIL.test(email)) fieldErrors.email = "Enter a valid email address.";
    if (!password) fieldErrors.password = "Enter your password.";
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return;
    setPending(true);
    setError("");
    const res = await postJson("/api/auth/sign-in/email", { email, password, rememberMe: true });
    if (!res.ok) {
      setPending(false);
      setError(res.status === 401 ? "Email or password is not correct." : res.message);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <Card
      title="Sign in"
      intro="Use the email and password for your Scorpion AI account."
      footer={
        <>
          New here?{" "}
          <Link href={`/signup${next !== "/portal" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-[#c2b4ff] hover:text-white">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {params.get("reset") === "1" ? <Notice tone="success">Your password was changed. Sign in with the new one.</Notice> : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" maxLength={200} required error={errors.email} />
        <Field id="password" label="Password" type="password" autoComplete="current-password" maxLength={128} required error={errors.password} />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-[0.8rem] text-[#9aa8bd] hover:text-white">
            Forgot password?
          </Link>
        </div>
        <Submit pending={pending}>Sign in</Submit>
      </form>
    </Card>
  );
}

export function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});

  async function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    const fieldErrors = {};
    if (name.length < 2) fieldErrors.name = "Please tell us your name.";
    if (!EMAIL.test(email)) fieldErrors.email = "Enter a valid email address.";
    if (password.length < 10) fieldErrors.password = "Use at least 10 characters.";
    if (confirm !== password) fieldErrors.confirm = "The passwords do not match.";
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return;
    setPending(true);
    setError("");
    const res = await postJson("/api/auth/sign-up/email", { name, email, password });
    if (!res.ok) {
      setPending(false);
      setError(res.code === "USER_ALREADY_EXISTS" || res.status === 422 ? "An account with this email already exists. Try signing in." : res.message);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <Card
      title="Create your account"
      intro="One account for buying and running your Scorpion AI agents."
      footer={
        <>
          Already have an account?{" "}
          <Link href={`/login${next !== "/portal" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-[#c2b4ff] hover:text-white">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field id="name" label="Your name" autoComplete="name" maxLength={120} required error={errors.name} />
        <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" maxLength={200} required error={errors.email} />
        <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required error={errors.password} hint="At least 10 characters." />
        <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password" maxLength={128} required error={errors.confirm} />
        <Submit pending={pending}>Create account</Submit>
        <p className="text-[0.74rem] leading-relaxed text-[#6f7d92]">
          By creating an account you agree to our{" "}
          <Link href="/terms" className="underline hover:text-white">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline hover:text-white">
            privacy policy
          </Link>
          .
        </p>
      </form>
    </Card>
  );
}

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (!EMAIL.test(email)) return setError("Enter a valid email address.");
    setPending(true);
    setError("");
    const res = await postJson("/api/auth/request-password-reset", { email, redirectTo: `${window.location.origin}/reset-password` });
    setPending(false);
    // Same message whether or not the email exists, so accounts cannot be guessed.
    if (res.ok || res.status === 400 || res.status === 404) setSent(true);
    else setError(res.message);
  }

  return (
    <Card title="Reset your password" intro="Enter your account email. If it is registered, we will send a reset link." footer={<Link href="/login" className="font-semibold text-[#c2b4ff] hover:text-white">Back to sign in</Link>}>
      {sent ? (
        <Notice tone="success">If an account exists for that email, a reset link is on its way. The link works for one hour.</Notice>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" maxLength={200} required />
          <Submit pending={pending}>Send reset link</Submit>
        </form>
      )}
    </Card>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(params.get("error") ? "This reset link is invalid or has expired. Ask for a new one." : "");

  async function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 10) return setError("Use at least 10 characters.");
    if (password !== String(form.get("confirm") ?? "")) return setError("The passwords do not match.");
    setPending(true);
    setError("");
    const res = await postJson("/api/auth/reset-password", { newPassword: password, token });
    if (!res.ok) {
      setPending(false);
      setError(res.status === 400 ? "This reset link is invalid or has expired. Ask for a new one." : res.message);
      return;
    }
    router.replace("/login?reset=1");
  }

  if (!token) {
    return (
      <Card title="Reset link needed" footer={<Link href="/forgot-password" className="font-semibold text-[#c2b4ff] hover:text-white">Ask for a new link</Link>}>
        <Notice tone="warning">{error || "Open the link from your reset email to choose a new password."}</Notice>
      </Card>
    );
  }

  return (
    <Card title="Choose a new password">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field id="password" label="New password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required hint="At least 10 characters." />
        <Field id="confirm" label="Confirm new password" type="password" autoComplete="new-password" maxLength={128} required />
        <Submit pending={pending}>Save new password</Submit>
      </form>
    </Card>
  );
}

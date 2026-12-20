"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { AlertTriangle, CheckCircle2, Loader2, Send, ShieldCheck } from "lucide-react";

const TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

const BUDGETS = [
  ["", "Not sure yet"],
  ["under-1k", "Under $1,000"],
  ["1k-3k", "$1,000 – $3,000"],
  ["3k-8k", "$3,000 – $8,000"],
  ["8k-plus", "$8,000+"],
];

/** Client-side checks mirror the API's Zod schema; the API validates again. */
function check(values) {
  const errors = {};
  if (values.name.trim().length < 2) errors.name = "Please tell us your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (values.message.trim().length < 10) errors.message = "Please add a little more detail.";
  if (!values.consent) errors.consent = "Please accept the privacy note before sending.";
  return errors;
}

export function LeadForm({ services, agents, defaultAgentSlug = "", defaultService = "", source = "contact", contactEmail = "", defaultMessage = "" }) {
  const mountedAt = useRef(0);
  const [status, setStatus] = useState("idle"); // idle | sending | success | error
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});
  const [captchaToken, setCaptchaToken] = useState("");
  // Until the script is running, a submit would be a plain GET that puts the answers in the URL.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    mountedAt.current = Date.now();
    setReady(true);
    window.onScorpionTurnstile = (token) => setCaptchaToken(token);
    return () => {
      delete window.onScorpionTurnstile;
    };
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      company: String(form.get("company") ?? ""),
      service: String(form.get("service") ?? ""),
      agentSlug: String(form.get("agentSlug") ?? ""),
      budget: String(form.get("budget") ?? ""),
      message: String(form.get("message") ?? ""),
      consent: form.get("consent") === "on",
      website: String(form.get("website") ?? ""),
    };
    const clientErrors = check(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      setStatus("error");
      setMessage("Please complete the required fields.");
      return;
    }
    if (TURNSTILE_KEY && !captchaToken) {
      setStatus("error");
      setMessage("Please complete the human check.");
      return;
    }

    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, consent: true, locale: "en", source, elapsedMs: mountedAt.current ? Date.now() - mountedAt.current : 0, captchaToken }),
      });
      if (res.ok) {
        setStatus("success");
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (res.status === 429) {
        setMessage("Too many enquiries from this connection. Please try again later.");
      } else {
        setErrors(body?.error?.details?.fields ?? {});
        setMessage(body?.error?.message || "Something went wrong. Please try again or email us directly.");
      }
      setStatus("error");
      window.turnstile?.reset?.();
      setCaptchaToken("");
    } catch {
      setStatus("error");
      setMessage("We could not reach the server. Check your connection and try again.");
    }
  }

  if (status === "success") {
    return (
      <div role="status" aria-live="polite" className="card flex flex-col items-start gap-3 border-[rgba(52,211,153,0.35)] p-6">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(16,185,129,0.16)] text-[#6ee7b7]">
          <CheckCircle2 size={20} aria-hidden />
        </span>
        <h3 className="text-lg font-semibold text-white">Request received. We will reply within one business day.</h3>
        <p className="text-sm leading-relaxed text-[#a9b0a7]">We have your details and will write to your email.</p>
        {contactEmail ? (
          <a href={`mailto:${contactEmail}`} className="text-sm font-medium text-[#8ffb74] hover:text-white">
            {contactEmail}
          </a>
        ) : null}
      </div>
    );
  }

  const pending = status === "sending";

  return (
    <form onSubmit={onSubmit} className="card p-5 sm:p-6" noValidate>
      <div className="hidden" aria-hidden>
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {status === "error" && message ? (
        <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-[rgba(248,113,113,0.35)] bg-[rgba(248,113,113,0.08)] p-3 text-[1rem] text-[#fecaca]">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span>{message}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" htmlFor="name" error={errors.name}>
          <input id="name" name="name" type="text" required autoComplete="name" maxLength={120} className="field" aria-invalid={Boolean(errors.name)} />
        </Field>
        <Field label="Work email" htmlFor="email" error={errors.email}>
          <input id="email" name="email" type="email" required autoComplete="email" inputMode="email" maxLength={200} className="field" aria-invalid={Boolean(errors.email)} />
        </Field>
        <Field label="Phone / WhatsApp (optional)" htmlFor="phone" error={errors.phone}>
          <input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={40} className="field" />
        </Field>
        <Field label="Company (optional)" htmlFor="company" error={errors.company}>
          <input id="company" name="company" type="text" autoComplete="organization" maxLength={160} className="field" />
        </Field>
        <Field label="What do you need?" htmlFor="service" error={errors.service}>
          <select id="service" name="service" className="field" defaultValue={defaultService}>
            <option value="">General enquiry</option>
            {services.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Agent (optional)" htmlFor="agentSlug" error={errors.agentSlug}>
          <select id="agentSlug" name="agentSlug" className="field" defaultValue={defaultAgentSlug}>
            <option value="">Select an agent</option>
            {agents.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Budget range (optional)" htmlFor="budget" error={errors.budget} full>
          <select id="budget" name="budget" className="field" defaultValue="">
            {BUDGETS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="What work should the agent do?" htmlFor="message" hint="Share the workflow, the tools you use, and the outcome you want." error={errors.message} full>
          <textarea id="message" defaultValue={defaultMessage} name="message" required rows={5} maxLength={4000} className="field resize-y" aria-invalid={Boolean(errors.message)} />
        </Field>
      </div>

      <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-[1rem] leading-relaxed text-[#a9b0a7]">
        <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-transparent accent-[#4dfd21]" />
        <span>
          I agree to be contacted about this enquiry and accept the{" "}
          <a href="/privacy" className="text-[#8ffb74] underline decoration-[rgba(143,251,116,0.4)]">
            privacy notice
          </a>
          .
        </span>
      </label>
      {errors.consent ? <p className="mt-1 text-[0.95rem] text-[#fca5a5]">{errors.consent}</p> : null}

      {TURNSTILE_KEY ? (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
          <div className="cf-turnstile mt-4" data-sitekey={TURNSTILE_KEY} data-theme="dark" data-callback="onScorpionTurnstile" />
        </>
      ) : null}

      <button type="submit" disabled={pending || !ready} className="btn btn-primary mt-5 w-full sm:w-auto">
        {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Send size={16} aria-hidden />}
        {pending ? "Sending…" : "Send request"}
      </button>

      <p className="mt-3 flex items-center gap-1.5 text-[0.95rem] text-[#7c877a]">
        <ShieldCheck size={13} aria-hidden />
        Your details are never sold.
      </p>
    </form>
  );
}

function Field({ label, htmlFor, hint, error, children, full = false }) {
  return (
    <div className={full ? "sm:col-span-2" : undefined}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-[0.95rem] text-[#7c877a]">{hint}</p> : null}
      {error ? <p className="mt-1 text-[0.95rem] text-[#fca5a5]">{error}</p> : null}
    </div>
  );
}

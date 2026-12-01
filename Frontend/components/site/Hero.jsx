import { Bot, Check, Clock3, Globe2, ShieldCheck, Sparkles } from "lucide-react";
import { ButtonLink, Container } from "@/components/ui";
import { t } from "@/lib/format";

export function Hero({ section }) {
  const heading = t(section.heading) || "Your Business. Powered by AI Agents.";
  const [first = heading, ...rest] = heading.split(". ");
  const remainder = rest.join(". ");
  const eyebrow = t(section.eyebrow);
  const note = t(section.note);

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="circuit-grid absolute inset-0" />
      <div aria-hidden className="absolute -top-32 left-1/2 h-[26rem] w-[46rem] -translate-x-1/2 rounded-full bg-[rgba(124,92,255,0.22)] blur-[110px]" />
      <Container className="relative grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:py-20">
        <div>
          {eyebrow ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-[rgba(164,140,255,0.34)] bg-[rgba(124,92,255,0.12)] px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#c9bcff]">
              <Sparkles size={12} aria-hidden />
              {eyebrow}
            </span>
          ) : null}

          <h1 className="mt-6 text-balance text-[clamp(2.3rem,5.4vw,3.9rem)] font-semibold leading-[1.04] tracking-[-0.03em]">
            {remainder ? (
              <>
                <span className="text-[#f7f9fd]">{first}.</span> <span className="text-gradient">{remainder}</span>
              </>
            ) : (
              <span className="text-gradient">{heading}</span>
            )}
          </h1>

          <p className="mt-5 max-w-xl text-[1rem] leading-relaxed text-[#a3b0c4] sm:text-[1.06rem]">{t(section.body)}</p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ButtonLink href={section.primaryCta?.href || "/contact"} className="!px-5 !py-3">
              {t(section.primaryCta?.label) || "Build Your AI System"}
            </ButtonLink>
            <ButtonLink href={section.secondaryCta?.href || "/agents"} variant="secondary" className="!px-5 !py-3">
              {t(section.secondaryCta?.label) || "Explore AI Agents"}
            </ButtonLink>
          </div>

          <div className="mt-7 grid max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-3">
            <TrustItem icon={<Clock3 size={14} aria-hidden />} label="One business day reply" />
            <TrustItem icon={<ShieldCheck size={14} aria-hidden />} label="Human approval built in" />
            <TrustItem icon={<Globe2 size={14} aria-hidden />} label="Remote-first delivery" />
          </div>

          {note ? <p className="mt-5 max-w-xl text-[0.75rem] leading-relaxed text-[#6f7d92]">{note}</p> : null}
        </div>

        <HeroConsole />
      </Container>
    </section>
  );
}

function TrustItem({ icon, label }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-2 text-[0.74rem] text-[#a9b6c9]">
      <span className="text-[#a48cff]" aria-hidden>
        {icon}
      </span>
      {label}
    </div>
  );
}

const STEPS = [
  { title: "New enquiry", meta: "Web form · consent recorded", state: "Done", done: true },
  { title: "Qualify and route", meta: "Lead inbox → sales", state: "Done", done: true },
  { title: "Draft the reply", meta: "Needs your approval before sending", state: "Review", done: false },
  { title: "Update the CRM", meta: "Every step written to the audit log", state: "Queued", done: false },
];

function HeroConsole() {
  return (
    <div className="relative">
      <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-[radial-gradient(circle_at_70%_20%,rgba(124,92,255,0.28),transparent_65%)] blur-2xl" />
      <div className="card relative overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[rgba(164,140,255,0.32)] bg-[rgba(124,92,255,0.16)] text-[#c9bcff]">
              <Bot size={14} aria-hidden />
            </span>
            <div>
              <p className="text-[0.78rem] font-semibold text-white">Scorpion Core</p>
              <p className="text-[0.62rem] uppercase tracking-[0.14em] text-[#6f7d92]">Interface concept</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(52,211,153,0.3)] bg-[rgba(16,185,129,0.1)] px-2 py-0.5 text-[0.62rem] font-semibold text-[#86efac]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" aria-hidden />
            Inbox flow
          </span>
        </div>

        <div className="space-y-2.5 p-4">
          {STEPS.map((step, index) => (
            <div key={step.title} className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-[rgba(5,8,18,0.55)] p-3">
              <span
                className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[0.65rem] font-semibold ${
                  step.done ? "border-[rgba(52,211,153,0.35)] bg-[rgba(16,185,129,0.14)] text-[#6ee7b7]" : "border-[rgba(164,140,255,0.35)] bg-[rgba(124,92,255,0.14)] text-[#c9bcff]"
                }`}
              >
                {step.done ? <Check size={12} aria-hidden /> : index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[0.8rem] font-medium text-[#e8edf5]">{step.title}</p>
                <p className="mt-0.5 text-[0.7rem] leading-relaxed text-[#7d8ca3]">{step.meta}</p>
              </div>
              <span className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wide ${step.done ? "border-[rgba(52,211,153,0.25)] text-[#6ee7b7]" : "border-[rgba(148,163,184,0.24)] text-[#93a1b5]"}`}>{step.state}</span>
            </div>
          ))}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="text-[0.62rem] uppercase tracking-[0.12em] text-[#6f7d92]">Human control</p>
              <p className="mt-1 text-[0.78rem] font-medium text-[#dbe3ef]">Outbound needs approval</p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="text-[0.62rem] uppercase tracking-[0.12em] text-[#6f7d92]">Evidence</p>
              <p className="mt-1 text-[0.78rem] font-medium text-[#dbe3ef]">Every step logged</p>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-4 -left-3 hidden rounded-xl border border-[rgba(164,140,255,0.32)] bg-[#0b1022]/95 px-3 py-2 shadow-xl backdrop-blur sm:block">
        <p className="text-[0.62rem] uppercase tracking-[0.12em] text-[#8b9ab1]">Available now</p>
        <p className="text-[0.78rem] font-semibold text-white">Scorpion Core</p>
      </div>
    </div>
  );
}

import Link from "next/link";
import { ArrowUpRight, Check, CircleDashed } from "lucide-react";
import { safeHref } from "@/lib/format";

export function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function Container({ children, className }) {
  return <div className={cx("container-site", className)}>{children}</div>;
}

export function ButtonLink({ href, children, variant = "primary", className, external, ...rest }) {
  const classes = cx("btn", `btn-${variant}`, className);
  const target = safeHref(href);
  if (external || /^https:\/\//i.test(target)) {
    return (
      <a href={target} className={classes} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  if (/^(mailto|tel):/i.test(target)) {
    return (
      <a href={target} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <Link href={target} className={classes} {...rest}>
      {children}
    </Link>
  );
}

export function Eyebrow({ children }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[rgba(164,140,255,0.32)] bg-[rgba(124,92,255,0.1)] px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#c2b4ff]">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#a48cff]" />
      {children}
    </span>
  );
}

export function SectionHeading({ eyebrow, title, body, align = "left", action }) {
  return (
    <div className={cx("flex flex-col gap-5", align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between")}>
      <div className={cx("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        {title ? <h2 className="mt-4 text-balance text-3xl font-semibold leading-[1.12] tracking-[-0.02em] text-[#f4f7fc] sm:text-4xl">{title}</h2> : null}
        {body ? <p className="mt-4 text-[0.98rem] leading-relaxed text-[#9aa8bd]">{body}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Section({ children, id, className }) {
  return (
    <section id={id} className={cx("relative border-t border-white/5 py-16 sm:py-20", className)}>
      <Container>{children}</Container>
    </section>
  );
}

const TONES = {
  neutral: "border-[rgba(148,163,184,0.28)] bg-white/5 text-[#cbd5e1]",
  violet: "border-[rgba(164,140,255,0.4)] bg-[rgba(124,92,255,0.14)] text-[#cdc0ff]",
  success: "border-[rgba(52,211,153,0.35)] bg-[rgba(16,185,129,0.12)] text-[#86efac]",
  muted: "border-[rgba(148,163,184,0.22)] bg-transparent text-[#93a1b5]",
  warning: "border-[rgba(251,191,36,0.35)] bg-[rgba(251,191,36,0.1)] text-[#fcd34d]",
};

export function Badge({ children, tone = "neutral" }) {
  return <span className={cx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold tracking-wide", TONES[tone])}>{children}</span>;
}

export function AvailabilityBadge({ available }) {
  return available ? (
    <Badge tone="success">
      <Check size={12} aria-hidden /> Available
    </Badge>
  ) : (
    <Badge tone="warning">
      <CircleDashed size={12} aria-hidden /> Coming soon
    </Badge>
  );
}

const WORK_KINDS = { client: "Client project", internal: "Internal build", demo: "Demo / concept" };
export function WorkKindBadge({ kind }) {
  return <Badge tone={kind === "client" ? "violet" : "muted"}>{WORK_KINDS[kind] ?? WORK_KINDS.demo}</Badge>;
}

export function ArrowLink({ href, children, external, className }) {
  const content = (
    <span className={cx("inline-flex items-center gap-1.5 text-sm font-semibold text-[#c2b4ff] transition-colors hover:text-white", className)}>
      {children}
      <ArrowUpRight size={15} aria-hidden />
    </span>
  );
  if (external) {
    return (
      <a href={safeHref(href)} target="_blank" rel="noopener noreferrer">
        {content}
      </a>
    );
  }
  return <Link href={safeHref(href)}>{content}</Link>;
}

export function Prose({ blocks, className }) {
  return (
    <div className={cx("prose-site", className)}>
      {blocks.map((block, index) => (block.type === "heading" ? <h2 key={`h-${index}`}>{block.text}</h2> : <p key={`p-${index}`}>{block.text}</p>))}
    </div>
  );
}

export function CheckList({ items, tone = "success", className }) {
  const color = tone === "violet" ? "text-[#a48cff]" : "text-[#6ee7b7]";
  return (
    <ul className={cx("space-y-2.5", className)}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-[0.88rem] text-[#b6c2d4]">
          <Check size={15} className={cx("mt-0.5 shrink-0", color)} aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function NumberedSteps({ steps }) {
  return (
    <ol className="mt-4 space-y-3">
      {steps.map((step, index) => (
        <li key={step} className="flex gap-3 rounded-xl border border-white/[0.07] p-3.5">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[rgba(164,140,255,0.35)] bg-[rgba(124,92,255,0.14)] text-[0.7rem] font-semibold text-[#c9bcff]">{index + 1}</span>
          <p className="text-[0.87rem] leading-relaxed text-[#a9b6c9]">{step}</p>
        </li>
      ))}
    </ol>
  );
}

export function Logo({ compact = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden focusable="false">
        <defs>
          <linearGradient id="scorpion-mark" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f8fafc" />
            <stop offset="0.55" stopColor="#b9c2d3" />
            <stop offset="1" stopColor="#8b6dff" />
          </linearGradient>
        </defs>
        <path d="M16 2.6 27.4 9v14L16 29.4 4.6 23V9Z" fill="rgba(124,92,255,0.12)" stroke="url(#scorpion-mark)" strokeWidth="1.3" />
        <path d="M11 12.4c-2.6.4-4.1 2.1-4.1 4.4 0 2.9 2.5 4.9 5.9 4.9h2.1m6.4-9.3c2.6.4 4.1 2.1 4.1 4.4 0 2.9-2.5 4.9-5.9 4.9h-1.4" fill="none" stroke="url(#scorpion-mark)" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="10.3" cy="11.6" r="2.1" fill="none" stroke="url(#scorpion-mark)" strokeWidth="1.5" />
        <circle cx="21.8" cy="16.9" r="2.1" fill="none" stroke="url(#scorpion-mark)" strokeWidth="1.5" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-[1.02rem] font-semibold tracking-[0.14em] text-[#eef2f8]">
          SCORPION<span className="text-[#a48cff]"> AI</span>
        </span>
        {compact ? null : <span className="mt-1 text-[0.55rem] font-medium uppercase tracking-[0.24em] text-[#7d8ca3]">AI business systems</span>}
      </span>
    </span>
  );
}

/** One look for "nothing here yet" across the site and portal. */
export function EmptyState({ icon: Icon, title, body, action, className }) {
  return (
    <div className={cx("card flex flex-col items-start gap-3 p-6 sm:p-7", className)}>
      {Icon ? (
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[rgba(164,140,255,0.3)] bg-[rgba(124,92,255,0.12)] text-[#c2b4ff]">
          <Icon size={18} aria-hidden />
        </span>
      ) : null}
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      {body ? <p className="max-w-lg text-[0.9rem] leading-relaxed text-[#9aa8bd]">{body}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

/** Loading placeholder blocks (shimmer is disabled for reduced motion). */
export function SkeletonBlock({ className }) {
  return <div aria-hidden className={cx("skeleton rounded-xl", className)} />;
}

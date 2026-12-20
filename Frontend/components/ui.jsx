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
  return <p className="text-[1rem] text-[#32fa00]">{children}</p>;
}

export function SectionHeading({ eyebrow, title, body, align = "left", action }) {
  return (
    <div className={cx("flex flex-col gap-5", align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between")}>
      <div className={cx("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        {title ? <h2 className="mt-4 text-balance text-3xl font-semibold leading-[1.12] tracking-[-0.02em] text-[#f8f8f8] sm:text-4xl">{title}</h2> : null}
        {body ? <p className="mt-4 text-[0.98rem] leading-relaxed text-[#a9b0a7]">{body}</p> : null}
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
  neutral: "border-[rgba(163,170,162,0.28)] bg-white/5 text-[#d5d8d4]",
  violet: "border-[rgba(143,251,116,0.4)] bg-[rgba(77,253,33,0.14)] text-[#8ffb74]",
  success: "border-[rgba(52,211,153,0.35)] bg-[rgba(16,185,129,0.12)] text-[#86efac]",
  muted: "border-[rgba(163,170,162,0.22)] bg-transparent text-[#a1a99f]",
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
    <span className={cx("inline-flex items-center gap-1.5 text-sm font-semibold text-[#8ffb74] transition-colors hover:text-white", className)}>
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
  const color = tone === "violet" ? "text-[#8ffb74]" : "text-[#6ee7b7]";
  return (
    <ul className={cx("space-y-2.5", className)}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-[0.88rem] text-[#c3c8c2]">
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
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[rgba(143,251,116,0.35)] bg-[rgba(77,253,33,0.14)] text-[0.7rem] font-semibold text-[#8ffb74]">{index + 1}</span>
          <p className="text-[0.87rem] leading-relaxed text-[#b7bcb6]">{step}</p>
        </li>
      ))}
    </ol>
  );
}

/** The supplied scorpion logo (vector). */
export function Logo({ className = "h-8" }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/scorpion-logo.svg" alt="Scorpion" width={762} height={186} className={cx("w-auto", className)} />;
}

/** One look for "nothing here yet" across the site and portal. */
export function EmptyState({ icon: Icon, title, body, action, className }) {
  return (
    <div className={cx("card flex flex-col items-start gap-3 p-6 sm:p-7", className)}>
      {Icon ? (
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[rgba(143,251,116,0.3)] bg-[rgba(77,253,33,0.12)] text-[#8ffb74]">
          <Icon size={18} aria-hidden />
        </span>
      ) : null}
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      {body ? <p className="max-w-lg text-[0.9rem] leading-relaxed text-[#a9b0a7]">{body}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

/** Loading placeholder blocks (shimmer is disabled for reduced motion). */
export function SkeletonBlock({ className }) {
  return <div aria-hidden className={cx("skeleton rounded-xl", className)} />;
}

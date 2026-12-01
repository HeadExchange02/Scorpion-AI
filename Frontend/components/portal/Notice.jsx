import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cx } from "@/components/ui";

const TONES = {
  error: ["border-[rgba(248,113,113,0.35)] bg-[rgba(248,113,113,0.08)] text-[#fecaca]", AlertTriangle],
  success: ["border-[rgba(52,211,153,0.35)] bg-[rgba(16,185,129,0.1)] text-[#bbf7d0]", CheckCircle2],
  warning: ["border-[rgba(251,191,36,0.32)] bg-[rgba(251,191,36,0.08)] text-[#fde68a]", AlertTriangle],
  info: ["border-[rgba(164,140,255,0.32)] bg-[rgba(124,92,255,0.1)] text-[#d6ccff]", Info],
};

export function Notice({ tone = "info", children, className }) {
  const [classes, Icon] = TONES[tone] ?? TONES.info;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex items-start gap-2.5 rounded-xl border p-3.5 text-[0.86rem] leading-relaxed", classes, className)}>
      <Icon size={16} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

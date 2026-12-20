import Link from "next/link";
import { Check } from "lucide-react";
import { cx } from "@/components/ui";
import { HIRE_PLANS } from "@/lib/plans";

export function Plans() {
  return (
    <div className="grid overflow-hidden rounded-lg border border-white/15 lg:grid-cols-3">
      {HIRE_PLANS.map((plan) => (
        <div key={plan.key} className={cx("flex flex-col p-7 sm:p-9", plan.featured && "bg-[#32fa00] text-black")}>
          <h3 className="text-[2rem] leading-none">{plan.name}</h3>
          <p className={cx("mt-3 text-[1.1rem]", plan.featured ? "text-black" : "text-[#c3c8c2]")}>{plan.line}</p>
          <p className="mt-7 text-[1.35rem]">{plan.price ? `${plan.price} a month` : "Quoted monthly"}</p>
          <ul className="mt-6 flex-1 space-y-3 text-[1.05rem]">
            {plan.features.map((feature) => (
              <li key={feature} className="flex gap-2.5">
                <Check size={19} aria-hidden className={cx("mt-1 shrink-0", !plan.featured && "text-[#32fa00]")} />
                {feature}
              </li>
            ))}
          </ul>
          <Link href={`/hire?plan=${plan.key}#request`} className={cx("btn btn-lg mt-9", plan.featured ? "btn-dark" : "btn-secondary")}>
            Choose {plan.name}
          </Link>
        </div>
      ))}
    </div>
  );
}

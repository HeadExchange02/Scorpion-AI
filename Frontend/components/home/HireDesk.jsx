"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { cx } from "@/components/ui";
import { t, tl } from "@/lib/format";

const isReady = (agent) => agent.availability === "available";

/** The staff list: choose an agent on the left, its 3D staff badge turns on the right. */
export function HireDesk({ agents, selected = "", as: Name = "h3" }) {
  const [index, setIndex] = useState(() => Math.max(0, agents.findIndex((item) => item.slug === selected)));
  const badge = useRef(null);
  if (!agents.length) return <p className="text-[1.1rem] text-[#b9beb8]">The staff list is being updated. Contact us and we will tell you who is available.</p>;
  const agent = agents[Math.min(index, agents.length - 1)];

  function tilt(event) {
    if (event.pointerType === "touch") return;
    const box = event.currentTarget.getBoundingClientRect();
    badge.current.style.setProperty("--ry", `${((event.clientX - box.left) / box.width - 0.5) * 34}deg`);
    badge.current.style.setProperty("--rx", `${(0.5 - (event.clientY - box.top) / box.height) * 22}deg`);
  }
  function rest() {
    badge.current.style.removeProperty("--ry");
    badge.current.style.removeProperty("--rx");
  }

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
      <ul className="border-t border-white/15">
        {agents.map((item, i) => {
          const active = item === agent;
          return (
            <li key={item.slug} className="border-b border-white/15">
              <button type="button" aria-pressed={active} onClick={() => setIndex(i)} onMouseEnter={() => setIndex(i)} className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left">
                <span className={cx("text-[1.35rem] leading-tight transition duration-200 sm:text-[1.9rem]", active ? "translate-x-2 text-[#32fa00]" : "text-white")}>{item.name}</span>
                <span className="flex shrink-0 items-center gap-2 text-[0.95rem] text-[#b9beb8]">
                  <span aria-hidden className={cx("status rounded-full", isReady(item) ? "bg-[#32fa00]" : "bg-[#6c736b]")} />
                  {isReady(item) ? "Ready now" : "Coming soon"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="badge-space lg:sticky lg:top-20" onPointerMove={tilt} onPointerLeave={rest}>
        <div aria-hidden className="badge-strap" />
        <article ref={badge} className="badge-card" aria-live="polite">
          <div key={agent.slug} className="badge-turn">
            <div className="flex items-center justify-between bg-[#32fa00] px-6 py-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/scorpion-mark-black.svg" alt="" width={224} height={137} className="h-14 w-auto" />
              <span className="text-[1rem] font-medium text-black">{isReady(agent) ? "Ready now" : "Coming soon"}</span>
            </div>
            <div className="p-6">
              <Name className="text-[1.8rem] leading-tight text-black">{agent.name}</Name>
              <p className="mt-1 text-[1.05rem] text-[#3d443c]">{t(agent.tagline)}</p>
              <ul className="mt-5 space-y-2 border-t border-black/15 pt-5 text-[1.02rem] text-black">
                {tl(agent.capabilities)
                  .slice(0, 4)
                  .map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
              </ul>
              <p className="mt-5 border-t border-black/15 pt-5 text-[1rem] text-[#3d443c]">Shift: 24 hours, 7 days. Billed monthly.</p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link href={`/hire?agent=${agent.slug}#request`} className="btn btn-dark">
                  {isReady(agent) ? "Hire this agent" : "Reserve this agent"}
                </Link>
                <Link href={`/agents/${agent.slug}`} className="btn btn-outline-dark">
                  Full profile
                </Link>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** range: [starts, fully in, starts leaving, gone] along the scroll of the film. */
const BEATS = [
  { range: [-1, -0.5, 0.08, 0.14], title: "Hire AI employees that never clock out", body: "Scorpion supplies unlimited AI employees on a monthly subscription. Pick a job, and an agent does it for your company, 24 hours a day.", main: true },
  { range: [0.18, 0.24, 0.31, 0.36], title: "Each agent is one employee with one job", body: "Sales follow-up, customer support, lead research, content, reporting. Every agent gets a clear role, your tools and your rules." },
  { range: [0.43, 0.49, 0.58, 0.63], title: "Hire one, or hire a whole floor", body: "There is no limit on headcount. When a new job appears, add another agent to your plan.", center: true },
  { range: [0.76, 0.83, 2, 3], title: "On shift every hour of the day", body: "Nights, weekends and holidays included. Your people approve what matters and the agents do the rest.", cta: true },
];
const clamp = (v) => Math.min(1, Math.max(0, v));

export function Film() {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const beats = useRef([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const section = wrap.current;
    let stage = null;
    let frame = 0;
    let last = 0;
    let visible = true;
    let gone = false;

    const onScroll = () => {
      const rect = section.getBoundingClientRect();
      const p = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight));
      stage?.setProgress(p);
      BEATS.forEach(({ range: [a, b, c, d] }, index) => {
        const el = beats.current[index];
        if (!el) return;
        const shown = Math.min(clamp((p - a) / (b - a)), 1 - clamp((p - c) / (d - c)));
        el.style.opacity = shown;
        el.style.transform = `translateY(${(1 - shown) * (p < b ? 28 : -28)}px)`;
        el.inert = shown < 0.5;
      });
    };
    const tick = (now) => {
      frame = 0;
      if (!stage || !visible || document.hidden) return;
      stage.draw(Math.min(0.1, (now - last) / 1000 || 0.016));
      last = now;
      frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame && stage && visible && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const onPointer = (event) => stage?.setPointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    const onResize = () => {
      stage?.resize();
      onScroll();
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });

    onScroll();
    watcher.observe(section);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", wake);
    import("@/components/three/stage")
      .then(({ createStage }) => {
        if (gone) return;
        stage = createStage(canvas.current, { reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches });
        onScroll();
        wake();
      })
      .catch((error) => {
        console.warn("3D scene unavailable, showing the flat logo:", error.message);
        if (!gone) setFailed(true);
      });

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", wake);
      stage?.dispose();
    };
  }, []);

  return (
    <section ref={wrap} className="film relative h-[520vh] bg-black" aria-label="Introduction">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/brand/scorpion-mark.svg" alt="" className="absolute left-[10%] top-[16%] w-[80%] lg:left-auto lg:right-[7%] lg:top-1/4 lg:w-[42%]" />
        ) : (
          <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
        )}
        <div aria-hidden className="film-shade absolute inset-0" />
        {BEATS.map((beat, index) => {
          const Title = beat.main ? "h1" : "h2";
          return (
            <div
              key={beat.title}
              ref={(el) => {
                beats.current[index] = el;
              }}
              className="absolute inset-0"
              style={{ opacity: index === 0 ? 1 : 0 }}
            >
              <div className={`container-site flex h-full flex-col justify-end pb-14 ${beat.center ? "items-center text-center lg:justify-start lg:pt-32" : "lg:justify-center lg:pb-0"}`}>
                <div className={beat.center ? "max-w-3xl" : "max-w-[35rem]"}>
                  <Title className="display">{beat.title}</Title>
                  <p className={`mt-5 text-[1.1rem] leading-relaxed text-[#c9cec8] lg:text-[1.25rem] ${beat.center ? "mx-auto max-w-xl" : "max-w-[29rem]"}`}>{beat.body}</p>
                  {beat.main || beat.cta ? (
                    <div className="mt-8 flex flex-wrap gap-3">
                      <Link href="/hire" className="btn btn-primary btn-lg">
                        Hire an agent
                      </Link>
                      <Link href={beat.main ? "/portfolio" : "/services"} className="btn btn-secondary btn-lg">
                        {beat.main ? "See our work" : "Our services"}
                      </Link>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

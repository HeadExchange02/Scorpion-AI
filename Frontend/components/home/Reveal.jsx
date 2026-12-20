"use client";

import { useEffect, useRef } from "react";

/** Swings a block up from a slight 3D tilt the first time it is scrolled to. Visible without JavaScript. */
export function Reveal({ children, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || el.getBoundingClientRect().top < window.innerHeight) return undefined;
    el.classList.add("tilt-wait");
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.classList.remove("tilt-wait");
        watcher.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    watcher.observe(el);
    return () => {
      watcher.disconnect();
      el.classList.remove("tilt-wait");
    };
  }, []);
  return (
    <div ref={ref} className={`tilt-in ${className}`}>
      {children}
    </div>
  );
}

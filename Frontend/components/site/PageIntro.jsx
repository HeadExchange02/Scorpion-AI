import { Container, Eyebrow } from "@/components/ui";

export function PageIntro({ eyebrow, title, intro, meta, children }) {
  return (
    <section className="relative overflow-hidden border-b border-white/[0.06]">
      <div aria-hidden className="circuit-grid absolute inset-0 opacity-70" />
      <div aria-hidden className="absolute -top-24 left-1/3 h-64 w-[34rem] -translate-x-1/2 rounded-full bg-[rgba(124,92,255,0.18)] blur-[100px]" />
      <Container className="relative py-12 sm:py-16">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1 className="mt-4 max-w-4xl text-balance text-[clamp(2rem,4.4vw,3.1rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#f5f8fd]">{title}</h1>
        {intro ? <p className="mt-4 max-w-2xl text-[0.98rem] leading-relaxed text-[#a3b0c4]">{intro}</p> : null}
        {meta ? <div className="mt-5 flex flex-wrap items-center gap-2.5">{meta}</div> : null}
        {children ? <div className="mt-6">{children}</div> : null}
      </Container>
    </section>
  );
}

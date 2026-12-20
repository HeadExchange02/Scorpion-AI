export function PageIntro({ title, intro, meta, children }) {
  return (
    <section className="relative overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/scorpion-mark.svg" alt="" aria-hidden className="pointer-events-none absolute right-[4%] top-8 hidden w-[34%] lg:block" />
      <div className="container-site relative py-16 lg:py-24">
        <h1 className="display max-w-[14ch] text-white">{title}</h1>
        {intro ? <p className="mt-6 max-w-xl text-[1.2rem] leading-relaxed text-[#b9beb8]">{intro}</p> : null}
        {meta ? <div className="mt-6 flex flex-wrap items-center gap-2.5">{meta}</div> : null}
        {children ? <div className="mt-7">{children}</div> : null}
      </div>
    </section>
  );
}

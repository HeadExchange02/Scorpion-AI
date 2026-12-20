import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FlowScene } from "@/components/home/FlowScene";
import { Reveal } from "@/components/home/Reveal";
import { t } from "@/lib/format";

export function Band({ id, title, body, action, children, className = "" }) {
  return (
    <section id={id} className={`scroll-mt-12 py-20 lg:py-32 ${className}`}>
      <div className="container-site">
        {title ? (
          <Reveal className="mb-12 flex flex-col gap-6 lg:mb-16 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="display-2 max-w-3xl">{title}</h2>
              {body ? <p className="mt-5 max-w-2xl text-[1.15rem] leading-relaxed text-[#b9beb8]">{body}</p> : null}
            </div>
            {action}
          </Reveal>
        ) : null}
        {children}
      </div>
    </section>
  );
}

export function TextLink({ href, children }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-1.5 text-[1.1rem] text-[#32fa00] underline-offset-4 hover:underline">
      {children} <ArrowUpRight size={18} aria-hidden />
    </Link>
  );
}

export function ServiceList({ services }) {
  if (!services.length) return <p className="text-[1.1rem] text-[#b9beb8]">The service list is being updated. Tell us what you need and we will reply with the options.</p>;
  return (
    <ul className="grid border-t border-white/15 md:grid-cols-2 md:gap-x-16">
      {services.map((service) => (
        <li key={service.slug} className="border-b border-white/15">
          <Link href={`/services/${service.slug}`} className="group flex h-full items-start justify-between gap-6 py-7">
            <span>
              <span className="block text-[1.55rem] leading-tight text-white transition-colors group-hover:text-[#32fa00]">{t(service.title)}</span>
              <span className="mt-2 block max-w-md text-[1.05rem] leading-relaxed text-[#b9beb8]">{t(service.summary)}</span>
            </span>
            <ArrowUpRight size={24} aria-hidden className="mt-1 shrink-0 text-[#7c877a] transition group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#32fa00]" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function FlowProject({ as: Title = "h3" }) {
  return (
    <article>
      <Reveal>
        <FlowScene />
      </Reveal>
      <div className="mt-12 grid gap-4 lg:mt-24 lg:grid-cols-2 lg:gap-16">
        <Title className="text-[1.9rem] leading-tight text-white sm:text-[2.3rem]">Messenger lead agent for real estate</Title>
        <p className="text-[1.1rem] leading-relaxed text-[#b9beb8]">Buyers write on Facebook Messenger. The agent answers, works out who is serious, books a calendar slot and alerts the broker by Gmail and Telegram. People who are not ready yet are tagged for follow-up.</p>
      </div>
    </article>
  );
}

const KIND = { client: "Client project", internal: "Our own build", demo: "Demo" };
export function WorkList({ items }) {
  return (
    <ul className="border-t border-white/15">
      {items.map((item) => (
        <li key={item.slug} className="border-b border-white/15">
          <Link href={`/portfolio/${item.slug}`} className="group grid gap-3 py-8 lg:grid-cols-[1.2fr_1.4fr_8rem] lg:items-start lg:gap-12">
            <span className="text-[1.55rem] leading-tight text-white transition-colors group-hover:text-[#32fa00]">{t(item.title)}</span>
            <span className="text-[1.05rem] leading-relaxed text-[#b9beb8]">{t(item.summary)}</span>
            <span className="text-[1rem] text-[#8c968a] lg:text-right">{KIND[item.kind] ?? KIND.demo}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function FaqList({ items }) {
  return (
    <div className="border-t border-white/15">
      {items.map((faq) => (
        <details key={faq._id} className="collapse collapse-plus rounded-none border-b border-white/15">
          <summary className="collapse-title px-0 py-5 pr-10 text-[1.2rem] text-white">{t(faq.question)}</summary>
          <div className="collapse-content px-0">
            <p className="max-w-2xl text-[1.05rem] leading-relaxed text-[#b9beb8]">{t(faq.answer)}</p>
          </div>
        </details>
      ))}
    </div>
  );
}

/** Closing band: the brand green, edge to edge. */
export function HireBand() {
  return (
    <section className="relative overflow-hidden bg-[#32fa00] text-black">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/scorpion-mark-black.svg" alt="" aria-hidden className="pointer-events-none absolute -bottom-[14%] -right-[6%] hidden w-[50%] max-w-none md:block" />
      <div className="container-site relative py-20 lg:py-32">
        <h2 className="display max-w-[11ch] text-black">Give your next job to an agent</h2>
        <p className="mt-5 max-w-sm text-[1.2rem] leading-relaxed">Tell us the work. We reply within one business day with who to hire and the monthly cost.</p>
        <Link href="/hire#request" className="btn btn-dark btn-lg mt-8">
          Hire an agent
        </Link>
      </div>
    </section>
  );
}

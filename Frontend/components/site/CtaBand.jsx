import { CalendarClock } from "lucide-react";
import { ButtonLink, Container } from "@/components/ui";

export function CtaBand({ settings, title = "Let's scope your system.", body = "A free 30-minute call to map the bottleneck, your tools and the next step. Reply within one business day.", primaryHref = "/contact" }) {
  return (
    <section className="border-t border-white/[0.06]">
      <Container className="py-14">
        <div className="card relative overflow-hidden border-[rgba(164,140,255,0.26)] p-7">
          <div aria-hidden className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[rgba(124,92,255,0.22)] blur-3xl" />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-balance text-2xl font-semibold tracking-[-0.02em] text-white sm:text-[1.8rem]">{title}</h2>
              <p className="mt-2.5 text-[0.92rem] leading-relaxed text-[#9aa8bd]">{body}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5">
              <ButtonLink href={primaryHref} className="!px-4 !py-2.5">
                Start a conversation
              </ButtonLink>
              {settings.bookingUrl ? (
                <ButtonLink href={settings.bookingUrl} variant="secondary" external className="!px-4 !py-2.5">
                  <CalendarClock size={15} aria-hidden />
                  Book a call
                </ButtonLink>
              ) : null}
              {settings.contactEmail ? (
                <ButtonLink href={`mailto:${settings.contactEmail}`} variant="ghost" className="!px-3 !py-2.5">
                  Email
                </ButtonLink>
              ) : null}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

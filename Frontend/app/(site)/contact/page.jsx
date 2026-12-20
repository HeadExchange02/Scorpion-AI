import { CalendarClock, Clock3, Mail, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { Badge, ButtonLink } from "@/components/ui";
import { PageIntro } from "@/components/site/PageIntro";
import { LeadForm } from "@/components/site/LeadForm";
import { getAgents, getPage, getServices, getSettings } from "@/lib/content";
import { t } from "@/lib/format";

export async function generateMetadata() {
  const page = await getPage("contact");
  return { title: "Contact", description: t(page?.intro) || "Tell us the workflow you want to fix. One business day reply.", alternates: { canonical: "/contact" } };
}

const NEXT_STEPS = ["We read your enquiry and ask one clarifying question if needed.", "We schedule a free 30-minute scoping call.", "You receive a written scope, price and timeline.", "Work starts only when you approve it."];
const clean = (value) => (typeof value === "string" && /^[a-z0-9-]{1,120}$/.test(value) ? value : "");

export default async function ContactPage({ searchParams }) {
  const params = await searchParams;
  const [page, settings, services, agents] = await Promise.all([getPage("contact"), getSettings(), getServices(), getAgents()]);
  const agentSlug = clean(params?.agent);
  const serviceSlug = clean(params?.service);
  const whatsapp = settings.whatsappNumber ? `https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, "")}` : null;
  const location = t(settings.location);
  const hasDirect = Boolean(settings.contactEmail || settings.contactPhone || location || whatsapp || settings.bookingUrl);

  return (
    <>
      <PageIntro
        eyebrow="Contact"
        title={t(page?.title) || "Build your AI system."}
        intro={t(page?.intro)}
        meta={
          <>
            <Badge tone="success">
              <Clock3 size={12} aria-hidden /> One business day reply
            </Badge>
            <Badge tone="muted">
              <ShieldCheck size={12} aria-hidden /> Your details are never sold
            </Badge>
          </>
        }
      />
      <div className="container-site grid gap-8 py-10 lg:grid-cols-[1.3fr_0.7fr] lg:py-14">
        <div>
          <LeadForm
            defaultAgentSlug={agents.some((agent) => agent.slug === agentSlug) ? agentSlug : ""}
            defaultService={services.some((service) => service.slug === serviceSlug) ? serviceSlug : ""}
            source={agentSlug ? "agent-request" : serviceSlug ? "service-enquiry" : "contact"}
            contactEmail={settings.contactEmail}
            services={services.map((service) => ({ value: service.slug, label: t(service.title) }))}
            agents={agents.map((agent) => ({ value: agent.slug, label: `${agent.name} — ${agent.availability === "available" ? "Available" : "Coming soon"}` }))}
          />
          <p className="mt-4 text-[0.95rem] leading-relaxed text-[#7c877a]">Submitting the form stores your enquiry in our lead inbox and records your consent. If the notification layer fails, the enquiry is not lost.</p>
        </div>
        <aside className="space-y-4">
          {hasDirect ? (
          <div className="card p-5">
            <p className="text-[0.95rem] font-semibold text-[#8c968a]">Direct contact</p>
            <div className="mt-3 space-y-3 text-[1rem]">
              {settings.contactEmail ? (
                <a href={`mailto:${settings.contactEmail}`} className="flex items-center gap-2.5 text-[#d5d8d4] hover:text-white">
                  <Mail size={15} className="text-[#8ffb74]" aria-hidden />
                  {settings.contactEmail}
                </a>
              ) : null}
              {settings.contactPhone ? (
                <a href={`tel:${settings.contactPhone.replace(/[^0-9+]/g, "")}`} className="flex items-center gap-2.5 text-[#d5d8d4] hover:text-white">
                  <MessageCircle size={15} className="text-[#8ffb74]" aria-hidden />
                  {settings.contactPhone}
                </a>
              ) : null}
              {location ? (
                <p className="flex items-center gap-2.5 text-[#a9b0a7]">
                  <MapPin size={15} className="text-[#8ffb74]" aria-hidden />
                  {location}
                </p>
              ) : null}
            </div>
            <div className="mt-4 flex flex-col gap-2">
              {whatsapp ? (
                <ButtonLink href={whatsapp} external variant="secondary" className="w-full">
                  <MessageCircle size={15} aria-hidden />
                  Chat on WhatsApp
                </ButtonLink>
              ) : null}
              {settings.bookingUrl ? (
                <ButtonLink href={settings.bookingUrl} external className="w-full">
                  <CalendarClock size={15} aria-hidden />
                  Book a scoping call
                </ButtonLink>
              ) : null}
            </div>
          </div>
          ) : null}
          <div className="card p-5">
            <p className="text-[1rem] font-semibold text-white">What happens next</p>
            <ol className="mt-3 space-y-2.5">
              {NEXT_STEPS.map((step, index) => (
                <li key={step} className="flex gap-2.5 text-[1rem] leading-relaxed text-[#b7bcb6]">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgba(77,253,33,0.16)] text-[0.95rem] font-semibold text-[#8ffb74]">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <div className="card p-5">
            <p className="text-[1rem] font-semibold text-white">Privacy</p>
            <p className="mt-2 text-[1rem] leading-relaxed text-[#9ba399]">Your details are used to reply to your enquiry and prevent spam. Full detail is in the privacy notice.</p>
            <a href="/privacy" className="mt-2 inline-block text-[1rem] font-medium text-[#8ffb74] hover:text-white">
              Read the privacy notice
            </a>
          </div>
        </aside>
      </div>
    </>
  );
}
